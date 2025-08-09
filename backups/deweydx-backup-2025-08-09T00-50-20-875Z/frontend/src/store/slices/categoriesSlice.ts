import { createSlice, PayloadAction, createAsyncThunk } from '@reduxjs/toolkit';
import { CategoriesState } from '../types';
import { api } from '../../services/api';

// Async thunk for fetching categories
export const fetchCategories = createAsyncThunk(
  'categories/fetchCategories',
  async (_, { rejectWithValue }) => {
    try {
      console.log('Fetching categories from API...');
      const response = await api.catalog.getCategories();
      console.log('Categories response:', response);
      return response.categories || response.data?.categories || [];
    } catch (error: any) {
      console.error('Error fetching categories:', error);
      return rejectWithValue(error.error?.message || 'Failed to fetch categories');
    }
  }
);

// Initial state
const initialState: CategoriesState = {
  categories: [],
  loading: false,
  error: null,
};

// Create the slice
const categoriesSlice = createSlice({
  name: 'categories',
  initialState,
  reducers: {
    clearCategories: (state) => {
      state.categories = [];
      state.error = null;
      state.loading = false;
    },
    forceRefreshCategories: (state) => {
      state.categories = [];
      state.error = null;
      state.loading = false;
    },
  },
  extraReducers: (builder) => {
    // Fetch categories
    builder
      .addCase(fetchCategories.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchCategories.fulfilled, (state, action: PayloadAction<string[]>) => {
        state.loading = false;
        state.categories = action.payload;
      })
      .addCase(fetchCategories.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload as string;
      });
  },
});

// Export actions and reducer
export const { clearCategories, forceRefreshCategories } = categoriesSlice.actions;
export default categoriesSlice.reducer;