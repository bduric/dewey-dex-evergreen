/**
 * Secure Deletion Service
 * Provides secure deletion of temporary files and sensitive data
 */

import * as fs from 'fs/promises';
import * as path from 'path';
import * as crypto from 'crypto';
import { logger } from '../utils/logger';
import { auditLogService, AuditContext } from './AuditLogService';

export interface SecureDeletionOptions {
  overwritePasses?: number;
  verifyDeletion?: boolean;
  auditContext?: AuditContext;
}

export interface DeletionResult {
  success: boolean;
  filePath: string;
  overwritePasses: number;
  verificationPassed: boolean;
  error?: string;
}

/**
 * Service for securely deleting files and sensitive data
 */
export class SecureDeletionService {
  private readonly DEFAULT_OVERWRITE_PASSES = 3;
  private readonly TEMP_FILE_PATTERNS = [
    /^temp_.*\.(jpg|jpeg|png|gif|bmp|webp)$/i,
    /^upload_.*\.(jpg|jpeg|png|gif|bmp|webp)$/i,
    /^id_.*\.(jpg|jpeg|png|gif|bmp|webp)$/i
  ];

  /**
   * Securely delete a single file
   */
  async secureDeleteFile(
    filePath: string,
    options: SecureDeletionOptions = {}
  ): Promise<DeletionResult> {
    const {
      overwritePasses = this.DEFAULT_OVERWRITE_PASSES,
      verifyDeletion = true,
      auditContext
    } = options;

    const result: DeletionResult = {
      success: false,
      filePath,
      overwritePasses,
      verificationPassed: false
    };

    try {
      logger.info('Starting secure file deletion', {
        filePath,
        overwritePasses,
        verifyDeletion
      });

      // Check if file exists
      try {
        await fs.access(filePath);
      } catch (error) {
        result.error = 'File does not exist';
        logger.warn('File does not exist for deletion', { filePath });
        return result;
      }

      // Get file stats before deletion
      const stats = await fs.stat(filePath);
      const fileSize = stats.size;

      // Perform secure overwrite
      await this.secureOverwriteFile(filePath, fileSize, overwritePasses);

      // Delete the file
      await fs.unlink(filePath);

      // Verify deletion if requested
      if (verifyDeletion) {
        try {
          await fs.access(filePath);
          result.error = 'File still exists after deletion';
          logger.error('File verification failed - file still exists', { filePath });
        } catch (error) {
          result.verificationPassed = true;
        }
      } else {
        result.verificationPassed = true;
      }

      result.success = result.verificationPassed;

      // Log audit event
      if (auditContext) {
        await auditLogService.logEvent(
          'IMAGE_DELETE',
          'temp_file',
          auditContext,
          {
            filePath,
            fileSize,
            overwritePasses,
            verificationPassed: result.verificationPassed
          },
          result.success
        );
      }

      logger.info('Secure file deletion completed', {
        filePath,
        success: result.success,
        overwritePasses,
        verificationPassed: result.verificationPassed
      });

    } catch (error) {
      result.error = error instanceof Error ? error.message : 'Unknown error';
      logger.error('Secure file deletion failed', {
        filePath,
        error: result.error
      });

      // Log audit event for failure
      if (auditContext) {
        await auditLogService.logEvent(
          'IMAGE_DELETE',
          'temp_file',
          auditContext,
          {
            filePath,
            overwritePasses
          },
          false,
          result.error
        );
      }
    }

    return result;
  }

  /**
   * Securely delete multiple files
   */
  async secureDeleteFiles(
    filePaths: string[],
    options: SecureDeletionOptions = {}
  ): Promise<DeletionResult[]> {
    const results: DeletionResult[] = [];

    for (const filePath of filePaths) {
      const result = await this.secureDeleteFile(filePath, options);
      results.push(result);
    }

    const successCount = results.filter(r => r.success).length;
    logger.info('Bulk secure deletion completed', {
      totalFiles: filePaths.length,
      successCount,
      failureCount: filePaths.length - successCount
    });

    return results;
  }

  /**
   * Clean up temporary files in a directory
   */
  async cleanupTempFiles(
    directory: string,
    maxAgeHours: number = 24,
    options: SecureDeletionOptions = {}
  ): Promise<DeletionResult[]> {
    const results: DeletionResult[] = [];

    try {
      logger.info('Starting temp file cleanup', {
        directory,
        maxAgeHours
      });

      const files = await fs.readdir(directory);
      const cutoffTime = Date.now() - (maxAgeHours * 60 * 60 * 1000);

      for (const file of files) {
        const filePath = path.join(directory, file);
        
        // Check if file matches temp patterns
        const isTempFile = this.TEMP_FILE_PATTERNS.some(pattern => 
          pattern.test(file)
        );

        if (!isTempFile) {
          continue;
        }

        try {
          const stats = await fs.stat(filePath);
          
          // Check if file is old enough to delete
          if (stats.mtime.getTime() < cutoffTime) {
            const result = await this.secureDeleteFile(filePath, options);
            results.push(result);
          }
        } catch (error) {
          logger.warn('Failed to check temp file stats', {
            filePath,
            error: error instanceof Error ? error.message : 'Unknown error'
          });
        }
      }

      const deletedCount = results.filter(r => r.success).length;
      logger.info('Temp file cleanup completed', {
        directory,
        totalChecked: files.length,
        deletedCount
      });

    } catch (error) {
      logger.error('Temp file cleanup failed', {
        directory,
        error: error instanceof Error ? error.message : 'Unknown error'
      });
    }

    return results;
  }

  /**
   * Securely wipe memory buffer
   */
  secureWipeBuffer(buffer: Buffer): void {
    try {
      // Overwrite buffer with random data
      crypto.randomFillSync(buffer);
      
      // Overwrite with zeros
      buffer.fill(0);
      
      logger.debug('Buffer securely wiped', {
        bufferSize: buffer.length
      });
    } catch (error) {
      logger.warn('Failed to securely wipe buffer', {
        error: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  }

  /**
   * Schedule automatic cleanup
   */
  scheduleCleanup(
    directory: string,
    intervalHours: number = 6,
    maxAgeHours: number = 24,
    options: SecureDeletionOptions = {}
  ): NodeJS.Timeout {
    const intervalMs = intervalHours * 60 * 60 * 1000;
    
    logger.info('Scheduling automatic cleanup', {
      directory,
      intervalHours,
      maxAgeHours
    });

    return setInterval(async () => {
      try {
        await this.cleanupTempFiles(directory, maxAgeHours, options);
      } catch (error) {
        logger.error('Scheduled cleanup failed', {
          directory,
          error: error instanceof Error ? error.message : 'Unknown error'
        });
      }
    }, intervalMs);
  }

  /**
   * Securely overwrite file content before deletion
   */
  private async secureOverwriteFile(
    filePath: string,
    fileSize: number,
    passes: number
  ): Promise<void> {
    const fd = await fs.open(filePath, 'r+');

    try {
      for (let pass = 0; pass < passes; pass++) {
        // Generate random data for this pass
        const randomData = crypto.randomBytes(Math.min(fileSize, 64 * 1024)); // 64KB chunks
        
        let bytesWritten = 0;
        while (bytesWritten < fileSize) {
          const chunkSize = Math.min(randomData.length, fileSize - bytesWritten);
          const chunk = randomData.subarray(0, chunkSize);
          
          await fd.write(chunk, 0, chunkSize, bytesWritten);
          bytesWritten += chunkSize;
        }

        // Ensure data is written to disk
        await fd.sync();
      }

      // Final pass with zeros
      const zeroBuffer = Buffer.alloc(Math.min(fileSize, 64 * 1024), 0);
      let bytesWritten = 0;
      while (bytesWritten < fileSize) {
        const chunkSize = Math.min(zeroBuffer.length, fileSize - bytesWritten);
        const chunk = zeroBuffer.subarray(0, chunkSize);
        
        await fd.write(chunk, 0, chunkSize, bytesWritten);
        bytesWritten += chunkSize;
      }

      await fd.sync();

    } finally {
      await fd.close();
    }
  }

  /**
   * Get secure deletion statistics
   */
  async getDeletionStats(directory: string): Promise<{
    tempFileCount: number;
    totalSize: number;
    oldestFile?: string;
    newestFile?: string;
  }> {
    const stats = {
      tempFileCount: 0,
      totalSize: 0,
      oldestFile: undefined as string | undefined,
      newestFile: undefined as string | undefined
    };

    try {
      const files = await fs.readdir(directory);
      let oldestTime = Infinity;
      let newestTime = 0;

      for (const file of files) {
        const filePath = path.join(directory, file);
        
        // Check if file matches temp patterns
        const isTempFile = this.TEMP_FILE_PATTERNS.some(pattern => 
          pattern.test(file)
        );

        if (isTempFile) {
          try {
            const fileStats = await fs.stat(filePath);
            stats.tempFileCount++;
            stats.totalSize += fileStats.size;

            if (fileStats.mtime.getTime() < oldestTime) {
              oldestTime = fileStats.mtime.getTime();
              stats.oldestFile = file;
            }

            if (fileStats.mtime.getTime() > newestTime) {
              newestTime = fileStats.mtime.getTime();
              stats.newestFile = file;
            }
          } catch (error) {
            // Ignore files we can't stat
          }
        }
      }
    } catch (error) {
      logger.error('Failed to get deletion stats', {
        directory,
        error: error instanceof Error ? error.message : 'Unknown error'
      });
    }

    return stats;
  }
}

// Export singleton instance
export const secureDeletionService = new SecureDeletionService();