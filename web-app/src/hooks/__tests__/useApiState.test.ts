import { renderHook, act } from '@testing-library/react-hooks';
import useApiState from '../useApiState';

describe('useApiState', () => {
  test('should initialize with default values', () => {
    const { result } = renderHook(() => useApiState());
    
    expect(result.current.data).toBeNull();
    expect(result.current.loading).toBe(false);
    expect(result.current.error).toBeNull();
    expect(result.current.retryCount).toBe(0);
  });
  
  test('should initialize with loading state when initialLoading is true', () => {
    const { result } = renderHook(() => useApiState({ initialLoading: true }));
    
    expect(result.current.loading).toBe(true);
  });
  
  test('should set loading state', () => {
    const { result } = renderHook(() => useApiState());
    
    act(() => {
      result.current.setLoading();
    });
    
    expect(result.current.loading).toBe(true);
    expect(result.current.error).toBeNull();
  });
  
  test('should set data and reset loading and error states', () => {
    const { result } = renderHook(() => useApiState<string>());
    const testData = 'test data';
    
    act(() => {
      result.current.setLoading();
    });
    
    expect(result.current.loading).toBe(true);
    
    act(() => {
      result.current.setData(testData);
    });
    
    expect(result.current.data).toBe(testData);
    expect(result.current.loading).toBe(false);
    expect(result.current.error).toBeNull();
    expect(result.current.retryCount).toBe(0);
  });
  
  test('should set error and reset loading state', () => {
    const { result } = renderHook(() => useApiState());
    const testError = new Error('test error');
    
    act(() => {
      result.current.setLoading();
    });
    
    expect(result.current.loading).toBe(true);
    
    act(() => {
      result.current.setError(testError);
    });
    
    expect(result.current.error).toBe(testError);
    expect(result.current.loading).toBe(false);
  });
  
  test('should increment retry count', () => {
    const { result } = renderHook(() => useApiState());
    
    act(() => {
      result.current.incrementRetry();
    });
    
    expect(result.current.retryCount).toBe(1);
    
    act(() => {
      result.current.incrementRetry();
    });
    
    expect(result.current.retryCount).toBe(2);
  });
  
  test('should reset state', () => {
    const { result } = renderHook(() => useApiState<string>());
    
    act(() => {
      result.current.setData('test data');
      result.current.reset();
    });
    
    expect(result.current.data).toBeNull();
    expect(result.current.loading).toBe(false);
    expect(result.current.error).toBeNull();
    expect(result.current.retryCount).toBe(0);
  });
  
  test('should execute API call successfully', async () => {
    const { result, waitForNextUpdate } = renderHook(() => useApiState<string>());
    const mockApiCall = jest.fn().mockResolvedValue('test data');
    const onSuccess = jest.fn();
    
    act(() => {
      result.current.executeApiCall(mockApiCall, onSuccess);
    });
    
    expect(result.current.loading).toBe(true);
    
    await waitForNextUpdate();
    
    expect(mockApiCall).toHaveBeenCalledTimes(1);
    expect(onSuccess).toHaveBeenCalledWith('test data');
    expect(result.current.data).toBe('test data');
    expect(result.current.loading).toBe(false);
    expect(result.current.error).toBeNull();
  });
  
  test('should handle API call error', async () => {
    const { result, waitForNextUpdate } = renderHook(() => useApiState());
    const testError = new Error('test error');
    const mockApiCall = jest.fn().mockRejectedValue(testError);
    const onError = jest.fn();
    
    act(() => {
      result.current.executeApiCall(mockApiCall, undefined, onError);
    });
    
    expect(result.current.loading).toBe(true);
    
    await waitForNextUpdate();
    
    expect(mockApiCall).toHaveBeenCalledTimes(1);
    expect(onError).toHaveBeenCalledWith(testError);
    expect(result.current.loading).toBe(false);
    expect(result.current.error).toBe(testError);
  });
  
  test('should respect maxRetries limit', () => {
    const { result } = renderHook(() => useApiState({ maxRetries: 2 }));
    
    expect(result.current.canRetry).toBe(true);
    
    act(() => {
      result.current.incrementRetry();
    });
    
    expect(result.current.canRetry).toBe(true);
    
    act(() => {
      result.current.incrementRetry();
    });
    
    expect(result.current.canRetry).toBe(false);
  });
});