import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from './AuthProvider';

interface LogoutButtonProps {
  className?: string;
  variant?: 'text' | 'button' | 'icon';
}

const LogoutButton: React.FC<LogoutButtonProps> = ({ 
  className = '', 
  variant = 'text' 
}) => {
  const navigate = useNavigate();
  const { logout } = useAuth();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  if (variant === 'icon') {
    return (
      <button
        onClick={handleLogout}
        className={`text-gray-500 hover:text-gray-700 focus:outline-none ${className}`}
        aria-label="Logout"
      >
        <svg 
          xmlns="http://www.w3.org/2000/svg" 
          className="h-6 w-6" 
          fill="none" 
          viewBox="0 0 24 24" 
          stroke="currentColor"
        >
          <path 
            strokeLinecap="round" 
            strokeLinejoin="round" 
            strokeWidth={2} 
            d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" 
          />
        </svg>
      </button>
    );
  }

  if (variant === 'button') {
    return (
      <button
        onClick={handleLogout}
        className={`px-4 py-2 bg-red-600 text-white rounded-md hover:bg-red-700 focus:outline-none focus:ring-2 focus:ring-red-500 focus:ring-offset-2 ${className}`}
      >
        Sign Out
      </button>
    );
  }

  // Default text variant
  return (
    <button
      onClick={handleLogout}
      className={`text-gray-600 hover:text-red-600 focus:outline-none ${className}`}
    >
      Sign Out
    </button>
  );
};

export default LogoutButton;