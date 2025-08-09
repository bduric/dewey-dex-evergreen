import { useCallback, useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { RootState } from '../store/types';
import { sendMessage, addUserMessage, updateSessionUIState, restoreSessionThunk } from '../store/slices/searchSlice';
import { setSessionId } from '../store/slices/chatPopupSlice';
import { AppDispatch } from '../store';
import { ChatUIState } from '../types/shared';

/**
 * Custom hook for search functionality
 * Provides access to search state and functions
 */
export const useSearch = () => {
  const dispatch = useDispatch<AppDispatch>();
  const navigate = useNavigate();
  const { 
    currentSession, 
    messages, 
    results: recommendations, 
    loading, 
    error 
  } = useSelector((state: RootState) => state.search);
  
  const chatPopup = useSelector((state: RootState) => state.chatPopup);
  const { isAuthenticated } = useSelector((state: RootState) => state.auth);

  // Sync session ID with chat popup state (only when authenticated)
  useEffect(() => {
    if (isAuthenticated && currentSession?.id && chatPopup.sessionId !== currentSession.id) {
      dispatch(setSessionId(currentSession.id));
    }
  }, [currentSession, chatPopup.sessionId, dispatch, isAuthenticated]);

  // Restore session if we have a session ID but no current session (only when authenticated)
  useEffect(() => {
    if (isAuthenticated && chatPopup.sessionId && !currentSession) {
      dispatch(restoreSessionThunk(chatPopup.sessionId));
    }
  }, [chatPopup.sessionId, currentSession, dispatch, isAuthenticated]);

  /**
   * Send a message to the search service
   */
  const sendMessageHandler = useCallback((message: string) => {
    // Add user message to state immediately for UI feedback
    dispatch(addUserMessage(message));
    
    // Send message to API
    dispatch(sendMessage({
      message,
      sessionId: currentSession?.id
    }));
  }, [dispatch, currentSession]);

  /**
   * Handle clicking on an item in the search results
   */
  const handleItemClick = useCallback((itemId: string) => {
    navigate(`/catalog/${itemId}`);
  }, [navigate]);

  /**
   * Update the UI state of the current session
   */
  const updateUIState = useCallback((uiState: ChatUIState) => {
    if (!currentSession || !currentSession.uiState) return;
    
    // Check if the UI state has actually changed before dispatching
    const currentUIState = currentSession.uiState;
    const hasChanged = 
      currentUIState.isOpen !== uiState.isOpen ||
      currentUIState.isMinimized !== uiState.isMinimized ||
      currentUIState.lastPage !== uiState.lastPage ||
      (currentUIState.position && uiState.position && (
        currentUIState.position.x !== uiState.position.x ||
        currentUIState.position.y !== uiState.position.y
      )) ||
      (currentUIState.size && uiState.size && (
        currentUIState.size.width !== uiState.size.width ||
        currentUIState.size.height !== uiState.size.height
      ));
    
    if (hasChanged) {
      dispatch(updateSessionUIState(uiState));
    }
  }, [dispatch, currentSession]);

  return {
    messages,
    recommendations,
    loading,
    error,
    sendMessage: sendMessageHandler,
    handleItemClick,
    currentSession,
    updateUIState
  };
};

export default useSearch;