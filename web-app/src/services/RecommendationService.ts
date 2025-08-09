import axios from 'axios';
import { CatalogItem } from '@shared/types/catalog';

const API_BASE_URL = '/api/recommendations';

/**
 * Service for interacting with the recommendation API
 */
export class RecommendationService {
  /**
   * Get similar items based on content similarity
   * @param itemId ID of the item to find similar items for
   * @param limit Maximum number of recommendations to return
   * @returns Promise resolving to an array of similar items
   */
  async getSimilarItems(itemId: string, limit: number = 5): Promise<CatalogItem[]> {
    const response = await axios.get<CatalogItem[]>(`${API_BASE_URL}/similar/${itemId}`, {
      params: { limit }
    });
    return response.data;
  }
  
  /**
   * Get personalized recommendations for the authenticated user
   * @param limit Maximum number of recommendations to return
   * @returns Promise resolving to an array of recommended items
   */
  async getPersonalizedRecommendations(limit: number = 10): Promise<CatalogItem[]> {
    const token = localStorage.getItem('token');
    
    if (!token) {
      throw new Error('Authentication required for personalized recommendations');
    }
    
    const response = await axios.get<CatalogItem[]>(`${API_BASE_URL}/for-you`, {
      params: { limit },
      headers: { Authorization: `Bearer ${token}` }
    });
    return response.data;
  }
  
  /**
   * Get popular items based on ratings and popularity
   * @param limit Maximum number of items to return
   * @param useExternalRatings Whether to enhance results with external ratings
   * @returns Promise resolving to an array of popular items
   */
  async getPopularItems(limit: number = 10, useExternalRatings: boolean = false): Promise<CatalogItem[]> {
    const response = await axios.get<CatalogItem[]>(`${API_BASE_URL}/top-titles`, {
      params: { limit, externalRatings: useExternalRatings }
    });
    return response.data;
  }
  
  /**
   * Get recommendations by category
   * @param category Category to get recommendations for
   * @param limit Maximum number of recommendations to return
   * @returns Promise resolving to an array of recommended items in the category
   */
  async getRecommendationsByCategory(category: string, limit: number = 10): Promise<CatalogItem[]> {
    const response = await axios.get<CatalogItem[]>(`${API_BASE_URL}/by-category/${category}`, {
      params: { limit }
    });
    return response.data;
  }
  
  /**
   * Get trending items (recently added with high popularity)
   * @param limit Maximum number of items to return
   * @param days Number of days to consider for "recent" items
   * @returns Promise resolving to an array of trending items
   */
  async getTrendingItems(limit: number = 10, days: number = 30): Promise<CatalogItem[]> {
    const response = await axios.get<CatalogItem[]>(`${API_BASE_URL}/trending`, {
      params: { limit, days }
    });
    return response.data;
  }
  
  /**
   * Enhance a catalog item with external ratings
   * @param itemId ID of the catalog item to enhance
   * @returns Promise resolving to the enhanced catalog item
   */
  async enhanceItemWithExternalRatings(itemId: string): Promise<CatalogItem> {
    const response = await axios.get<CatalogItem>(`${API_BASE_URL}/enhance/${itemId}`);
    return response.data;
  }
}

// Export a singleton instance
export const recommendationService = new RecommendationService();