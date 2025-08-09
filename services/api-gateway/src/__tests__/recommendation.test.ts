import { RecommendationService } from '../services/RecommendationService';
import { catalogService } from '../services/CatalogService';
import { CatalogItem } from '@shared/types/catalog';
import { User } from '@shared/types/user';
import { 
  calculateTextSimilarity, 
  calculateJaccardSimilarity,
  filterOutUserInteractions,
  diversifyRecommendations
} from '../utils/recommendationUtils';

// Mock the catalog service
jest.mock('../services/CatalogService', () => ({
  catalogService: {
    getItemById: jest.fn(),
    searchItems: jest.fn()
  }
}));

describe('Recommendation Service', () => {
  let recommendationService: RecommendationService;
  let mockItems: CatalogItem[];
  
  beforeEach(() => {
    recommendationService = new RecommendationService();
    
    // Reset mocks
    jest.clearAllMocks();
    
    // Create mock catalog items
    mockItems = [
      {
        id: 'item1',
        ilsId: 'ils_1',
        title: 'The Great Gatsby',
        authors: ['F. Scott Fitzgerald'],
        genres: ['Fiction', 'Classics'],
        synopsis: 'A story of wealth, love, and the American Dream in the Jazz Age.',
        publicationYear: 1925,
        itemType: 'PHYSICAL_BOOK',
        availability: {
          isAvailable: true,
          totalCopies: 5,
          availableCopies: 2,
          holdQueueLength: 0,
          lastUpdated: new Date()
        },
        rating: 4.5,
        ratingCount: 1000,
        createdAt: new Date(Date.now() - 100 * 24 * 60 * 60 * 1000), // 100 days ago
        updatedAt: new Date()
      },
      {
        id: 'item2',
        ilsId: 'ils_2',
        title: 'To Kill a Mockingbird',
        authors: ['Harper Lee'],
        genres: ['Fiction', 'Classics', 'Coming of Age'],
        synopsis: 'A story of racial injustice and moral growth in the American South.',
        publicationYear: 1960,
        itemType: 'PHYSICAL_BOOK',
        availability: {
          isAvailable: true,
          totalCopies: 3,
          availableCopies: 1,
          holdQueueLength: 0,
          lastUpdated: new Date()
        },
        rating: 4.8,
        ratingCount: 1500,
        createdAt: new Date(Date.now() - 50 * 24 * 60 * 60 * 1000), // 50 days ago
        updatedAt: new Date()
      },
      {
        id: 'item3',
        ilsId: 'ils_3',
        title: 'Dune',
        authors: ['Frank Herbert'],
        genres: ['Science Fiction', 'Fantasy'],
        synopsis: 'A complex saga of interstellar politics, ecology, and religion.',
        publicationYear: 1965,
        itemType: 'EBOOK',
        availability: {
          isAvailable: true,
          totalCopies: 10,
          availableCopies: 10,
          holdQueueLength: 0,
          lastUpdated: new Date(),
          digitalRights: {
            hasUnlimitedAccess: true,
            provider: 'OverDrive',
            format: 'EPUB'
          }
        },
        rating: 4.6,
        ratingCount: 1200,
        createdAt: new Date(Date.now() - 10 * 24 * 60 * 60 * 1000), // 10 days ago
        updatedAt: new Date()
      },
      {
        id: 'item4',
        ilsId: 'ils_4',
        title: 'Pride and Prejudice',
        authors: ['Jane Austen'],
        genres: ['Fiction', 'Classics', 'Romance'],
        synopsis: 'A romantic novel of manners about the Bennet family and Mr. Darcy.',
        publicationYear: 1813,
        itemType: 'PHYSICAL_BOOK',
        availability: {
          isAvailable: false,
          totalCopies: 2,
          availableCopies: 0,
          holdQueueLength: 3,
          lastUpdated: new Date()
        },
        rating: 4.7,
        ratingCount: 2000,
        createdAt: new Date(Date.now() - 200 * 24 * 60 * 60 * 1000), // 200 days ago
        updatedAt: new Date()
      },
      {
        id: 'item5',
        ilsId: 'ils_5',
        title: 'The Hobbit',
        authors: ['J.R.R. Tolkien'],
        genres: ['Fantasy', 'Fiction', 'Adventure'],
        synopsis: 'A fantasy adventure about Bilbo Baggins and his quest to win a share of the treasure guarded by a dragon.',
        publicationYear: 1937,
        itemType: 'AUDIOBOOK',
        availability: {
          isAvailable: true,
          totalCopies: 5,
          availableCopies: 5,
          holdQueueLength: 0,
          lastUpdated: new Date(),
          digitalRights: {
            hasUnlimitedAccess: false,
            maxConcurrentUsers: 5,
            provider: 'OverDrive',
            format: 'MP3'
          }
        },
        rating: 4.9,
        ratingCount: 3000,
        createdAt: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000), // 5 days ago
        updatedAt: new Date()
      }
    ];
  });
  
  describe('getSimilarItems', () => {
    it('should return similar items based on content similarity', async () => {
      // Mock catalog service responses
      (catalogService.getItemById as jest.Mock).mockResolvedValue(mockItems[0]); // Great Gatsby
      (catalogService.searchItems as jest.Mock).mockResolvedValue({
        items: mockItems,
        total: mockItems.length,
        limit: 100,
        offset: 0
      });
      
      const result = await recommendationService.getSimilarItems('item1', 3);
      
      // Verify catalog service was called correctly
      expect(catalogService.getItemById).toHaveBeenCalledWith('item1');
      expect(catalogService.searchItems).toHaveBeenCalledWith({ limit: 100 });
      
      // Verify result
      expect(result).toHaveLength(3);
      
      // The most similar items to Great Gatsby should be other classics
      const resultIds = result.map(item => item.id);
      expect(resultIds).toContain('item2'); // To Kill a Mockingbird (classic fiction)
      expect(resultIds).toContain('item4'); // Pride and Prejudice (classic fiction)
    });
    
    it('should throw an error if the source item is not found', async () => {
      // Mock catalog service to return null for item
      (catalogService.getItemById as jest.Mock).mockResolvedValue(null);
      
      await expect(recommendationService.getSimilarItems('nonexistent')).rejects.toThrow('Item not found');
    });
  });
  
  describe('getPersonalizedRecommendations', () => {
    it('should return recommendations based on user interests', async () => {
      // Create a mock user with interests
      const mockUser: User = {
        id: 'user1',
        username: 'testuser',
        email: 'test@example.com',
        interests: ['Science Fiction', 'Fantasy'],
        borrowingHistory: []
      };
      
      // Mock catalog service response
      (catalogService.searchItems as jest.Mock).mockResolvedValue({
        items: mockItems,
        total: mockItems.length,
        limit: 100,
        offset: 0
      });
      
      const result = await recommendationService.getPersonalizedRecommendations(mockUser, 2);
      
      // Verify catalog service was called correctly
      expect(catalogService.searchItems).toHaveBeenCalledWith({ limit: 100 });
      
      // Verify result
      expect(result).toHaveLength(2);
      
      // The top recommendations should be sci-fi and fantasy books
      const resultIds = result.map(item => item.id);
      expect(resultIds).toContain('item3'); // Dune (sci-fi)
      expect(resultIds).toContain('item5'); // The Hobbit (fantasy)
    });
    
    it('should fall back to popular items if user has no interests', async () => {
      // Create a mock user with no interests
      const mockUser: User = {
        id: 'user1',
        username: 'testuser',
        email: 'test@example.com',
        interests: [],
        borrowingHistory: []
      };
      
      // Mock catalog service response for popular items
      (catalogService.searchItems as jest.Mock).mockResolvedValue({
        items: mockItems.sort((a, b) => (b.rating || 0) - (a.rating || 0)),
        total: mockItems.length,
        limit: 20,
        offset: 0
      });
      
      const result = await recommendationService.getPersonalizedRecommendations(mockUser, 3);
      
      // Verify catalog service was called for popular items
      expect(catalogService.searchItems).toHaveBeenCalledWith({
        limit: 20,
        sort: 'popularity',
        order: 'desc'
      });
      
      // Verify result
      expect(result).toHaveLength(3);
    });
    
    it('should filter out items the user has already borrowed', async () => {
      // Create a mock user with interests and borrowing history
      const mockUser: User = {
        id: 'user1',
        username: 'testuser',
        email: 'test@example.com',
        interests: ['Fiction', 'Classics'],
        borrowingHistory: [
          { itemId: 'item1', borrowDate: new Date(), returnDate: new Date() }
        ]
      };
      
      // Mock catalog service response
      (catalogService.searchItems as jest.Mock).mockResolvedValue({
        items: mockItems,
        total: mockItems.length,
        limit: 100,
        offset: 0
      });
      
      const result = await recommendationService.getPersonalizedRecommendations(mockUser, 2);
      
      // Verify result doesn't contain borrowed items
      const resultIds = result.map(item => item.id);
      expect(resultIds).not.toContain('item1');
    });
  });
  
  describe('getPopularItems', () => {
    it('should return items sorted by popularity', async () => {
      // Sort mock items by rating (descending)
      const sortedMockItems = [...mockItems].sort((a, b) => (b.rating || 0) - (a.rating || 0));
      
      // Mock catalog service response
      (catalogService.searchItems as jest.Mock).mockResolvedValue({
        items: sortedMockItems,
        total: sortedMockItems.length,
        limit: 20,
        offset: 0
      });
      
      const result = await recommendationService.getPopularItems(3);
      
      // Verify catalog service was called correctly
      expect(catalogService.searchItems).toHaveBeenCalledWith({
        limit: 6,
        sort: 'popularity',
        order: 'desc'
      });
      
      // Verify result
      expect(result).toHaveLength(3);
      
      // The most popular item should be The Hobbit (rating 4.9)
      expect(result[0].id).toBe('item5');
    });
  });
  
  describe('getRecommendationsByCategory', () => {
    it('should return recommendations for a specific category', async () => {
      // Filter mock items by Fantasy genre
      const fantasyItems = mockItems.filter(item => 
        item.genres.some(genre => genre.toLowerCase() === 'fantasy')
      );
      
      // Mock catalog service response
      (catalogService.searchItems as jest.Mock).mockResolvedValue({
        items: fantasyItems,
        total: fantasyItems.length,
        limit: 20,
        offset: 0
      });
      
      const result = await recommendationService.getRecommendationsByCategory('Fantasy', 2);
      
      // Verify catalog service was called correctly
      expect(catalogService.searchItems).toHaveBeenCalledWith({
        limit: 4,
        filters: {
          genres: ['Fantasy']
        },
        sort: 'popularity',
        order: 'desc'
      });
      
      // Verify result
      expect(result).toHaveLength(2);
      
      // All results should be fantasy books
      result.forEach(item => {
        expect(item.genres.some(genre => genre.toLowerCase() === 'fantasy')).toBe(true);
      });
    });
  });
  
  describe('getTrendingItems', () => {
    it('should return trending items based on recency and popularity', async () => {
      // Mock catalog service response
      (catalogService.searchItems as jest.Mock).mockResolvedValue({
        items: mockItems,
        total: mockItems.length,
        limit: 100,
        offset: 0
      });
      
      const result = await recommendationService.getTrendingItems(2, 30);
      
      // Verify catalog service was called correctly
      expect(catalogService.searchItems).toHaveBeenCalledWith({
        limit: 100,
        sort: 'added_date',
        order: 'desc'
      });
      
      // Verify result
      expect(result).toHaveLength(2);
      
      // The trending items should be recent and popular
      // The Hobbit (5 days ago, rating 4.9) should be first
      expect(result[0].id).toBe('item5');
      
      // Dune (10 days ago, rating 4.6) should be second
      expect(result[1].id).toBe('item3');
    });
  });
  

});

describe('Recommendation Utils', () => {
  describe('calculateTextSimilarity', () => {
    it('should calculate text similarity correctly', () => {
      const text1 = 'The quick brown fox jumps over the lazy dog';
      const text2 = 'A quick brown fox leaped over a lazy dog';
      const text3 = 'Something completely different';
      
      const similarity1 = calculateTextSimilarity(text1, text2);
      const similarity2 = calculateTextSimilarity(text1, text3);
      
      // Similar texts should have high similarity
      expect(similarity1).toBeGreaterThan(0.5);
      
      // Different texts should have low similarity
      expect(similarity2).toBeLessThan(0.3);
      
      // Same text should have perfect similarity
      expect(calculateTextSimilarity(text1, text1)).toBe(1);
      
      // Empty texts should have zero similarity
      expect(calculateTextSimilarity('', '')).toBe(0);
      expect(calculateTextSimilarity(text1, '')).toBe(0);
    });
  });
  
  describe('calculateJaccardSimilarity', () => {
    it('should calculate Jaccard similarity correctly', () => {
      const array1 = ['apple', 'banana', 'orange'];
      const array2 = ['apple', 'banana', 'grape'];
      const array3 = ['grape', 'melon', 'pear'];
      
      // 2 common elements out of 4 unique elements = 0.5
      expect(calculateJaccardSimilarity(array1, array2)).toBe(0.5);
      
      // No common elements = 0
      expect(calculateJaccardSimilarity(array1, array3)).toBe(0);
      
      // Same array = 1
      expect(calculateJaccardSimilarity(array1, array1)).toBe(1);
      
      // Empty arrays
      expect(calculateJaccardSimilarity([], [])).toBe(1);
      expect(calculateJaccardSimilarity(array1, [])).toBe(0);
    });
    
    it('should be case-insensitive', () => {
      const array1 = ['Apple', 'Banana', 'Orange'];
      const array2 = ['apple', 'banana', 'grape'];
      
      // 2 common elements out of 4 unique elements = 0.5
      expect(calculateJaccardSimilarity(array1, array2)).toBe(0.5);
    });
  });
  
  describe('filterOutUserInteractions', () => {
    it('should filter out items the user has interacted with', () => {
      const items = [
        { id: 'item1', title: 'Item 1' },
        { id: 'item2', title: 'Item 2' },
        { id: 'item3', title: 'Item 3' }
      ] as CatalogItem[];
      
      const userInteractionIds = ['item1', 'item3'];
      
      const result = filterOutUserInteractions(items, userInteractionIds);
      
      expect(result).toHaveLength(1);
      expect(result[0].id).toBe('item2');
    });
    
    it('should return all items if no user interactions', () => {
      const items = [
        { id: 'item1', title: 'Item 1' },
        { id: 'item2', title: 'Item 2' }
      ] as CatalogItem[];
      
      expect(filterOutUserInteractions(items, [])).toEqual(items);
      expect(filterOutUserInteractions(items, undefined as unknown as string[])).toEqual(items);
    });
  });
  
  describe('diversifyRecommendations', () => {
    it('should diversify recommendations by author and genre', () => {
      const items = [
        {
          id: 'item1',
          title: 'Book 1',
          authors: ['Author A'],
          genres: ['Fiction', 'Mystery']
        },
        {
          id: 'item2',
          title: 'Book 2',
          authors: ['Author A'],
          genres: ['Fiction', 'Mystery']
        },
        {
          id: 'item3',
          title: 'Book 3',
          authors: ['Author A'],
          genres: ['Fiction', 'Mystery']
        },
        {
          id: 'item4',
          title: 'Book 4',
          authors: ['Author B'],
          genres: ['Science Fiction']
        },
        {
          id: 'item5',
          title: 'Book 5',
          authors: ['Author C'],
          genres: ['Romance']
        }
      ] as CatalogItem[];
      
      const result = diversifyRecommendations(items, 2, 2);
      
      // Should limit Author A to 2 books
      const authorABooks = result.filter(item => item.authors[0] === 'Author A');
      expect(authorABooks.length).toBeLessThanOrEqual(2);
      
      // Should limit Fiction genre to 2 books
      const fictionBooks = result.filter(item => 
        item.genres.some(genre => genre === 'Fiction')
      );
      expect(fictionBooks.length).toBeLessThanOrEqual(2);
    });
  });
});