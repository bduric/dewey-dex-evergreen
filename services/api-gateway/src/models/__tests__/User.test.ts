import { User } from '../User';
import { User as UserType } from '@shared/types/user';

describe('User Model', () => {
  describe('constructor', () => {
    it('should create a valid User instance', () => {
      const userData: Omit<UserType, 'id' | 'createdAt' | 'updatedAt'> = {
        libraryCardId: 'ABC-123456',
        email: 'user@example.com',
        name: 'John Doe',
        hashedPassword: 'hashedPassword123',
        interests: ['fiction', 'history'],
        isMinor: false
      };

      const user = new User(userData);

      expect(user.libraryCardId).toBe('ABC-123456');
      expect(user.email).toBe('user@example.com');
      expect(user.name).toBe('John Doe');
      expect(user.hashedPassword).toBe('hashedPassword123');
      expect(user.interests).toEqual(['fiction', 'history']);
      expect(user.isMinor).toBe(false);
      expect(user.parentUserId).toBeUndefined();
    });

    it('should initialize interests as empty array if not provided', () => {
      const userData: Omit<UserType, 'id' | 'createdAt' | 'updatedAt' | 'interests'> = {
        libraryCardId: 'ABC-123456',
        email: 'user@example.com',
        name: 'John Doe',
        hashedPassword: 'hashedPassword123',
        isMinor: false
      } as any;

      const user = new User(userData);

      expect(user.interests).toEqual([]);
    });
  });

  describe('validate', () => {
    it('should return empty array for valid user data', () => {
      const userData: Partial<UserType> = {
        libraryCardId: 'ABC-123456',
        email: 'user@example.com',
        name: 'John Doe',
        hashedPassword: 'hashedPassword123'
      };

      const errors = User.validate(userData);

      expect(errors).toEqual([]);
    });

    it('should return errors for missing required fields', () => {
      const userData: Partial<UserType> = {};

      const errors = User.validate(userData);

      expect(errors.length).toBeGreaterThan(0);
      expect(errors.some(error => error.includes('Library Card ID'))).toBe(true);
    });

    it('should return errors for invalid email format', () => {
      const userData: Partial<UserType> = {
        libraryCardId: 'ABC-123456',
        email: 'invalid-email',
        name: 'John Doe',
        hashedPassword: 'hashedPassword123'
      };

      const errors = User.validate(userData);

      expect(errors.length).toBeGreaterThan(0);
      expect(errors.some(error => error.includes('email'))).toBe(true);
    });

    it('should return errors for invalid library card ID format', () => {
      const userData: Partial<UserType> = {
        libraryCardId: 'invalid',
        email: 'user@example.com',
        name: 'John Doe',
        hashedPassword: 'hashedPassword123'
      };

      const errors = User.validate(userData);

      expect(errors.length).toBeGreaterThan(0);
      expect(errors.some(error => error.includes('Library Card ID'))).toBe(true);
    });

    it('should return errors for missing password', () => {
      const userData: Partial<UserType> = {
        libraryCardId: 'ABC-123456',
        email: 'user@example.com',
        name: 'John Doe'
      };

      const errors = User.validate(userData);

      expect(errors.length).toBeGreaterThan(0);
      expect(errors.some(error => error.includes('Password'))).toBe(true);
    });
  });

  describe('isValidLibraryCardId', () => {
    it('should return true for valid library card IDs', () => {
      expect(User.isValidLibraryCardId('ABC-123456')).toBe(true);
      expect(User.isValidLibraryCardId('XYZ-987654')).toBe(true);
    });

    it('should return false for invalid library card IDs', () => {
      expect(User.isValidLibraryCardId('ABC-12345')).toBe(false); // Too few digits
      expect(User.isValidLibraryCardId('AB-123456')).toBe(false); // Too few letters
      expect(User.isValidLibraryCardId('123-123456')).toBe(false); // Numbers instead of letters
      expect(User.isValidLibraryCardId('abc-123456')).toBe(false); // Lowercase letters
    });
  });

  describe('isValidEmail', () => {
    it('should return true for valid emails', () => {
      expect(User.isValidEmail('user@example.com')).toBe(true);
      expect(User.isValidEmail('user.name@example.co.uk')).toBe(true);
    });

    it('should return false for invalid emails', () => {
      expect(User.isValidEmail('user@')).toBe(false);
      expect(User.isValidEmail('user@example')).toBe(false);
      expect(User.isValidEmail('@example.com')).toBe(false);
    });
  });

  describe('isValidName', () => {
    it('should return true for valid names', () => {
      expect(User.isValidName('John')).toBe(true);
      expect(User.isValidName('John Doe')).toBe(true);
      expect(User.isValidName('Mary-Jane')).toBe(true);
    });

    it('should return false for invalid names', () => {
      expect(User.isValidName('J')).toBe(false); // Too short
      expect(User.isValidName('John123')).toBe(false); // Contains numbers
    });
  });
});