import React, { useRef, useState, useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { RootState } from '../../store/types';
import { 
  closeChatPopup, 
  minimizeChatPopup, 
  expandChatPopup,
  updateChatPopupPosition,
  updateChatPopupSize
} from '../../store/slices/chatPopupSlice';
import { clearSearch } from '../../store/slices/searchSlice';
import ChatInterface from '../search/ChatInterface';
import { LLMConfigModal } from './LLMConfigModal';
import { chatProviderService } from '../../services/ChatProviderService';
import useSearch from '../../hooks/useSearch';
import { CSSTransition } from 'react-transition-group';
import { FiX, FiMinus, FiMaximize2, FiMessageCircle, FiMenu } from 'react-icons/fi';

/**
 * ChatPopup component
 * A floating, draggable chat popup that can be minimized, expanded, and closed
 * Styled with Netflix-like design
 */
const ChatPopup: React.FC = () => {
  const dispatch = useDispatch();
  
  // Get chat popup state with default values to prevent undefined errors
  const { 
    isOpen = false, 
    isMinimized = false, 
    position = { x: 20, y: 100 }, // Default to left side of screen
    size = { width: 380, height: 550 },
    lastPage = '/'
  } = useSelector((state: RootState) => state.chatPopup);
  
  // Refs for DOM elements
  const popupRef = useRef<HTMLDivElement>(null);
  const headerRef = useRef<HTMLDivElement>(null);
  const resizeHandleRef = useRef<HTMLDivElement>(null);
  const nodeRef = useRef<HTMLDivElement>(null); // Ref for CSSTransition
  const contentNodeRef = useRef<HTMLDivElement>(null); // Ref for content CSSTransition
  
  // State for dragging and resizing
  const [isDragging, setIsDragging] = useState(false);
  const [isResizing, setIsResizing] = useState(false);
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });
  const [initialSize, setInitialSize] = useState({ width: 0, height: 0 });
  const [initialPosition, setInitialPosition] = useState({ x: 0, y: 0 });
  const [initialPointer, setInitialPointer] = useState({ x: 0, y: 0 });
  const [showOptions, setShowOptions] = useState(false);
  const [showLLMConfig, setShowLLMConfig] = useState(false);

  // Get search state and functions from custom hook
  const { 
    messages = [], 
    recommendations = [], 
    loading = false, 
    error = null, 
    sendMessage = () => {}, 
    handleItemClick = () => {},
    updateUIState = () => {}
  } = useSearch() || {};

  // Add CSS for animations
  useEffect(() => {
    if (typeof document === 'undefined') return;
    
    const style = document.createElement('style');
    style.innerHTML = `
      .chat-popup-enter {
        opacity: 0;
        transform: scale(0.9);
      }
      .chat-popup-enter-active {
        opacity: 1;
        transform: scale(1);
        transition: opacity 300ms, transform 300ms;
      }
      .chat-popup-exit {
        opacity: 1;
      }
      .chat-popup-exit-active {
        opacity: 0;
        transform: scale(0.9);
        transition: opacity 300ms, transform 300ms;
      }
      .chat-content-enter {
        opacity: 0;
        max-height: 0;
      }
      .chat-content-enter-active {
        opacity: 1;
        max-height: 100%;
        transition: opacity 300ms, max-height 300ms;
      }
      .chat-content-exit {
        opacity: 1;
        max-height: 100%;
      }
      .chat-content-exit-active {
        opacity: 0;
        max-height: 0;
        transition: opacity 300ms, max-height 300ms;
      }
    `;
    document.head.appendChild(style);
    
    return () => {
      document.head.removeChild(style);
    };
  }, []);

  // Sync chat popup state with conversation session UI state
  useEffect(() => {
    if (messages && messages.length > 0 && position && size) {
      updateUIState({
        isOpen,
        isMinimized,
        position,
        size,
        lastPage
      });
    }
  }, [isOpen, isMinimized, position, size, lastPage, messages, updateUIState]);

  // Handle mouse move for dragging and resizing
  useEffect(() => {
    if (typeof document === 'undefined') return;
    if (!position || !size) return;
    if (!isDragging && !isResizing) return;
    
    const handleMouseMove = (e: MouseEvent) => {
      if (isDragging) {
        const windowWidth = typeof window !== 'undefined' ? window.innerWidth : 1024;
        const windowHeight = typeof window !== 'undefined' ? window.innerHeight : 768;
        const sizeWidth = size.width || 380;
        const sizeHeight = size.height || 550;
        
        const newX = Math.max(0, Math.min(e.clientX - dragOffset.x, windowWidth - sizeWidth));
        const newY = Math.max(0, Math.min(e.clientY - dragOffset.y, windowHeight - sizeHeight));
        
        dispatch(updateChatPopupPosition({ x: newX, y: newY }));
      } else if (isResizing) {
        const windowWidth = typeof window !== 'undefined' ? window.innerWidth : 1024;
        const windowHeight = typeof window !== 'undefined' ? window.innerHeight : 768;
        const positionX = position.x || 0;
        
        const deltaX = e.clientX - initialPointer.x;
        const deltaY = e.clientY - initialPointer.y;
        
        const newWidth = Math.max(300, Math.min(initialSize.width + deltaX, windowWidth - positionX));
        const newHeight = Math.max(400, Math.min(initialSize.height + deltaY, windowHeight - positionX));
        
        dispatch(updateChatPopupSize({ width: newWidth, height: newHeight }));
      }
    };

    const handleMouseUp = () => {
      setIsDragging(false);
      setIsResizing(false);
    };

    document.addEventListener('mousemove', handleMouseMove);
    document.addEventListener('mouseup', handleMouseUp);
    
    return () => {
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
    };
  }, [
    isDragging, 
    isResizing, 
    dragOffset, 
    dispatch, 
    initialSize, 
    initialPosition, 
    initialPointer, 
    position, 
    size
  ]);

  // Handle close button click
  const handleClose = () => {
    dispatch(closeChatPopup());
    setShowOptions(false);
  };

  // Handle minimize button click
  const handleMinimize = () => {
    dispatch(minimizeChatPopup());
    setShowOptions(false);
  };

  // Handle expand button click
  const handleExpand = () => {
    dispatch(expandChatPopup());
  };

  // Toggle options menu
  const toggleOptions = () => {
    setShowOptions(!showOptions);
  };

  // Handle option selection
  const handleOptionSelect = (option: string) => {
    switch (option) {
      case 'clear':
        // Clear conversation using Redux action
        dispatch(clearSearch());
        console.log('🗑️ Chat conversation cleared');
        break;
      case 'save':
        // Save conversation logic would go here
        alert('Conversation saved!');
        break;
      case 'help':
        // Help logic would go here
        if (sendMessage) {
          sendMessage('I need help using DeweyDex Bot');
        }
        break;
      case 'llm-config':
        setShowLLMConfig(true);
        break;
    }
    setShowOptions(false);
  };

  // Handle LLM configuration updates
  const handleLLMConfigUpdate = (provider: any) => {
    // Update the chat provider service configuration
    chatProviderService.updateConfig({ provider });
    console.log('LLM provider updated to:', provider);
  };

  // Start dragging
  const handleMouseDown = (e: React.MouseEvent) => {
    if (!headerRef.current || !headerRef.current.contains(e.target as Node)) return;
    
    setIsDragging(true);
    const rect = popupRef.current?.getBoundingClientRect();
    if (rect) {
      setDragOffset({
        x: e.clientX - rect.left,
        y: e.clientY - rect.top
      });
    }
    e.preventDefault();
  };

  // Start resizing
  const handleResizeMouseDown = (e: React.MouseEvent) => {
    if (!position || !size) return;
    
    setIsResizing(true);
    setInitialSize({
      width: size.width,
      height: size.height
    });
    setInitialPosition({
      x: position.x,
      y: position.y
    });
    setInitialPointer({
      x: e.clientX,
      y: e.clientY
    });
    e.preventDefault();
  };

  // Don't render anything if the popup is not open
  if (!isOpen) {
    return null;
  }

  return (
    <>
      <CSSTransition
        in={isOpen}
        timeout={300}
        classNames="chat-popup"
        unmountOnExit
        nodeRef={nodeRef}
      >
        <div
        ref={nodeRef}
        className="fixed bg-gray-900 rounded-lg shadow-2xl overflow-hidden z-50 flex flex-col"
        style={{
          left: `${position?.x || 20}px`,
          top: `${position?.y || 100}px`,
          width: `${size?.width || 380}px`,
          height: isMinimized ? '48px' : `${size?.height || 550}px`,
          resize: 'both',
        }}
        onMouseDown={handleMouseDown}
        data-testid="chat-popup"
      >
        {/* Header */}
        <div 
          ref={headerRef}
          className="bg-red-600 text-white px-4 py-3 flex justify-between items-center cursor-move"
          data-testid="chat-popup-header"
        >
          <div className="flex items-center">
            <FiMessageCircle className="w-5 h-5 mr-2" />
            <h2 className="text-lg font-semibold">DeweyDex Bot</h2>
          </div>
          <div className="flex space-x-2">
            <button 
              onClick={toggleOptions}
              className="text-white hover:text-gray-200 focus:outline-none focus:ring-2 focus:ring-white"
              aria-label="Menu options"
            >
              <FiMenu className="w-5 h-5" />
            </button>
            {isMinimized ? (
              <button 
                onClick={handleExpand}
                className="text-white hover:text-gray-200 focus:outline-none focus:ring-2 focus:ring-white"
                aria-label="Expand chat"
                data-testid="expand-button"
              >
                <FiMaximize2 className="w-5 h-5" />
              </button>
            ) : (
              <button 
                onClick={handleMinimize}
                className="text-white hover:text-gray-200 focus:outline-none focus:ring-2 focus:ring-white"
                aria-label="Minimize chat"
                data-testid="minimize-button"
              >
                <FiMinus className="w-5 h-5" />
              </button>
            )}
            <button 
              onClick={handleClose}
              className="text-white hover:text-gray-200 focus:outline-none focus:ring-2 focus:ring-white"
              aria-label="Close chat"
              data-testid="close-button"
            >
              <FiX className="w-5 h-5" />
            </button>
          </div>
        </div>
        
        {/* Options menu - conditionally rendered */}
        {showOptions && !isMinimized && (
          <div className="absolute right-0 mt-12 w-48 bg-white rounded-md shadow-lg z-50">
            <div className="py-1">
              <button 
                className="block w-full text-left px-4 py-2 text-sm text-gray-700 hover:bg-gray-100"
                onClick={() => handleOptionSelect('clear')}
              >
                Clear conversation
              </button>
              <button 
                className="block w-full text-left px-4 py-2 text-sm text-gray-700 hover:bg-gray-100"
                onClick={() => handleOptionSelect('llm-config')}
              >
                Configure LLM
              </button>
              <button 
                className="block w-full text-left px-4 py-2 text-sm text-gray-700 hover:bg-gray-100"
                onClick={() => handleOptionSelect('save')}
              >
                Save conversation
              </button>
              <button 
                className="block w-full text-left px-4 py-2 text-sm text-gray-700 hover:bg-gray-100"
                onClick={() => handleOptionSelect('help')}
              >
                Help
              </button>
            </div>
          </div>
        )}
        
        {/* Chat Interface Container - Only shown when not minimized */}
        <CSSTransition
          in={!isMinimized}
          timeout={300}
          classNames="chat-content"
          unmountOnExit
          nodeRef={contentNodeRef}
        >
          <div 
            ref={contentNodeRef}
            className="flex-grow overflow-hidden bg-gray-800"
          >
            {/* Pass the ChatInterface component with proper styling */}
            <div className="h-full">
              <ChatInterface
                messages={messages || []}
                recommendations={recommendations || []}
                loading={loading || false}
                error={error || null}
                onSendMessage={sendMessage || (() => {})}
                onItemClick={handleItemClick || (() => {})}
              />
            </div>
          </div>
        </CSSTransition>
        
        {/* Resize handle */}
        {!isMinimized && (
          <div
            ref={resizeHandleRef}
            className="absolute bottom-0 right-0 w-6 h-6 cursor-nwse-resize"
            onMouseDown={handleResizeMouseDown}
            data-testid="resize-handle"
          >
            <svg
              width="10"
              height="10"
              viewBox="0 0 10 10"
              className="absolute bottom-1 right-1"
            >
              <path
                d="M0 10L10 0M0 5L5 0M5 10L10 5"
                stroke="rgba(255,255,255,0.3)"
                strokeWidth="1"
              />
            </svg>
          </div>
        )}
        </div>
      </CSSTransition>

      {/* LLM Configuration Modal */}
      <LLMConfigModal
        isOpen={showLLMConfig}
        onClose={() => setShowLLMConfig(false)}
        onConfigUpdate={handleLLMConfigUpdate}
      />
    </>
  );
};

export default ChatPopup;