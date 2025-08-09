import React, { useState, useEffect } from 'react';

interface OfflineDetectorProps {
  children: React.ReactNode;
  fallback?: React.ReactNode;
}

/**
 * OfflineDetector component that detects when the user is offline
 * and displays a fallback UI when offline.
 */
const OfflineDetector: React.FC<OfflineDetectorProps> = ({ children, fallback }) => {
  const [isOffline, setIsOffline] = useState(!navigator.onLine);

  useEffect(() => {
    // Update network status
    const handleOnline = () => setIsOffline(false);
    const handleOffline = () => setIsOffline(true);

    // Add event listeners
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    // Clean up event listeners
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // If online, render children
  if (!isOffline) {
    return <>{children}</>;
  }

  // If offline, render fallback or default offline message
  return fallback || (
    <div className="fixed inset-0 bg-black bg-opacity-90 z-50 flex items-center justify-center p-4">
      <div className="bg-gray-900 p-6 rounded-lg max-w-md w-full text-center">
        <svg 
          className="w-16 h-16 mx-auto mb-4 text-red-600" 
          fill="none" 
          stroke="currentColor" 
          viewBox="0 0 24 24" 
          xmlns="http://www.w3.org/2000/svg"
        >
          <path 
            strokeLinecap="round" 
            strokeLinejoin="round" 
            strokeWidth={2} 
            d="M18.364 5.636a9 9 0 010 12.728m0 0l-2.829-2.829m2.829 2.829L21 21M15.536 8.464a5 5 0 010 7.072m0 0l-2.829-2.829m-4.243 2.829a4.978 4.978 0 01-1.414-2.83m-1.414 5.658a9 9 0 01-2.167-9.238m7.824 2.167a1 1 0 111.414 1.414m-1.414-1.414L3 3m8.293 8.293l1.414 1.414" 
          />
        </svg>
        <h2 className="text-xl font-bold mb-2 text-white">You're offline</h2>
        <p className="text-gray-300 mb-4">
          Please check your internet connection and try again.
        </p>
        <button 
          onClick={() => window.location.reload()} 
          className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-md transition-colors"
        >
          Retry Connection
        </button>
      </div>
    </div>
  );
};

export default OfflineDetector;