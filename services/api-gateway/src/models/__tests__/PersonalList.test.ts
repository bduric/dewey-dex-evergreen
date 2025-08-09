import { PersonalList, PersonalListItem } from '../PersonalList';

describe('PersonalList', () => {
  describe('validate', () => {
    it('should return errors for missing required fields', () => {
      const item: Partial<PersonalListItem> = {};
      const errors = PersonalList.validate(item);
      
      expect(errors).toContain('User ID is required');
      expect(errors).toContain('Catalog Item ID is required');
    });
    
    it('should return empty array for valid item', () => {
      const item: PersonalListItem = {
        id: 'test-id',
        userId: 'user-123',
        catalogItemId: 'item-456',
        addedAt: new Date()
      };
      
      const errors = PersonalList.validate(item);
      expect(errors).toHaveLength(0);
    });
  });
  
  describe('generateId', () => {
    it('should generate a unique ID', () => {
      const id1 = PersonalList.generateId();
      const id2 = PersonalList.generateId();
      
      expect(id1).toMatch(/^pl_\d+_[a-z0-9]+$/);
      expect(id2).toMatch(/^pl_\d+_[a-z0-9]+$/);
      expect(id1).not.toEqual(id2);
    });
  });
});