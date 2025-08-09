#!/usr/bin/env node

import { dbPool } from '../utils/dbPool';

/**
 * Script to check what's in the pg_catalog table
 */
async function checkPgCatalog() {
  try {
    console.log('🔍 Checking pg_catalog table...\n');
    
    // Check if table exists
    const tableCheck: any = await dbPool.query(`
      SELECT EXISTS (
        SELECT FROM information_schema.tables 
        WHERE table_name = 'pg_catalog'
      );
    `, [], 'tableCheck');
    
    if (!tableCheck.rows[0].exists) {
      console.log('❌ pg_catalog table does not exist');
      return;
    }
    
    console.log('✅ pg_catalog table exists');
    
    // Get table structure
    const structure: any = await dbPool.query(`
      SELECT column_name, data_type 
      FROM information_schema.columns 
      WHERE table_name = 'pg_catalog'
      ORDER BY ordinal_position;
    `, [], 'structure');
    
    console.log('\n📋 Table structure:');
    structure.rows.forEach((row: any) => {
      console.log(`  ${row.column_name}: ${row.data_type}`);
    });
    
    // Count total records
    const count: any = await dbPool.query('SELECT COUNT(*) FROM pg_catalog', [], 'count');
    console.log(`\n📊 Total records: ${count.rows[0].count}`);
    
    // Sample a few records
    const sample: any = await dbPool.query(`
      SELECT title, authors, categories 
      FROM pg_catalog 
      LIMIT 5
    `, [], 'sample');
    
    console.log('\n📖 Sample records:');
    sample.rows.forEach((row: any, index: number) => {
      console.log(`\n${index + 1}. ${row.title}`);
      console.log(`   Authors: ${JSON.stringify(row.authors)}`);
      console.log(`   Categories: ${JSON.stringify(row.categories)}`);
    });
    
    // Get unique categories
    const categories: any = await dbPool.query(`
      SELECT DISTINCT 
        TRIM(INITCAP(LOWER(unnest(categories)))) as category,
        COUNT(*) as count
      FROM pg_catalog
      WHERE categories IS NOT NULL 
        AND array_length(categories, 1) > 0
        AND TRIM(unnest(categories)) != ''
      GROUP BY TRIM(INITCAP(LOWER(unnest(categories))))
      ORDER BY count DESC, category
      LIMIT 20
    `, [], 'categories');
    
    console.log('\n🏷️  Top 20 categories:');
    categories.rows.forEach((row: any) => {
      console.log(`  ${row.category}: ${row.count} books`);
    });
    
  } catch (error) {
    console.error('❌ Error checking pg_catalog:', error);
  }
}

// Run the script
if (require.main === module) {
  checkPgCatalog();
}

export { checkPgCatalog };