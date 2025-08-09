import { BaseService } from './BaseService';

/**
 * Interface for Family Management Service
 * Manages family account linking and monitoring
 */
export interface IFamilyService extends BaseService {
  /**
   * Link minor account to parent account
   * @param parentUserId Parent user ID
   * @param minorLibraryCardId Minor's library card ID
   */
  linkMinorAccount(parentUserId: string, minorLibraryCardId: string): Promise<any>;
  
  /**
   * Get linked family accounts
   * @param parentUserId Parent user ID
   */
  getLinkedAccounts(parentUserId: string): Promise<any[]>;
  
  /**
   * Get family borrowing activity
   * @param parentUserId Parent user ID
   */
  getFamilyActivity(parentUserId: string): Promise<any[]>;
  
  /**
   * Unlink minor account
   * @param parentUserId Parent user ID
   * @param minorId Minor user ID
   */
  unlinkMinorAccount(parentUserId: string, minorId: string): Promise<boolean>;
  
  /**
   * Check if user has permission to access minor account
   * @param parentUserId Parent user ID
   * @param minorId Minor user ID
   */
  hasMinorAccessPermission(parentUserId: string, minorId: string): Promise<boolean>;
}