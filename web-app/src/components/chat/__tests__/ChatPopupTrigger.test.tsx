import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { Provider } from 'react-redux';
import configureStore from 'redux-mock-store';
import ChatPopupTrigger from '../ChatPopupTrigger';
import { openChatPopup } from '../../../store/slices/chatPopupSlice';

// Create mock store
const mockStore = configureStore([]);

describe('ChatPopupTrigger Component', () => {
  let store: any;
  
  beforeEach(() => {
    store = mockStore({
      chatPopup: {
        isOpen: false,
        isMinimized: false,
        position: { x: 100, y: 100 },
        size: { width: 350, height: 450 },
        lastPage: '/'
      }
    });
    
    // Mock dispatch
    store.dispatch = jest.fn();
  });
  
  test('renders correctly when chat is closed', () => {
    render(
      <Provider store={store}>
        <ChatPopupTrigger />
      </Provider>
    );
    
    expect(screen.getByTestId('chat-popup-trigger')).toBeInTheDocument();
  });
  
  test('does not render when chat is open', () => {
    store = mockStore({
      chatPopup: {
        isOpen: true,
        isMinimized: false,
        position: { x: 100, y: 100 },
        size: { width: 350, height: 450 },
        lastPage: '/'
      }
    });
    
    render(
      <Provider store={store}>
        <ChatPopupTrigger />
      </Provider>
    );
    
    expect(screen.queryByTestId('chat-popup-trigger')).not.toBeInTheDocument();
  });
  
  test('dispatches openChatPopup action when clicked', () => {
    render(
      <Provider store={store}>
        <ChatPopupTrigger />
      </Provider>
    );
    
    fireEvent.click(screen.getByTestId('chat-popup-trigger'));
    expect(store.dispatch).toHaveBeenCalledWith(openChatPopup());
  });
  
  test('applies correct position classes', () => {
    const { rerender } = render(
      <Provider store={store}>
        <ChatPopupTrigger position="bottom-right" />
      </Provider>
    );
    
    expect(screen.getByTestId('chat-popup-trigger')).toHaveClass('bottom-6');
    expect(screen.getByTestId('chat-popup-trigger')).toHaveClass('right-6');
    
    rerender(
      <Provider store={store}>
        <ChatPopupTrigger position="top-left" />
      </Provider>
    );
    
    expect(screen.getByTestId('chat-popup-trigger')).toHaveClass('top-6');
    expect(screen.getByTestId('chat-popup-trigger')).toHaveClass('left-6');
  });
  
  test('applies custom className', () => {
    render(
      <Provider store={store}>
        <ChatPopupTrigger className="custom-class" />
      </Provider>
    );
    
    expect(screen.getByTestId('chat-popup-trigger')).toHaveClass('custom-class');
  });
});