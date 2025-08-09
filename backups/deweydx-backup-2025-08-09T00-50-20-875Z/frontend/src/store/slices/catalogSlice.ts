import { createSlice, PayloadAction, createAsyncThunk } from '@reduxjs/toolkit';
import { CatalogItem } from '../../types/shared';
import { PaginatedResponse } from '../../types/api';
import { CatalogState } from '../types';
import { api } from '../../services/api';

// Async thunks for catalog operations
export const fetchNewArrivals = createAsyncThunk(
  'catalog/fetchNewArrivals',
  async (_, { rejectWithValue }) => {
    try {
      // Check cache first
      const { navigationCache } = await import('../../utils/navigationCache');
      const cached = navigationCache.get('newArrivals');
      if (cached) {
        console.log('🚀 Using cached new arrivals');
        return cached;
      }

      console.log('⏱️ Fetching new arrivals from API...');
      console.time('API: fetchNewArrivals');
      const response = await api.catalog.getNewArrivals(20);
      console.timeEnd('API: fetchNewArrivals');
      console.log('New arrivals response:', response);
      console.log('New arrivals response data:', response.data);
      console.log('Response has items property:', 'items' in (response || {}));
      console.log('Response.data has items property:', 'items' in (response.data || {}));
      console.log('Direct response.items:', response.items);
      console.log('Response.data.items:', response.data?.items);
      
      // Extract items from response - be more flexible with the format
      let items = [];
      
      // Try different possible response structures
      // The backend returns { items: [...] } directly
      if (response.items && Array.isArray(response.items)) {
        items = response.items;
        console.log('✅ Found items in response.items');
      } else if (response.data?.items && Array.isArray(response.data.items)) {
        items = response.data.items;
        console.log('✅ Found items in response.data.items');
      } else if (Array.isArray(response.data)) {
        items = response.data;
        console.log('✅ Found items in response.data (array)');
      } else if (Array.isArray(response)) {
        items = response;
        console.log('✅ Found items in response (array)');
      } else {
        console.warn('⚠️ Unexpected response format, using empty array');
        console.log('Response structure:', JSON.stringify(response, null, 2));
        items = [];
      }
      
      // Ensure items is an array
      if (!Array.isArray(items)) {
        console.warn('⚠️ Items is not an array, converting to array');
        items = [];
      }
      
      console.log('Processed new arrivals items:', items);
      
      // Cache the result
      navigationCache.set('newArrivals', items, 15); // 15 minutes
      
      return items;
    } catch (error: any) {
      console.error('Error fetching new arrivals:', error);
      return rejectWithValue(error.error?.message || 'Failed to fetch new arrivals');
    }
  }
);

export const fetchCatalogItem = createAsyncThunk(
  'catalog/fetchItem',
  async (itemId: string, { rejectWithValue, dispatch }) => {
    try {
      console.log(`Attempting to fetch item with ID: ${itemId}`);
      // Clear selected item first to prevent showing stale data
      dispatch(setSelectedItem(null));
      
      const response = await api.catalog.getItem(itemId);
      console.log('API response for getItem:', response);
      
      // The issue is here - in mock mode, the API returns the item directly
      // We need to handle both cases - when data is wrapped and when it's not
      const item = response.data || response;
      console.log('Fetched item data:', item?.title || 'No title');
      
      if (!item || !item.id) {
        console.error('Invalid item data received:', item);
        throw new Error('Invalid item data received');
      }
      console.log('Successfully fetched item:', item.title);
      return item;
    } catch (error: any) {
      console.error(`Error fetching catalog item ${itemId}:`, error);
      
      // Handle 404 errors for non-existent items (like old mock data)
      if (error.status === 404 || error.error?.message === 'Item not found') {
        console.warn(`Item ${itemId} not found - this might be cached mock data`);
        return rejectWithValue('Item not found');
      }
      
      return rejectWithValue(error.error?.message || 'Failed to fetch catalog item');
    }
  }
);

export const searchCatalog = createAsyncThunk(
  'catalog/search',
  async (query: string, { rejectWithValue }) => {
    try {
      const response = await api.catalog.search(query);
      // For search, you typically return the entire paginated response object
      return response.data; // This data contains items, pagination info etc.
    } catch (error: any) {
      console.error(`Error searching catalog for "${query}":`, error);
      return rejectWithValue(error.error?.message || 'Failed to search catalog');
    }
  }
);

// Initial state with cache metadata
const initialState: CatalogState = {
  items: [],
  selectedItem: null,
  newArrivals: [],
  loading: false,
  error: null,
  // CACHE FIELDS:
  lastFetched: null,
  cacheExpiry: 15 * 60 * 1000, // 15 minutes in milliseconds
  sessionId: null,
  pagination: {
    page: 1,
    limit: 20,
    total: 0,
    totalPages: 0,
  },
};

// Create the slice
const catalogSlice = createSlice({
  name: 'catalog',
  initialState,
  reducers: {
    clearCatalog: (state) => {
      state.items = [];
      state.selectedItem = null;
      state.error = null;
      // Clear cache metadata when clearing catalog
      state.lastFetched = null;
      state.sessionId = null;
    },
    setSelectedItem: (state, action: PayloadAction<CatalogItem | null>) => {
      state.selectedItem = action.payload;
    },
    clearSelectedItem: (state) => {
      state.selectedItem = null;
    },
    updateItemAvailability: (state, action: PayloadAction<{ itemId: string; availability: any }>) => {
      const { itemId, availability } = action.payload;
      
      // Update in new arrivals
      const newArrivalItem = state.newArrivals.find(item => item.id === itemId);
      if (newArrivalItem) {
        newArrivalItem.availability = availability;
      }
      
      // Update selected item if it matches
      if (state.selectedItem && state.selectedItem.id === itemId) {
        state.selectedItem.availability = availability;
      }
    },
  },
  extraReducers: (builder) => {
    // New arrivals
    builder
      .addCase(fetchNewArrivals.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchNewArrivals.fulfilled, (state, action) => {
        console.log("✅ New arrivals loaded:", action.payload.length, "items");
        state.loading = false;
        state.newArrivals = action.payload;
        state.lastFetched = new Date().toISOString();
        state.sessionId = sessionStorage.getItem('dewey_session_id');
      })
      .addCase(fetchNewArrivals.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload as string;
      });

    // Fetch catalog item
    builder
      .addCase(fetchCatalogItem.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchCatalogItem.fulfilled, (state, action: PayloadAction<CatalogItem>) => {
        state.loading = false;
        state.selectedItem = action.payload;
        state.error = null;
      })
      .addCase(fetchCatalogItem.rejected, (state, action) => {
        state.loading = false;
        state.selectedItem = null;
        state.error = action.payload as string || 'Failed to load item details';
      });

    // Search catalog
    builder
      .addCase(searchCatalog.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(searchCatalog.fulfilled, (state, action: PayloadAction<PaginatedResponse<CatalogItem>>) => {
        state.loading = false;
        state.items = action.payload.items;
        state.pagination = {
          page: action.payload.page,
          limit: action.payload.limit,
          total: action.payload.total,
          totalPages: action.payload.totalPages,
        };
        // SET CACHE METADATA FOR SEARCH:
        state.lastFetched = new Date().toISOString();
        state.sessionId = sessionStorage.getItem('dewey_session_id');
      })
      .addCase(searchCatalog.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload as string;
      });
  },
});

// Export actions and reducer
export const { clearCatalog, setSelectedItem, clearSelectedItem, updateItemAvailability } = catalogSlice.actions;
export default catalogSlice.reducer;