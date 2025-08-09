import axios from 'axios';
import { config } from '../config';
import { CatalogItem } from '@shared/types/catalog';
import { IIlsService } from './interfaces/IIlsService';

/**
 * ILS Service Implementation
 * Handles communication with the Integrated Library System
 * Includes mock implementation for development and testing
 */
export class IlsService implements IIlsService {
  private apiUrl: string;
  private apiKey: string;
  private useMock: boolean;
  
  // Valid library card IDs for mock implementation
  private validLibraryCards: Set<string> = new Set([
    'ABC-123456',
    'DEF-789012',
    'GHI-345678',
    'JKL-901234'
  ]);
  
  constructor() {
    this.apiUrl = config.ils.apiUrl;
    this.apiKey = config.ils.apiKey;
    this.useMock = config.server.env === 'development' || config.server.env === 'test';
  }
  
  async initialize(): Promise<void> {
    if (this.useMock) {
      console.log('Using mock ILS service for development/testing');
      return;
    }
    
    // Verify connection to ILS on startup
    try {
      await axios.get(`${this.apiUrl}/health`, { headers: this.getHeaders() });
      console.log('ILS connection established successfully');
    } catch (error) {
      console.warn('Could not establish connection to ILS:', error);
    }
  }
  
  async shutdown(): Promise<void> {
    // Clean up any resources if needed
    console.log('ILS service shutting down');
  }
  
  private getHeaders() {
    return {
      'Authorization': `Bearer ${this.apiKey}`,
      'Content-Type': 'application/json'
    };
  }
  
  /**
   * Validate library card ID with ILS
   * @param libraryCardId Library card ID to validate
   */
  async validateLibraryCard(libraryCardId: string): Promise<boolean> {
    if (this.useMock) {
      // Mock implementation for development/testing
      return this.mockValidateLibraryCard(libraryCardId);
    }
    
    try {
      const response = await axios.get(
        `${this.apiUrl}/patrons/validate/${libraryCardId}`,
        { headers: this.getHeaders() }
      );
      return response.data.valid === true;
    } catch (error) {
      console.error('Error validating library card:', error);
      return false;
    }
  }
  
  /**
   * Mock implementation of library card validation
   * @param libraryCardId Library card ID to validate
   */
  private mockValidateLibraryCard(libraryCardId: string): boolean {
    // Check if the library card ID is in our set of valid IDs
    if (this.validLibraryCards.has(libraryCardId)) {
      return true;
    }
    
    // Check if the library card ID matches the expected format
    const regex = /^[A-Z]{3}-\d{6}$/;
    if (regex.test(libraryCardId)) {
      // Add dynamically validated cards to our set for future reference
      this.validLibraryCards.add(libraryCardId);
      return true;
    }
    
    return false;
  }
  
  /**
   * Get item availability from ILS
   * @param ilsId ILS item ID
   */
  async getItemAvailability(ilsId: string): Promise<any> {
    if (this.useMock) {
      // Mock implementation for development/testing
      return {
        isAvailable: Math.random() > 0.3, // 70% chance of being available
        totalCopies: Math.floor(Math.random() * 5) + 1,
        availableCopies: Math.floor(Math.random() * 3),
        dueDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), // 7 days from now
        holdQueueLength: Math.floor(Math.random() * 3)
      };
    }
    
    try {
      const response = await axios.get(
        `${this.apiUrl}/items/${ilsId}/availability`,
        { headers: this.getHeaders() }
      );
      return response.data;
    } catch (error) {
      console.error('Error getting item availability:', error);
      throw new Error('Failed to retrieve item availability');
    }
  }
  
  /**
   * Search catalog in ILS
   * @param query Search query
   * @param options Search options
   */
  async searchCatalog(query: string, options: any = {}): Promise<CatalogItem[]> {
    if (this.useMock) {
      // Mock implementation for development/testing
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
      const response = await axios.get(
        `${this.apiUrl}/catalog/search`,
        { 
          headers: this.getHeaders(),
          params: {
            query,
            ...options
          }
        }
      );
      return response.data.items;
    } catch (error) {
      console.error('Error searching catalog:', error);
      throw new Error('Failed to search catalog');
    }
  }
  
  /**
   * Process checkout in ILS
   * @param libraryCardId Library card ID
   * @param ilsId ILS item ID
   */
  async checkout(libraryCardId: string, ilsId: string): Promise<any> {
    if (this.useMock) {
      // Mock implementation for development/testing
      if (!this.mockValidateLibraryCard(libraryCardId)) {
        throw new Error('Invalid library card ID');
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
      const response = await axios.post(
        `${this.apiUrl}/checkout`,
        { 
          libraryCardId,
          itemId: ilsId
        },
        { headers: this.getHeaders() }
      );
      return response.data;
    } catch (error) {
      console.error('Error checking out item:', error);
      throw new Error('Failed to checkout item');
    }
  }
  
  /**
   * Place hold in ILS
   * @param libraryCardId Library card ID
   * @param ilsId ILS item ID
   */
  async placeHold(libraryCardId: string, ilsId: string): Promise<any> {
    if (this.useMock) {
      // Mock implementation for development/testing
      if (!this.mockValidateLibraryCard(libraryCardId)) {
        throw new Error('Invalid library card ID');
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
      const response = await axios.post(
        `${this.apiUrl}/hold`,
        { 
          libraryCardId,
          itemId: ilsId
        },
        { headers: this.getHeaders() }
      );
      return response.data;
    } catch (error) {
      console.error('Error placing hold:', error);
      throw new Error('Failed to place hold');
    }
  }
  
  /**
   * Get patron information from ILS
   * @param libraryCardId Library card ID
   */
  async getPatronInfo(libraryCardId: string): Promise<any> {
    if (this.useMock) {
      // Mock implementation for development/testing
      if (!this.mockValidateLibraryCard(libraryCardId)) {
        throw new Error('Invalid library card ID');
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
      const response = await axios.get(
        `${this.apiUrl}/patrons/${libraryCardId}`,
        { headers: this.getHeaders() }
      );
      return response.data;
    } catch (error) {
      console.error('Error getting patron info:', error);
      throw new Error('Failed to retrieve patron information');
    }
  }
  
  /**
   * Get checkout history from ILS
   * @param libraryCardId Library card ID
   */
  async getCheckoutHistory(libraryCardId: string): Promise<any[]> {
    if (this.useMock) {
      // Mock implementation for development/testing
      if (!this.mockValidateLibraryCard(libraryCardId)) {
        throw new Error('Invalid library card ID');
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
      const response = await axios.get(
        `${this.apiUrl}/patrons/${libraryCardId}/history`,
        { headers: this.getHeaders() }
      );
      return response.data.items || [];
    } catch (error) {
      console.error('Error getting checkout history:', error);
      throw new Error('Failed to retrieve checkout history');
    }
  }
  
  /**
   * Add a valid library card ID (for testing purposes)
   * @param libraryCardId Library card ID to add
   */
  addValidLibraryCard(libraryCardId: string): void {
    this.validLibraryCards.add(libraryCardId);
  }
}