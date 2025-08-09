import { BaseService } from './BaseService';
import { User } from '../../models/User';
import { PersonalListItem, PersonalListItemWithDetails } from '../../models/PersonalList';
import { PersonalListItemWithDetails as PersonalListItemWithDetailsType } from '@shared/types/user';

/**
 * Interface for User Management Service
 * Handles user profiles, preferences, and personal lists
 */
export interface IUserService extends BaseService {
  /**
   * Get user profile by ID
   * @param userId User ID
   */
  getUserProfile(userId: string): Promise<User & { id: string }>;
  
  /**
   * Update user profile information
   * @param userId User ID
   * @param profileData Profile data to update
   */
  updateUserProfile(userId: string, profileData: Partial<User>): Promise<User & { id: string }>;
  
  /**
   * Set user interests for personalization
   * @param userId User ID
   * @param interests Array of interest categories
   */
  setUserInterests(userId: string, interests: string[]): Promise<User & { id: string }>;
  
  /**
   * Get user's personal list items
   * @param userId User ID
   */
  getPersonalList(userId: string): Promise<PersonalListItemWithDetailsType[]>;
  
  /**
   * Add item to user's personal list
   * @param userId User ID
   * @param itemId Catalog item ID
   */
  addToPersonalList(userId: string, itemId: string): Promise<PersonalListItem>;
  
  /**
   * Remove item from user's personal list
   * @param userId User ID
   * @param itemId Catalog item ID
   */
  removeFromPersonalList(userId: string, itemId: string): Promise<boolean>;
}