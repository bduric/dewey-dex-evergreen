import { vi, describe, test, expect, beforeEach } from 'vitest';
import chatPopupReducer, {
  openChatPopup,
  closeChatPopup,
  minimizeChatPopup,
  expandChatPopup,
  updateChatPopupPosition,
  updateChatPopupSize,
  setSessionId,
  syncWithUIState
} from '../chatPopupSlice';

describe('chatPopupSlice', () => {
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
    
    // Mock window.location.pathname
    Object.defineProperty(global, 'window', {
      value: {
        location: {
          pathname: '/'
        },
        innerWidth: 1024,
        innerHeight: 768
      },
      writable: true
    });
  });
  
  test('should handle openChatPopup', () => {
    const initialState = {
      isOpen: false,
      isMinimized: true,
      position: { x: 100, y: 100 },
      size: { width: 350, height: 450 },
      lastPage: '/',
      sessionId: null
    };
    
    const nextState = chatPopupReducer(initialState, openChatPopup());
    
    expect(nextState.isOpen).toBe(true);
    expect(nextState.isMinimized).toBe(false);
    expect(nextState.lastPage).toBe('/');
    
    // Check localStorage was called
    expect(localStorageMock.setItem).toHaveBeenCalledWith('chatPopupLastPage', '/');
    expect(localStorageMock.setItem).toHaveBeenCalledWith('chatPopupMinimized', 'false');
  });
  
  test('should handle minimizeChatPopup', () => {
    const initialState = {
      isOpen: true,
      isMinimized: false,
      position: { x: 100, y: 100 },
      size: { width: 350, height: 450 },
      lastPage: '/',
      sessionId: null
    };
    
    const nextState = chatPopupReducer(initialState, minimizeChatPopup());
    
    expect(nextState.isMinimized).toBe(true);
    
    // Check localStorage was called
    expect(localStorageMock.setItem).toHaveBeenCalledWith('chatPopupMinimized', 'true');
  });
  
  test('should handle updateChatPopupPosition', () => {
    const initialState = {
      isOpen: true,
      isMinimized: false,
      position: { x: 100, y: 100 },
      size: { width: 350, height: 450 },
      lastPage: '/',
      sessionId: null
    };
    
    const newPosition = { x: 200, y: 200 };
    const nextState = chatPopupReducer(initialState, updateChatPopupPosition(newPosition));
    
    expect(nextState.position).toEqual(newPosition);
    
    // Check localStorage was called
    expect(localStorageMock.setItem).toHaveBeenCalledWith('chatPopupPosition', JSON.stringify(newPosition));
  });
  
  test('should handle updateChatPopupSize', () => {
    const initialState = {
      isOpen: true,
      isMinimized: false,
      position: { x: 100, y: 100 },
      size: { width: 350, height: 450 },
      lastPage: '/',
      sessionId: null
    };
    
    const newSize = { width: 400, height: 500 };
    const nextState = chatPopupReducer(initialState, updateChatPopupSize(newSize));
    
    expect(nextState.size).toEqual(newSize);
    
    // Check localStorage was called
    expect(localStorageMock.setItem).toHaveBeenCalledWith('chatPopupSize', JSON.stringify(newSize));
  });
  
  test('should handle setSessionId', () => {
    const initialState = {
      isOpen: true,
      isMinimized: false,
      position: { x: 100, y: 100 },
      size: { width: 350, height: 450 },
      lastPage: '/',
      sessionId: null
    };
    
    const sessionId = 'session-123';
    const nextState = chatPopupReducer(initialState, setSessionId(sessionId));
    
    expect(nextState.sessionId).toBe(sessionId);
    
    // Check localStorage was called
    expect(localStorageMock.setItem).toHaveBeenCalledWith('chatPopupSessionId', sessionId);
  });
  
  test('should handle syncWithUIState', () => {
    const initialState = {
      isOpen: true,
      isMinimized: false,
      position: { x: 100, y: 100 },
      size: { width: 350, height: 450 },
      lastPage: '/',
      sessionId: null
    };
    
    const uiState = {
      isOpen: false,
      isMinimized: true,
      position: { x: 200, y: 200 },
      size: { width: 400, height: 500 },
      lastPage: '/catalog'
    };
    
    const nextState = chatPopupReducer(initialState, syncWithUIState(uiState));
    
    expect(nextState.isOpen).toBe(false);
    expect(nextState.isMinimized).toBe(true);
    expect(nextState.position).toEqual(uiState.position);
    expect(nextState.size).toEqual(uiState.size);
    expect(nextState.lastPage).toBe('/catalog');
    
    // Check localStorage was called
    expect(localStorageMock.setItem).toHaveBeenCalledWith('chatPopupMinimized', 'true');
    expect(localStorageMock.setItem).toHaveBeenCalledWith('chatPopupPosition', JSON.stringify(uiState.position));
    expect(localStorageMock.setItem).toHaveBeenCalledWith('chatPopupSize', JSON.stringify(uiState.size));
    expect(localStorageMock.setItem).toHaveBeenCalledWith('chatPopupLastPage', '/catalog');
  });
});