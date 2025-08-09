// src/hooks/useContentRows.ts
import { useEffect, useMemo, useRef } from "react";
import { useDispatch, useSelector } from "react-redux";
import { AppDispatch, RootState } from "../store";
import { fetchNewArrivals } from "../store/slices/catalogSlice";
import {
  fetchForYouRecommendations,
  fetchTopTitlesRecommendations,
  fetchCategoryRecommendations,
} from "../store/slices/recommendationsSlice";
import { isCacheValid, initializeSession } from "../utils/cacheUtils";

interface UseContentRowsOptions {
  includeForYou?: boolean;
  includeNewArrivals?: boolean;
  includeTopTitles?: boolean;
  categories?: string[];
}

/**
 * Custom hook to fetch and manage content row data (simplified without caching)
 */
export const useContentRows = (options: UseContentRowsOptions = {}) => {
  const {
    includeForYou = true,
    includeNewArrivals = true,
    includeTopTitles = true,
  } = options;

  // Use useMemo to create a stable reference for the categories array
  const stableCategories = useMemo(
    () => options.categories || [],
    [options.categories]
  );

  const dispatch = useDispatch<AppDispatch>();

  // Get data from Redux store
  const { isAuthenticated } = useSelector((state: RootState) => state.auth);
  const catalogState = useSelector((state: RootState) => state.catalog);
  const recommendationsState = useSelector(
    (state: RootState) => state.recommendations
  );

  // Extract data for easier access
  const {
    newArrivals,
    loading: catalogLoading,
    error: catalogError,
  } = catalogState;
  const {
    forYou,
    topTitles,
    byCategory,
    loading: recommendationsLoading,
    error: recommendationsError,
  } = recommendationsState;

  // Check if we have data already
  const hasNewArrivals = newArrivals && newArrivals.length > 0;
  const hasTopTitles = topTitles && topTitles.length > 0;
  const hasForYou = forYou && forYou.length > 0;

  // Initialize session once using useMemo
  const sessionId = useMemo(() => initializeSession(), []);

  // Use refs to track if we've already initiated fetches (prevents infinite loops)
  const newArrivalsFetched = useRef(false);
  const topTitlesFetched = useRef(false);
  const forYouFetched = useRef(false);

  // Optimized data fetching
  useEffect(() => {
    // Removed debug logging for better performance

    // Fetch data only once per component mount - cache is handled in Redux actions
    if (
      includeNewArrivals &&
      !newArrivalsFetched.current &&
      catalogLoading !== true
    ) {
      newArrivalsFetched.current = true;
      dispatch(fetchNewArrivals());
    }

    if (
      includeTopTitles &&
      !topTitlesFetched.current &&
      recommendationsLoading !== true
    ) {
      topTitlesFetched.current = true;
      dispatch(fetchTopTitlesRecommendations());
    }

    if (
      includeForYou &&
      isAuthenticated &&
      !forYouFetched.current &&
      recommendationsLoading !== true
    ) {
      forYouFetched.current = true;
      // Add error handling for authentication issues
      dispatch(fetchForYouRecommendations()).catch((error) => {
        console.warn('Failed to fetch for-you recommendations:', error);
        // Continue without for-you recommendations
      });
    }

    // Fetch category-specific recommendations if needed
    console.log('🔍 Checking categories for fetching:', stableCategories);
    console.log('📊 Current byCategory state:', byCategory);
    console.log('⏳ recommendationsLoading:', recommendationsLoading);
    
    // Check existing categories in byCategory state that have fewer than 20 items
    Object.keys(byCategory).forEach((category) => {
      const hasEnoughData = byCategory[category] && byCategory[category].length >= 20;
      console.log(`📚 Existing category "${category}": length=${byCategory[category]?.length || 0}, hasEnoughData=${hasEnoughData}`);
      
      if (
        category &&
        !recommendationsLoading &&
        !hasEnoughData
      ) {
        console.log(`🚀 Re-fetching recommendations for existing category: ${category}`);
        dispatch(fetchCategoryRecommendations(category));
      }
    });
    
    // Also fetch for new categories from stableCategories
    stableCategories.forEach((category) => {
      const hasData = byCategory[category] && byCategory[category].length > 0;
      console.log(`📚 New category "${category}": hasData=${hasData}, length=${byCategory[category]?.length || 0}`);
      
      if (
        category &&
        !recommendationsLoading &&
        (!byCategory[category] || byCategory[category].length < 20)
      ) {
        console.log(`🚀 Fetching recommendations for new category: ${category}`);
        dispatch(fetchCategoryRecommendations(category));
      } else {
        console.log(`⏭️ Skipping category "${category}": loading=${recommendationsLoading}, hasData=${hasData}`);
      }
    });
  }, [
    dispatch,
    isAuthenticated,
    includeForYou,
    includeNewArrivals,
    includeTopTitles,
    stableCategories,
    byCategory,
    hasNewArrivals,
    hasTopTitles,
    hasForYou,
    catalogLoading,
    recommendationsLoading,
  ]);

  return {
    newArrivals,
    forYou,
    topTitles,
    byCategory,
    catalogLoading,
    catalogError,
    recommendationsLoading,
    recommendationsError,
    isAuthenticated,
  };
};
