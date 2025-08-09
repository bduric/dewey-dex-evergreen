/**
 * Validation utilities for forms
 */

export interface ValidationErrors {
  [key: string]: string;
}

/**
 * Validates login form data
 * @param data Login form data
 * @returns Validation errors or null if valid
 */
export const validateLogin = (data: { email: string; password: string }): ValidationErrors | null => {
  const errors: ValidationErrors = {};

  // Email validation
  if (!data.email) {
    errors.email = 'Please enter your email address';
  } else if (!/\S+@\S+\.\S+/.test(data.email)) {
    errors.email = 'Please enter a valid email address (e.g., user@example.com)';
  }

  // Password validation
  if (!data.password) {
    errors.password = 'Please enter your password';
  } else if (data.password.length < 1) {
    errors.password = 'Password cannot be empty';
  }

  return Object.keys(errors).length > 0 ? errors : null;
};

/**
 * Validates registration form data
 * @param data Registration form data
 * @returns Validation errors or null if valid
 */
export const validateRegistration = (data: { 
  name: string; 
  email: string; 
  password: string; 
  confirmPassword: string;
  address: string;
  city: string;
  state: string;
  zipCode: string;
  dateOfBirth: string;
  libraryCardId?: string; // Make optional for development
}): ValidationErrors | null => {
  const errors: ValidationErrors = {};

  // Name validation
  if (!data.name) {
    errors.name = 'Name is required';
  } else if (data.name.length < 2) {
    errors.name = 'Name must be at least 2 characters';
  }

  // Email validation
  if (!data.email) {
    errors.email = 'Email is required';
  } else if (!/\S+@\S+\.\S+/.test(data.email)) {
    errors.email = 'Email is invalid';
  }

  // Address validation
  if (!data.address) {
    errors.address = 'Address is required';
  } else if (data.address.length < 5) {
    errors.address = 'Address must be at least 5 characters';
  }

  // City validation
  if (!data.city) {
    errors.city = 'City is required';
  } else if (data.city.length < 2) {
    errors.city = 'City must be at least 2 characters';
  }

  // State validation
  if (!data.state) {
    errors.state = 'State is required';
  } else if (data.state.length < 2) {
    errors.state = 'State must be at least 2 characters';
  }

  // ZIP code validation
  if (!data.zipCode) {
    errors.zipCode = 'ZIP code is required';
  } else if (!/^\d{5}(-\d{4})?$/.test(data.zipCode)) {
    errors.zipCode = 'ZIP code must be in format 12345 or 12345-6789';
  }

  // Date of birth validation
  if (!data.dateOfBirth) {
    errors.dateOfBirth = 'Date of birth is required';
  } else {
    const birthDate = new Date(data.dateOfBirth);
    const today = new Date();
    const age = today.getFullYear() - birthDate.getFullYear();
    const monthDiff = today.getMonth() - birthDate.getMonth();
    
    if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getDate())) {
      // Adjust age if birthday hasn't occurred this year
    }
    
    if (birthDate > today) {
      errors.dateOfBirth = 'Date of birth cannot be in the future';
    } else if (age < 13) {
      errors.dateOfBirth = 'You must be at least 13 years old to register';
    } else if (age > 120) {
      errors.dateOfBirth = 'Please enter a valid date of birth';
    }
  }

  // Password validation
  if (!data.password) {
    errors.password = 'Password is required';
  } else if (data.password.length < 8) {
    errors.password = 'Password must be at least 8 characters';
  } else if (!/[A-Z]/.test(data.password)) {
    errors.password = 'Password must contain at least one uppercase letter';
  } else if (!/[0-9]/.test(data.password)) {
    errors.password = 'Password must contain at least one number';
  }

  // Confirm password validation
  if (!data.confirmPassword) {
    errors.confirmPassword = 'Please confirm your password';
  } else if (data.password !== data.confirmPassword) {
    errors.confirmPassword = 'Passwords do not match';
  }

  // Library card ID validation (optional for development)
  if (data.libraryCardId && !/^[A-Z0-9-]{5,15}$/.test(data.libraryCardId)) {
    errors.libraryCardId = 'Library Card ID format is invalid';
  }

  return Object.keys(errors).length > 0 ? errors : null;
};

/**
 * Validates if a password meets the requirements
 * @param password Password to validate
 * @returns True if password is valid
 */
export const isValidPassword = (password: string): boolean => {
  return (
    password.length >= 8 &&
    /[A-Z]/.test(password) &&
    /[0-9]/.test(password)
  );
};