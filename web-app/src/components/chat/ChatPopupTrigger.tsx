import React from "react";
import { useDispatch, useSelector } from "react-redux";
import { RootState } from "../../store/types";
import { openChatPopup } from "../../store/slices/chatPopupSlice";

interface ChatPopupTriggerProps {
  position?: "bottom-right" | "bottom-left" | "top-right" | "top-left";
  className?: string;
}

/**
 * ChatPopupTrigger component
 * A button that opens the chat popup when clicked
 */
const ChatPopupTrigger: React.FC<ChatPopupTriggerProps> = ({
  position = "bottom-right",
  className = "",
}) => {
  const dispatch = useDispatch();
  const { isOpen } = useSelector((state: RootState) => state.chatPopup);

  const handleClick = () => {
    dispatch(openChatPopup());
  };

  // Define position classes
  const positionClasses = {
    "bottom-right": "bottom-6 right-6",
    "bottom-left": "bottom-6 left-6",
    "top-right": "top-6 right-6",
    "top-left": "top-6 left-6",
  };

  // Don't render if the popup is already open
  if (isOpen) {
    return null;
  }

  return (
    <button
      onClick={handleClick}
      className={`fixed ${positionClasses[position]} z-40 bg-blue-700 text-white rounded-full p-3 shadow-lg hover:bg-blue-800 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 transition-transform transform hover:scale-105 ${className}`}
      aria-label="Open chat assistant"
      data-testid="chat-popup-trigger"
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

export default ChatPopupTrigger;
