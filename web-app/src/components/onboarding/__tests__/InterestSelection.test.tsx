import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import InterestSelection from '../InterestSelection';
import { api } from '../../../services/api';

// Mock the API
jest.mock('../../../services/api', () => ({
  api: {
    catalog: {
      getCategories: jest.fn(),
    },
  },
}));

describe('InterestSelection Component', () => {
  const mockOnSubmit = jest.fn();
  const mockOnBack = jest.fn();
  
  beforeEach(() => {
    jest.clearAllMocks();
    
    // Mock successful API response
    (api.catalog.getCategories as jest.Mock).mockResolvedValue({
      data: {
        categories: ['Fiction', 'Non-Fiction', 'Mystery', 'Science Fiction', 'Fantasy'],
      },
    });
  });
  
  it('renders loading state initially', () => {
    render(
      <InterestSelection
        onSubmit={mockOnSubmit}
        onBack={mockOnBack}
        isLoading={false}
        error={null}
      />
    );
    
    expect(screen.getByText('Select Your Interests')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /back/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /continue/i })).toBeDisabled();
  });
  
  it('displays categories after loading', async () => {
    render(
      <InterestSelection
        onSubmit={mockOnSubmit}
        onBack={mockOnBack}
        isLoading={false}
        error={null}
      />
    );
    
    await waitFor(() => {
      expect(screen.getByText('Fiction')).toBeInTheDocument();
      expect(screen.getByText('Mystery')).toBeInTheDocument();
      expect(screen.getByText('Fantasy')).toBeInTheDocument();
    });
  });
  
  it('allows selecting and deselecting categories', async () => {
    render(
      <InterestSelection
        onSubmit={mockOnSubmit}
        onBack={mockOnBack}
        isLoading={false}
        error={null}
      />
    );
    
    await waitFor(() => {
      expect(screen.getByText('Fiction')).toBeInTheDocument();
    });
    
    // Select a category
    fireEvent.click(screen.getByText('Fiction'));
    expect(screen.getByRole('button', { name: /continue/i })).not.toBeDisabled();
    
    // Deselect the category
    fireEvent.click(screen.getByText('Fiction'));
    expect(screen.getByRole('button', { name: /continue/i })).toBeDisabled();
  });
  
  it('submits selected interests', async () => {
    render(
      <InterestSelection
        onSubmit={mockOnSubmit}
        onBack={mockOnBack}
        isLoading={false}
        error={null}
      />
    );
    
    await waitFor(() => {
      expect(screen.getByText('Fiction')).toBeInTheDocument();
    });
    
    // Select multiple categories
    fireEvent.click(screen.getByText('Fiction'));
    fireEvent.click(screen.getByText('Mystery'));
    
    // Submit the form
    fireEvent.click(screen.getByRole('button', { name: /continue/i }));
    
    expect(mockOnSubmit).toHaveBeenCalledWith(['Fiction', 'Mystery']);
  });
  
  it('displays error message when API fails', async () => {
    // Mock API failure
    (api.catalog.getCategories as jest.Mock).mockRejectedValue(new Error('API Error'));
    
    render(
      <InterestSelection
        onSubmit={mockOnSubmit}
        onBack={mockOnBack}
        isLoading={false}
        error={null}
      />
    );
    
    await waitFor(() => {
      expect(screen.getByText(/failed to load categories/i)).toBeInTheDocument();
    });
  });
  
  it('displays loading state when isLoading is true', () => {
    render(
      <InterestSelection
        onSubmit={mockOnSubmit}
        onBack={mockOnBack}
        isLoading={true}
        error={null}
        initialInterests={['Fiction']}
      />
    );
    
    expect(screen.getByText(/saving/i)).toBeInTheDocument();
  });
  
  it('displays error message when error prop is provided', () => {
    render(
      <InterestSelection
        onSubmit={mockOnSubmit}
        onBack={mockOnBack}
        isLoading={false}
        error="Test error message"
      />
    );
    
    expect(screen.getByText('Test error message')).toBeInTheDocument();
  });
});