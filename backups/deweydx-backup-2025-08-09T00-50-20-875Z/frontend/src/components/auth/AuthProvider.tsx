import React, { createContext, useContext, useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { RootState } from '../../store/types';
import { api } from '../../services/api';

// This will be implemented in the authSlice
import { setUser, setLoading, setError, logout } from '../../store/slices/authSlice';
import { fetchMyList } from '../../store/slices/myListSlice';

interface AuthContextType {
  logout: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

interface AuthProviderProps {
  children: React.ReactNode;
}

export const AuthProvider: React.FC<AuthProviderProps> = ({ children }) => {
  const dispatch = useDispatch();
  const { isAuthenticated } = useSelector((state: RootState) => state.auth);

  // Check for token and fetch user data on mount
  useEffect(() => {
    const initializeAuth = async () => {
      const token = localStorage.getItem('token');
      if (!token) return;

      try {
        dispatch(setLoading(true));
        
        // Verify token validity
        const tokenResponse = await api.auth.verifyToken();
        if (!tokenResponse.data.valid) {
          handleLogout();
          return;
        }
        
        // Fetch user profile
        const profileResponse = await api.user.getProfile();
        dispatch(setUser({
          user: profileResponse.data.user,
          token
        }));
        
        // Fetch user's myList
        dispatch(fetchMyList());
      } catch (error: any) {
        console.error('Auth initialization error:', error);
        if (error.error?.code === 'UNAUTHORIZED') {
          handleLogout();
        } else {
          dispatch(setError(error.error?.message || 'Failed to authenticate'));
        }
      } finally {
        dispatch(setLoading(false));
      }
    };

    if (!isAuthenticated) {
      initializeAuth();
    }
  }, [dispatch, isAuthenticated]);

  const handleLogout = () => {
    localStorage.removeItem('token');
    dispatch(logout());
  };

  const value = {
    logout: handleLogout
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
};

export default AuthProvider;