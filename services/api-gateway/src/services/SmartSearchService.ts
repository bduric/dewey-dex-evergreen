import { CatalogItem, CatalogSearchOptions } from '@shared/types/catalog';
import { ApiError } from '../utils/ApiError';
import { dbPool } from '../utils/dbPool';
import { AvailabilityService } from './AvailabilityService';

/**
 * Smart Search Service - Complete search solution
 * Combines full-text search with auto-complete, typo correction, and analytics
 */
export class SmartSearchService {
  private availabilityService: AvailabilityService;

  constructor() {
    this.availabilityService = new AvailabilityService();
  }

  /**
   * Initialize full-text search indexes for better performance
   */
  async initializeFullTextSearch(): Promise<void> {
    try {
      console.log('Setting up full-text search indexes...');
      
      const setupQuery = `
        -- Update search vector for existing records
        UPDATE pg_catalog 
        SET search_vector = 
          setweight(to_tsvector('english', COALESCE(title, '')), 'A') ||
          setweight(to_tsvector('english', COALESCE(subtitle, '')), 'B') ||
          setweight(to_tsvector('english', COALESCE(authors::text, '')), 'B') ||
          setweight(to_tsvector('english', COALESCE(categories::text, '')), 'C') ||
          setweight(to_tsvector('english', COALESCE(description, '')), 'D')
        WHERE search_vector IS NULL;
      `;

      await dbPool.query(setupQuery);
      console.log('Full-text search setup completed successfully');
    } catch (error) {
      console.error('Error setting up full-text search:', error);
      throw error;
    }
  }

  /**
   * Enhanced search with full-text search capabilities
   */
  async searchItems(options: CatalogSearchOptions & { cityId?: string }): Promise<{
    items: CatalogItem[];
    totalCount: number;
    page: number;
    totalPages: number;
  }> {
    try {
      const { query = "", limit = 20, offset = 0, filters = {}, cityId = 'default' } = options;

      let whereClause = `WHERE city_id = $1`;
      let orderClause = "";
      const queryParams: any[] = [cityId];
      let paramIndex = 2;

      // Enhanced search query handling
      if (query.trim()) {
        const searchQuery = this.preprocessSearchQuery(query.trim());
        
        // Use full-text search with ranking
        whereClause += ` AND (
          search_vector @@ plainto_tsquery('english', $${paramIndex}) OR
          title ILIKE $${paramIndex + 1} OR 
          (authors::text) ILIKE $${paramIndex + 1}
        )`;
        
        // Add ranking for better result ordering
        orderClause = `
          ORDER BY 
            ts_rank(search_vector, plainto_tsquery('english', $${paramIndex})) DESC,
            CASE WHEN title ILIKE $${paramIndex + 1} THEN 1 ELSE 0 END DESC,
            CASE WHEN (authors::text) ILIKE $${paramIndex + 1} THEN 1 ELSE 0 END DESC,
            CASE WHEN thumbnail IS NOT NULL AND thumbnail != '' THEN 0 ELSE 1 END,
            average_rating DESC NULLS LAST,
            created_at DESC
        `;
        
        queryParams.push(searchQuery, `%${query}%`);
        paramIndex += 2;
      } else {
        // Default ordering when no search query
        orderClause = `
          ORDER BY 
            CASE WHEN thumbnail IS NOT NULL AND thumbnail != '' THEN 0 ELSE 1 END,
            average_rating DESC NULLS LAST, 
            created_at DESC
        `;
      }

      // Add category filter
      if (filters.genres && filters.genres.length > 0) {
        const categoryConditions = filters.genres.map((_, index) => {
          const paramNum = paramIndex + index;
          return `(categories ? $${paramNum} OR EXISTS (
            SELECT 1 FROM jsonb_array_elements_text(categories) as cat 
            WHERE LOWER(TRIM(cat)) = LOWER(TRIM($${paramNum}))
          ))`;
        });
        whereClause += ` AND (${categoryConditions.join(" OR ")})`;
        queryParams.push(...filters.genres);
        paramIndex += filters.genres.length;
      }

      // Count query
      const countQuery = `
        SELECT COUNT(*) as total
        FROM pg_catalog
        ${whereClause}
      `;

      // Main query with enhanced search
      const mainQuery = `
        SELECT 
          isbn13,
          isbn10,
          title,
          subtitle,
          authors,
          categories,
          thumbnail,
          description,
          published_year,
          average_rating,
          num_pages,
          ratings_count,
          item_availability,
          created_at
          ${query.trim() ? `, ts_rank(search_vector, plainto_tsquery('english', $2)) as search_rank` : ''}
        FROM pg_catalog
        ${whereClause}
        ${orderClause}
        LIMIT $${paramIndex} OFFSET $${paramIndex + 1}
      `;

      queryParams.push(limit, offset);

      // Execute both queries
      const [countResult, itemsResult]: any[] = await Promise.all([
        dbPool.query(countQuery, queryParams.slice(0, -2)),
        dbPool.query(mainQuery, queryParams),
      ]);

      const totalCount = parseInt(countResult.rows[0].total);
      const totalPages = Math.ceil(totalCount / limit);
      const currentPage = Math.floor(offset / limit) + 1;

      // Transform results to CatalogItem format
      const items: CatalogItem[] = itemsResult.rows.map((row: any) => ({
        id: row.isbn13 || row.isbn10,
        isbn13: row.isbn13,
        isbn10: row.isbn10,
        title: row.title,
        subtitle: row.subtitle,
        authors: Array.isArray(row.authors) ? row.authors : [row.authors].filter(Boolean),
        categories: Array.isArray(row.categories) ? row.categories : [],
        coverImageUrl: row.thumbnail,
        synopsis: row.description || '',
        publishedYear: row.published_year,
        averageRating: row.average_rating,
        numPages: row.num_pages,
        ratingsCount: row.ratings_count,
        itemType: this.determineItemType(row.categories),
        availability: {
          isAvailable: (row.item_availability || 0) > 0,
          totalCopies: 1,
          availableCopies: row.item_availability || 0,
          holdQueueLength: 0,
          lastUpdated: new Date()
        }
      }));

      return {
        items,
        totalCount,
        page: currentPage,
        totalPages
      };

    } catch (error) {
      console.error('Enhanced search error:', error);
      throw new ApiError('SEARCH_ERROR', 'Failed to search catalog', 500);
    }
  }

  /**
   * Preprocess search query for better full-text search results
   */
  private preprocessSearchQuery(query: string): string {
    // Handle common search patterns
    const synonyms: Record<string, string> = {
      'sci-fi': 'science fiction',
      'scifi': 'science fiction',
      'fantasy': 'fantasy magical',
      'mystery': 'mystery detective thriller',
      'romance': 'romance love',
      'horror': 'horror scary thriller',
      'biography': 'biography memoir',
      'cookbook': 'cookbook cooking recipe',
      'kids': 'children juvenile',
      'ya': 'young adult teen'
    };

    let processedQuery = query.toLowerCase();
    
    // Replace synonyms
    for (const [key, value] of Object.entries(synonyms)) {
      if (processedQuery.includes(key)) {
        processedQuery = processedQuery.replace(key, value);
      }
    }

    return processedQuery;
  }

  /**
   * Determine item type based on categories
   */
  private determineItemType(categories: string[]): 'BOOK' | 'EBOOK' | 'AUDIOBOOK' | 'MAGAZINE' | 'DVD' {
    if (!categories || categories.length === 0) return 'BOOK';
    
    const categoryStr = categories.join(' ').toLowerCase();
    
    if (categoryStr.includes('audiobook') || categoryStr.includes('audio')) return 'AUDIOBOOK';
    if (categoryStr.includes('ebook') || categoryStr.includes('digital')) return 'EBOOK';
    if (categoryStr.includes('magazine') || categoryStr.includes('periodical')) return 'MAGAZINE';
    if (categoryStr.includes('dvd') || categoryStr.includes('video')) return 'DVD';
    
    return 'BOOK';
  }
  
  /**
   * Get auto-complete suggestions from actual catalog data
   * Returns real book titles, authors, and categories that match the query
   */
  async getAutoCompleteSuggestions(cityId: string = 'default', query: string, limit: number = 10): Promise<{
    titles: string[];
    authors: string[];
    categories: string[];
  }> {
    if (!query || query.length < 2) {
      return { titles: [], authors: [], categories: [] };
    }

    try {
      const searchQuery = `%${query.toLowerCase()}%`;
      
      // Get matching titles
      const titlesQuery = `
        SELECT title,
               CASE WHEN LOWER(title) LIKE $3 THEN 0 ELSE 1 END as priority,
               LENGTH(title) as title_length
        FROM pg_catalog 
        WHERE city_id = $1 AND LOWER(title) LIKE $2
        ORDER BY priority, title_length, title
        LIMIT $4
      `;
      
      // Get matching authors
      const authorsQuery = `
        SELECT jsonb_array_elements_text(authors) as author_name,
               CASE WHEN LOWER(jsonb_array_elements_text(authors)) LIKE $3 THEN 0 ELSE 1 END as priority,
               LENGTH(jsonb_array_elements_text(authors)) as name_length
        FROM pg_catalog
        WHERE city_id = $1 AND authors IS NOT NULL AND LOWER(jsonb_array_elements_text(authors)) LIKE $2
        GROUP BY author_name
        ORDER BY priority, name_length, author_name
        LIMIT $4
      `;
      
      // Get matching categories
      const categoriesQuery = `
        SELECT category_name,
               CASE WHEN LOWER(category_name) LIKE $2 THEN 0 ELSE 1 END as priority,
               LENGTH(category_name) as name_length
        FROM (
          SELECT DISTINCT jsonb_array_elements_text(categories) as category_name
          FROM pg_catalog
        ) categories_expanded
        WHERE LOWER(category_name) LIKE $1
        ORDER BY priority, name_length, category_name
        LIMIT $3
      `;

      const [titlesResult, authorsResult, categoriesResult]: any[] = await Promise.all([
        dbPool.query(titlesQuery, [searchQuery, `${query.toLowerCase()}%`, Math.ceil(limit * 0.6)]),
        dbPool.query(authorsQuery, [searchQuery, `${query.toLowerCase()}%`, Math.ceil(limit * 0.3)]),
        dbPool.query(categoriesQuery, [searchQuery, `${query.toLowerCase()}%`, Math.ceil(limit * 0.1)])
      ]);

      return {
        titles: titlesResult.rows.map((row: any) => row.title),
        authors: authorsResult.rows.map((row: any) => row.author_name),
        categories: categoriesResult.rows.map((row: any) => row.category_name)
      };

    } catch (error) {
      console.error('Error getting auto-complete suggestions:', error);
      return { titles: [], authors: [], categories: [] };
    }
  }

  /**
   * Correct common typos in search queries
   * Uses Levenshtein distance to find similar terms in the catalog
   */
  async correctTypos(cityId: string = 'default', query: string): Promise<{
    originalQuery: string;
    correctedQuery?: string;
    suggestions: string[];
    confidence: number;
  }> {
    if (!query || query.length < 3) {
      return { originalQuery: query, suggestions: [], confidence: 0 };
    }

    try {
      // Use PostgreSQL's similarity function (requires pg_trgm extension)
      const typoQuery = `
        WITH search_terms AS (
          SELECT DISTINCT title as term FROM pg_catalog
          UNION
          SELECT DISTINCT jsonb_array_elements_text(authors) as term FROM pg_catalog
          UNION  
          SELECT DISTINCT jsonb_array_elements_text(categories) as term FROM pg_catalog
        )
        SELECT term, similarity(LOWER(term), LOWER($1)) as sim
        FROM search_terms
        WHERE similarity(LOWER(term), LOWER($1)) > 0.3
        ORDER BY sim DESC
        LIMIT 5
      `;

      const result: any = await dbPool.query(typoQuery, [query]);
      
      if (result.rows.length === 0) {
        return { originalQuery: query, suggestions: [], confidence: 0 };
      }

      const bestMatch = result.rows[0];
      const suggestions = result.rows.map((row: any) => row.term);
      
      // If similarity is high enough, suggest a correction
      if (bestMatch.sim > 0.4 && bestMatch.term.toLowerCase() !== query.toLowerCase()) {
        return {
          originalQuery: query,
          correctedQuery: bestMatch.term,
          suggestions,
          confidence: bestMatch.sim
        };
      }

      return {
        originalQuery: query,
        suggestions,
        confidence: bestMatch.sim
      };

    } catch (error) {
      console.error('Error correcting typos:', error);
      return { originalQuery: query, suggestions: [], confidence: 0 };
    }
  }

  /**
   * Log search analytics for insights
   */
  async logSearchAnalytics(cityId: string = 'default', query: string, resultsCount: number, userId?: string): Promise<void> {
    try {
      // Create search_analytics table if it doesn't exist
      await dbPool.query(`
        CREATE TABLE IF NOT EXISTS search_analytics (
          id SERIAL PRIMARY KEY,
          query TEXT NOT NULL,
          results_count INTEGER NOT NULL,
          user_id TEXT,
          city_id TEXT DEFAULT 'default',
          timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          session_id TEXT
        )
      `);

      // Log the search
      await dbPool.query(`
        INSERT INTO search_analytics (query, results_count, user_id, session_id, city_id)
        VALUES ($1, $2, $3, $4, $5)
      `, [query, resultsCount, userId || 'anonymous', this.generateSessionId(), cityId]);

    } catch (error) {
      console.error('Error logging search analytics:', error);
      // Don't throw - analytics shouldn't break search
    }
  }

  /**
   * Get popular search terms for suggestions
   */
  async getPopularSearches(cityId: string = 'default', limit: number = 10): Promise<string[]> {
    try {
      const query = `
        SELECT query, COUNT(*) as search_count
        FROM search_analytics
        WHERE city_id = $1 AND timestamp > NOW() - INTERVAL '30 days'
          AND results_count > 0
        GROUP BY query
        ORDER BY search_count DESC, query
        LIMIT $2
      `;

      const result: any = await dbPool.query(query, [cityId, limit]);
      return result.rows.map((row: any) => row.query);

    } catch (error) {
      console.error('Error getting popular searches:', error);
      return [];
    }
  }

  /**
   * Enhanced search with all smart features
   */
  async smartSearch(options: CatalogSearchOptions & { 
    cityId?: string;
    userId?: string;
    enableTypoCorrection?: boolean;
    enableAnalytics?: boolean;
  }) {
    const { query = '', cityId = 'default', userId, enableTypoCorrection = true, enableAnalytics = true } = options;
    
    let searchQuery = query;
    let typoCorrection = null;

    // Apply typo correction if enabled
    if (enableTypoCorrection && query.trim()) {
      typoCorrection = await this.correctTypos(cityId, query.trim());
      if (typoCorrection.correctedQuery && typoCorrection.confidence > 0.4) {
        searchQuery = typoCorrection.correctedQuery;
        console.log(`✅ Typo correction: "${query}" → "${typoCorrection.correctedQuery}" (${(typoCorrection.confidence * 100).toFixed(1)}% confidence)`);
      }
    }

    // Perform the enhanced search
    const searchResults = await this.searchItems({
      ...options,
      query: searchQuery
    });

    // Log analytics if enabled
    if (enableAnalytics && query.trim()) {
      await this.logSearchAnalytics(cityId, query.trim(), searchResults.totalCount, userId);
    }

    return {
      ...searchResults,
      searchMetadata: {
        originalQuery: query,
        actualSearchQuery: searchQuery,
        typoCorrection,
        searchFeatures: {
          fullTextSearch: true,
          typoCorrection: enableTypoCorrection,
          analytics: enableAnalytics,
          autoComplete: true
        }
      }
    };
  }

  /**
   * Get search insights for admin dashboard
   */
  async getSearchInsights(cityId: string = 'default', days: number = 30): Promise<{
    totalSearches: number;
    uniqueQueries: number;
    averageResults: number;
    topQueries: Array<{ query: string; count: number; avgResults: number }>;
    noResultsQueries: string[];
  }> {
    try {
      const insightsQuery = `
        WITH search_stats AS (
          SELECT 
            query,
            COUNT(*) as search_count,
            AVG(results_count) as avg_results,
            SUM(CASE WHEN results_count = 0 THEN 1 ELSE 0 END) as no_results_count
          FROM search_analytics
          WHERE city_id = $1 AND timestamp > NOW() - INTERVAL '${days} days'
          GROUP BY query
        )
        SELECT 
          COUNT(*) as unique_queries,
          SUM(search_count) as total_searches,
          AVG(avg_results) as overall_avg_results
        FROM search_stats
      `;

      const topQueriesQuery = `
        SELECT query, COUNT(*) as count, AVG(results_count) as avg_results
        FROM search_analytics
        WHERE city_id = $1 AND timestamp > NOW() - INTERVAL '${days} days'
        GROUP BY query
        ORDER BY count DESC
        LIMIT 10
      `;

      const noResultsQuery = `
        SELECT DISTINCT query
        FROM search_analytics
        WHERE city_id = $1 AND timestamp > NOW() - INTERVAL '${days} days'
          AND results_count = 0
        ORDER BY query
        LIMIT 20
      `;

      const [statsResult, topQueriesResult, noResultsResult]: any[] = await Promise.all([
        dbPool.query(insightsQuery, [cityId]),
        dbPool.query(topQueriesQuery, [cityId]),
        dbPool.query(noResultsQuery, [cityId])
      ]);

      const stats = statsResult.rows[0] || {};

      return {
        totalSearches: parseInt(stats.total_searches) || 0,
        uniqueQueries: parseInt(stats.unique_queries) || 0,
        averageResults: parseFloat(stats.overall_avg_results) || 0,
        topQueries: topQueriesResult.rows.map((row: any) => ({
          query: row.query,
          count: parseInt(row.count),
          avgResults: parseFloat(row.avg_results)
        })),
        noResultsQueries: noResultsResult.rows.map((row: any) => row.query)
      };

    } catch (error) {
      console.error('Error getting search insights:', error);
      return {
        totalSearches: 0,
        uniqueQueries: 0,
        averageResults: 0,
        topQueries: [],
        noResultsQueries: []
      };
    }
  }

  private generateSessionId(): string {
    return `session_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }
}