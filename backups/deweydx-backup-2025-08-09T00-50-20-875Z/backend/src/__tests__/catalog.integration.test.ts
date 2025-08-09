import request from 'supertest';
import app from '../app';

describe('Catalog API Endpoints', () => {
  describe('GET /api/catalog/items/:id', () => {
    it('should return a catalog item when valid ID is provided', async () => {
      const response = await request(app).get('/api/catalog/items/catalog_001');
      
      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('id', 'catalog_001');
      expect(response.body).toHaveProperty('title', 'The Great Gatsby');
      expect(response.body).toHaveProperty('authors');
      expect(response.body).toHaveProperty('availability');
    });
    
    it('should return 404 when item is not found', async () => {
      const response = await request(app).get('/api/catalog/items/nonexistent_id');
      
      expect(response.status).toBe(404);
      expect(response.body).toHaveProperty('error');
    });
  });
  
  describe('GET /api/catalog/search', () => {
    it('should return search results with default options', async () => {
      const response = await request(app).get('/api/catalog/search');
      
      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('items');
      expect(response.body).toHaveProperty('total');
      expect(response.body).toHaveProperty('limit');
      expect(response.body).toHaveProperty('offset');
      expect(Array.isArray(response.body.items)).toBe(true);
    });
    
    it('should filter results by query parameter', async () => {
      const response = await request(app).get('/api/catalog/search?query=gatsby');
      
      expect(response.status).toBe(200);
      expect(response.body.items.length).toBeGreaterThan(0);
      expect(response.body.items[0].title).toContain('Gatsby');
    });
    
    it('should apply pagination parameters', async () => {
      const response = await request(app).get('/api/catalog/search?limit=5&offset=2');
      
      expect(response.status).toBe(200);
      expect(response.body.items.length).toBeLessThanOrEqual(5);
      expect(response.body.limit).toBe(5);
      expect(response.body.offset).toBe(2);
    });
    
    it('should apply sorting parameters', async () => {
      const response = await request(app).get('/api/catalog/search?sort=year&order=desc');
      
      expect(response.status).toBe(200);
      
      // Check if items are sorted by year in descending order
      const years = response.body.items.map((item: any) => item.publicationYear);
      const sortedYears = [...years].sort((a, b) => b - a);
      expect(years).toEqual(sortedYears);
    });
    
    it('should return 400 for invalid sort field', async () => {
      const response = await request(app).get('/api/catalog/search?sort=invalid');
      
      expect(response.status).toBe(400);
      expect(response.body).toHaveProperty('error');
    });
  });
  
  describe('GET /api/catalog/categories', () => {
    it('should return a list of categories', async () => {
      const response = await request(app).get('/api/catalog/categories');
      
      expect(response.status).toBe(200);
      expect(Array.isArray(response.body)).toBe(true);
      expect(response.body.length).toBeGreaterThan(0);
      expect(response.body).toContain('Fiction');
      expect(response.body).toContain('Non-Fiction');
    });
  });
  
  describe('GET /api/catalog/new-arrivals', () => {
    it('should return a list of new arrivals', async () => {
      const response = await request(app).get('/api/catalog/new-arrivals');
      
      expect(response.status).toBe(200);
      expect(Array.isArray(response.body)).toBe(true);
      expect(response.body.length).toBeGreaterThan(0);
      expect(response.body.length).toBeLessThanOrEqual(10); // Default limit is 10
    });
    
    it('should respect the limit parameter', async () => {
      const response = await request(app).get('/api/catalog/new-arrivals?limit=5');
      
      expect(response.status).toBe(200);
      expect(Array.isArray(response.body)).toBe(true);
      expect(response.body.length).toBeLessThanOrEqual(5);
    });
    
    it('should return 400 for invalid limit', async () => {
      const response = await request(app).get('/api/catalog/new-arrivals?limit=invalid');
      
      expect(response.status).toBe(400);
      expect(response.body).toHaveProperty('error');
    });
  });
});