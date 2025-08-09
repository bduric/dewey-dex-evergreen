import { apiRequest } from './api';

// Extended API methods for ILS integration
export const ilsApiExtensions = {
  auth: {
    // Verify library card and PIN with ILS
    verifyLibraryCard: (libraryCardId: string, pin: string) =>
      apiRequest<any>('/auth/verify-library-card', {
        method: 'POST',
        data: { libraryCardId, pin },
      }),
    
    // Login with library card and PIN
    loginWithLibraryCard: (libraryCardId: string, pin: string) =>
      apiRequest<any>('/auth/login-library-card', {
        method: 'POST',
        data: { libraryCardId, pin },
      }),
    
    // Register an existing library patron
    registerExistingPatron: (data: { 
      libraryCardId: string; 
      pin: string; 
      email: string; 
      password: string;
    }) =>
      apiRequest<any>('/auth/register-existing-patron', {
        method: 'POST',
        data,
      }),
    
    // Apply for a new library card
    applyForLibraryCard: (data: {
      name: string;
      email: string;
      password: string;
      address: string;
      city: string;
      state: string;
      zipCode: string;
      phone: string;
      birthdate?: string;
    }) =>
      apiRequest<any>('/auth/apply-library-card', {
        method: 'POST',
        data,
      }),
    
    // Complete profile setup for first-time library card users
    completeProfile: (data: {
      libraryCardId: string;
      email: string;
      password: string;
    }) =>
      apiRequest<any>('/auth/complete-profile', {
        method: 'POST',
        data,
      }),
  },
  
  // ILS-specific patron services
  patron: {
    // Get patron account details
    getAccountDetails: () =>
      apiRequest<any>('/patron/account', {
        method: 'GET',
      }),
    
    // Get patron checkout history
    getCheckoutHistory: () =>
      apiRequest<any>('/patron/history', {
        method: 'GET',
      }),
    
    // Get patron current checkouts
    getCurrentCheckouts: () =>
      apiRequest<any>('/patron/checkouts', {
        method: 'GET',
      }),
    
    // Get patron holds
    getHolds: () =>
      apiRequest<any>('/patron/holds', {
        method: 'GET',
      }),
    
    // Get patron fines
    getFines: () =>
      apiRequest<any>('/patron/fines', {
        method: 'GET',
      }),
    
    // Update patron information
    updateInformation: (data: {
      email?: string;
      phone?: string;
      address?: string;
      city?: string;
      state?: string;
      zipCode?: string;
    }) =>
      apiRequest<any>('/patron/update', {
        method: 'PUT',
        data,
      }),
    
    // Change PIN/password in ILS
    changePin: (data: {
      currentPin: string;
      newPin: string;
    }) =>
      apiRequest<any>('/patron/change-pin', {
        method: 'PUT',
        data,
      }),
  }
};

// Export the extensions to be merged with the main API
export default ilsApiExtensions;