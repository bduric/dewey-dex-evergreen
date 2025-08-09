import React from 'react';
import { ConversationMessage, CatalogItem } from '../../types/shared';
import { FiUser } from 'react-icons/fi';

interface ChatMessageProps {
  message: ConversationMessage;
  recommendations?: CatalogItem[];
  onItemClick?: (itemId: string) => void;
}

/**
 * Component for displaying a single chat message in the conversation
 * Styled with Netflix-like design
 */
const ChatMessage: React.FC<ChatMessageProps> = ({ message, recommendations, onItemClick }) => {
  // Handle null message
  if (!message) {
    return null;
  }
  
  const isUser = message.role === 'USER';
  
  return (
    <div className={`flex ${isUser ? 'justify-end' : 'justify-start'} mb-4`}>
      {/* Bot avatar for assistant messages */}
      {!isUser && (
        <div className="flex-shrink-0 mr-2">
          <div className="w-8 h-8 rounded-full bg-white flex items-center justify-center text-white p-1">
            <img 
              src="/logo.png" 
              alt="DeweyDex Bot" 
              className="w-full h-full object-contain"
            />
          </div>
        </div>
      )}
      
      <div 
        className={`max-w-3/4 rounded-lg px-4 py-3 shadow-md ${
          isUser 
            ? 'bg-red-600 text-white rounded-br-none' 
            : 'bg-gray-700 text-white rounded-bl-none border border-gray-600'
        }`}
      >
        {/* Message content */}
        <div className="text-sm leading-relaxed">{message.content}</div>
        
        {/* Recommendations section */}
        {!isUser && recommendations && recommendations.length > 0 && (
          <div className="mt-4 pt-3 border-t border-gray-600">
            <h4 className="text-sm font-semibold mb-3 text-red-400">Recommendations:</h4>
            <div className="flex overflow-x-auto space-x-4 pb-2 scrollbar-thin scrollbar-thumb-gray-500">
              {recommendations.filter(item => item).map((item) => (
                <div 
                  key={item.id}
                  className="flex-shrink-0 w-28 cursor-pointer transition-transform transform hover:scale-105 focus:outline-none focus:ring-2 focus:ring-red-500"
                  onClick={() => onItemClick && onItemClick(item.id)}
                  data-testid={`recommendation-item-${item.id}`}
                  title={`View details for ${item.title}`}
                  tabIndex={0}
                  role="button"
                  aria-label={`View details for ${item.title}`}
                >
                  <div className="relative pb-[150%] bg-gray-800 rounded overflow-hidden mb-2 shadow-lg">
                    {item.coverImageUrl ? (
                      <img 
                        src={item.coverImageUrl} 
                        alt={item.title}
                        className="absolute inset-0 w-full h-full object-cover"
                        loading="lazy"
                      />
                    ) : (
                      <div className="absolute inset-0 flex items-center justify-center text-gray-400">
                        No Cover
                      </div>
                    )}
                    <div 
                      className={`absolute bottom-0 right-0 w-3 h-3 rounded-full m-1 ${
                        (typeof item.availability === 'string' 
                          ? item.availability === 'AVAILABLE'
                          : item.availability.isAvailable)
                          ? 'bg-green-500' 
                          : 'bg-red-500'
                      }`}
                      title={
                        (typeof item.availability === 'string' 
                          ? item.availability === 'AVAILABLE'
                          : item.availability.isAvailable) 
                          ? 'Available' : 'Not Available'
                      }
                      aria-label={
                        (typeof item.availability === 'string' 
                          ? item.availability === 'AVAILABLE'
                          : item.availability.isAvailable) 
                          ? 'Available' : 'Not Available'
                      }
                    />
                  </div>
                  <div className="text-xs truncate font-medium text-white">{item.title}</div>
                  <div className="text-xs truncate text-gray-400">
                    {Array.isArray(item.authors) ? item.authors[0] : (item as any).author}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
        
        {/* Message timestamp */}
        <div className={`text-xs mt-1 text-right ${isUser ? 'text-red-200' : 'text-gray-400'}`}>
          {message.timestamp ? new Date(message.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : ''}
        </div>
      </div>
      
      {/* User avatar for user messages */}
      {isUser && (
        <div className="flex-shrink-0 ml-2">
          <div className="w-8 h-8 rounded-full bg-gray-600 flex items-center justify-center text-white">
            <FiUser className="w-4 h-4" />
          </div>
        </div>
      )}
    </div>
  );
};

export default ChatMessage;