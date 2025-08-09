import { createSlice, PayloadAction } from '@reduxjs/toolkit';
import { ChatUIState } from '../../types/shared';

/**
 * Interface for the chat popup position
 */
export interface ChatPopupPosition {
  x: number;
  y: number;
}

/**
 * Interface for the chat popup size
 */
export interface ChatPopupSize {
  width: number;
  height: number;
}

/**
 * Interface for the chat popup state
 */
export interface ChatPopupState {
  isOpen: boolean;
  isMinimized: boolean;
  position: ChatPopupPosition;
  size: ChatPopupSize;
  lastPage: string;
  sessionId: string | null;
}

/**
 * Helper function to safely interact with localStorage
 */
const safeLocalStorage = {
  getItem: (key: string): string | null => {
    if (typeof localStorage === 'undefined') return null;
    try {
      return localStorage.getItem(key);
    } catch (error) {
      console.error(`Error reading ${key} from localStorage:`, error);
      return null;
    }
  },
  setItem: (key: string, value: string): void => {
    if (typeof localStorage === 'undefined') return;
    try {
      localStorage.setItem(key, value);
    } catch (error) {
      console.error(`Error writing ${key} to localStorage:`, error);
    }
  },
  removeItem: (key: string): void => {
    if (typeof localStorage === 'undefined') return;
    try {
      localStorage.removeItem(key);
    } catch (error) {
      console.error(`Error removing ${key} from localStorage:`, error);
    }
  }
};

/**
 * Load saved state from localStorage
 */
const loadSavedState = (): Partial<ChatPopupState> => {
  try {
    const savedPosition = safeLocalStorage.getItem('chatPopupPosition');
    const savedSize = safeLocalStorage.getItem('chatPopupSize');
    const savedMinimized = safeLocalStorage.getItem('chatPopupMinimized');
    const savedLastPage = safeLocalStorage.getItem('chatPopupLastPage');
    const savedSessionId = safeLocalStorage.getItem('chatPopupSessionId');
    
    return {
      position: savedPosition ? JSON.parse(savedPosition) : undefined,
      size: savedSize ? JSON.parse(savedSize) : undefined,
      isMinimized: savedMinimized ? JSON.parse(savedMinimized) : undefined,
      lastPage: savedLastPage || undefined,
      sessionId: savedSessionId || null,
    };
  } catch (error) {
    console.error('Failed to load chat popup state from localStorage:', error);
    return {};
  }
};

/**
 * Get default position based on window size
 */
const getDefaultPosition = () => {
  if (typeof window !== 'undefined') {
    return {
      x: window.innerWidth - 380, // Default position on the right side
      y: window.innerHeight - 500, // Default position near the bottom
    };
  }
  return { x: 100, y: 100 }; // Fallback for SSR or testing
};

/**
 * Initial state for the chat popup
 */
const initialState: ChatPopupState = {
  isOpen: false,
  isMinimized: false,
  position: getDefaultPosition(),
  size: {
    width: 350,
    height: 450,
  },
  lastPage: '/',
  sessionId: null,
  ...loadSavedState(),
};

/**
 * Chat popup slice
 */
const chatPopupSlice = createSlice({
  name: 'chatPopup',
  initialState,
  reducers: {
    openChatPopup: (state) => {
      state.isOpen = true;
      state.isMinimized = false;
      if (typeof window !== 'undefined') {
        state.lastPage = window.location.pathname;
      }
      
      // Save to localStorage
      safeLocalStorage.setItem('chatPopupLastPage', state.lastPage);
      safeLocalStorage.setItem('chatPopupMinimized', JSON.stringify(state.isMinimized));
    },
    closeChatPopup: (state) => {
      state.isOpen = false;
    },
    toggleChatPopup: (state) => {
      state.isOpen = !state.isOpen;
      if (state.isOpen) {
        state.isMinimized = false;
        if (typeof window !== 'undefined') {
          state.lastPage = window.location.pathname;
        }
        
        // Save to localStorage
        safeLocalStorage.setItem('chatPopupLastPage', state.lastPage);
        safeLocalStorage.setItem('chatPopupMinimized', JSON.stringify(state.isMinimized));
      }
    },
    minimizeChatPopup: (state) => {
      state.isMinimized = true;
      
      // Save to localStorage
      safeLocalStorage.setItem('chatPopupMinimized', JSON.stringify(state.isMinimized));
    },
    expandChatPopup: (state) => {
      state.isMinimized = false;
      
      // Save to localStorage
      safeLocalStorage.setItem('chatPopupMinimized', JSON.stringify(state.isMinimized));
    },
    toggleMinimizeChatPopup: (state) => {
      state.isMinimized = !state.isMinimized;
      
      // Save to localStorage
      safeLocalStorage.setItem('chatPopupMinimized', JSON.stringify(state.isMinimized));
    },
    updateChatPopupPosition: (state, action: PayloadAction<ChatPopupPosition>) => {
      state.position = action.payload;
      
      // Save to localStorage
      safeLocalStorage.setItem('chatPopupPosition', JSON.stringify(state.position));
    },
    updateChatPopupSize: (state, action: PayloadAction<ChatPopupSize>) => {
      state.size = action.payload;
      
      // Save to localStorage
      safeLocalStorage.setItem('chatPopupSize', JSON.stringify(state.size));
    },
    setSessionId: (state, action: PayloadAction<string>) => {
      state.sessionId = action.payload;
      
      // Save to localStorage
      safeLocalStorage.setItem('chatPopupSessionId', action.payload);
    },
    syncWithUIState: (state, action: PayloadAction<ChatUIState>) => {
      const { isOpen, isMinimized, position, size, lastPage } = action.payload;
      
      // Only update if values are defined and different
      let hasChanged = false;
      
      if (isOpen !== undefined && state.isOpen !== isOpen) {
        state.isOpen = isOpen;
        hasChanged = true;
      }
      
      if (isMinimized !== undefined && state.isMinimized !== isMinimized) {
        state.isMinimized = isMinimized;
        hasChanged = true;
      }
      
      if (position && (state.position.x !== position.x || state.position.y !== position.y)) {
        state.position = position;
        hasChanged = true;
      }
      
      if (size && (state.size.width !== size.width || state.size.height !== size.height)) {
        state.size = size;
        hasChanged = true;
      }
      
      if (lastPage && state.lastPage !== lastPage) {
        state.lastPage = lastPage;
        hasChanged = true;
      }
      
      // Only save to localStorage if something changed
      if (hasChanged) {
        safeLocalStorage.setItem('chatPopupMinimized', JSON.stringify(state.isMinimized));
        safeLocalStorage.setItem('chatPopupPosition', JSON.stringify(state.position));
        safeLocalStorage.setItem('chatPopupSize', JSON.stringify(state.size));
        safeLocalStorage.setItem('chatPopupLastPage', state.lastPage);
      }
    },
  },
});

// Export actions
export const {
  openChatPopup,
  closeChatPopup,
  toggleChatPopup,
  minimizeChatPopup,
  expandChatPopup,
  toggleMinimizeChatPopup,
  updateChatPopupPosition,
  updateChatPopupSize,
  setSessionId,
  syncWithUIState,
} = chatPopupSlice.actions;

// Export reducer
export default chatPopupSlice.reducer;