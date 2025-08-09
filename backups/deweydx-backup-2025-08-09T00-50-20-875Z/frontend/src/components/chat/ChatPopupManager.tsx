import React, { useEffect } from "react";
import { useDispatch } from "react-redux";
import { openChatPopup } from "../../store/slices/chatPopupSlice";
import ChatPopup from "./ChatPopup";

/**
 * Component that handles the chat popup functionality
 * Listens for the 'open-chat-popup' event and opens the chat popup
 */
const ChatPopupManager: React.FC = () => {
  const dispatch = useDispatch();

  // Listen for the 'open-chat-popup' event
  useEffect(() => {
    const handleOpenChatPopup = () => {
      dispatch(openChatPopup());
    };

    window.addEventListener("open-chat-popup", handleOpenChatPopup);

    return () => {
      window.removeEventListener("open-chat-popup", handleOpenChatPopup);
    };
  }, [dispatch]);

  return <ChatPopup />;
};

export default ChatPopupManager;
