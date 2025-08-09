import React, { useEffect, useState, useMemo } from 'react';
import { useLocation, useSearchParams } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { AppDispatch, RootState } from '../store';
import { fetchCategoryRecommendations } from '../store/slices/recommendationsSlice';
import { fetchCategories, forceRefreshCategories } from '../store/slices/categoriesSlice';
import { useContentRows } from '../hooks/useContentRows';
import { api } from '../services/api';
import { CatalogItem } from '../types/shared';
import ContentRow from '../components/browse/ContentRow';
import CategoryNav from '../components/browse/CategoryNav';
import FeaturedContent from '../components/browse/FeaturedContent';
import SmartSearchBar from '../components/browse/SmartSearchBar';
import CategoryView from '../components/browse/CategoryView';
import SearchResultsView from '../components/browse/SearchResultsView';
import BackToTop from '../components/ui/BackToTop';
import LoadingSpinner from '../components/ui/LoadingSpinner';
import './HomePage.css';
import LoadingScreen from '../components/ui/LoadingScreen';

const HomePage: React.FC = React.memo(() => {
  const dispatch = useDispatch<AppDispatch>();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const [selectedCategory, setSelectedCategory] = useState<string>('');
  
  // Search state
  const [searchResults, setSearchResults] = useState<CatalogItem[]>([]);
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  
  // Get user data from Redux store
  const { user, isAuthenticated } = useSelector((state: RootState) => state.auth);
  const { categories } = useSelector((state: RootState) => state.categories);
  
  // Get available categories from the categories slice
  const availableCategories = useMemo(() => {
    return categories || [];
  }, [categories]);
  
  // Use our custom hook to get content row data
  const {
    newArrivals,
    forYou,
    topTitles,
    byCategory,
    catalogLoading,
    catalogError,
    recommendationsLoading,
    recommendationsError
  } = useContentRows({
    categories: availableCategories
  });

  // Get search query from URL parameters
  const urlSearchQuery = searchParams.get('search');
  
  // Removed debug logging for better performance
  
  // Select a featured item from top titles or new arrivals
  const featuredItem = useMemo(() => {
    if (topTitles && topTitles.length > 0) {
      return topTitles[0]; // Use the first top title as featured
    } else if (newArrivals && newArrivals.length > 0) {
      return newArrivals[0]; // Fallback to first new arrival
    }
    return null;
  }, [topTitles, newArrivals]);
  
  // Effect to handle search when URL parameters change
  useEffect(() => {
    if (urlSearchQuery && urlSearchQuery.trim()) {
      const trimmedQuery = urlSearchQuery.trim();
      setSearchQuery(trimmedQuery);
      performSearch(trimmedQuery);
    } else {
      // Clear search results if no search query
      setSearchResults([]);
      setSearchQuery('');
      setSearchError(null);
      setSearchLoading(false);
    }
  }, [urlSearchQuery]);

  // Function to perform smart catalog search
  const performSearch = async (query: string) => {
    if (!query.trim()) return;

    setSearchLoading(true);
    setSearchError(null);

    try {
      // Use smart search with enhanced features
      const response = await api.search.smart({
        query,
        limit: 20,
        offset: 0,
        enableTypoCorrection: true,
        enableAnalytics: true
      });

      // The smart search API returns data directly, not wrapped in response.data
      const searchData = response.data || response;
      const items = searchData.items || [];
      
      // Log successful typo corrections for user feedback
      if (searchData.searchMetadata?.typoCorrection?.correctedQuery) {
        const original = searchData.searchMetadata.originalQuery;
        const corrected = searchData.searchMetadata.typoCorrection.correctedQuery;
        if (original !== corrected) {
          console.log(`🔍 Smart search corrected "${original}" to "${corrected}"`);
        }
      }
      
      setSearchResults(items);
      
      if (items.length === 0) {
        // Check if there was a typo correction suggestion
        const originalQuery = searchData.searchMetadata?.originalQuery || query;
        const correctedQuery = searchData.searchMetadata?.actualSearchQuery;
        
        let errorMessage = `No results found for "${originalQuery}".`;
        if (correctedQuery && correctedQuery !== originalQuery) {
          errorMessage += ` We searched for "${correctedQuery}" instead.`;
        }
        errorMessage += ' Try different keywords or browse our recommendations below.';
        
        setSearchError(errorMessage);
      } else {
        // Show success message if typo was corrected
        const originalQuery = searchData.searchMetadata?.originalQuery || query;
        const correctedQuery = searchData.searchMetadata?.actualSearchQuery;
        
        if (correctedQuery && correctedQuery !== originalQuery) {
          console.log(`Smart search: corrected "${originalQuery}" to "${correctedQuery}" and found ${items.length} results`);
        }
      }
    } catch (error: any) {
      console.error('Smart search error:', error);
      
      // Fallback to basic search if smart search fails
      try {
        console.log('Falling back to basic search...');
        const fallbackResponse = await api.catalog.search(query, {
          limit: 20,
          offset: 0
        });
        
        setSearchResults(fallbackResponse.data?.items || fallbackResponse.items || []);
        
        if ((fallbackResponse.data?.items || fallbackResponse.items || []).length === 0) {
          setSearchError(`No results found for "${query}". Try different keywords or browse our recommendations below.`);
        }
      } catch (fallbackError: any) {
        console.error('Fallback search also failed:', fallbackError);
        setSearchError('Failed to search catalog. Please try again.');
        setSearchResults([]);
      }
    } finally {
      setSearchLoading(false);
    }
  };

  // Handle search from search bar
  const handleSearch = (query: string) => {
    if (query.trim()) {
      setSearchParams({ search: query.trim() });
    } else {
      setSearchParams({});
    }
  };

  // Handle clearing search
  const handleClearSearch = () => {
    setSearchParams({});
  };

  // Fetch categories on component mount - always fetch fresh
  useEffect(() => {
    dispatch(forceRefreshCategories());
    const timer = setTimeout(() => {
      dispatch(fetchCategories());
    }, 100); // 100ms delay
    
    return () => clearTimeout(timer);
  }, [dispatch]);





  // Extract category from URL if present (optimized to prevent unnecessary fetches)
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const category = params.get('category') || '';
    
    // Only update if category actually changed
    if (category !== selectedCategory) {
      setSelectedCategory(category);
      
      if (category) {
        dispatch(fetchCategoryRecommendations(category));
      }
    }
  }, [location.search, dispatch, selectedCategory]);

  // Handle category selection with toggle functionality
  const handleCategorySelect = (category: string) => {
    // Toggle: if same category is clicked, clear selection
    if (category === selectedCategory) {
      setSelectedCategory('');
      setSearchParams({}); // Clear URL params
    } else {
      setSelectedCategory(category);
      if (category) {
        setSearchParams({ category });
        dispatch(fetchCategoryRecommendations(category));
      } else {
        setSearchParams({});
      }
    }
  };

  // Show loading screen when loading data
  const isLoading = catalogLoading || recommendationsLoading;
  const showingSearchResults = urlSearchQuery && urlSearchQuery.trim();


  
  return (
    <div className="min-h-screen bg-black text-white">
      <LoadingScreen isLoading={isLoading} />
      {/* Header */}
      <header className="bg-gray-900 py-4">
        <div className="container mx-auto px-4">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
            <h1 className="text-3xl font-bold text-red-600">DeweyDex</h1>
            <div className="w-full md:w-1/2 lg:w-1/3">
              <SmartSearchBar 
                onSearch={handleSearch} 
                onClear={handleClearSearch}
                initialValue={urlSearchQuery || ''}
                enableSmartFeatures={true}
              />
            </div>
          </div>
        </div>
      </header>
      
      {/* Category Navigation */}
      <CategoryNav onCategorySelect={handleCategorySelect} />
      
      {/* Main Content */}
      <main className="container mx-auto px-4 py-8">
        {/* Search Results View - Full page search display */}
        {showingSearchResults && (
          <SearchResultsView
            query={searchQuery}
            results={searchResults}
            loading={searchLoading}
            error={searchError}
            onClear={handleClearSearch}
          />
        )}

        {/* Category View - Full page category display */}
        {!showingSearchResults && selectedCategory && (
          <CategoryView 
            category={selectedCategory} 
            onClose={() => handleCategorySelect('')}
          />
        )}

        {/* Welcome Message - Hidden when showing search results or category view */}
        {!showingSearchResults && !selectedCategory && (
          <div className="mb-8">
            <h2 className="text-3xl font-bold mb-2">
              {isAuthenticated ? `Welcome back, ${user?.name || 'Reader'}` : 'Welcome to DeweyDex'}
            </h2>
            <p className="text-gray-400">
              {isAuthenticated 
                ? 'Continue exploring your next great read.' 
                : 'Discover your next favorite book in our collection.'}
            </p>
          </div>
        )}
        
        {/* Content Rows - Hidden when showing search results or category view */}
        {!showingSearchResults && !selectedCategory && (
          <>
            {/* Featured Content */}
            <FeaturedContent 
              item={featuredItem} 
              loading={catalogLoading || recommendationsLoading || !featuredItem} 
              error={catalogError || recommendationsError} 
            />
            
            {/* Content Rows */}
            {/* New Arrivals */}
            <ContentRow 
              title="New Arrivals" 
              items={newArrivals || []} 
              loading={catalogLoading || !newArrivals?.length} 
              error={catalogError} 
            />
            
            {/* For You - Only shown if user is authenticated */}
            {isAuthenticated && (
              <ContentRow 
                title="Recommended For You" 
                items={forYou || []} 
                loading={recommendationsLoading || !forYou?.length} 
                error={recommendationsError} 
              />
            )}
            
            {/* Top Titles */}
            <ContentRow 
              title="Top Titles" 
              items={topTitles?.slice(1) || []} // Skip the first item as it's used in featured content
              loading={recommendationsLoading || !topTitles?.length} 
              error={recommendationsError} 
            />
            
            {/* Category-specific content */}
            {selectedCategory === '' ? (
              // When 'All' is selected, show available categories
              Object.entries(byCategory).map(([category, items]) => (
                items && items.length > 0 && (
                  <ContentRow 
                    key={category}
                    title={`${category} Titles`} 
                    items={items} 
                    loading={recommendationsLoading || !items.length} 
                    error={recommendationsError} 
                  />
                )
              ))
            ) : (
              // When a specific category is selected, show only that category
              byCategory[selectedCategory] && (
                <ContentRow 
                  title={`${selectedCategory} Titles`} 
                  items={byCategory[selectedCategory] || []} 
                  loading={recommendationsLoading || !(byCategory[selectedCategory] && byCategory[selectedCategory].length)} 
                  error={recommendationsError} 
                />
              )
            )}
          </>
        )}
      </main>
      
      {/* Footer */}
      <footer className="bg-gray-900 py-6 mt-12">
        <div className="container mx-auto px-4">
          <div className="flex flex-col md:flex-row justify-between items-center">
            <div className="mb-4 md:mb-0">
              <div className="flex items-center gap-2 mb-1">
                <img 
                  src="/logo.png" 
                  alt="DeweyDex Logo" 
                  className="h-6 w-6 object-contain"
                />
                <h3 className="text-xl font-bold text-red-600">DeweyDex</h3>
              </div>
              <p className="text-gray-400 text-sm">Your digital library companion</p>
            </div>
            <div className="flex space-x-6">
              <a href="#" className="text-gray-400 hover:text-white transition-colors">About</a>
              <a href="#" className="text-gray-400 hover:text-white transition-colors">Help</a>
              <a href="#" className="text-gray-400 hover:text-white transition-colors">Terms</a>
              <a href="#" className="text-gray-400 hover:text-white transition-colors">Privacy</a>
            </div>
          </div>
          <div className="mt-6 border-t border-gray-800 pt-6 text-center text-gray-500 text-sm">
            &copy; {new Date().getFullYear()} DeweyDex Library System. All rights reserved.
          </div>
        </div>
      </footer>
      
      {/* Back to Top Button */}
      <BackToTop />
    </div>
  );
});

HomePage.displayName = 'HomePage';

export default HomePage;