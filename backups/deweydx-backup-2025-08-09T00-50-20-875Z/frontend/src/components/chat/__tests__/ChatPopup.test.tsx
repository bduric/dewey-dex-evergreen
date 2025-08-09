import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { Provider } from 'react-redux';
import configureStore from 'redux-mock-store';
import { BrowserRouter } from 'react-router-dom';
import ChatPopup from '../ChatPopup';
import { 
  closeChatPopup, 
  minimizeChatPopup, 
  expandChatPopup,
  updateChatPopupPosition,
  updateChatPopupSize
} from '../../../store/slices/chatPopupSlice';

// Mock the hooks
jest.mock('../../../hooks/useSearch', () => ({
  __esModule: true,
  useSearch: () => ({
    messages: [],
    recommendations: [],
    loading: false,
    error: null,
    sendMessage: jest.fn(),
    handleItemClick: jest.fn(),
    currentSession: null
  })
}));

// Mock the ChatInterface component
jest.mock('../../search/ChatInterface', () => ({
  __esModule: true,
  default: () => <div data-testid="mock-chat-interface">Chat Interface</div>
}));

// Create mock store
const mockStore = configureStore([]);

describe('ChatPopup Component', () => {
  let store: any;
  
  beforeEach(() => {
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
  
  it('renders correctly when open', () => {
    render(
      <Provider store={store}>
        <BrowserRouter>
          <ChatPopup />
        </BrowserRouter>
      </Provider>
    );
    
    expect(screen.getByTestId('chat-popup')).toBeInTheDocument();
    expect(screen.getByTestId('chat-popup-header')).toBeInTheDocument();
    expect(screen.getByTestId('minimize-button')).toBeInTheDocument();
    expect(screen.getByTestId('close-button')).toBeInTheDocument();
    expect(screen.getByTestId('mock-chat-interface')).toBeInTheDocument();
  });
  
  it('does not render when closed', () => {
    store = mockStore({
      chatPopup: {
        isOpen: false,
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
    
    render(
      <Provider store={store}>
        <BrowserRouter>
          <ChatPopup />
        </BrowserRouter>
      </Provider>
    );
    
    expect(screen.queryByTestId('chat-popup')).not.toBeInTheDocument();
  });
  
  it('renders minimized state correctly', () => {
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
    
    expect(screen.getByTestId('chat-popup')).toBeInTheDocument();
    expect(screen.getByTestId('expand-button')).toBeInTheDocument();
    expect(screen.queryByTestId('minimize-button')).not.toBeInTheDocument();
    expect(screen.queryByTestId('mock-chat-interface')).not.toBeInTheDocument();
  });
  
  it('dispatches close action when close button is clicked', () => {
    render(
      <Provider store={store}>
        <BrowserRouter>
          <ChatPopup />
        </BrowserRouter>
      </Provider>
    );
    
    fireEvent.click(screen.getByTestId('close-button'));
    expect(store.dispatch).toHaveBeenCalledWith(closeChatPopup());
  });
  
  it('dispatches minimize action when minimize button is clicked', () => {
    render(
      <Provider store={store}>
        <BrowserRouter>
          <ChatPopup />
        </BrowserRouter>
      </Provider>
    );
    
    fireEvent.click(screen.getByTestId('minimize-button'));
    expect(store.dispatch).toHaveBeenCalledWith(minimizeChatPopup());
  });
  
  it('dispatches expand action when expand button is clicked in minimized state', () => {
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
    
    fireEvent.click(screen.getByTestId('expand-button'));
    expect(store.dispatch).toHaveBeenCalledWith(expandChatPopup());
  });
  
  it('starts dragging when header is clicked', () => {
    render(
      <Provider store={store}>
        <BrowserRouter>
          <ChatPopup />
        </BrowserRouter>
      </Provider>
    );
    
    const header = screen.getByTestId('chat-popup-header');
    fireEvent.mouseDown(header, { clientX: 150, clientY: 150 });
    
    // Simulate mouse move
    fireEvent.mouseMove(document, { clientX: 200, clientY: 200 });
    
    // Verify position update was dispatched
    expect(store.dispatch).toHaveBeenCalled();
    
    // Simulate mouse up to end dragging
    fireEvent.mouseUp(document);
  });
  
  it('starts resizing when resize handle is clicked', () => {
    render(
      <Provider store={store}>
        <BrowserRouter>
          <ChatPopup />
        </BrowserRouter>
      </Provider>
    );
    
    const resizeHandle = screen.getByTestId('resize-handle');
    fireEvent.mouseDown(resizeHandle, { clientX: 450, clientY: 550 });
    
    // Simulate mouse move
    fireEvent.mouseMove(document, { clientX: 500, clientY: 600 });
    
    // Verify size update was dispatched
    expect(store.dispatch).toHaveBeenCalled();
    
    // Simulate mouse up to end resizing
    fireEvent.mouseUp(document);
  });
});