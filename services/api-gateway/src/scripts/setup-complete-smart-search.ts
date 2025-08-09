import { SmartSearchService } from '../services/SmartSearchService';
import { dbPool } from '../utils/dbPool';
import * as fs from 'fs';
import * as path from 'path';

/**
 * Complete setup script for enhanced search with all Option C features
 * This sets up:
 * 1. PostgreSQL full-text search (Enhanced Search)
 * 2. Auto-complete from catalog data (Option C)
 * 3. Typo correction (Option C)
 * 4. Search analytics (Option C)
 */
async function setupCompleteSmartSearch() {
  const smartSearchService = new SmartSearchService();
  
  try {
    console.log('🚀 Setting up Complete Smart Search System...\n');
    
    // Step 1: Set up full-text search
    console.log('📊 Step 1: Setting up PostgreSQL full-text search...');
    const migrationPath = path.join(__dirname, '../migrations/add-fulltext-search.sql');
    const migrationSQL = fs.readFileSync(migrationPath, 'utf8');
    await dbPool.query(migrationSQL);
    console.log('✅ Full-text search indexes created');
    
    // Step 2: Initialize search vectors
    console.log('🔍 Step 2: Initializing full-text search...');
    await smartSearchService.initializeFullTextSearch();
    console.log('✅ Search vectors initialized');
    
    // Step 3: Test enhanced search
    console.log('🧪 Step 3: Testing enhanced search capabilities...');
    const testSearches = ['science fiction', 'stephen king', 'mystery'];
    
    for (const testQuery of testSearches) {
      const results = await smartSearchService.searchItems({ 
        query: testQuery, 
        limit: 3 
      });
      console.log(`   "${testQuery}": ${results.totalCount} results found`);
    }
    
    // Step 4: Test auto-complete
    console.log('💡 Step 4: Testing auto-complete suggestions...');
    const autoCompleteTest = await smartSearchService.getAutoCompleteSuggestions('harr', 5);
    console.log(`   Auto-complete for "harr": ${autoCompleteTest.titles.length} titles, ${autoCompleteTest.authors.length} authors`);
    
    // Step 5: Test typo correction
    console.log('🔧 Step 5: Testing typo correction...');
    const typoTest = await smartSearchService.correctTypos('stephen knig');
    if (typoTest.correctedQuery) {
      console.log(`   Typo correction: "stephen knig" → "${typoTest.correctedQuery}" (confidence: ${typoTest.confidence.toFixed(2)})`);
    } else {
      console.log('   Typo correction: No corrections needed for test query');
    }
    
    // Step 6: Test smart search with analytics
    console.log('📈 Step 6: Testing smart search with analytics...');
    const smartResults = await smartSearchService.smartSearch({
      query: 'fantasy books',
      limit: 5,
      userId: 'test-user',
      enableAnalytics: true,
      enableTypoCorrection: true
    });
    console.log(`   Smart search: ${smartResults.totalCount} results with metadata`);
    
    // Step 7: Show analytics
    console.log('📊 Step 7: Checking search analytics...');
    const insights = await smartSearchService.getSearchInsights(1); // Last 1 day
    console.log(`   Analytics: ${insights.totalSearches} searches, ${insights.uniqueQueries} unique queries`);
    
    console.log('\n🎉 Complete Smart Search Setup Successful!\n');
    
    console.log('🌟 Your search now includes:');
    console.log('   ✅ Enhanced Search Features:');
    console.log('      • Full-text search with ranking');
    console.log('      • Fuzzy matching (sci-fi → science fiction)');
    console.log('      • Word stemming (run → running, runs)');
    console.log('      • Synonym expansion');
    console.log('      • Performance optimized with GIN indexes');
    console.log('');
    console.log('   ✅ Option C Smart Features:');
    console.log('      • Auto-complete from real catalog data');
    console.log('      • Typo correction with confidence scoring');
    console.log('      • Search analytics and insights');
    console.log('      • Popular searches tracking');
    console.log('      • Real-time suggestions');
    console.log('');
    console.log('📋 Next Steps:');
    console.log('   1. Update your routes to include smartSearchRoutes');
    console.log('   2. Replace SearchBar with SmartSearchBar component');
    console.log('   3. Users will immediately see improved search quality!');
    
  } catch (error) {
    console.error('❌ Setup failed:', error);
    throw error;
  } finally {
    // Don't close the pool in setup scripts as it might be used elsewhere
    // await dbPool.close();
  }
}

// Run the setup if this script is executed directly
if (require.main === module) {
  setupCompleteSmartSearch()
    .then(() => {
      console.log('\n🚀 Setup complete! Your search is now incredibly powerful.');
      process.exit(0);
    })
    .catch((error) => {
      console.error('Setup failed:', error);
      process.exit(1);
    });
}

export { setupCompleteSmartSearch };