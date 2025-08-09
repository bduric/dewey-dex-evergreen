import { createSlice, createAsyncThunk, PayloadAction } from '@reduxjs/toolkit';
import { ApiResponse } from '@shared/types/api';
import { api } from '../../services/api';

export interface Hold {
  id: string;
  userId: string;
  catalogItemId: string;
  position: number;
  placedAt: string;
  estimatedAvailableDate?: string;
  status: 'ACTIVE' | 'READY' | 'EXPIRED' | 'CANCELLED';
  notifiedAt?: string;
  expiresAt?: string;
  createdAt: string;
  updatedAt: string;
  catalogItem?: any;
}

export interface HoldStats {
  totalHolds: number;
  activeHolds: number;
  readyHolds: number;
  expiredHolds: number;
}

interface HoldsState {
  holds: Hold[];
  stats: HoldStats | null;
  loading: boolean;
  error: string | null;
  placingHold: boolean;
  cancellingHold: string | null;
}

const initialState: HoldsState = {
  holds: [],
  stats: null,
  loading: false,
  error: null,
  placingHold: false,
  cancellingHold: null,
};

// Async thunks
export const fetchUserHolds = createAsyncThunk(
  'holds/fetchUserHolds',
  async (status: string | undefined, thunkAPI) => {
    try {
      const response = await api.user.getHolds(status);
      return response.data.holds || [];
    } catch (error: any) {
      return thunkAPI.rejectWithValue(error.error?.message || 'Failed to fetch holds');
    }
  }
);

export const placeHold = createAsyncThunk(
  'holds/placeHold',
  async (catalogItemId: string) => {
    const response = await fetch('/api/users/holds', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      credentials: 'include',
      body: JSON.stringify({ catalogItemId }),
    });

    if (!response.ok) {
      const errorData = await response.json();
      throw new Error(errorData.error?.message || 'Failed to place hold');
    }

    const data: ApiResponse<{ hold: Hold; message: string; position: number }> = await response.json();
    return data.data;
  }
);

export const cancelHold = createAsyncThunk(
  'holds/cancelHold',
  async (holdId: string) => {
    const response = await api.user.cancelHold(holdId);
    return response.data;
  }
);

export const fetchHoldStats = createAsyncThunk(
  'holds/fetchHoldStats',
  async () => {
    const response = await fetch('/api/users/hold-stats', {
      credentials: 'include',
    });

    if (!response.ok) {
      throw new Error('Failed to fetch hold stats');
    }

    const data: ApiResponse<HoldStats> = await response.json();
    return data.data;
  }
);

const holdsSlice = createSlice({
  name: 'holds',
  initialState,
  reducers: {
    clearError: (state) => {
      state.error = null;
    },
    updateHoldPosition: (state, action: PayloadAction<{ holdId: string; newPosition: number }>) => {
      const hold = state.holds.find(h => h.id === action.payload.holdId);
      if (hold) {
        hold.position = action.payload.newPosition;
      }
    },
  },
  extraReducers: (builder) => {
    builder
      // Fetch user holds
      .addCase(fetchUserHolds.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchUserHolds.fulfilled, (state, action) => {
        state.loading = false;
        state.holds = action.payload;
      })
      .addCase(fetchUserHolds.rejected, (state, action) => {
        state.loading = false;
        state.error = action.error.message || 'Failed to fetch holds';
      })
      
      // Place hold
      .addCase(placeHold.pending, (state) => {
        state.placingHold = true;
        state.error = null;
      })
      .addCase(placeHold.fulfilled, (state, action) => {
        state.placingHold = false;
        state.holds.unshift(action.payload.hold);
        // Update stats if available
        if (state.stats) {
          state.stats.totalHolds += 1;
          state.stats.activeHolds += 1;
        }
      })
      .addCase(placeHold.rejected, (state, action) => {
        state.placingHold = false;
        state.error = action.error.message || 'Failed to place hold';
      })
      
      // Cancel hold
      .addCase(cancelHold.pending, (state, action) => {
        state.cancellingHold = action.meta.arg;
        state.error = null;
      })
      .addCase(cancelHold.fulfilled, (state, action) => {
        state.cancellingHold = null;
        // Remove the cancelled hold from the list
        state.holds = state.holds.filter(h => h.id !== action.payload.hold.id);
        // Update stats if available
        if (state.stats) {
          state.stats.activeHolds -= 1;
        }
      })
      .addCase(cancelHold.rejected, (state, action) => {
        state.cancellingHold = null;
        state.error = action.error.message || 'Failed to cancel hold';
      })
      
      // Fetch hold stats
      .addCase(fetchHoldStats.fulfilled, (state, action) => {
        state.stats = action.payload;
      });
  },
});

export const { clearError, updateHoldPosition } = holdsSlice.actions;
export default holdsSlice.reducer;