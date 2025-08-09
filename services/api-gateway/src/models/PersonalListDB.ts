import { Pool } from 'pg';
import { config } from '../config';
import { PersonalListItem, PersonalListItemWithDetails } from './PersonalList';
import { CatalogItem } from '@shared/types/catalog';
import { ApiError } from '../utils/ApiError';

/**
 * Database implementation for Personal List storage
 */
export class PersonalListDB {
  private static pool: Pool;
  
  /**
   * Initialize the database connection pool
   */
  static async initialize(): Promise<void> {
    if (!PersonalListDB.pool) {
      PersonalListDB.pool = new Pool({
        connectionString: config.database.url,
        max: config.database.pool.max,
        min: config.database.pool.min
      });
      
      // Test the connection
      try {
        const client = await PersonalListDB.pool.connect();
        client.release();
        console.log('Database connection established successfully');
      } catch (error) {
        console.error('Failed to connect to database:', error);
        throw new Error('Database connection failed');
      }
    }
  }
  
  /**
   * Shutdown the database connection pool
   */
  static async shutdown(): Promise<void> {
    if (PersonalListDB.pool) {
      await PersonalListDB.pool.end();
      console.log('Database connection pool closed');
    }
  }
  
  /**
   * Get all personal list items for a user
   * @param userId User ID
   * @returns Array of personal list items with catalog item details
   */
  static async getPersonalList(userId: string): Promise<PersonalListItem[]> {
    try {
      // Ensure pool is initialized
      if (!PersonalListDB.pool) {
        await PersonalListDB.initialize();
      }
      
      const query = `
        SELECT * FROM personal_list
        WHERE user_id = $1
        ORDER BY added_at DESC
      `;
      
      const result = await PersonalListDB.pool.query(query, [userId]);
      
      return result.rows.map(row => ({
        id: row.id,
        userId: row.user_id,
        catalogItemId: row.catalog_item_id,
        addedAt: row.added_at
      }));
    } catch (error) {
      console.error('Error fetching personal list:', error);
      throw new ApiError('DATABASE_ERROR', 'Failed to fetch personal list', 500);
    }
  }
  
  /**
   * Get personal list items with catalog item details
   * @param userId User ID
   * @param getCatalogItem Function to get catalog item details
   * @returns Array of personal list items with catalog item details
   */
  static async getPersonalListWithDetails(
    userId: string,
    getCatalogItem: (itemId: string) => Promise<CatalogItem>
  ): Promise<PersonalListItemWithDetails[]> {
    try {
      // Ensure pool is initialized
      if (!PersonalListDB.pool) {
        await PersonalListDB.initialize();
      }
      
      const items = await PersonalListDB.getPersonalList(userId);
      const itemsWithDetails: PersonalListItemWithDetails[] = [];
      
      for (const item of items) {
        try {
          const catalogItem = await getCatalogItem(item.catalogItemId);
          itemsWithDetails.push({
            ...item,
            catalogItem: catalogItem
          });
        } catch (error) {
          console.error(`Failed to get details for item ${item.catalogItemId}:`, error);
          // Include item without details
          itemsWithDetails.push({
            ...item,
            catalogItem: {
              id: item.catalogItemId,
              ilsId: 'unknown',
              title: 'Unknown Item',
              authors: ['Unknown'],

              isbn: undefined,
              genres: [],

              synopsis: 'Item details unavailable',

              publicationYear: 0,
              itemType: 'PHYSICAL_BOOK',
              coverImageUrl: undefined,
              availability: {
                isAvailable: false,
                totalCopies: 0,
                availableCopies: 0,
                holdQueueLength: 0
              },
              rating: 0,
              createdAt: new Date(),
              updatedAt: new Date()
            }
          });
        }
      }
      
      return itemsWithDetails;
    } catch (error) {
      console.error('Error fetching personal list with details:', error);
      throw new ApiError('DATABASE_ERROR', 'Failed to fetch personal list with details', 500);
    }
  }
  
  /**
   * Add item to personal list
   * @param userId User ID
   * @param itemId Catalog item ID
   * @returns Added personal list item
   */
  static async addToPersonalList(userId: string, itemId: string): Promise<PersonalListItem> {
    try {
      // Ensure pool is initialized
      if (!PersonalListDB.pool) {
        await PersonalListDB.initialize();
      }
      
      // Check if item already exists in the list
      const checkQuery = `
        SELECT * FROM personal_list
        WHERE user_id = $1 AND catalog_item_id = $2
      `;
      
      const checkResult = await PersonalListDB.pool.query(checkQuery, [userId, itemId]);
      
      if (checkResult.rowCount && checkResult.rowCount > 0) {
        // Item already exists, return it
        const existingItem = checkResult.rows[0];
        return {
          id: existingItem.id,
          userId: existingItem.user_id,
          catalogItemId: existingItem.catalog_item_id,
          addedAt: existingItem.added_at
        };
      }
      
      // Generate a unique ID
      const id = `pl_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
      
      // Add item to list
      const insertQuery = `
        INSERT INTO personal_list (id, user_id, catalog_item_id, added_at)
        VALUES ($1, $2, $3, $4)
        RETURNING *
      `;
      
      const now = new Date();
      const insertResult = await PersonalListDB.pool.query(insertQuery, [id, userId, itemId, now]);
      
      const newItem = insertResult.rows[0];
      return {
        id: newItem.id,
        userId: newItem.user_id,
        catalogItemId: newItem.catalog_item_id,
        addedAt: newItem.added_at
      };
    } catch (error) {
      console.error('Error adding item to personal list:', error);
      throw new ApiError('DATABASE_ERROR', 'Failed to add item to personal list', 500);
    }
  }
  
  /**
   * Remove item from personal list
   * @param userId User ID
   * @param itemId Catalog item ID
   * @returns True if item was removed, false if not found
   */
  static async removeFromPersonalList(userId: string, itemId: string): Promise<boolean> {
    try {
      // Ensure pool is initialized
      if (!PersonalListDB.pool) {
        await PersonalListDB.initialize();
      }
      
      const query = `
        DELETE FROM personal_list
        WHERE user_id = $1 AND catalog_item_id = $2
        RETURNING id
      `;
      
      const result = await PersonalListDB.pool.query(query, [userId, itemId]);
      
      return result.rowCount ? result.rowCount > 0 : false;
    } catch (error) {
      console.error('Error removing item from personal list:', error);
      throw new ApiError('DATABASE_ERROR', 'Failed to remove item from personal list', 500);
    }
  }
}