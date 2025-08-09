import axios from 'axios';
import { config } from '../config';
import { IIlsService } from './interfaces/IIlsService';
import { CatalogItem } from '@shared/types/catalog';
import { ApiError } from '../utils/ApiError';

/**
 * Enhanced ILS Service Implementation
 * Provides integration with an existing library ILS system
 */
export class EnhancedIlsService implements IIlsService {
  private apiUrl: string;
  private apiKey: string;
  private useMock: boolean;
  
  // Configuration for ILS connection
  private ilsConfig: {
    baseUrl: string;
    apiKey: string;
    apiSecret: string;
    timeout: number;
    endpoints: {
      validateCard: string;
      patronInfo: string;
      patronAuth: string;
      checkouts: string;
      holds: string;
      fines: string;
      catalog: string;
      availability: string;
      checkout: string;
      placeHold: string;
      newPatron: string;
    }
  };
  
  constructor() {
    this.apiUrl = config.ils.apiUrl;
    this.apiKey = config.ils.apiKey;
    this.useMock = config.server.env === 'development' || config.server.env === 'test';
    
    // ILS-specific configuration
    this.ilsConfig = {
      baseUrl: (config.ils as any).externalIls?.baseUrl || 'https://ils-api.library.example.com',
      apiKey: (config.ils as any).externalIls?.apiKey || 'demo_key',
      apiSecret: (config.ils as any).externalIls?.apiSecret || 'demo_secret',
      timeout: (config.ils as any).externalIls?.timeout || 10000,
      endpoints: {
        validateCard: '/patrons/validate',
        patronInfo: '/patrons/info',
        patronAuth: '/patrons/authenticate',
        checkouts: '/patrons/checkouts',
        holds: '/patrons/holds',
        fines: '/patrons/fines',
        catalog: '/catalog/search',
        availability: '/items/availability',
        checkout: '/circulation/checkout',
        placeHold: '/circulation/hold',
        newPatron: '/patrons/new',
      }
    };
  }
  
  async initialize(): Promise<void> {
    if (this.useMock) {
      console.log('Using mock ILS service for development/testing');
      return;
    }
    
    // Verify connection to ILS on startup
    try {
      await this.makeIlsRequest('GET', '/health');
      console.log('ILS connection established successfully');
    } catch (error) {
      console.warn('Could not establish connection to ILS:', error);
    }
  }
  
  async shutdown(): Promise<void> {
    console.log('ILS service shutting down');
  }
  
  /**
   * Make a request to the external ILS API
   * @param method HTTP method
   * @param endpoint API endpoint
   * @param data Request data
   */
  private async makeIlsRequest(method: string, endpoint: string, data?: any): Promise<any> {
    try {
      const url = `${this.ilsConfig.baseUrl}${endpoint}`;
      const headers = {
        'Authorization': `ApiKey ${this.ilsConfig.apiKey}:${this.ilsConfig.apiSecret}`,
        'Content-Type': 'application/json',
        'X-Library-Client': 'DeweyDex/1.0'
      };
      
      const response = await axios({
        method,
        url,
        headers,
        data,
        timeout: this.ilsConfig.timeout
      });
      
      return response.data;
    } catch (error: any) {
      // Handle ILS-specific error codes
      if (error.response) {
        const status = error.response.status;
        const errorData = error.response.data;
        
        switch (status) {
          case 401:
            throw new ApiError('ILS_AUTH_ERROR', 'Authentication with ILS failed', 401);
          case 404:
            throw new ApiError('ILS_NOT_FOUND', 'Resource not found in ILS', 404);
          case 422:
            throw new ApiError('ILS_VALIDATION_ERROR', errorData.message || 'Validation error in ILS', 422);
          case 429:
            throw new ApiError('ILS_RATE_LIMIT', 'Rate limit exceeded for ILS API', 429);
          case 500:
          case 502:
          case 503:
          case 504:
            throw new ApiError('ILS_SERVER_ERROR', 'ILS server error', 500);
          default:
            throw new ApiError('ILS_ERROR', errorData.message || 'Error communicating with ILS', status);
        }
      }
      
      // Network or timeout errors
      throw new ApiError('ILS_CONNECTION_ERROR', 'Failed to connect to ILS', 500);
    }
  }
  
  /**
   * Validate library card ID with ILS
   * @param libraryCardId Library card ID to validate
   */
  async validateLibraryCard(libraryCardId: string): Promise<boolean> {
    if (this.useMock) {
      // Use existing mock implementation
      return this.mockValidateLibraryCard(libraryCardId);
    }
    
    try {
      const response = await this.makeIlsRequest('POST', this.ilsConfig.endpoints.validateCard, {
        libraryCardId
      });
      
      return response.valid === true;
    } catch (error) {
      console.error('Error validating library card:', error);
      return false;
    }
  }
  
  /**
   * Authenticate patron with library card ID and PIN
   * @param libraryCardId Library card ID
   * @param pin PIN or password
   */
  async authenticatePatron(libraryCardId: string, pin: string): Promise<any> {
    if (this.useMock) {
      // Mock implementation
      if (!this.mockValidateLibraryCard(libraryCardId)) {
        throw new ApiError('INVALID_CREDENTIALS', 'Invalid library card ID or PIN', 401);
      }
      
      return {
        authenticated: true,
        patronId: 'patron_' + Math.random().toString(36).substr(2, 9),
        patronInfo: {
          name: 'Mock Patron',
          email: 'patron@example.com',
          address: '123 Library St, Booktown, BK 12345',
          phone: '555-123-4567',
          type: 'ADULT',
          status: 'ACTIVE',
          expirationDate: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000)
        }
      };
    }
    
    try {
      const response = await this.makeIlsRequest('POST', this.ilsConfig.endpoints.patronAuth, {
        libraryCardId,
        pin
      });
      
      if (!response.authenticated) {
        throw new ApiError('INVALID_CREDENTIALS', 'Invalid library card ID or PIN', 401);
      }
      
      return response;
    } catch (error) {
      if (error instanceof ApiError) {
        throw error;
      }
      console.error('Error authenticating patron:', error);
      throw new ApiError('AUTH_ERROR', 'Authentication failed', 500);
    }
  }
  
  /**
   * Register a new patron in the ILS
   * @param patronData Patron registration data
   */
  async registerNewPatron(patronData: any): Promise<any> {
    if (this.useMock) {
      // Mock implementation
      return {
        success: true,
        applicationId: 'app_' + Math.random().toString(36).substr(2, 9),
        status: 'PENDING_REVIEW',
        message: 'Your library card application has been submitted and is pending review.'
      };
    }
    
    try {
      const response = await this.makeIlsRequest('POST', this.ilsConfig.endpoints.newPatron, patronData);
      return response;
    } catch (error) {
      if (error instanceof ApiError) {
        throw error;
      }
      console.error('Error registering new patron:', error);
      throw new ApiError('REGISTRATION_ERROR', 'Failed to register new patron', 500);
    }
  }
  
  /**
   * Get patron information from ILS
   * @param libraryCardId Library card ID
   */
  async getPatronInfo(libraryCardId: string): Promise<any> {
    if (this.useMock) {
      // Use existing mock implementation
      if (!this.mockValidateLibraryCard(libraryCardId)) {
        throw new ApiError('INVALID_LIBRARY_CARD', 'Invalid library card ID', 400);
      }
      
      return {
        libraryCardId,
        name: 'Mock Patron',
        email: 'patron@example.com',
        address: '123 Library St, Booktown, BK 12345',
        phoneNumber: '555-123-4567',
        accountStatus: 'ACTIVE',
        fines: 0,
        checkouts: 3,
        holds: 1
      };
    }
    
    try {
      const response = await this.makeIlsRequest('GET', `${this.ilsConfig.endpoints.patronInfo}/${libraryCardId}`);
      return response;
    } catch (error) {
      if (error instanceof ApiError) {
        throw error;
      }
      console.error('Error getting patron info:', error);
      throw new ApiError('PATRON_INFO_ERROR', 'Failed to retrieve patron information', 500);
    }
  }
  
  /**
   * Get item availability from ILS
   * @param ilsId ILS item ID
   */
  async getItemAvailability(ilsId: string): Promise<any> {
    if (this.useMock) {
      // Use existing mock implementation
      return {
        isAvailable: Math.random() > 0.3, // 70% chance of being available
        totalCopies: Math.floor(Math.random() * 5) + 1,
        availableCopies: Math.floor(Math.random() * 3),
        dueDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), // 7 days from now
        holdQueueLength: Math.floor(Math.random() * 3)
      };
    }
    
    try {
      const response = await this.makeIlsRequest('GET', `${this.ilsConfig.endpoints.availability}/${ilsId}`);
      return response;
    } catch (error) {
      if (error instanceof ApiError) {
        throw error;
      }
      console.error('Error getting item availability:', error);
      throw new ApiError('AVAILABILITY_ERROR', 'Failed to retrieve item availability', 500);
    }
  }
  
  /**
   * Search catalog in ILS
   * @param query Search query
   * @param options Search options
   */
  async searchCatalog(query: string, options: any = {}): Promise<CatalogItem[]> {
    if (this.useMock) {
      // Use existing mock implementation
      return [
        {
          id: 'item_1',
          ilsId: 'ils_1234',
          title: 'The Great Gatsby',
          authors: ['F. Scott Fitzgerald'],
          isbn: '9780743273565',
          genres: ['Fiction', 'Classic'],
          synopsis: 'A story of wealth, love, and the American Dream in the 1920s.',
          publicationYear: 1925,
          itemType: 'PHYSICAL_BOOK',
          coverImageUrl: 'https://example.com/covers/gatsby.jpg',
          availability: await this.getItemAvailability('ils_1234'),
          createdAt: new Date(),
          updatedAt: new Date()
        },
        {
          id: 'item_2',
          ilsId: 'ils_5678',
          title: 'To Kill a Mockingbird',
          authors: ['Harper Lee'],
          isbn: '9780061120084',
          genres: ['Fiction', 'Classic'],
          synopsis: 'A story of racial injustice and moral growth in the American South.',
          publicationYear: 1960,
          itemType: 'PHYSICAL_BOOK',
          coverImageUrl: 'https://example.com/covers/mockingbird.jpg',
          availability: await this.getItemAvailability('ils_5678'),
          createdAt: new Date(),
          updatedAt: new Date()
        }
      ];
    }
    
    try {
      const response = await this.makeIlsRequest('GET', this.ilsConfig.endpoints.catalog, {
        query,
        ...options
      });
      
      // Transform ILS response to our CatalogItem format
      return response.items.map((item: any) => ({
        id: `item_${item.id}`,
        ilsId: item.id,
        title: item.title,
        authors: item.authors || [],
        isbn: item.isbn || '',
        genres: item.subjects || [],
        synopsis: item.description || '',
        publicationYear: item.publicationYear || null,
        itemType: this.mapIlsItemType(item.format),
        coverImageUrl: item.coverImage || '',
        availability: item.availability || null,
        createdAt: new Date(),
        updatedAt: new Date()
      }));
    } catch (error) {
      if (error instanceof ApiError) {
        throw error;
      }
      console.error('Error searching catalog:', error);
      throw new ApiError('CATALOG_SEARCH_ERROR', 'Failed to search catalog', 500);
    }
  }
  
  /**
   * Process checkout in ILS
   * @param libraryCardId Library card ID
   * @param ilsId ILS item ID
   */
  async checkout(libraryCardId: string, ilsId: string): Promise<any> {
    if (this.useMock) {
      // Use existing mock implementation
      if (!this.mockValidateLibraryCard(libraryCardId)) {
        throw new ApiError('INVALID_LIBRARY_CARD', 'Invalid library card ID', 400);
      }
      
      return {
        success: true,
        checkoutId: 'checkout_' + Math.random().toString(36).substr(2, 9),
        dueDate: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000), // 14 days from now
        item: {
          id: ilsId,
          title: 'Mock Item Title'
        }
      };
    }
    
    try {
      const response = await this.makeIlsRequest('POST', this.ilsConfig.endpoints.checkout, {
        libraryCardId,
        itemId: ilsId
      });
      return response;
    } catch (error) {
      if (error instanceof ApiError) {
        throw error;
      }
      console.error('Error checking out item:', error);
      throw new ApiError('CHECKOUT_ERROR', 'Failed to checkout item', 500);
    }
  }
  
  /**
   * Place hold in ILS
   * @param libraryCardId Library card ID
   * @param ilsId ILS item ID
   */
  async placeHold(libraryCardId: string, ilsId: string): Promise<any> {
    if (this.useMock) {
      // Use existing mock implementation
      if (!this.mockValidateLibraryCard(libraryCardId)) {
        throw new ApiError('INVALID_LIBRARY_CARD', 'Invalid library card ID', 400);
      }
      
      return {
        success: true,
        holdId: 'hold_' + Math.random().toString(36).substr(2, 9),
        estimatedAvailability: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), // 7 days from now
        queuePosition: Math.floor(Math.random() * 5) + 1,
        item: {
          id: ilsId,
          title: 'Mock Item Title'
        }
      };
    }
    
    try {
      const response = await this.makeIlsRequest('POST', this.ilsConfig.endpoints.placeHold, {
        libraryCardId,
        itemId: ilsId
      });
      return response;
    } catch (error) {
      if (error instanceof ApiError) {
        throw error;
      }
      console.error('Error placing hold:', error);
      throw new ApiError('HOLD_ERROR', 'Failed to place hold', 500);
    }
  }
  
  /**
   * Get checkout history from ILS
   * @param libraryCardId Library card ID
   */
  async getCheckoutHistory(libraryCardId: string): Promise<any[]> {
    if (this.useMock) {
      // Use existing mock implementation
      if (!this.mockValidateLibraryCard(libraryCardId)) {
        throw new ApiError('INVALID_LIBRARY_CARD', 'Invalid library card ID', 400);
      }
      
      return [
        {
          id: 'checkout_1',
          itemId: 'ils_1234',
          title: 'The Great Gatsby',
          checkoutDate: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000),
          returnDate: new Date(Date.now() - 16 * 24 * 60 * 60 * 1000),
          status: 'RETURNED'
        },
        {
          id: 'checkout_2',
          itemId: 'ils_5678',
          title: 'To Kill a Mockingbird',
          checkoutDate: new Date(Date.now() - 14 * 24 * 60 * 60 * 1000),
          dueDate: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000),
          status: 'CHECKED_OUT'
        }
      ];
    }
    
    try {
      const response = await this.makeIlsRequest('GET', `${this.ilsConfig.endpoints.checkouts}/${libraryCardId}/history`);
      return response.items || [];
    } catch (error) {
      if (error instanceof ApiError) {
        throw error;
      }
      console.error('Error getting checkout history:', error);
      throw new ApiError('HISTORY_ERROR', 'Failed to retrieve checkout history', 500);
    }
  }
  
  /**
   * Get patron fines from ILS
   * @param libraryCardId Library card ID
   */
  async getPatronFines(libraryCardId: string): Promise<any> {
    if (this.useMock) {
      // Mock implementation
      if (!this.mockValidateLibraryCard(libraryCardId)) {
        throw new ApiError('INVALID_LIBRARY_CARD', 'Invalid library card ID', 400);
      }
      
      return {
        totalFines: Math.random() > 0.7 ? (Math.random() * 10).toFixed(2) : 0,
        fines: Math.random() > 0.7 ? [
          {
            id: 'fine_1',
            amount: (Math.random() * 5).toFixed(2),
            reason: 'Late return',
            itemId: 'ils_1234',
            itemTitle: 'The Great Gatsby',
            dateAssessed: new Date(Date.now() - 10 * 24 * 60 * 60 * 1000),
            status: 'UNPAID'
          }
        ] : []
      };
    }
    
    try {
      const response = await this.makeIlsRequest('GET', `${this.ilsConfig.endpoints.fines}/${libraryCardId}`);
      return response;
    } catch (error) {
      if (error instanceof ApiError) {
        throw error;
      }
      console.error('Error getting patron fines:', error);
      throw new ApiError('FINES_ERROR', 'Failed to retrieve patron fines', 500);
    }
  }
  
  /**
   * Map ILS item type to our internal format
   * @param ilsFormat Format from ILS
   */
  private mapIlsItemType(ilsFormat: string): string {
    const formatMap: Record<string, string> = {
      'BOOK': 'PHYSICAL_BOOK',
      'EBOOK': 'EBOOK',
      'AUDIOBOOK': 'AUDIOBOOK',
      'DVD': 'DVD',
      'CD': 'CD',
      'MAGAZINE': 'MAGAZINE',
      'JOURNAL': 'JOURNAL'
    };
    
    return formatMap[ilsFormat] || 'OTHER';
  }
  
  /**
   * Mock implementation of library card validation
   * @param libraryCardId Library card ID to validate
   */
  private mockValidateLibraryCard(libraryCardId: string): boolean {
    // Check if the library card ID is in our set of valid IDs
    const validLibraryCards = new Set([
      'ABC-123456',
      'DEF-789012',
      'GHI-345678',
      'JKL-901234'
    ]);
    
    if (validLibraryCards.has(libraryCardId)) {
      return true;
    }
    
    // Check if the library card ID matches the expected format
    const regex = /^[A-Z]{3}-\\d{6}$/;
    return regex.test(libraryCardId);
  }
}