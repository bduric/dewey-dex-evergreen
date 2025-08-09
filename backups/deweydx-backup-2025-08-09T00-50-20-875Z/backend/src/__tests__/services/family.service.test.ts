import { FamilyService } from '../../services/FamilyService';
import { ServiceContainer } from '../../services/ServiceContainer';
import { ApiError } from '../../utils/ApiError';

// Mock dependencies
jest.mock('../../services/ServiceContainer');

describe('FamilyService', () => {
  let familyService: FamilyService;
  let mockIlsService: any;
  let mockUserService: any;
  let mockAuthService: any;
  let mockServiceContainer: any;

  beforeEach(() => {
    // Create mock services
    mockIlsService = {
      validateLibraryCard: jest.fn(),
      getPatronInfo: jest.fn()
    };
    
    mockUserService = {
      getUserProfile: jest.fn()
    };
    
    mockAuthService = {
      addUser: jest.fn()
    };
    
    // Mock ServiceContainer
    mockServiceContainer = {
      getIlsService: jest.fn().mockReturnValue(mockIlsService),
      getUserService: jest.fn().mockReturnValue(mockUserService),
      getAuthService: jest.fn().mockReturnValue(mockAuthService)
    };
    
    (ServiceContainer.getInstance as jest.Mock).mockReturnValue(mockServiceContainer);
    
    // Create service instance
    familyService = new FamilyService();
  });

  describe('linkMinorAccount', () => {
    const parentUserId = 'parent123';
    const minorLibraryCardId = 'ABC-123456';
    
    it('should validate library card ID format', async () => {
      // Setup invalid library card ID
      const invalidLibraryCardId = 'invalid';
      
      // Execute and assert
      await expect(familyService.linkMinorAccount(parentUserId, invalidLibraryCardId))
        .rejects
        .toThrow(ApiError);
    });
    
    it('should verify parent user exists', async () => {
      // Setup parent user not found
      mockUserService.getUserProfile.mockRejectedValue(new ApiError('USER_NOT_FOUND', 'User not found', 404));
      
      // Execute and assert
      await expect(familyService.linkMinorAccount(parentUserId, minorLibraryCardId))
        .rejects
        .toThrow(ApiError);
    });
    
    it('should not allow minor accounts to link other accounts', async () => {
      // Setup parent user as minor
      mockUserService.getUserProfile.mockResolvedValue({
        id: parentUserId,
        isMinor: true
      });
      
      // Execute and assert
      await expect(familyService.linkMinorAccount(parentUserId, minorLibraryCardId))
        .rejects
        .toThrow(ApiError);
    });
    
    it('should validate library card with ILS', async () => {
      // Setup
      mockUserService.getUserProfile.mockResolvedValue({
        id: parentUserId,
        isMinor: false
      });
      mockIlsService.validateLibraryCard.mockResolvedValue(false);
      
      // Execute and assert
      await expect(familyService.linkMinorAccount(parentUserId, minorLibraryCardId))
        .rejects
        .toThrow(ApiError);
    });
    
    it('should successfully link a minor account', async () => {
      // Setup
      mockUserService.getUserProfile.mockResolvedValue({
        id: parentUserId,
        isMinor: false,
        libraryCardId: 'DEF-789012'
      });
      mockIlsService.validateLibraryCard.mockResolvedValue(true);
      mockIlsService.getPatronInfo.mockResolvedValue({
        name: 'Minor User',
        accountStatus: 'ACTIVE'
      });
      
      // Execute
      const result = await familyService.linkMinorAccount(parentUserId, minorLibraryCardId);
      
      // Assert
      expect(result).toHaveProperty('success', true);
      expect(result).toHaveProperty('parentUserId', parentUserId);
      expect(result).toHaveProperty('minorLibraryCardId', minorLibraryCardId);
    });
    
    it('should handle existing minor accounts', async () => {
      // Setup
      const minorUserId = 'minor456';
      mockUserService.getUserProfile.mockResolvedValue({
        id: parentUserId,
        isMinor: false,
        libraryCardId: 'DEF-789012'
      });
      mockIlsService.validateLibraryCard.mockResolvedValue(true);
      mockIlsService.getPatronInfo.mockResolvedValue({
        name: 'Minor User',
        accountStatus: 'ACTIVE'
      });
      
      // Mock existing minor user
      mockAuthService[Symbol.iterator] = function* () {
        yield {
          id: minorUserId,
          libraryCardId: minorLibraryCardId,
          isMinor: true
        };
      };
      Object.values = jest.fn().mockReturnValue([{
        id: minorUserId,
        libraryCardId: minorLibraryCardId,
        isMinor: true
      }]);
      
      // Execute
      const result = await familyService.linkMinorAccount(parentUserId, minorLibraryCardId);
      
      // Assert
      expect(result).toHaveProperty('success', true);
      expect(result).toHaveProperty('minorUserId', minorUserId);
    });
    
    it('should not allow linking a minor already linked to another parent', async () => {
      // Setup
      const minorUserId = 'minor456';
      const otherParentId = 'otherParent789';
      mockUserService.getUserProfile.mockResolvedValue({
        id: parentUserId,
        isMinor: false,
        libraryCardId: 'DEF-789012'
      });
      mockIlsService.validateLibraryCard.mockResolvedValue(true);
      mockIlsService.getPatronInfo.mockResolvedValue({
        name: 'Minor User',
        accountStatus: 'ACTIVE'
      });
      
      // Mock existing minor user with different parent
      mockAuthService[Symbol.iterator] = function* () {
        yield {
          id: minorUserId,
          libraryCardId: minorLibraryCardId,
          isMinor: true,
          parentUserId: otherParentId
        };
      };
      Object.values = jest.fn().mockReturnValue([{
        id: minorUserId,
        libraryCardId: minorLibraryCardId,
        isMinor: true,
        parentUserId: otherParentId
      }]);
      
      // Execute and assert
      await expect(familyService.linkMinorAccount(parentUserId, minorLibraryCardId))
        .rejects
        .toThrow(ApiError);
    });
  });

  describe('hasMinorAccessPermission', () => {
    const parentUserId = 'parent123';
    const minorId = 'minor456';
    
    it('should return false if minor user not found', async () => {
      // Setup
      mockUserService.getUserProfile.mockRejectedValue(new Error('User not found'));
      
      // Execute
      const result = await familyService.hasMinorAccessPermission(parentUserId, minorId);
      
      // Assert
      expect(result).toBe(false);
    });
    
    it('should return false if user is not a minor', async () => {
      // Setup
      mockUserService.getUserProfile.mockResolvedValue({
        id: minorId,
        isMinor: false
      });
      
      // Execute
      const result = await familyService.hasMinorAccessPermission(parentUserId, minorId);
      
      // Assert
      expect(result).toBe(false);
    });
    
    it('should return false if minor is linked to different parent', async () => {
      // Setup
      mockUserService.getUserProfile.mockResolvedValue({
        id: minorId,
        isMinor: true,
        parentUserId: 'differentParent'
      });
      
      // Execute
      const result = await familyService.hasMinorAccessPermission(parentUserId, minorId);
      
      // Assert
      expect(result).toBe(false);
    });
    
    it('should return true if parent has permission', async () => {
      // Setup
      mockUserService.getUserProfile.mockResolvedValue({
        id: minorId,
        isMinor: true,
        parentUserId: parentUserId
      });
      
      // Manually set up the family relationship for testing
      (familyService as any).familyRelationships = new Map([
        [parentUserId, [minorId]]
      ]);
      
      // Execute
      const result = await familyService.hasMinorAccessPermission(parentUserId, minorId);
      
      // Assert
      expect(result).toBe(true);
    });
  });
});