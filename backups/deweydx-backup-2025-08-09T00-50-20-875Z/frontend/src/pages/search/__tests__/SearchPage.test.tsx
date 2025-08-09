import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { Provider } from 'react-redux';
import { BrowserRouter } from 'react-router-dom';
import configureStore from 'redux-mock-store';
import thunk from 'redux-thunk';
import SearchPage from '../SearchPage';
import { sendMessage, getConversation, addUserMessage, refineSearch } from '../../../store/slices/searchSlice';

// Mock the redux store
const middlewares = [thunk];
const mockStore = configureStore(middlewares);

// Mock the ChatInterface component
jest.mock('../../../components/search/ChatInterface', () => {
  return function MockChatInterface({ messages, recommendations, loading, error, onSendMessage, onItemClick }: any) {
    return (
      <div data-testid="chat-interface">
        <div data-testid="messages-count">{messages.length}</div>
        <div data-testid="recommendations-count">{recommendations.length}</div>
        <div data-testid="loading-state">{loading.toString()}</div>
        <div data-testid="error-state">{error || 'null'}</div>
        <button 
          data-testid="send-message-button" 
          onClick={() => onSendMessage('Test message')}
        >
          Send Message
        </button>
        <button 
          data-testid="item-click-button" 
          onClick={() => onItemClick('test-item-id')}
        >
          Click Item
        </button>
      </div>
    );
  };
});

// Mock localStorage
const mockLocalStorage = {
  getItem: jest.fn(),
  setItem: jest.fn(),
  clear: jest.fn()
};
Object.defineProperty(window, 'localStorage', { value: mockLocalStorage });

// Mock the react-router-dom hooks
const mockNavigate = jest.fn();
const mockLocation = { search: '' };
jest.mock('react-router-dom', () => ({
  ...jest.requireActual('react-router-dom'),
  useParams: () => ({ sessionId: 'test-session-id' }),
  useNavigate: () => mockNavigate,
  useLocation: () => mockLocation
}));

describe('SearchPage Component', () => {
  let store: any;
  
  beforeEach(() => {
    store = mockStore({
      search: {
        currentSession: { id: 'test-session-id' },
        messages: [
          { id: 'msg1', role: 'USER', content: 'Hello', timestamp: new Date() },
          { id: 'msg2', role: 'ASSISTANT', content: 'Hi there', timestamp: new Date() },
        ],
        results: [
          { id: 'book1', title: 'Test Book', author: 'Test Author', availability: 'AVAILABLE' },
        ],
        loading: false,
        error: null,
      },
    });
    
    // Mock the dispatch function
    store.dispatch = jest.fn();
    
    // Reset mocks
    mockNavigate.mockReset();
    mockLocalStorage.setItem.mockReset();
  });

  test('renders the chat interface', () => {
    render(
      <Provider store={store}>
        <BrowserRouter>
          <SearchPage />
        </BrowserRouter>
      </Provider>
    );
    
    expect(screen.getByTestId('chat-interface')).toBeInTheDocument();
    expect(screen.getByText('Library Search Assistant')).toBeInTheDocument();
  });

  test('dispatches getConversation when sessionId is provided', () => {
    render(
      <Provider store={store}>
        <BrowserRouter>
          <SearchPage />
        </BrowserRouter>
      </Provider>
    );
    
    expect(store.dispatch).toHaveBeenCalledWith(expect.any(Function));
  });

  test('dispatches actions when sending a message', () => {
    render(
      <Provider store={store}>
        <BrowserRouter>
          <SearchPage />
        </BrowserRouter>
      </Provider>
    );
    
    fireEvent.click(screen.getByTestId('send-message-button'));
    
    // Should dispatch addUserMessage and sendMessage actions
    expect(store.dispatch).toHaveBeenCalledWith(addUserMessage('Test message'));
    expect(store.dispatch).toHaveBeenCalledWith(expect.any(Function));
  });

  test('passes correct props to ChatInterface', () => {
    render(
      <Provider store={store}>
        <BrowserRouter>
          <SearchPage />
        </BrowserRouter>
      </Provider>
    );
    
    expect(screen.getByTestId('messages-count').textContent).toBe('2');
    expect(screen.getByTestId('recommendations-count').textContent).toBe('1');
    expect(screen.getByTestId('loading-state').textContent).toBe('false');
    expect(screen.getByTestId('error-state').textContent).toBe('null');
  });
  
  test('updates URL when session ID changes', () => {
    const storeWithoutSessionId = mockStore({
      search: {
        currentSession: { id: 'new-session-id' },
        messages: [],
        results: [],
        loading: false,
        error: null,
      },
    });
    storeWithoutSessionId.dispatch = jest.fn();
    
    render(
      <Provider store={storeWithoutSessionId}>
        <BrowserRouter>
          <SearchPage />
        </BrowserRouter>
      </Provider>
    );
    
    expect(mockNavigate).toHaveBeenCalledWith('/search/new-session-id', { replace: true });
  });
  
  test('stores session ID in localStorage when clicking on an item', () => {
    render(
      <Provider store={store}>
        <BrowserRouter>
          <SearchPage />
        </BrowserRouter>
      </Provider>
    );
    
    fireEvent.click(screen.getByTestId('item-click-button'));
    
    expect(mockLocalStorage.setItem).toHaveBeenCalledWith('lastSearchSessionId', 'test-session-id');
    expect(mockNavigate).toHaveBeenCalledWith('/catalog/items/test-item-id');
  });
  
  test('processes search refinement from URL query parameters', () => {
    // Set up mock location with search params
    mockLocation.search = '?refine=similar&itemId=book123';
    
    render(
      <Provider store={store}>
        <BrowserRouter>
          <SearchPage />
        </BrowserRouter>
      </Provider>
    );
    
    // Should dispatch addUserMessage and sendMessage actions with the refinement query
    expect(store.dispatch).toHaveBeenCalledWith(addUserMessage('Show me more books like the one with ID book123'));
    expect(store.dispatch).toHaveBeenCalledWith(expect.any(Function));
    
    // Should clear the query params
    expect(mockNavigate).toHaveBeenCalledWith('/search/test-session-id', { replace: true });
  });
});