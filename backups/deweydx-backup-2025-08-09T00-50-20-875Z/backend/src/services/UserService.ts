import { IUserService } from './interfaces/IUserService';
import { User } from '../models/User';
import { ApiError } from '../utils/ApiError';
import { ServiceContainer } from './ServiceContainer';
import { PersonalList, PersonalListItem, PersonalListItemWithDetails } from '../models/PersonalList';
import { PersonalListDB } from '../models/PersonalListDB';
import { CatalogItem } from '@shared/types/catalog';
import { PersonalListItemWithDetails as PersonalListItemWithDetailsType } from '@shared/types/user';
import { trackUserInteraction } from '../utils/recommendationUtils';

// In-memory storage for user profiles
// In a real application, this would be replaced with a database
const userProfiles: Map<string, User & { id: string }> = new Map();

/**
 * User Service Implementation
 * Handles user profiles, preferences, and personal lists
 */
export class UserService implements IUserService {
  async initialize(): Promise<void> {
    console.log('User service initializing...');
    
    // Initialize the PersonalListDB
    try {
      await PersonalListDB.initialize();
      console.log('PersonalListDB initialized successfully');
    } catch (error) {
      console.error('Failed to initialize PersonalListDB:', error);
      // Don't throw here, as we can fall back to in-memory storage
    }
    
    console.log('User service initialized');
  }
  
  async shutdown(): Promise<void> {
    console.log('User service shutting down...');
    
    // Shutdown the PersonalListDB
    try {
      await PersonalListDB.shutdown();
      console.log('PersonalListDB shut down successfully');
    } catch (error) {
      console.error('Failed to shut down PersonalListDB:', error);
    }
    
    console.log('User service shut down');
  }
  
  /**
   * Get user profile by ID
   * @param userId User ID
   */
  async getUserProfile(userId: string): Promise<User & { id: string }> {
    try {
      // First check our local user profiles cache
      if (userProfiles.has(userId)) {
        return userProfiles.get(userId)!;
      }
      
      // If not found in cache, try to get from auth service
      const userDb = new (await import('./UserDatabaseService')).UserDatabaseService();
      
      // Get user from database service
      const user = await userDb.findUserById(userId);
      
      if (!user) {
        throw new ApiError('USER_NOT_FOUND', 'User not found', 404);
      }
      
      // Cache the user profile
      userProfiles.set(userId, user);
      
      return user;
    } catch (error) {
      if (error instanceof ApiError) {
        throw error;
      }
      throw new ApiError('PROFILE_FETCH_ERROR', 'Failed to fetch user profile', 500);
    }
  }
  
  /**
   * Update user profile information
   * @param userId User ID
   * @param profileData Profile data to update
   */
  async updateUserProfile(userId: string, profileData: Partial<User>): Promise<User & { id: string }> {
    try {
      // Get current user profile
      const currentProfile = await this.getUserProfile(userId);
      
      if (!currentProfile) {
        throw new ApiError('USER_NOT_FOUND', 'User not found', 404);
      }
      
      // Validate update data
      if (profileData.email && profileData.email !== currentProfile.email) {
        if (!User.isValidEmail(profileData.email)) {
          throw new ApiError('VALIDATION_ERROR', 'Invalid email format', 400);
        }
        
        // Check if email is already in use by another user
        const authService = ServiceContainer.getInstance().getAuthService();
        const userDb = new (await import('./UserDatabaseService')).UserDatabaseService();
        const existingUser = await userDb.findUserByEmail(profileData.email);
        if (existingUser && existingUser.id !== userId) {
          throw new ApiError('EMAIL_IN_USE', 'Email is already in use', 409);
        }
      }
      
      if (profileData.name && !User.isValidName(profileData.name)) {
        throw new ApiError('VALIDATION_ERROR', 'Invalid name format', 400);
      }
      
      // Filter out fields that shouldn't be updated
      const allowedFields = ['name', 'email', 'interests'];
      const filteredProfileData: Partial<User> = {};
      
      for (const [key, value] of Object.entries(profileData)) {
        if (allowedFields.includes(key)) {
          (filteredProfileData as any)[key] = value;
        }
      }
      
      // Update profile in database
      const authService = ServiceContainer.getInstance().getAuthService();
      const userDb = (authService as any).userDb;
      
      if (!userDb || !userDb.updateUserProfile) {
        throw new ApiError('SERVICE_ERROR', 'User database service not available', 500);
      }
      
      const updatedProfile = await userDb.updateUserProfile(userId, filteredProfileData);
      
      if (!updatedProfile) {
        throw new ApiError('USER_NOT_FOUND', 'User not found', 404);
      }
      
      // Clear cache to force fresh data load
      userProfiles.delete(userId);
      
      // Update local cache with fresh data
      userProfiles.set(userId, updatedProfile);
      
      return updatedProfile;
    } catch (error) {
      if (error instanceof ApiError) {
        throw error;
      }
      throw new ApiError('PROFILE_UPDATE_ERROR', 'Failed to update user profile', 500);
    }
  }
  
  /**
   * Set user interests for personalization
   * @param userId User ID
   * @param interests Array of interest categories
   */
  async setUserInterests(userId: string, interests: string[]): Promise<User & { id: string }> {
    try {
      // Get current user profile
      const currentProfile = await this.getUserProfile(userId);
      
      if (!currentProfile) {
        throw new ApiError('USER_NOT_FOUND', 'User not found', 404);
      }
      
      // Validate interests
      if (!Array.isArray(interests)) {
        throw new ApiError('VALIDATION_ERROR', 'Interests must be an array', 400);
      }
      
      // Update interests in the database
      const authService = ServiceContainer.getInstance().getAuthService();
      const userDb = new (await import('./UserDatabaseService')).UserDatabaseService();
      const success = await userDb.updateUserInterests(userId, interests);
      
      if (!success) {
        throw new ApiError('DATABASE_ERROR', 'Failed to update interests in database', 500);
      }
      
      // Clear cache to force fresh data load
      userProfiles.delete(userId);
      
      // Get updated profile from database
      const updatedProfile = await this.getUserProfile(userId);
      
      return updatedProfile;
    } catch (error) {
      if (error instanceof ApiError) {
        throw error;
      }
      throw new ApiError('INTERESTS_UPDATE_ERROR', 'Failed to update user interests', 500);
    }
  }
  
  /**
   * Get user's personal list items
   * @param userId User ID
   */
  async getPersonalList(userId: string): Promise<PersonalListItemWithDetailsType[]> {
    try {
      // Verify user exists
      await this.getUserProfile(userId);
      
      // Get catalog service for item details
      const catalogService = ServiceContainer.getInstance().getCatalogService();
      
      // Use the database implementation to get personal list items with details
      return await PersonalListDB.getPersonalListWithDetails(userId, async (itemId: string): Promise<CatalogItem> => {
        try {
          // Try to get catalog item details from catalog service
          if (catalogService && typeof catalogService.getItemById === 'function') {
            const item = await catalogService.getItemById(itemId);
            if (item) {
              return item;
            }
          }
          // Fallback catalog item if service not available or item not found
          return {
              id: itemId,
              ilsId: `ILS-${itemId}`,
              title: `Item ${itemId}`,
              authors: ['Unknown Author'],

              isbn: undefined,
              genres: ['Unknown Genre'],

              synopsis: 'Item description not available',

              publicationYear: new Date().getFullYear(),
              itemType: 'PHYSICAL_BOOK',
              coverImageUrl: undefined,
              availability: {
                isAvailable: true,
                totalCopies: 1,
                availableCopies: 1,
                holdQueueLength: 0
              },
              rating: 0,
              createdAt: new Date(),
              updatedAt: new Date()
            };
        } catch (error) {
          console.error(`Failed to get details for item ${itemId}:`, error);
          // Return a placeholder item
          return {
            id: itemId,
            ilsId: 'unknown',
            title: 'Unknown Item',
            authors: ['Unknown'],
            genres: [],
            synopsis: 'Item details unavailable',
            publicationYear: 0,
            itemType: 'PHYSICAL_BOOK',
            availability: {
              isAvailable: false,
              totalCopies: 0,
              availableCopies: 0,
              holdQueueLength: 0
            },
            createdAt: new Date(),
            updatedAt: new Date()
          };
        }
      });
    } catch (error) {
      if (error instanceof ApiError) {
        throw error;
      }
      throw new ApiError('LIST_FETCH_ERROR', 'Failed to fetch personal list', 500);
    }
  }
  
  /**
   * Add item to user's personal list
   * @param userId User ID
   * @param itemId Catalog item ID
   */
  async addToPersonalList(userId: string, itemId: string): Promise<PersonalListItem> {
    try {
      // Verify user exists
      await this.getUserProfile(userId);
      
      // Verify catalog item exists (in a real app)
      // For now, we'll just check if the ID is valid
      if (!itemId || typeof itemId !== 'string') {
        throw new ApiError('VALIDATION_ERROR', 'Invalid catalog item ID', 400);
      }
      
      // Validate the item
      const validationErrors = PersonalList.validate({ userId, catalogItemId: itemId });
      if (validationErrors.length > 0) {
        throw new ApiError('VALIDATION_ERROR', validationErrors.join(', '), 400);
      }
      
      // Use the database implementation to add the item to the personal list
      const result = await PersonalListDB.addToPersonalList(userId, itemId);
      
      // Track user interaction for collaborative filtering
      await trackUserInteraction(userId, itemId, 'wishlist', 0.7);
      
      return result;
    } catch (error) {
      if (error instanceof ApiError) {
        throw error;
      }
      throw new ApiError('LIST_ADD_ERROR', 'Failed to add item to personal list', 500);
    }
  }
  
  /**
   * Remove item from user's personal list
   * @param userId User ID
   * @param itemId Catalog item ID
   */
  async removeFromPersonalList(userId: string, itemId: string): Promise<boolean> {
    try {
      // Verify user exists
      await this.getUserProfile(userId);
      
      // Use the database implementation to remove the item from the personal list
      const result = await PersonalListDB.removeFromPersonalList(userId, itemId);
      
      // Track removal interaction for collaborative filtering (negative signal)
      if (result) {
        await trackUserInteraction(userId, itemId, 'wishlist_remove', 0.1);
      }
      
      return result;
    } catch (error) {
      if (error instanceof ApiError) {
        throw error;
      }
      throw new ApiError('LIST_REMOVE_ERROR', 'Failed to remove item from personal list', 500);
    }
  }
}