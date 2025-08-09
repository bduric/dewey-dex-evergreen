import React from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { RootState } from '../../store/types';
import { toggleChatPopup } from '../../store/slices/chatPopupSlice';

/**
 * Props for the ChatIcon component
 */
interface ChatIconProps {
  className?: string;
}

/**
 * ChatIcon component
 * A floating chat icon that opens the chat popup when clicked
 */
const ChatIcon: React.FC<ChatIconProps> = ({ className = '' }) => {
  const dispatch = useDispatch();
  const { isOpen } = useSelector((state: RootState) => state.chatPopup);
  
  const handleClick = () => {
    dispatch(toggleChatPopup());
  };
  
  return (
    <button
      onClick={handleClick}
      className={`fixed bottom-6 right-6 bg-blue-600 text-white rounded-full p-4 shadow-lg hover:bg-blue-700 transition-all duration-300 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-opacity-50 z-40 ${className}`}
      aria-label={isOpen ? 'Close chat' : 'Open chat'}
      data-testid="chat-icon-button"
    >
      <svg
        xmlns="http://www.w3.org/2000/svg"
        className="h-6 w-6"
        fill="none"
        viewBox="0 0 24 24"
        stroke="currentColor"
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={2}
          d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z"
        />
      </svg>
    </button>
  );
};

export default ChatIcon;