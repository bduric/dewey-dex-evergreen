import { useState, useCallback } from 'react';

interface ApiState<T> {
  data: T | null;
  loading: boolean;
  error: Error | null;
  retryCount: number;
}

interface UseApiStateOptions {
  initialLoading?: boolean;
  maxRetries?: number;
}

/**
 * Custom hook for managing API request states including loading, error, and retry logic
 */
function useApiState<T>(options: UseApiStateOptions = {}) {
  const { initialLoading = false, maxRetries = 3 } = options;
  
  const [state, setState] = useState<ApiState<T>>({
    data: null,
    loading: initialLoading,
    error: null,
    retryCount: 0,
  });

  /**
   * Start loading state
   */
  const setLoading = useCallback(() => {
    setState(prev => ({
      ...prev,
      loading: true,
      error: null,
    }));
  }, []);

  /**
   * Set successful data response
   */
  const setData = useCallback((data: T) => {
    setState({
      data,
      loading: false,
      error: null,
      retryCount: 0, // Reset retry count on success
    });
  }, []);

  /**
   * Set error state
   */
  const setError = useCallback((error: Error) => {
    setState(prev => ({
      ...prev,
      loading: false,
      error,
    }));
  }, []);

  /**
   * Increment retry count
   */
  const incrementRetry = useCallback(() => {
    setState(prev => ({
      ...prev,
      retryCount: prev.retryCount + 1,
    }));
    
    return state.retryCount < maxRetries;
  }, [state.retryCount, maxRetries]);

  /**
   * Reset state
   */
  const reset = useCallback(() => {
    setState({
      data: null,
      loading: false,
      error: null,
      retryCount: 0,
    });
  }, []);

  /**
   * Execute an API call with automatic loading state management
   */
  const executeApiCall = useCallback(async <R>(
    apiCall: () => Promise<R>,
    onSuccess?: (data: R) => void,
    onError?: (error: Error) => void
  ): Promise<R | null> => {
    setLoading();
    
    try {
      const result = await apiCall();
      setData(result as unknown as T);
      onSuccess?.(result);
      return result;
    } catch (error) {
      const errorObj = error instanceof Error ? error : new Error(String(error));
      setError(errorObj);
      onError?.(errorObj);
      return null;
    }
  }, [setLoading, setData, setError]);

  return {
    ...state,
    setLoading,
    setData,
    setError,
    incrementRetry,
    reset,
    executeApiCall,
    canRetry: state.retryCount < maxRetries,
  };
}

export default useApiState;