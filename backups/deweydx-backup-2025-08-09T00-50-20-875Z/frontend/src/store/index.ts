import { configureStore } from '@reduxjs/toolkit';
import { useDispatch } from 'react-redux';
import authReducer from './slices/authSlice';
import catalogReducer from './slices/catalogSlice';
import myListReducer from './slices/myListSlice';
import borrowedItemsReducer from './slices/borrowedItemsSlice';
import holdsReducer from './slices/holdsSlice';
import recommendationsReducer from './slices/recommendationsSlice';
import searchReducer from './slices/searchSlice';
import familyReducer from './slices/familySlice';
import categoriesReducer from './slices/categoriesSlice';
import chatPopupReducer from './slices/chatPopupSlice';
import type { RootState } from './types';

// Load state from localStorage
const loadState = () => {
  try {
    const serializedState = localStorage.getItem('deweyState');
    if (serializedState === null) {
      return undefined;
    }
    const state = JSON.parse(serializedState);
    // Don't persist categories - always fetch fresh from API
    if (state.categories) {
      delete state.categories;
    }
    return state;
  } catch (err) {
    console.error('Error loading state:', err);
    return undefined;
  }
};

// Save state to localStorage
const saveState = (state: any) => {
  try {
    const serializedState = JSON.stringify(state);
    localStorage.setItem('deweyState', serializedState);
  } catch (err) {
    console.error('Error saving state:', err);
  }
};

// Configure the Redux store
const store = configureStore({
  reducer: {
    auth: authReducer,
    catalog: catalogReducer,
    myList: myListReducer,
    borrowedItems: borrowedItemsReducer,
    holds: holdsReducer,
    recommendations: recommendationsReducer,
    search: searchReducer,
    family: familyReducer,
    categories: categoriesReducer,
    chatPopup: chatPopupReducer,
  },
  // Add cache configuration to persist state between page navigations
  preloadedState: loadState(),
  middleware: (getDefaultMiddleware) =>
    getDefaultMiddleware({
      serializableCheck: {
        // Ignore these action types
        ignoredActions: ['catalog/fetchItem/fulfilled'],
        // Ignore these field paths in all actions
        ignoredActionPaths: ['payload.createdAt', 'payload.updatedAt', 'payload.dueDate', 'payload.lastUpdated', 'payload.expirationDate'],
        // Ignore these paths in the state
        ignoredPaths: [
          'catalog.selectedItem.createdAt',
          'catalog.selectedItem.updatedAt',
          'catalog.selectedItem.availability.dueDate',
          'catalog.selectedItem.availability.lastUpdated',
          'catalog.selectedItem.availability.digitalRights.expirationDate',
        ],
      },
    }),
  // Enable Redux DevTools
  devTools: true,
});

// Subscribe to store changes to save state
let lastSavedState = null;
store.subscribe(() => {
  const state = store.getState();
  
  // Only save state if it has changed significantly
  const currentStateSnapshot = JSON.stringify({
    catalog: state.catalog.newArrivals?.length,
    recommendations: Object.keys(state.recommendations.byCategory).length
  });
  
  if (lastSavedState !== currentStateSnapshot) {
    lastSavedState = currentStateSnapshot;
    
    saveState({
      catalog: {
        newArrivals: state.catalog.newArrivals,
        selectedItem: state.catalog.selectedItem
      },
      recommendations: {
        forYou: state.recommendations.forYou,
        topTitles: state.recommendations.topTitles,
        byCategory: state.recommendations.byCategory
      }
    });
    
    console.log('State saved to localStorage');
  }
});

// Export the store
export default store;

// Export types
export type AppDispatch = typeof store.dispatch;
export type AppState = ReturnType<typeof store.getState>;
export type { RootState };

// Export a hook that can be reused to resolve types
export const useAppDispatch = () => useDispatch<AppDispatch>();