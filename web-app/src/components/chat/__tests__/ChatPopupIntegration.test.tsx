import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { Provider } from 'react-redux';
import configureStore from 'redux-mock-store';
import { BrowserRouter } from 'react-router-dom';
import ChatPopup from '../ChatPopup';
import { ConversationMessage, CatalogItem } from '../../../types/shared';

// Create mock store
const mockStore = configureStore([]);

// Mock the useSearch hook
jest.mock('../../../hooks/useSearch', () => ({
  __esModule: true,
  useSearch: () => ({
    messages: [
      {
        id: 'user-1',
        role: 'USER',
        content: 'Can you recommend some science fiction books?',
        timestamp: new Date('2023-01-01T12:00:00Z').toISOString(),
      },
      {
        id: 'assistant-1',
        role: 'ASSISTANT',
        content: 'Here are some science fiction recommendations:',
        recommendations: ['book1', 'book2'],
        timestamp: new Date('2023-01-01T12:01:00Z').toISOString(),
      },
    ],
    recommendations: [
      {
        id: 'book1',
        title: 'Dune',
        authors: ['Frank Herbert'],
        coverImageUrl: 'https://example.com/dune.jpg',
        availability: { isAvailable: true, totalCopies: 5, availableCopies: 2, holdQueueLength: 0 },
      },
      {
        id: 'book2',
        title: 'Neuromancer',
        authors: ['William Gibson'],
        coverImageUrl: 'https://example.com/neuromancer.jpg',
        availability: { isAvailable: false, totalCopies: 3, availableCopies: 0, holdQueueLength: 2 },
      },
    ],
    loading: false,
    error: null,
    sendMessage: jest.fn(),
    handleItemClick: jest.fn(),
    currentSession: { id: 'session-1', userId: 'user-1', messages: [], context: { query: '', filters: {}, refinements: [] }, createdAt: '', updatedAt: '' }
  })
}));

describe('ChatPopup Integration Tests', () => {
  let store: any;
  
  beforeEach(() => {
    // Mock localStorage
    const localStorageMock = {
      getItem: jest.fn(),
      setItem: jest.fn(),
      removeItem: jest.fn(),
      clear: jest.fn(),
    };
    Object.defineProperty(window, 'localStorage', { value: localStorageMock });
    
    store = mockStore({
      chatPopup: {
        isOpen: true,
        isMinimized: false,
        position: { x: 100, y: 100 },
        size: { width: 350, height: 450 },
        lastPage: '/'
      },
      search: {
        messages: [],
        results: [],
        loading: false,
        error: null,
        currentSession: null
      }
    });
    
    // Mock dispatch
    store.dispatch = jest.fn();
  });
  
  test('renders ChatInterface within ChatPopup correctly', () => {
    render(
      <Provider store={store}>
        <BrowserRouter>
          <ChatPopup />
        </BrowserRouter>
      </Provider>
    );
    
    // Check that the popup is rendered
    expect(screen.getByTestId('chat-popup')).toBeInTheDocument();
    
    // Check that the chat messages are rendered
    expect(screen.getByText('Can you recommend some science fiction books?')).toBeInTheDocument();
    expect(screen.getByText('Here are some science fiction recommendations:')).toBeInTheDocument();
    
    // Check that recommendations are rendered
    expect(screen.getByText('Dune')).toBeInTheDocument();
    expect(screen.getByText('Frank Herbert')).toBeInTheDocument();
    expect(screen.getByText('Neuromancer')).toBeInTheDocument();
    expect(screen.getByText('William Gibson')).toBeInTheDocument();
  });
  
  test('chat interface is hidden when popup is minimized', async () => {
    store = mockStore({
      chatPopup: {
        isOpen: true,
        isMinimized: true,
        position: { x: 100, y: 100 },
        size: { width: 350, height: 450 },
        lastPage: '/'
      },
      search: {
        messages: [],
        results: [],
        loading: false,
        error: null,
        currentSession: null
      }
    });
    
    render(
      <Provider store={store}>
        <BrowserRouter>
          <ChatPopup />
        </BrowserRouter>
      </Provider>
    );
    
    // Check that the popup header is still visible
    expect(screen.getByTestId('chat-popup-header')).toBeInTheDocument();
    
    // Check that the chat messages are not rendered
    expect(screen.queryByText('Can you recommend some science fiction books?')).not.toBeInTheDocument();
  });
  
  test('chat interface appears when popup is expanded', async () => {
    // Start with minimized state
    store = mockStore({
      chatPopup: {
        isOpen: true,
        isMinimized: true,
        position: { x: 100, y: 100 },
        size: { width: 350, height: 450 },
        lastPage: '/'
      },
      search: {
        messages: [],
        results: [],
        loading: false,
        error: null,
        currentSession: null
      }
    });
    
    render(
      <Provider store={store}>
        <BrowserRouter>
          <ChatPopup />
        </BrowserRouter>
      </Provider>
    );
    
    // Expand the popup
    fireEvent.click(screen.getByTestId('expand-button'));
    
    // Check that expand action was dispatched
    expect(store.dispatch).toHaveBeenCalled();
    
    // Update store to simulate expanded state
    store = mockStore({
      chatPopup: {
        isOpen: true,
        isMinimized: false,
        position: { x: 100, y: 100 },
        size: { width: 350, height: 450 },
        lastPage: '/'
      },
      search: {
        messages: [],
        results: [],
        loading: false,
        error: null,
        currentSession: null
      }
    });
    
    // Re-render with updated store
    render(
      <Provider store={store}>
        <BrowserRouter>
          <ChatPopup />
        </BrowserRouter>
      </Provider>
    );
    
    // Now the chat interface should be visible
    expect(screen.getByText('Can you recommend some science fiction books?')).toBeInTheDocument();
  });
  
  test('chat input sends message when submitted', () => {
    const { useSearch } = require('../../../hooks/useSearch');
    const { sendMessage } = useSearch();
    
    render(
      <Provider store={store}>
        <BrowserRouter>
          <ChatPopup />
        </BrowserRouter>
      </Provider>
    );
    
    // Find the input and button
    const input = screen.getByTestId('chat-input');
    const sendButton = screen.getByTestId('send-button');
    
    // Type a message
    fireEvent.change(input, { target: { value: 'I want to read fantasy books' } });
    
    // Submit the form
    fireEvent.click(sendButton);
    
    // Check that sendMessage was called
    expect(sendMessage).toHaveBeenCalledWith('I want to read fantasy books');
  });
  
  test('recommendation items are clickable', () => {
    const { useSearch } = require('../../../hooks/useSearch');
    const { handleItemClick } = useSearch();
    
    render(
      <Provider store={store}>
        <BrowserRouter>
          <ChatPopup />
        </BrowserRouter>
      </Provider>
    );
    
    // Find and click a recommendation
    const recommendationItem = screen.getByText('Dune').closest('div[role="button"]');
    fireEvent.click(recommendationItem!);
    
    // Check that handleItemClick was called with the correct item ID
    expect(handleItemClick).toHaveBeenCalledWith('book1');
  });
  
  test('proper contrast and styling is applied to chat messages', () => {
    render(
      <Provider store={store}>
        <BrowserRouter>
          <ChatPopup />
        </BrowserRouter>
      </Provider>
    );
    
    // Find user message and check styling
    const userMessage = screen.getByText('Can you recommend some science fiction books?');
    const userMessageContainer = userMessage.closest('div[class*="bg-blue"]');
    expect(userMessageContainer).toHaveClass('bg-blue-700');
    expect(userMessageContainer).toHaveClass('text-white');
    
    // Find assistant message and check styling
    const assistantMessage = screen.getByText('Here are some science fiction recommendations:');
    const assistantMessageContainer = assistantMessage.closest('div[class*="bg-gray"]');
    expect(assistantMessageContainer).toHaveClass('bg-gray-100');
    expect(assistantMessageContainer).toHaveClass('text-gray-900');
  });
});