import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { BrowserRouter } from 'react-router-dom';
import '@testing-library/jest-dom';
import SearchBar from '../SearchBar';

// Mock localStorage
const localStorageMock = {
  getItem: jest.fn(),
  setItem: jest.fn(),
  removeItem: jest.fn(),
  clear: jest.fn(),
};
global.localStorage = localStorageMock as any;

// Mock useNavigate
const mockNavigate = jest.fn();
jest.mock('react-router-dom', () => ({
  ...jest.requireActual('react-router-dom'),
  useNavigate: () => mockNavigate,
}));

const SearchBarWrapper: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <BrowserRouter>{children}</BrowserRouter>
);

describe('SearchBar with Search Suggestions', () => {
  const mockOnSearch = jest.fn();
  const mockOnClear = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
    localStorageMock.getItem.mockReturnValue(JSON.stringify(['Previous search', 'Another search']));
  });

  it('renders search input correctly', () => {
    render(
      <SearchBarWrapper>
        <SearchBar onSearch={mockOnSearch} />
      </SearchBarWrapper>
    );
    
    const input = screen.getByLabelText('Search');
    expect(input).toBeInTheDocument();
    expect(input).toHaveAttribute('placeholder', 'Search for books, authors, or genres...');
  });

  it('shows suggestions when input is focused', async () => {
    render(
      <SearchBarWrapper>
        <SearchBar onSearch={mockOnSearch} />
      </SearchBarWrapper>
    );
    
    const input = screen.getByLabelText('Search');
    fireEvent.focus(input);

    await waitFor(() => {
      expect(screen.getByText('Recent Searches')).toBeInTheDocument();
      expect(screen.getByText('Popular Searches')).toBeInTheDocument();
    });
  });

  it('filters suggestions based on input', async () => {
    render(
      <SearchBarWrapper>
        <SearchBar onSearch={mockOnSearch} />
      </SearchBarWrapper>
    );
    
    const input = screen.getByLabelText('Search');
    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: 'science' } });

    await waitFor(() => {
      expect(screen.getByText('Science fiction books')).toBeInTheDocument();
    });
  });

  it('handles suggestion click and triggers search', async () => {
    render(
      <SearchBarWrapper>
        <SearchBar onSearch={mockOnSearch} />
      </SearchBarWrapper>
    );
    
    const input = screen.getByLabelText('Search');
    fireEvent.focus(input);

    await waitFor(() => {
      const suggestion = screen.getByText('Science fiction books');
      fireEvent.click(suggestion);
    });

    expect(mockOnSearch).toHaveBeenCalledWith('Science fiction books');
    expect(localStorageMock.setItem).toHaveBeenCalledWith(
      'searchHistory',
      expect.stringContaining('Science fiction books')
    );
  });

  it('saves search to history when form is submitted', () => {
    render(
      <SearchBarWrapper>
        <SearchBar onSearch={mockOnSearch} />
      </SearchBarWrapper>
    );
    
    const input = screen.getByLabelText('Search');
    
    fireEvent.change(input, { target: { value: 'Test search' } });
    fireEvent.submit(input.closest('form')!);

    expect(mockOnSearch).toHaveBeenCalledWith('Test search');
    expect(localStorageMock.setItem).toHaveBeenCalledWith(
      'searchHistory',
      expect.stringContaining('Test search')
    );
  });

  it('navigates to search page when no onSearch prop provided', () => {
    render(
      <SearchBarWrapper>
        <SearchBar />
      </SearchBarWrapper>
    );
    
    const input = screen.getByLabelText('Search');
    
    fireEvent.change(input, { target: { value: 'Test query' } });
    fireEvent.submit(input.closest('form')!);

    expect(mockNavigate).toHaveBeenCalledWith('/catalog?search=Test%20query');
  });

  it('handles keyboard navigation', async () => {
    render(
      <SearchBarWrapper>
        <SearchBar onSearch={mockOnSearch} />
      </SearchBarWrapper>
    );
    
    const input = screen.getByLabelText('Search');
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

  it('clears search history when clear button is clicked', async () => {
    render(
      <SearchBarWrapper>
        <SearchBar onSearch={mockOnSearch} />
      </SearchBarWrapper>
    );
    
    const input = screen.getByLabelText('Search');
    fireEvent.focus(input);

    await waitFor(() => {
      const clearButton = screen.getByLabelText('Clear search history');
      fireEvent.click(clearButton);
    });

    expect(localStorageMock.removeItem).toHaveBeenCalledWith('searchHistory');
  });

  it('shows clear input button when there is text', () => {
    render(
      <SearchBarWrapper>
        <SearchBar onSearch={mockOnSearch} />
      </SearchBarWrapper>
    );
    
    const input = screen.getByLabelText('Search');
    fireEvent.change(input, { target: { value: 'test' } });

    const clearButton = screen.getByLabelText('Clear search');
    expect(clearButton).toBeInTheDocument();
    
    fireEvent.click(clearButton);
    expect(input).toHaveValue('');
  });
});