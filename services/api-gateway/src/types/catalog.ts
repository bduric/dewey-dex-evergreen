/**
 * Catalog-related types
 */

// Item types
export type ItemType = 'PHYSICAL_BOOK' | 'EBOOK' | 'AUDIOBOOK' | 'DVD' | 'MAGAZINE' | 'CD' | 'JOURNAL' | 'OTHER';

// Availability types
export interface ItemAvailability {
  isAvailable: boolean;
  totalCopies: number;
  availableCopies: number;
  dueDate?: string;
  holdQueueLength: number;
}

// Digital rights for ebooks/audiobooks
export interface DigitalRights {
  canDownload: boolean;
  canPrint: boolean;
  canCopy: boolean;
  expirationDate?: string;
  maxDownloads?: number;
}

// Main catalog item interface
export interface CatalogItem {
  id: string;
  ilsId: string;
  title: string;
  authors: string[];
  author: string; // For compatibility
  isbn?: string;
  genres: string[];
  genre: string; // For compatibility
  synopsis: string;
  description: string; // For compatibility
  publicationYear: number;
  itemType: ItemType;
  coverImageUrl?: string;
  availability: ItemAvailability;
  rating?: number;
  digitalRights?: DigitalRights;
  createdAt: string;
  updatedAt: string;
}

// Search options
export interface CatalogSearchOptions {
  query?: string;
  genres?: string[];
  authors?: string[];
  itemTypes?: ItemType[];
  availableOnly?: boolean;
  publicationYearRange?: {
    start?: number;
    end?: number;
  };
  rating?: {
    min?: number;
    max?: number;
  };
  sortBy?: 'relevance' | 'title' | 'author' | 'publicationYear' | 'rating' | 'availability';
  sortOrder?: 'asc' | 'desc';
  limit?: number;
  offset?: number;
}

// Search results
export interface CatalogSearchResult {
  items: CatalogItem[];
  total: number;
  query?: string;
  filters: CatalogSearchOptions;
  suggestions?: string[];
}

// Validation errors
export interface CatalogItemValidationErrors {
  title?: string;
  authors?: string;
  isbn?: string;
  itemType?: string;
  publicationYear?: string;
  availability?: string;
}