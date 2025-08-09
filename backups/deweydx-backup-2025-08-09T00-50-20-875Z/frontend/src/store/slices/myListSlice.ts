import { createSlice, PayloadAction, createAsyncThunk } from '@reduxjs/toolkit';
import { CatalogItem, PersonalListItem } from '../../types/shared';
import { MyListState } from '../types';
import { api } from '../../services/api';

// Local storage key for My List
const MY_LIST_STORAGE_KEY = 'deweyDex_myList';

// Helper functions for localStorage
const saveMyListToStorage = (items: (PersonalListItem & { catalogItem: CatalogItem })[]) => {
  try {
    localStorage.setItem(MY_LIST_STORAGE_KEY, JSON.stringify(items));
  } catch (error) {
    console.warn('Failed to save My List to localStorage:', error);
  }
};

const loadMyListFromStorage = (): (PersonalListItem & { catalogItem: CatalogItem })[] => {
  try {
    const stored = localStorage.getItem(MY_LIST_STORAGE_KEY);
    return stored ? JSON.parse(stored) : [];
  } catch (error) {
    console.warn('Failed to load My List from localStorage:', error);
    return [];
  }
};

// Initial state - start empty, data will be loaded via API when user logs in
const initialState: MyListState = {
  items: [],
  loading: false,
  error: null,
};

// Async thunks
export const fetchMyList = createAsyncThunk(
  'myList/fetchItems',
  async (_, { rejectWithValue }) => {
    try {
      console.log('[fetchMyList] Fetching user list...');
      const response = await api.user.getMyList();
      console.log('[fetchMyList] API response:', response);
      const items = response.items || response.data?.items || [];
      console.log('[fetchMyList] Items:', items);
      return items;
    } catch (error: any) {
      console.error('[fetchMyList] Error:', error);
      return rejectWithValue(error.error?.message || 'Failed to fetch your list');
    }
  }
);

export const addToMyList = createAsyncThunk(
  'myList/addItem',
  async (itemId: string, { rejectWithValue }) => {
    try {
      console.log('[addToMyList] Adding item:', itemId);
      const response = await api.user.addToMyList(itemId);
      console.log('[addToMyList] API response:', response);
      
      // Get the full catalog item details for display
      console.log('[addToMyList] Fetching catalog item details for:', itemId);
      const itemResponse = await api.catalog.getItem(itemId);
      console.log('[addToMyList] Catalog item response:', itemResponse);
      
      // Create the list item with catalog data
      const listItem = {
        id: response.data.item?.id || `list-${Date.now()}`,
        userId: response.data.item?.userId || 'user-1',
        catalogItemId: itemId,
        addedAt: response.data.item?.addedAt || new Date().toISOString(),
        catalogItem: itemResponse.data
      };
      
      console.log('[addToMyList] Final list item:', listItem);
      return listItem;
    } catch (error: any) {
      console.error('[addToMyList] Error:', error);
      return rejectWithValue(error.error?.message || 'Failed to add item to your list');
    }
  }
);

export const removeFromMyList = createAsyncThunk(
  'myList/removeItem',
  async (itemId: string, { rejectWithValue, getState }) => {
    try {
      await api.user.removeFromMyList(itemId);
      return itemId;
    } catch (error: any) {
      // If the item wasn't found in the API but exists in our state,
      // we should still remove it from the local state to sync up
      if (error.error?.message?.includes('not found')) {
        console.warn('Item not found in API, removing from local state to sync');
        return itemId;
      }
      return rejectWithValue(error.error?.message || 'Failed to remove item from your list');
    }
  }
);

export const clearMyListAsync = createAsyncThunk(
  'myList/clearList',
  async (_, { rejectWithValue }) => {
    try {
      await api.user.clearMyList();
      return true;
    } catch (error: any) {
      return rejectWithValue(error.error?.message || 'Failed to clear your list');
    }
  }
);

// Create the slice
const myListSlice = createSlice({
  name: 'myList',
  initialState,
  reducers: {
    clearMyListError: (state) => {
      state.error = null;
    },
    clearMyList: (state) => {
      state.items = [];
      state.error = null;
      // Clear from localStorage - remove all user-specific keys
      const keysToRemove = [];
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (key && key.startsWith(MY_LIST_STORAGE_KEY)) {
          keysToRemove.push(key);
        }
      }
      keysToRemove.forEach(key => localStorage.removeItem(key));
    },
  },
  extraReducers: (builder) => {
    // Fetch my list
    builder.addCase(fetchMyList.pending, (state) => {
      state.loading = true;
      state.error = null;
    });
    builder.addCase(fetchMyList.fulfilled, (state, action: PayloadAction<(PersonalListItem & { catalogItem: CatalogItem })[]>) => {
      // Merge API data with existing catalog data to preserve enriched items
      console.log('[myListSlice] fetchMyList.fulfilled - merging API data with existing state');
      console.log('[myListSlice] Previous state had:', state.items.length, 'items');
      console.log('[myListSlice] API returned:', action.payload.length, 'items');
      
      const apiItems = action.payload;
      const existingItems = state.items;
      
      // Create a map of existing items by catalogItemId for quick lookup
      const existingItemsMap = new Map();
      existingItems.forEach(item => {
        if (item.catalogItem && item.catalogItem.title && item.catalogItem.title !== 'Loading...') {
          existingItemsMap.set(item.catalogItemId, item);
        }
      });
      
      // Merge: use existing enriched data if available, otherwise use API data
      const mergedItems = apiItems.map(apiItem => {
        const existingItem = existingItemsMap.get(apiItem.catalogItemId);
        if (existingItem) {
          console.log(`[myListSlice] Preserving enriched data for item ${apiItem.catalogItemId}`);
          return existingItem;
        }
        return apiItem;
      });
      
      state.items = mergedItems;
      state.loading = false;
      console.log('[myListSlice] Final merged state has:', state.items.length, 'items');
    });
    builder.addCase(fetchMyList.rejected, (state, action) => {
      state.loading = false;
      state.error = action.payload as string;
    });

    // Add to my list
    builder.addCase(addToMyList.pending, (state) => {
      state.loading = true;
      state.error = null;
    });
    builder.addCase(addToMyList.fulfilled, (state, action: PayloadAction<PersonalListItem & { catalogItem: CatalogItem }>) => {
      console.log('[myListSlice] addToMyList.fulfilled - adding item to state:', action.payload);
      state.items.push(action.payload);
      state.loading = false;
      console.log('[myListSlice] State after adding item:', state.items.length, 'items');
      // No localStorage save needed - API handles user-specific storage
    });
    builder.addCase(addToMyList.rejected, (state, action) => {
      state.loading = false;
      state.error = action.payload as string;
    });

    // Remove from my list
    builder.addCase(removeFromMyList.pending, (state) => {
      state.loading = true;
      state.error = null;
    });
    builder.addCase(removeFromMyList.fulfilled, (state, action: PayloadAction<string>) => {
      state.items = state.items.filter(item => item.catalogItemId !== action.payload);
      state.loading = false;
      // No localStorage save needed - API handles user-specific storage
    });
    builder.addCase(removeFromMyList.rejected, (state, action) => {
      state.loading = false;
      state.error = action.payload as string;
    });

    // Clear my list
    builder.addCase(clearMyListAsync.pending, (state) => {
      state.loading = true;
      state.error = null;
    });
    builder.addCase(clearMyListAsync.fulfilled, (state) => {
      state.items = [];
      state.loading = false;
      state.error = null;
      // No localStorage save needed - API handles user-specific storage
    });
    builder.addCase(clearMyListAsync.rejected, (state, action) => {
      state.loading = false;
      state.error = action.payload as string;
    });
  },
});

// Selectors
export const selectIsItemInList = (state: any, itemId: string) => {
  // Only check if user is authenticated
  if (!state.auth.isAuthenticated) {
    return false;
  }
  return state.myList.items.some((item: any) => item.catalogItemId === itemId);
};

// Export actions and reducer
export const { clearMyListError, clearMyList } = myListSlice.actions;
export default myListSlice.reducer;