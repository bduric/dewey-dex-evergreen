import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom';
import ChatInput from '../ChatInput';

// Mock localStorage
const localStorageMock = {
  getItem: jest.fn(),
  setItem: jest.fn(),
  removeItem: jest.fn(),
  clear: jest.fn(),
};
global.localStorage = localStorageMock as any;

describe('ChatInput with Search Suggestions', () => {
  const mockOnSendMessage = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
    localStorageMock.getItem.mockReturnValue(JSON.stringify(['Previous search', 'Another search']));
  });

  it('renders input field correctly', () => {
    render(<ChatInput onSendMessage={mockOnSendMessage} />);
    
    const input = screen.getByTestId('chat-input');
    expect(input).toBeInTheDocument();
    expect(input).toHaveAttribute('placeholder', 'Ask DeweyDex Bot about books...');
  });

  it('shows suggestions when input is focused', async () => {
    render(<ChatInput onSendMessage={mockOnSendMessage} />);
    
    const input = screen.getByTestId('chat-input');
    fireEvent.focus(input);

    await waitFor(() => {
      expect(screen.getByText('Recent Searches')).toBeInTheDocument();
      expect(screen.getByText('Popular Searches')).toBeInTheDocument();
    });
  });

  it('filters suggestions based on input', async () => {
    render(<ChatInput onSendMessage={mockOnSendMessage} />);
    
    const input = screen.getByTestId('chat-input');
    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: 'science' } });

    await waitFor(() => {
      expect(screen.getByText('Science fiction books')).toBeInTheDocument();
    });
  });

  it('handles suggestion click', async () => {
    render(<ChatInput onSendMessage={mockOnSendMessage} />);
    
    const input = screen.getByTestId('chat-input');
    fireEvent.focus(input);

    await waitFor(() => {
      const suggestion = screen.getByText('Science fiction books');
      fireEvent.click(suggestion);
    });

    expect(input).toHaveValue('Science fiction books');
  });

  it('saves search to history when submitted', () => {
    render(<ChatInput onSendMessage={mockOnSendMessage} />);
    
    const input = screen.getByTestId('chat-input');
    const sendButton = screen.getByTestId('send-button');
    
    fireEvent.change(input, { target: { value: 'Test search' } });
    fireEvent.click(sendButton);

    expect(mockOnSendMessage).toHaveBeenCalledWith('Test search');
    expect(localStorageMock.setItem).toHaveBeenCalledWith(
      'searchHistory',
      expect.stringContaining('Test search')
    );
  });

  it('handles keyboard navigation', async () => {
    render(<ChatInput onSendMessage={mockOnSendMessage} />);
    
    const input = screen.getByTestId('chat-input');
    fireEvent.focus(input);

    await waitFor(() => {
      expect(screen.getByText('Recent Searches')).toBeInTheDocument();
    });

    // Test arrow down navigation
    fireEvent.keyDown(input, { key: 'ArrowDown' });
    
    // Test escape to close suggestions
    fireEvent.keyDown(input, { key: 'Escape' });
    
    await waitFor(() => {
      expect(screen.queryByText('Recent Searches')).not.toBeInTheDocument();
    });
  });
});