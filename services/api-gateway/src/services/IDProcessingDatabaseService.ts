import { 
  IDProcessingLog, 
  ProcessingStatus, 
  ExtractedIDData,
  DocumentType 
} from '../../../shared/src/types/idProcessing';
import { IDProcessing } from '../models/IDProcessing';
import { ApiError } from '../utils/ApiError';
import { dbPool } from '../utils/dbPool';

/**
 * Database service for ID processing operations
 * Handles all ID processing log related database operations
 */
export class IDProcessingDatabaseService {

  /**
   * Create a new ID processing log entry
   * @param userId User ID
   * @param imageUrl Image URL
   * @returns Created processing log with ID
   */
  async createProcessingLog(userId: string, imageUrl: string): Promise<IDProcessingLog> {
    try {
      const query = `
        INSERT INTO id_processing_logs (user_id, image_url, status, created_at, updated_at)
        VALUES ($1, $2, $3, $4, $5)
        RETURNING *
      `;
      
      const now = new Date();
      const values = [userId, imageUrl, 'PENDING', now, now];
      
      const result: any = await dbPool.query(query, values, 'createProcessingLog');
      const row = result.rows[0];
      
      return this.mapRowToProcessingLog(row);
    } catch (error: any) {
      console.error('Database error creating processing log:', error);
      throw new ApiError('DATABASE_ERROR', 'Failed to create processing log', 500);
    }
  }

  /**
   * Update processing log with OCR results
   * @param logId Processing log ID
   * @param ocrRawText Raw OCR text
   * @param extractedData Extracted structured data
   * @param confidenceScore Confidence score
   * @param processingTimeMs Processing time in milliseconds
   * @returns Updated processing log
   */
  async updateWithResults(
    logId: string,
    ocrRawText: string,
    extractedData: ExtractedIDData,
    confidenceScore: number,
    processingTimeMs: number
  ): Promise<IDProcessingLog> {
    try {
      const query = `
        UPDATE id_processing_logs 
        SET ocr_raw_text = $1, extracted_data = $2, confidence_score = $3, 
            processing_time_ms = $4, status = $5, updated_at = $6
        WHERE id = $7
        RETURNING *
      `;
      
      const values = [
        ocrRawText,
        JSON.stringify(extractedData),
        confidenceScore,
        processingTimeMs,
        'SUCCESS',
        new Date(),
        logId
      ];
      
      const result: any = await dbPool.query(query, values, 'updateProcessingLogWithResults');
      
      if (result.rows.length === 0) {
        throw new ApiError('NOT_FOUND', 'Processing log not found', 404);
      }
      
      return this.mapRowToProcessingLog(result.rows[0]);
    } catch (error: any) {
      if (error instanceof ApiError) throw error;
      
      console.error('Database error updating processing log with results:', error);
      throw new ApiError('DATABASE_ERROR', 'Failed to update processing log', 500);
    }
  }

  /**
   * Update processing log with error
   * @param logId Processing log ID
   * @param errorMessage Error message
   * @param processingTimeMs Optional processing time in milliseconds
   * @returns Updated processing log
   */
  async updateWithError(
    logId: string,
    errorMessage: string,
    processingTimeMs?: number
  ): Promise<IDProcessingLog> {
    try {
      const query = `
        UPDATE id_processing_logs 
        SET error_message = $1, processing_time_ms = $2, status = $3, updated_at = $4
        WHERE id = $5
        RETURNING *
      `;
      
      const values = [
        errorMessage,
        processingTimeMs || null,
        'FAILED',
        new Date(),
        logId
      ];
      
      const result: any = await dbPool.query(query, values, 'updateProcessingLogWithError');
      
      if (result.rows.length === 0) {
        throw new ApiError('NOT_FOUND', 'Processing log not found', 404);
      }
      
      return this.mapRowToProcessingLog(result.rows[0]);
    } catch (error: any) {
      if (error instanceof ApiError) throw error;
      
      console.error('Database error updating processing log with error:', error);
      throw new ApiError('DATABASE_ERROR', 'Failed to update processing log', 500);
    }
  }

  /**
   * Mark processing log for retry
   * @param logId Processing log ID
   * @param errorMessage Optional error message
   * @returns Updated processing log
   */
  async markForRetry(logId: string, errorMessage?: string): Promise<IDProcessingLog> {
    try {
      const query = `
        UPDATE id_processing_logs 
        SET status = $1, error_message = $2, updated_at = $3
        WHERE id = $4
        RETURNING *
      `;
      
      const values = ['RETRY', errorMessage || null, new Date(), logId];
      
      const result: any = await dbPool.query(query, values, 'markProcessingLogForRetry');
      
      if (result.rows.length === 0) {
        throw new ApiError('NOT_FOUND', 'Processing log not found', 404);
      }
      
      return this.mapRowToProcessingLog(result.rows[0]);
    } catch (error: any) {
      if (error instanceof ApiError) throw error;
      
      console.error('Database error marking processing log for retry:', error);
      throw new ApiError('DATABASE_ERROR', 'Failed to mark processing log for retry', 500);
    }
  }

  /**
   * Get processing log by ID
   * @param logId Processing log ID
   * @returns Processing log if found, null otherwise
   */
  async getProcessingLogById(logId: string): Promise<IDProcessingLog | null> {
    try {
      const query = `
        SELECT * FROM id_processing_logs
        WHERE id = $1
      `;
      
      const result: any = await dbPool.query(query, [logId], 'getProcessingLogById');
      
      if (result.rows.length === 0) {
        return null;
      }
      
      return this.mapRowToProcessingLog(result.rows[0]);
    } catch (error) {
      console.error('Database error getting processing log by ID:', error);
      throw new ApiError('DATABASE_ERROR', 'Failed to get processing log', 500);
    }
  }

  /**
   * Get processing logs by user ID
   * @param userId User ID
   * @param limit Optional limit for results
   * @returns Array of processing logs
   */
  async getProcessingLogsByUserId(userId: string, limit?: number): Promise<IDProcessingLog[]> {
    try {
      const query = `
        SELECT * FROM id_processing_logs
        WHERE user_id = $1
        ORDER BY created_at DESC
        ${limit ? 'LIMIT $2' : ''}
      `;
      
      const values = limit ? [userId, limit] : [userId];
      
      const result: any = await dbPool.query(query, values, 'getProcessingLogsByUserId');
      
      return result.rows.map((row: any) => this.mapRowToProcessingLog(row));
    } catch (error) {
      console.error('Database error getting processing logs by user ID:', error);
      throw new ApiError('DATABASE_ERROR', 'Failed to get processing logs', 500);
    }
  }

  /**
   * Get processing logs by status
   * @param status Processing status
   * @param limit Optional limit for results
   * @returns Array of processing logs
   */
  async getProcessingLogsByStatus(status: ProcessingStatus, limit?: number): Promise<IDProcessingLog[]> {
    try {
      const query = `
        SELECT * FROM id_processing_logs
        WHERE status = $1
        ORDER BY created_at ASC
        ${limit ? 'LIMIT $2' : ''}
      `;
      
      const values = limit ? [status, limit] : [status];
      
      const result: any = await dbPool.query(query, values, 'getProcessingLogsByStatus');
      
      return result.rows.map((row: any) => this.mapRowToProcessingLog(row));
    } catch (error) {
      console.error('Database error getting processing logs by status:', error);
      throw new ApiError('DATABASE_ERROR', 'Failed to get processing logs', 500);
    }
  }

  /**
   * Update user with ID verification data
   * @param userId User ID
   * @param extractedData Extracted ID data
   * @param imageUrl Image URL
   * @param confidence OCR confidence score
   * @returns True if updated successfully
   */
  async updateUserWithIDData(
    userId: string,
    extractedData: ExtractedIDData,
    imageUrl: string,
    confidence: number
  ): Promise<boolean> {
    try {
      const query = `
        UPDATE users 
        SET id_document_type = $1, id_image_url = $2, id_first_name = $3, 
            id_last_name = $4, id_full_name = $5, id_address = $6, 
            id_city = $7, id_state = $8, id_zip_code = $9, 
            id_date_of_birth = $10, id_processed_at = $11, ocr_confidence = $12,
            updated_at = $13
        WHERE id = $14
      `;
      
      const values = [
        extractedData.documentType,
        imageUrl,
        extractedData.firstName,
        extractedData.lastName,
        extractedData.fullName,
        extractedData.address,
        extractedData.city,
        extractedData.state,
        extractedData.zipCode,
        extractedData.dateOfBirth ? new Date(extractedData.dateOfBirth) : null,
        new Date(),
        confidence,
        new Date(),
        userId
      ];
      
      const result: any = await dbPool.query(query, values, 'updateUserWithIDData');
      
      return result.rowCount > 0;
    } catch (error) {
      console.error('Database error updating user with ID data:', error);
      throw new ApiError('DATABASE_ERROR', 'Failed to update user with ID data', 500);
    }
  }

  /**
   * Get processing statistics
   * @returns Processing statistics
   */
  async getProcessingStats(): Promise<{
    totalProcessed: number;
    successfulProcessing: number;
    failedProcessing: number;
    pendingProcessing: number;
    averageProcessingTime: number;
    averageConfidence: number;
  }> {
    try {
      const query = `
        SELECT 
          COUNT(*) as total_processed,
          COUNT(*) FILTER (WHERE status = 'SUCCESS') as successful_processing,
          COUNT(*) FILTER (WHERE status = 'FAILED') as failed_processing,
          COUNT(*) FILTER (WHERE status = 'PENDING') as pending_processing,
          AVG(processing_time_ms) FILTER (WHERE processing_time_ms IS NOT NULL) as avg_processing_time,
          AVG(confidence_score) FILTER (WHERE confidence_score IS NOT NULL) as avg_confidence
        FROM id_processing_logs
      `;
      
      const result: any = await dbPool.query(query, [], 'getProcessingStats');
      const row = result.rows[0];
      
      return {
        totalProcessed: parseInt(row.total_processed),
        successfulProcessing: parseInt(row.successful_processing),
        failedProcessing: parseInt(row.failed_processing),
        pendingProcessing: parseInt(row.pending_processing),
        averageProcessingTime: parseFloat(row.avg_processing_time) || 0,
        averageConfidence: parseFloat(row.avg_confidence) || 0
      };
    } catch (error) {
      console.error('Database error getting processing stats:', error);
      throw new ApiError('DATABASE_ERROR', 'Failed to get processing statistics', 500);
    }
  }

  /**
   * Map database row to IDProcessingLog interface
   * @param row Database row
   * @returns IDProcessingLog object
   */
  private mapRowToProcessingLog(row: any): IDProcessingLog {
    return {
      id: row.id,
      userId: row.user_id,
      imageUrl: row.image_url,
      ocrRawText: row.ocr_raw_text,
      extractedData: row.extracted_data ? JSON.parse(row.extracted_data) : undefined,
      confidenceScore: row.confidence_score ? parseFloat(row.confidence_score) : undefined,
      processingTimeMs: row.processing_time_ms,
      status: row.status as ProcessingStatus,
      errorMessage: row.error_message,
      createdAt: new Date(row.created_at),
      updatedAt: new Date(row.updated_at)
    };
  }
}