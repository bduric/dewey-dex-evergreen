import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import ChatInterface from '../ChatInterface';
import { ConversationMessage, CatalogItemSummary } from 'deweydex-shared';

// Mock the child components
jest.mock('../ChatMessage', () => {
  return function MockChatMessage({ message, recommendations, onItemClick }: any) {
    return (
      <div data-testid="chat-message">
        <div>{message.content}</div>
        {message.role === 'ASSISTANT' && recommendations && recommendations.length > 0 && (
          <div data-testid="recommendations">
            {recommendations.map((rec: any) => (
              <div 
                key={rec.id} 
                data-testid={`recommendation-${rec.id}`}
                onClick={() => onItemClick(rec.id)}
              >
                {rec.title}
              </div>
            ))}
          </div>
        )}
      </div>
    );
  };
});

jest.mock('../ChatInput', () => {
  return function MockChatInput({ onSendMessage, disabled }: any) {
    return (
      <div data-testid="chat-input">
        <input 
          data-testid="input-field" 
          disabled={disabled} 
          onChange={(e) => {}}
        />
        <button 
          data-testid="send-button" 
          disabled={disabled}
          onClick={() => onSendMessage('Test message')}
        >
          Send
        </button>
      </div>
    );
  };
});

describe('ChatInterface Component', () => {
  const mockSendMessage = jest.fn();
  const mockItemClick = jest.fn();
  
  beforeEach(() => {
    mockSendMessage.mockClear();
    mockItemClick.mockClear();
  });

  const messages: ConversationMessage[] = [
    {
      id: 'user-1',
      role: 'USER',
      content: 'Can you recommend some science fiction books?',
      timestamp: new Date('2023-01-01T12:00:00Z'),
    },
    {
      id: 'assistant-1',
      role: 'ASSISTANT',
      content: 'Here are some science fiction recommendations:',
      recommendations: ['book1', 'book2'],
      timestamp: new Date('2023-01-01T12:01:00Z'),
    },
  ];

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
  ];

  test('renders welcome message when no messages', () => {
    render(
      <ChatInterface
        messages={[]}
        recommendations={[]}
        loading={false}
        error={null}
        onSendMessage={mockSendMessage}
        onItemClick={mockItemClick}
      />
    );
    
    expect(screen.getByText('Welcome to the Library Assistant!')).toBeInTheDocument();
  });

  test('renders messages when provided', () => {
    render(
      <ChatInterface
        messages={messages}
        recommendations={recommendations}
        loading={false}
        error={null}
        onSendMessage={mockSendMessage}
        onItemClick={mockItemClick}
      />
    );
    
    expect(screen.getAllByTestId('chat-message').length).toBe(2);
  });

  test('renders loading indicator when loading', () => {
    render(
      <ChatInterface
        messages={messages}
        recommendations={recommendations}
        loading={true}
        error={null}
        onSendMessage={mockSendMessage}
        onItemClick={mockItemClick}
      />
    );
    
    // Check for loading indicator elements
    const loadingIndicator = screen.getByTestId('loading-indicator');
    expect(loadingIndicator).toBeInTheDocument();
  });

  test('renders error message when error exists', () => {
    const errorMessage = 'Failed to connect to server';
    render(
      <ChatInterface
        messages={messages}
        recommendations={recommendations}
        loading={false}
        error={errorMessage}
        onSendMessage={mockSendMessage}
        onItemClick={mockItemClick}
      />
    );
    
    expect(screen.getByText(errorMessage)).toBeInTheDocument();
  });

  test('calls onSendMessage when message is sent', () => {
    render(
      <ChatInterface
        messages={messages}
        recommendations={recommendations}
        loading={false}
        error={null}
        onSendMessage={mockSendMessage}
        onItemClick={mockItemClick}
      />
    );
    
    fireEvent.click(screen.getByTestId('send-button'));
    expect(mockSendMessage).toHaveBeenCalledWith('Test message');
  });

  test('calls onItemClick when recommendation is clicked', () => {
    render(
      <ChatInterface
        messages={messages}
        recommendations={recommendations}
        loading={false}
        error={null}
        onSendMessage={mockSendMessage}
        onItemClick={mockItemClick}
      />
    );
    
    // Find and click a recommendation
    fireEvent.click(screen.getByTestId('recommendation-book1'));
    expect(mockItemClick).toHaveBeenCalledWith('book1');
  });

  test('disables input when loading', () => {
    render(
      <ChatInterface
        messages={messages}
        recommendations={recommendations}
        loading={true}
        error={null}
        onSendMessage={mockSendMessage}
        onItemClick={mockItemClick}
      />
    );
    
    expect(screen.getByTestId('input-field')).toBeDisabled();
    expect(screen.getByTestId('send-button')).toBeDisabled();
  });
});