import React, { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { AppDispatch, RootState } from '../store';
import { fetchLinkedAccounts, fetchFamilyActivity } from '../store/slices/familySlice';
import FamilyLinkingForm from '../components/family/FamilyLinkingForm';
import LinkedAccountsList from '../components/family/LinkedAccountsList';
import FamilyActivityDisplay from '../components/family/FamilyActivityDisplay';
import ErrorMessage from '../components/ui/ErrorMessage';
import SkeletonLoader from '../components/ui/SkeletonLoader';
import NetworkErrorHandler from '../components/ui/NetworkErrorHandler';
import ILSErrorHandler from '../components/ui/ILSErrorHandler';
import { categorizeError } from '../utils/networkUtils';

/**
 * Family management page component
 */
const FamilyPage: React.FC = () => {
  const dispatch = useDispatch<AppDispatch>();
  const { loading, error, linkedAccounts } = useSelector((state: RootState) => state.family);
  const { user } = useSelector((state: RootState) => state.auth);
  const [retryCount, setRetryCount] = useState(0);

  // Fetch linked accounts and family activity on component mount
  useEffect(() => {
    dispatch(fetchLinkedAccounts());
    dispatch(fetchFamilyActivity());
  }, [dispatch, retryCount]);

  // Handle retry
  const handleRetry = () => {
    setRetryCount(prev => prev + 1);
  };

  // Determine error type for appropriate handling
  const errorType = error ? categorizeError(error) : null;
  const isILSError = errorType === 'server' && error?.toString().includes('ILS');

  // If user is a minor, show a message
  if (user?.isMinor) {
    return (
      <div className="container mx-auto px-4 py-8">
        <h1 className="text-3xl font-bold text-white mb-6">Family Management</h1>
        <div className="bg-gray-800 rounded-lg p-6">
          <p className="text-gray-300">
            This feature is only available for adult accounts. Minor accounts cannot manage family settings.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="container mx-auto px-4 py-8">
      <h1 className="text-3xl font-bold text-white mb-6">Family Management</h1>
      
      {/* Error handling */}
      {error && !loading && (
        <>
          {isILSError ? (
            <ILSErrorHandler error={error} onRetry={handleRetry} className="mb-6" />
          ) : (errorType === 'network' || errorType === 'timeout') ? (
            <NetworkErrorHandler error={new Error(error)} onRetry={handleRetry}>
              <div className="hidden">Content hidden during error</div>
            </NetworkErrorHandler>
          ) : (
            <ErrorMessage message={error} className="mb-6" />
          )}
        </>
      )}
      
      {/* Loading state */}
      {loading && (
        <div className="mb-6">
          <SkeletonLoader type="detail" />
        </div>
      )}
      
      {/* Content when not loading and no errors */}
      {!loading && !error && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Left column - Account management */}
          <div className="lg:col-span-1">
            <FamilyLinkingForm />
            <LinkedAccountsList />
          </div>
          
          {/* Right column - Activity display */}
          <div className="lg:col-span-2">
            <FamilyActivityDisplay />
          </div>
        </div>
      )}
      
      {/* No linked accounts state */}
      {!loading && !error && (!linkedAccounts || linkedAccounts.length === 0) && (
        <div className="bg-gray-800 rounded-lg p-6 mt-6">
          <p className="text-gray-300 text-center">
            You don't have any linked family accounts yet. Use the form above to link a minor's library card.
          </p>
        </div>
      )}
    </div>
  );
};

export default FamilyPage;