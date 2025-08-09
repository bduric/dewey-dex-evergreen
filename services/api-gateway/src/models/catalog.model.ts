/**
 * Represents a catalog item in the library system
 */
export interface CatalogItem {
  id: string;
  ilsId: string;
  title: string;
  authors: string[];
  isbn?: string;
  genres: string[];
  synopsis: string;
  publicationYear: number;
  itemType: 'PHYSICAL_BOOK' | 'EBOOK' | 'AUDIOBOOK';
  coverImageUrl?: string;
  availability: ItemAvailability;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * Represents the availability status of a catalog item
 */
export interface ItemAvailability {
  isAvailable: boolean;
  totalCopies: number;
  availableCopies: number;
  dueDate?: Date;
  holdQueueLength: number;
}

/**
 * Represents search criteria for catalog items
 */
export interface CatalogSearchCriteria {
  query?: string;
  genres?: string[];
  authors?: string[];
  publicationYear?: number | { min?: number; max?: number };
  itemType?: 'PHYSICAL_BOOK' | 'EBOOK' | 'AUDIOBOOK';
  availability?: boolean;
  page?: number;
  limit?: number;
}

/**
 * Represents a category in the catalog
 */
export interface CatalogCategory {
  id: string;
  name: string;
  description?: string;
  parentCategoryId?: string;
  itemCount: number;
}