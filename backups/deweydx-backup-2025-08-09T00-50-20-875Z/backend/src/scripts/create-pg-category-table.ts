#!/usr/bin/env node

import { dbPool } from '../utils/dbPool';

/**
 * Script to create and populate pg_category table from pg_catalog
 */
async function createPgCategoryTable() {
  try {
    console.log('🏗️  Creating pg_category table...\n');
    
    // Drop existing table if it exists
    console.log('1. Dropping existing pg_category table if it exists...');
    await dbPool.query(`DROP TABLE IF EXISTS pg_category`, [], 'dropTable');
    console.log('✅ Dropped existing table');
    
    // Create the new table
    console.log('\n2. Creating pg_category table...');
    const createTableQuery = `
      CREATE TABLE pg_category (
        id SERIAL PRIMARY KEY,
        cat_name VARCHAR(255) NOT NULL UNIQUE,
        cat_books_num INTEGER NOT NULL DEFAULT 0,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `;
    
    await dbPool.query(createTableQuery, [], 'createTable');
    console.log('✅ Created pg_category table');
    
    // Populate the table with categories from pg_catalog
    console.log('\n3. Populating pg_category table...');
    const populateQuery = `
      WITH category_counts AS (
        SELECT 
          TRIM(INITCAP(LOWER(jsonb_array_elements_text(categories)))) as category_name,
          COUNT(*) as book_count
        FROM pg_catalog
        WHERE categories IS NOT NULL 
          AND jsonb_typeof(categories) = 'array'
          AND jsonb_array_length(categories) > 0
        GROUP BY TRIM(INITCAP(LOWER(jsonb_array_elements_text(categories))))
        HAVING TRIM(INITCAP(LOWER(jsonb_array_elements_text(categories)))) != ''
          AND TRIM(INITCAP(LOWER(jsonb_array_elements_text(categories)))) IS NOT NULL
      ),
      top_categories AS (
        SELECT category_name, book_count
        FROM category_counts
        ORDER BY book_count DESC
        LIMIT 10
      ),
      other_count AS (
        SELECT 
          'Other' as category_name,
          COALESCE(SUM(book_count), 0) as book_count
        FROM category_counts
        WHERE category_name NOT IN (SELECT category_name FROM top_categories)
      )
      INSERT INTO pg_category (cat_name, cat_books_num)
      SELECT category_name, book_count FROM top_categories
      UNION ALL
      SELECT category_name, book_count FROM other_count
      WHERE book_count > 0
      ORDER BY book_count DESC
    `;
    
    await dbPool.query(populateQuery, [], 'populateTable');
    console.log('✅ Populated pg_category table');
    
    // Create indexes for better performance
    console.log('\n4. Creating indexes...');
    await dbPool.query(`CREATE INDEX idx_pg_category_name ON pg_category(cat_name)`, [], 'createIndex1');
    await dbPool.query(`CREATE INDEX idx_pg_category_books_num ON pg_category(cat_books_num DESC)`, [], 'createIndex2');
    console.log('✅ Created indexes');
    
    // Show results
    console.log('\n5. Showing results...');
    const results: any = await dbPool.query(`
      SELECT cat_name, cat_books_num 
      FROM pg_category 
      ORDER BY cat_books_num DESC
    `, [], 'showResults');
    
    console.log('\n📊 Categories created:');
    results.rows.forEach((row: any, index: number) => {
      console.log(`${index + 1}. ${row.cat_name}: ${row.cat_books_num} books`);
    });
    
    console.log('\n✅ pg_category table created successfully!');
    
  } catch (error) {
    console.error('❌ Error creating pg_category table:', error);
  }
}

// Run the script
if (require.main === module) {
  createPgCategoryTable();
}

export { createPgCategoryTable };