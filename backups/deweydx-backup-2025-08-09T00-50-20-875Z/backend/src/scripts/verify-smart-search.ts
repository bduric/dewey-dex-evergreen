import { SmartSearchService } from '../services/SmartSearchService';

/**
 * Quick verification script to test smart search features
 * Run this after setup to ensure everything is working
 */
async function verifySmartSearch() {
  const smartSearch = new SmartSearchService();
  
  console.log('🔍 Verifying Smart Search Setup...\n');
  
  try {
    // Test 1: Basic enhanced search
    console.log('1️⃣ Testing enhanced search...');
    const searchResults = await smartSearch.searchItems({
      query: 'science fiction',
      limit: 3
    });
    console.log(`   ✅ Found ${searchResults.totalCount} science fiction books`);
    
    // Test 2: Auto-complete suggestions
    console.log('2️⃣ Testing auto-complete...');
    const suggestions = await smartSearch.getAutoCompleteSuggestions('harr', 5);
    console.log(`   ✅ Auto-complete suggestions: ${suggestions.titles.length} titles, ${suggestions.authors.length} authors`);
    if (suggestions.titles.length > 0) {
      console.log(`   📚 Sample titles: ${suggestions.titles.slice(0, 2).join(', ')}`);
    }
    
    // Test 3: Typo correction
    console.log('3️⃣ Testing typo correction...');
    const typoTest = await smartSearch.correctTypos('stephen knig');
    if (typoTest.correctedQuery) {
      console.log(`   ✅ Typo correction: "stephen knig" → "${typoTest.correctedQuery}"`);
    } else {
      console.log('   ℹ️ No typo correction needed (or no similar terms found)');
    }
    
    // Test 4: Smart search with all features
    console.log('4️⃣ Testing complete smart search...');
    const smartResults = await smartSearch.smartSearch({
      query: 'fantasy adventure',
      limit: 3,
      userId: 'test-user',
      enableAnalytics: true,
      enableTypoCorrection: true
    });
    console.log(`   ✅ Smart search: ${smartResults.totalCount} results with metadata`);
    console.log(`   📊 Features enabled: ${Object.keys(smartResults.searchMetadata.searchFeatures).join(', ')}`);
    
    // Test 5: Analytics
    console.log('5️⃣ Testing search analytics...');
    const insights = await smartSearch.getSearchInsights(1);
    console.log(`   ✅ Analytics: ${insights.totalSearches} total searches recorded`);
    
    console.log('\n🎉 Smart Search Verification Complete!');
    console.log('\n✨ Your search system now includes:');
    console.log('   • Enhanced full-text search with ranking');
    console.log('   • Real-time auto-complete from catalog data');
    console.log('   • Intelligent typo correction');
    console.log('   • Search analytics and insights');
    console.log('   • Performance optimized with indexes');
    
    console.log('\n🚀 Ready to use! Users will see dramatically improved search quality.');
    
  } catch (error) {
    console.error('❌ Verification failed:', error);
    console.log('\n🔧 Troubleshooting:');
    console.log('   1. Make sure you ran: npm run setup-smart-search');
    console.log('   2. Check that your database is running');
    console.log('   3. Verify pg_trgm extension is installed');
    throw error;
  }
}

// Run verification if this script is executed directly
if (require.main === module) {
  verifySmartSearch()
    .then(() => {
      // Don't close the pool in scripts as it might be used elsewhere
      process.exit(0);
    })
    .catch((error) => {
      console.error('Verification failed:', error);
      process.exit(1);
    });
}

export { verifySmartSearch };