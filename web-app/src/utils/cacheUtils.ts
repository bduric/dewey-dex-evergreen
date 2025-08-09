// Generate a session ID when the app starts
export const generateSessionId = (): string => {
    return `session_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  };
  
  // Check if cache is valid
  export const isCacheValid = (lastFetched: string | null, cacheExpiry: number, sessionId: string | null): boolean => {
    const currentSessionId = sessionStorage.getItem('dewey_session_id');
    
    // If session changed, cache is invalid
    if (!sessionId || sessionId !== currentSessionId) {
      return false;
    }
    
    // If no last fetched time, cache is invalid
    if (!lastFetched) {
      return false;
    }
    
    // Check if cache has expired
    const now = Date.now();
    const fetchTime = new Date(lastFetched).getTime();
    return (now - fetchTime) < cacheExpiry;
  };
  
  // Initialize session
  export const initializeSession = (): string => {
    let sessionId = sessionStorage.getItem('dewey_session_id');
    if (!sessionId) {
      sessionId = generateSessionId();
      sessionStorage.setItem('dewey_session_id', sessionId);
    }
    return sessionId;
  };
  