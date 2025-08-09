import { CatalogItem as CatalogItemType, ItemAvailability, ItemType, DigitalRights, CatalogSearchOptions, CatalogItemValidationErrors } from '@shared/types/catalog';
import { CatalogItem } from '../models/CatalogItem';

/**
 * Validate a catalog item
 * @param data Catalog item data to validate
 * @returns Array of validation error messages, empty if valid
 */
export function validateCatalogItem(data: Partial<CatalogItemType>): string[] {
  return CatalogItem.validate(data);
}

/**
 * Validate a catalog item with detailed error information
 * @param data Catalog item data to validate
 * @returns Structured validation errors object, null if valid
 */
export function validateCatalogItemWithDetails(data: Partial<CatalogItemType>): CatalogItemValidationErrors | null {
  return CatalogItem.validateWithDetails(data);
}

/**
 * Transform raw catalog data to CatalogItem
 * @param rawData Raw catalog data from ILS
 * @returns Transformed CatalogItem
 */
export function transformCatalogItem(rawData: any): CatalogItemType {
  // Create a new catalog item with validation
  const catalogItem = new CatalogItem({
    ilsId: rawData.ilsId || rawData.id,
    title: rawData.title,
    authors: rawData.authors || [],
    isbn: rawData.isbn,
    genres: rawData.genres || [],
    synopsis: rawData.synopsis || '',
    publicationYear: rawData.publicationYear || new Date().getFullYear(),
    itemType: rawData.itemType || 'PHYSICAL_BOOK',
    coverImageUrl: rawData.coverImageUrl,
    availability: rawData.availability || createDefaultAvailability(),
    publisher: rawData.publisher,
    pageCount: rawData.pageCount,
    language: rawData.language,
    series: rawData.series,
    seriesOrder: rawData.seriesOrder,
    rating: rawData.rating,
    ratingCount: rawData.ratingCount
  });
  
  // Generate a unique ID if not provided
  const id = rawData.id || generateCatalogItemId();
  
  // Return the full catalog item with ID and timestamps
  return {
    id,
    ...catalogItem,
    createdAt: rawData.createdAt || new Date(),
    updatedAt: rawData.updatedAt || new Date()
  };
}

/**
 * Generate a unique catalog item ID
 * @returns Unique catalog item ID
 */
export function generateCatalogItemId(): string {
  return `catalog_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
}

/**
 * Validate item availability data
 * @param data Item availability data to validate
 * @returns Array of validation error messages, empty if valid
 */
export function validateItemAvailability(data: Partial<ItemAvailability>): string[] {
  const errors: string[] = [];
  
  if (data.isAvailable === undefined) {
    errors.push('Availability status is required');
  }
  
  if (data.totalCopies === undefined || data.totalCopies < 0) {
    errors.push('Total copies must be a non-negative number');
  }
  
  if (data.availableCopies === undefined || data.availableCopies < 0) {
    errors.push('Available copies must be a non-negative number');
  }
  
  if (data.holdQueueLength === undefined || data.holdQueueLength < 0) {
    errors.push('Hold queue length must be a non-negative number');
  }
  
  // If both are defined, available copies should not exceed total copies
  if (data.totalCopies !== undefined && data.availableCopies !== undefined) {
    if (data.availableCopies > data.totalCopies) {
      errors.push('Available copies cannot exceed total copies');
    }
  }
  
  // Validate digital rights if provided
  if (data.digitalRights) {
    if (data.digitalRights.hasUnlimitedAccess === undefined) {
      errors.push('Digital rights must specify if access is unlimited');
    }
    
    if (!data.digitalRights.hasUnlimitedAccess && 
        (data.digitalRights.maxConcurrentUsers === undefined || 
         data.digitalRights.maxConcurrentUsers <= 0)) {
      errors.push('Limited digital access must specify maximum concurrent users');
    }
    
    if (!data.digitalRights.provider) {
      errors.push('Digital rights must specify a provider');
    }
    
    if (!data.digitalRights.format) {
      errors.push('Digital rights must specify a format');
    }
  }
  
  // Validate estimated wait days if provided
  if (data.estimatedWaitDays !== undefined && data.estimatedWaitDays < 0) {
    errors.push('Estimated wait days must be a non-negative number');
  }
  
  return errors;
}

/**
 * Create a default item availability object
 * @returns Default ItemAvailability object
 */
export function createDefaultAvailability(): ItemAvailability {
  return {
    isAvailable: false,
    totalCopies: 0,
    availableCopies: 0,
    holdQueueLength: 0,
    lastUpdated: new Date()
  };
}

/**
 * Create default digital rights for e-resources
 * @param provider Digital content provider
 * @param format File format
 * @param hasUnlimitedAccess Whether the item has unlimited access
 * @param maxConcurrentUsers Maximum number of concurrent users if limited
 * @returns Default DigitalRights object
 */
export function createDigitalRights(
  provider: string = 'OverDrive',
  format: string = 'EPUB',
  hasUnlimitedAccess: boolean = false,
  maxConcurrentUsers?: number
): DigitalRights {
  return {
    hasUnlimitedAccess,
    maxConcurrentUsers: hasUnlimitedAccess ? undefined : (maxConcurrentUsers || 1),
    provider,
    format,
    restrictions: hasUnlimitedAccess ? [] : ['time-limited', 'device-limited']
  };
}

/**
 * Check if an item is available for borrowing
 * @param availability Item availability data
 * @returns True if the item is available for borrowing
 */
export function isItemAvailable(availability: ItemAvailability): boolean {
  return availability.isAvailable && availability.availableCopies > 0;
}

/**
 * Format item availability as a user-friendly string
 * @param availability Item availability data
 * @returns User-friendly availability string
 */
export function formatAvailability(availability: ItemAvailability): string {
  if (isItemAvailable(availability)) {
    return `Available (${availability.availableCopies} of ${availability.totalCopies} copies)`;
  } else if (availability.holdQueueLength > 0) {
    return `Not available (${availability.holdQueueLength} holds in queue)`;
  } else if (availability.dueDate) {
    return `Checked out (due back ${availability.dueDate.toLocaleDateString()})`;
  } else {
    return 'Not available';
  }
}

/**
 * Calculate estimated wait time based on hold queue
 * @param availability Item availability data
 * @returns Estimated wait time in days
 */
export function calculateEstimatedWaitTime(availability: ItemAvailability): number {
  if (availability.estimatedWaitDays !== undefined) {
    return availability.estimatedWaitDays;
  }
  
  if (availability.holdQueueLength > 0) {
    // Simple estimation: 14 days per person in queue
    return availability.holdQueueLength * 14;
  }
  
  return 0;
}

/**
 * Normalize ISBN format (remove hyphens, spaces, etc.)
 * @param isbn ISBN string to normalize
 * @returns Normalized ISBN string
 */
export function normalizeISBN(isbn: string): string {
  if (!isbn) return '';
  // Remove all non-alphanumeric characters
  return isbn.replace(/[^0-9X]/gi, '');
}

/**
 * Validate ISBN format
 * @param isbn ISBN string to validate
 * @returns True if ISBN is valid
 */
export function isValidISBN(isbn: string): boolean {
  const normalized = normalizeISBN(isbn);
  
  // ISBN-10 validation
  if (normalized.length === 10) {
    let sum = 0;
    for (let i = 0; i < 9; i++) {
      const digit = parseInt(normalized[i]);
      sum += digit * (10 - i);
    }
    
    // Check digit can be 'X' which equals 10
    const lastChar = normalized[9].toUpperCase();
    const checkDigit = lastChar === 'X' ? 10 : parseInt(lastChar);
    
    return (sum + checkDigit) % 11 === 0;
  }
  
  // ISBN-13 validation
  if (normalized.length === 13) {
    let sum = 0;
    for (let i = 0; i < 12; i++) {
      const digit = parseInt(normalized[i]);
      sum += i % 2 === 0 ? digit : digit * 3;
    }
    
    const checkDigit = parseInt(normalized[12]);
    return (10 - (sum % 10)) % 10 === checkDigit;
  }
  
  return false;
}

/**
 * Format ISBN with proper hyphens
 * @param isbn ISBN string to format
 * @returns Formatted ISBN string
 */
export function formatISBN(isbn: string): string {
  const normalized = normalizeISBN(isbn);
  
  if (normalized.length === 10) {
    // ISBN-10 format: group-publisher-title-check
    return `${normalized.substring(0, 1)}-${normalized.substring(1, 4)}-${normalized.substring(4, 9)}-${normalized.substring(9)}`;
  }
  
  if (normalized.length === 13) {
    // ISBN-13 format: prefix-group-publisher-title-check
    return `${normalized.substring(0, 3)}-${normalized.substring(3, 4)}-${normalized.substring(4, 7)}-${normalized.substring(7, 12)}-${normalized.substring(12)}`;
  }
  
  return isbn;
}

/**
 * Get item type display name
 * @param itemType Item type code
 * @returns User-friendly item type name
 */
export function getItemTypeDisplayName(itemType: ItemType): string {
  const typeMap: Record<string, string> = {
    'PHYSICAL_BOOK': 'Book',
    'EBOOK': 'eBook',
    'AUDIOBOOK': 'Audiobook',
    'DVD': 'DVD',
    'CD': 'Music CD',
    'MAGAZINE': 'Magazine',
    'JOURNAL': 'Journal',
    'OTHER': 'Other'
  };
  
  return typeMap[itemType] || itemType;
}

/**
 * Check if an item is a digital resource
 * @param itemType Item type
 * @returns True if the item is a digital resource
 */
export function isDigitalResource(itemType: ItemType): boolean {
  return itemType === 'EBOOK' || itemType === 'AUDIOBOOK';
}

/**
 * Create default search options
 * @returns Default CatalogSearchOptions object
 */
export function createDefaultSearchOptions(): CatalogSearchOptions {
  return {
    limit: 20,
    offset: 0,
    sort: 'title',
    order: 'asc'
  };
}

