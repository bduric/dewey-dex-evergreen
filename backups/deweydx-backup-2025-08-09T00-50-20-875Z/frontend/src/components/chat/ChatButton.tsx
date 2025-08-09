import React, { useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { RootState } from '../../store/types';
import { toggleChatPopup, openChatPopup } from '../../store/slices/chatPopupSlice';
import { FiMessageCircle } from 'react-icons/fi';

/**
 * Floating button to open the chat popup
 */
const ChatButton: React.FC = () => {
  const dispatch = useDispatch();
  const { isOpen } = useSelector((state: RootState) => state.chatPopup);
  
  // Listen for custom event to open chat popup
  useEffect(() => {
    const handleOpenChatPopup = () => {
      dispatch(openChatPopup());
    };
    
    window.addEventListener('open-chat-popup', handleOpenChatPopup);
    
    return () => {
      window.removeEventListener('open-chat-popup', handleOpenChatPopup);
    };
  }, [dispatch]);
  
  const handleClick = () => {
    dispatch(toggleChatPopup());
  };
  
  // Don't show the button if the chat is already open
  if (isOpen) {
    return null;
  }
  
  return (
    <div className="fixed bottom-6 right-6 z-40">
      <div className="relative">
        {/* Notification dot */}
        <div className="absolute -top-1 -right-1 w-3 h-3 bg-red-600 rounded-full"></div>
        
        {/* Main button */}
        <button
          onClick={handleClick}
          className="group flex flex-col items-center"
          aria-label="Chat with DeweyDex Bot"
        >
          {/* Button with icon */}
          <div className="bg-red-600 text-white p-4 rounded-full shadow-lg hover:bg-red-700 transition-colors focus:outline-none focus:ring-2 focus:ring-red-500 focus:ring-offset-2">
            <FiMessageCircle className="w-6 h-6" />
          </div>
          
          {/* Label that appears on hover */}
          <div className="opacity-0 group-hover:opacity-100 absolute bottom-full mb-2 bg-gray-900 text-white text-sm py-1 px-3 rounded-lg transition-opacity whitespace-nowrap">
            Chat with DeweyDex Bot
          </div>
        </button>
      </div>
    </div>
  );
};

export default ChatButton;