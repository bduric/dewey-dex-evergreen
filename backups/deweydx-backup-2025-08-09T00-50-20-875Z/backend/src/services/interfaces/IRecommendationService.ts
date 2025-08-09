import { BaseService } from './BaseService';
import { CatalogItem } from '@shared/types/catalog';

/**
 * Interface for Recommendation Service
 * Provides personalized content recommendations
 */
export interface IRecommendationService extends BaseService {
  /**
   * Get personalized recommendations for user
   * @param userId User ID
   * @param limit Number of recommendations to return
   */
  getPersonalizedRecommendations(userId: string, limit?: number): Promise<CatalogItem[]>;
  
  /**
   * Get similar items to a specific item
   * @param itemId Item ID
   * @param limit Number of similar items to return
   */
  getSimilarItems(itemId: string, limit?: number): Promise<CatalogItem[]>;
  
  /**
   * Get popular items with ratings
   * @param limit Number of items to return
   */
  getTopTitles(limit?: number): Promise<CatalogItem[]>;
  
  /**
   * Get recommendations by category
   * @param category Category name
   * @param limit Number of recommendations to return
   */
  getRecommendationsByCategory(category: string, limit?: number): Promise<CatalogItem[]>;
  
  /**
   * Train or update recommendation models
   * This method should be called periodically to update recommendation models
   */
  updateRecommendationModels(): Promise<void>;
}