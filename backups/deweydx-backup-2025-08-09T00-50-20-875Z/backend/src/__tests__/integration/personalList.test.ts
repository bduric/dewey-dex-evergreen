import request from 'supertest';
import { createApp } from '../../app';
import { Express } from 'express';
import jwt from 'jsonwebtoken';
import { config } from '../../config';
import { ServiceContainer } from '../../services/ServiceContainer';

// Mock the database operations
jest.mock('../../models/PersonalListDB', () => {
  const mockItems = new Map();
  
  return {
    PersonalListDB: {
      initialize: jest.fn().mockResolvedValue(undefined),
      shutdown: jest.fn().mockResolvedValue(undefined),
      getPersonalList: jest.fn().mockImplementation(async (userId) => {
        return Array.from(mockItems.entries())
          .filter(([key]) => key.startsWith(`${userId}:`))
          .map(([key, value]) => ({
            id: `pl_${key}`,
            userId,
            catalogItemId: key.split(':')[1],
            addedAt: value
          }));
      }),
      getPersonalListWithDetails: jest.fn().mockImplementation(async (userId, getCatalogItem) => {
        const items = Array.from(mockItems.entries())
          .filter(([key]) => key.startsWith(`${userId}:`))
          .map(([key, value]) => ({
            id: `pl_${key}`,
            userId,
            catalogItemId: key.split(':')[1],
            addedAt: value
          }));
          
        const itemsWithDetails = [];
        for (const item of items) {
          try {
            const catalogItem = await getCatalogItem(item.catalogItemId);
            itemsWithDetails.push({
              ...item,
              item: catalogItem
            });
          } catch (error) {
            itemsWithDetails.push({
              ...item,
              item: {
                id: item.catalogItemId,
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
                }
              }
            });
          }
        }
        
        return itemsWithDetails;
      }),
      addToPersonalList: jest.fn().mockImplementation(async (userId, itemId) => {
        const key = `${userId}:${itemId}`;
        const now = new Date();
        mockItems.set(key, now);
        
        return {
          id: `pl_${key}`,
          userId,
          catalogItemId: itemId,
          addedAt: now
        };
      }),
      removeFromPersonalList: jest.fn().mockImplementation(async (userId, itemId) => {
        const key = `${userId}:${itemId}`;
        return mockItems.delete(key);
      })
    }
  };
});

// Mock the catalog service
jest.mock('../../services/ServiceContainer', () => {
  const mockCatalogService = {
    getItemById: jest.fn().mockImplementation((itemId) => ({
      id: itemId,
      ilsId: `ILS-${itemId}`,
      title: `Title for ${itemId}`,
      authors: ['Author'],
      genres: ['Genre'],
      synopsis: 'Synopsis',
      publicationYear: 2023,
      itemType: 'PHYSICAL_BOOK',
      availability: {
        isAvailable: true,
        totalCopies: 1,
        availableCopies: 1,
        holdQueueLength: 0
      }
    }))
  };
  
  const mockUserService = {
    initialize: jest.fn().mockResolvedValue(undefined),
    shutdown: jest.fn().mockResolvedValue(undefined),
    getUserProfile: jest.fn().mockImplementation((userId) => ({
      id: userId,
      libraryCardId: 'ABC-123456',
      email: 'test@example.com',
      name: 'Test User',
      hashedPassword: 'hashedpassword',
      interests: ['fiction', 'history'],
      isMinor: false
    }))
  };
  
  const mockAuthService = {
    initialize: jest.fn().mockResolvedValue(undefined),
    shutdown: jest.fn().mockResolvedValue(undefined)
  };
  
  const mockIlsService = {
    initialize: jest.fn().mockResolvedValue(undefined),
    shutdown: jest.fn().mockResolvedValue(undefined)
  };
  
  const instance = {
    getUserService: jest.fn().mockReturnValue(mockUserService),
    getCatalogService: jest.fn().mockReturnValue(mockCatalogService),
    getAuthService: jest.fn().mockReturnValue(mockAuthService),
    getIlsService: jest.fn().mockReturnValue(mockIlsService),
    initializeServices: jest.fn().mockResolvedValue(undefined),
    shutdownServices: jest.fn().mockResolvedValue(undefined)
  };
  
  return {
    ServiceContainer: {
      getInstance: jest.fn().mockReturnValue(instance)
    }
  };
});

describe('Personal List API Integration Tests', () => {
  let app: Express;
  let authToken: string;
  const userId = 'user_123';
  
  beforeAll(async () => {
    app = await createApp();
    
    // Create a valid JWT token for testing
    authToken = jwt.sign({ id: userId }, config.auth.jwtSecret, {
      expiresIn: config.auth.tokenExpiration
    });
  });
  
  afterAll(async () => {
    await ServiceContainer.getInstance().shutdownServices();
  });
  
  describe('GET /api/users/my-list', () => {
    it('should return empty list when user has no items', async () => {
      const response = await request(app)
        .get('/api/users/my-list')
        .set('Authorization', `Bearer ${authToken}`);
      
      expect(response.status).toBe(200);
      expect(response.body.data.items).toEqual([]);
    });
    
    it('should require authentication', async () => {
      const response = await request(app)
        .get('/api/users/my-list');
      
      expect(response.status).toBe(401);
    });
  });
  
  describe('POST /api/users/my-list', () => {
    it('should add an item to the personal list', async () => {
      const itemId = 'book_123';
      
      const response = await request(app)
        .post('/api/users/my-list')
        .set('Authorization', `Bearer ${authToken}`)
        .send({ itemId });
      
      expect(response.status).toBe(200);
      expect(response.body.data).toHaveProperty('catalogItemId', itemId);
      expect(response.body.data).toHaveProperty('userId', userId);
    });
    
    it('should require itemId in request body', async () => {
      const response = await request(app)
        .post('/api/users/my-list')
        .set('Authorization', `Bearer ${authToken}`)
        .send({});
      
      expect(response.status).toBe(400);
    });
    
    it('should require authentication', async () => {
      const response = await request(app)
        .post('/api/users/my-list')
        .send({ itemId: 'book_123' });
      
      expect(response.status).toBe(401);
    });
  });
  
  describe('DELETE /api/users/my-list/:itemId', () => {
    it('should remove an item from the personal list', async () => {
      // First add an item
      const itemId = 'book_456';
      await request(app)
        .post('/api/users/my-list')
        .set('Authorization', `Bearer ${authToken}`)
        .send({ itemId });
      
      // Then remove it
      const response = await request(app)
        .delete(`/api/users/my-list/${itemId}`)
        .set('Authorization', `Bearer ${authToken}`);
      
      expect(response.status).toBe(200);
    });
    
    it('should return 404 if item is not in the list', async () => {
      const response = await request(app)
        .delete('/api/users/my-list/nonexistent_item')
        .set('Authorization', `Bearer ${authToken}`);
      
      expect(response.status).toBe(404);
    });
    
    it('should require authentication', async () => {
      const response = await request(app)
        .delete('/api/users/my-list/book_123');
      
      expect(response.status).toBe(401);
    });
  });
  
  describe('End-to-end flow', () => {
    it('should support adding and retrieving items', async () => {
      // Add multiple items
      const itemIds = ['book_789', 'book_101', 'book_202'];
      
      for (const itemId of itemIds) {
        await request(app)
          .post('/api/users/my-list')
          .set('Authorization', `Bearer ${authToken}`)
          .send({ itemId });
      }
      
      // Get the list
      const listResponse = await request(app)
        .get('/api/users/my-list')
        .set('Authorization', `Bearer ${authToken}`);
      
      expect(listResponse.status).toBe(200);
      
      // Check that all items are in the list
      const items = listResponse.body.data.items;
      const retrievedItemIds = items.map((item: any) => item.catalogItemId);
      
      for (const itemId of itemIds) {
        expect(retrievedItemIds).toContain(itemId);
      }
      
      // Check that items have catalog details
      for (const item of items) {
        expect(item).toHaveProperty('item');
        expect(item.item).toHaveProperty('title');
        expect(item.item).toHaveProperty('authors');
      }
      
      // Remove an item
      const itemToRemove = itemIds[0];
      await request(app)
        .delete(`/api/users/my-list/${itemToRemove}`)
        .set('Authorization', `Bearer ${authToken}`);
      
      // Check that it's removed
      const updatedListResponse = await request(app)
        .get('/api/users/my-list')
        .set('Authorization', `Bearer ${authToken}`);
      
      const updatedItems = updatedListResponse.body.data.items;
      const updatedItemIds = updatedItems.map((item: any) => item.catalogItemId);
      
      expect(updatedItemIds).not.toContain(itemToRemove);
      expect(updatedItemIds.length).toBe(itemIds.length - 1);
    });
  });
});