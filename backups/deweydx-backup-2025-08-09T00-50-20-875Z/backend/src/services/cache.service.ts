import { RedisClient, CACHE_TTL, CACHE_PREFIX } from '../utils/redis';
import { logger } from '../utils/logger';
import { CatalogItem } from '../models/catalog.model';

/**
 * CacheService provides caching functionality for the application
 * with specific strategies for different data types
 */
export class CacheService {
  private redisClient: RedisClient;

  constructor(redisClient?: RedisClient) {
    this.redisClient = redisClient || new RedisClient();
  }

  /**
   * Get a catalog item from cache
   * @param itemId The catalog item ID
   * @returns The catalog item or null if not found
   */
  public async getCatalogItem(itemId: string): Promise<CatalogItem | null> {
    try {
      const key = `${CACHE_PREFIX.CATALOG_ITEM}${itemId}`;
      return await this.redisClient.getJSON<CatalogItem>(key);
    } catch (error) {
      logger.error('Error getting catalog item from cache', { error, itemId });
      return null;
    }
  }

  /**
   * Get multiple catalog items from cache
   * @param itemIds Array of catalog item IDs
   * @returns Map of item IDs to catalog items (only for items found in cache)
   */
  public async getMultipleCatalogItems(itemIds: string[]): Promise<Map<string, CatalogItem>> {
    try {
      const keys = itemIds.map(id => `${CACHE_PREFIX.CATALOG_ITEM}${id}`);
      const values = await this.redisClient.mget(keys);
      
      const result = new Map<string, CatalogItem>();
      
      values.forEach((value, index) => {
        if (value) {
          try {
            const item = JSON.parse(value) as CatalogItem;
            result.set(itemIds[index], item);
          } catch (e) {
            logger.error('Error parsing catalog item from cache', { error: e, itemId: itemIds[index] });
          }
        }
      });
      
      return result;
    } catch (error) {
      logger.error('Error getting multiple catalog items from cache', { error, itemIds });
      return new Map<string, CatalogItem>();
    }
  }

  /**
   * Cache a catalog item
   * @param item The catalog item to cache
   */
  public async setCatalogItem(item: CatalogItem): Promise<void> {
    try {
      const key = `${CACHE_PREFIX.CATALOG_ITEM}${item.id}`;
      await this.redisClient.setJSON(key, CACHE_TTL.CATALOG_ITEM, item);
      
      // Also add to category sets for faster category-based retrieval
      if (item.genres && item.genres.length > 0) {
        for (const genre of item.genres) {
          const categoryKey = `${CACHE_PREFIX.CATALOG_CATEGORY}${genre}`;
          await this.redisClient.sAdd(categoryKey, [item.id]);
          await this.redisClient.expire(categoryKey, CACHE_TTL.CATALOG_CATEGORY);
        }
      }
    } catch (error) {
      logger.error('Error caching catalog item', { error, itemId: item.id });
    }
  }

  /**
   * Cache multiple catalog items
   * @param items Array of catalog items to cache
   */
  public async setMultipleCatalogItems(items: CatalogItem[]): Promise<void> {
    try {
      // Process items in batches to avoid overwhelming Redis
      const batchSize = 50;
      for (let i = 0; i < items.length; i += batchSize) {
        const batch = items.slice(i, i + batchSize);
        await Promise.all(batch.map(item => this.setCatalogItem(item)));
      }
      
      logger.info(`Cached ${items.length} catalog items`);
    } catch (error) {
      logger.error('Error caching multiple catalog items', { error, count: items.length });
    }
  }

  /**
   * Get catalog items by category
   * @param category The category to get items for
   * @returns Array of item IDs in the category
   */
  public async getCatalogItemsByCategory(category: string): Promise<string[]> {
    try {
      const categoryKey = `${CACHE_PREFIX.CATALOG_CATEGORY}${category}`;
      return await this.redisClient.sMembers(categoryKey);
    } catch (error) {
      logger.error('Error getting catalog items by category from cache', { error, category });
      return [];
    }
  }

  /**
   * Delete a key from cache
   * @param key The key to delete
   */
  public async del(key: string): Promise<void> {
    try {
      await this.redisClient.del(key);
    } catch (error) {
      logger.error('Error deleting key from cache', { error, key });
    }
  }

  /**
   * Delete keys matching a pattern
   * @param pattern The pattern to match
   * @returns Number of keys deleted
   */
  public async deleteByPattern(pattern: string): Promise<number> {
    try {
      return await this.redisClient.deleteByPattern(pattern);
    } catch (error) {
      logger.error('Error deleting keys by pattern from cache', { error, pattern });
      return 0;
    }
  }

  /**
   * Invalidate a catalog item in cache
   * @param itemId The catalog item ID to invalidate
   */
  public async invalidateCatalogItem(itemId: string): Promise<void> {
    try {
      const key = `${CACHE_PREFIX.CATALOG_ITEM}${itemId}`;
      await this.redisClient.del(key);
    } catch (error) {
      logger.error('Error invalidating catalog item in cache', { error, itemId });
    }
  }

  /**
   * Invalidate multiple catalog items in cache
   * @param itemIds Array of catalog item IDs to invalidate
   */
  public async invalidateMultipleCatalogItems(itemIds: string[]): Promise<void> {
    try {
      const keys = itemIds.map(id => `${CACHE_PREFIX.CATALOG_ITEM}${id}`);
      await this.redisClient.mDel(keys);
    } catch (error) {
      logger.error('Error invalidating multiple catalog items in cache', { error, count: itemIds.length });
    }
  }

  /**
   * Invalidate a category in cache
   * @param category The category to invalidate
   */
  public async invalidateCategory(category: string): Promise<void> {
    try {
      const categoryKey = `${CACHE_PREFIX.CATALOG_CATEGORY}${category}`;
      
      // Get all item IDs in the category
      const itemIds = await this.redisClient.sMembers(categoryKey);
      
      // Delete the category set
      await this.redisClient.del(categoryKey);
      
      // Invalidate all items in the category
      if (itemIds.length > 0) {
        await this.invalidateMultipleCatalogItems(itemIds);
      }
    } catch (error) {
      logger.error('Error invalidating category in cache', { error, category });
    }
  }

  /**
   * Invalidate all catalog-related cache
   */
  public async invalidateAllCatalog(): Promise<void> {
    try {
      // Delete all catalog items
      const itemCount = await this.redisClient.deleteByPattern(`${CACHE_PREFIX.CATALOG_ITEM}*`);
      
      // Delete all catalog categories
      const categoryCount = await this.redisClient.deleteByPattern(`${CACHE_PREFIX.CATALOG_CATEGORY}*`);
      
      // Delete all catalog searches
      const searchCount = await this.redisClient.deleteByPattern(`${CACHE_PREFIX.CATALOG_SEARCH}*`);
      
      logger.info('Invalidated all catalog cache', { 
        itemCount, 
        categoryCount, 
        searchCount 
      });
    } catch (error) {
      logger.error('Error invalidating all catalog cache', { error });
    }
  }

  /**
   * Warm up cache for a category by pre-loading items
   * @param category The category to warm up
   * @param items The items to cache for this category
   */
  public async warmCategoryCache(category: string, items: CatalogItem[]): Promise<void> {
    try {
      logger.info(`Warming cache for category: ${category} with ${items.length} items`);
      
      // Cache all items
      await this.setMultipleCatalogItems(items);
      
      // Create category set with all item IDs
      const categoryKey = `${CACHE_PREFIX.CATALOG_CATEGORY}${category}`;
      const itemIds = items.map(item => item.id);
      
      await this.redisClient.sAdd(categoryKey, itemIds);
      await this.redisClient.expire(categoryKey, CACHE_TTL.CATALOG_CATEGORY);
      
      logger.info(`Successfully warmed cache for category: ${category}`);
    } catch (error) {
      logger.error('Error warming category cache', { error, category, count: items.length });
    }
  }

  /**
   * Cache search results
   * @param query The search query
   * @param results The search results
   */
  public async setCatalogSearchResults(query: string, results: CatalogItem[]): Promise<void> {
    try {
      // Normalize the query to create a consistent key
      const normalizedQuery = query.toLowerCase().trim();
      const key = `${CACHE_PREFIX.CATALOG_SEARCH}${normalizedQuery}`;
      
      // Cache the item IDs rather than the full items
      const itemIds = results.map(item => item.id);
      await this.redisClient.setJSON(key, CACHE_TTL.CATALOG_SEARCH, itemIds);
      
      // Also cache the individual items
      await this.setMultipleCatalogItems(results);
    } catch (error) {
      logger.error('Error caching search results', { error, query });
    }
  }

  /**
   * Get cached search results
   * @param query The search query
   * @returns The search results or null if not found
   */
  public async getCatalogSearchResults(query: string): Promise<CatalogItem[] | null> {
    try {
      // Normalize the query to create a consistent key
      const normalizedQuery = query.toLowerCase().trim();
      const key = `${CACHE_PREFIX.CATALOG_SEARCH}${normalizedQuery}`;
      
      // Get the cached item IDs
      const itemIds = await this.redisClient.getJSON<string[]>(key);
      if (!itemIds || itemIds.length === 0) {
        return null;
      }
      
      // Get the actual items from cache
      const itemsMap = await this.getMultipleCatalogItems(itemIds);
      
      // If we couldn't find all items, return null to trigger a fresh search
      if (itemsMap.size !== itemIds.length) {
        return null;
      }
      
      // Return the items in the original order
      return itemIds.map(id => itemsMap.get(id)!);
    } catch (error) {
      logger.error('Error getting search results from cache', { error, query });
      return null;
    }
  }

  /**
   * Cache new arrivals
   * @param items The new arrival items
   */
  public async setNewArrivals(items: CatalogItem[]): Promise<void> {
    try {
      const key = CACHE_PREFIX.NEW_ARRIVALS;
      
      // Cache the item IDs rather than the full items
      const itemIds = items.map(item => item.id);
      await this.redisClient.setJSON(key, CACHE_TTL.NEW_ARRIVALS, itemIds);
      
      // Also cache the individual items
      await this.setMultipleCatalogItems(items);
    } catch (error) {
      logger.error('Error caching new arrivals', { error });
    }
  }

  /**
   * Get cached new arrivals
   * @returns The new arrival items or null if not found
   */
  public async getNewArrivals(): Promise<CatalogItem[] | null> {
    try {
      const key = CACHE_PREFIX.NEW_ARRIVALS;
      
      // Get the cached item IDs
      const itemIds = await this.redisClient.getJSON<string[]>(key);
      if (!itemIds || itemIds.length === 0) {
        return null;
      }
      
      // Get the actual items from cache
      const itemsMap = await this.getMultipleCatalogItems(itemIds);
      
      // If we couldn't find all items, return null to trigger a fresh fetch
      if (itemsMap.size !== itemIds.length) {
        return null;
      }
      
      // Return the items in the original order
      return itemIds.map(id => itemsMap.get(id)!);
    } catch (error) {
      logger.error('Error getting new arrivals from cache', { error });
      return null;
    }
  }

  /**
   * Cache top titles
   * @param items The top title items
   */
  public async setTopTitles(items: CatalogItem[]): Promise<void> {
    try {
      const key = CACHE_PREFIX.TOP_TITLES;
      
      // Cache the item IDs rather than the full items
      const itemIds = items.map(item => item.id);
      await this.redisClient.setJSON(key, CACHE_TTL.TOP_TITLES, itemIds);
      
      // Also cache the individual items
      await this.setMultipleCatalogItems(items);
    } catch (error) {
      logger.error('Error caching top titles', { error });
    }
  }

  /**
   * Get cached top titles
   * @returns The top title items or null if not found
   */
  public async getTopTitles(): Promise<CatalogItem[] | null> {
    try {
      const key = CACHE_PREFIX.TOP_TITLES;
      
      // Get the cached item IDs
      const itemIds = await this.redisClient.getJSON<string[]>(key);
      if (!itemIds || itemIds.length === 0) {
        return null;
      }
      
      // Get the actual items from cache
      const itemsMap = await this.getMultipleCatalogItems(itemIds);
      
      // If we couldn't find all items, return null to trigger a fresh fetch
      if (itemsMap.size !== itemIds.length) {
        return null;
      }
      
      // Return the items in the original order
      return itemIds.map(id => itemsMap.get(id)!);
    } catch (error) {
      logger.error('Error getting top titles from cache', { error });
      return null;
    }
  }
}