import { CatalogItem, CatalogSearchOptions } from "@shared/types/catalog";
import { ApiError } from "../utils/ApiError";
import { dbPool } from "../utils/dbPool";
import { AvailabilityService } from "./AvailabilityService";

/**
 * Database service for catalog operations
 * Handles all catalog-related database operations with PostgreSQL using pg_catalog table
 */
export class CatalogDatabaseService {
  private availabilityService: AvailabilityService;

  constructor() {
    this.availabilityService = new AvailabilityService();
  }

  /**
   * Get current availability for debugging
   */
  async getCurrentAvailability(itemId: string): Promise<{ title: string; availability: number }> {
    const query = `SELECT title, item_availability FROM pg_catalog WHERE isbn13 = $1 OR isbn10 = $1`;
    try {
      const result = await dbPool.query(query, [itemId]);
      if (result.rows.length === 0) {
        throw new ApiError("NOT_FOUND", "Item not found", 404);
      }
      const item = result.rows[0];
      return {
        title: item.title,
        availability: item.item_availability || 0
      };
    } catch (error) {
      console.error('Error getting current availability:', error);
      throw error;
    }
  }

  /**
   * Initialize item availability column with default values
   */
  async initializeItemAvailability(): Promise<void> {
    try {
      console.log('Initializing item_availability column...');
      
      // Set default availability for items that have NULL values
      const updateQuery = `
        UPDATE pg_catalog 
        SET item_availability = 1 
        WHERE item_availability IS NULL
      `;
      
      const result = await dbPool.query(updateQuery);
      if (result.rowCount > 0) {
        console.log(`Updated ${result.rowCount} items with default availability`);
      }
    } catch (error) {
      console.warn('Could not initialize item availability:', error);
    }
  }
  /**
   * Get a catalog item by ID (ISBN13 or ISBN10)
   * @param id Catalog item ID (ISBN13 or ISBN10)
   * @returns Catalog item or null if not found
   */
  async getItemById(id: string): Promise<CatalogItem | null> {
    try {
      const query = `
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
        FROM pg_catalog
        WHERE isbn13 = $1 OR isbn10 = $1
        LIMIT 1
      `;

      const result: any = await dbPool.query(query, [id], "getItemById");

      if (result.rows.length === 0) {
        return null;
      }

      const row = result.rows[0];
      return await this.mapRowToCatalogItemWithAvailability(row);
    } catch (error) {
      console.error("Database error getting catalog item:", error);
      throw new ApiError("DATABASE_ERROR", "Failed to get catalog item", 500);
    }
  }

  /**
   * Search catalog items
   * @param options Search options
   * @returns Search results
   */
  async searchItems(options: CatalogSearchOptions): Promise<{
    items: CatalogItem[];
    totalCount: number;
    page: number;
    totalPages: number;
  }> {
    try {
      const { query = "", limit = 20, offset = 0, filters = {} } = options;

      let whereClause = "WHERE 1=1";
      const queryParams: any[] = [];
      let paramIndex = 1;

      // Add search query (handle JSONB arrays)
      if (query.trim()) {
        whereClause += ` AND (
          title ILIKE $${paramIndex} OR 
          (authors::text) ILIKE $${paramIndex} OR
          (categories::text) ILIKE $${paramIndex} OR
          description ILIKE $${paramIndex}
        )`;
        queryParams.push(`%${query}%`);
        paramIndex++;
      }

      // Add category filter (genres -> categories) with case-insensitive matching for JSONB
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

      // Add year range filter
      if (filters.yearRange) {
        if (filters.yearRange.start !== undefined) {
          whereClause += ` AND published_year >= $${paramIndex}`;
          queryParams.push(filters.yearRange.start);
          paramIndex++;
        }
        if (filters.yearRange.end !== undefined) {
          whereClause += ` AND published_year <= $${paramIndex}`;
          queryParams.push(filters.yearRange.end);
          paramIndex++;
        }
      }

      // Count query
      const countQuery = `
        SELECT COUNT(*) as total
        FROM pg_catalog
        ${whereClause}
      `;

      // Main query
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
        FROM pg_catalog
        ${whereClause}
        ORDER BY 
          CASE WHEN thumbnail IS NOT NULL AND thumbnail != '' THEN 0 ELSE 1 END,
          average_rating DESC NULLS LAST, 
          created_at DESC
        LIMIT $${paramIndex} OFFSET $${paramIndex + 1}
      `;

      queryParams.push(limit, offset);

      // Execute both queries
      const [countResult, itemsResult] = await Promise.all([
        dbPool.query(countQuery, queryParams.slice(0, -2), "searchItemsCount"),
        dbPool.query(mainQuery, queryParams, "searchItems"),
      ]);

      const totalCount = parseInt((countResult as any).rows[0].total);
      const items = await Promise.all(
        (itemsResult as any).rows.map(async (row: any) =>
          await this.mapRowToCatalogItemWithAvailability(row)
        )
      );

      return {
        items,
        totalCount,
        page: Math.floor(offset / limit) + 1,
        totalPages: Math.ceil(totalCount / limit),
      };
    } catch (error) {
      console.error("Database error searching catalog:", error);
      throw new ApiError("DATABASE_ERROR", "Failed to search catalog", 500);
    }
  }

  /**
   * Get all unique categories from pg_category table (fast and pre-computed)
   * @returns Array of category names
   */
  async getCategories(): Promise<string[]> {
    try {
      console.log("CatalogDatabaseService: Getting categories from pg_category table");

      const query = `
        SELECT cat_name 
        FROM pg_category 
        ORDER BY cat_books_num DESC
        LIMIT 11
      `;

      const result: any = await dbPool.query(query, [], "getCategories");
      console.log(
        "CatalogDatabaseService: Found",
        result.rows.length,
        "categories from pg_category table"
      );

      const categories = result.rows.map((row: any) => row.cat_name);
      console.log(
        "CatalogDatabaseService: Categories:",
        categories
      );

      return categories;
    } catch (error) {
      console.error("Database error getting categories:", error);
      // Return fallback categories if database fails
      return [
        "Fiction",
        "Non-Fiction",
        "Mystery",
        "Science Fiction",
        "Fantasy",
        "Biography",
        "History",
        "Self-Help",
        "Romance",
        "Thriller",
        "Children's Books",
        "Young Adult",
        "Science",
        "Technology",
        "Art",
        "Cooking",
        "Travel",
        "Poetry",
        "Comics & Graphic Novels",
        "Business",
      ];
    }
  }

  /**
   * Get new arrivals (recently added items) - prioritize items with thumbnails
   * @param limit Maximum number of items to return
   * @returns Array of catalog items
   */
  async getNewArrivals(limit: number = 20): Promise<CatalogItem[]> {
    try {
      console.log(
        "CatalogDatabaseService: getNewArrivals called with limit:",
        limit
      );

      const query = `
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
        FROM pg_catalog
        ORDER BY 
          CASE WHEN thumbnail IS NOT NULL AND thumbnail != '' THEN 0 ELSE 1 END,
          created_at DESC
        LIMIT $1
      `;

      console.log("CatalogDatabaseService: Executing query with limit:", limit);
      const result: any = await dbPool.query(query, [limit], "getNewArrivals");
      console.log(
        "CatalogDatabaseService: Query returned",
        result.rows.length,
        "rows"
      );

      const items = await Promise.all(
        (result as any).rows.map(async (row: any) =>
          await this.mapRowToCatalogItemWithAvailability(row)
        )
      );
      console.log(
        "CatalogDatabaseService: Mapped to",
        items.length,
        "catalog items"
      );

      return items;
    } catch (error) {
      console.error("Database error getting new arrivals:", error);
      throw new ApiError("DATABASE_ERROR", "Failed to get new arrivals", 500);
    }
  }

  /**
   * Get items by category (case-insensitive matching) - prioritize items with thumbnails
   * @param category Category name
   * @param limit Maximum number of items to return
   * @returns Array of catalog items
   */
  async getItemsByCategory(
    category: string,
    limit: number = 20
  ): Promise<CatalogItem[]> {
    try {
      console.log(
        "CatalogDatabaseService: Getting items for category:",
        category
      );

      const query = `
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
        FROM pg_catalog
        WHERE categories ? $1
           OR EXISTS (
             SELECT 1 FROM jsonb_array_elements_text(categories) as cat 
             WHERE LOWER(TRIM(cat)) = LOWER(TRIM($1))
           )
        ORDER BY 
          CASE WHEN thumbnail IS NOT NULL AND thumbnail != '' THEN 0 ELSE 1 END,
          average_rating DESC NULLS LAST, 
          created_at DESC
        LIMIT $2
      `;

      const result: any = await dbPool.query(
        query,
        [category, limit],
        "getItemsByCategory"
      );
      console.log(
        "CatalogDatabaseService: Found",
        result.rows.length,
        "items for category:",
        category
      );

      return await Promise.all(
        (result as any).rows.map(async (row: any) =>
          await this.mapRowToCatalogItemWithAvailability(row)
        )
      );
    } catch (error) {
      console.error("Database error getting items by category:", error);
      throw new ApiError(
        "DATABASE_ERROR",
        "Failed to get items by category",
        500
      );
    }
  }

  /**
   * Map database row to CatalogItem object with real availability data
   * @param row Database row
   * @returns CatalogItem object
   */
  private async mapRowToCatalogItemWithAvailability(row: any): Promise<CatalogItem> {
    const baseItem = this.mapRowToCatalogItem(row);
    
    // Use the item_availability column you added
    if (row.item_availability !== undefined) {
      baseItem.availability = {
        isAvailable: (row.item_availability || 0) > 0,
        totalCopies: 1, // Default to 1 copy per item
        availableCopies: row.item_availability || 0,
        holdQueueLength: 0, // Default to no holds
        lastUpdated: new Date()
      };
    }
    
    return baseItem;
  }

  /**
   * Update item availability in the pg_catalog table
   * @param itemId Item ID (ISBN)
   * @param availableCopies New available copies count
   */
  async updateItemAvailability(itemId: string, availableCopies: number): Promise<void> {
    const query = `
      UPDATE pg_catalog 
      SET item_availability = $1
      WHERE isbn13 = $2 OR isbn10 = $2
    `;

    try {
      await dbPool.query(query, [availableCopies, itemId]);
      console.log(`Updated availability for item ${itemId} to ${availableCopies} copies`);
    } catch (error) {
      console.error('Error updating item availability:', error);
      throw new ApiError("DATABASE_ERROR", "Failed to update item availability", 500);
    }
  }

  /**
   * Decrease available copies when item is borrowed
   * @param itemId Item ID (ISBN)
   */
  async borrowItem(itemId: string): Promise<void> {
    // First ensure the item has availability data
    const query = `
      UPDATE pg_catalog 
      SET item_availability = CASE 
        WHEN item_availability IS NULL THEN 0
        WHEN item_availability > 0 THEN item_availability - 1
        ELSE 0
      END
      WHERE (isbn13 = $1 OR isbn10 = $1)
      RETURNING item_availability, title
    `;

    try {
      const result = await dbPool.query(query, [itemId]);
      if (result.rows.length === 0) {
        throw new ApiError("NOT_FOUND", "Item not found", 404);
      }
      
      const updatedItem = result.rows[0];
      console.log(`Updated availability for "${updatedItem.title}" to ${updatedItem.item_availability} copies`);
    } catch (error) {
      console.error('Error updating item availability on borrow:', error);
      throw new ApiError("DATABASE_ERROR", "Failed to update item availability", 500);
    }
  }

  /**
   * Increase available copies when item is returned
   * @param itemId Item ID (ISBN)
   * @returns Updated availability count
   */
  async returnItem(itemId: string): Promise<number> {
    const query = `
      UPDATE pg_catalog 
      SET item_availability = CASE 
        WHEN item_availability IS NULL THEN 1
        ELSE item_availability + 1
      END
      WHERE (isbn13 = $1 OR isbn10 = $1)
      RETURNING item_availability, title
    `;

    try {
      console.log(`Attempting to increment availability for item: ${itemId}`);
      const result = await dbPool.query(query, [itemId]);
      if (result.rows.length === 0) {
        console.error(`Item not found in database: ${itemId}`);
        throw new ApiError("NOT_FOUND", "Item not found", 404);
      }
      
      const updatedItem = result.rows[0];
      console.log(`Successfully updated availability for "${updatedItem.title}" to ${updatedItem.item_availability} copies`);
      
      // Verify the update by querying the database again
      const verifyQuery = `SELECT item_availability, title FROM pg_catalog WHERE isbn13 = $1 OR isbn10 = $1`;
      const verifyResult = await dbPool.query(verifyQuery, [itemId]);
      if (verifyResult.rows.length > 0) {
        const verifiedItem = verifyResult.rows[0];
        console.log(`Verification: "${verifiedItem.title}" now has ${verifiedItem.item_availability} copies available`);
      }
      
      return updatedItem.item_availability;
    } catch (error) {
      console.error('Error updating item availability on return:', error);
      throw new ApiError("DATABASE_ERROR", "Failed to update item availability", 500);
    }
  }

  /**
   * Map database row to CatalogItem
   * @param row Database row from pg_catalog
   * @returns CatalogItem object
   */
  private mapRowToCatalogItem(row: any): CatalogItem {
    // Handle JSONB arrays - convert to JavaScript arrays
    let authors = [];
    let categories = [];

    try {
      authors = Array.isArray(row.authors)
        ? row.authors
        : typeof row.authors === "string"
        ? JSON.parse(row.authors)
        : [];
    } catch (e) {
      authors = [];
    }

    try {
      categories = Array.isArray(row.categories)
        ? row.categories
        : typeof row.categories === "string"
        ? JSON.parse(row.categories)
        : [];
    } catch (e) {
      categories = [];
    }

    const availableCopies = row.item_availability !== null && row.item_availability !== undefined ? row.item_availability : 1;
    const isAvailable = (row.item_availability !== null && row.item_availability !== undefined) ? row.item_availability > 0 : true;
    
    // Debug logging for availability issues
    if (row.item_availability === 0 && isAvailable) {
      console.warn(`Item "${row.title}" has 0 availability but showing as available`);
    }
    if (row.item_availability === null || row.item_availability === undefined) {
      console.log(`Item "${row.title}" has NULL availability, defaulting to available`);
    }

    return {
      id: row.isbn13 || row.isbn10 || `book_${Date.now()}`,
      ilsId: row.isbn13 || row.isbn10 || `ils_${Date.now()}`,
      title: row.title || "Unknown Title",
      authors: authors,
      isbn: row.isbn13 || row.isbn10,
      genres: categories,
      synopsis: row.description || "",
      publicationYear: row.published_year || new Date().getFullYear(),
      itemType: "PHYSICAL_BOOK", // Default since pg_catalog doesn't have item type
      coverImageUrl: row.thumbnail,
      availability: {
        isAvailable: isAvailable,
        totalCopies: 1, // Default to 1 copy
        availableCopies: availableCopies,
        holdQueueLength: 0,
      },
      rating: parseFloat(row.average_rating) || 0,
      ratingCount: row.ratings_count || 0,
      pageCount: row.num_pages,
      createdAt: row.created_at || new Date(),
      updatedAt: row.created_at || new Date(),
    };
  }

  /**
   * Create a new catalog item (for future use if needed)
   * @param itemData Catalog item data
   * @returns Created catalog item
   */
  async createItem(itemData: Partial<CatalogItem>): Promise<CatalogItem> {
    try {
      const now = new Date();

      const query = `
        INSERT INTO pg_catalog (
          isbn13, isbn10, title, subtitle, authors, categories, 
          thumbnail, description, published_year, average_rating, 
          num_pages, ratings_count, created_at
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
        RETURNING *
      `;

      const values = [
        itemData.isbn,
        null, // isbn10 - would need to be derived or provided separately
        itemData.title,
        null, // subtitle - not in current CatalogItem interface
        itemData.authors || [],
        itemData.genres || [],
        itemData.coverImageUrl,
        itemData.synopsis,
        itemData.publicationYear,
        itemData.rating || 0,
        itemData.pageCount,
        itemData.ratingCount || 0,
        now,
      ];

      const result: any = await dbPool.query(query, values, "createItem");
      return await this.mapRowToCatalogItemWithAvailability(result.rows[0]);
    } catch (error) {
      console.error("Database error creating catalog item:", error);
      throw new ApiError(
        "DATABASE_ERROR",
        "Failed to create catalog item",
        500
      );
    }
  }
}