import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { Provider } from 'react-redux';
import configureStore from 'redux-mock-store';
import ChatIcon from '../ChatIcon';
import { toggleChatPopup } from '../../../store/slices/chatPopupSlice';

// Create mock store
const mockStore = configureStore([]);

describe('ChatIcon Component', () => {
  let store: any;
  
  beforeEach(() => {
    store = mockStore({
      chatPopup: {
        isOpen: false
      }
    });
    
    // Mock dispatch
    store.dispatch = jest.fn();
  });
  
  it('renders correctly', () => {
    render(
      <Provider store={store}>
        <ChatIcon />
      </Provider>
    );
    
    expect(screen.getByTestId('chat-icon-button')).toBeInTheDocument();
  });
  
  it('dispatches toggle action when clicked', () => {
    render(
      <Provider store={store}>
        <ChatIcon />
      </Provider>
    );
    
    fireEvent.click(screen.getByTestId('chat-icon-button'));
    expect(store.dispatch).toHaveBeenCalledWith(toggleChatPopup());
  });
  
  it('has correct aria-label when chat is closed', () => {
    render(
      <Provider store={store}>
        <ChatIcon />
      </Provider>
    );
    
    expect(screen.getByTestId('chat-icon-button')).toHaveAttribute('aria-label', 'Open chat');
  });
  
  it('has correct aria-label when chat is open', () => {
    store = mockStore({
      chatPopup: {
        isOpen: true
      }
    });
    
    render(
      <Provider store={store}>
        <ChatIcon />
      </Provider>
    );
    
    expect(screen.getByTestId('chat-icon-button')).toHaveAttribute('aria-label', 'Close chat');
  });
  
  it('applies custom className when provided', () => {
    render(
      <Provider store={store}>
        <ChatIcon className="custom-class" />
      </Provider>
    );
    
    expect(screen.getByTestId('chat-icon-button')).toHaveClass('custom-class');
  });
});