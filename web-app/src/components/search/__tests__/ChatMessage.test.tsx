import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import ChatMessage from '../ChatMessage';
import { ConversationMessage, CatalogItemSummary } from 'deweydex-shared';

describe('ChatMessage Component', () => {
  const mockOnItemClick = jest.fn();
  
  beforeEach(() => {
    mockOnItemClick.mockClear();
  });

  const userMessage: ConversationMessage = {
    id: 'user-1',
    role: 'USER',
    content: 'Can you recommend some science fiction books?',
    timestamp: new Date('2023-01-01T12:00:00Z'),
  };

  const assistantMessage: ConversationMessage = {
    id: 'assistant-1',
    role: 'ASSISTANT',
    content: 'Here are some science fiction recommendations:',
    recommendations: ['book1', 'book2', 'book3'],
    timestamp: new Date('2023-01-01T12:01:00Z'),
  };

  const recommendations: CatalogItemSummary[] = [
    {
      id: 'book1',
      title: 'Dune',
      author: 'Frank Herbert',
      coverImageUrl: 'https://example.com/dune.jpg',
      availability: 'AVAILABLE',
    },
    {
      id: 'book2',
      title: 'Neuromancer',
      author: 'William Gibson',
      coverImageUrl: 'https://example.com/neuromancer.jpg',
      availability: 'CHECKED_OUT',
    },
    {
      id: 'book3',
      title: 'Foundation',
      author: 'Isaac Asimov',
      availability: 'ON_HOLD',
    },
  ];

  test('renders user message correctly', () => {
    render(<ChatMessage message={userMessage} />);
    
    expect(screen.getByText(userMessage.content)).toBeInTheDocument();
    expect(screen.getByText('12:00')).toBeInTheDocument();
  });

  test('renders assistant message correctly', () => {
    render(<ChatMessage message={assistantMessage} />);
    
    expect(screen.getByText(assistantMessage.content)).toBeInTheDocument();
    expect(screen.getByText('12:01')).toBeInTheDocument();
  });

  test('renders recommendations when provided for assistant message', () => {
    render(
      <ChatMessage 
        message={assistantMessage} 
        recommendations={recommendations} 
        onItemClick={mockOnItemClick} 
      />
    );
    
    expect(screen.getByText('Recommendations:')).toBeInTheDocument();
    expect(screen.getByText('Dune')).toBeInTheDocument();
    expect(screen.getByText('Neuromancer')).toBeInTheDocument();
    expect(screen.getByText('Foundation')).toBeInTheDocument();
  });

  test('does not render recommendations for user messages', () => {
    render(
      <ChatMessage 
        message={userMessage} 
        recommendations={recommendations} 
        onItemClick={mockOnItemClick} 
      />
    );
    
    expect(screen.queryByText('Recommendations:')).not.toBeInTheDocument();
  });

  test('calls onItemClick when recommendation is clicked', () => {
    render(
      <ChatMessage 
        message={assistantMessage} 
        recommendations={recommendations} 
        onItemClick={mockOnItemClick} 
      />
    );
    
    fireEvent.click(screen.getByText('Dune'));
    expect(mockOnItemClick).toHaveBeenCalledWith('book1');
  });

  test('renders fallback for missing cover image', () => {
    render(
      <ChatMessage 
        message={assistantMessage} 
        recommendations={recommendations} 
        onItemClick={mockOnItemClick} 
      />
    );
    
    // Foundation doesn't have a coverImageUrl
    expect(screen.getByText('No Cover')).toBeInTheDocument();
  });

  test('renders recommendation items with correct data-testid attributes', () => {
    render(
      <ChatMessage 
        message={assistantMessage} 
        recommendations={recommendations} 
        onItemClick={mockOnItemClick} 
      />
    );
    
    expect(screen.getByTestId('recommendation-item-book1')).toBeInTheDocument();
    expect(screen.getByTestId('recommendation-item-book2')).toBeInTheDocument();
    expect(screen.getByTestId('recommendation-item-book3')).toBeInTheDocument();
  });

  test('renders recommendation items with title attributes for accessibility', () => {
    render(
      <ChatMessage 
        message={assistantMessage} 
        recommendations={recommendations} 
        onItemClick={mockOnItemClick} 
      />
    );
    
    const duneItem = screen.getByTestId('recommendation-item-book1');
    expect(duneItem).toHaveAttribute('title', 'View details for Dune');
  });

  test('renders availability indicators with title attributes', () => {
    const { container } = render(
      <ChatMessage 
        message={assistantMessage} 
        recommendations={recommendations} 
        onItemClick={mockOnItemClick} 
      />
    );
    
    // Find the availability indicators (colored dots)
    const availabilityIndicators = container.querySelectorAll('[title="Available"], [title="On Hold"], [title="Checked Out"]');
    expect(availabilityIndicators.length).toBe(3);
    
    // Check that each has the correct title
    expect(availabilityIndicators[0]).toHaveAttribute('title', 'Available');
    expect(availabilityIndicators[1]).toHaveAttribute('title', 'Checked Out');
    expect(availabilityIndicators[2]).toHaveAttribute('title', 'On Hold');
  });
});