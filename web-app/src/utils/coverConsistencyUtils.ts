import { CatalogItem } from '../types/shared';
import { getDeterministicCover } from './coverImageUtils';

/**
 * Get a consistent cover URL for a catalog item
 * This ensures the same cover is used across the application
 */
export const getConsistentCoverUrl = (item: CatalogItem | null): string => {
  if (!item) {
    return getDeterministicCover('unknown');
  }
  
  // Use the item's cover URL if available, otherwise generate a deterministic one
  return item.coverImageUrl || getDeterministicCover(item.id || item.title || 'unknown');
};

/**
 * Enhance a catalog item with a consistent cover URL
 */
export const enhanceItemWithConsistentCover = (item: CatalogItem): CatalogItem => {
  if (!item.coverImageUrl) {
    return {
      ...item,
      coverImageUrl: getDeterministicCover(item.id || item.title || 'unknown')
    };
  }
  return item;
};

/**
 * Enhance multiple catalog items with consistent cover URLs
 */
export const enhanceItemsWithConsistentCovers = (items: CatalogItem[]): CatalogItem[] => {
  return items.map(enhanceItemWithConsistentCover);
};