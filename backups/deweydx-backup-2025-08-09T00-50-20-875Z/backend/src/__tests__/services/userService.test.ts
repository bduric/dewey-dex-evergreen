import { UserService } from '../../services/UserService';
import { ServiceContainer } from '../../services/ServiceContainer';
import { ApiError } from '../../utils/ApiError';
import { User } from '../../models/User';

// Mock the ServiceContainer
jest.mock('../../services/ServiceContainer', () => {
  return {
    ServiceContainer: {
      getInstance: jest.fn().mockReturnValue({
        getAuthService: jest.fn().mockReturnValue({
          getUserByEmail: jest.fn()
        })
      })
    }
  };
});

describe('UserService', () => {
  let userService: UserService;
  let mockUser: User & { id: string };
  
  beforeEach(() => {
    userService = new UserService();
    
    // Create a mock user
    mockUser = {
      id: 'user_123',
      libraryCardId: 'ABC-123456',
      email: 'test@example.com',
      name: 'Test User',
      hashedPassword: 'hashedpassword',
      interests: ['fiction', 'history'],
      isMinor: false,
      createdAt: new Date(),
      updatedAt: new Date()
    };
    
    // Reset the mocks
    jest.clearAllMocks();
  });
  
  describe('getUserProfile', () => {
    it('should return user profile if it exists in cache', async () => {
      // Manually set the user in the private cache
      await userService.updateUserProfile(mockUser.id, mockUser);
      
      const result = await userService.getUserProfile(mockUser.id);
      
      expect(result).toEqual(expect.objectContaining({
        id: mockUser.id,
        email: mockUser.email,
        name: mockUser.name
      }));
    });
    
    it('should throw an error if user is not found', async () => {
      await expect(userService.getUserProfile('nonexistent_id'))
        .rejects
        .toThrow(ApiError);
    });
  });
  
  describe('updateUserProfile', () => {
    it('should update user profile with valid data', async () => {
      // First add the user to the cache
      await userService.updateUserProfile(mockUser.id, mockUser);
      
      const updateData = {
        name: 'Updated Name',
        email: 'updated@example.com'
      };
      
      const result = await userService.updateUserProfile(mockUser.id, updateData);
      
      expect(result.name).toBe(updateData.name);
      expect(result.email).toBe(updateData.email);
      expect(result.updatedAt).toBeInstanceOf(Date);
    });
    
    it('should throw an error if email format is invalid', async () => {
      // First add the user to the cache
      await userService.updateUserProfile(mockUser.id, mockUser);
      
      const updateData = {
        email: 'invalid-email'
      };
      
      await expect(userService.updateUserProfile(mockUser.id, updateData))
        .rejects
        .toThrow(ApiError);
    });
    
    it('should throw an error if name format is invalid', async () => {
      // First add the user to the cache
      await userService.updateUserProfile(mockUser.id, mockUser);
      
      const updateData = {
        name: '1' // Too short
      };
      
      await expect(userService.updateUserProfile(mockUser.id, updateData))
        .rejects
        .toThrow(ApiError);
    });
    
    it('should throw an error if email is already in use', async () => {
      // First add the user to the cache
      await userService.updateUserProfile(mockUser.id, mockUser);
      
      // Mock the getUserByEmail to return a user (indicating email is in use)
      const mockAuthService = ServiceContainer.getInstance().getAuthService();
      (mockAuthService.getUserByEmail as jest.Mock).mockReturnValueOnce({ id: 'another_user' });
      
      const updateData = {
        email: 'existing@example.com'
      };
      
      await expect(userService.updateUserProfile(mockUser.id, updateData))
        .rejects
        .toThrow(ApiError);
    });
  });
  
  describe('setUserInterests', () => {
    it('should update user interests', async () => {
      // First add the user to the cache
      await userService.updateUserProfile(mockUser.id, mockUser);
      
      const newInterests = ['mystery', 'science'];
      
      const result = await userService.setUserInterests(mockUser.id, newInterests);
      
      expect(result.interests).toEqual(newInterests);
      expect(result.updatedAt).toBeInstanceOf(Date);
    });
    
    it('should throw an error if interests is not an array', async () => {
      // First add the user to the cache
      await userService.updateUserProfile(mockUser.id, mockUser);
      
      // @ts-ignore - Testing invalid input
      await expect(userService.setUserInterests(mockUser.id, 'not-an-array'))
        .rejects
        .toThrow(ApiError);
    });
  });
  
  describe('personal list management', () => {
    it('should add an item to personal list', async () => {
      const itemId = 'item_123';
      
      const result = await userService.addToPersonalList(mockUser.id, itemId);
      
      expect(result).toEqual(expect.objectContaining({
        userId: mockUser.id,
        itemId,
        addedAt: expect.any(Date)
      }));
    });
    
    it('should not duplicate items in personal list', async () => {
      const itemId = 'item_123';
      
      // Add the same item twice
      await userService.addToPersonalList(mockUser.id, itemId);
      const result = await userService.addToPersonalList(mockUser.id, itemId);
      
      // Get the list and verify there's only one instance
      const list = await userService.getPersonalList(mockUser.id);
      expect(list.length).toBe(1);
    });
    
    it('should remove an item from personal list', async () => {
      const itemId = 'item_123';
      
      // Add an item
      await userService.addToPersonalList(mockUser.id, itemId);
      
      // Remove it
      const removeResult = await userService.removeFromPersonalList(mockUser.id, itemId);
      expect(removeResult).toBe(true);
      
      // Verify it's gone
      const list = await userService.getPersonalList(mockUser.id);
      expect(list.length).toBe(0);
    });
    
    it('should return false when removing non-existent item', async () => {
      const result = await userService.removeFromPersonalList(mockUser.id, 'nonexistent_item');
      expect(result).toBe(false);
    });
  });
});