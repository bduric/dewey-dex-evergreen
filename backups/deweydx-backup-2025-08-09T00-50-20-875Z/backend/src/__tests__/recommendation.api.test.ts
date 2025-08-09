import request from 'supertest';
import app from '../app';
import { catalogService } from '../services/CatalogService';
import { userService } from '../services/UserService';
import jwt from 'jsonwebtoken';

// Mock user for authentication
const mockUser = {
  id: 'user_001',
  libraryCardId: 'LIB123456',
  email: 'test@example.com',
  name: 'Test User',
  interests: ['Fiction', 'Science'],
  isMinor: false,
  createdAt: new Date(),
  updatedAt: new Date()
};

// Mock JWT token generation
const generateMockToken = (userId: string) => {
  return jwt.sign({ userId }, process.env.JWT_SECRET || 'test-secret', {
    expiresIn: '1h'
  });
};

describe('Recommendation API Endpoints', () => {
  beforeAll(() => {
    // Make sure catalog service has mock data
    catalogService.setIlsAvailability(true);
    
    // Mock user service
    jest.spyOn(userService, 'getUserById').mockImplementation(async (id) => {
      if (id === mockUser.id) {
        return mockUser;
      }
      return null;
    });
  });

  describe('GET /api/recommendations/for-you', () => {
    it('should return personalized recommendations for authenticated user', async () => {
      const token = generateMockToken(mockUser.id);
      
      const response = await request(app)
        .get('/api/recommendations/for-you')
        .set('Authorization', `Bearer ${token}`);
      
      expect(response.status).toBe(200);
      expect(Array.isArray(response.body)).toBe(true);
      expect(response.body.length).toBeGreaterThan(0);
      
      // Check that each item has the expected structure
      response.body.forEach((item: any) => {
        expect(item).toHaveProperty('id');
        expect(item).toHaveProperty('title');
        expect(item).toHaveProperty('authors');
        expect(item).toHaveProperty('genres');
      });
    });
    
    it('should return 401 for unauthenticated requests', async () => {
      const response = await request(app)
        .get('/api/recommendations/for-you');
      
      expect(response.status).toBe(401);
    });
  });
  
  describe('GET /api/recommendations/similar/:itemId', () => {
    it('should return similar items for a valid item ID', async () => {
      // Use a known item ID from the mock catalog
      const response = await request(app)
        .get('/api/recommendations/similar/catalog_001');
      
      expect(response.status).toBe(200);
      expect(Array.isArray(response.body)).toBe(true);
      expect(response.body.length).toBeGreaterThan(0);
      
      // Check that each item has the expected structure
      response.body.forEach((item: any) => {
        expect(item).toHaveProperty('id');
        expect(item).toHaveProperty('title');
        expect(item).toHaveProperty('authors');
        expect(item).toHaveProperty('genres');
      });
    });
    
    it('should return 404 for an invalid item ID', async () => {
      const response = await request(app)
        .get('/api/recommendations/similar/invalid_id');
      
      expect(response.status).toBe(404);
    });
    
    it('should respect the limit parameter', async () => {
      const limit = 3;
      const response = await request(app)
        .get(`/api/recommendations/similar/catalog_001?limit=${limit}`);
      
      expect(response.status).toBe(200);
      expect(Array.isArray(response.body)).toBe(true);
      expect(response.body.length).toBeLessThanOrEqual(limit);
    });
  });
  
  describe('GET /api/recommendations/top-titles', () => {
    it('should return top-rated items', async () => {
      const response = await request(app)
        .get('/api/recommendations/top-titles');
      
      expect(response.status).toBe(200);
      expect(Array.isArray(response.body)).toBe(true);
      expect(response.body.length).toBeGreaterThan(0);
      
      // Check that each item has the expected structure
      response.body.forEach((item: any) => {
        expect(item).toHaveProperty('id');
        expect(item).toHaveProperty('title');
        expect(item).toHaveProperty('authors');
        expect(item).toHaveProperty('genres');
      });
      
      // Items should be sorted by rating (descending)
      for (let i = 0; i < response.body.length - 1; i++) {
        const currentRating = response.body[i].rating || 0;
        const nextRating = response.body[i + 1].rating || 0;
        expect(currentRating).toBeGreaterThanOrEqual(nextRating);
      }
    });
    
    it('should respect the limit parameter', async () => {
      const limit = 5;
      const response = await request(app)
        .get(`/api/recommendations/top-titles?limit=${limit}`);
      
      expect(response.status).toBe(200);
      expect(Array.isArray(response.body)).toBe(true);
      expect(response.body.length).toBeLessThanOrEqual(limit);
    });
    
    it('should support external ratings', async () => {
      const response = await request(app)
        .get('/api/recommendations/top-titles?externalRatings=true');
      
      expect(response.status).toBe(200);
      expect(Array.isArray(response.body)).toBe(true);
      expect(response.body.length).toBeGreaterThan(0);
    });
  });
  
  describe('GET /api/recommendations/by-category/:category', () => {
    it('should return recommendations for a valid category', async () => {
      // Use a known category from the mock catalog
      const response = await request(app)
        .get('/api/recommendations/by-category/Fiction');
      
      expect(response.status).toBe(200);
      expect(Array.isArray(response.body)).toBe(true);
      expect(response.body.length).toBeGreaterThan(0);
      
      // Check that each item has the expected structure
      response.body.forEach((item: any) => {
        expect(item).toHaveProperty('id');
        expect(item).toHaveProperty('title');
        expect(item).toHaveProperty('authors');
        expect(item).toHaveProperty('genres');
        
        // Each item should be in the specified category
        expect(item.genres.some((genre: string) => 
          genre.toLowerCase() === 'fiction'
        )).toBe(true);
      });
    });
    
    it('should return an empty array for an invalid category', async () => {
      const response = await request(app)
        .get('/api/recommendations/by-category/InvalidCategory');
      
      expect(response.status).toBe(200);
      expect(Array.isArray(response.body)).toBe(true);
      expect(response.body.length).toBe(0);
    });
    
    it('should respect the limit parameter', async () => {
      const limit = 3;
      const response = await request(app)
        .get(`/api/recommendations/by-category/Fiction?limit=${limit}`);
      
      expect(response.status).toBe(200);
      expect(Array.isArray(response.body)).toBe(true);
      expect(response.body.length).toBeLessThanOrEqual(limit);
    });
  });
});