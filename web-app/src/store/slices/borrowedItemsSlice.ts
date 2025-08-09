import { createSlice, PayloadAction, createAsyncThunk } from '@reduxjs/toolkit';
import { api } from '../../services/api';

export interface BorrowedItem {
  id: string;
  userId: string;
  catalogItemId: string;
  borrowedAt: string;
  dueDate: string;
  returnedAt?: string;
  renewalCount: number;
  maxRenewals: number;
  transactionId: string;
  status: 'ACTIVE' | 'RETURNED' | 'OVERDUE' | 'RENEWED';
  itemType: string;
  catalogItem?: any;
  createdAt: string;
  updatedAt: string;
}

export interface BorrowingStats {
  totalBorrowed: number;
  currentlyBorrowed: number;
  overdue: number;
  renewalsUsed: number;
  availableRenewals: number;
}

interface BorrowedItemsState {
  items: BorrowedItem[];
  stats: BorrowingStats | null;
  loading: boolean;
  error: string | null;
}

const initialState: BorrowedItemsState = {
  items: [],
  stats: null,
  loading: false,
  error: null,
};

// Async thunks
export const fetchBorrowedItems = createAsyncThunk(
  'borrowedItems/fetchItems',
  async (status?: string, { rejectWithValue }) => {
    try {
      const response = await api.user.getBorrowedItems(status);
      return response.data.items || [];
    } catch (error: any) {
      return rejectWithValue(error.error?.message || 'Failed to fetch borrowed items');
    }
  }
);

export const renewBorrowedItem = createAsyncThunk(
  'borrowedItems/renewItem',
  async ({ id, additionalDays }: { id: string; additionalDays?: number }, { rejectWithValue }) => {
    try {
      const response = await api.user.renewItem(id, additionalDays);
      return response.data;
    } catch (error: any) {
      return rejectWithValue(error.error?.message || 'Failed to renew item');
    }
  }
);

export const returnBorrowedItem = createAsyncThunk(
  'borrowedItems/returnItem',
  async (id: string, { rejectWithValue }) => {
    try {
      const response = await api.user.returnItem(id);
      return response.data;
    } catch (error: any) {
      return rejectWithValue(error.error?.message || 'Failed to return item');
    }
  }
);

export const fetchBorrowingStats = createAsyncThunk(
  'borrowedItems/fetchStats',
  async (_, { rejectWithValue }) => {
    try {
      const response = await api.user.getBorrowingStats();
      return response.data;
    } catch (error: any) {
      return rejectWithValue(error.error?.message || 'Failed to fetch borrowing stats');
    }
  }
);

const borrowedItemsSlice = createSlice({
  name: 'borrowedItems',
  initialState,
  reducers: {
    clearError: (state) => {
      state.error = null;
    },
    clearBorrowedItems: (state) => {
      state.items = [];
      state.stats = null;
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    // Fetch borrowed items
    builder
      .addCase(fetchBorrowedItems.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchBorrowedItems.fulfilled, (state, action: PayloadAction<BorrowedItem[]>) => {
        state.loading = false;
        state.items = action.payload;
      })
      .addCase(fetchBorrowedItems.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload as string;
      });

    // Renew item
    builder
      .addCase(renewBorrowedItem.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(renewBorrowedItem.fulfilled, (state, action: PayloadAction<BorrowedItem>) => {
        state.loading = false;
        const index = state.items.findIndex(item => item.id === action.payload.id);
        if (index !== -1) {
          state.items[index] = action.payload;
        }
      })
      .addCase(renewBorrowedItem.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload as string;
      });

    // Return item
    builder
      .addCase(returnBorrowedItem.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(returnBorrowedItem.fulfilled, (state, action: PayloadAction<BorrowedItem>) => {
        state.loading = false;
        const index = state.items.findIndex(item => item.id === action.payload.id);
        if (index !== -1) {
          state.items[index] = action.payload;
        }
      })
      .addCase(returnBorrowedItem.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload as string;
      });

    // Fetch stats
    builder
      .addCase(fetchBorrowingStats.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchBorrowingStats.fulfilled, (state, action: PayloadAction<BorrowingStats>) => {
        state.loading = false;
        state.stats = action.payload;
      })
      .addCase(fetchBorrowingStats.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload as string;
      });
  },
});

// Selectors
export const selectIsItemBorrowed = (state: any, itemId: string) => {
  return state.borrowedItems.items.some((item: BorrowedItem) => 
    item.catalogItemId === itemId && 
    (item.status === 'ACTIVE' || item.status === 'RENEWED')
  );
};

export const { clearError, clearBorrowedItems } = borrowedItemsSlice.actions;
export default borrowedItemsSlice.reducer;