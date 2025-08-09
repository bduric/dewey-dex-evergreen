import { CatalogItem } from '../CatalogItem';
import { ItemAvailability } from '@shared/types/catalog';

describe('CatalogItem Model', () => {
  const validAvailability: ItemAvailability = {
    isAvailable: true,
    totalCopies: 3,
    availableCopies: 2,
    holdQueueLength: 0
  };

  const validCatalogItemData = {
    ilsId: 'ils_12345',
    title: 'Test Book',
    authors: ['Test Author'],
    isbn: '9781234567890',
    genres: ['Fiction', 'Test'],
    synopsis: 'This is a test book for unit testing.',
    publicationYear: 2023,
    itemType: 'PHYSICAL_BOOK' as const,
    coverImageUrl: 'https://example.com/cover.jpg',
    availability: validAvailability
  };

  describe('constructor', () => {
    it('should create a valid CatalogItem instance', () => {
      const catalogItem = new CatalogItem(validCatalogItemData);
      
      expect(catalogItem.ilsId).toBe(validCatalogItemData.ilsId);
      expect(catalogItem.title).toBe(validCatalogItemData.title);
      expect(catalogItem.authors).toEqual(validCatalogItemData.authors);
      expect(catalogItem.isbn).toBe(validCatalogItemData.isbn);
      expect(catalogItem.genres).toEqual(validCatalogItemData.genres);
      expect(catalogItem.synopsis).toBe(validCatalogItemData.synopsis);
      expect(catalogItem.publicationYear).toBe(validCatalogItemData.publicationYear);
      expect(catalogItem.itemType).toBe(validCatalogItemData.itemType);
      expect(catalogItem.coverImageUrl).toBe(validCatalogItemData.coverImageUrl);
      expect(catalogItem.availability).toEqual(validCatalogItemData.availability);
    });
  });

  describe('validate', () => {
    it('should return no errors for valid data', () => {
      const errors = CatalogItem.validate(validCatalogItemData);
      expect(errors).toHaveLength(0);
    });

    it('should validate required ilsId', () => {
      const invalidData = { ...validCatalogItemData, ilsId: undefined };
      const errors = CatalogItem.validate(invalidData);
      expect(errors).toContain('ILS ID is required');
    });

    it('should validate required title', () => {
      const invalidData = { ...validCatalogItemData, title: undefined };
      const errors = CatalogItem.validate(invalidData);
      expect(errors).toContain('Title is required');
    });

    it('should validate required authors', () => {
      const invalidData = { ...validCatalogItemData, authors: [] };
      const errors = CatalogItem.validate(invalidData);
      expect(errors).toContain('At least one author is required');
    });

    it('should validate required genres', () => {
      const invalidData = { ...validCatalogItemData, genres: [] };
      const errors = CatalogItem.validate(invalidData);
      expect(errors).toContain('At least one genre is required');
    });

    it('should validate required synopsis', () => {
      const invalidData = { ...validCatalogItemData, synopsis: undefined };
      const errors = CatalogItem.validate(invalidData);
      expect(errors).toContain('Synopsis is required');
    });

    it('should validate required publicationYear', () => {
      const invalidData = { ...validCatalogItemData, publicationYear: undefined };
      const errors = CatalogItem.validate(invalidData);
      expect(errors).toContain('Publication year is required');
    });

    it('should validate required itemType', () => {
      const invalidData = { ...validCatalogItemData, itemType: undefined };
      const errors = CatalogItem.validate(invalidData);
      expect(errors).toContain('Item type is required');
    });

    it('should validate required availability', () => {
      const invalidData = { ...validCatalogItemData, availability: undefined };
      const errors = CatalogItem.validate(invalidData);
      expect(errors).toContain('Availability information is required');
    });

    it('should return multiple errors for invalid data', () => {
      const invalidData = {
        ilsId: undefined,
        title: undefined,
        authors: [],
        genres: []
      };
      
      const errors = CatalogItem.validate(invalidData);
      expect(errors.length).toBeGreaterThan(1);
    });
  });
});