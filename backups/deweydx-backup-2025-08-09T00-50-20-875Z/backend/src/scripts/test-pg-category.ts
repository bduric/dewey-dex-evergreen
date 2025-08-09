#!/usr/bin/env node

import { dbPool } from '../utils/dbPool';

/**
 * Script to test pg_category table
 */
async function testPgCategory() {
  try {
    console.log('🧪 Testing pg_category table...\n');
    
    // Check if table exists
    const tableCheck: any = await dbPool.query(`
      SELECT EXISTS (
        SELECT FROM information_schema.tables 
        WHERE table_name = 'pg_category'
      );
    `, [], 'tableCheck');
    
    if (!tableCheck.rows[0].exists) {
      console.log('❌ pg_category table does not exist');
      console.log('Please create it first using your PostgreSQL script');
      return;
    }
    
    console.log('✅ pg_category table exists');
    
    // Get all categories
    const categories: any = await dbPool.query(`
      SELECT cat_name, cat_books_num 
      FROM pg_category 
      ORDER BY cat_books_num DESC
    `, [], 'getCategories');
    
    console.log(`\n📊 Found ${categories.rows.length} categories:`);
    categories.rows.forEach((row: any, index: number) => {
      console.log(`${index + 1}. ${row.cat_name}: ${row.cat_books_num} books`);
    });
    
    // Test getting items for first category
    if (categories.rows.length > 0) {
      const firstCategory = categories.rows[0].cat_name;
      console.log(`\n📚 Testing items for category "${firstCategory}"...`);
      
      const items: any = await dbPool.query(`
        SELECT title, authors, categories
        FROM pg_catalog
        WHERE categories ? $1
           OR EXISTS (
             SELECT 1 FROM jsonb_array_elements_text(categories) as cat 
             WHERE LOWER(TRIM(cat)) = LOWER(TRIM($1))
           )
        LIMIT 3
      `, [firstCategory], 'getItemsByCategory');
      
      console.log(`Found ${items.rows.length} items for "${firstCategory}":`);
      items.rows.forEach((row: any, index: number) => {
        console.log(`${index + 1}. ${row.title} by ${JSON.stringify(row.authors)}`);
      });
    }
    
  } catch (error) {
    console.error('❌ Error testing pg_category:', error);
  }
}

// Run the script
if (require.main === module) {
  testPgCategory();
}

export { testPgCategory };