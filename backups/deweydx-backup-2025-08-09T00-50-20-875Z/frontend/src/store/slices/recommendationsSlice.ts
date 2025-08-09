import { createSlice, PayloadAction, createAsyncThunk } from '@reduxjs/toolkit';
import { CatalogItem } from '../../types/shared';
import { RecommendationsState } from '../types';
import { api } from '../../services/api';

export const fetchForYouRecommendations = createAsyncThunk(
  'recommendations/fetchForYou',
  async (_, { rejectWithValue }) => {
    try {
      const response = await api.recommendations.getForYou();
      return response.items || response.data?.items || [];
    } catch (error: any) {
      // Handle authentication errors gracefully
      if (error.status === 401 || error.status === 403) {
        console.log('User not authenticated for personalized recommendations');
        return []; // Return empty array instead of rejecting
      }
      console.error('Error fetching for-you recommendations:', error);
      return rejectWithValue(error.error?.message || 'Failed to fetch recommendations');
    }
  }
);

export const fetchTopTitlesRecommendations = createAsyncThunk(
  'recommendations/fetchTopTitles',
  async (_, { rejectWithValue }) => {
    try {
      // Check cache first
      const { navigationCache } = await import('../../utils/navigationCache');
      const cached = navigationCache.get('topTitles');
      if (cached) {
        return cached;
      }

      const response = await api.recommendations.getTopTitles(20);
      const items = response.items || response.data?.items || [];
      // Cache the result
      navigationCache.set('topTitles', items, 15); // 15 minutes
      
      return items;
    } catch (error: any) {
      // Log error for debugging API issues
      console.error('Error fetching top titles recommendations:', error);
      return rejectWithValue(error.error?.message || 'Failed to fetch top titles');
    }
  }
);

export const fetchCategoryRecommendations = createAsyncThunk(
  'recommendations/fetchByCategory',
  async (category: string, { rejectWithValue }) => {
    try {
      const response = await api.recommendations.getByCategory(category, 20);
      // For category, you return an object containing the category and its items
      const items = response.items || response.data?.items || [];
      return { category, items };
    } catch (error: any) {
      // Log error for debugging API issues
      console.error(`Error fetching category (${category}) recommendations:`, error);
      return rejectWithValue({
        category,
        error: error.error?.message || 'Failed to fetch category recommendations'
      });
    }
  }
);

export const fetchCategoryRecommendationsPaginated = createAsyncThunk(
  'recommendations/fetchByCategoryPaginated',
  async ({ category, limit = 50, offset = 0 }: { category: string; limit?: number; offset?: number }, { rejectWithValue }) => {
    try {
      const response = await api.recommendations.getByCategory(category, limit, offset);
      const items = response.items || response.data?.items || [];
      return { category, items, offset, hasMore: items.length === limit };
    } catch (error: any) {
      console.error(`Error fetching paginated category (${category}) recommendations:`, error);
      return rejectWithValue({
        category,
        error: error.error?.message || 'Failed to fetch category recommendations'
      });
    }
  }
);

export const fetchSimilarRecommendations = createAsyncThunk(
  'recommendations/fetchSimilar',
  async (itemId: string, { rejectWithValue }) => {
    try {
      const response = await api.recommendations.getSimilar(itemId);
      // Ensure you are returning the 'items' array from the response data
      return response.items || response.data?.items || [];
    } catch (error: any) {
      // Log error for debugging API issues
      console.error(`Error fetching similar recommendations for item ${itemId}:`, error);
      return rejectWithValue(error.error?.message || 'Failed to fetch similar items');
    }
  }
);

// Initial state (ensures arrays are initialized and loading is false by default)
const initialState: RecommendationsState = {
  forYou: [],
  similar: [],
  topTitles: [],
  byCategory: {},
  categoryPagination: {},
  loading: false,
  error: null,
  lastFetched: null,
  cacheExpiry: 15 * 60 * 1000, // 15 minutes
  sessionId: null,
};


// Create the slice
const recommendationsSlice = createSlice({
  name: 'recommendations',
  initialState,
  reducers: {
    clearRecommendations: (state) => {
      state.forYou = [];
      state.similar = [];
      state.topTitles = [];
      state.byCategory = {};
      state.error = null;
      // Note: Not resetting loading here as it's usually handled by thunks
    },
    updateItemAvailability: (state, action: PayloadAction<{ itemId: string; availability: any }>) => {
      const { itemId, availability } = action.payload;
      console.log(`🔄 Updating availability in recommendations for item ${itemId}:`, availability);
      
      // Update in forYou recommendations
      const forYouItem = state.forYou.find(item => item.id === itemId);
      if (forYouItem) {
        console.log(`✅ Updated item in forYou: ${itemId}`);
        forYouItem.availability = availability;
      }
      
      // Update in topTitles recommendations
      const topTitleItem = state.topTitles.find(item => item.id === itemId);
      if (topTitleItem) {
        console.log(`✅ Updated item in topTitles: ${itemId}`);
        topTitleItem.availability = availability;
      }
      
      // Update in category recommendations
      let updatedCategories: string[] = [];
      Object.keys(state.byCategory).forEach(category => {
        const categoryItem = state.byCategory[category].find(item => item.id === itemId);
        if (categoryItem) {
          console.log(`✅ Updated item in category ${category}: ${itemId} - old availability:`, categoryItem.availability, 'new:', availability);
          categoryItem.availability = availability;
          updatedCategories.push(category);
        }
      });
      
      if (updatedCategories.length === 0) {
        console.log(`⚠️ Item ${itemId} not found in any category. Available categories:`, Object.keys(state.byCategory));
        // Log Fiction category items for debugging
        if (state.byCategory['Fiction']) {
          console.log('Fiction items:', state.byCategory['Fiction'].slice(0, 5).map(item => ({ 
            id: item.id, 
            title: item.title, 
            availability: item.availability 
          })));
        }
      } else {
        console.log(`✅ Updated item ${itemId} in categories:`, updatedCategories);
      }
    },
    invalidateCategory: (state, action: PayloadAction<string>) => {
      const category = action.payload;
      if (state.byCategory[category]) {
        // Clear the category to force refetch
        delete state.byCategory[category];
      }
    },
    clearCategoryPagination: (state, action: PayloadAction<string>) => {
      const category = action.payload;
      if (state.categoryPagination && state.categoryPagination[category]) {
        delete state.categoryPagination[category];
      }
    },
  },
  extraReducers: (builder) => {
    // For You recommendations
    builder
      .addCase(fetchForYouRecommendations.pending, (state) => {
        state.loading = true; // Set loading to true when pending
        state.error = null;
      })
      .addCase(fetchForYouRecommendations.fulfilled, (state, action: PayloadAction<CatalogItem[]>) => {
        state.loading = false;
        state.forYou = action.payload;
        state.lastFetched = new Date().toISOString();
        state.sessionId = sessionStorage.getItem('dewey_session_id');
      })
      .addCase(fetchForYouRecommendations.rejected, (state, action) => {
        state.loading = false; // Set loading to false on failure
        state.error = action.payload as string;
      });

    // Top Titles recommendations
    builder
      .addCase(fetchTopTitlesRecommendations.pending, (state) => {
        state.loading = true; // Set loading to true when pending
        state.error = null;
      })
      .addCase(fetchTopTitlesRecommendations.fulfilled, (state, action: PayloadAction<CatalogItem[]>) => {
        console.log("✅ Top titles loaded:", action.payload.length, "items");
        state.loading = false;
        state.topTitles = action.payload;
        state.lastFetched = new Date().toISOString();
        state.sessionId = sessionStorage.getItem('dewey_session_id');
      })
      .addCase(fetchTopTitlesRecommendations.rejected, (state, action) => {
        state.loading = false; // Set loading to false on failure
        state.error = action.payload as string;
      });

    // Category recommendations
    builder
      .addCase(fetchCategoryRecommendations.pending, (state) => {
        state.loading = true; // Set loading to true when pending
        state.error = null;
      })
      .addCase(fetchCategoryRecommendations.fulfilled, (state, action: PayloadAction<{ category: string; items: CatalogItem[] }>) => {
        console.log(`✅ Category "${action.payload.category}" loaded: ${action.payload.items.length} items`);
        state.loading = false;
        state.byCategory = {
          ...state.byCategory,
          [action.payload.category]: action.payload.items
        };
        state.lastFetched = new Date().toISOString();
        state.sessionId = sessionStorage.getItem('dewey_session_id');
      })
      .addCase(fetchCategoryRecommendations.rejected, (state, action) => {
        state.loading = false; // Set loading to false on failure
        state.error = (action.payload as { error: string }).error;
      })
      
      // Paginated category recommendations
      .addCase(fetchCategoryRecommendationsPaginated.pending, (state, action) => {
        const category = action.meta.arg.category;
        if (!state.categoryPagination) {
          state.categoryPagination = {};
        }
        if (!state.categoryPagination[category]) {
          state.categoryPagination[category] = {
            items: [],
            offset: 0,
            hasMore: true,
            loading: false
          };
        }
        state.categoryPagination[category].loading = true;
        state.error = null;
      })
      .addCase(fetchCategoryRecommendationsPaginated.fulfilled, (state, action: PayloadAction<{ category: string; items: CatalogItem[]; offset: number; hasMore: boolean }>) => {
        const { category, items, offset, hasMore } = action.payload;
        
        if (!state.categoryPagination) {
          state.categoryPagination = {};
        }
        if (!state.categoryPagination[category]) {
          state.categoryPagination[category] = {
            items: [],
            offset: 0,
            hasMore: true,
            loading: false
          };
        }
        
        // If offset is 0, replace items (new search), otherwise append (load more)
        if (offset === 0) {
          state.categoryPagination[category].items = items;
        } else {
          state.categoryPagination[category].items = [
            ...state.categoryPagination[category].items,
            ...items
          ];
        }
        
        state.categoryPagination[category].offset = offset + items.length;
        state.categoryPagination[category].hasMore = hasMore;
        state.categoryPagination[category].loading = false;
        state.lastFetched = new Date().toISOString();
      })
      .addCase(fetchCategoryRecommendationsPaginated.rejected, (state, action) => {
        const category = action.meta.arg.category;
        if (state.categoryPagination && state.categoryPagination[category]) {
          state.categoryPagination[category].loading = false;
        }
        state.error = (action.payload as { error: string }).error;
      });

    // Similar recommendations
    builder
      .addCase(fetchSimilarRecommendations.pending, (state) => {
        state.loading = true; // Set loading to true when pending
        state.error = null;
      })
      .addCase(fetchSimilarRecommendations.fulfilled, (state, action: PayloadAction<CatalogItem[]>) => {
        state.loading = false;
        state.similar = action.payload;
        state.lastFetched = new Date().toISOString();
        state.sessionId = sessionStorage.getItem('dewey_session_id');
      })
      .addCase(fetchSimilarRecommendations.rejected, (state, action) => {
        state.loading = false; // Set loading to false on failure
        state.error = action.payload as string;
      });
  },
});

// Export actions and reducer
export const { 
  clearRecommendations, 
  updateItemAvailability, 
  invalidateCategory, 
  clearCategoryPagination 
} = recommendationsSlice.actions;
export default recommendationsSlice.reducer;