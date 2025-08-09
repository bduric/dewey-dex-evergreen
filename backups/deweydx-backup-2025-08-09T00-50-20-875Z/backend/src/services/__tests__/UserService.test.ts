import { UserService } from '../UserService';
import { ServiceContainer } from '../ServiceContainer';
import { ApiError } from '../../utils/ApiError';
import { PersonalListItem } from '../../models/PersonalList';

// Mock dependencies
jest.mock('../ServiceContainer');

describe('UserService - Personal List', () => {
  let userService: UserService;
  let mockAuthService: any;
  let mockCatalogService: any;
  
  beforeEach(() => {
    // Create mock user
    const mockUser = {
      id: 'user-123',
      libraryCardId: 'ABC-123456',
      email: 'test@example.com',
      name: 'Test User',
      hashedPassword: 'hashed-password',
      interests: ['fiction', 'history'],
      isMinor: false,
      createdAt: new Date(),
      updatedAt: new Date()
    };
    
    // Create mock catalog item
    const mockCatalogItem = {
      id: 'item-456',
      ilsId: 'ILS-456',
      title: 'Test Book',
      authors: ['Test Author'],
      genres: ['Fiction'],
      synopsis: 'Test synopsis',
      publicationYear: 2023,
      itemType: 'PHYSICAL_BOOK',
      availability: {
        isAvailable: true,
        totalCopies: 1,
        availableCopies: 1,
        holdQueueLength: 0
      }
    };
    
    // Mock auth service
    mockAuthService = {
      getUserById: jest.fn().mockResolvedValue(mockUser),
      getUserByEmail: jest.fn().mockResolvedValue(null)
    };
    
    // Mock catalog service
    mockCatalogService = {
      getItemById: jest.fn().mockResolvedValue(mockCatalogItem)
    };
    
    // Mock ServiceContainer
    (ServiceContainer.getInstance as jest.Mock).mockReturnValue({
      getAuthService: jest.fn().mockReturnValue(mockAuthService),
      getCatalogService: jest.fn().mockReturnValue(mockCatalogService),
      getUserService: jest.fn()
    });
    
    userService = new UserService();
  });
  
  afterEach(() => {
    jest.clearAllMocks();
  });
  
  describe('getPersonalList', () => {
    it('should return empty array when user has no items', async () => {
      const result = await userService.getPersonalList('user-123');
      expect(result).toEqual([]);
    });
    
    it('should return items with details when user has items', async () => {
      // Add an item to the user's list
      await userService.addToPersonalList('user-123', 'item-456');
      
      const result = await userService.getPersonalList('user-123');
      
      expect(result).toHaveLength(1);
      expect(result[0].userId).toBe('user-123');
      expect(result[0].catalogItemId).toBe('item-456');
      expect(result[0].item).toBeDefined();
      expect(result[0].item.title).toBe('Test Book');
    });
    
    it('should throw error when user does not exist', async () => {
      mockAuthService.getUserById.mockResolvedValueOnce(null);
      
      await expect(userService.getPersonalList('non-existent-user'))
        .rejects
        .toThrow(ApiError);
    });
  });
  
  describe('addToPersonalList', () => {
    it('should add item to personal list', async () => {
      const result = await userService.addToPersonalList('user-123', 'item-456');
      
      expect(result).toBeDefined();
      expect(result.userId).toBe('user-123');
      expect(result.catalogItemId).toBe('item-456');
      expect(result.id).toMatch(/^pl_\d+_[a-z0-9]+$/);
      expect(result.addedAt).toBeInstanceOf(Date);
    });
    
    it('should return existing item if already in list', async () => {
      const firstResult = await userService.addToPersonalList('user-123', 'item-456');
      const secondResult = await userService.addToPersonalList('user-123', 'item-456');
      
      expect(secondResult).toEqual(firstResult);
    });
    
    it('should throw error for invalid item ID', async () => {
      await expect(userService.addToPersonalList('user-123', ''))
        .rejects
        .toThrow(ApiError);
    });
    
    it('should throw error when user does not exist', async () => {
      mockAuthService.getUserById.mockResolvedValueOnce(null);
      
      await expect(userService.addToPersonalList('non-existent-user', 'item-456'))
        .rejects
        .toThrow(ApiError);
    });
  });
  
  describe('removeFromPersonalList', () => {
    it('should remove item from personal list', async () => {
      // Add item first
      await userService.addToPersonalList('user-123', 'item-456');
      
      // Then remove it
      const result = await userService.removeFromPersonalList('user-123', 'item-456');
      
      expect(result).toBe(true);
      
      // Verify it's removed
      const list = await userService.getPersonalList('user-123');
      expect(list).toHaveLength(0);
    });
    
    it('should return false if item not in list', async () => {
      const result = await userService.removeFromPersonalList('user-123', 'non-existent-item');
      expect(result).toBe(false);
    });
    
    it('should throw error when user does not exist', async () => {
      mockAuthService.getUserById.mockResolvedValueOnce(null);
      
      await expect(userService.removeFromPersonalList('non-existent-user', 'item-456'))
        .rejects
        .toThrow(ApiError);
    });
  });
});