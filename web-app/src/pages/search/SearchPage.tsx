import React, { useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate, useParams, useLocation } from 'react-router-dom';
import { RootState } from '../../store/types';
import { sendMessage, getConversation, addUserMessage, refineSearch } from '../../store/slices/searchSlice';
import ChatInterface from '../../components/search/ChatInterface';
import { AppDispatch } from '../../store';

/**
 * Page component for the conversational search interface
 */
const SearchPage: React.FC = () => {
  const dispatch = useDispatch<AppDispatch>();
  const navigate = useNavigate();
  const location = useLocation();
  const { sessionId } = useParams<{ sessionId?: string }>();
  
  const { currentSession, messages, results, loading, error } = useSelector(
    (state: RootState) => state.search
  );

  // Load existing conversation if sessionId is provided
  useEffect(() => {
    if (sessionId) {
      dispatch(getConversation(sessionId));
    }
  }, [sessionId, dispatch]);

  // Update URL with session ID when it changes
  useEffect(() => {
    if (currentSession?.id && (!sessionId || sessionId !== currentSession.id)) {
      // Update URL without reloading the page
      navigate(`/search/${currentSession.id}`, { replace: true });
    }
  }, [currentSession?.id, navigate, sessionId]);

  // Check for referrer query param for search refinement
  useEffect(() => {
    const queryParams = new URLSearchParams(location.search);
    const refineQuery = queryParams.get('refine');
    const refineItemId = queryParams.get('itemId');
    
    if (refineQuery && currentSession?.id) {
      // If we have a refinement query, send it as a follow-up question
      const refinementMessage = refineQuery === 'similar' && refineItemId 
        ? `Show me more books like the one with ID ${refineItemId}` 
        : refineQuery;
      
      dispatch(addUserMessage(refinementMessage));
      dispatch(sendMessage({ 
        message: refinementMessage, 
        sessionId: currentSession.id 
      }));
      
      // Clear the query params after processing
      navigate(`/search/${currentSession.id}`, { replace: true });
    }
  }, [location.search, currentSession?.id, dispatch, navigate]);

  // Handle sending a new message
  const handleSendMessage = (message: string) => {
    dispatch(addUserMessage(message));
    dispatch(sendMessage({ 
      message, 
      sessionId: currentSession?.id 
    }));
  };

  // Handle clicking on a recommended item
  const handleItemClick = (itemId: string) => {
    // Store the current session ID in localStorage before navigating
    if (currentSession?.id) {
      localStorage.setItem('lastSearchSessionId', currentSession.id);
    }
    navigate(`/catalog/items/${itemId}`);
  };

  // Handle search refinement
  const handleRefineSearch = (refinement: string) => {
    if (currentSession?.id) {
      dispatch(addUserMessage(refinement));
      dispatch(refineSearch({ 
        sessionId: currentSession.id, 
        refinement 
      }));
    }
  };

  return (
    <div className="container mx-auto px-4 py-8">
      <div className="max-w-4xl mx-auto">
        <h1 className="text-3xl font-bold mb-6">Library Search Assistant</h1>
        
        <div className="h-[70vh]">
          <ChatInterface
            messages={messages}
            recommendations={results}
            loading={loading}
            error={error}
            onSendMessage={handleSendMessage}
            onItemClick={handleItemClick}
          />
        </div>
      </div>
    </div>
  );
};

export default SearchPage;