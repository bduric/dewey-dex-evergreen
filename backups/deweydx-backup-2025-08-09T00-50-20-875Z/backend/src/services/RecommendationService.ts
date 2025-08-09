import { CatalogItem } from "@shared/types/catalog";
import { User } from "@shared/types/user";
import { ServiceContainer } from "./ServiceContainer";
import { dbPool } from "../utils/dbPool";
import {
  calculateTextSimilarity,
  calculateJaccardSimilarity,
  filterOutUserInteractions,
  diversifyRecommendations,
} from "../utils/recommendationUtils";

/**
 * User interaction for collaborative filtering
 */
interface UserInteraction {
  userId: string;
  catalogItemId: string;
  interactionType: string;
  interactionValue: number;
  createdAt: Date;
}

/**
 * User similarity score
 */
interface UserSimilarity {
  userId: string;
  similarityScore: number;
}

/**
 * Service for generating recommendations
 */
export class RecommendationService {
  /**
   * Get similar items based on content similarity (More Like This)
   * @param itemId ID of the item to find similar items for
   * @param limit Maximum number of recommendations to return
   * @returns Array of similar items
   */
  async getSimilarItems(
    itemId: string,
    limit: number = 5
  ): Promise<CatalogItem[]> {
    // Get the source item
    const catalogService = ServiceContainer.getInstance().getCatalogService();
    const sourceItem = await catalogService.getItemById(itemId);
    if (!sourceItem) {
      throw new Error("Item not found");
    }

    // Get all items for comparison
    const searchResult = await catalogService.searchItems({ limit: 100 });
    const allItems = searchResult.items.filter(
      (item: CatalogItem) => item.id !== itemId
    ); // Exclude the source item

    // Calculate similarity scores
    const scoredItems = allItems.map((item: CatalogItem) => ({
      item,
      score: this.calculateContentSimilarity(sourceItem, item),
    }));

    // Sort by similarity score (descending) and take the top 'limit' items
    const sortedItems = scoredItems
      .sort((a: any, b: any) => b.score - a.score)
      .slice(0, limit * 2) // Get more items than needed for diversification
      .map((scoredItem: any) => scoredItem.item);

    // Diversify recommendations to avoid too many similar items
    return diversifyRecommendations(sortedItems).slice(0, limit);
  }

  /**
   * Get personalized recommendations based on user interests
   * Enhanced with collaborative filtering for better recommendations
   * @param user User object
   * @param limit Maximum number of recommendations to return
   * @returns Array of recommended items
   */
  async getPersonalizedRecommendations(
    user: User,
    limit: number = 10
  ): Promise<CatalogItem[]> {
    if (!user || !user.id) {
      // Fall back to popularity-based recommendations if no user
      return this.getPopularItems(limit);
    }

    // Check if user has enough interaction history for collaborative filtering
    const userInteractionCount = await this.getUserInteractionCount(user.id);

    if (userInteractionCount >= 3) {
      // Use hybrid approach: 60% collaborative + 40% content-based
      const collaborativeRecs = await this.getCollaborativeRecommendations(
        user.id,
        Math.ceil(limit * 0.6)
      );
      const contentRecs = await this.getContentBasedRecommendations(
        user,
        Math.ceil(limit * 0.4)
      );

      // Combine and deduplicate
      const combinedRecs = this.combineAndDeduplicateRecommendations(
        collaborativeRecs,
        contentRecs,
        limit
      );

      return combinedRecs.length > 0
        ? combinedRecs
        : this.getPopularItems(limit);
    } else {
      // Fall back to content-based for new users (cold start problem)
      return this.getContentBasedRecommendations(user, limit);
    }
  }

  /**
   * Get content-based recommendations (original logic)
   * @param user User object
   * @param limit Maximum number of recommendations to return
   * @returns Array of recommended items
   */
  private async getContentBasedRecommendations(
    user: User,
    limit: number = 10
  ): Promise<CatalogItem[]> {
    if (!user || !user.interests || user.interests.length === 0) {
      // Fall back to popularity-based recommendations if no interests
      return this.getPopularItems(limit);
    }

    // Get all items for filtering
    const catalogService = ServiceContainer.getInstance().getCatalogService();
    const searchResult = await catalogService.searchItems({ limit: 100 });
    const allItems = searchResult.items;

    // Filter out items the user has already interacted with
    const userInteractionIds = user.id
      ? await this.getUserInteractionItemIds(user.id)
      : [];
    const filteredItems = filterOutUserInteractions(
      allItems,
      userInteractionIds
    );

    // Calculate interest match scores
    const scoredItems = filteredItems.map((item: CatalogItem) => ({
      item,
      score: this.calculateInterestMatchScore(item, user.interests),
    }));

    // Sort by interest match score (descending) and take more items than needed for diversification
    const sortedItems = scoredItems
      .sort((a: any, b: any) => b.score - a.score)
      .slice(0, limit * 2)
      .map((scoredItem: any) => scoredItem.item);

    // Diversify recommendations
    return diversifyRecommendations(sortedItems).slice(0, limit);
  }

  /**
   * Get collaborative filtering recommendations
   * @param userId User ID
   * @param limit Maximum number of recommendations to return
   * @returns Array of recommended items
   */
  async getCollaborativeRecommendations(
    userId: string,
    limit: number = 10
  ): Promise<CatalogItem[]> {
    try {
      // Try user-based collaborative filtering first
      const userBasedRecs = await this.getUserBasedRecommendations(
        userId,
        Math.ceil(limit * 0.7)
      );

      // Fill remaining with item-based collaborative filtering
      const itemBasedRecs = await this.getItemBasedRecommendations(
        userId,
        limit - userBasedRecs.length
      );

      // Combine and deduplicate
      const combined = this.combineAndDeduplicateRecommendations(
        userBasedRecs,
        itemBasedRecs,
        limit
      );

      return combined;
    } catch (error) {
      console.error("Error in collaborative filtering:", error);
      // Fall back to popular items if collaborative filtering fails
      return this.getPopularItems(limit);
    }
  }

  /**
   * Get user-based collaborative filtering recommendations
   * @param userId User ID
   * @param limit Maximum number of recommendations to return
   * @returns Array of recommended items
   */
  private async getUserBasedRecommendations(
    userId: string,
    limit: number = 10
  ): Promise<CatalogItem[]> {
    // Find similar users
    const similarUsers = await this.findSimilarUsers(userId, 10);

    if (similarUsers.length === 0) {
      return [];
    }

    // Get items that similar users liked but current user hasn't interacted with
    const userInteractionIds = await this.getUserInteractionItemIds(userId);

    const query = `
      SELECT 
        ui.catalog_item_id,
        AVG(ui.interaction_value * us.similarity_score) as weighted_score,
        COUNT(*) as interaction_count
      FROM user_interactions ui
      JOIN (
        SELECT unnest($1::text[]) as user_id, unnest($2::decimal[]) as similarity_score
      ) us ON ui.user_id = us.user_id
      WHERE ui.catalog_item_id NOT IN (
        SELECT DISTINCT catalog_item_id FROM user_interactions WHERE user_id = $3
      )
      AND ui.interaction_value >= 0.5
      GROUP BY ui.catalog_item_id
      HAVING COUNT(*) >= 2
      ORDER BY weighted_score DESC, interaction_count DESC
      LIMIT $4
    `;

    const similarUserIds = similarUsers.map((u) => u.userId);
    const similarityScores = similarUsers.map((u) => u.similarityScore);

    const result = await dbPool.query(query, [
      similarUserIds,
      similarityScores,
      userId,
      limit,
    ]);

    // Get catalog items for the recommended item IDs
    return this.getCatalogItemsByIds(
      (result as any).rows.map((row: any) => row.catalog_item_id)
    );
  }

  /**
   * Get item-based collaborative filtering recommendations
   * @param userId User ID
   * @param limit Maximum number of recommendations to return
   * @returns Array of recommended items
   */
  private async getItemBasedRecommendations(
    userId: string,
    limit: number = 10
  ): Promise<CatalogItem[]> {
    // Get user's high-value interactions (borrows and wishlists)
    const query = `
      SELECT catalog_item_id, interaction_value
      FROM user_interactions
      WHERE user_id = $1 AND interaction_value >= 0.7
      ORDER BY interaction_value DESC, created_at DESC
      LIMIT 5
    `;

    const userItems = await dbPool.query(query, [userId]);

    if ((userItems as any).rows.length === 0) {
      return [];
    }

    // Find items that users who liked these items also liked
    const itemBasedQuery = `
      SELECT 
        ui2.catalog_item_id,
        AVG(ui2.interaction_value) as avg_score,
        COUNT(*) as co_occurrence_count
      FROM user_interactions ui1
      JOIN user_interactions ui2 ON ui1.user_id = ui2.user_id
      WHERE ui1.catalog_item_id = ANY($1::text[])
      AND ui2.catalog_item_id NOT IN (
        SELECT DISTINCT catalog_item_id FROM user_interactions WHERE user_id = $2
      )
      AND ui1.catalog_item_id != ui2.catalog_item_id
      AND ui2.interaction_value >= 0.5
      GROUP BY ui2.catalog_item_id
      HAVING COUNT(*) >= 2
      ORDER BY avg_score DESC, co_occurrence_count DESC
      LIMIT $3
    `;

    const userItemIds = (userItems as any).rows.map(
      (row: any) => row.catalog_item_id
    );
    const result = await dbPool.query(itemBasedQuery, [
      userItemIds,
      userId,
      limit,
    ]);

    // Get catalog items for the recommended item IDs
    return this.getCatalogItemsByIds(
      (result as any).rows.map((row: any) => row.catalog_item_id)
    );
  }

  /**
   * Get popular items based on ratings and popularity
   * @param limit Maximum number of items to return
   * @returns Array of popular items
   */
  async getPopularItems(limit: number = 20): Promise<CatalogItem[]> {
    // Search for items sorted by popularity
    const catalogService = ServiceContainer.getInstance().getCatalogService();
    const searchResult = await catalogService.searchItems({
      limit: limit * 2, // Get more items than needed for diversification
      sort: "popularity",
      order: "desc",
    });

    const items = searchResult.items;

    // Diversify recommendations
    return diversifyRecommendations(items).slice(0, limit);
  }

  /**
   * Get recommendations by category
   * @param category Category to get recommendations for
   * @param limit Maximum number of recommendations to return
   * @returns Array of recommended items in the category
   */
  async getRecommendationsByCategory(
    category: string,
    limit: number = 20
  ): Promise<CatalogItem[]> {
    // Get items directly by category for better performance and accuracy
    const catalogService = ServiceContainer.getInstance().getCatalogService();
    const items = await catalogService.getItemsByCategory(category, limit);

    // Return items directly since they're already sorted by rating and creation date
    return items;
  }

  /**
   * Get trending items (recently added with high popularity)
   * @param limit Maximum number of items to return
   * @param daysThreshold Number of days to consider for "recent" items
   * @returns Array of trending items
   */
  async getTrendingItems(
    limit: number = 10,
    daysThreshold: number = 30
  ): Promise<CatalogItem[]> {
    // Get recent items
    const catalogService = ServiceContainer.getInstance().getCatalogService();
    const searchResult = await catalogService.searchItems({
      limit: 100,
      sort: "added_date",
      order: "desc",
    });

    // Filter items added within the threshold
    const thresholdDate = new Date();
    thresholdDate.setDate(thresholdDate.getDate() - daysThreshold);

    const recentItems = searchResult.items.filter(
      (item: CatalogItem) => item.createdAt >= thresholdDate
    );

    // Score items based on popularity and recency
    const scoredItems = recentItems.map((item: CatalogItem) => {
      // Calculate days since added (0 = today, higher = older)
      const daysSinceAdded = Math.floor(
        (new Date().getTime() - item.createdAt.getTime()) /
          (1000 * 60 * 60 * 24)
      );

      // Normalize days (0 = oldest within threshold, 1 = newest)
      const recencyScore = 1 - daysSinceAdded / daysThreshold;

      // Popularity score (0-1)
      const popularityScore = item.rating ? item.rating / 5 : 0;

      // Combined score with higher weight on popularity
      const score = popularityScore * 0.7 + recencyScore * 0.3;

      return { item, score };
    });

    // Sort by score and take top items
    const sortedItems = scoredItems
      .sort((a: any, b: any) => b.score - a.score)
      .slice(0, limit * 2)
      .map((scoredItem: any) => scoredItem.item);

    // Diversify recommendations
    return diversifyRecommendations(sortedItems).slice(0, limit);
  }

  /**
   * Calculate content similarity between two items
   * @param item1 First item
   * @param item2 Second item
   * @returns Similarity score (0-1)
   */
  private calculateContentSimilarity(
    item1: CatalogItem,
    item2: CatalogItem
  ): number {
    let score = 0;
    const weights = {
      genre: 0.4,
      author: 0.25,
      synopsis: 0.2,
      year: 0.1,
      itemType: 0.05,
    };

    // Genre similarity (Jaccard similarity)
    const genreSimilarity = calculateJaccardSimilarity(
      item1.genres,
      item2.genres
    );
    score += genreSimilarity * weights.genre;

    // Author similarity
    const authorSimilarity = calculateJaccardSimilarity(
      item1.authors,
      item2.authors
    );
    score += authorSimilarity * weights.author;

    // Synopsis similarity (text similarity)
    const synopsisSimilarity = calculateTextSimilarity(
      item1.synopsis,
      item2.synopsis
    );
    score += synopsisSimilarity * weights.synopsis;

    // Publication year similarity (normalized)
    const yearDifference = Math.abs(
      item1.publicationYear - item2.publicationYear
    );
    const yearSimilarity = Math.max(0, 1 - yearDifference / 50); // Normalize by 50 years
    score += yearSimilarity * weights.year;

    // Item type similarity (binary)
    const itemTypeSimilarity = item1.itemType === item2.itemType ? 1 : 0;
    score += itemTypeSimilarity * weights.itemType;

    return score;
  }

  /**
   * Calculate interest match score between an item and user interests
   * @param item Catalog item
   * @param interests User interests (array of genres/categories)
   * @returns Interest match score (0-1)
   */
  private calculateInterestMatchScore(
    item: CatalogItem,
    interests: string[]
  ): number {
    // Count how many of the item's genres match the user's interests
    const matchingInterests = item.genres.filter((genre) =>
      interests.some(
        (interest) => interest.toLowerCase() === genre.toLowerCase()
      )
    );

    // Calculate match score based on proportion of matching genres
    const matchScore =
      matchingInterests.length / Math.max(1, item.genres.length);

    // Boost score for highly rated items
    const ratingBoost = item.rating ? (item.rating / 5) * 0.2 : 0;

    // Boost score for newer items
    const currentYear = new Date().getFullYear();
    const yearDifference = Math.max(0, currentYear - item.publicationYear);
    const recencyBoost = Math.max(0, 0.1 - (yearDifference / 100) * 0.1);

    return matchScore + ratingBoost + recencyBoost;
  }

  /**
   * Find users similar to the given user based on interaction patterns
   * @param userId User ID
   * @param limit Maximum number of similar users to return
   * @returns Array of similar users with similarity scores
   */
  private async findSimilarUsers(
    userId: string,
    limit: number = 10
  ): Promise<UserSimilarity[]> {
    // Check cache first
    const cachedSimilarities = await this.getCachedUserSimilarities(
      userId,
      limit
    );
    if (cachedSimilarities.length > 0) {
      return cachedSimilarities;
    }

    // Calculate similarities on-demand using cosine similarity
    const query = `
      WITH user_vectors AS (
        SELECT 
          user_id,
          catalog_item_id,
          interaction_value
        FROM user_interactions
        WHERE user_id = $1 OR user_id IN (
          SELECT DISTINCT user_id 
          FROM user_interactions 
          WHERE catalog_item_id IN (
            SELECT catalog_item_id FROM user_interactions WHERE user_id = $1
          )
          AND user_id != $1
        )
      ),
      user_pairs AS (
        SELECT 
          u1.user_id as user1,
          u2.user_id as user2,
          u1.catalog_item_id,
          u1.interaction_value as value1,
          u2.interaction_value as value2
        FROM user_vectors u1
        JOIN user_vectors u2 ON u1.catalog_item_id = u2.catalog_item_id
        WHERE u1.user_id = $1 AND u2.user_id != $1
      ),
      similarity_calc AS (
        SELECT 
          user2,
          SUM(value1 * value2) as dot_product,
          SQRT(SUM(value1 * value1)) as magnitude1,
          SQRT(SUM(value2 * value2)) as magnitude2,
          COUNT(*) as common_items
        FROM user_pairs
        GROUP BY user2
        HAVING COUNT(*) >= 2
      )
      SELECT 
        user2 as user_id,
        CASE 
          WHEN magnitude1 > 0 AND magnitude2 > 0 
          THEN dot_product / (magnitude1 * magnitude2)
          ELSE 0 
        END as similarity_score
      FROM similarity_calc
      WHERE magnitude1 > 0 AND magnitude2 > 0
      ORDER BY similarity_score DESC
      LIMIT $2
    `;

    const result = await dbPool.query(query, [userId, limit]);
    const similarities = (result as any).rows.map((row: any) => ({
      userId: row.user_id,
      similarityScore: parseFloat(row.similarity_score),
    }));

    // Cache the results for future use
    await this.cacheUserSimilarities(userId, similarities);

    return similarities;
  }

  /**
   * Get cached user similarities
   * @param userId User ID
   * @param limit Maximum number of results
   * @returns Array of cached similarities
   */
  private async getCachedUserSimilarities(
    userId: string,
    limit: number
  ): Promise<UserSimilarity[]> {
    const query = `
      SELECT user_id_2 as user_id, similarity_score
      FROM user_similarity_cache
      WHERE user_id_1 = $1 
      AND calculated_at > NOW() - INTERVAL '24 hours'
      ORDER BY similarity_score DESC
      LIMIT $2
    `;

    const result = await dbPool.query(query, [userId, limit]);
    return (result as any).rows.map((row: any) => ({
      userId: row.user_id,
      similarityScore: parseFloat(row.similarity_score),
    }));
  }

  /**
   * Cache user similarities for performance
   * @param userId User ID
   * @param similarities Array of user similarities
   */
  private async cacheUserSimilarities(
    userId: string,
    similarities: UserSimilarity[]
  ): Promise<void> {
    if (similarities.length === 0) return;

    const values = similarities
      .map(
        (sim, index) =>
          `($${index * 3 + 1}, $${index * 3 + 2}, $${index * 3 + 3})`
      )
      .join(", ");

    const params = similarities.flatMap((sim) => [
      userId,
      sim.userId,
      sim.similarityScore,
    ]);

    const query = `
      INSERT INTO user_similarity_cache (user_id_1, user_id_2, similarity_score)
      VALUES ${values}
      ON CONFLICT (user_id_1, user_id_2) 
      DO UPDATE SET 
        similarity_score = EXCLUDED.similarity_score,
        calculated_at = CURRENT_TIMESTAMP
    `;

    await dbPool.query(query, params);
  }

  /**
   * Get user interaction count
   * @param userId User ID
   * @returns Number of interactions
   */
  private async getUserInteractionCount(userId: string): Promise<number> {
    const query = `SELECT COUNT(*) as count FROM user_interactions WHERE user_id = $1`;
    const result = await dbPool.query(query, [userId]);
    return parseInt((result as any).rows[0].count) || 0;
  }

  /**
   * Get user interaction item IDs
   * @param userId User ID
   * @returns Array of item IDs the user has interacted with
   */
  private async getUserInteractionItemIds(userId: string): Promise<string[]> {
    const query = `SELECT DISTINCT catalog_item_id FROM user_interactions WHERE user_id = $1`;
    const result = await dbPool.query(query, [userId]);
    return (result as any).rows.map((row: any) => row.catalog_item_id);
  }

  /**
   * Get catalog items by IDs
   * @param itemIds Array of item IDs
   * @returns Array of catalog items
   */
  private async getCatalogItemsByIds(
    itemIds: string[]
  ): Promise<CatalogItem[]> {
    if (itemIds.length === 0) return [];

    const catalogService = ServiceContainer.getInstance().getCatalogService();
    const items: CatalogItem[] = [];

    // Fetch items in batches to avoid overwhelming the catalog service
    for (const itemId of itemIds) {
      try {
        const item = await catalogService.getItemById(itemId);
        if (item) {
          items.push(item);
        }
      } catch (error) {
        console.warn(`Could not fetch catalog item ${itemId}:`, error);
      }
    }

    return items;
  }

  /**
   * Combine and deduplicate recommendations from multiple sources
   * @param primary Primary recommendations
   * @param secondary Secondary recommendations
   * @param limit Maximum number of results
   * @returns Combined and deduplicated recommendations
   */
  private combineAndDeduplicateRecommendations(
    primary: CatalogItem[],
    secondary: CatalogItem[],
    limit: number
  ): CatalogItem[] {
    const seen = new Set<string>();
    const combined: CatalogItem[] = [];

    // Add primary recommendations first
    for (const item of primary) {
      if (!seen.has(item.id) && combined.length < limit) {
        seen.add(item.id);
        combined.push(item);
      }
    }

    // Fill remaining slots with secondary recommendations
    for (const item of secondary) {
      if (!seen.has(item.id) && combined.length < limit) {
        seen.add(item.id);
        combined.push(item);
      }
    }

    return combined;
  }

  /**
   * Track user interaction for collaborative filtering
   * @param userId User ID
   * @param catalogItemId Catalog item ID
   * @param interactionType Type of interaction
   * @param interactionValue Implicit rating value
   */
  async trackUserInteraction(
    userId: string,
    catalogItemId: string,
    interactionType: string,
    interactionValue: number = 1.0
  ): Promise<void> {
    try {
      const query = `
        INSERT INTO user_interactions (user_id, catalog_item_id, interaction_type, interaction_value)
        VALUES ($1, $2, $3, $4)
        ON CONFLICT (user_id, catalog_item_id, interaction_type) 
        DO UPDATE SET 
          interaction_value = EXCLUDED.interaction_value,
          created_at = CURRENT_TIMESTAMP
      `;

      await dbPool.query(query, [
        userId,
        catalogItemId,
        interactionType,
        interactionValue,
      ]);

      // Invalidate user similarity cache when new interactions are added
      await this.invalidateUserSimilarityCache(userId);
    } catch (error) {
      console.error("Error tracking user interaction:", error);
      // Don't throw error to avoid breaking the main functionality
    }
  }

  /**
   * Invalidate user similarity cache
   * @param userId User ID
   */
  private async invalidateUserSimilarityCache(userId: string): Promise<void> {
    const query = `
      DELETE FROM user_similarity_cache 
      WHERE user_id_1 = $1 OR user_id_2 = $1
    `;
    await dbPool.query(query, [userId]);
  }
}

// Export a singleton instance
export const recommendationService = new RecommendationService();
