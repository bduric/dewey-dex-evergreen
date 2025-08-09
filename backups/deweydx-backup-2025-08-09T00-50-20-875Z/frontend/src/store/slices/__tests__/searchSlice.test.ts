import { vi, describe, test, expect, beforeEach } from 'vitest';
import searchReducer, {
  clearSearch,
  addUserMessage,
  updateSessionUIState
} from '../searchSlice';

describe('searchSlice', () => {
  let localStorageMock: any;
  
  beforeEach(() => {
    // Mock localStorage
    localStorageMock = {
      getItem: vi.fn(),
      setItem: vi.fn(),
      removeItem: vi.fn(),
      clear: vi.fn(),
    };
    
    // Set up global localStorage mock
    Object.defineProperty(global, 'localStorage', {
      value: localStorageMock,
      writable: true
    });
    
    // Mock Date.now and new Date()
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2023-01-01'));
  });
  
  afterEach(() => {
    vi.useRealTimers();
  });
  
  test('should handle clearSearch', () => {
    const initialState = {
      currentSession: { id: 'session-1', userId: 'user-1', messages: [], context: { query: '', filters: {}, refinements: [] }, createdAt: '', updatedAt: '' },
      messages: [{ id: 'msg-1', role: 'USER', content: 'Hello', timestamp: '2023-01-01T00:00:00.000Z' }],
      results: [{ id: 'result-1', title: 'Book 1' }],
      loading: false,
      error: null
    };
    
    const nextState = searchReducer(initialState, clearSearch());
    
    expect(nextState.currentSession).toBeNull();
    expect(nextState.messages).toEqual([]);
    expect(nextState.results).toEqual([]);
    expect(nextState.error).toBeNull();
    
    // Check localStorage was called
    expect(localStorageMock.removeItem).toHaveBeenCalledWith('chatConversationMessages');
    expect(localStorageMock.removeItem).toHaveBeenCalledWith('chatConversationSession');
  });
  
  test('should handle addUserMessage', () => {
    const initialState = {
      currentSession: null,
      messages: [],
      results: [],
      loading: false,
      error: null
    };
    
    const message = 'Hello, how are you?';
    const nextState = searchReducer(initialState, addUserMessage(message));
    
    expect(nextState.messages.length).toBe(1);
    expect(nextState.messages[0].role).toBe('USER');
    expect(nextState.messages[0].content).toBe(message);
    
    // Check localStorage was called
    expect(localStorageMock.setItem).toHaveBeenCalledWith('chatConversationMessages', JSON.stringify(nextState.messages));
  });
  
  test('should handle updateSessionUIState', () => {
    const initialState = {
      currentSession: {
        id: 'session-1',
        userId: 'user-1',
        messages: [],
        context: { query: '', filters: {}, refinements: [] },
        createdAt: '',
        updatedAt: ''
      },
      messages: [],
      results: [],
      loading: false,
      error: null
    };
    
    const uiState = {
      isOpen: true,
      isMinimized: false,
      position: { x: 100, y: 100 },
      size: { width: 350, height: 450 },
      lastPage: '/'
    };
    
    const nextState = searchReducer(initialState, updateSessionUIState(uiState));
    
    expect(nextState.currentSession?.uiState).toEqual(uiState);
    
    // Check localStorage was called
    expect(localStorageMock.setItem).toHaveBeenCalledWith('chatConversationSession', JSON.stringify(nextState.currentSession));
  });
});