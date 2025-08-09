import { IFamilyService } from './interfaces/IFamilyService';
import { ApiError } from '../utils/ApiError';
import { ServiceContainer } from './ServiceContainer';
import { User } from '../models/User';

// In-memory storage for family relationships
// In a real application, this would be replaced with a database
const familyRelationships: Map<string, string[]> = new Map();

/**
 * Family Service Implementation
 * Manages family account linking and monitoring
 */
export class FamilyService implements IFamilyService {
  async initialize(): Promise<void> {
    console.log('Family service initializing...');
    console.log('Family service initialized');
  }
  
  async shutdown(): Promise<void> {
    console.log('Family service shutting down...');
    console.log('Family service shut down');
  }
  
  /**
   * Link minor account to parent account
   * @param parentUserId Parent user ID
   * @param minorLibraryCardId Minor's library card ID
   */
  async linkMinorAccount(parentUserId: string, minorLibraryCardId: string): Promise<any> {
    try {
      // Validate library card ID format
      if (!User.isValidLibraryCardId(minorLibraryCardId)) {
        throw new ApiError('VALIDATION_ERROR', 'Invalid library card ID format', 400);
      }
      
      // Get services
      const ilsService = ServiceContainer.getInstance().getIlsService();
      const authService = ServiceContainer.getInstance().getAuthService();
      const userService = ServiceContainer.getInstance().getUserService();
      
      // Verify parent user exists
      const parentUser = await userService.getUserProfile(parentUserId);
      if (!parentUser) {
        throw new ApiError('USER_NOT_FOUND', 'Parent user not found', 404);
      }
      
      // Verify parent is not a minor
      if (parentUser.isMinor) {
        throw new ApiError('PERMISSION_DENIED', 'Minor accounts cannot link other accounts', 403);
      }
      
      // Validate library card with ILS
      const isValid = await ilsService.validateLibraryCard(minorLibraryCardId);
      if (!isValid) {
        throw new ApiError('VALIDATION_ERROR', 'Invalid library card ID', 400);
      }
      
      // Get patron info from ILS to verify it's a minor account
      const patronInfo = await ilsService.getPatronInfo(minorLibraryCardId);
      
      // In a real implementation, we would check if the account is a minor account
      // and if the parent has permission to link it
      // For now, we'll mock this check
      const isMinorAccount = true; // Mock check
      
      if (!isMinorAccount) {
        throw new ApiError('VALIDATION_ERROR', 'The provided library card does not belong to a minor account', 400);
      }
      
      // Check if minor account already exists in our system
      let minorUser;
      try {
        // In a real application, we would query the database
        // For now, we'll check if the auth service has a user with this library card
        const allUsers = Array.from(Object.values(authService));
        minorUser = allUsers.find((u: any) => u.libraryCardId === minorLibraryCardId);
      } catch (error) {
        console.error('Error checking for existing minor account:', error);
      }
      
      let minorUserId;
      
      if (minorUser) {
        // Minor account already exists
        minorUserId = minorUser.id;
        
        // Check if minor is already linked to another parent
        if (minorUser.parentUserId && minorUser.parentUserId !== parentUserId) {
          throw new ApiError('CONFLICT', 'Minor account is already linked to another parent account', 409);
        }
        
        // Update minor account with parent user ID if not already set
        if (!minorUser.parentUserId) {
          minorUser.parentUserId = parentUserId;
          minorUser.updatedAt = new Date();
        }
      } else {
        // Create a new user account for the minor
        // In a real application, this would be a database operation
        // For now, we'll mock this
        minorUserId = `minor_${Date.now()}`;
        
        // Create a mock user for the minor
        const newMinorUser = {
          id: minorUserId,
          libraryCardId: minorLibraryCardId,
          email: `minor_${minorLibraryCardId}@example.com`, // Mock email
          name: patronInfo.name || 'Minor User',
          hashedPassword: '', // No password for minor accounts
          interests: [],
          isMinor: true,
          parentUserId: parentUserId,
          createdAt: new Date(),
          updatedAt: new Date()
        };
        
        // In a real application, we would save this to the database
        // For now, we'll mock this by adding to the auth service
        if (typeof (authService as any).addUser === 'function') {
          (authService as any).addUser(newMinorUser);
        }
      }
      
      // Update family relationships
      if (!familyRelationships.has(parentUserId)) {
        familyRelationships.set(parentUserId, []);
      }
      
      const minorIds = familyRelationships.get(parentUserId)!;
      if (!minorIds.includes(minorUserId)) {
        minorIds.push(minorUserId);
      }
      
      return {
        success: true,
        parentUserId,
        minorUserId,
        minorLibraryCardId
      };
    } catch (error) {
      if (error instanceof ApiError) {
        throw error;
      }
      throw new ApiError('LINK_ERROR', 'Failed to link minor account', 500);
    }
  }
  
  /**
   * Get linked family accounts
   * @param parentUserId Parent user ID
   */
  async getLinkedAccounts(parentUserId: string): Promise<any[]> {
    try {
      // Verify parent user exists
      const userService = ServiceContainer.getInstance().getUserService();
      const parentUser = await userService.getUserProfile(parentUserId);
      
      if (!parentUser) {
        throw new ApiError('USER_NOT_FOUND', 'Parent user not found', 404);
      }
      
      // Verify parent is not a minor
      if (parentUser.isMinor) {
        throw new ApiError('PERMISSION_DENIED', 'Minor accounts cannot have linked accounts', 403);
      }
      
      // Get linked minor accounts
      const minorIds = familyRelationships.get(parentUserId) || [];
      
      // Get details for each minor account
      const minorAccounts = [];
      
      for (const minorId of minorIds) {
        try {
          const minorUser = await userService.getUserProfile(minorId);
          if (minorUser) {
            // Don't include sensitive information
            minorAccounts.push({
              id: minorId,
              name: minorUser.name,
              libraryCardId: minorUser.libraryCardId,
              isMinor: minorUser.isMinor
            });
          }
        } catch (error) {
          console.error(`Error getting details for minor account ${minorId}:`, error);
        }
      }
      
      return minorAccounts;
    } catch (error) {
      if (error instanceof ApiError) {
        throw error;
      }
      throw new ApiError('FETCH_ERROR', 'Failed to fetch linked accounts', 500);
    }
  }
  
  /**
   * Get family borrowing activity
   * @param parentUserId Parent user ID
   */
  async getFamilyActivity(parentUserId: string): Promise<any[]> {
    try {
      // Verify parent user exists and get linked accounts
      const linkedAccounts = await this.getLinkedAccounts(parentUserId);
      
      // Get ILS service
      const ilsService = ServiceContainer.getInstance().getIlsService();
      
      // Get parent user
      const userService = ServiceContainer.getInstance().getUserService();
      const parentUser = await userService.getUserProfile(parentUserId);
      
      // Get checkout history for parent and all linked accounts
      const allActivity: any[] = [];
      
      // Add parent's activity
      try {
        const parentActivity = await ilsService.getCheckoutHistory(parentUser.libraryCardId);
        parentActivity.forEach(item => {
          allActivity.push({
            ...item,
            userType: 'PARENT',
            userName: parentUser.name
          });
        });
      } catch (error) {
        console.error('Error getting parent checkout history:', error);
      }
      
      // Add minors' activity
      for (const minorAccount of linkedAccounts) {
        try {
          const minorActivity = await ilsService.getCheckoutHistory(minorAccount.libraryCardId);
          minorActivity.forEach(item => {
            allActivity.push({
              ...item,
              userType: 'MINOR',
              userName: minorAccount.name,
              minorId: minorAccount.id
            });
          });
        } catch (error) {
          console.error(`Error getting checkout history for minor ${minorAccount.id}:`, error);
        }
      }
      
      // Sort by date (most recent first)
      allActivity.sort((a, b) => {
        const dateA = a.checkoutDate || a.dueDate || new Date(0);
        const dateB = b.checkoutDate || b.dueDate || new Date(0);
        return dateB.getTime() - dateA.getTime();
      });
      
      return allActivity;
    } catch (error) {
      if (error instanceof ApiError) {
        throw error;
      }
      throw new ApiError('FETCH_ERROR', 'Failed to fetch family activity', 500);
    }
  }
  
  /**
   * Unlink minor account
   * @param parentUserId Parent user ID
   * @param minorId Minor user ID
   */
  async unlinkMinorAccount(parentUserId: string, minorId: string): Promise<boolean> {
    try {
      // Check permission
      const hasPermission = await this.hasMinorAccessPermission(parentUserId, minorId);
      if (!hasPermission) {
        throw new ApiError('PERMISSION_DENIED', 'You do not have permission to unlink this account', 403);
      }
      
      // Get user service
      const userService = ServiceContainer.getInstance().getUserService();
      
      // Get minor user
      let minorUser;
      try {
        minorUser = await userService.getUserProfile(minorId);
      } catch (error) {
        throw new ApiError('USER_NOT_FOUND', 'Minor user not found', 404);
      }
      
      // Update minor user to remove parent link
      minorUser.parentUserId = undefined;
      minorUser.updatedAt = new Date();
      
      // Update family relationships
      if (familyRelationships.has(parentUserId)) {
        const minorIds = familyRelationships.get(parentUserId)!;
        const index = minorIds.indexOf(minorId);
        if (index !== -1) {
          minorIds.splice(index, 1);
        }
      }
      
      return true;
    } catch (error) {
      if (error instanceof ApiError) {
        throw error;
      }
      throw new ApiError('UNLINK_ERROR', 'Failed to unlink minor account', 500);
    }
  }
  
  /**
   * Check if user has permission to access minor account
   * @param parentUserId Parent user ID
   * @param minorId Minor user ID
   */
  async hasMinorAccessPermission(parentUserId: string, minorId: string): Promise<boolean> {
    try {
      // Get user service
      const userService = ServiceContainer.getInstance().getUserService();
      
      // Get minor user
      let minorUser;
      try {
        minorUser = await userService.getUserProfile(minorId);
      } catch (error) {
        return false;
      }
      
      // Check if minor is linked to parent
      if (!minorUser.isMinor || minorUser.parentUserId !== parentUserId) {
        return false;
      }
      
      // Check family relationships
      const minorIds = familyRelationships.get(parentUserId) || [];
      return minorIds.includes(minorId);
    } catch (error) {
      console.error('Error checking minor access permission:', error);
      return false;
    }
  }
}