import { IlsService } from '../../services/IlsService';

describe('IlsService', () => {
  let ilsService: IlsService;
  
  beforeEach(() => {
    ilsService = new IlsService();
  });
  
  describe('validateLibraryCard', () => {
    it('should validate a pre-defined valid library card', async () => {
      const result = await ilsService.validateLibraryCard('ABC-123456');
      expect(result).toBe(true);
    });
    
    it('should validate a correctly formatted library card', async () => {
      const result = await ilsService.validateLibraryCard('XYZ-987654');
      expect(result).toBe(true);
    });
    
    it('should reject an invalid library card format', async () => {
      const result = await ilsService.validateLibraryCard('invalid-format');
      expect(result).toBe(false);
    });
    
    it('should accept a manually added library card', async () => {
      ilsService.addValidLibraryCard('TEST-123456');
      const result = await ilsService.validateLibraryCard('TEST-123456');
      expect(result).toBe(true);
    });
  });
  
  describe('getItemAvailability', () => {
    it('should return mock availability data', async () => {
      const result = await ilsService.getItemAvailability('any-id');
      
      expect(result).toHaveProperty('isAvailable');
      expect(result).toHaveProperty('totalCopies');
      expect(result).toHaveProperty('availableCopies');
      expect(result).toHaveProperty('dueDate');
      expect(result).toHaveProperty('holdQueueLength');
      
      expect(typeof result.isAvailable).toBe('boolean');
      expect(typeof result.totalCopies).toBe('number');
      expect(typeof result.availableCopies).toBe('number');
      expect(result.dueDate).toBeInstanceOf(Date);
      expect(typeof result.holdQueueLength).toBe('number');
    });
  });
  
  describe('searchCatalog', () => {
    it('should return mock catalog items', async () => {
      const results = await ilsService.searchCatalog('any query');
      
      expect(Array.isArray(results)).toBe(true);
      expect(results.length).toBeGreaterThan(0);
      
      const item = results[0];
      expect(item).toHaveProperty('id');
      expect(item).toHaveProperty('title');
      expect(item).toHaveProperty('authors');
      expect(item).toHaveProperty('availability');
    });
  });
  
  describe('checkout', () => {
    it('should process checkout with valid library card', async () => {
      const result = await ilsService.checkout('ABC-123456', 'item-123');
      
      expect(result).toHaveProperty('success', true);
      expect(result).toHaveProperty('checkoutId');
      expect(result).toHaveProperty('dueDate');
      expect(result).toHaveProperty('item');
      expect(result.item).toHaveProperty('id', 'item-123');
    });
    
    it('should reject checkout with invalid library card', async () => {
      await expect(ilsService.checkout('invalid-card', 'item-123')).rejects.toThrow('Invalid library card ID');
    });
  });
  
  describe('placeHold', () => {
    it('should place hold with valid library card', async () => {
      const result = await ilsService.placeHold('ABC-123456', 'item-123');
      
      expect(result).toHaveProperty('success', true);
      expect(result).toHaveProperty('holdId');
      expect(result).toHaveProperty('estimatedAvailability');
      expect(result).toHaveProperty('queuePosition');
      expect(result).toHaveProperty('item');
      expect(result.item).toHaveProperty('id', 'item-123');
    });
    
    it('should reject hold with invalid library card', async () => {
      await expect(ilsService.placeHold('invalid-card', 'item-123')).rejects.toThrow('Invalid library card ID');
    });
  });
  
  describe('getPatronInfo', () => {
    it('should return patron info with valid library card', async () => {
      const result = await ilsService.getPatronInfo('ABC-123456');
      
      expect(result).toHaveProperty('libraryCardId', 'ABC-123456');
      expect(result).toHaveProperty('name');
      expect(result).toHaveProperty('email');
      expect(result).toHaveProperty('accountStatus');
    });
    
    it('should reject with invalid library card', async () => {
      await expect(ilsService.getPatronInfo('invalid-card')).rejects.toThrow('Invalid library card ID');
    });
  });
  
  describe('getCheckoutHistory', () => {
    it('should return checkout history with valid library card', async () => {
      const results = await ilsService.getCheckoutHistory('ABC-123456');
      
      expect(Array.isArray(results)).toBe(true);
      expect(results.length).toBeGreaterThan(0);
      
      const item = results[0];
      expect(item).toHaveProperty('id');
      expect(item).toHaveProperty('itemId');
      expect(item).toHaveProperty('title');
      expect(item).toHaveProperty('checkoutDate');
      expect(item).toHaveProperty('status');
    });
    
    it('should reject with invalid library card', async () => {
      await expect(ilsService.getCheckoutHistory('invalid-card')).rejects.toThrow('Invalid library card ID');
    });
  });
});