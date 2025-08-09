import React, { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link } from 'react-router-dom';
import { AppDispatch, RootState } from '../store';
import { 
  fetchBorrowedItems, 
  renewBorrowedItem, 
  returnBorrowedItem,
  fetchBorrowingStats,
  BorrowedItem 
} from '../store/slices/borrowedItemsSlice';
import { fetchUserHolds, cancelHold, clearError, Hold } from '../store/slices/holdsSlice';
import { fetchCatalogItem, clearSelectedItem, updateItemAvailability as updateCatalogAvailability } from '../store/slices/catalogSlice';
import LoadingSpinner from '../components/ui/LoadingSpinner';
import ErrorMessage from '../components/ui/ErrorMessage';
import ConfirmationModal from '../components/ui/ConfirmationModal';
import LazyImage from '../components/ui/LazyImage';
import { Clock, BookOpen, AlertCircle } from 'lucide-react';
import { updateItemAvailability as updateRecommendationsAvailability } from '../store/slices/recommendationsSlice';

const MyItemsPage: React.FC = () => {
  const dispatch = useDispatch<AppDispatch>();
  const { items, stats, loading, error } = useSelector((state: RootState) => state.borrowedItems);
  const { holds, loading: holdsLoading, error: holdsError, cancellingHold } = useSelector((state: RootState) => state.holds);
  const { isAuthenticated } = useSelector((state: RootState) => state.auth);
  const [selectedAction, setSelectedAction] = useState<{
    type: 'renew' | 'return' | 'cancelHold';
    item?: BorrowedItem;
    hold?: Hold;
  } | null>(null);
  const [showConfirmation, setShowConfirmation] = useState(false);
  const [activeTab, setActiveTab] = useState<'borrowed' | 'holds'>('borrowed');

  useEffect(() => {
    if (isAuthenticated) {
      dispatch(fetchBorrowedItems());
      dispatch(fetchBorrowingStats());
      dispatch(fetchUserHolds());
    }
  }, [dispatch, isAuthenticated]);

  useEffect(() => {
    if (holdsError) {
      const timer = setTimeout(() => {
        dispatch(clearError());
      }, 5000);
      return () => clearTimeout(timer);
    }
  }, [holdsError, dispatch]);

  const handleRenewItem = (item: BorrowedItem) => {
    setSelectedAction({ type: 'renew', item });
    setShowConfirmation(true);
  };

  const handleReturnItem = (item: BorrowedItem) => {
    setSelectedAction({ type: 'return', item });
    setShowConfirmation(true);
  };

  const handleCancelHold = (hold: Hold) => {
    setSelectedAction({ type: 'cancelHold', hold });
    setShowConfirmation(true);
  };

  const confirmAction = async () => {
    if (!selectedAction) return;

    try {
      if (selectedAction.type === 'renew' && selectedAction.item) {
        await dispatch(renewBorrowedItem({ id: selectedAction.item.id })).unwrap();
        alert(`"${selectedAction.item.catalogItem?.title}" has been renewed successfully!`);
        // Refresh the list and stats
        dispatch(fetchBorrowedItems());
        dispatch(fetchBorrowingStats());
      } else if (selectedAction.type === 'return' && selectedAction.item) {
        await dispatch(returnBorrowedItem(selectedAction.item.id)).unwrap();
        alert(`"${selectedAction.item.catalogItem?.title}" has been returned successfully!`);
        // Refresh the list and stats
        dispatch(fetchBorrowedItems());
        dispatch(fetchBorrowingStats());
        
        // Update availability in all relevant stores
        const updatedAvailability = {
          isAvailable: true,
          availableCopies: 1 // Simplified - in real app would fetch current count
        };
        
        // Update stores immediately
        dispatch(updateCatalogAvailability({ 
          itemId: selectedAction.item.catalogItemId, 
          availability: updatedAvailability 
        }));
        
        dispatch(updateRecommendationsAvailability({ 
          itemId: selectedAction.item.catalogItemId, 
          availability: updatedAvailability 
        }));
        
        // Also refresh the detailed catalog item
        dispatch(clearSelectedItem());
        setTimeout(() => {
          dispatch(fetchCatalogItem(selectedAction.item.catalogItemId));
        }, 500);
      } else if (selectedAction.type === 'cancelHold' && selectedAction.hold) {
        await dispatch(cancelHold(selectedAction.hold.id)).unwrap();
        alert(`Hold for "${selectedAction.hold.catalogItem?.title}" has been cancelled successfully!`);
        // Refresh holds
        dispatch(fetchUserHolds());
      }
    } catch (error: any) {
      alert(`Failed to ${selectedAction.type === 'cancelHold' ? 'cancel hold' : selectedAction.type + ' item'}: ${error}`);
    } finally {
      setShowConfirmation(false);
      setSelectedAction(null);
    }
  };

  const cancelAction = () => {
    setShowConfirmation(false);
    setSelectedAction(null);
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });
  };

  const isOverdue = (dueDate: string) => {
    return new Date(dueDate) < new Date();
  };

  const getDaysUntilDue = (dueDate: string) => {
    const due = new Date(dueDate);
    const now = new Date();
    const diffTime = due.getTime() - now.getTime();
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    return diffDays;
  };

  if (!isAuthenticated) {
    return (
      <div className="container mx-auto p-4 max-w-6xl">
        <div className="bg-gray-800 rounded-lg p-8 text-center">
          <h2 className="text-2xl font-bold mb-4">Please log in to view your items</h2>
          <Link to="/login?redirect=/my-items" className="px-6 py-2 bg-red-600 text-white rounded hover:bg-red-700">
            Log In
          </Link>
        </div>
      </div>
    );
  }

  if ((loading && items.length === 0) || (holdsLoading && (holds || []).length === 0)) {
    return (
      <div className="container mx-auto p-4 max-w-6xl">
        <h1 className="text-3xl font-bold mb-6">My Items</h1>
        <div className="flex justify-center items-center py-20">
          <LoadingSpinner />
        </div>
      </div>
    );
  }

  const activeBorrowedItems = items.filter(item => 
    item.status === 'ACTIVE' || item.status === 'RENEWED' || item.status === 'OVERDUE'
  );

  const activeHolds = (holds || []).filter(hold => hold.status === 'ACTIVE' || hold.status === 'READY');

  return (
    <div className="container mx-auto p-4 max-w-6xl">
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-3xl font-bold">My Items</h1>
        <button
          onClick={() => {
            dispatch(fetchBorrowedItems());
            dispatch(fetchBorrowingStats());
            dispatch(fetchUserHolds());
          }}
          disabled={loading || holdsLoading}
          className="px-4 py-2 bg-gray-700 hover:bg-gray-600 disabled:bg-gray-800 text-white rounded-lg font-medium transition-colors flex items-center"
        >
          <svg className={`w-4 h-4 mr-2 ${(loading || holdsLoading) ? 'animate-spin' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
          </svg>
          {(loading || holdsLoading) ? 'Refreshing...' : 'Refresh'}
        </button>
      </div>

      {error && <ErrorMessage message={error} className="mb-4" />}
      {holdsError && <ErrorMessage message={holdsError} className="mb-4" />}

      {/* Summary Stats */}
      <div className="bg-gray-800 rounded-lg p-6 mb-6">
        <h2 className="text-xl font-semibold mb-4">Activity Summary</h2>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="text-center">
            <div className="text-2xl font-bold text-blue-400">{activeBorrowedItems.length}</div>
            <div className="text-sm text-gray-400">Currently Borrowed</div>
          </div>
          <div className="text-center">
            <div className="text-2xl font-bold text-green-400">{activeHolds.length}</div>
            <div className="text-sm text-gray-400">Active Holds</div>
          </div>
          <div className="text-center">
            <div className="text-2xl font-bold text-red-400">{stats?.overdue || 0}</div>
            <div className="text-sm text-gray-400">Overdue</div>
          </div>
          <div className="text-center">
            <div className="text-2xl font-bold text-yellow-400">{(holds || []).filter(h => h.status === 'READY').length}</div>
            <div className="text-sm text-gray-400">Ready for Pickup</div>
          </div>
        </div>
      </div>

      {/* Tab Navigation */}
      <div className="mb-6">
        <div className="border-b border-gray-700">
          <nav className="-mb-px flex space-x-8">
            <button
              onClick={() => setActiveTab('borrowed')}
              className={`py-2 px-1 border-b-2 font-medium text-sm ${
                activeTab === 'borrowed'
                  ? 'border-blue-400 text-blue-200'
                  : 'border-transparent text-gray-400 hover:text-gray-200 hover:border-gray-600'
              }`}
            >
              📚 Currently Borrowed ({activeBorrowedItems.length})
            </button>
            <button
              onClick={() => setActiveTab('holds')}
              className={`py-2 px-1 border-b-2 font-medium text-sm ${
                activeTab === 'holds'
                  ? 'border-blue-400 text-blue-200'
                  : 'border-transparent text-gray-400 hover:text-gray-200 hover:border-gray-600'
              }`}
            >
              📋 My Holds ({activeHolds.length})
            </button>
          </nav>
        </div>
      </div>

      {/* Content based on active tab */}
      {activeTab === 'borrowed' ? (
        activeBorrowedItems.length === 0 ? (
          <div className="bg-gray-800 rounded-lg p-12 text-center">
            <div className="text-6xl mb-4">📚</div>
            <h2 className="text-2xl font-bold mb-4">No borrowed items</h2>
            <p className="text-gray-400 mb-6 max-w-md mx-auto">
              You don't have any items currently borrowed. Browse our catalog to find something to borrow!
            </p>
            <Link 
              to="/" 
              className="px-6 py-3 bg-red-600 hover:bg-red-700 text-white rounded-lg font-medium transition-colors"
            >
              Browse Catalog
            </Link>
          </div>
        ) : (
          <div className="space-y-4">
            {activeBorrowedItems.map((borrowedItem) => {
              const daysUntilDue = getDaysUntilDue(borrowedItem.dueDate);
              const overdue = isOverdue(borrowedItem.dueDate);
              const canRenew = borrowedItem.renewalCount < borrowedItem.maxRenewals && !overdue;

              return (
                <div key={borrowedItem.id} className="bg-gray-800 rounded-lg p-6">
                  <div className="flex flex-col md:flex-row gap-4">
                    {/* Cover Image */}
                    <div className="w-24 h-32 md:w-32 md:h-44 flex-shrink-0">
                      {borrowedItem.catalogItem?.coverImageUrl ? (
                        <LazyImage 
                          src={borrowedItem.catalogItem.coverImageUrl} 
                          alt={borrowedItem.catalogItem.title || 'Book cover'}
                          className="object-cover w-full h-full rounded"
                        />
                      ) : (
                        <div className="flex items-center justify-center h-full bg-gray-700 rounded">
                          <span className="text-gray-500 text-sm">No cover</span>
                        </div>
                      )}
                    </div>

                    {/* Item Details */}
                    <div className="flex-grow">
                      <h3 className="text-xl font-semibold mb-2">
                        {borrowedItem.catalogItem?.title || 'Unknown Title'}
                      </h3>
                      <p className="text-gray-400 mb-2">
                        {borrowedItem.catalogItem?.authors?.join(', ') || 'Unknown Author'}
                      </p>
                      
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
                        <div>
                          <p className="text-sm">
                            <span className="text-gray-400">Borrowed:</span>{' '}
                            <span className="text-gray-300">{formatDate(borrowedItem.borrowedAt)}</span>
                          </p>
                          <p className="text-sm">
                            <span className="text-gray-400">Due:</span>{' '}
                            <span className={overdue ? 'text-red-400 font-semibold' : 'text-gray-300'}>
                              {formatDate(borrowedItem.dueDate)}
                            </span>
                          </p>
                        </div>
                        <div>
                          <p className="text-sm">
                            <span className="text-gray-400">Renewals:</span>{' '}
                            <span className="text-gray-300">
                              {borrowedItem.renewalCount} / {borrowedItem.maxRenewals}
                            </span>
                          </p>
                          <p className="text-sm">
                            <span className="text-gray-400">Status:</span>{' '}
                            <span className={`font-semibold ${
                              overdue ? 'text-red-400' : 
                              daysUntilDue <= 3 ? 'text-yellow-400' : 'text-green-400'
                            }`}>
                              {overdue ? 'OVERDUE' : 
                               daysUntilDue <= 3 ? `Due in ${daysUntilDue} days` : 'Active'}
                            </span>
                          </p>
                        </div>
                      </div>

                      {/* Action Buttons */}
                      <div className="flex flex-wrap gap-3">
                        {canRenew && (
                          <button
                            onClick={() => handleRenewItem(borrowedItem)}
                            className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-medium transition-colors"
                          >
                            Renew ({borrowedItem.maxRenewals - borrowedItem.renewalCount} left)
                          </button>
                        )}
                        <button
                          onClick={() => handleReturnItem(borrowedItem)}
                          className="px-4 py-2 bg-gray-600 hover:bg-gray-700 text-white rounded-lg font-medium transition-colors"
                        >
                          Return
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )
      ) : (
        // Holds tab content
        activeHolds.length === 0 ? (
          <div className="bg-gray-800 rounded-lg p-12 text-center">
            <div className="text-6xl mb-4">📋</div>
            <h2 className="text-2xl font-bold mb-4">No active holds</h2>
            <p className="text-gray-400 mb-6 max-w-md mx-auto">
              You don't have any active holds. When you place holds on unavailable items, they'll appear here.
            </p>
            <Link 
              to="/" 
              className="px-6 py-3 bg-red-600 hover:bg-red-700 text-white rounded-lg font-medium transition-colors"
            >
              Browse Catalog
            </Link>
          </div>
        ) : (
          <div className="space-y-4">
            {activeHolds.map((hold) => {
              const coverUrl = hold.catalogItem?.coverImageUrl || hold.catalogItem?.coverUrl;
              return (
                <div key={hold.id} className="bg-gray-800 rounded-lg p-6">
                  <div className="flex flex-col md:flex-row gap-4">
                    {/* Cover Image */}
                    <div className="w-24 h-32 md:w-32 md:h-44 flex-shrink-0">
                      {coverUrl ? (
                        <LazyImage
                          src={coverUrl}
                          alt={hold.catalogItem?.title || 'Book cover'}
                          className="object-cover w-full h-full rounded"
                        />
                      ) : (
                        <div className="flex items-center justify-center h-full bg-gray-700 rounded">
                          <BookOpen className="w-8 h-8 text-gray-500" />
                        </div>
                      )}
                    </div>

                    {/* Item Details */}
                    <div className="flex-grow">
                      <h3 className="text-xl font-semibold mb-2 text-white truncate">
                        {hold.catalogItem?.title || 'Unknown Title'}
                      </h3>
                      <p className="text-gray-400 mb-2 truncate">
                        {hold.catalogItem?.author || hold.catalogItem?.authors?.join(', ') || 'Unknown Author'}
                      </p>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
                        <div>
                          <p className="text-sm">
                            <span className="text-gray-400">Placed:</span>{' '}
                            <span className="text-gray-300">{formatDate(hold.placedAt)}</span>
                          </p>
                          <p className="text-sm">
                            <span className="text-gray-400">Estimated Availability:</span>{' '}
                            <span className="text-gray-300">{hold.estimatedAvailableDate ? formatDate(hold.estimatedAvailableDate) : '—'}</span>
                          </p>
                        </div>
                        <div>
                          <p className="text-sm">
                            <span className="text-gray-400">Position in Queue:</span>{' '}
                            <span className="text-gray-300 font-semibold">#{hold.position}</span>
                          </p>
                          <p className="text-sm">
                            <span className="text-gray-400">Status:</span>{' '}
                            <span className={`font-semibold ${hold.status === 'READY' ? 'text-green-400' : 'text-blue-400'}`}>
                              {hold.status === 'READY' ? 'Ready for Pickup!' : hold.status}
                            </span>
                          </p>
                        </div>
                      </div>
                      {/* Action Button */}
                      <div className="flex flex-wrap gap-3 mt-2">
                        {hold.status === 'ACTIVE' && (
                          <button
                            onClick={() => handleCancelHold(hold)}
                            disabled={cancellingHold === hold.id}
                            className="px-4 py-2 bg-gray-600 hover:bg-gray-700 text-white rounded-lg font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                          >
                            {cancellingHold === hold.id ? 'Cancelling...' : 'Cancel Hold'}
                          </button>
                        )}
                        {hold.status === 'READY' && (
                          <div className="text-center">
                            <p className="text-sm font-medium text-green-300 mb-2">Ready for pickup!</p>
                            <button
                              onClick={() => handleCancelHold(hold)}
                              disabled={cancellingHold === hold.id}
                              className="text-sm text-gray-400 hover:text-gray-200"
                            >
                              Cancel if not needed
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )
      )}

      {/* Confirmation Modal */}
      <ConfirmationModal
        isOpen={showConfirmation}
        title={
          selectedAction?.type === 'renew' ? 'Renew Item' : 
          selectedAction?.type === 'return' ? 'Return Item' : 'Cancel Hold'
        }
        message={
          selectedAction?.type === 'renew' 
            ? `Are you sure you want to renew "${selectedAction.item?.catalogItem?.title}"? This will extend your due date by 30 days.`
            : selectedAction?.type === 'return'
            ? `Are you sure you want to return "${selectedAction.item?.catalogItem?.title}"?`
            : `Are you sure you want to cancel your hold for "${selectedAction?.hold?.catalogItem?.title}"?`
        }
        confirmText={
          selectedAction?.type === 'renew' ? 'Renew' : 
          selectedAction?.type === 'return' ? 'Return' : 'Cancel Hold'
        }
        cancelText="Cancel"
        onConfirm={confirmAction}
        onCancel={cancelAction}
      />
    </div>
  );
};

export default MyItemsPage;