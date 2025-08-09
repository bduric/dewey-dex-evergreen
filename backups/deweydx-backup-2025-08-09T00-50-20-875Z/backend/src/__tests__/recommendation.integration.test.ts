import { recommendationService } from '../services/RecommendationService';
import { catalogService } from '../services/CatalogService';

describe('Recommendation Service Integration Tests', () => {
  // These tests use the actual catalog service with mock data
  
  beforeEach(() => {
    // Make sure the catalog service has mock data initialized
    catalogService.setIlsAvailability(true);
  });
  
  describe('getSimilarItems', () => {
    it('should return similar items for a valid item ID', async () => {
      // Use a known item ID from the mock catalog
      const result = await recommendationService.getSimilarItems('catalog_001', 3);
      
      expect(result).toBeDefined();
      expect(Array.isArray(result)).toBe(true);
      expect(result.length).toBeLessThanOrEqual(3);
      
      // All returned items should be valid catalog items
      result.forEach(item => {
        expect(item.id).toBeDefined();
        expect(item.title).toBeDefined();
        expect(item.authors).toBeDefined();
        expect(item.genres).toBeDefined();
      });
    });
    
    it('should throw an error for an invalid item ID', async () => {
      await expect(recommendationService.getSimilarItems('invalid_id', 3))
        .rejects.toThrow('Item not found');
    });
  });
  
  describe('getPopularItems', () => {
    it('should return popular items', async () => {
      const result = await recommendationService.getPopularItems(5);
      
      expect(result).toBeDefined();
      expect(Array.isArray(result)).toBe(true);
      expect(result.length).toBeLessThanOrEqual(5);
      
      // Items should be sorted by popularity (rating)
      for (let i = 0; i < result.length - 1; i++) {
        const currentRating = result[i].rating || 0;
        const nextRating = result[i + 1].rating || 0;
        expect(currentRating).toBeGreaterThanOrEqual(nextRating);
      }
    });
    
    it('should return popular items', async () => {
      const result = await recommendationService.getPopularItems(5);
      
      expect(result).toBeDefined();
      expect(Array.isArray(result)).toBe(true);
      expect(result.length).toBeLessThanOrEqual(5);
      
      // Items should be sorted by popularity (rating)
      for (let i = 0; i < result.length - 1; i++) {
        const currentRating = result[i].rating || 0;
        const nextRating = result[i + 1].rating || 0;
        expect(currentRating).toBeGreaterThanOrEqual(nextRating);
      }
    });
  });
  
  describe('getRecommendationsByCategory', () => {
    it('should return recommendations for a valid category', async () => {
      // Use a known category from the mock catalog
      const result = await recommendationService.getRecommendationsByCategory('Fiction', 3);
      
      expect(result).toBeDefined();
      expect(Array.isArray(result)).toBe(true);
      
      // All returned items should be in the specified category
      result.forEach(item => {
        expect(item.genres.some(genre => 
          genre.toLowerCase() === 'fiction'
        )).toBe(true);
      });
    });
    
    it('should return an empty array for an invalid category', async () => {
      const result = await recommendationService.getRecommendationsByCategory('InvalidCategory', 3);
      
      expect(result).toBeDefined();
      expect(Array.isArray(result)).toBe(true);
      expect(result.length).toBe(0);
    });
  });
  
  describe('getTrendingItems', () => {
    it('should return trending items', async () => {
      const result = await recommendationService.getTrendingItems(3);
      
      expect(result).toBeDefined();
      expect(Array.isArray(result)).toBe(true);
      expect(result.length).toBeLessThanOrEqual(3);
      
      // Trending items should be relatively recent
      const thirtyDaysAgo = new Date();
      thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
      
      // At least some of the items should be recent
      const recentItems = result.filter(item => item.createdAt >= thirtyDaysAgo);
      expect(recentItems.length).toBeGreaterThan(0);
    });
  });
  

});