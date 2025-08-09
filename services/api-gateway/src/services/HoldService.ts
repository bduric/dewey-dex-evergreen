import { dbPool } from '../utils/dbPool';
import { Hold, HoldWithItem, HoldStats } from '../models/Hold';
import { CatalogItem } from '@shared/types/catalog';
import { trackUserInteraction } from '../utils/recommendationUtils';
import { v4 as uuidv4 } from 'uuid';

/**
 * Service for managing holds on catalog items
 */
export class HoldService {
  constructor() {
  }

  /**
   * Initialize the holds table
   */
  async initializeTable(): Promise<void> {
    const createTableQuery = `
      CREATE TABLE IF NOT EXISTS holds (
        id VARCHAR(255) PRIMARY KEY,
        user_id VARCHAR(255) NOT NULL,
        catalog_item_id VARCHAR(255) NOT NULL,
        position INTEGER NOT NULL,
        placed_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        estimated_available_date TIMESTAMP WITH TIME ZONE,
        status VARCHAR(50) DEFAULT 'ACTIVE',
        notified_at TIMESTAMP WITH TIME ZONE,
        expires_at TIMESTAMP WITH TIME ZONE
      );

      CREATE INDEX IF NOT EXISTS idx_holds_user_id ON holds(user_id);
      CREATE INDEX IF NOT EXISTS idx_holds_catalog_item_id ON holds(catalog_item_id);
      CREATE INDEX IF NOT EXISTS idx_holds_status ON holds(status);
      CREATE INDEX IF NOT EXISTS idx_holds_position ON holds(position);
    `;

    try {
      await dbPool.query(createTableQuery);
      console.log('Holds table initialized successfully');
    } catch (error) {
      console.error('Error initializing holds table:', error);
      throw error;
    }
  }

  /**
   * Place a hold on an item
   */
  async placeHold(userId: string, catalogItemId: string): Promise<Hold> {
    // Check if user already has a hold on this item
    const existingHold = await this.getUserHoldForItem(userId, catalogItemId);
    if (existingHold) {
      throw new Error('You already have a hold on this item');
    }

    // Get current queue position (next position in line)
    const position = await this.getNextQueuePosition(catalogItemId);

    // Calculate estimated availability date (14 days per position)
    const estimatedDate = new Date();
    estimatedDate.setDate(estimatedDate.getDate() + (position * 14));

    const hold: Hold = {
      id: uuidv4(),
      userId,
      catalogItemId,
      position,
      placedAt: new Date().toISOString(),
      estimatedAvailableDate: estimatedDate.toISOString(),
      status: 'ACTIVE',
    };

    const query = `
      INSERT INTO holds (
        id, user_id, catalog_item_id, position, placed_at, 
        estimated_available_date, status
      ) VALUES ($1, $2, $3, $4, $5, $6, $7)
      RETURNING *
    `;

    const values = [
      hold.id,
      hold.userId,
      hold.catalogItemId,
      hold.position,
      hold.placedAt,
      hold.estimatedAvailableDate,
      hold.status,
    ];

    try {
      const result = await dbPool.query(query, values);
      console.log(`Hold placed for user ${userId} on item ${catalogItemId} at position ${position}`);
      
      const holdResult = this.mapRowToHold((result as any).rows[0]);
      
      // Track user interaction for collaborative filtering
      await trackUserInteraction(userId, catalogItemId, 'hold', 0.5);
      
      return holdResult;
    } catch (error) {
      console.error('Error placing hold:', error);
      throw error;
    }
  }

  /**
   * Get holds for a user
   */
  async getUserHolds(userId: string, status?: string): Promise<Hold[]> {
    let query = `
      SELECT * FROM holds 
      WHERE user_id = $1
    `;
    const values: any[] = [userId];

    if (status) {
      query += ` AND status = $2`;
      values.push(status);
    }

    query += ` ORDER BY placed_at DESC`;

    try {
      const result = await dbPool.query(query, values);
      return (result as any).rows.map(this.mapRowToHold);
    } catch (error) {
      console.error('Error getting user holds:', error);
      throw error;
    }
  }

  /**
   * Get a specific hold by ID
   */
  async getHold(holdId: string): Promise<Hold | null> {
    const query = `SELECT * FROM holds WHERE id = $1`;

    try {
      const result = await dbPool.query(query, [holdId]);
      return (result as any).rows.length > 0 ? this.mapRowToHold((result as any).rows[0]) : null;
    } catch (error) {
      console.error('Error getting hold:', error);
      throw error;
    }
  }

  /**
   * Cancel a hold
   */
  async cancelHold(holdId: string): Promise<Hold> {
    const hold = await this.getHold(holdId);
    if (!hold) {
      throw new Error('Hold not found');
    }

    if (hold.status !== 'ACTIVE') {
      throw new Error('Hold cannot be cancelled');
    }

    const query = `
      UPDATE holds 
      SET status = 'CANCELLED'
      WHERE id = $1
      RETURNING *
    `;

    try {
      const result = await dbPool.query(query, [holdId]);
      const cancelledHold = this.mapRowToHold((result as any).rows[0]);
      
      // Track hold cancellation for collaborative filtering (negative signal)
      await trackUserInteraction(hold.userId, hold.catalogItemId, 'hold_cancel', 0.1);
      
      // Update positions for remaining holds
      await this.updateQueuePositions(hold.catalogItemId);
      
      console.log(`Hold ${holdId} cancelled for item ${hold.catalogItemId}`);
      return cancelledHold;
    } catch (error) {
      console.error('Error cancelling hold:', error);
      throw error;
    }
  }

  /**
   * Get holds for a specific item
   */
  async getItemHolds(catalogItemId: string, status: string = 'ACTIVE'): Promise<Hold[]> {
    const query = `
      SELECT * FROM holds 
      WHERE catalog_item_id = $1 AND status = $2
      ORDER BY position ASC
    `;

    try {
      const result = await dbPool.query(query, [catalogItemId, status]);
      return (result as any).rows.map(this.mapRowToHold);
    } catch (error) {
      console.error('Error getting item holds:', error);
      throw error;
    }
  }

  /**
   * Get hold queue length for an item
   */
  async getHoldQueueLength(catalogItemId: string): Promise<number> {
    const query = `
      SELECT COUNT(*) as count 
      FROM holds 
      WHERE catalog_item_id = $1 AND status = 'ACTIVE'
    `;

    try {
      const result = await dbPool.query(query, [catalogItemId]);
      return parseInt((result as any).rows[0].count) || 0;
    } catch (error) {
      console.error('Error getting hold queue length:', error);
      return 0;
    }
  }

  /**
   * Check if user has a hold on an item
   */
  async getUserHoldForItem(userId: string, catalogItemId: string): Promise<Hold | null> {
    const query = `
      SELECT * FROM holds 
      WHERE user_id = $1 AND catalog_item_id = $2 AND status IN ('ACTIVE', 'READY')
    `;

    try {
      const result = await dbPool.query(query, [userId, catalogItemId]);
      return (result as any).rows.length > 0 ? this.mapRowToHold((result as any).rows[0]) : null;
    } catch (error) {
      console.error('Error checking user hold:', error);
      return null;
    }
  }

  /**
   * Update queue positions when someone cancels or item becomes available
   */
  async updateQueuePositions(catalogItemId: string): Promise<void> {
    const query = `
      UPDATE holds 
      SET position = new_position
      FROM (
        SELECT id, ROW_NUMBER() OVER (ORDER BY placed_at) as new_position
        FROM holds 
        WHERE catalog_item_id = $1 AND status = 'ACTIVE'
      ) as numbered
      WHERE holds.id = numbered.id
    `;

    try {
      await dbPool.query(query, [catalogItemId]);
      console.log(`Updated queue positions for item ${catalogItemId}`);
    } catch (error) {
      console.error('Error updating queue positions:', error);
      throw error;
    }
  }

  /**
   * Notify next person in queue when item becomes available
   */
  async notifyNextInQueue(catalogItemId: string): Promise<Hold | null> {
    const query = `
      UPDATE holds 
      SET status = 'READY', notified_at = CURRENT_TIMESTAMP, 
          expires_at = CURRENT_TIMESTAMP + INTERVAL '3 days'
      WHERE id = (
        SELECT id FROM holds 
        WHERE catalog_item_id = $1 AND status = 'ACTIVE'
        ORDER BY position ASC 
        LIMIT 1
      )
      RETURNING *
    `;

    try {
      const result = await dbPool.query(query, [catalogItemId]);
      if ((result as any).rows.length > 0) {
        const notifiedHold = this.mapRowToHold((result as any).rows[0]);
        console.log(`Notified user ${notifiedHold.userId} that item ${catalogItemId} is ready`);
        return notifiedHold;
      }
      return null;
    } catch (error) {
      console.error('Error notifying next in queue:', error);
      throw error;
    }
  }

  /**
   * Get hold statistics for a user
   */
  async getHoldStats(userId: string): Promise<HoldStats> {
    const query = `
      SELECT 
        COUNT(*) as total_holds,
        COUNT(CASE WHEN status = 'ACTIVE' THEN 1 END) as active_holds,
        COUNT(CASE WHEN status = 'READY' THEN 1 END) as ready_holds,
        COUNT(CASE WHEN status = 'EXPIRED' THEN 1 END) as expired_holds
      FROM holds 
      WHERE user_id = $1
    `;

    try {
      const result = await dbPool.query(query, [userId]);
      const row = (result as any).rows[0];
      
      return {
        totalHolds: parseInt(row.total_holds) || 0,
        activeHolds: parseInt(row.active_holds) || 0,
        readyHolds: parseInt(row.ready_holds) || 0,
        expiredHolds: parseInt(row.expired_holds) || 0,
      };
    } catch (error) {
      console.error('Error getting hold stats:', error);
      throw error;
    }
  }

  /**
   * Get next position in queue for an item
   */
  private async getNextQueuePosition(catalogItemId: string): Promise<number> {
    const query = `
      SELECT COALESCE(MAX(position), 0) + 1 as next_position
      FROM holds 
      WHERE catalog_item_id = $1 AND status = 'ACTIVE'
    `;

    try {
      const result = await dbPool.query(query, [catalogItemId]);
      return (result as any).rows[0].next_position;
    } catch (error) {
      console.error('Error getting next queue position:', error);
      return 1;
    }
  }

  /**
   * Map database row to Hold object
   */
  private mapRowToHold(row: any): Hold {
    return {
      id: row.id,
      userId: row.user_id,
      catalogItemId: row.catalog_item_id,
      position: row.position,
      placedAt: row.placed_at,
      estimatedAvailableDate: row.estimated_available_date,
      status: row.status,
      notifiedAt: row.notified_at,
      expiresAt: row.expires_at,
    };
  }

  /**
   * Initialize the service (called by ServiceContainer)
   */
  async initialize(): Promise<void> {
    await this.initializeTable();
  }
}