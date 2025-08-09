import { BaseService } from './BaseService';
import { CatalogItem } from '@shared/types/catalog';

/**
 * Interface for ILS Integration Service
 * Handles communication with the Integrated Library System
 */
export interface IIlsService extends BaseService {
  /**
   * Validate library card ID with ILS
   * @param libraryCardId Library card ID to validate
   */
  validateLibraryCard(libraryCardId: string): Promise<boolean>;
  
  /**
   * Get item availability from ILS
   * @param ilsId ILS item ID
   */
  getItemAvailability(ilsId: string): Promise<any>;
  
  /**
   * Search catalog in ILS
   * @param query Search query
   * @param options Search options
   */
  searchCatalog(query: string, options?: any): Promise<CatalogItem[]>;
  
  /**
   * Process checkout in ILS
   * @param libraryCardId Library card ID
   * @param ilsId ILS item ID
   */
  checkout(libraryCardId: string, ilsId: string): Promise<any>;
  
  /**
   * Place hold in ILS
   * @param libraryCardId Library card ID
   * @param ilsId ILS item ID
   */
  placeHold(libraryCardId: string, ilsId: string): Promise<any>;
  
  /**
   * Get patron information from ILS
   * @param libraryCardId Library card ID
   */
  getPatronInfo(libraryCardId: string): Promise<any>;
  
  /**
   * Get checkout history from ILS
   * @param libraryCardId Library card ID
   */
  getCheckoutHistory(libraryCardId: string): Promise<any[]>;
}