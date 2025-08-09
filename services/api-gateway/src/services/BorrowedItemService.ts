import { dbPool } from '../utils/dbPool';
import { BorrowedItem, BorrowingLimits, BorrowingStats } from '../models/BorrowedItem';
import { CatalogItem } from '@shared/types/catalog';
import { trackUserInteraction } from '../utils/recommendationUtils';

import { v4 as uuidv4 } from 'uuid';

/**
 * Service for managing borrowed items
 */
export class BorrowedItemService {
  private onItemReturned?: (itemId: string) => Promise<void>;

  constructor() {
  }

  /**
   * Set callback for when items are returned
   */
  setOnItemReturnedCallback(callback: (itemId: string) => Promise<void>): void {
    this.onItemReturned = callback;
  }

  /**
   * Initialize the service (called by ServiceContainer)
   */
  async initialize(): Promise<void> {
    await this.initializeTable();
  }

  /**
   * Initialize the borrowed_items table
   */
  async initializeTable(): Promise<void> {
    const createTableQuery = `
      CREATE TABLE IF NOT EXISTS borrowed_items (
        id VARCHAR(255) PRIMARY KEY,
        user_id VARCHAR(255) NOT NULL,
        catalog_item_id VARCHAR(255) NOT NULL,
        borrowed_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        due_date TIMESTAMP WITH TIME ZONE NOT NULL,
        returned_at TIMESTAMP WITH TIME ZONE,
        renewal_count INTEGER DEFAULT 0,
        max_renewals INTEGER DEFAULT 3,
        transaction_id VARCHAR(255) UNIQUE NOT NULL,
        status VARCHAR(50) DEFAULT 'ACTIVE',
        item_type VARCHAR(50) NOT NULL,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      );

      CREATE INDEX IF NOT EXISTS idx_borrowed_items_user_id ON borrowed_items(user_id);
      CREATE INDEX IF NOT EXISTS idx_borrowed_items_catalog_item_id ON borrowed_items(catalog_item_id);
      CREATE INDEX IF NOT EXISTS idx_borrowed_items_status ON borrowed_items(status);
      CREATE INDEX IF NOT EXISTS idx_borrowed_items_due_date ON borrowed_items(due_date);
    `;

    try {
      await dbPool.query(createTableQuery);
      console.log('Borrowed items table initialized successfully');
    } catch (error) {
      console.error('Error initializing borrowed items table:', error);
      throw error;
    }
  }

  /**
   * Borrow an item
   */
  async borrowItem(
    userId: string,
    catalogItem: CatalogItem,
    loanPeriodDays: number = 30
  ): Promise<BorrowedItem> {
    const borrowedItem: BorrowedItem = {
      id: uuidv4(),
      userId,
      catalogItemId: catalogItem.id,
      borrowedAt: new Date().toISOString(),
      dueDate: new Date(Date.now() + loanPeriodDays * 24 * 60 * 60 * 1000).toISOString(),
      renewalCount: 0,
      maxRenewals: 3,
      transactionId: `txn_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`,
      status: 'ACTIVE',
      itemType: catalogItem.itemType,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    const query = `
      INSERT INTO borrowed_items (
        id, user_id, catalog_item_id, borrowed_at, due_date, 
        renewal_count, max_renewals, transaction_id, status, item_type,
        created_at, updated_at
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
      RETURNING *
    `;

    const values = [
      borrowedItem.id,
      borrowedItem.userId,
      borrowedItem.catalogItemId,
      borrowedItem.borrowedAt,
      borrowedItem.dueDate,
      borrowedItem.renewalCount,
      borrowedItem.maxRenewals,
      borrowedItem.transactionId,
      borrowedItem.status,
      borrowedItem.itemType,
      borrowedItem.createdAt,
      borrowedItem.updatedAt,
    ];

    try {
      const result = await dbPool.query(query, values);
      const borrowedItemResult = this.mapRowToBorrowedItem((result as any).rows[0]);
      
      // Track user interaction for collaborative filtering
      await trackUserInteraction(userId, catalogItem.id, 'borrow', 1.0);
      
      return borrowedItemResult;
    } catch (error) {
      console.error('Error borrowing item:', error);
      throw error;
    }
  }

  /**
   * Get borrowed items for a user
   */
  async getBorrowedItems(userId: string, status?: string): Promise<BorrowedItem[]> {
    let query = `
      SELECT * FROM borrowed_items 
      WHERE user_id = $1
    `;
    const values: any[] = [userId];

    if (status) {
      query += ` AND status = $2`;
      values.push(status);
    }

    query += ` ORDER BY borrowed_at DESC`;

    try {
      const result = await dbPool.query(query, values);
      return (result as any).rows.map(this.mapRowToBorrowedItem);
    } catch (error) {
      console.error('Error getting borrowed items:', error);
      throw error;
    }
  }

  /**
   * Get a specific borrowed item
   */
  async getBorrowedItem(id: string): Promise<BorrowedItem | null> {
    const query = `SELECT * FROM borrowed_items WHERE id = $1`;

    try {
      const result = await dbPool.query(query, [id]);
      return (result as any).rows.length > 0 ? this.mapRowToBorrowedItem((result as any).rows[0]) : null;
    } catch (error) {
      console.error('Error getting borrowed item:', error);
      throw error;
    }
  }

  /**
   * Renew a borrowed item
   */
  async renewItem(id: string, additionalDays: number = 30): Promise<BorrowedItem> {
    const borrowedItem = await this.getBorrowedItem(id);
    if (!borrowedItem) {
      throw new Error('Borrowed item not found');
    }

    if (borrowedItem.renewalCount >= borrowedItem.maxRenewals) {
      throw new Error('Maximum renewals exceeded');
    }

    if (borrowedItem.status !== 'ACTIVE') {
      throw new Error('Item cannot be renewed');
    }

    const newDueDate = new Date(new Date(borrowedItem.dueDate).getTime() + additionalDays * 24 * 60 * 60 * 1000);

    const query = `
      UPDATE borrowed_items 
      SET due_date = $1, renewal_count = renewal_count + 1, 
          status = 'RENEWED', updated_at = CURRENT_TIMESTAMP
      WHERE id = $2
      RETURNING *
    `;

    try {
      const result = await dbPool.query(query, [newDueDate.toISOString(), id]);
      return this.mapRowToBorrowedItem((result as any).rows[0]);
    } catch (error) {
      console.error('Error renewing item:', error);
      throw error;
    }
  }

  /**
   * Return a borrowed item
   */
  async returnItem(id: string): Promise<BorrowedItem> {
    const query = `
      UPDATE borrowed_items 
      SET returned_at = CURRENT_TIMESTAMP, status = 'RETURNED', updated_at = CURRENT_TIMESTAMP
      WHERE id = $1 AND status IN ('ACTIVE', 'RENEWED', 'OVERDUE')
      RETURNING *
    `;

    try {
      const result = await dbPool.query(query, [id]);
      if ((result as any).rows.length === 0) {
        throw new Error('Borrowed item not found or already returned');
      }
      
      const returnedItem = this.mapRowToBorrowedItem((result as any).rows[0]);
      
      // Track return interaction for collaborative filtering (negative signal)
      await trackUserInteraction(returnedItem.userId, returnedItem.catalogItemId, 'return', 0.3);
      
      // Update availability in catalog using callback
      if (this.onItemReturned) {
        try {
          console.log(`Triggering availability update for returned item: ${returnedItem.catalogItemId}`);
          await this.onItemReturned(returnedItem.catalogItemId);
          console.log(`Successfully updated availability for returned item: ${returnedItem.catalogItemId}`);
        } catch (error) {
          console.error('Failed to update catalog availability on return:', error);
        }
      } else {
        console.warn('No onItemReturned callback set - availability will not be updated');
      }
      
      return returnedItem;
    } catch (error) {
      console.error('Error returning item:', error);
      throw error;
    }
  }

  /**
   * Get borrowing statistics for a user
   */
  async getBorrowingStats(userId: string): Promise<BorrowingStats> {
    const query = `
      SELECT 
        COUNT(*) as total_borrowed,
        COUNT(CASE WHEN status IN ('ACTIVE', 'RENEWED') THEN 1 END) as currently_borrowed,
        COUNT(CASE WHEN status = 'OVERDUE' THEN 1 END) as overdue,
        SUM(renewal_count) as renewals_used,
        SUM(max_renewals - renewal_count) as available_renewals
      FROM borrowed_items 
      WHERE user_id = $1
    `;

    try {
      const result = await dbPool.query(query, [userId]);
      const row = (result as any).rows[0];
      
      return {
        totalBorrowed: parseInt(row.total_borrowed) || 0,
        currentlyBorrowed: parseInt(row.currently_borrowed) || 0,
        overdue: parseInt(row.overdue) || 0,
        renewalsUsed: parseInt(row.renewals_used) || 0,
        availableRenewals: parseInt(row.available_renewals) || 0,
      };
    } catch (error) {
      console.error('Error getting borrowing stats:', error);
      throw error;
    }
  }

  /**
   * Update overdue items
   */
  async updateOverdueItems(): Promise<number> {
    const query = `
      UPDATE borrowed_items 
      SET status = 'OVERDUE', updated_at = CURRENT_TIMESTAMP
      WHERE status IN ('ACTIVE', 'RENEWED') 
      AND due_date < CURRENT_TIMESTAMP
      AND returned_at IS NULL
    `;

    try {
      const result = await dbPool.query(query);
      return (result as any).rowCount || 0;
    } catch (error) {
      console.error('Error updating overdue items:', error);
      throw error;
    }
  }

  /**
   * Check if user can borrow more items
   */
  async canUserBorrow(userId: string, itemType: string): Promise<boolean> {
    const limits = this.getBorrowingLimits();
    const currentBorrowed = await this.getBorrowedItems(userId, 'ACTIVE');
    
    const typeCount = currentBorrowed.filter(item => item.itemType === itemType).length;
    
    switch (itemType) {
      case 'PHYSICAL_BOOK':
        return typeCount < limits.maxPhysicalBooks;
      case 'EBOOK':
        return typeCount < limits.maxEbooks;
      case 'AUDIOBOOK':
        return typeCount < limits.maxAudiobooks;
      case 'DVD':
        return typeCount < limits.maxDvds;
      default:
        return typeCount < limits.maxOther;
    }
  }

  /**
   * Get borrowing limits
   */
  private getBorrowingLimits(): BorrowingLimits {
    return {
      maxPhysicalBooks: 10,
      maxEbooks: 5,
      maxAudiobooks: 5,
      maxDvds: 3,
      maxOther: 5,
      defaultLoanPeriodDays: 30,
      maxRenewals: 3,
    };
  }

  /**
   * Map database row to BorrowedItem
   */
  private mapRowToBorrowedItem(row: any): BorrowedItem {
    return {
      id: row.id,
      userId: row.user_id,
      catalogItemId: row.catalog_item_id,
      borrowedAt: row.borrowed_at,
      dueDate: row.due_date,
      returnedAt: row.returned_at,
      renewalCount: row.renewal_count,
      maxRenewals: row.max_renewals,
      transactionId: row.transaction_id,
      status: row.status,
      itemType: row.item_type,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  }
}