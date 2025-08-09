import { api } from './api';
import { FamilyAccount, FamilyActivity } from '../types/shared';

/**
 * Family service for managing family accounts and activities
 */
export const FamilyService = {
  /**
   * Link a minor account to the current user's account
   * @param minorLibraryCardId The library card ID of the minor to link
   * @returns Promise with success status
   */
  linkMinorAccount: async (minorLibraryCardId: string): Promise<boolean> => {
    try {
      const response = await api.family.linkMinor(minorLibraryCardId);
      return response.data.success;
    } catch (error) {
      console.error('Error linking minor account:', error);
      throw error;
    }
  },

  /**
   * Get linked family accounts for the current user
   * @returns Promise with linked accounts
   */
  getLinkedAccounts: async (): Promise<FamilyAccount[]> => {
    try {
      const response = await api.family.getAccounts();
      // Handle different response formats
      return response.accounts || response.data?.accounts || [];
    } catch (error) {
      console.error('Error getting linked accounts:', error);
      // Return empty array instead of throwing to prevent undefined
      return [];
    }
  },

  /**
   * Get family activity for the current user and linked accounts
   * @returns Promise with family activity
   */
  getFamilyActivity: async (): Promise<FamilyActivity[]> => {
    try {
      const response = await api.family.getActivity();
      // Handle different response formats
      return response.activity || response.data?.activity || [];
    } catch (error) {
      console.error('Error getting family activity:', error);
      // Return empty array instead of throwing to prevent undefined
      return [];
    }
  },

  /**
   * Unlink a minor account from the current user's account
   * @param minorId The ID of the minor to unlink
   * @returns Promise with void
   */
  unlinkMinorAccount: async (minorId: string): Promise<void> => {
    try {
      await api.family.unlinkMinor(minorId);
    } catch (error) {
      console.error('Error unlinking minor account:', error);
      throw error;
    }
  }
};