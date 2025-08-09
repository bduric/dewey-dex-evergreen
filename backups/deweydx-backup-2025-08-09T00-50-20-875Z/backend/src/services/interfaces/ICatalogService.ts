import { BaseService } from './BaseService';
import { CatalogItem, CatalogSearchOptions } from '@shared/types/catalog';

/**
 * Interface for Catalog Service
 * Handles library catalog data and ILS integration
 */
export interface ICatalogService extends BaseService {
  /**
   * Get catalog item by ID
   * @param itemId Item ID
   */
  getItemById(itemId: string): Promise<CatalogItem | null>;
  
  /**
   * Search catalog items
   * @param options Search options (query, pagination, filters, etc.)
   */
  searchItems(options: CatalogSearchOptions): Promise<{
    items: CatalogItem[];
    total: number;
    limit: number;
    offset: number;
  }>;
  
  /**
   * Get available catalog categories
   */
  getCategories(): Promise<string[]>;
  
  /**
   * Get recently added items
   * @param limit Number of items to return
   */
  getNewArrivals(limit?: number): Promise<CatalogItem[]>;
  
  /**
   * Get items by category
   * @param category Category name
   * @param limit Number of items to return
   */
  getItemsByCategory(category: string, limit?: number): Promise<CatalogItem[]>;
  
  /**
   * Process borrowing request
   * @param userId User ID
   * @param itemId Item ID
   */
  borrowItem(userId: string, itemId: string): Promise<any>;
  
  /**
   * Place hold on item
   * @param userId User ID
   * @param itemId Item ID
   */
  placeHold(userId: string, itemId: string): Promise<any>;
  
  /**
   * Check item availability
   * @param itemId Item ID
   */
  checkAvailability(itemId: string): Promise<any>;
}