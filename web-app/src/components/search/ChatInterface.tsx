import React, { useEffect, useRef } from 'react';
import { ConversationMessage, CatalogItem } from '../../types/shared';
import ChatMessage from './ChatMessage';
import ChatInput from './ChatInput';

interface ChatInterfaceProps {
  messages: ConversationMessage[];
  recommendations: CatalogItem[];
  loading: boolean;
  error: string | null;
  onSendMessage: (message: string) => void;
  onItemClick: (itemId: string) => void;
}

/**
 * Main chat interface component that combines messages and input
 * Styled with Netflix-like design
 */
const ChatInterface: React.FC<ChatInterfaceProps> = ({
  messages,
  recommendations,
  loading,
  error,
  onSendMessage,
  onItemClick,
}) => {
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Scroll to bottom when messages change
  useEffect(() => {
    if (messagesEndRef.current && typeof messagesEndRef.current.scrollIntoView === 'function') {
      messagesEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages]);

  // Get recommendations for a specific message
  const getRecommendationsForMessage = (message: ConversationMessage | null): CatalogItem[] => {
    if (!message || message.role !== 'ASSISTANT' || !message.recommendations) {
      return [];
    }
    
    return message.recommendations
      .map(id => recommendations?.find(rec => rec?.id === id))
      .filter(Boolean) as CatalogItem[];
  };

  // Debug logging
  console.log('ChatInterface render - messages:', messages);
  console.log('ChatInterface render - recommendations:', recommendations);

  return (
    <div className="flex flex-col h-full bg-gray-800 text-white">
      {/* Messages container */}
      <div className="flex-grow overflow-y-auto p-4">
        {!messages || messages.length === 0 ? (
          <div className="flex items-center justify-center h-full text-gray-300">
            <div className="text-center">
              <p className="mb-2 font-medium text-xl">Welcome to DeweyDex Bot!</p>
              <p className="text-gray-400">Ask me about books, authors, or genres you enjoy.</p>
              <div className="mt-6 bg-red-600 bg-opacity-20 p-4 rounded-lg border border-red-500">
                <p className="font-medium">Try asking:</p>
                <ul className="mt-2 space-y-2 text-left">
                  <li className="flex items-center">
                    <span className="mr-2 text-red-500">•</span>
                    "What are the top sci-fi books this month?"
                  </li>
                  <li className="flex items-center">
                    <span className="mr-2 text-red-500">•</span>
                    "Recommend books similar to Harry Potter"
                  </li>
                  <li className="flex items-center">
                    <span className="mr-2 text-red-500">•</span>
                    "Find books by Stephen King"
                  </li>
                </ul>
              </div>
            </div>
          </div>
        ) : (
          messages.map((message) => (
            message ? (
              <ChatMessage
                key={message.id || `msg-${Math.random()}`}
                message={message}
                recommendations={getRecommendationsForMessage(message)}
                onItemClick={onItemClick}
              />
            ) : null
          ))
        )}
        
        {/* Loading indicator */}
        {loading && (
          <div data-testid="loading-indicator" className="flex items-center space-x-2 text-gray-400 mb-4">
            <div className="w-2 h-2 bg-red-600 rounded-full animate-bounce" style={{ animationDelay: '0ms' }}></div>
            <div className="w-2 h-2 bg-red-600 rounded-full animate-bounce" style={{ animationDelay: '150ms' }}></div>
            <div className="w-2 h-2 bg-red-600 rounded-full animate-bounce" style={{ animationDelay: '300ms' }}></div>
          </div>
        )}
        
        {/* Error message */}
        {error && (
          <div className="bg-red-900 border border-red-700 text-white px-4 py-3 rounded mb-4">
            <p>{error}</p>
          </div>
        )}
        
        {/* Invisible element to scroll to */}
        <div ref={messagesEndRef} />
      </div>
      
      {/* Chat input */}
      <ChatInput 
        onSendMessage={onSendMessage} 
        disabled={loading} 
        placeholder="Ask DeweyDex Bot about books..."
      />
    </div>
  );
};

export default ChatInterface;