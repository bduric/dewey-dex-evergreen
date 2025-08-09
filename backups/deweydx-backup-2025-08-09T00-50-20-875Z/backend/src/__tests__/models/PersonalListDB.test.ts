import { PersonalListDB } from '../../models/PersonalListDB';
import { Pool } from 'pg';
import { ApiError } from '../../utils/ApiError';

// Mock the pg Pool
jest.mock('pg', () => {
  const mockPool = {
    connect: jest.fn().mockResolvedValue({
      release: jest.fn()
    }),
    query: jest.fn(),
    end: jest.fn().mockResolvedValue(undefined)
  };
  
  return {
    Pool: jest.fn(() => mockPool)
  };
});

describe('PersonalListDB', () => {
  let mockPool: any;
  
  beforeEach(() => {
    // Get the mocked pool instance
    mockPool = (Pool as jest.Mock).mock.results[0]?.value || new (Pool as any)();
    
    // Reset all mocks
    jest.clearAllMocks();
  });
  
  describe('initialize', () => {
    it('should initialize the database connection pool', async () => {
      await PersonalListDB.initialize();
      
      expect(Pool).toHaveBeenCalled();
      expect(mockPool.connect).toHaveBeenCalled();
    });
    
    it('should throw an error if database connection fails', async () => {
      mockPool.connect.mockRejectedValueOnce(new Error('Connection failed'));
      
      await expect(PersonalListDB.initialize()).rejects.toThrow('Database connection failed');
    });
  });
  
  describe('shutdown', () => {
    it('should close the database connection pool', async () => {
      await PersonalListDB.initialize();
      await PersonalListDB.shutdown();
      
      expect(mockPool.end).toHaveBeenCalled();
    });
  });
  
  describe('getPersonalList', () => {
    it('should return personal list items for a user', async () => {
      const userId = 'user_123';
      const mockItems = [
        {
          id: 'pl_1',
          user_id: userId,
          catalog_item_id: 'item_1',
          added_at: new Date()
        },
        {
          id: 'pl_2',
          user_id: userId,
          catalog_item_id: 'item_2',
          added_at: new Date()
        }
      ];
      
      mockPool.query.mockResolvedValueOnce({ rows: mockItems });
      
      await PersonalListDB.initialize();
      const result = await PersonalListDB.getPersonalList(userId);
      
      expect(mockPool.query).toHaveBeenCalledWith(
        expect.stringContaining('SELECT * FROM personal_list'),
        [userId]
      );
      
      expect(result).toHaveLength(2);
      expect(result[0]).toEqual({
        id: mockItems[0].id,
        userId: mockItems[0].user_id,
        catalogItemId: mockItems[0].catalog_item_id,
        addedAt: mockItems[0].added_at
      });
    });
    
    it('should throw an ApiError if database query fails', async () => {
      mockPool.query.mockRejectedValueOnce(new Error('Query failed'));
      
      await PersonalListDB.initialize();
      await expect(PersonalListDB.getPersonalList('user_123')).rejects.toThrow(ApiError);
    });
  });
  
  describe('getPersonalListWithDetails', () => {
    it('should return personal list items with catalog item details', async () => {
      const userId = 'user_123';
      const mockItems = [
        {
          id: 'pl_1',
          user_id: userId,
          catalog_item_id: 'item_1',
          added_at: new Date()
        },
        {
          id: 'pl_2',
          user_id: userId,
          catalog_item_id: 'item_2',
          added_at: new Date()
        }
      ];
      
      mockPool.query.mockResolvedValueOnce({ rows: mockItems });
      
      const mockGetCatalogItem = jest.fn()
        .mockImplementation((itemId) => ({
          id: itemId,
          title: `Title for ${itemId}`,
          authors: ['Author'],
          genres: ['Genre'],
          synopsis: 'Synopsis',
          publicationYear: 2023,
          itemType: 'PHYSICAL_BOOK',
          ilsId: `ILS-${itemId}`,
          availability: {
            isAvailable: true,
            totalCopies: 1,
            availableCopies: 1,
            holdQueueLength: 0
          }
        }));
      
      await PersonalListDB.initialize();
      const result = await PersonalListDB.getPersonalListWithDetails(userId, mockGetCatalogItem);
      
      expect(mockPool.query).toHaveBeenCalledWith(
        expect.stringContaining('SELECT * FROM personal_list'),
        [userId]
      );
      
      expect(mockGetCatalogItem).toHaveBeenCalledTimes(2);
      expect(mockGetCatalogItem).toHaveBeenCalledWith('item_1');
      expect(mockGetCatalogItem).toHaveBeenCalledWith('item_2');
      
      expect(result).toHaveLength(2);
      expect(result[0]).toEqual({
        id: mockItems[0].id,
        userId: mockItems[0].user_id,
        catalogItemId: mockItems[0].catalog_item_id,
        addedAt: mockItems[0].added_at,
        item: expect.objectContaining({
          id: mockItems[0].catalog_item_id,
          title: `Title for ${mockItems[0].catalog_item_id}`
        })
      });
    });
    
    it('should handle errors when getting catalog item details', async () => {
      const userId = 'user_123';
      const mockItems = [
        {
          id: 'pl_1',
          user_id: userId,
          catalog_item_id: 'item_1',
          added_at: new Date()
        }
      ];
      
      mockPool.query.mockResolvedValueOnce({ rows: mockItems });
      
      const mockGetCatalogItem = jest.fn()
        .mockRejectedValueOnce(new Error('Failed to get catalog item'));
      
      await PersonalListDB.initialize();
      const result = await PersonalListDB.getPersonalListWithDetails(userId, mockGetCatalogItem);
      
      expect(result).toHaveLength(1);
      expect(result[0].item).toEqual(expect.objectContaining({
        id: mockItems[0].catalog_item_id,
        title: 'Unknown Item'
      }));
    });
  });
  
  describe('addToPersonalList', () => {
    it('should add an item to the personal list', async () => {
      const userId = 'user_123';
      const itemId = 'item_1';
      
      // Mock check query (item doesn't exist)
      mockPool.query.mockResolvedValueOnce({ rowCount: 0 });
      
      // Mock insert query
      const mockInsertedItem = {
        id: 'pl_new',
        user_id: userId,
        catalog_item_id: itemId,
        added_at: new Date()
      };
      mockPool.query.mockResolvedValueOnce({ rows: [mockInsertedItem] });
      
      await PersonalListDB.initialize();
      const result = await PersonalListDB.addToPersonalList(userId, itemId);
      
      expect(mockPool.query).toHaveBeenCalledTimes(2);
      expect(mockPool.query).toHaveBeenNthCalledWith(
        1,
        expect.stringContaining('SELECT * FROM personal_list'),
        [userId, itemId]
      );
      expect(mockPool.query).toHaveBeenNthCalledWith(
        2,
        expect.stringContaining('INSERT INTO personal_list'),
        expect.arrayContaining([expect.any(String), userId, itemId, expect.any(Date)])
      );
      
      expect(result).toEqual({
        id: mockInsertedItem.id,
        userId: mockInsertedItem.user_id,
        catalogItemId: mockInsertedItem.catalog_item_id,
        addedAt: mockInsertedItem.added_at
      });
    });
    
    it('should return existing item if already in list', async () => {
      const userId = 'user_123';
      const itemId = 'item_1';
      
      // Mock check query (item exists)
      const mockExistingItem = {
        id: 'pl_existing',
        user_id: userId,
        catalog_item_id: itemId,
        added_at: new Date()
      };
      mockPool.query.mockResolvedValueOnce({ rowCount: 1, rows: [mockExistingItem] });
      
      await PersonalListDB.initialize();
      const result = await PersonalListDB.addToPersonalList(userId, itemId);
      
      expect(mockPool.query).toHaveBeenCalledTimes(1);
      expect(result).toEqual({
        id: mockExistingItem.id,
        userId: mockExistingItem.user_id,
        catalogItemId: mockExistingItem.catalog_item_id,
        addedAt: mockExistingItem.added_at
      });
    });
    
    it('should throw an ApiError if database query fails', async () => {
      mockPool.query.mockRejectedValueOnce(new Error('Query failed'));
      
      await PersonalListDB.initialize();
      await expect(PersonalListDB.addToPersonalList('user_123', 'item_1')).rejects.toThrow(ApiError);
    });
  });
  
  describe('removeFromPersonalList', () => {
    it('should remove an item from the personal list', async () => {
      const userId = 'user_123';
      const itemId = 'item_1';
      
      // Mock delete query (item exists and was deleted)
      mockPool.query.mockResolvedValueOnce({ rowCount: 1 });
      
      await PersonalListDB.initialize();
      const result = await PersonalListDB.removeFromPersonalList(userId, itemId);
      
      expect(mockPool.query).toHaveBeenCalledWith(
        expect.stringContaining('DELETE FROM personal_list'),
        [userId, itemId]
      );
      
      expect(result).toBe(true);
    });
    
    it('should return false if item was not found', async () => {
      const userId = 'user_123';
      const itemId = 'nonexistent_item';
      
      // Mock delete query (item doesn't exist)
      mockPool.query.mockResolvedValueOnce({ rowCount: 0 });
      
      await PersonalListDB.initialize();
      const result = await PersonalListDB.removeFromPersonalList(userId, itemId);
      
      expect(result).toBe(false);
    });
    
    it('should throw an ApiError if database query fails', async () => {
      mockPool.query.mockRejectedValueOnce(new Error('Query failed'));
      
      await PersonalListDB.initialize();
      await expect(PersonalListDB.removeFromPersonalList('user_123', 'item_1')).rejects.toThrow(ApiError);
    });
  });
});