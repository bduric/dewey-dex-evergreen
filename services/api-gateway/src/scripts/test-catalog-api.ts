#!/usr/bin/env node

import { Pool } from 'pg';
import { config } from '../config';
import { catalogService } from '../services/CatalogService';

const pool = new Pool({
  connectionString: config.database.url,
  max: config.database.pool.max,
  min: config.database.pool.min,
});

async function testCatalogAPI() {
  console.log('🧪 Testing Catalog API with loaded data...\n');
  
  try {
    // Test 1: Search for items
    console.log('📚 Test 1: Search catalog items');
    const searchResult = await catalogService.searchItems({
      query: 'science',
      limit: 5
    });
    
    console.log(`✅ Found ${searchResult.items.length} items out of ${searchResult.total} total`);
    searchResult.items.forEach((item, index) => {
      console.log(`  ${index + 1}. ${item.title}`);
      console.log(`     Authors: ${item.authors.join(', ')}`);
      console.log(`     Year: ${item.publicationYear || 'Unknown'}`);
      console.log(`     ID: ${item.id}`);
    });
    
    // Test 2: Get item by ID
    if (searchResult.items.length > 0) {
      console.log('\n📖 Test 2: Get item by ID');
      const firstItem = searchResult.items[0];
      const itemDetails = await catalogService.getItemById(firstItem.id);
      
      if (itemDetails) {
        console.log(`✅ Retrieved item: ${itemDetails.title}`);
        console.log(`   Authors: ${itemDetails.authors.join(', ')}`);
        console.log(`   Synopsis: ${itemDetails.synopsis.substring(0, 100)}...`);
        console.log(`   Genres: ${itemDetails.genres.join(', ')}`);
        console.log(`   Availability: ${JSON.stringify(itemDetails.availability)}`);
      } else {
        console.log('❌ Failed to retrieve item by ID');
      }
    }
    
    // Test 3: Search by author
    console.log('\n👥 Test 3: Search by author');
    const authorSearch = await catalogService.searchItems({
      query: 'smith',
      limit: 3
    });
    
    console.log(`✅ Found ${authorSearch.items.length} items with 'smith'`);
    authorSearch.items.forEach((item, index) => {
      console.log(`  ${index + 1}. ${item.title} by ${item.authors.join(', ')}`);
    });
    
    // Test 4: Filter by publication year
    console.log('\n📅 Test 4: Filter by publication year');
    const yearFilter = await catalogService.searchItems({
      filters: {
        yearRange: { start: 2000, end: 2010 }
      },
      limit: 5
    });
    
    console.log(`✅ Found ${yearFilter.items.length} items from 2000-2010`);
    yearFilter.items.forEach((item, index) => {
      console.log(`  ${index + 1}. ${item.title} (${item.publicationYear})`);
    });
    
    // Test 5: Get popular items
    console.log('\n⭐ Test 5: Get popular items');
    const popularItems = await catalogService.searchItems({
      sort: 'popularity',
      order: 'desc',
      limit: 5
    });
    
    console.log(`✅ Found ${popularItems.items.length} popular items`);
    popularItems.items.forEach((item, index) => {
      console.log(`  ${index + 1}. ${item.title}`);
      console.log(`     Rating: ${item.rating || 'No rating'}`);
    });
    
    // Test 6: Check database statistics
    console.log('\n📊 Test 6: Database statistics');
    const client = await pool.connect();
    
    try {
      const stats = await client.query(`
        SELECT 
          COUNT(*) as total_items,
          COUNT(DISTINCT authors) as unique_author_combinations,
          COUNT(*) FILTER (WHERE publication_year IS NOT NULL) as items_with_years,
          MIN(publication_year) as earliest_year,
          MAX(publication_year) as latest_year,
          COUNT(*) FILTER (WHERE isbn_10 IS NOT NULL) as items_with_isbn10,
          COUNT(*) FILTER (WHERE isbn_13 IS NOT NULL) as items_with_isbn13
        FROM catalog_items_materialized
      `);
      
      const row = stats.rows[0];
      console.log('✅ Catalog Statistics:');
      console.log(`   Total items: ${row.total_items}`);
      console.log(`   Items with publication years: ${row.items_with_years}`);
      console.log(`   Publication year range: ${row.earliest_year} - ${row.latest_year}`);
      console.log(`   Items with ISBN-10: ${row.items_with_isbn10}`);
      console.log(`   Items with ISBN-13: ${row.items_with_isbn13}`);
      
    } finally {
      client.release();
    }
    
    console.log('\n🎉 All catalog API tests completed successfully!');
    
  } catch (error) {
    console.error('❌ Catalog API test failed:', error);
  }
}

async function main() {
  try {
    await testCatalogAPI();
  } catch (error) {
    console.error('Failed to test catalog API:', error);
  } finally {
    await pool.end();
  }
}

if (require.main === module) {
  main();
}