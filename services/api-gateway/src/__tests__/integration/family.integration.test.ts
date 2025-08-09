import request from 'supertest';
import { app } from '../../app';
import { ServiceContainer } from '../../services/ServiceContainer';
import { FamilyService } from '../../services/FamilyService';

// Mock dependencies
jest.mock('../../services/ServiceContainer');
jest.mock('../../middleware/authMiddleware', () => ({
  authMiddleware: (req: any, res: any, next: any) => {
    req.user = { id: 'test_user_id' };
    next();
  }
}));

describe('Family API Integration Tests', () => {
  let mockFamilyService: any;
  let mockServiceContainer: any;

  beforeEach(() => {
    // Create mock family service
    mockFamilyService = {
      linkMinorAccount: jest.fn(),
      getLinkedAccounts: jest.fn(),
      getFamilyActivity: jest.fn(),
      unlinkMinorAccount: jest.fn()
    };
    
    // Mock ServiceContainer
    mockServiceContainer = {
      getFamilyService: jest.fn().mockReturnValue(mockFamilyService)
    };
    
    (ServiceContainer.getInstance as jest.Mock).mockReturnValue(mockServiceContainer);
  });

  describe('POST /family/link-minor', () => {
    it('should link a minor account', async () => {
      // Setup
      const minorLibraryCardId = 'ABC-123456';
      const linkResult = {
        success: true,
        parentUserId: 'test_user_id',
        minorUserId: 'minor_id',
        minorLibraryCardId
      };
      
      mockFamilyService.linkMinorAccount.mockResolvedValue(linkResult);
      
      // Execute
      const response = await request(app)
        .post('/family/link-minor')
        .send({ minorLibraryCardId });
      
      // Assert
      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('data');
      expect(response.body.data).toEqual(linkResult);
      expect(mockFamilyService.linkMinorAccount).toHaveBeenCalledWith('test_user_id', minorLibraryCardId);
    });
    
    it('should return 400 if minorLibraryCardId is missing', async () => {
      // Execute
      const response = await request(app)
        .post('/family/link-minor')
        .send({});
      
      // Assert
      expect(response.status).toBe(400);
      expect(response.body).toHaveProperty('error');
      expect(response.body.error).toHaveProperty('code', 'VALIDATION_ERROR');
    });
  });

  describe('GET /family/accounts', () => {
    it('should return linked accounts', async () => {
      // Setup
      const linkedAccounts = [
        { id: 'minor1', name: 'Minor One' },
        { id: 'minor2', name: 'Minor Two' }
      ];
      
      mockFamilyService.getLinkedAccounts.mockResolvedValue(linkedAccounts);
      
      // Execute
      const response = await request(app)
        .get('/family/accounts');
      
      // Assert
      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('data');
      expect(response.body.data).toEqual(linkedAccounts);
      expect(mockFamilyService.getLinkedAccounts).toHaveBeenCalledWith('test_user_id');
    });
  });

  describe('GET /family/activity', () => {
    it('should return family activity', async () => {
      // Setup
      const familyActivity = [
        { id: 'activity1', title: 'Book 1', userName: 'Parent' },
        { id: 'activity2', title: 'Book 2', userName: 'Child' }
      ];
      
      mockFamilyService.getFamilyActivity.mockResolvedValue(familyActivity);
      
      // Execute
      const response = await request(app)
        .get('/family/activity');
      
      // Assert
      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('data');
      expect(response.body.data).toEqual(familyActivity);
      expect(mockFamilyService.getFamilyActivity).toHaveBeenCalledWith('test_user_id');
    });
  });

  describe('DELETE /family/unlink/:minorId', () => {
    it('should unlink a minor account', async () => {
      // Setup
      const minorId = 'minor_id';
      mockFamilyService.unlinkMinorAccount.mockResolvedValue(true);
      
      // Execute
      const response = await request(app)
        .delete(`/family/unlink/${minorId}`);
      
      // Assert
      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('data');
      expect(response.body.data).toHaveProperty('success', true);
      expect(mockFamilyService.unlinkMinorAccount).toHaveBeenCalledWith('test_user_id', minorId);
    });
  });
});