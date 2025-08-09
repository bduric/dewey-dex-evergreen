import request from 'supertest';
import app from '../app';
import { catalogService } from '../services/catalogService';

describe('Borrowing and Hold API Endpoints', () => {
  // Mock authentication token
  const authToken = 'Bearer mock_token_for_testing';
  
  beforeEach(() => {
    // Reset ILS availability before each test
    catalogService.setIlsAvailability(true);
  });
  
  describe('POST /api/catalog/borrow/:id', () => {
    it('should borrow an available item successfully', async () => {
      // First check that the item is available
      const availabilityCheck = await request(app).get('/api/catalog/availability/catalog_001');
      expect(availabilityCheck.status).toBe(200);
      expect(availabilityCheck.body.availability.isAvailable).toBe(true);
      
      // Borrow the item
      const response = await request(app)
        .post('/api/catalog/borrow/catalog_001')
        .set('Authorization', authToken);
      
      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('success', true);
      expect(response.body).toHaveProperty('message', 'Item borrowed successfully');
      expect(response.body).toHaveProperty('dueDate');
      expect(response.body).toHaveProperty('transactionId');
      expect(response.body).toHaveProperty('item');
      expect(response.body.item).toHaveProperty('id', 'catalog_001');
      
      // Check that availability has been updated
      expect(response.body.item.availability.availableCopies).toBe(
        availabilityCheck.body.availability.availableCopies - 1
      );
    });
    
    it('should return 401 when not authenticated', async () => {
      const response = await request(app).post('/api/catalog/borrow/catalog_001');
      
      expect(response.status).toBe(401);
      expect(response.body).toHaveProperty('error');
    });
    
    it('should return 404 when item does not exist', async () => {
      const response = await request(app)
        .post('/api/catalog/borrow/nonexistent_id')
        .set('Authorization', authToken);
      
      expect(response.status).toBe(404);
      expect(response.body).toHaveProperty('error', 'Item not found');
    });
    
    it('should return 400 when item is not available', async () => {
      // First borrow all available copies
      const availabilityCheck = await request(app).get('/api/catalog/availability/catalog_001');
      const availableCopies = availabilityCheck.body.availability.availableCopies;
      
      // Borrow all available copies
      for (let i = 0; i < availableCopies; i++) {
        await request(app)
          .post('/api/catalog/borrow/catalog_001')
          .set('Authorization', authToken);
      }
      
      // Try to borrow again
      const response = await request(app)
        .post('/api/catalog/borrow/catalog_001')
        .set('Authorization', authToken);
      
      expect(response.status).toBe(400);
      expect(response.body).toHaveProperty('error');
      expect(response.body.error).toContain('not available');
    });
    
    it('should return 503 when ILS is unavailable', async () => {
      // Simulate ILS unavailability
      catalogService.setIlsAvailability(false);
      
      const response = await request(app)
        .post('/api/catalog/borrow/catalog_001')
        .set('Authorization', authToken);
      
      expect(response.status).toBe(503);
      expect(response.body).toHaveProperty('error');
      expect(response.body.error).toContain('unavailable');
      expect(response.body).toHaveProperty('retryAfter');
    });
  });
  
  describe('POST /api/catalog/hold/:id', () => {
    it('should place a hold on an unavailable item successfully', async () => {
      // First make the item unavailable by borrowing all copies
      const availabilityCheck = await request(app).get('/api/catalog/availability/catalog_001');
      const availableCopies = availabilityCheck.body.availability.availableCopies;
      
      // Borrow all available copies
      for (let i = 0; i < availableCopies; i++) {
        await request(app)
          .post('/api/catalog/borrow/catalog_001')
          .set('Authorization', authToken);
      }
      
      // Place a hold
      const response = await request(app)
        .post('/api/catalog/hold/catalog_001')
        .set('Authorization', authToken);
      
      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('success', true);
      expect(response.body).toHaveProperty('message', 'Hold placed successfully');
      expect(response.body).toHaveProperty('holdPosition');
      expect(response.body).toHaveProperty('estimatedAvailabilityDate');
      expect(response.body).toHaveProperty('item');
      expect(response.body.item).toHaveProperty('id', 'catalog_001');
      
      // Check that hold queue has been updated
      expect(response.body.item.availability.holdQueueLength).toBe(
        availabilityCheck.body.availability.holdQueueLength + 1
      );
    });
    
    it('should return 401 when not authenticated', async () => {
      const response = await request(app).post('/api/catalog/hold/catalog_001');
      
      expect(response.status).toBe(401);
      expect(response.body).toHaveProperty('error');
    });
    
    it('should return 404 when item does not exist', async () => {
      const response = await request(app)
        .post('/api/catalog/hold/nonexistent_id')
        .set('Authorization', authToken);
      
      expect(response.status).toBe(404);
      expect(response.body).toHaveProperty('error', 'Item not found');
    });
    
    it('should return 400 when trying to place hold on available item', async () => {
      // Ensure the item is available
      const availabilityCheck = await request(app).get('/api/catalog/availability/catalog_004');
      expect(availabilityCheck.body.availability.isAvailable).toBe(true);
      
      // Try to place a hold
      const response = await request(app)
        .post('/api/catalog/hold/catalog_004')
        .set('Authorization', authToken);
      
      expect(response.status).toBe(400);
      expect(response.body).toHaveProperty('error');
      expect(response.body.error).toContain('currently available');
      expect(response.body).toHaveProperty('suggestion');
    });
    
    it('should return 503 when ILS is unavailable', async () => {
      // Simulate ILS unavailability
      catalogService.setIlsAvailability(false);
      
      const response = await request(app)
        .post('/api/catalog/hold/catalog_001')
        .set('Authorization', authToken);
      
      expect(response.status).toBe(503);
      expect(response.body).toHaveProperty('error');
      expect(response.body.error).toContain('unavailable');
      expect(response.body).toHaveProperty('retryAfter');
    });
  });
  
  describe('GET /api/catalog/availability/:id', () => {
    it('should return current availability status', async () => {
      const response = await request(app).get('/api/catalog/availability/catalog_001');
      
      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('item');
      expect(response.body).toHaveProperty('availability');
      expect(response.body.availability).toHaveProperty('isAvailable');
      expect(response.body.availability).toHaveProperty('availableCopies');
      expect(response.body.availability).toHaveProperty('totalCopies');
      expect(response.body.availability).toHaveProperty('holdQueueLength');
      expect(response.body.availability).toHaveProperty('lastUpdated');
    });
    
    it('should return 404 when item does not exist', async () => {
      const response = await request(app).get('/api/catalog/availability/nonexistent_id');
      
      expect(response.status).toBe(404);
      expect(response.body).toHaveProperty('error', 'Item not found');
    });
    
    it('should return 503 when ILS is unavailable', async () => {
      // Simulate ILS unavailability
      catalogService.setIlsAvailability(false);
      
      const response = await request(app).get('/api/catalog/availability/catalog_001');
      
      expect(response.status).toBe(503);
      expect(response.body).toHaveProperty('error');
      expect(response.body.error).toContain('unavailable');
      expect(response.body).toHaveProperty('retryAfter');
    });
  });
});