import React, { useEffect, useState } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { RootState } from '../../store/types';
import { api } from '../../services/api';

interface ProtectedRouteProps {
  children: React.ReactNode;
  redirectPath?: string;
}

const ProtectedRoute: React.FC<ProtectedRouteProps> = ({ 
  children, 
  redirectPath = '/login' 
}) => {
  const location = useLocation();
  const { isAuthenticated, loading } = useSelector((state: RootState) => state.auth);
  const [isVerifying, setIsVerifying] = useState(true);
  const [isTokenValid, setIsTokenValid] = useState(false);

  useEffect(() => {
    const verifyToken = async () => {
      try {
        // Skip verification if already authenticated in Redux
        if (isAuthenticated) {
          setIsTokenValid(true);
          setIsVerifying(false);
          return;
        }

        // Check if token exists in localStorage
        const token = localStorage.getItem('token');
        if (!token) {
          setIsTokenValid(false);
          setIsVerifying(false);
          return;
        }

        // Verify token with backend
        const response = await api.auth.verifyToken();
        setIsTokenValid(response.data.valid);
      } catch (error) {
        console.error('Token verification error:', error);
        setIsTokenValid(false);
      } finally {
        setIsVerifying(false);
      }
    };

    verifyToken();
  }, [isAuthenticated]);

  // Show loading state while verifying
  if (isVerifying || loading) {
    return (
      <div className="flex justify-center items-center h-screen">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-red-600"></div>
      </div>
    );
  }

  // Redirect if not authenticated
  if (!isAuthenticated && !isTokenValid) {
    return <Navigate to={redirectPath} state={{ from: location }} replace />;
  }

  // Render children if authenticated
  return <>{children}</>;
};

export default ProtectedRoute;