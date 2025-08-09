import { CacheService } from '../../services/cache.service';
import { RedisClient, CACHE_PREFIX } from '../../utils/redis';
import { CatalogItem } from '../../models/catalog.model';

// Mock Redis client
jest.mock('../../utils/redis');

describe('CacheService', () => {
  let cacheService: CacheService;
  let mockRedisClient: jest.Mocked<RedisClient>;

  const mockCatalogItem: CatalogItem = {
    id: 'item-1',
    ilsId: 'ils-1',
    title: 'Test Book',
    authors: ['Test Author'],
    genres: ['Fiction', 'Mystery'],
    synopsis: 'A test book',
    publicationYear: 2023,
    itemType: 'PHYSICAL_BOOK',
    coverImageUrl: 'http://example.com/cover.jpg',
    availability: {
      isAvailable: true,
      totalCopies: 5,
      availableCopies: 3,
      holdQueueLength: 0
    },
    createdAt: new Date(),
    updatedAt: new Date()
  };

  const mockCatalogItems: CatalogItem[] = [
    mockCatalogItem,
    {
      ...mockCatalogItem,
      id: 'item-2',
      ilsId: 'ils-2',
      title: 'Test Book 2',
      genres: ['Fiction', 'Sci-Fi']
    },
    {
      ...mockCatalogItem,
      id: 'item-3',
      ilsId: 'ils-3',
      title: 'Test Book 3',
      genres: ['Non-Fiction', 'Biography']
    }
  ];

  beforeEach(() => {
    // Clear all mocks
    jest.clearAllMocks();
    
    // Create a mock Redis client
    mockRedisClient = new RedisClient() as jest.Mocked<RedisClient>;
    
    // Create cache service with mock Redis client
    cacheService = new CacheService(mockRedisClient);
  });

  describe('getCatalogItem', () => {
    it('should return catalog item from cache if it exists', async () => {
      // Mock getJSON to return a catalog item
      mockRedisClient.getJSON = jest.fn().mockResolvedValue(mockCatalogItem);
      
      const result = await cacheService.getCatalogItem('item-1');
      
      expect(result).toEqual(mockCatalogItem);
      expect(mockRedisClient.getJSON).toHaveBeenCalledWith(`${CACHE_PREFIX.CATALOG_ITEM}item-1`);
    });
    
    it('should return null if catalog item is not in cache', async () => {
      // Mock getJSON to return null
      mockRedisClient.getJSON = jest.fn().mockResolvedValue(null);
      
      const result = await cacheService.getCatalogItem('non-existent');
      
      expect(result).toBeNull();
      expect(mockRedisClient.getJSON).toHaveBeenCalledWith(`${CACHE_PREFIX.CATALOG_ITEM}non-existent`);
    });
    
    it('should handle errors and return null', async () => {
      // Mock getJSON to throw an error
      mockRedisClient.getJSON = jest.fn().mockRejectedValue(new Error('Redis error'));
      
      const result = await cacheService.getCatalogItem('item-1');
      
      expect(result).toBeNull();
    });
  });

  describe('getMultipleCatalogItems', () => {
    it('should return multiple catalog items from cache', async () => {
      // Mock mget to return serialized catalog items
      mockRedisClient.mget = jest.fn().mockResolvedValue([
        JSON.stringify(mockCatalogItems[0]),
        JSON.stringify(mockCatalogItems[1]),
        null // Simulate one item not in cache
      ]);
      
      const result = await cacheService.getMultipleCatalogItems(['item-1', 'item-2', 'non-existent']);
      
      expect(result.size).toBe(2);
      expect(result.get('item-1')).toEqual(mockCatalogItems[0]);
      expect(result.get('item-2')).toEqual(mockCatalogItems[1]);
      expect(result.has('non-existent')).toBe(false);
    });
    
    it('should handle empty input array', async () => {
      const result = await cacheService.getMultipleCatalogItems([]);
      
      expect(result.size).toBe(0);
      expect(mockRedisClient.mget).not.toHaveBeenCalled();
    });
    
    it('should handle errors and return empty map', async () => {
      // Mock mget to throw an error
      mockRedisClient.mget = jest.fn().mockRejectedValue(new Error('Redis error'));
      
      const result = await cacheService.getMultipleCatalogItems(['item-1', 'item-2']);
      
      expect(result.size).toBe(0);
    });
  });

  describe('setCatalogItem', () => {
    it('should cache a catalog item and add to category sets', async () => {
      // Mock Redis methods
      mockRedisClient.setJSON = jest.fn().mockResolvedValue(undefined);
      mockRedisClient.sAdd = jest.fn().mockResolvedValue(1);
      mockRedisClient.expire = jest.fn().mockResolvedValue(undefined);
      
      await cacheService.setCatalogItem(mockCatalogItem);
      
      // Check if item was cached
      expect(mockRedisClient.setJSON).toHaveBeenCalledWith(
        `${CACHE_PREFIX.CATALOG_ITEM}${mockCatalogItem.id}`,
        expect.any(Number),
        mockCatalogItem
      );
      
      // Check if item was added to category sets
      expect(mockRedisClient.sAdd).toHaveBeenCalledTimes(2);
      expect(mockRedisClient.sAdd).toHaveBeenCalledWith(
        `${CACHE_PREFIX.CATALOG_CATEGORY}Fiction`,
        [mockCatalogItem.id]
      );
      expect(mockRedisClient.sAdd).toHaveBeenCalledWith(
        `${CACHE_PREFIX.CATALOG_CATEGORY}Mystery`,
        [mockCatalogItem.id]
      );
      
      // Check if category TTLs were set
      expect(mockRedisClient.expire).toHaveBeenCalledTimes(2);
    });
    
    it('should handle errors gracefully', async () => {
      // Mock setJSON to throw an error
      mockRedisClient.setJSON = jest.fn().mockRejectedValue(new Error('Redis error'));
      
      // This should not throw
      await expect(cacheService.setCatalogItem(mockCatalogItem)).resolves.not.toThrow();
    });
  });

  describe('invalidateCatalogItem', () => {
    it('should delete a catalog item from cache', async () => {
      // Mock del method
      mockRedisClient.del = jest.fn().mockResolvedValue(undefined);
      
      await cacheService.invalidateCatalogItem('item-1');
      
      expect(mockRedisClient.del).toHaveBeenCalledWith(`${CACHE_PREFIX.CATALOG_ITEM}item-1`);
    });
    
    it('should handle errors gracefully', async () => {
      // Mock del to throw an error
      mockRedisClient.del = jest.fn().mockRejectedValue(new Error('Redis error'));
      
      // This should not throw
      await expect(cacheService.invalidateCatalogItem('item-1')).resolves.not.toThrow();
    });
  });

  describe('invalidateCategory', () => {
    it('should delete a category and all its items from cache', async () => {
      // Mock Redis methods
      mockRedisClient.sMembers = jest.fn().mockResolvedValue(['item-1', 'item-2']);
      mockRedisClient.del = jest.fn().mockResolvedValue(undefined);
      mockRedisClient.mDel = jest.fn().mockResolvedValue(undefined);
      
      await cacheService.invalidateCategory('Fiction');
      
      // Check if category set was deleted
      expect(mockRedisClient.del).toHaveBeenCalledWith(`${CACHE_PREFIX.CATALOG_CATEGORY}Fiction`);
      
      // Check if all items in the category were invalidated
      expect(mockRedisClient.mDel).toHaveBeenCalledWith([
        `${CACHE_PREFIX.CATALOG_ITEM}item-1`,
        `${CACHE_PREFIX.CATALOG_ITEM}item-2`
      ]);
    });
    
    it('should handle empty category gracefully', async () => {
      // Mock sMembers to return empty array
      mockRedisClient.sMembers = jest.fn().mockResolvedValue([]);
      mockRedisClient.del = jest.fn().mockResolvedValue(undefined);
      
      await cacheService.invalidateCategory('EmptyCategory');
      
      expect(mockRedisClient.del).toHaveBeenCalledWith(`${CACHE_PREFIX.CATALOG_CATEGORY}EmptyCategory`);
      expect(mockRedisClient.mDel).not.toHaveBeenCalled();
    });
  });

  describe('warmCategoryCache', () => {
    it('should cache multiple items and create a category set', async () => {
      // Mock Redis methods
      mockRedisClient.setJSON = jest.fn().mockResolvedValue(undefined);
      mockRedisClient.sAdd = jest.fn().mockResolvedValue(3);
      mockRedisClient.expire = jest.fn().mockResolvedValue(undefined);
      
      await cacheService.warmCategoryCache('Fiction', mockCatalogItems);
      
      // Check if all items were cached
      expect(mockRedisClient.setJSON).toHaveBeenCalledTimes(3);
      
      // Check if category set was created with all item IDs
      expect(mockRedisClient.sAdd).toHaveBeenCalledWith(
        `${CACHE_PREFIX.CATALOG_CATEGORY}Fiction`,
        ['item-1', 'item-2', 'item-3']
      );
      
      // Check if category TTL was set
      expect(mockRedisClient.expire).toHaveBeenCalledWith(
        `${CACHE_PREFIX.CATALOG_CATEGORY}Fiction`,
        expect.any(Number)
      );
    });
  });

  describe('setCatalogSearchResults and getCatalogSearchResults', () => {
    it('should cache search results and retrieve them', async () => {
      // Mock Redis methods for setting
      mockRedisClient.setJSON = jest.fn().mockResolvedValue(undefined);
      
      // Cache search results
      await cacheService.setCatalogSearchResults('mystery books', mockCatalogItems);
      
      // Check if search results were cached
      expect(mockRedisClient.setJSON).toHaveBeenCalledWith(
        `${CACHE_PREFIX.CATALOG_SEARCH}mystery books`,
        expect.any(Number),
        ['item-1', 'item-2', 'item-3']
      );
      
      // Mock Redis methods for getting
      mockRedisClient.getJSON = jest.fn()
        .mockResolvedValueOnce(['item-1', 'item-2', 'item-3']) // First call for item IDs
      
      mockRedisClient.mget = jest.fn().mockResolvedValue([
        JSON.stringify(mockCatalogItems[0]),
        JSON.stringify(mockCatalogItems[1]),
        JSON.stringify(mockCatalogItems[2])
      ]);
      
      // Get search results
      const result = await cacheService.getCatalogSearchResults('mystery books');
      
      // Check if correct methods were called
      expect(mockRedisClient.getJSON).toHaveBeenCalledWith(`${CACHE_PREFIX.CATALOG_SEARCH}mystery books`);
      
      // Check if results match
      expect(result).toHaveLength(3);
    });
    
    it('should normalize search queries for consistent caching', async () => {
      // Mock Redis methods
      mockRedisClient.setJSON = jest.fn().mockResolvedValue(undefined);
      
      // Cache with different casing and spacing
      await cacheService.setCatalogSearchResults('  Mystery BOOKS  ', mockCatalogItems);
      
      // Check if normalized key was used
      expect(mockRedisClient.setJSON).toHaveBeenCalledWith(
        `${CACHE_PREFIX.CATALOG_SEARCH}mystery books`,
        expect.any(Number),
        expect.any(Array)
      );
    });
  });
});