import React, { useEffect, useState, Suspense } from 'react';
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import { dynamicImport } from './utils/dynamicImport';
import Navigation from './components/layout/Navigation';
import AuthProvider from './components/auth/AuthProvider';
import { CityProvider } from './contexts/CityContext';
import ErrorBoundary from './components/ui/ErrorBoundary';
import OfflineDetector from './components/ui/OfflineDetector';
import SkeletonLoader from './components/ui/SkeletonLoader';
import { performanceMonitor } from './utils/performanceMonitor';
import ChatPopup from './components/chat/ChatPopup';
import ChatButton from './components/chat/ChatButton';

// Mark the start of the application
performanceMonitor.mark('app_init');

// Lazy load page components with performance tracking and preloading
const HomePage = dynamicImport(() => import('./pages/HomePage'), { 
  chunkName: 'home-page',
  preload: true, // Preload the home page as it's likely to be visited
  fallback: <div className="p-8"><SkeletonLoader height={400} /></div>
});

const OnboardingPage = dynamicImport(() => import('./pages/OnboardingPage'), { 
  chunkName: 'onboarding-page'
});

// ItemDetailPage removed - using popup instead

const MyListPage = dynamicImport(() => import('./pages/MyListPage'), { 
  chunkName: 'my-list-page'
});

const MyItemsPage = dynamicImport(() => import('./pages/MyItemsPage'), { 
  chunkName: 'my-items-page'
});

// Search page removed - using chat popup instead

const FamilyPage = dynamicImport(() => import('./pages/FamilyPage'), { 
  chunkName: 'family-page'
});



// **** Import the ACTUAL LoginPage component from its file ****
import ActualLoginPage from './pages/auth/LoginPage'; 
// **** Import your actual RegisterPage component ****
import RegisterPage from './pages/auth/RegisterPage'; 


// Import the test components
import DebugComponent from './components/debug/DebugComponent';
import ApiDebugger from './components/debug/ApiDebugger';
import TestItemDetails from './pages/TestItemDetails';

// Lazy load ProfilePage
const ProfilePage = dynamicImport(() => import('./pages/ProfilePage'), { 
  chunkName: 'profile-page',
  fallback: <div className="p-8"><SkeletonLoader height={400} /></div>
});

const App: React.FC = () => {
  // Track global error state for logging
  const [hasError, setHasError] = useState(false);
  
  // Log errors to monitoring service
  const handleError = (error: Error, errorInfo: React.ErrorInfo) => {
    setHasError(true);
    
    // In a real app, you would send this to your error tracking service
    console.error('Global error caught:', error, errorInfo);
  };
  
  // Reset error state when navigating to a new page
  useEffect(() => {
    if (hasError) {
      const handleNavigation = () => {
        setHasError(false);
      };
      
      window.addEventListener('popstate', handleNavigation);
      
      return () => {
        window.removeEventListener('popstate', handleNavigation);
      };
    }
  }, [hasError]);

  return (
    <ErrorBoundary onError={handleError}>
      <OfflineDetector>
        <CityProvider>
          <Router>
            <AuthProvider>
              <div className="min-h-screen bg-black text-white">
            {/* Skip to main content link for accessibility */}
            <a 
              href="#main-content" 
              className="sr-only focus:not-sr-only focus:absolute focus:top-4 focus:left-4 focus:z-50 focus:bg-white focus:text-black focus:p-4 focus:rounded"
            >
              Skip to main content
            </a>
            <Navigation />
            <main id="main-content">
              <Routes>
                <Route path="/" element={
                  <ErrorBoundary>
                    <HomePage />
                  </ErrorBoundary>
                } />

                {/* Route for /catalog/:id removed - using popup instead */}
                <Route path="/my-list" element={
                  <ErrorBoundary>
                    <MyListPage />
                  </ErrorBoundary>
                } />
                <Route path="/my-items" element={
                  <ErrorBoundary>
                    <MyItemsPage />
                  </ErrorBoundary>
                } />
                {/* Legacy routes for backward compatibility */}
                <Route path="/borrowed-items" element={
                  <ErrorBoundary>
                    <MyItemsPage />
                  </ErrorBoundary>
                } />
                <Route path="/holds" element={
                  <ErrorBoundary>
                    <MyItemsPage />
                  </ErrorBoundary>
                } />
                <Route path="/profile" element={
                  <ErrorBoundary>
                    <ProfilePage />
                  </ErrorBoundary>
                } />
                <Route path="/login" element={
                  <ErrorBoundary>
                    {/* **** USE THE ACTUAL IMPORTED COMPONENT HERE **** */}
                    <ActualLoginPage /> 
                  </ErrorBoundary>
                } />
                <Route path="/register" element={
                  <ErrorBoundary>
                    {/* **** USE THE ACTUAL IMPORTED RegisterPage HERE **** */}
                    <RegisterPage /> 
                  </ErrorBoundary>
                } />
                <Route path="/onboarding" element={
                  <ErrorBoundary>
                    <OnboardingPage />
                  </ErrorBoundary>
                } />
                {/* Search routes removed - using chat popup instead */}
                <Route path="/family" element={
                  <ErrorBoundary>
                    <FamilyPage />
                  </ErrorBoundary>
                } />

                <Route path="/debug" element={
                  <ErrorBoundary>
                    <DebugComponent />
                  </ErrorBoundary>
                } />
                <Route path="/api-debug" element={
                  <ErrorBoundary>
                    <ApiDebugger />
                  </ErrorBoundary>
                } />
                <Route path="/test-item-details" element={
                  <ErrorBoundary>
                    <TestItemDetails />
                  </ErrorBoundary>
                } />
              </Routes>
            </main>
            
            {/* Chat Button and Popup */}
            <ChatButton />
            <ChatPopup />
              </div>
            </AuthProvider>
          </Router>
        </CityProvider>
      </OfflineDetector>
    </ErrorBoundary>
  );
};

export default App;