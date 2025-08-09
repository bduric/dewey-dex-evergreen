import { User as UserType } from '../../../shared/src/types/user';

/**
 * User model class
 */
export class User {
  libraryCardId: string;
  email: string;
  name: string;
  hashedPassword: string;
  interests: string[];
  isMinor: boolean;
  parentUserId?: string;
  createdAt?: Date;
  updatedAt?: Date;
  
  // ID verification fields
  idDocumentType?: 'DRIVERS_LICENSE' | 'STATE_ID';
  idImageUrl?: string;
  idFirstName?: string;
  idLastName?: string;
  idFullName?: string;
  idAddress?: string;
  idCity?: string;
  idState?: string;
  idZipCode?: string;
  idDateOfBirth?: Date;
  idProcessedAt?: Date;
  ocrConfidence?: number;
  
  /**
   * Create a new User instance
   * @param userData User data
   */
  constructor(userData: Partial<UserType>) {
    this.libraryCardId = userData.libraryCardId || '';
    this.email = userData.email || '';
    this.name = userData.name || '';
    this.hashedPassword = userData.hashedPassword || '';
    this.interests = userData.interests || [];
    this.isMinor = userData.isMinor || false;
    this.parentUserId = userData.parentUserId;
    this.createdAt = userData.createdAt;
    this.updatedAt = userData.updatedAt;
    
    // ID verification fields
    this.idDocumentType = userData.idDocumentType;
    this.idImageUrl = userData.idImageUrl;
    this.idFirstName = userData.idFirstName;
    this.idLastName = userData.idLastName;
    this.idFullName = userData.idFullName;
    this.idAddress = userData.idAddress;
    this.idCity = userData.idCity;
    this.idState = userData.idState;
    this.idZipCode = userData.idZipCode;
    this.idDateOfBirth = userData.idDateOfBirth;
    this.idProcessedAt = userData.idProcessedAt;
    this.ocrConfidence = userData.ocrConfidence;
  }
  
  /**
   * Validate user data
   * @param userData User data to validate
   * @returns Array of error messages, empty if valid
   */
  static validate(userData: Partial<UserType>): string[] {
    const errors: string[] = [];
    
    // Check required fields
    if (!userData.libraryCardId) {
      errors.push('Library Card ID is required');
    } else if (!User.isValidLibraryCardId(userData.libraryCardId)) {
      errors.push('Library Card ID format is invalid');
    }
    
    if (!userData.email) {
      errors.push('Email is required');
    } else if (!User.isValidEmail(userData.email)) {
      errors.push('Email format is invalid');
    }
    
    if (!userData.name) {
      errors.push('Name is required');
    } else if (!User.isValidName(userData.name)) {
      errors.push('Name must be at least 2 characters and contain only letters, spaces, hyphens, and apostrophes');
    }
    
    if (!userData.hashedPassword) {
      errors.push('Password is required');
    }
    
    return errors;
  }
  
  /**
   * Validate library card ID format
   * @param libraryCardId Library card ID to validate
   * @returns True if valid, false otherwise
   */
  static isValidLibraryCardId(libraryCardId: string): boolean {
    // Format: XXX-123456 (3 uppercase letters, hyphen, 6 digits)
    const regex = /^[A-Z]{3}-\d{6}$/;
    return regex.test(libraryCardId);
  }
  
  /**
   * Validate email format
   * @param email Email to validate
   * @returns True if valid, false otherwise
   */
  static isValidEmail(email: string): boolean {
    // Basic email validation
    const regex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return regex.test(email);
  }
  
  /**
   * Validate name format
   * @param name Name to validate
   * @returns True if valid, false otherwise
   */
  static isValidName(name: string): boolean {
    // At least 2 characters, only letters, spaces, hyphens, and apostrophes
    if (name.length < 2) return false;
    const regex = /^[A-Za-z\s\-']+$/;
    return regex.test(name);
  }
}