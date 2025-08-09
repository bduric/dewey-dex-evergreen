import { createSlice, PayloadAction, createAsyncThunk } from '@reduxjs/toolkit';
import { FamilyAccount, FamilyActivity } from '../../types/shared';
import { FamilyState } from '../types';
import { FamilyService } from '../../services/FamilyService';

// Initial state
const initialState: FamilyState = {
  linkedAccounts: [],
  familyActivity: [],
  loading: false,
  error: null,
};

// Async thunks
export const linkMinorAccount = createAsyncThunk(
  'family/linkMinorAccount',
  async (minorLibraryCardId: string, { rejectWithValue }) => {
    try {
      await FamilyService.linkMinorAccount(minorLibraryCardId);
      // After linking, fetch the updated accounts list
      const accounts = await FamilyService.getLinkedAccounts();
      return accounts;
    } catch (error: any) {
      return rejectWithValue(error.error?.message || 'Failed to link minor account');
    }
  }
);

export const fetchLinkedAccounts = createAsyncThunk(
  'family/fetchLinkedAccounts',
  async (_, { rejectWithValue }) => {
    try {
      const accounts = await FamilyService.getLinkedAccounts();
      return accounts;
    } catch (error: any) {
      return rejectWithValue(error.error?.message || 'Failed to fetch linked accounts');
    }
  }
);

export const fetchFamilyActivity = createAsyncThunk(
  'family/fetchFamilyActivity',
  async (_, { rejectWithValue }) => {
    try {
      const activity = await FamilyService.getFamilyActivity();
      return activity;
    } catch (error: any) {
      return rejectWithValue(error.error?.message || 'Failed to fetch family activity');
    }
  }
);

export const unlinkMinorAccount = createAsyncThunk(
  'family/unlinkMinorAccount',
  async (minorId: string, { rejectWithValue }) => {
    try {
      await FamilyService.unlinkMinorAccount(minorId);
      // After unlinking, fetch the updated accounts list
      const accounts = await FamilyService.getLinkedAccounts();
      return { minorId, accounts };
    } catch (error: any) {
      return rejectWithValue(error.error?.message || 'Failed to unlink minor account');
    }
  }
);

// Create the slice
const familySlice = createSlice({
  name: 'family',
  initialState,
  reducers: {
    clearFamilyError: (state) => {
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    // Link minor account
    builder.addCase(linkMinorAccount.pending, (state) => {
      state.loading = true;
      state.error = null;
    });
    builder.addCase(linkMinorAccount.fulfilled, (state, action: PayloadAction<FamilyAccount[]>) => {
      state.loading = false;
      state.linkedAccounts = action.payload;
    });
    builder.addCase(linkMinorAccount.rejected, (state, action) => {
      state.loading = false;
      state.error = action.payload as string;
    });

    // Fetch linked accounts
    builder.addCase(fetchLinkedAccounts.pending, (state) => {
      state.loading = true;
      state.error = null;
    });
    builder.addCase(fetchLinkedAccounts.fulfilled, (state, action: PayloadAction<FamilyAccount[]>) => {
      state.loading = false;
      state.linkedAccounts = action.payload;
    });
    builder.addCase(fetchLinkedAccounts.rejected, (state, action) => {
      state.loading = false;
      state.error = action.payload as string;
      // Ensure linkedAccounts remains an empty array on error
      if (!state.linkedAccounts) {
        state.linkedAccounts = [];
      }
    });

    // Fetch family activity
    builder.addCase(fetchFamilyActivity.pending, (state) => {
      state.loading = true;
      state.error = null;
    });
    builder.addCase(fetchFamilyActivity.fulfilled, (state, action: PayloadAction<FamilyActivity[]>) => {
      state.loading = false;
      state.familyActivity = action.payload;
    });
    builder.addCase(fetchFamilyActivity.rejected, (state, action) => {
      state.loading = false;
      state.error = action.payload as string;
    });

    // Unlink minor account
    builder.addCase(unlinkMinorAccount.pending, (state) => {
      state.loading = true;
      state.error = null;
    });
    builder.addCase(unlinkMinorAccount.fulfilled, (state, action: PayloadAction<{ minorId: string, accounts: FamilyAccount[] }>) => {
      state.loading = false;
      state.linkedAccounts = action.payload.accounts;
    });
    builder.addCase(unlinkMinorAccount.rejected, (state, action) => {
      state.loading = false;
      state.error = action.payload as string;
    });
  },
});

// Export actions and reducer
export const { clearFamilyError } = familySlice.actions;
export default familySlice.reducer;