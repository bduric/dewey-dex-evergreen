import {
  filterOutInteractedItems,
  groupRecommendationsByCategory,
  sortRecommendations,
  getUniqueCategories,
  formatRecommendationForDisplay
} from '../recommendationUtils';
import { CatalogItem, ItemType } from '@shared/types/catalog';

// Mock catalog items for testing
const mockItems: CatalogItem[] = [
  {
    id: 'item1',
    ilsId: 'ils1',
    title: 'The Great Gatsby',
    authors: ['F. Scott Fitzgerald'],
    genres: ['Fiction', 'Classics'],
    synopsis: 'A story about the American Dream',
    publicationYear: 1925,
    itemType: 'PHYSICAL_BOOK' as ItemType,
    availability: {
      isAvailable: true,
      totalCopies: 5,
      availableCopies: 3,
      holdQueueLength: 0
    },
    rating: 4.5,
    ratingCount: 1000,
    createdAt: new Date('2023-01-01'),
    updatedAt: new Date('2023-01-01')
  },
  {
    id: 'item2',
    ilsId: 'ils2',
    title: '1984',
    authors: ['George Orwell'],
    genres: ['Fiction', 'Dystopian'],
    synopsis: 'A dystopian novel',
    publicationYear: 1949,
    itemType: 'PHYSICAL_BOOK' as ItemType,
    availability: {
      isAvailable: true,
      totalCopies: 3,
      availableCopies: 1,
      holdQueueLength: 0
    },
    rating: 4.7,
    ratingCount: 1200,
    createdAt: new Date('2023-01-02'),
    updatedAt: new Date('2023-01-02')
  },
  {
    id: 'item3',
    ilsId: 'ils3',
    title: 'To Kill a Mockingbird',
    authors: ['Harper Lee'],
    genres: ['Fiction', 'Classics', 'Coming of Age'],
    synopsis: 'A novel about racial injustice',
    publicationYear: 1960,
    itemType: 'PHYSICAL_BOOK' as ItemType,
    availability: {
      isAvailable: false,
      totalCopies: 2,
      availableCopies: 0,
      holdQueueLength: 1
    },
    rating: 4.8,
    ratingCount: 1500,
    createdAt: new Date('2023-01-03'),
    updatedAt: new Date('2023-01-03')
  }
];

describe('Recommendation Utils', () => {
  describe('filterOutInteractedItems', () => {
    it('should filter out items that the user has interacted with', () => {
      const interactedItemIds = ['item1', 'item3'];
      const result = filterOutInteractedItems(mockItems, interactedItemIds);
      
      expect(result).toHaveLength(1);
      expect(result[0].id).toBe('item2');
    });
    
    it('should return all items if no interacted items are provided', () => {
      const result = filterOutInteractedItems(mockItems, []);
      expect(result).toHaveLength(mockItems.length);
    });
  });
  
  describe('groupRecommendationsByCategory', () => {
    it('should group items by category', () => {
      const result = groupRecommendationsByCategory(mockItems);
      
      expect(Object.keys(result)).toHaveLength(4); // Fiction, Classics, Dystopian, Coming of Age
      expect(result['Fiction']).toHaveLength(3);
      expect(result['Classics']).toHaveLength(2);
      expect(result['Dystopian']).toHaveLength(1);
      expect(result['Coming of Age']).toHaveLength(1);
    });
  });
  
  describe('sortRecommendations', () => {
    it('should sort items by title in ascending order', () => {
      const result = sortRecommendations(mockItems, 'title', 'asc');
      
      expect(result[0].title).toBe('1984');
      expect(result[1].title).toBe('The Great Gatsby');
      expect(result[2].title).toBe('To Kill a Mockingbird');
    });
    
    it('should sort items by title in descending order', () => {
      const result = sortRecommendations(mockItems, 'title', 'desc');
      
      expect(result[0].title).toBe('To Kill a Mockingbird');
      expect(result[1].title).toBe('The Great Gatsby');
      expect(result[2].title).toBe('1984');
    });
    
    it('should sort items by rating in descending order', () => {
      const result = sortRecommendations(mockItems, 'rating', 'desc');
      
      expect(result[0].title).toBe('To Kill a Mockingbird'); // 4.8
      expect(result[1].title).toBe('1984'); // 4.7
      expect(result[2].title).toBe('The Great Gatsby'); // 4.5
    });
    
    it('should sort items by publication year in ascending order', () => {
      const result = sortRecommendations(mockItems, 'publicationYear', 'asc');
      
      expect(result[0].title).toBe('The Great Gatsby'); // 1925
      expect(result[1].title).toBe('1984'); // 1949
      expect(result[2].title).toBe('To Kill a Mockingbird'); // 1960
    });
  });
  
  describe('getUniqueCategories', () => {
    it('should return a list of unique categories', () => {
      const result = getUniqueCategories(mockItems);
      
      expect(result).toHaveLength(4);
      expect(result).toContain('Fiction');
      expect(result).toContain('Classics');
      expect(result).toContain('Dystopian');
      expect(result).toContain('Coming of Age');
    });
  });
  
  describe('formatRecommendationForDisplay', () => {
    it('should format a recommendation for display', () => {
      const result = formatRecommendationForDisplay(mockItems[0]);
      
      expect(result).toBe('The Great Gatsby by F. Scott Fitzgerald (4.5/5)');
    });
    
    it('should handle items without ratings', () => {
      const itemWithoutRating = { ...mockItems[0], rating: undefined };
      const result = formatRecommendationForDisplay(itemWithoutRating);
      
      expect(result).toBe('The Great Gatsby by F. Scott Fitzgerald (No rating)');
    });
  });
});