import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { Provider } from 'react-redux';
import configureStore from 'redux-mock-store';
import { BrowserRouter } from 'react-router-dom';
import ChatPopup from '../ChatPopup';
import { openChatPopup, updateChatPopupPosition, updateChatPopupSize } from '../../../store/slices/chatPopupSlice';
import { updateSessionUIState } from '../../../store/slices/searchSlice';
import { vi, describe, test, expect, beforeEach } from 'vitest';

// Set up window mock for Node.js environment
if (typeof window === 'undefined') {
  global.window = {
    innerWidth: 1024,
    innerHeight: 768,
    localStorage: {
      getItem: vi.fn(),
      setItem: vi.fn(),
      removeItem: vi.fn(),
      clear: vi.fn(),
    },
    location: {
      pathname: '/'
    }
  } as any;
}

// Create mock store
const mockStore = configureStore([]);

// Mock the ChatInterface component
vi.mock('../../../components/search/ChatInterface', () => ({
  default: () => <div data-testid="mock-chat-interface">Mock Chat Interface</div>
}));

// Mock the useSearch hook
vi.mock('../../../hooks/useSearch', () => ({
  useSearch: () => ({
    messages: [
      {
        id: 'user-1',
        role: 'USER',
        content: 'Can you recommend some science fiction books?',
        timestamp: new Date('2023-01-01T12:00:00Z').toISOString(),
      },
    ],
    recommendations: [],
    loading: false,
    error: null,
    sendMessage: vi.fn(),
    handleItemClick: vi.fn(),
    currentSession: { 
      id: 'session-1', 
      userId: 'user-1', 
      messages: [], 
      context: { query: '', filters: {}, refinements: [] }, 
      createdAt: '', 
      updatedAt: '' 
    },
    updateUIState: vi.fn(),
  })
}));

describe('ChatPopup State Persistence Tests', () => {
  let store: any;
  let localStorageMock: any;
  
  beforeEach(() => {
    // Mock localStorage
    localStorageMock = {
      getItem: vi.fn(),
      setItem: vi.fn(),
      removeItem: vi.fn(),
      clear: vi.fn(),
    };
    window.localStorage = localStorageMock;
    
    // Define window.location.pathname
    window.location.pathname = '/';
    
    store = mockStore({
      chatPopup: {
        isOpen: true,
        isMinimized: false,
        position: { x: 100, y: 100 },
        size: { width: 350, height: 450 },
        lastPage: '/',
        sessionId: 'session-1'
      },
      search: {
        messages: [
          {
            id: 'user-1',
            role: 'USER',
            content: 'Can you recommend some science fiction books?',
            timestamp: new Date('2023-01-01T12:00:00Z').toISOString(),
          },
        ],
        results: [],
        loading: false,
        error: null,
        currentSession: { 
          id: 'session-1', 
          userId: 'user-1', 
          messages: [], 
          context: { query: '', filters: {}, refinements: [] }, 
          createdAt: '', 
          updatedAt: '' 
        }
      }
    });
    
    // Mock dispatch
    store.dispatch = vi.fn();
  });
  
  test('position and size changes are persisted', async () => {
    render(
      <Provider store={store}>
        <BrowserRouter>
          <ChatPopup />
        </BrowserRouter>
      </Provider>
    );
    
    // Simulate position change
    const newPosition = { x: 200, y: 200 };
    store.dispatch(updateChatPopupPosition(newPosition));
    
    // Check that updateUIState was called with the new position
    const { useSearch } = await import('../../../hooks/useSearch');
    const { updateUIState } = useSearch();
    
    // Re-render with updated position
    store = mockStore({
      ...store.getState(),
      chatPopup: {
        ...store.getState().chatPopup,
        position: newPosition
      }
    });
    
    render(
      <Provider store={store}>
        <BrowserRouter>
          <ChatPopup />
        </BrowserRouter>
      </Provider>
    );
    
    // Verify updateUIState was called with the correct parameters
    expect(updateUIState).toHaveBeenCalledWith(expect.objectContaining({
      position: newPosition
    }));
  });
  
  test('minimized state is persisted', async () => {
    render(
      <Provider store={store}>
        <BrowserRouter>
          <ChatPopup />
        </BrowserRouter>
      </Provider>
    );
    
    // Find and click the minimize button
    const minimizeButton = screen.getByTestId('minimize-button');
    fireEvent.click(minimizeButton);
    
    // Check that the minimize action was dispatched
    expect(store.dispatch).toHaveBeenCalled();
    
    // Get the updateUIState function
    const { useSearch } = await import('../../../hooks/useSearch');
    const { updateUIState } = useSearch();
    
    // Re-render with minimized state
    store = mockStore({
      ...store.getState(),
      chatPopup: {
        ...store.getState().chatPopup,
        isMinimized: true
      }
    });
    
    render(
      <Provider store={store}>
        <BrowserRouter>
          <ChatPopup />
        </BrowserRouter>
      </Provider>
    );
    
    // Verify updateUIState was called with the correct parameters
    expect(updateUIState).toHaveBeenCalledWith(expect.objectContaining({
      isMinimized: true
    }));
  });
  
  test('chat state persists when navigating between pages', async () => {
    // Mock the navigation
    const originalPathname = window.location.pathname;
    window.location.pathname = '/catalog';
    
    render(
      <Provider store={store}>
        <BrowserRouter>
          <ChatPopup />
        </BrowserRouter>
      </Provider>
    );
    
    // Simulate opening the chat popup on a different page
    store.dispatch(openChatPopup());
    
    // Get the updateUIState function
    const { useSearch } = await import('../../../hooks/useSearch');
    const { updateUIState } = useSearch();
    
    // Re-render with updated lastPage
    store = mockStore({
      ...store.getState(),
      chatPopup: {
        ...store.getState().chatPopup,
        lastPage: '/catalog'
      }
    });
    
    render(
      <Provider store={store}>
        <BrowserRouter>
          <ChatPopup />
        </BrowserRouter>
      </Provider>
    );
    
    // Verify updateUIState was called with the correct parameters
    expect(updateUIState).toHaveBeenCalledWith(expect.objectContaining({
      lastPage: '/catalog'
    }));
    
    // Restore original pathname
    window.location.pathname = originalPathname;
  });
  
  test('session state is synced with chat popup state', async () => {
    // Mock the updateSessionUIState action
    store.dispatch = vi.fn((action) => {
      if (action.type === updateSessionUIState.type) {
        // Check that the action payload contains the correct UI state
        expect(action.payload).toEqual(expect.objectContaining({
          isOpen: true,
          isMinimized: false,
          position: { x: 100, y: 100 },
          size: { width: 350, height: 450 },
          lastPage: '/'
        }));
      }
    });
    
    render(
      <Provider store={store}>
        <BrowserRouter>
          <ChatPopup />
        </BrowserRouter>
      </Provider>
    );
    
    // Verify that updateUIState was called
    const { useSearch } = await import('../../../hooks/useSearch');
    const { updateUIState } = useSearch();
    expect(updateUIState).toHaveBeenCalled();
  });
});