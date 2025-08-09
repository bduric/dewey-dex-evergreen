import React, { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useSelector, useDispatch } from 'react-redux';
import { RootState, AppDispatch } from '../../store';
import { logout } from '../../store/slices/authSlice';
import { clearMyList } from '../../store/slices/myListSlice';
import { clearBorrowedItems } from '../../store/slices/borrowedItemsSlice';
import { clearSearch } from '../../store/slices/searchSlice';
import { setSessionId } from '../../store/slices/chatPopupSlice';
import { api } from '../../services/api';
import CitySelector from '../common/CitySelector';
import { useCity } from '../../contexts/CityContext';

const Navigation: React.FC = () => {
  const location = useLocation();
  const dispatch = useDispatch<AppDispatch>();
  const { isAuthenticated, user } = useSelector((state: RootState) => state.auth);
  const { currentCity } = useCity();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  
  const isActive = (path: string) => {
    return location.pathname === path;
  };

  const handleLogout = async () => {
    if (window.confirm('Are you sure you want to log out?')) {
      try {
        // Call API logout to clear server-side session
        await api.auth.logout();
      } catch (error) {
        console.warn('Logout API call failed:', error);
      }
      
      dispatch(logout());
      dispatch(clearMyList()); // Clear the user's list from state and localStorage
      dispatch(clearBorrowedItems()); // Clear borrowed items from state
      dispatch(clearSearch()); // Clear search/chat state and localStorage
      dispatch(setSessionId('')); // Clear chat session ID
      localStorage.removeItem('token');
      localStorage.removeItem('chatPopupSessionId'); // Clear chat session from localStorage
      setMobileMenuOpen(false);
      window.location.href = '/';
    }
  };
  
  return (
    <nav className="bg-gray-900/95 backdrop-blur-sm sticky top-0 z-50 shadow-lg border-b border-gray-800">
      <div className="container mx-auto px-4">
        <div className="flex justify-between items-center h-16">
          {/* Logo */}
          <div className="flex-shrink-0">
            <Link to="/" className="flex items-center space-x-2">
              <img 
                src="/logo.png" 
                alt="DeweyDex Logo" 
                className="h-8 w-8 object-contain"
              />
              <div className="flex flex-col">
                <span className="text-white font-bold text-xl">DeweyDex</span>
                {currentCity && (
                  <span className="text-gray-400 text-xs">{currentCity.name}</span>
                )}
              </div>
            </Link>
          </div>
          
          {/* Desktop Navigation */}
          <div className="hidden md:block">
            <div className="ml-10 flex items-center space-x-4">
              <Link 
                to="/" 
                className={`px-3 py-2 rounded-md text-sm font-medium ${
                  isActive('/') 
                    ? 'bg-gray-800 text-white' 
                    : 'text-gray-300 hover:bg-gray-700 hover:text-white'
                }`}
              >
                Home
              </Link>

              <button 
                onClick={() => {
                  // Dispatch action to open chat popup
                  const event = new CustomEvent('open-chat-popup');
                  window.dispatchEvent(event);
                }}
                className="px-3 py-2 rounded-md text-sm font-medium text-red-400 hover:bg-gray-700 hover:text-red-300 flex items-center"
              >
                <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 mr-1" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path>
                </svg>
                Chat with DeweyDex
              </button>
              {isAuthenticated && (
                <>
                  <Link 
                    to="/my-list" 
                    className={`px-3 py-2 rounded-md text-sm font-medium ${
                      isActive('/my-list') 
                        ? 'bg-gray-800 text-white' 
                        : 'text-gray-300 hover:bg-gray-700 hover:text-white'
                    }`}
                  >
                    My List
                  </Link>
                  <Link 
                    to="/my-items" 
                    className={`px-3 py-2 rounded-md text-sm font-medium ${
                      isActive('/my-items') || isActive('/borrowed-items') || isActive('/holds')
                        ? 'bg-gray-800 text-white' 
                        : 'text-gray-300 hover:bg-gray-700 hover:text-white'
                    }`}
                  >
                    My Items
                  </Link>
                  {!user?.isMinor && (
                    <Link 
                      to="/family" 
                      className={`px-3 py-2 rounded-md text-sm font-medium ${
                        isActive('/family') 
                          ? 'bg-gray-800 text-white' 
                          : 'text-gray-300 hover:bg-gray-700 hover:text-white'
                      }`}
                    >
                      Family
                    </Link>
                  )}
                </>
              )}
            </div>
          </div>
          
          {/* User Menu */}
          <div className="hidden md:block">
            <div className="ml-4 flex items-center space-x-4">
              {/* City Selector */}
              <div className="min-w-[280px]">
                <CitySelector showLabel={false} className="text-sm" />
              </div>
              
              {isAuthenticated ? (
                <div className="relative ml-3">
                  <Link 
                    to="/profile" 
                    className={`px-3 py-2 rounded-md text-sm font-medium ${
                      isActive('/profile') 
                        ? 'bg-gray-800 text-white' 
                        : 'text-gray-300 hover:bg-gray-700 hover:text-white'
                    }`}
                  >
                    {user?.name || 'Profile'}
                  </Link>
                </div>
              ) : (
                <Link 
                  to="/login" 
                  className="px-3 py-2 rounded-md text-sm font-medium text-gray-300 hover:bg-gray-700 hover:text-white"
                >
                  Log In
                </Link>
              )}
            </div>
          </div>
          
          {/* Mobile menu button */}
          <div className="md:hidden flex items-center">
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="inline-flex items-center justify-center p-2 rounded-md text-gray-400 hover:text-white hover:bg-gray-700 focus:outline-none"
              aria-expanded="false"
            >
              <span className="sr-only">Open main menu</span>
              {/* Icon when menu is closed */}
              <svg
                className={`${mobileMenuOpen ? 'hidden' : 'block'} h-6 w-6`}
                xmlns="http://www.w3.org/2000/svg"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                aria-hidden="true"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth="2"
                  d="M4 6h16M4 12h16M4 18h16"
                />
              </svg>
              {/* Icon when menu is open */}
              <svg
                className={`${mobileMenuOpen ? 'block' : 'hidden'} h-6 w-6`}
                xmlns="http://www.w3.org/2000/svg"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                aria-hidden="true"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth="2"
                  d="M6 18L18 6M6 6l12 12"
                />
              </svg>
            </button>
          </div>
        </div>
      </div>

      {/* Mobile menu */}
      <div className={`${mobileMenuOpen ? 'block' : 'hidden'} md:hidden`}>
        <div className="px-2 pt-2 pb-3 space-y-1 sm:px-3">
          {/* City Selector for Mobile */}
          <div className="px-3 py-2">
            <CitySelector showLabel={true} className="text-sm" />
          </div>
          
          <Link
            to="/"
            className={`block px-3 py-2 rounded-md text-base font-medium ${
              isActive('/') 
                ? 'bg-gray-800 text-white' 
                : 'text-gray-300 hover:bg-gray-700 hover:text-white'
            }`}
            onClick={() => setMobileMenuOpen(false)}
          >
            Home
          </Link>

          <button
            className="block w-full text-left px-3 py-2 rounded-md text-base font-medium text-red-400 hover:bg-gray-700 hover:text-red-300 flex items-center"
            onClick={() => {
              setMobileMenuOpen(false);
              // Dispatch action to open chat popup
              const event = new CustomEvent('open-chat-popup');
              window.dispatchEvent(event);
            }}
          >
            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 mr-2" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path>
            </svg>
            Chat with DeweyDex
          </button>
          {isAuthenticated && (
            <>
              <Link
                to="/my-list"
                className={`block px-3 py-2 rounded-md text-base font-medium ${
                  isActive('/my-list') 
                    ? 'bg-gray-800 text-white' 
                    : 'text-gray-300 hover:bg-gray-700 hover:text-white'
                }`}
                onClick={() => setMobileMenuOpen(false)}
              >
                My List
              </Link>
              <Link
                to="/my-items"
                className={`block px-3 py-2 rounded-md text-base font-medium ${
                  isActive('/my-items') || isActive('/borrowed-items') || isActive('/holds')
                    ? 'bg-gray-800 text-white' 
                    : 'text-gray-300 hover:bg-gray-700 hover:text-white'
                }`}
                onClick={() => setMobileMenuOpen(false)}
              >
                My Items
              </Link>
              {!user?.isMinor && (
                <Link
                  to="/family"
                  className={`block px-3 py-2 rounded-md text-base font-medium ${
                    isActive('/family') 
                      ? 'bg-gray-800 text-white' 
                      : 'text-gray-300 hover:bg-gray-700 hover:text-white'
                  }`}
                  onClick={() => setMobileMenuOpen(false)}
                >
                  Family
                </Link>
              )}
            </>
          )}
          {isAuthenticated ? (
            <>
              <Link
                to="/profile"
                className={`block px-3 py-2 rounded-md text-base font-medium ${
                  isActive('/profile') 
                    ? 'bg-gray-800 text-white' 
                    : 'text-gray-300 hover:bg-gray-700 hover:text-white'
                }`}
                onClick={() => setMobileMenuOpen(false)}
              >
                Profile
              </Link>
              <button
                onClick={handleLogout}
                className="block w-full text-left px-3 py-2 rounded-md text-base font-medium text-red-400 hover:bg-gray-700 hover:text-red-300 flex items-center"
              >
                <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 mr-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
                </svg>
                Log Out
              </button>
            </>
          ) : (
            <Link
              to="/login"
              className="block px-3 py-2 rounded-md text-base font-medium text-gray-300 hover:bg-gray-700 hover:text-white"
              onClick={() => setMobileMenuOpen(false)}
            >
              Log In
            </Link>
          )}
        </div>
      </div>
    </nav>
  );
};

export default Navigation;