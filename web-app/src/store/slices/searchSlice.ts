import { createSlice, PayloadAction, createAsyncThunk } from '@reduxjs/toolkit';
import { ConversationSession, ConversationMessage, CatalogItem, ChatUIState } from '../../types/shared';
import { SearchState } from '../types';
import { SearchService } from '../../services/SearchService';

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
 * Load saved conversation history from localStorage
 */
const loadSavedConversation = (): Partial<SearchState> => {
  try {
    const savedMessages = safeLocalStorage.getItem('chatConversationMessages');
    const savedSession = safeLocalStorage.getItem('chatConversationSession');
    
    return {
      messages: savedMessages ? JSON.parse(savedMessages) : [],
      currentSession: savedSession ? JSON.parse(savedSession) : null,
    };
  } catch (error) {
    console.error('Failed to load conversation history from localStorage:', error);
    return {};
  }
};

// Initial state
const initialState: SearchState = {
  currentSession: null,
  messages: [],
  results: [],
  loading: false,
  error: null,
  ...loadSavedConversation(),
};

// Async thunks
export const sendMessage = createAsyncThunk(
  'search/sendMessage',
  async ({ message, sessionId }: { message: string; sessionId?: string }, { rejectWithValue }) => {
    try {
      const response = await SearchService.sendMessage(message, sessionId);
      return response;
    } catch (error: any) {
      return rejectWithValue(error.error?.message || 'Failed to send message');
    }
  }
);

export const getConversation = createAsyncThunk(
  'search/getConversation',
  async (sessionId: string, { rejectWithValue }) => {
    try {
      const response = await SearchService.getConversation(sessionId);
      return response;
    } catch (error: any) {
      return rejectWithValue(error.error?.message || 'Failed to get conversation');
    }
  }
);

export const refineSearch = createAsyncThunk(
  'search/refineSearch',
  async ({ sessionId, refinement }: { sessionId: string; refinement: string }, { rejectWithValue }) => {
    try {
      const response = await SearchService.refineSearch(sessionId, refinement);
      return response;
    } catch (error: any) {
      return rejectWithValue(error.error?.message || 'Failed to refine search');
    }
  }
);

/**
 * Compare two UI states to check if they're different
 */
const hasUIStateChanged = (oldState?: ChatUIState, newState?: ChatUIState): boolean => {
  if (!oldState && !newState) return false;
  if (!oldState || !newState) return true;
  
  // Compare basic properties
  if (oldState.isOpen !== newState.isOpen ||
      oldState.isMinimized !== newState.isMinimized ||
      oldState.lastPage !== newState.lastPage) {
    return true;
  }
  
  // Compare position if both exist
  if (oldState.position && newState.position) {
    if (oldState.position.x !== newState.position.x ||
        oldState.position.y !== newState.position.y) {
      return true;
    }
  } else if (oldState.position !== newState.position) {
    return true;
  }
  
  // Compare size if both exist
  if (oldState.size && newState.size) {
    if (oldState.size.width !== newState.size.width ||
        oldState.size.height !== newState.size.height) {
      return true;
    }
  } else if (oldState.size !== newState.size) {
    return true;
  }
  
  return false;
};

// Create the slice
const searchSlice = createSlice({
  name: 'search',
  initialState,
  reducers: {
    clearSearch: (state) => {
      state.currentSession = null;
      state.messages = [];
      state.results = [];
      state.error = null;
      
      // Clear localStorage
      safeLocalStorage.removeItem('chatConversationMessages');
      safeLocalStorage.removeItem('chatConversationSession');
    },
    addUserMessage: (state, action: PayloadAction<string>) => {
      const newMessage: ConversationMessage = {
        id: `user-${Date.now()}`,
        role: 'USER',
        content: action.payload,
        timestamp: new Date().toISOString(),
      };
      state.messages.push(newMessage);
      
      // Save to localStorage
      safeLocalStorage.setItem('chatConversationMessages', JSON.stringify(state.messages));
    },
    updateSessionUIState: (state, action: PayloadAction<ChatUIState>) => {
      if (!state.currentSession) return;
      
      // Only update if there's an actual change
      if (!hasUIStateChanged(state.currentSession.uiState, action.payload)) {
        return;
      }
      
      // Update the UI state
      state.currentSession.uiState = action.payload;
      
      // Save to localStorage
      safeLocalStorage.setItem('chatConversationSession', JSON.stringify(state.currentSession));
    },
    restoreSession: (state, action: PayloadAction<string>) => {
      // This action is used to restore a session from localStorage by ID
      // The actual restoration happens in the thunk
    },
  },
  extraReducers: (builder) => {
    // Handle sendMessage
    builder.addCase(sendMessage.pending, (state) => {
      state.loading = true;
      state.error = null;
    });
    builder.addCase(sendMessage.fulfilled, (state, action) => {
      state.loading = false;
      console.log('sendMessage.fulfilled payload:', action.payload);
      
      // Get UI state from existing session if available
      const uiState = state.currentSession?.uiState;
      
      // Handle different response formats
      if (action.payload.reply !== undefined) {
        // Simple format from /search/conversation endpoint
        const assistantMessage: ConversationMessage = {
          id: `assistant-${Date.now()}`,
          role: 'ASSISTANT',
          content: action.payload.reply,
          timestamp: new Date().toISOString(),
        };
        
        // Create or update session
        if (!state.currentSession) {
          state.currentSession = {
            id: action.payload.sessionId || `session-${Date.now()}`,
            userId: 'current-user',
            messages: [],
            context: {},
            uiState,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          };
        } else {
          state.currentSession.updatedAt = new Date().toISOString();
        }
        
        // Add the assistant message to messages
        state.messages.push(assistantMessage);
        
      } else if (action.payload.message && action.payload.sessionId) {
        // Full format from /conversation endpoint
        // Create or update session
        if (!state.currentSession) {
          state.currentSession = {
            id: action.payload.sessionId,
            userId: 'current-user',
            messages: [],
            context: action.payload.context || {},
            uiState,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          };
        } else {
          state.currentSession.context = action.payload.context || state.currentSession.context;
          state.currentSession.updatedAt = new Date().toISOString();
        }
        
        // Add the assistant message to messages
        state.messages.push(action.payload.message);
        
        // Update recommendations - convert CatalogItemSummary to CatalogItem format
        if (action.payload.recommendations) {
          state.results = action.payload.recommendations.map((item: any) => ({
            ...item,
            authors: item.authors || [item.author],
            availability: typeof item.availability === 'string' 
              ? { isAvailable: item.availability === 'AVAILABLE', totalCopies: 1, availableCopies: item.availability === 'AVAILABLE' ? 1 : 0, holdQueueLength: 0 }
              : item.availability
          }));
        }
      }
      
      // Save to localStorage
      safeLocalStorage.setItem('chatConversationMessages', JSON.stringify(state.messages));
      safeLocalStorage.setItem('chatConversationSession', JSON.stringify(state.currentSession));
    });
    builder.addCase(sendMessage.rejected, (state, action) => {
      state.loading = false;
      state.error = action.payload as string;
    });

    // Handle getConversation
    builder.addCase(getConversation.pending, (state) => {
      state.loading = true;
      state.error = null;
    });
    builder.addCase(getConversation.fulfilled, (state, action) => {
      state.loading = false;
      state.currentSession = action.payload.session;
      state.messages = action.payload.messages;
      
      // Save to localStorage
      safeLocalStorage.setItem('chatConversationMessages', JSON.stringify(state.messages));
      safeLocalStorage.setItem('chatConversationSession', JSON.stringify(state.currentSession));
    });
    builder.addCase(getConversation.rejected, (state, action) => {
      state.loading = false;
      state.error = action.payload as string;
    });

    // Handle refineSearch
    builder.addCase(refineSearch.pending, (state) => {
      state.loading = true;
      state.error = null;
    });
    builder.addCase(refineSearch.fulfilled, (state, action) => {
      state.loading = false;
      state.results = action.payload.results;
    });
    builder.addCase(refineSearch.rejected, (state, action) => {
      state.loading = false;
      state.error = action.payload as string;
    });
  },
});

// Create a thunk to restore a session
export const restoreSessionThunk = createAsyncThunk(
  'search/restoreSession',
  async (sessionId: string, { dispatch, rejectWithValue }) => {
    try {
      // First try to get the session from localStorage
      const savedSession = safeLocalStorage.getItem('chatConversationSession');
      if (savedSession) {
        const parsedSession = JSON.parse(savedSession);
        if (parsedSession.id === sessionId) {
          const savedMessages = safeLocalStorage.getItem('chatConversationMessages') || '[]';
          return { session: parsedSession, messages: JSON.parse(savedMessages) };
        }
      }
      
      // If not in localStorage or ID doesn't match, get from API
      return await dispatch(getConversation(sessionId)).unwrap();
    } catch (error: any) {
      return rejectWithValue(error.message || 'Failed to restore session');
    }
  }
);

// Export actions and reducer
export const { clearSearch, addUserMessage, updateSessionUIState, restoreSession } = searchSlice.actions;
export default searchSlice.reducer;