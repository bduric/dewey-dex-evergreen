import { CatalogItem } from '@shared/types/catalog';

/**
 * Personal List Item interface
 */
export interface PersonalListItem {
  id: string;
  userId: string;
  catalogItemId: string;
  addedAt: Date;
}

/**
 * Personal List Item with Catalog Item details
 */
export interface PersonalListItemWithDetails extends PersonalListItem {
  catalogItem: CatalogItem;
}

/**
 * Personal List model class
 */
export class PersonalList {
  /**
   * Validate personal list item
   * @param item Personal list item data to validate
   * @returns Array of error messages, empty if valid
   */
  static validate(item: Partial<PersonalListItem>): string[] {
    const errors: string[] = [];
    
    // Check required fields
    if (!item.userId) {
      errors.push('User ID is required');
    }
    
    if (!item.catalogItemId) {
      errors.push('Catalog Item ID is required');
    }
    
    return errors;
  }
  
  /**
   * Generate a unique ID for a personal list item
   * @returns Unique ID string
   */
  static generateId(): string {
    return `pl_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
  }
}