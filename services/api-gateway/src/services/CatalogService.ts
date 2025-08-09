import { CatalogItem, CatalogSearchOptions } from '@shared/types/catalog';
import { CatalogDatabaseService } from './CatalogDatabaseService';
import { BorrowedItemService } from './BorrowedItemService';
import { HoldService } from './HoldService';


/**
 * Service for catalog operations
 * Uses PostgreSQL database with pg_catalog and pg_category tables
 */
export class CatalogService {
  private catalogDb: CatalogDatabaseService;
  private borrowedItemService: BorrowedItemService;
  private holdService: HoldService;
  private ilsAvailable: boolean = true; // ILS availability flag
  
  constructor() {
    this.catalogDb = new CatalogDatabaseService();
    this.borrowedItemService = new BorrowedItemService();
    this.holdService = new HoldService();
    
    // Set up callback for when items are returned
    this.borrowedItemService.setOnItemReturnedCallback(async (itemId: string) => {
      console.log(`CatalogService: Received callback to update availability for returned item: ${itemId}`);
      const newAvailability = await this.catalogDb.returnItem(itemId);
      console.log(`CatalogService: Successfully updated availability for returned item: ${itemId} to ${newAvailability} copies`);
      
      // Notify next person in hold queue
      const notifiedHold = await this.holdService.notifyNextInQueue(itemId);
      if (notifiedHold) {
        console.log(`CatalogService: Notified user ${notifiedHold.userId} that item ${itemId} is ready for pickup`);
      }
    });
    
    // Initialize availability data
    this.initializeAvailability();
  }

  /**
   * Set up callback with external BorrowedItemService instance
   */
  public setupBorrowedItemCallback(borrowedItemService: BorrowedItemService): void {
    borrowedItemService.setOnItemReturnedCallback(async (itemId: string) => {
      console.log(`CatalogService: Received callback to update availability for returned item: ${itemId}`);
      const newAvailability = await this.catalogDb.returnItem(itemId);
      console.log(`CatalogService: Successfully updated availability for returned item: ${itemId} to ${newAvailability} copies`);
    });
  }

  /**
   * Get catalog database service for debugging
   */
  public getCatalogDb(): CatalogDatabaseService {
    return this.catalogDb;
  }

  /**
   * Initialize availability data (async, non-blocking)
   */
  private async initializeAvailability(): Promise<void> {
    try {
      await this.catalogDb.initializeItemAvailability();
    } catch (error) {
      console.warn('Failed to initialize availability data:', error);
    }
  }
  
  /**
   * Set ILS availability for testing
   * @param available Whether the ILS is available
   */
  setIlsAvailability(available: boolean): void {
    this.ilsAvailable = available;
  }
  
  /**
   * Get a catalog item by ID
   * @param id Item ID (ISBN13 or ISBN10)
   * @returns Catalog item or null if not found
   */
  async getItemById(id: string): Promise<CatalogItem | null> {
    try {
      return await this.catalogDb.getItemById(id);
    } catch (error) {
      console.error('Database error getting catalog item:', error);
      throw error;
    }
  }
  
  /**
   * Search catalog items
   * @param options Search options
   * @returns Search results
   */
  async searchItems(options: CatalogSearchOptions): Promise<{
    items: CatalogItem[];
    total: number;
    limit: number;
    offset: number;
  }> {
    console.log('CatalogService: searchItems called with options:', options);
    
    try {
      console.log('CatalogService: Calling database search...');
      const result = await this.catalogDb.searchItems(options);
      console.log('CatalogService: Database search returned', result.items.length, 'items');
      
      return {
        items: result.items,
        total: result.totalCount,
        limit: options.limit || 20,
        offset: options.offset || 0
      };
    } catch (error) {
      console.error('Database error searching catalog:', error);
      throw error;
    }
  }
  
  /**
   * Get all available categories from pg_category table
   * @returns List of categories (top 10 + Other)
   */
  async getCategories(): Promise<string[]> {
    try {
      return await this.catalogDb.getCategories();
    } catch (error) {
      console.error('Database error getting categories:', error);
      throw error;
    }
  }
  
  /**
   * Get new arrivals from pg_catalog
   * @param limit Maximum number of items to return
   * @returns List of new arrivals
   */
  async getNewArrivals(limit: number = 20): Promise<CatalogItem[]> {
    console.log('CatalogService: getNewArrivals called with limit:', limit);
    
    try {
      console.log('CatalogService: Calling database service...');
      const items = await this.catalogDb.getNewArrivals(limit);
      console.log('CatalogService: Database returned', items.length, 'items');
      return items;
    } catch (error) {
      console.error('Database error getting new arrivals:', error);
      throw error;
    }
  }
  
  /**
   * Get items by category from pg_catalog
   * @param category Category name
   * @param limit Maximum number of items to return
   * @returns List of items in the category
   */
  async getItemsByCategory(category: string, limit: number = 20): Promise<CatalogItem[]> {
    try {
      return await this.catalogDb.getItemsByCategory(category, limit);
    } catch (error) {
      console.error('Database error getting items by category:', error);
      throw error;
    }
  }
  
  /**
   * Borrow a catalog item
   * @param id Item ID
   * @param userId User ID
   * @returns Result of the borrowing operation
   * @throws Error if the item is not available or ILS integration fails
   */
  async borrowItem(id: string, userId: string): Promise<{
    success: boolean;
    item: CatalogItem;
    dueDate: Date;
    transactionId: string;
  }> {
    // Check if ILS is available
    if (!this.ilsAvailable) {
      throw new Error('ILS integration is currently unavailable. Please try again later.');
    }
    
    // Get the item
    const item = await this.getItemById(id);
    if (!item) {
      throw new Error('Item not found');
    }
    
    // Check if the item is available
    if (!item.availability.isAvailable || item.availability.availableCopies <= 0) {
      throw new Error('Item is not available for borrowing');
    }
    
    // Check if user already has this item borrowed
    const userBorrowedItems = await this.borrowedItemService.getBorrowedItems(userId, 'ACTIVE');
    const alreadyBorrowed = userBorrowedItems.some(borrowedItem => 
      borrowedItem.catalogItemId === id && 
      (borrowedItem.status === 'ACTIVE' || borrowedItem.status === 'RENEWED')
    );
    
    if (alreadyBorrowed) {
      throw new Error('You have already borrowed this item');
    }
    
    // Check if user can borrow more items of this type
    const canBorrow = await this.borrowedItemService.canUserBorrow(userId, item.itemType);
    if (!canBorrow) {
      throw new Error(`You have reached the borrowing limit for ${item.itemType.toLowerCase().replace('_', ' ')}s`);
    }
    
    // For digital items, check if there are available licenses
    if (item.itemType === 'EBOOK' || item.itemType === 'AUDIOBOOK') {
      const digitalRights = item.availability.digitalRights;
      if (!digitalRights) {
        throw new Error('Digital rights information is missing');
      }
      
      if (!digitalRights.hasUnlimitedAccess && 
          digitalRights.maxConcurrentUsers !== undefined && 
          item.availability.availableCopies >= digitalRights.maxConcurrentUsers) {
        throw new Error('No available digital licenses');
      }
    }
    
    // Calculate loan period (30 days default)
    const loanPeriodDays = 30;
    
    // Create borrowed item record
    const borrowedItem = await this.borrowedItemService.borrowItem(userId, item, loanPeriodDays);
    
    // Update item availability in pg_catalog table
    await this.catalogDb.borrowItem(item.id);
    
    // Get the updated item to return current availability
    const updatedItem = await this.getItemById(item.id) || item;
    
    return {
      success: true,
      item: updatedItem,
      dueDate: new Date(borrowedItem.dueDate),
      transactionId: borrowedItem.transactionId
    };
  }
  
  /**
   * Return a borrowed item and update availability
   * @param id Item ID
   * @param userId User ID (for verification)
   * @returns Success status
   */
  async returnItem(id: string, userId: string): Promise<{ success: boolean }> {
    console.log(`CatalogService.returnItem called for item: ${id}`);
    
    // Get the item
    const item = await this.getItemById(id);
    if (!item) {
      throw new Error('Item not found');
    }

    // Update item availability in pg_catalog table
    const newAvailability = await this.catalogDb.returnItem(id);
    console.log(`CatalogService: Updated availability for item ${id} to ${newAvailability} copies`);

    return { success: true };
  }

  /**
   * Place a hold on a catalog item
   * @param id Item ID
   * @param userId User ID
   * @returns Result of the hold operation
   * @throws Error if the hold cannot be placed or ILS integration fails
   */
  async placeHold(id: string, userId: string): Promise<{
    success: boolean;
    item: CatalogItem;
    holdPosition: number;
    estimatedAvailabilityDate?: Date;
  }> {
    // Check if ILS is available
    if (!this.ilsAvailable) {
      throw new Error('ILS integration is currently unavailable. Please try again later.');
    }
    
    // Get the item
    const item = await this.getItemById(id);
    if (!item) {
      throw new Error('Item not found');
    }
    
    // Check if the item is already available
    if (item.availability.isAvailable && item.availability.availableCopies > 0) {
      throw new Error('Item is currently available for borrowing. No need to place a hold.');
    }
    
    // In a real implementation, this would call the ILS API to place a hold
    // For now, simulate the hold process
    const updatedItem = { ...item };
    updatedItem.availability = {
      ...item.availability,
      holdQueueLength: item.availability.holdQueueLength + 1,
      lastUpdated: new Date()
    };
    
    // Calculate estimated availability date based on hold queue
    // Simple estimation: 14 days per person in queue
    const estimatedWaitDays = updatedItem.availability.holdQueueLength * 14;
    updatedItem.availability.estimatedWaitDays = estimatedWaitDays;
    
    const estimatedAvailabilityDate = new Date();
    estimatedAvailabilityDate.setDate(estimatedAvailabilityDate.getDate() + estimatedWaitDays);
    
    return {
      success: true,
      item: updatedItem,
      holdPosition: updatedItem.availability.holdQueueLength,
      estimatedAvailabilityDate
    };
  }
  
  /**
   * Check real-time availability of an item
   * @param id Item ID
   * @returns Current availability status
   * @throws Error if the item is not found or ILS integration fails
   */
  async checkAvailability(id: string): Promise<{
    item: CatalogItem;
    availability: {
      isAvailable: boolean;
      availableCopies: number;
      totalCopies: number;
      holdQueueLength: number;
      estimatedWaitDays?: number;
      lastUpdated: Date;
    };
  }> {
    // Check if ILS is available
    if (!this.ilsAvailable) {
      throw new Error('ILS integration is currently unavailable. Please try again later.');
    }
    
    // Get the item
    const item = await this.getItemById(id);
    if (!item) {
      throw new Error('Item not found');
    }
    
    // In a real implementation, this would query the ILS API for real-time availability
    // For now, just return the current availability
    
    return {
      item,
      availability: {
        ...item.availability,
        lastUpdated: new Date()
      }
    };
  }
}

// Export a singleton instance
export const catalogService = new CatalogService();