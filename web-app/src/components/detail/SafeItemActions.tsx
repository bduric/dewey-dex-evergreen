import React, { useState, useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { CatalogItem } from '../../types/shared';
import { AppDispatch, RootState } from '../../store';
import { addToMyList, removeFromMyList } from '../../store/slices/myListSlice';
import { api } from '../../services/api';

interface ItemActionsProps {
  item: CatalogItem;
}

const SafeItemActions: React.FC<ItemActionsProps> = ({ item }) => {
  const dispatch = useDispatch<AppDispatch>();
  const navigate = useNavigate();
  const { isAuthenticated } = useSelector((state: RootState) => state.auth);
  const { items } = useSelector((state: RootState) => state.myList);
  const [isAddingToList, setIsAddingToList] = useState(false);
  const [isRemovingFromList, setIsRemovingFromList] = useState(false);
  const [isBorrowing, setIsBorrowing] = useState(false);
  const [isPlacingHold, setIsPlacingHold] = useState(false);
  const [actionMessage, setActionMessage] = useState<{ text: string; type: 'success' | 'error' } | null>(null);
  const [lastSearchSession, setLastSearchSession] = useState<string | null>(null);
  
  // Handle null or undefined item
  if (!item) {
    return (
      <div className="bg-gray-800 rounded-lg p-4">
        <div className="text-gray-400">Loading item actions...</div>
      </div>
    );
  }

  // Default availability if not provided
  const availability = item.availability || { 
    isAvailable: false, 
    totalCopies: 0, 
    availableCopies: 0, 
    holdQueueLength: 0 
  };
  
  // Get the last search session from localStorage
  useEffect(() => {
    const sessionId = localStorage.getItem('lastSearchSessionId');
    if (sessionId) {
      setLastSearchSession(sessionId);
    }
  }, []);
  
  // Check if item is already in the user's list
  const isInMyList = items.some(listItem => listItem.catalogItemId === item.id);

  // Handle adding to my list
  const handleAddToList = async () => {
    if (!isAuthenticated) {
      // Redirect to login
      window.location.href = `/login?redirect=/catalog/${item.id}`;
      return;
    }

    try {
      setIsAddingToList(true);
      setActionMessage(null);
      
      await dispatch(addToMyList(item.id));
      
      setActionMessage({
        text: 'Added to your list',
        type: 'success'
      });
    } catch (error: any) {
      setActionMessage({
        text: error.error?.message || 'Failed to add to list',
        type: 'error'
      });
    } finally {
      setIsAddingToList(false);
    }
  };
  
  // Handle removing from my list
  const handleRemoveFromList = async () => {
    if (!isAuthenticated) {
      return;
    }

    try {
      setIsRemovingFromList(true);
      setActionMessage(null);
      
      await dispatch(removeFromMyList(item.id));
      
      setActionMessage({
        text: 'Removed from your list',
        type: 'success'
      });
    } catch (error: any) {
      setActionMessage({
        text: error.error?.message || 'Failed to remove from list',
        type: 'error'
      });
    } finally {
      setIsRemovingFromList(false);
    }
  };

  // Handle borrowing
  const handleBorrow = async () => {
    if (!isAuthenticated) {
      // Redirect to login
      window.location.href = `/login?redirect=/catalog/${item.id}`;
      return;
    }

    try {
      setIsBorrowing(true);
      setActionMessage(null);
      
      await api.catalog.borrow(item.id);
      
      setActionMessage({
        text: 'Item borrowed successfully',
        type: 'success'
      });
    } catch (error: any) {
      setActionMessage({
        text: error.error?.message || 'Failed to borrow item',
        type: 'error'
      });
    } finally {
      setIsBorrowing(false);
    }
  };

  // Handle placing hold
  const handlePlaceHold = async () => {
    if (!isAuthenticated) {
      // Redirect to login
      window.location.href = `/login?redirect=/catalog/${item.id}`;
      return;
    }

    try {
      setIsPlacingHold(true);
      setActionMessage(null);
      
      const response = await api.catalog.placeHold(item.id);
      
      setActionMessage({
        text: `Hold placed successfully. You are #${response.data.position} in line.`,
        type: 'success'
      });
    } catch (error: any) {
      setActionMessage({
        text: error.error?.message || 'Failed to place hold',
        type: 'error'
      });
    } finally {
      setIsPlacingHold(false);
    }
  };

  // Handle asking AI for recommendations
  const handleAskAI = () => {
    if (lastSearchSession) {
      navigate(`/search/${lastSearchSession}?refine=similar&itemId=${item.id}`);
    } else {
      navigate(`/search?refine=similar&itemId=${item.id}`);
    }
  };

  return (
    <div className="bg-gray-800 rounded-lg p-4">
      <div className="space-y-3">
        {isInMyList ? (
          <button
            onClick={handleRemoveFromList}
            disabled={isRemovingFromList}
            className="w-full py-2 px-4 bg-gray-700 hover:bg-gray-600 text-white rounded flex items-center justify-center"
          >
            {isRemovingFromList ? (
              <span className="flex items-center">
                <svg className="animate-spin -ml-1 mr-2 h-4 w-4 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                </svg>
                Removing...
              </span>
            ) : (
              <>
                <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
                Remove from My List
              </>
            )}
          </button>
        ) : (
          <button
            onClick={handleAddToList}
            disabled={isAddingToList}
            className="w-full py-2 px-4 bg-gray-700 hover:bg-gray-600 text-white rounded flex items-center justify-center"
          >
            {isAddingToList ? (
              <span className="flex items-center">
                <svg className="animate-spin -ml-1 mr-2 h-4 w-4 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                </svg>
                Adding...
              </span>
            ) : (
              <>
                <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
                </svg>
                Add to My List
              </>
            )}
          </button>
        )}
        
        {availability.isAvailable ? (
          <button
            onClick={handleBorrow}
            disabled={isBorrowing}
            className="w-full py-2 px-4 bg-red-600 hover:bg-red-700 text-white rounded flex items-center justify-center"
          >
            {isBorrowing ? (
              <span className="flex items-center">
                <svg className="animate-spin -ml-1 mr-2 h-4 w-4 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                </svg>
                Processing...
              </span>
            ) : (
              <>
                <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                </svg>
                Borrow Now
              </>
            )}
          </button>
        ) : (
          <button
            onClick={handlePlaceHold}
            disabled={isPlacingHold}
            className="w-full py-2 px-4 bg-red-600 hover:bg-red-700 text-white rounded flex items-center justify-center"
          >
            {isPlacingHold ? (
              <span className="flex items-center">
                <svg className="animate-spin -ml-1 mr-2 h-4 w-4 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                </svg>
                Processing...
              </span>
            ) : (
              <>
                <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                </svg>
                Place Hold
              </>
            )}
          </button>
        )}
        
        {/* AI Assistant Button */}
        <button
          onClick={handleAskAI}
          className="w-full py-2 px-4 bg-blue-600 hover:bg-blue-700 text-white rounded flex items-center justify-center"
          data-testid="ask-ai-button"
        >
          <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z" />
          </svg>
          Ask AI for Similar Books
        </button>
      </div>
      
      {actionMessage && (
        <div className={`mt-4 p-2 rounded text-sm ${
          actionMessage.type === 'success' ? 'bg-green-900 text-green-200' : 'bg-red-900 text-red-200'
        }`}>
          {actionMessage.text}
        </div>
      )}
    </div>
  );
};

export default SafeItemActions;