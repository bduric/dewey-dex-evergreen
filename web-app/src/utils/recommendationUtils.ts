import { CatalogItem } from '@shared/types/catalog';

/**
 * Filter out items that the user has already interacted with
 * @param items List of catalog items
 * @param interactedItemIds IDs of items the user has already interacted with
 * @returns Filtered list of items
 */
export const filterOutInteractedItems = (
  items: CatalogItem[],
  interactedItemIds: string[]
): CatalogItem[] => {
  if (!interactedItemIds || interactedItemIds.length === 0) {
    return items;
  }
  
  return items.filter(item => !interactedItemIds.includes(item.id));
};

/**
 * Group recommendations by category
 * @param items List of catalog items
 * @returns Object with categories as keys and arrays of items as values
 */
export const groupRecommendationsByCategory = (
  items: CatalogItem[]
): Record<string, CatalogItem[]> => {
  const groupedItems: Record<string, CatalogItem[]> = {};
  
  items.forEach(item => {
    item.genres.forEach(genre => {
      if (!groupedItems[genre]) {
        groupedItems[genre] = [];
      }
      
      // Only add the item if it's not already in the category
      if (!groupedItems[genre].some(existingItem => existingItem.id === item.id)) {
        groupedItems[genre].push(item);
      }
    });
  });
  
  return groupedItems;
};

/**
 * Sort recommendations by a specified field
 * @param items List of catalog items
 * @param field Field to sort by
 * @param order Sort order (asc or desc)
 * @returns Sorted list of items
 */
export const sortRecommendations = (
  items: CatalogItem[],
  field: 'title' | 'author' | 'rating' | 'publicationYear',
  order: 'asc' | 'desc' = 'asc'
): CatalogItem[] => {
  const sortedItems = [...items];
  
  sortedItems.sort((a, b) => {
    let valueA: any;
    let valueB: any;
    
    switch (field) {
      case 'title':
        valueA = a.title.toLowerCase();
        valueB = b.title.toLowerCase();
        break;
      case 'author':
        valueA = a.authors[0]?.toLowerCase() || '';
        valueB = b.authors[0]?.toLowerCase() || '';
        break;
      case 'rating':
        valueA = a.rating || 0;
        valueB = b.rating || 0;
        break;
      case 'publicationYear':
        valueA = a.publicationYear;
        valueB = b.publicationYear;
        break;
      default:
        return 0;
    }
    
    if (order === 'asc') {
      return valueA < valueB ? -1 : valueA > valueB ? 1 : 0;
    } else {
      return valueA > valueB ? -1 : valueA < valueB ? 1 : 0;
    }
  });
  
  return sortedItems;
};

/**
 * Get a list of unique categories from a list of items
 * @param items List of catalog items
 * @returns Array of unique categories
 */
export const getUniqueCategories = (items: CatalogItem[]): string[] => {
  const categories = new Set<string>();
  
  items.forEach(item => {
    item.genres.forEach(genre => {
      categories.add(genre);
    });
  });
  
  return Array.from(categories).sort();
};

/**
 * Format a recommendation for display
 * @param item Catalog item
 * @returns Formatted item for display
 */
export const formatRecommendationForDisplay = (item: CatalogItem): string => {
  const authors = item.authors.join(', ');
  const rating = item.rating ? `${item.rating.toFixed(1)}/5` : 'No rating';
  
  return `${item.title} by ${authors} (${rating})`;
};