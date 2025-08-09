import { dbPool } from '../utils/dbPool';
import { ItemAvailability } from '@shared/types/catalog';

/**
 * Service for managing item availability in the catalog
 */
export class AvailabilityService {
  constructor() {
  }

  /**
   * Initialize availability columns in pg_catalog table
   */
  async initializeAvailabilityColumns(): Promise<void> {
    const alterTableQuery = `
      -- Add availability columns if they don't exist
      DO $$ 
      BEGIN 
        -- Add total_copies column
        IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                      WHERE table_name = 'pg_catalog' AND column_name = 'total_copies') THEN
          ALTER TABLE pg_catalog ADD COLUMN total_copies INTEGER DEFAULT 1;
        END IF;
        
        -- Add available_copies column
        IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                      WHERE table_name = 'pg_catalog' AND column_name = 'available_copies') THEN
          ALTER TABLE pg_catalog ADD COLUMN available_copies INTEGER DEFAULT 1;
        END IF;
        
        -- Add hold_queue_length column
        IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                      WHERE table_name = 'pg_catalog' AND column_name = 'hold_queue_length') THEN
          ALTER TABLE pg_catalog ADD COLUMN hold_queue_length INTEGER DEFAULT 0;
        END IF;
        
        -- Add last_availability_update column
        IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                      WHERE table_name = 'pg_catalog' AND column_name = 'last_availability_update') THEN
          ALTER TABLE pg_catalog ADD COLUMN last_availability_update TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP;
        END IF;
      END $$;

      -- Create index for availability queries
      CREATE INDEX IF NOT EXISTS idx_pg_catalog_availability ON pg_catalog(available_copies, total_copies);
      
      -- Update existing records to have default availability
      UPDATE pg_catalog 
      SET total_copies = 1, available_copies = 1, hold_queue_length = 0, last_availability_update = CURRENT_TIMESTAMP
      WHERE total_copies IS NULL OR available_copies IS NULL;
    `;

    try {
      await dbPool.query(alterTableQuery);
      console.log('Availability columns initialized successfully in pg_catalog');
    } catch (error) {
      console.error('Error initializing availability columns:', error);
      throw error;
    }
  }

  /**
   * Update item availability when borrowed
   */
  async updateAvailabilityOnBorrow(catalogItemId: string): Promise<void> {
    const query = `
      UPDATE pg_catalog 
      SET available_copies = GREATEST(available_copies - 1, 0),
          last_availability_update = CURRENT_TIMESTAMP
      WHERE isbn13 = $1 OR isbn10 = $1
      RETURNING total_copies, available_copies, hold_queue_length
    `;

    try {
      const result = await dbPool.query(query, [catalogItemId]);
      if ((result as any).rows.length > 0) {
        console.log(`Updated availability for item ${catalogItemId}: ${(result as any).rows[0].available_copies}/${(result as any).rows[0].total_copies} available`);
      }
    } catch (error) {
      console.error('Error updating availability on borrow:', error);
      throw error;
    }
  }

  /**
   * Update item availability when returned
   */
  async updateAvailabilityOnReturn(catalogItemId: string): Promise<void> {
    const query = `
      UPDATE pg_catalog 
      SET available_copies = LEAST(available_copies + 1, total_copies),
          last_availability_update = CURRENT_TIMESTAMP
      WHERE isbn13 = $1 OR isbn10 = $1
      RETURNING total_copies, available_copies, hold_queue_length
    `;

    try {
      const result = await dbPool.query(query, [catalogItemId]);
      if ((result as any).rows.length > 0) {
        console.log(`Updated availability for item ${catalogItemId}: ${(result as any).rows[0].available_copies}/${(result as any).rows[0].total_copies} available`);
      }
    } catch (error) {
      console.error('Error updating availability on return:', error);
      throw error;
    }
  }

  /**
   * Get current availability for an item (alias for getItemAvailability)
   */
  async getAvailability(catalogItemId: string): Promise<ItemAvailability> {
    const availability = await this.getItemAvailability(catalogItemId);
    if (!availability) {
      // Return default availability if item not found
      return {
        isAvailable: true,
        totalCopies: 1,
        availableCopies: 1,
        holdQueueLength: 0,
        lastUpdated: new Date()
      };
    }
    return availability;
  }

  /**
   * Get current availability for an item
   */
  async getItemAvailability(catalogItemId: string): Promise<ItemAvailability | null> {
    const query = `
      SELECT total_copies, available_copies, hold_queue_length, last_availability_update
      FROM pg_catalog 
      WHERE isbn13 = $1 OR isbn10 = $1
    `;

    try {
      const result = await dbPool.query(query, [catalogItemId]);
      if ((result as any).rows.length === 0) {
        return null;
      }

      const row = (result as any).rows[0];
      return {
        isAvailable: row.available_copies > 0,
        totalCopies: row.total_copies || 1,
        availableCopies: row.available_copies || 0,
        holdQueueLength: row.hold_queue_length || 0,
        lastUpdated: row.last_availability_update
      };
    } catch (error) {
      console.error('Error getting item availability:', error);
      throw error;
    }
  }

  /**
   * Update hold queue length
   */
  async updateHoldQueueLength(catalogItemId: string, change: number): Promise<void> {
    const query = `
      UPDATE pg_catalog 
      SET hold_queue_length = GREATEST(hold_queue_length + $2, 0),
          last_availability_update = CURRENT_TIMESTAMP
      WHERE isbn13 = $1 OR isbn10 = $1
    `;

    try {
      await dbPool.query(query, [catalogItemId, change]);
      console.log(`Updated hold queue for item ${catalogItemId} by ${change}`);
    } catch (error) {
      console.error('Error updating hold queue length:', error);
      throw error;
    }
  }

  /**
   * Set total copies for an item (admin function)
   */
  async setTotalCopies(catalogItemId: string, totalCopies: number): Promise<void> {
    const query = `
      UPDATE pg_catalog 
      SET total_copies = $2,
          available_copies = LEAST(available_copies, $2),
          last_availability_update = CURRENT_TIMESTAMP
      WHERE isbn13 = $1 OR isbn10 = $1
    `;

    try {
      await dbPool.query(query, [catalogItemId, totalCopies]);
      console.log(`Set total copies for item ${catalogItemId} to ${totalCopies}`);
    } catch (error) {
      console.error('Error setting total copies:', error);
      throw error;
    }
  }

  /**
   * Get availability statistics
   */
  async getAvailabilityStats(): Promise<{
    totalItems: number;
    availableItems: number;
    unavailableItems: number;
    totalCopies: number;
    availableCopies: number;
    totalHolds: number;
  }> {
    const query = `
      SELECT 
        COUNT(*) as total_items,
        COUNT(CASE WHEN available_copies > 0 THEN 1 END) as available_items,
        COUNT(CASE WHEN available_copies = 0 THEN 1 END) as unavailable_items,
        SUM(total_copies) as total_copies,
        SUM(available_copies) as available_copies,
        SUM(hold_queue_length) as total_holds
      FROM pg_catalog
    `;

    try {
      const result = await dbPool.query(query);
      const row = (result as any).rows[0];
      
      return {
        totalItems: parseInt(row.total_items) || 0,
        availableItems: parseInt(row.available_items) || 0,
        unavailableItems: parseInt(row.unavailable_items) || 0,
        totalCopies: parseInt(row.total_copies) || 0,
        availableCopies: parseInt(row.available_copies) || 0,
        totalHolds: parseInt(row.total_holds) || 0,
      };
    } catch (error) {
      console.error('Error getting availability stats:', error);
      throw error;
    }
  }

  /**
   * Bulk update availability for multiple items
   */
  async bulkUpdateAvailability(updates: Array<{
    catalogItemId: string;
    totalCopies?: number;
    availableCopies?: number;
    holdQueueLength?: number;
  }>): Promise<void> {
    const client = await dbPool.getClient();
    
    try {
      await client.query('BEGIN');
      
      for (const update of updates) {
        const setParts = [];
        const values = [update.catalogItemId];
        let paramIndex = 2;
        
        if (update.totalCopies !== undefined) {
          setParts.push(`total_copies = $${paramIndex}`);
          values.push(update.totalCopies.toString());
          paramIndex++;
        }
        
        if (update.availableCopies !== undefined) {
          setParts.push(`available_copies = $${paramIndex}`);
          values.push(update.availableCopies.toString());
          paramIndex++;
        }
        
        if (update.holdQueueLength !== undefined) {
          setParts.push(`hold_queue_length = $${paramIndex}`);
          values.push(update.holdQueueLength.toString());
          paramIndex++;
        }
        
        if (setParts.length > 0) {
          setParts.push('last_availability_update = CURRENT_TIMESTAMP');
          
          const query = `
            UPDATE pg_catalog 
            SET ${setParts.join(', ')}
            WHERE isbn13 = $1 OR isbn10 = $1
          `;
          
          await client.query(query, values);
        }
      }
      
      await client.query('COMMIT');
      console.log(`Bulk updated availability for ${updates.length} items`);
    } catch (error) {
      await client.query('ROLLBACK');
      console.error('Error in bulk availability update:', error);
      throw error;
    } finally {
      client.release();
    }
  }

  /**
   * Initialize the service (called by ServiceContainer)
   */
  async initialize(): Promise<void> {
    await this.initializeAvailabilityColumns();
  }
}