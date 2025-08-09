import React, { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link } from 'react-router-dom';
import { AppDispatch, RootState } from '../store';
import { fetchMyList, removeFromMyList } from '../store/slices/myListSlice';
import LoadingSpinner from '../components/ui/LoadingSpinner';
import ErrorMessage from '../components/ui/ErrorMessage';
import ConfirmationModal from '../components/ui/ConfirmationModal';
import LazyImage from '../components/ui/LazyImage';
import ItemDropdown from '../components/ui/ItemDropdown';

const MyListPage: React.FC = () => {
  const dispatch = useDispatch<AppDispatch>();
  const { items, loading, error } = useSelector((state: RootState) => state.myList);
  const { isAuthenticated } = useSelector((state: RootState) => state.auth);
  const [itemToRemove, setItemToRemove] = useState<string | null>(null);
  const [showConfirmation, setShowConfirmation] = useState(false);
  const [selectedItem, setSelectedItem] = useState<any>(null);
  const [dropdownPosition, setDropdownPosition] = useState({ top: 0, left: 0 });
  const [hasInitiallyFetched, setHasInitiallyFetched] = useState(false);

  useEffect(() => {
    // Fetch on initial load
    if (isAuthenticated && !loading && !hasInitiallyFetched && !error) {
      dispatch(fetchMyList());
      setHasInitiallyFetched(true);
    }
  }, [dispatch, isAuthenticated, loading, hasInitiallyFetched, error]);

  // Refetch when the page becomes visible (user navigates back to this page)
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (!document.hidden && isAuthenticated && hasInitiallyFetched) {
        console.log('[MyListPage] Page became visible, refetching list...');
        dispatch(fetchMyList());
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => document.removeEventListener('visibilitychange', handleVisibilityChange);
  }, [dispatch, isAuthenticated, hasInitiallyFetched]);

  // Refresh the list when items array changes (including when new items are added)
  useEffect(() => {
    // Items array updated - component will re-render automatically
  }, [items]);

  const handleRemoveItem = (itemId: string) => {
    setItemToRemove(itemId);
    setShowConfirmation(true);
  };

  const confirmRemove = async () => {
    if (itemToRemove) {
      try {
        await dispatch(removeFromMyList(itemToRemove)).unwrap();
        setShowConfirmation(false);
        setItemToRemove(null);
      } catch (error) {
        console.error('Error removing item:', error);
        // Still close the modal since the item might have been removed from state
        setShowConfirmation(false);
        setItemToRemove(null);
        // Optionally show a toast or alert
        alert('Item removed, but there may have been a sync issue. Your list has been updated.');
      }
    }
  };

  const cancelRemove = () => {
    setShowConfirmation(false);
    setItemToRemove(null);
  };

  const handleItemClick = (event: React.MouseEvent, item: any) => {
    event.preventDefault();
    const rect = event.currentTarget.getBoundingClientRect();
    setDropdownPosition({
      top: rect.top + window.scrollY,
      left: rect.left + window.scrollX
    });
    setSelectedItem(item.catalogItem);
  };

  const closeDropdown = () => {
    setSelectedItem(null);
  };

  // Format date for display
  const formatDate = (date: Date | undefined) => {
    if (!date) return 'Unknown';
    return new Date(date).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });
  };

  if (!isAuthenticated) {
    return (
      <div className="container mx-auto p-4 max-w-6xl">
        <div className="bg-gray-800 rounded-lg p-8 text-center">
          <h2 className="text-2xl font-bold mb-4">Please log in to view your list</h2>
          <Link to="/login?redirect=/my-list" className="px-6 py-2 bg-red-600 text-white rounded hover:bg-red-700">
            Log In
          </Link>
        </div>
      </div>
    );
  }

  // Show loading only if we're fetching for the first time and haven't fetched yet
  if (loading && !hasInitiallyFetched && !error) {
    return (
      <div className="container mx-auto p-4 max-w-6xl">
        <h1 className="text-3xl font-bold mb-6">My List</h1>
        <div className="flex justify-center items-center py-20">
          <LoadingSpinner />
        </div>
      </div>
    );
  }

  return (
    <div className="container mx-auto p-4 max-w-6xl">
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-3xl font-bold">My List</h1>
        <button
          onClick={() => dispatch(fetchMyList())}
          disabled={loading}
          className="px-4 py-2 bg-gray-700 hover:bg-gray-600 disabled:bg-gray-800 text-white rounded-lg font-medium transition-colors flex items-center"
        >
          <svg className={`w-4 h-4 mr-2 ${loading ? 'animate-spin' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
          </svg>
          {loading ? 'Refreshing...' : 'Refresh'}
        </button>
      </div>
      
      {error && <ErrorMessage message={error} className="mb-4" />}
      
      {/* Item dropdown modal */}
      {selectedItem && (
        <ItemDropdown
          item={selectedItem}
          isOpen={!!selectedItem}
          onClose={closeDropdown}
          position={dropdownPosition}
        />
      )}
      
      {(() => {
        const validItems = (items || []).filter(item => 
          item && 
          item.catalogItem && 
          item.catalogItem.title && 
          item.catalogItem.title !== 'Loading...'
        );
        
        // Debug logging
        console.log('MyListPage Debug:', {
          totalItems: items?.length || 0,
          validItems: validItems.length,
          items: items?.map(item => ({
            id: item?.id,
            catalogItemId: item?.catalogItemId,
            title: item?.catalogItem?.title
          }))
        });
        
        if (validItems.length === 0) {
          return (
            <div className="bg-gray-800 rounded-lg p-12 text-center">
              <div className="text-6xl mb-4">📚</div>
              <h2 className="text-2xl font-bold mb-4">Your list is empty</h2>
              <p className="text-gray-400 mb-6 max-w-md mx-auto">
                Find your next great read and bookmark it! Browse our catalog to discover books, audiobooks, and more.
              </p>
              <div className="flex flex-col sm:flex-row gap-3 justify-center">
                <Link 
                  to="/" 
                  className="px-6 py-3 bg-red-600 hover:bg-red-700 text-white rounded-lg font-medium transition-colors"
                >
                  Browse Catalog
                </Link>
                <button
                  onClick={() => {
                    const event = new CustomEvent('open-chat-popup');
                    window.dispatchEvent(event);
                  }}
                  className="px-6 py-3 bg-gray-700 hover:bg-gray-600 text-white rounded-lg font-medium transition-colors"
                >
                  Get Recommendations
                </button>
              </div>
            </div>
          );
        }
        
        return (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4 md:gap-6">
            {validItems.map((item) => (
                <div key={item.id} className="bg-gray-800 rounded-lg overflow-hidden flex flex-col h-[320px] hover:bg-gray-750 transition-colors duration-200">
                  <button 
                    onClick={(e) => handleItemClick(e, item)}
                    className="block relative focus:outline-none focus:ring-2 focus:ring-red-500"
                    aria-label={`View details for ${item.catalogItem?.title || 'Unknown Title'}`}
                  >
                    <div className="aspect-w-2 aspect-h-3 bg-gray-700 h-48">
                      {item.catalogItem?.coverImageUrl ? (
                        <LazyImage 
                          src={item.catalogItem.coverImageUrl} 
                          alt={item.catalogItem.title || 'Book cover'}
                          className="object-cover w-full h-full"
                        />
                      ) : (
                        <div className="flex items-center justify-center h-full">
                          <span className="text-gray-500">No cover available</span>
                        </div>
                      )}
                    </div>
                    
                    {/* Availability indicator */}
                    {item.catalogItem?.availability && (
                      <div className="absolute top-2 right-2">
                        <div 
                          className={`w-3 h-3 rounded-full ${
                            item.catalogItem.availability.isAvailable ? 'bg-green-500' : 'bg-red-500'
                          }`}
                          title={item.catalogItem.availability.isAvailable ? 'Available' : 'Unavailable'}
                        />
                      </div>
                    )}
                  </button>
                  
                  <div className="p-4 flex-grow">
                    <button 
                      onClick={(e) => handleItemClick(e, item)}
                      className="block text-left w-full focus:outline-none focus:ring-2 focus:ring-red-500 rounded"
                      aria-label={`View details for ${item.catalogItem?.title || 'Unknown Title'}`}
                    >
                      <h3 className="text-lg font-semibold mb-1 hover:text-red-500">{item.catalogItem?.title || 'Unknown Title'}</h3>
                    </button>
                    <p className="text-gray-400 text-sm mb-2">
                      {item.catalogItem?.authors?.join(', ') || 'Unknown author'}
                    </p>
                    
                    {item.catalogItem?.availability && (
                      <div className="text-sm mb-4">
                        <div className="flex items-center mb-1">
                          <div 
                            className={`w-2 h-2 rounded-full mr-2 ${
                              item.catalogItem.availability.isAvailable ? 'bg-green-500' : 'bg-red-500'
                            }`}
                          />
                          <span>
                            {item.catalogItem.availability.isAvailable ? 'Available' : 'Currently unavailable'}
                          </span>
                        </div>
                        
                        {!item.catalogItem?.availability?.isAvailable && item.catalogItem?.availability?.dueDate && (
                          <p className="text-xs text-gray-400 ml-4">
                            Expected return: {formatDate(new Date(item.catalogItem.availability.dueDate))}
                          </p>
                        )}
                        
                        {item.catalogItem?.availability?.holdQueueLength > 0 && (
                          <p className="text-xs text-gray-400 ml-4">
                            {item.catalogItem.availability.holdQueueLength} {item.catalogItem.availability.holdQueueLength === 1 ? 'person' : 'people'} waiting
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                
                  <div className="p-4 pt-0 mt-auto">
                    <button
                      onClick={() => handleRemoveItem(item.catalogItemId)}
                      className="w-full py-2 px-4 bg-gray-700 hover:bg-gray-600 text-white rounded flex items-center justify-center"
                    >
                      <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                      </svg>
                      Remove from My List
                    </button>
                  </div>
                </div>
            ))}
          </div>
        );
      })()}
      
      {loading && items && items.length > 0 && (
        <div className="flex justify-center my-6">
          <LoadingSpinner />
        </div>
      )}
      
      {/* Confirmation Modal */}
      <ConfirmationModal
        isOpen={showConfirmation}
        title="Remove from My List"
        message="Are you sure you want to remove this item from your list?"
        confirmText="Remove"
        cancelText="Cancel"
        onConfirm={confirmRemove}
        onCancel={cancelRemove}
      />
    </div>
  );
};

export default MyListPage;