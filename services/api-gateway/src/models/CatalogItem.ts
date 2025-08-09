import { CatalogItem as CatalogItemType, ItemAvailability, ItemType, DigitalRights, CatalogItemValidationErrors } from '@shared/types/catalog';
import { validateItemAvailability, isValidISBN } from '../utils/catalogUtils';

/**
 * CatalogItem model class
 * Represents a catalog item in the library system
 */
export class CatalogItem implements Omit<CatalogItemType, 'id' | 'createdAt' | 'updatedAt'> {
  ilsId: string;
  title: string;
  authors: string[];
  isbn?: string;
  genres: string[];
  synopsis: string;
  publicationYear: number;
  itemType: ItemType;
  coverImageUrl?: string;
  availability: ItemAvailability;
  publisher?: string;
  pageCount?: number;
  language?: string;
  series?: string;
  seriesOrder?: number;
  rating?: number;
  ratingCount?: number;
  
  /**
   * Create a new CatalogItem instance
   * @param data Catalog item data
   */
  constructor(data: Omit<CatalogItemType, 'id' | 'createdAt' | 'updatedAt'>) {
    this.ilsId = data.ilsId;
    this.title = data.title;
    this.authors = data.authors || [];
    this.isbn = data.isbn;
    this.genres = data.genres || [];
    this.synopsis = data.synopsis || '';
    this.publicationYear = data.publicationYear || new Date().getFullYear();
    this.itemType = data.itemType || 'PHYSICAL_BOOK';
    this.coverImageUrl = data.coverImageUrl;
    this.availability = data.availability;
    
    // Optional fields
    this.publisher = data.publisher;
    this.pageCount = data.pageCount;
    this.language = data.language;
    this.series = data.series;
    this.seriesOrder = data.seriesOrder;
    this.rating = data.rating;
    this.ratingCount = data.ratingCount;
  }
  
  /**
   * Validate catalog item data
   * @param data Catalog item data to validate
   * @returns Array of validation error messages, empty if valid
   */
  static validate(data: Partial<CatalogItemType>): string[] {
    const errors: string[] = [];
    
    // Required fields
    if (!data.ilsId) {
      errors.push('ILS ID is required');
    }
    
    if (!data.title) {
      errors.push('Title is required');
    }
    
    if (!data.authors || data.authors.length === 0) {
      errors.push('At least one author is required');
    }
    
    if (!data.genres || data.genres.length === 0) {
      errors.push('At least one genre is required');
    }
    
    if (!data.synopsis) {
      errors.push('Synopsis is required');
    }
    
    if (!data.publicationYear) {
      errors.push('Publication year is required');
    } else if (isNaN(data.publicationYear) || data.publicationYear < 0) {
      errors.push('Publication year must be a valid positive number');
    } else if (data.publicationYear > new Date().getFullYear() + 5) {
      // Allow for books published up to 5 years in the future (pre-releases)
      errors.push(`Publication year cannot be more than 5 years in the future`);
    }
    
    if (!data.itemType) {
      errors.push('Item type is required');
    } else if (!['PHYSICAL_BOOK', 'EBOOK', 'AUDIOBOOK', 'DVD', 'CD', 'MAGAZINE', 'JOURNAL', 'OTHER'].includes(data.itemType)) {
      errors.push('Item type must be one of: PHYSICAL_BOOK, EBOOK, AUDIOBOOK, DVD, CD, MAGAZINE, JOURNAL, OTHER');
    }
    
    // ISBN validation if provided
    if (data.isbn) {
      try {
        if (!isValidISBN(data.isbn)) {
          errors.push('ISBN is not valid');
        }
      } catch (error) {
        errors.push('ISBN validation failed');
      }
    }
    
    // Availability validation
    if (!data.availability) {
      errors.push('Availability information is required');
    } else {
      const availabilityErrors = validateItemAvailability(data.availability);
      errors.push(...availabilityErrors);
    }
    
    // Optional field validations
    if (data.pageCount !== undefined && (isNaN(data.pageCount) || data.pageCount < 0)) {
      errors.push('Page count must be a non-negative number');
    }
    
    if (data.rating !== undefined && (isNaN(data.rating) || data.rating < 0 || data.rating > 5)) {
      errors.push('Rating must be a number between 0 and 5');
    }
    
    if (data.ratingCount !== undefined && (isNaN(data.ratingCount) || data.ratingCount < 0)) {
      errors.push('Rating count must be a non-negative number');
    }
    
    if (data.seriesOrder !== undefined && (isNaN(data.seriesOrder) || data.seriesOrder < 0)) {
      errors.push('Series order must be a non-negative number');
    }
    
    return errors;
  }
  
  /**
   * Validate catalog item data and return structured validation errors
   * @param data Catalog item data to validate
   * @returns Structured validation errors object, null if valid
   */
  static validateWithDetails(data: Partial<CatalogItemType>): CatalogItemValidationErrors | null {
    const errors: CatalogItemValidationErrors = {};
    
    // Required fields
    if (!data.ilsId) {
      errors.ilsId = 'ILS ID is required';
    }
    
    if (!data.title) {
      errors.title = 'Title is required';
    }
    
    if (!data.authors || data.authors.length === 0) {
      errors.authors = 'At least one author is required';
    }
    
    if (!data.genres || data.genres.length === 0) {
      errors.genres = 'At least one genre is required';
    }
    
    if (!data.synopsis) {
      errors.synopsis = 'Synopsis is required';
    }
    
    if (!data.publicationYear) {
      errors.publicationYear = 'Publication year is required';
    } else if (isNaN(data.publicationYear) || data.publicationYear < 0) {
      errors.publicationYear = 'Publication year must be a valid positive number';
    } else if (data.publicationYear > new Date().getFullYear() + 5) {
      errors.publicationYear = `Publication year cannot be more than 5 years in the future`;
    }
    
    if (!data.itemType) {
      errors.itemType = 'Item type is required';
    } else if (!['PHYSICAL_BOOK', 'EBOOK', 'AUDIOBOOK', 'DVD', 'CD', 'MAGAZINE', 'JOURNAL', 'OTHER'].includes(data.itemType)) {
      errors.itemType = 'Item type must be one of: PHYSICAL_BOOK, EBOOK, AUDIOBOOK, DVD, CD, MAGAZINE, JOURNAL, OTHER';
    }
    
    // ISBN validation if provided
    if (data.isbn) {
      try {
        if (!isValidISBN(data.isbn)) {
          errors.isbn = 'ISBN is not valid';
        }
      } catch (error) {
        errors.isbn = 'ISBN validation failed';
      }
    }
    
    // Availability validation
    if (!data.availability) {
      errors.availability = 'Availability information is required';
    }
    
    return Object.keys(errors).length > 0 ? errors : null;
  }
  
  /**
   * Check if the item is available for borrowing
   * @returns True if the item is available for borrowing
   */
  isAvailable(): boolean {
    return this.availability.isAvailable && this.availability.availableCopies > 0;
  }
  
  /**
   * Get the primary author of the item
   * @returns Primary author name or 'Unknown' if no authors
   */
  getPrimaryAuthor(): string {
    return this.authors && this.authors.length > 0 ? this.authors[0] : 'Unknown';
  }
  
  /**
   * Get the primary genre of the item
   * @returns Primary genre name or 'Uncategorized' if no genres
   */
  getPrimaryGenre(): string {
    return this.genres && this.genres.length > 0 ? this.genres[0] : 'Uncategorized';
  }
  
  /**
   * Get a shortened synopsis for display in lists
   * @param maxLength Maximum length of the synopsis
   * @returns Shortened synopsis with ellipsis if needed
   */
  getShortSynopsis(maxLength: number = 150): string {
    if (!this.synopsis || this.synopsis.length <= maxLength) {
      return this.synopsis || '';
    }
    
    return this.synopsis.substring(0, maxLength) + '...';
  }
  
  /**
   * Get a display-friendly item type name
   * @returns User-friendly item type name
   */
  getItemTypeDisplay(): string {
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
    
    return typeMap[this.itemType] || this.itemType;
  }
  
  /**
   * Get a display-friendly availability status
   * @returns User-friendly availability status
   */
  getAvailabilityStatus(): string {
    if (this.isAvailable()) {
      return `Available (${this.availability.availableCopies} of ${this.availability.totalCopies} copies)`;
    } else if (this.availability.holdQueueLength > 0) {
      return `Not available (${this.availability.holdQueueLength} holds in queue)`;
    } else if (this.availability.dueDate) {
      return `Checked out (due back ${this.availability.dueDate.toLocaleDateString()})`;
    } else {
      return 'Not available';
    }
  }
  
  /**
   * Get estimated wait time in days
   * @returns Estimated wait time in days or undefined if not available
   */
  getEstimatedWaitTime(): number | undefined {
    if (this.availability.estimatedWaitDays !== undefined) {
      return this.availability.estimatedWaitDays;
    }
    
    // Calculate based on hold queue if not explicitly provided
    if (this.availability.holdQueueLength > 0) {
      // Simple estimation: 14 days per person in queue
      return this.availability.holdQueueLength * 14;
    }
    
    return undefined;
  }
  
  /**
   * Check if the item is a digital resource
   * @returns True if the item is a digital resource
   */
  isDigitalResource(): boolean {
    return this.itemType === 'EBOOK' || this.itemType === 'AUDIOBOOK';
  }
  
  /**
   * Get digital rights information if available
   * @returns Digital rights information or undefined
   */
  getDigitalRights(): DigitalRights | undefined {
    return this.availability.digitalRights;
  }
}