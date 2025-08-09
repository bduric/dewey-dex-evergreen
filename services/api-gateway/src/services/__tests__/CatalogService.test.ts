import { CatalogService } from '../CatalogService';
import { ServiceContainer } from '../ServiceContainer';
import { IIlsService } from '../interfaces/IIlsService';
import { CatalogItem as CatalogItemType } from '@shared/types/catalog';

// Mock the ServiceContainer
jest.mock('../ServiceContainer', () => {
  const mockIlsService = {
    searchCatalog: jest.fn(),
    getItemAvailability: jest.fn(),
    checkout: jest.fn(),
    placeHold: jest.fn()
  };
  
  const mockUserService = {
    getUserById: jest.fn()
  };
  
  return {
    getInstance: jest.fn().mockReturnValue({
      getIlsService: jest.fn().mockReturnValue(mockIlsService),
      getUserService: jest.fn().mockReturnValue(mockUserService)
    })
  };
});

describe('CatalogService', () => {
  let catalogService: CatalogService;
  let mockIlsService: jest.Mocked<IIlsService>;
  
  const mockCatalogItem: CatalogItemType = {
    id: 'item_1',
    ilsId: 'ils_1234',
    title: 'Test Book',
    authors: ['Test Author'],
    genres: ['Fiction'],
    synopsis: 'Test synopsis',
    publicationYear: 2023,
    itemType: 'PHYSICAL_BOOK',
    availability: {
      isAvailable: true,
      totalCopies: 3,
      availableCopies: 2,
      holdQueueLength: 0
    },
    createdAt: new Date(),
    updatedAt: new Date()
  };
  
  beforeEach(() => {
    jest.clearAllMocks();
    catalogService = new CatalogService();
    mockIlsService = ServiceContainer.getInstance().getIlsService() as jest.Mocked<IIlsService>;
  });
  
  describe('getItemById', () => {
    it('should return a catalog item by ID', async () => {
      mockIlsService.searchCatalog.mockResolvedValue([mockCatalogItem]);
      mockIlsService.getItemAvailability.mockResolvedValue(mockCatalogItem.availability);
      
      const result = await catalogService.getItemById('item_1');
      
      expect(mockIlsService.searchCatalog).toHaveBeenCalledWith('id:item_1');
      expect(mockIlsService.getItemAvailability).toHaveBeenCalledWith(mockCatalogItem.ilsId);
      expect(result).toEqual(expect.objectContaining({
        id: mockCatalogItem.id,
        title: mockCatalogItem.title
      }));
    });
    
    it('should throw an error if item is not found', async () => {
      mockIlsService.searchCatalog.mockResolvedValue([]);
      
      await expect(catalogService.getItemById('nonexistent')).rejects.toThrow('Item with ID nonexistent not found');
    });
  });
  
  describe('searchItems', () => {
    it('should return search results', async () => {
      mockIlsService.searchCatalog.mockResolvedValue([mockCatalogItem]);
      
      const result = await catalogService.searchItems('test');
      
      expect(mockIlsService.searchCatalog).toHaveBeenCalledWith('test', {});
      expect(result).toEqual([mockCatalogItem]);
    });
    
    it('should pass search options to ILS service', async () => {
      const options = { limit: 10, offset: 0 };
      mockIlsService.searchCatalog.mockResolvedValue([mockCatalogItem]);
      
      await catalogService.searchItems('test', options);
      
      expect(mockIlsService.searchCatalog).toHaveBeenCalledWith('test', options);
    });
  });
  
  describe('getCategories', () => {
    it('should return a list of categories', async () => {
      const result = await catalogService.getCategories();
      
      expect(Array.isArray(result)).toBe(true);
      expect(result.length).toBeGreaterThan(0);
    });
    
    it('should use cached categories on subsequent calls', async () => {
      const firstResult = await catalogService.getCategories();
      const secondResult = await catalogService.getCategories();
      
      expect(firstResult).toBe(secondResult); // Same instance (cached)
    });
  });
  
  describe('getNewArrivals', () => {
    it('should return new arrivals with default limit', async () => {
      mockIlsService.searchCatalog.mockResolvedValue([mockCatalogItem]);
      
      const result = await catalogService.getNewArrivals();
      
      expect(mockIlsService.searchCatalog).toHaveBeenCalledWith('', {
        sort: 'added_date',
        order: 'desc',
        limit: 10
      });
      expect(result).toEqual([mockCatalogItem]);
    });
    
    it('should respect custom limit', async () => {
      mockIlsService.searchCatalog.mockResolvedValue([mockCatalogItem]);
      
      await catalogService.getNewArrivals(5);
      
      expect(mockIlsService.searchCatalog).toHaveBeenCalledWith('', {
        sort: 'added_date',
        order: 'desc',
        limit: 5
      });
    });
  });
  
  describe('transformCatalogItem', () => {
    it('should transform raw data to CatalogItem', () => {
      const rawData = {
        ilsId: 'ils_1234',
        title: 'Test Book',
        authors: ['Test Author'],
        genres: ['Fiction'],
        synopsis: 'Test synopsis',
        publicationYear: 2023,
        itemType: 'PHYSICAL_BOOK',
        availability: {
          isAvailable: true,
          totalCopies: 3,
          availableCopies: 2,
          holdQueueLength: 0
        }
      };
      
      const result = catalogService.transformCatalogItem(rawData);
      
      expect(result).toHaveProperty('id');
      expect(result.ilsId).toBe(rawData.ilsId);
      expect(result.title).toBe(rawData.title);
      expect(result.authors).toEqual(rawData.authors);
      expect(result.genres).toEqual(rawData.genres);
      expect(result.synopsis).toBe(rawData.synopsis);
      expect(result.publicationYear).toBe(rawData.publicationYear);
      expect(result.itemType).toBe(rawData.itemType);
      expect(result.availability).toEqual(rawData.availability);
      expect(result.createdAt).toBeInstanceOf(Date);
      expect(result.updatedAt).toBeInstanceOf(Date);
    });
    
    it('should handle missing fields with defaults', () => {
      const rawData = {
        ilsId: 'ils_1234',
        title: 'Test Book'
      };
      
      const result = catalogService.transformCatalogItem(rawData);
      
      expect(result.authors).toEqual([]);
      expect(result.genres).toEqual([]);
      expect(result.synopsis).toBe('');
      expect(result.publicationYear).toBe(new Date().getFullYear());
      expect(result.itemType).toBe('PHYSICAL_BOOK');
      expect(result.availability).toEqual({
        isAvailable: false,
        totalCopies: 0,
        availableCopies: 0,
        holdQueueLength: 0
      });
    });
  });
  
  describe('validateCatalogItem', () => {
    it('should validate catalog item data', () => {
      const validData = {
        ilsId: 'ils_1234',
        title: 'Test Book',
        authors: ['Test Author'],
        genres: ['Fiction'],
        synopsis: 'Test synopsis',
        publicationYear: 2023,
        itemType: 'PHYSICAL_BOOK' as const,
        availability: {
          isAvailable: true,
          totalCopies: 3,
          availableCopies: 2,
          holdQueueLength: 0
        }
      };
      
      const errors = catalogService.validateCatalogItem(validData);
      expect(errors).toHaveLength(0);
    });
    
    it('should return errors for invalid data', () => {
      const invalidData = {
        title: 'Test Book'
      };
      
      const errors = catalogService.validateCatalogItem(invalidData);
      expect(errors.length).toBeGreaterThan(0);
    });
  });
});