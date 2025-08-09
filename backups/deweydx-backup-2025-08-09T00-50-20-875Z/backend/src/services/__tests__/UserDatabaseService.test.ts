import { UserDatabaseService } from '../UserDatabaseService';
import { ExtractedIDData } from '../../shared/src/types/idProcessing';
import { Pool } from 'pg';

// Mock pg Pool
jest.mock('pg', () => ({
  Pool: jest.fn().mockImplementation(() => ({
    query: jest.fn(),
    end: jest.fn()
  }))
}));

describe('UserDatabaseService', () => {
  let service: UserDatabaseService;
  let mockPool: jest.Mocked<Pool>;

  const mockExtractedData: ExtractedIDData = {
    documentType: 'DRIVERS_LICENSE',
    firstName: 'John',
    lastName: 'Doe',
    fullName: 'John Doe',
    address: '123 Main St',
    city: 'Anytown',
    state: 'CA',
    zipCode: '12345',
    dateOfBirth: '1990-01-01',
    imageUrl: 'https://storage.example.com/image.jpg',
    ocrConfidence: 0.95
  };

  beforeEach(() => {
    mockPool = new Pool() as jest.Mocked<Pool>;
    service = new UserDatabaseService(mockPool);
    jest.clearAllMocks();
  });

  describe('updateUserIDData', () => {
    it('successfully updates user ID data', async () => {
      const userId = 'user-123';
      const imageUrl = 'https://storage.example.com/image.jpg';

      mockPool.query.mockResolvedValue({
        rows: [{ id: userId }],
        command: 'UPDATE',
        rowCount: 1,
        oid: 0,
        fields: []
      });

      await service.updateUserIDData(userId, mockExtractedData, imageUrl);

      expect(mockPool.query).toHaveBeenCalledWith(
        expect.stringContaining('UPDATE users SET'),
        [
          mockExtractedData.documentType,
          imageUrl,
          mockExtractedData.firstName,
          mockExtractedData.lastName,
          mockExtractedData.fullName,
          mockExtractedData.address,
          mockExtractedData.city,
          mockExtractedData.state,
          mockExtractedData.zipCode,
          mockExtractedData.dateOfBirth,
          mockExtractedData.ocrConfidence,
          userId
        ]
      );
    });

    it('throws error when user not found', async () => {
      const userId = 'nonexistent-user';
      const imageUrl = 'https://storage.example.com/image.jpg';

      mockPool.query.mockResolvedValue({
        rows: [],
        command: 'UPDATE',
        rowCount: 0,
        oid: 0,
        fields: []
      });

      await expect(service.updateUserIDData(userId, mockExtractedData, imageUrl))
        .rejects.toThrow('User not found');
    });

    it('handles database connection errors', async () => {
      const userId = 'user-123';
      const imageUrl = 'https://storage.example.com/image.jpg';
      const dbError = new Error('Connection failed');

      mockPool.query.mockRejectedValue(dbError);

      await expect(service.updateUserIDData(userId, mockExtractedData, imageUrl))
        .rejects.toThrow('Connection failed');
    });

    it('handles null values in extracted data', async () => {
      const userId = 'user-123';
      const imageUrl = 'https://storage.example.com/image.jpg';
      const incompleteData: ExtractedIDData = {
        ...mockExtractedData,
        city: '',
        state: '',
        zipCode: ''
      };

      mockPool.query.mockResolvedValue({
        rows: [{ id: userId }],
        command: 'UPDATE',
        rowCount: 1,
        oid: 0,
        fields: []
      });

      await service.updateUserIDData(userId, incompleteData, imageUrl);

      expect(mockPool.query).toHaveBeenCalledWith(
        expect.stringContaining('UPDATE users SET'),
        expect.arrayContaining(['', '', ''])
      );
    });
  });

  describe('getUserIDData', () => {
    it('retrieves user ID data successfully', async () => {
      const userId = 'user-123';
      const mockUserData = {
        id: userId,
        id_document_type: 'DRIVERS_LICENSE',
        id_image_url: 'https://storage.example.com/image.jpg',
        id_first_name: 'John',
        id_last_name: 'Doe',
        id_full_name: 'John Doe',
        id_address: '123 Main St',
        id_city: 'Anytown',
        id_state: 'CA',
        id_zip_code: '12345',
        id_date_of_birth: '1990-01-01',
        ocr_confidence: 0.95,
        id_processed_at: new Date()
      };

      mockPool.query.mockResolvedValue({
        rows: [mockUserData],
        command: 'SELECT',
        rowCount: 1,
        oid: 0,
        fields: []
      });

      const result = await service.getUserIDData(userId);

      expect(result).toEqual({
        documentType: 'DRIVERS_LICENSE',
        firstName: 'John',
        lastName: 'Doe',
        fullName: 'John Doe',
        address: '123 Main St',
        city: 'Anytown',
        state: 'CA',
        zipCode: '12345',
        dateOfBirth: '1990-01-01',
        imageUrl: 'https://storage.example.com/image.jpg',
        ocrConfidence: 0.95
      });

      expect(mockPool.query).toHaveBeenCalledWith(
        expect.stringContaining('SELECT * FROM users WHERE id = $1'),
        [userId]
      );
    });

    it('returns null when user not found', async () => {
      const userId = 'nonexistent-user';

      mockPool.query.mockResolvedValue({
        rows: [],
        command: 'SELECT',
        rowCount: 0,
        oid: 0,
        fields: []
      });

      const result = await service.getUserIDData(userId);

      expect(result).toBeNull();
    });

    it('returns null when user has no ID data', async () => {
      const userId = 'user-123';
      const mockUserData = {
        id: userId,
        id_document_type: null,
        id_image_url: null,
        id_first_name: null,
        id_last_name: null,
        id_full_name: null,
        id_address: null,
        id_city: null,
        id_state: null,
        id_zip_code: null,
        id_date_of_birth: null,
        ocr_confidence: null,
        id_processed_at: null
      };

      mockPool.query.mockResolvedValue({
        rows: [mockUserData],
        command: 'SELECT',
        rowCount: 1,
        oid: 0,
        fields: []
      });

      const result = await service.getUserIDData(userId);

      expect(result).toBeNull();
    });
  });

  describe('deleteUserIDData', () => {
    it('successfully deletes user ID data', async () => {
      const userId = 'user-123';

      mockPool.query.mockResolvedValue({
        rows: [{ id: userId }],
        command: 'UPDATE',
        rowCount: 1,
        oid: 0,
        fields: []
      });

      await service.deleteUserIDData(userId);

      expect(mockPool.query).toHaveBeenCalledWith(
        expect.stringContaining('UPDATE users SET'),
        [userId]
      );

      // Verify all ID fields are set to NULL
      const query = mockPool.query.mock.calls[0][0];
      expect(query).toContain('id_document_type = NULL');
      expect(query).toContain('id_image_url = NULL');
      expect(query).toContain('id_first_name = NULL');
      expect(query).toContain('id_last_name = NULL');
    });

    it('throws error when user not found', async () => {
      const userId = 'nonexistent-user';

      mockPool.query.mockResolvedValue({
        rows: [],
        command: 'UPDATE',
        rowCount: 0,
        oid: 0,
        fields: []
      });

      await expect(service.deleteUserIDData(userId))
        .rejects.toThrow('User not found');
    });
  });

  describe('getUsersWithIDData', () => {
    it('retrieves all users with ID data', async () => {
      const mockUsers = [
        {
          id: 'user-1',
          id_document_type: 'DRIVERS_LICENSE',
          id_processed_at: new Date()
        },
        {
          id: 'user-2',
          id_document_type: 'STATE_ID',
          id_processed_at: new Date()
        }
      ];

      mockPool.query.mockResolvedValue({
        rows: mockUsers,
        command: 'SELECT',
        rowCount: 2,
        oid: 0,
        fields: []
      });

      const result = await service.getUsersWithIDData();

      expect(result).toHaveLength(2);
      expect(result[0].id).toBe('user-1');
      expect(result[1].id).toBe('user-2');

      expect(mockPool.query).toHaveBeenCalledWith(
        expect.stringContaining('WHERE id_document_type IS NOT NULL')
      );
    });

    it('returns empty array when no users have ID data', async () => {
      mockPool.query.mockResolvedValue({
        rows: [],
        command: 'SELECT',
        rowCount: 0,
        oid: 0,
        fields: []
      });

      const result = await service.getUsersWithIDData();

      expect(result).toEqual([]);
    });
  });
});