#!/usr/bin/env node

import { CatalogDatabaseService } from '../services/CatalogDatabaseService';

/**
 * Script to test categories loading
 */
async function testCategories() {
  try {
    console.log('🧪 Testing categories loading...\n');
    
    const catalogDb = new CatalogDatabaseService();
    
    // Test categories
    console.log('📋 Testing getCategories...');
    const categories = await catalogDb.getCategories();
    console.log('Categories found:', categories.length);
    console.log('First 10 categories:', categories.slice(0, 10));
    
    // Test getting items by first category
    if (categories.length > 0) {
      const firstCategory = categories[0];
      console.log(`\n📚 Testing getItemsByCategory for "${firstCategory}"...`);
      const items = await catalogDb.getItemsByCategory(firstCategory, 5);
      console.log(`Found ${items.length} items for category "${firstCategory}"`);
      
      if (items.length > 0) {
        console.log('First item:', {
          id: items[0].id,
          title: items[0].title,
          authors: items[0].authors,
          genres: items[0].genres
        });
      }
    }
    
    // Test new arrivals
    console.log('\n🆕 Testing getNewArrivals...');
    const newArrivals = await catalogDb.getNewArrivals(5);
    console.log(`Found ${newArrivals.length} new arrivals`);
    
    if (newArrivals.length > 0) {
      console.log('First new arrival:', {
        id: newArrivals[0].id,
        title: newArrivals[0].title,
        authors: newArrivals[0].authors,
        genres: newArrivals[0].genres
      });
    }
    
  } catch (error) {
    console.error('❌ Error testing categories:', error);
  }
}

// Run the script
if (require.main === module) {
  testCategories();
}

export { testCategories };