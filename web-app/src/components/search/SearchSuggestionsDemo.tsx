import React, { useState } from 'react';
import ChatInput from './ChatInput';

/**
 * Demo component to showcase the search suggestions feature
 */
const SearchSuggestionsDemo: React.FC = () => {
  const [messages, setMessages] = useState<string[]>([]);

  const handleSendMessage = (message: string) => {
    setMessages(prev => [...prev, message]);
  };

  return (
    <div className="max-w-2xl mx-auto p-6 bg-gray-900 min-h-screen">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-white mb-4">Search Suggestions Demo</h1>
        <p className="text-gray-300 mb-6">
          Try typing in the search box below to see the new search suggestions feature in action!
        </p>
        
        <div className="bg-gray-800 p-4 rounded-lg mb-6">
          <h2 className="text-lg font-semibold text-white mb-2">Features:</h2>
          <ul className="text-gray-300 space-y-1">
            <li>• <strong>Recent Searches:</strong> Shows your previous searches</li>
            <li>• <strong>Popular Suggestions:</strong> Common book-related searches</li>
            <li>• <strong>Real-time Filtering:</strong> Suggestions update as you type</li>
            <li>• <strong>Keyboard Navigation:</strong> Use arrow keys to navigate, Enter to select</li>
            <li>• <strong>Debounced Input:</strong> Smooth performance with 300ms delay</li>
          </ul>
        </div>
      </div>

      {/* Search Messages History */}
      {messages.length > 0 && (
        <div className="mb-6">
          <h3 className="text-lg font-semibold text-white mb-3">Search History:</h3>
          <div className="space-y-2">
            {messages.map((message, index) => (
              <div key={index} className="bg-gray-700 p-3 rounded-lg text-gray-200">
                {message}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Chat Input with Search Suggestions */}
      <div className="bg-white rounded-lg overflow-hidden">
        <ChatInput 
          onSendMessage={handleSendMessage}
          placeholder="Try typing 'science', 'mystery', or any book genre..."
        />
      </div>

      {/* Instructions */}
      <div className="mt-6 text-gray-400 text-sm">
        <p><strong>Try these actions:</strong></p>
        <ul className="mt-2 space-y-1">
          <li>1. Click in the search box to see all suggestions</li>
          <li>2. Type "science" to see filtered suggestions</li>
          <li>3. Use arrow keys ↑↓ to navigate suggestions</li>
          <li>4. Press Enter to select a highlighted suggestion</li>
          <li>5. Submit a search to add it to your history</li>
          <li>6. Click the X button to clear your search history</li>
        </ul>
      </div>
    </div>
  );
};

export default SearchSuggestionsDemo;