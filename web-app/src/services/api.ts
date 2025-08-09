import { ApiResponse, ErrorResponse, CatalogItem } from "../types/shared";

// API configuration
const API_BASE_URL =
  import.meta.env.VITE_API_URL || "http://localhost:3001/api";
const USE_MOCK_API = false; // Always use real PostgreSQL backend

/**
 * Detect current city ID from various sources
 * Priority: localStorage > URL hostname > subdomain > default
 */
const getCurrentCityId = (): string => {
  // 1. Check localStorage for user preference
  const storedCityId = localStorage.getItem('dewey-dex-city-id');
  if (storedCityId) return storedCityId;

  // 2. Check hostname for city-specific domains
  const hostname = window.location.hostname;
  
  // Hampton Roads area domain patterns
  if (hostname.includes('chesapeake')) return 'chesapeake-city';
  if (hostname.includes('hampton')) return 'hampton-city';
  if (hostname.includes('newport-news')) return 'newport-news-city';
  if (hostname.includes('norfolk')) return 'norfolk-city';
  if (hostname.includes('portsmouth')) return 'portsmouth-city';
  if (hostname.includes('suffolk')) return 'suffolk-city';
  if (hostname.includes('virginia-beach')) return 'virginia-beach-city';
  
  // Other city domain patterns
  if (hostname.includes('springfield')) return 'springfield-city';
  if (hostname.includes('chicago')) return 'chicago-city';
  if (hostname.includes('boston')) return 'boston-city';
  
  // 3. Check subdomain patterns (e.g., springfield.dewey-dex.com)
  const subdomain = hostname.split('.')[0];
  if (subdomain && subdomain !== 'www' && subdomain !== 'dewey-dex') {
    return `${subdomain}-city`;
  }
  
  // 4. Check URL path patterns (e.g., /library/springfield)
  const pathMatch = window.location.pathname.match(/\/library\/([^\/]+)/);
  if (pathMatch) {
    return `${pathMatch[1]}-city`;
  }
  
  // 5. Default fallback
  return 'default';
};

/**
 * Set the current city ID (for user switching between cities)
 */
export const setCityId = (cityId: string): void => {
  localStorage.setItem('dewey-dex-city-id', cityId);
  // Optionally trigger a page refresh or context update
  window.dispatchEvent(new CustomEvent('cityChanged', { detail: { cityId } }));
};

// Request options interface
export interface RequestOptions {
  method?: "GET" | "POST" | "PUT" | "DELETE" | "PATCH";
  headers?: Record<string, string>;
  params?: Record<string, string | number | boolean | undefined>;
  data?: any;
  timeout?: number;
}

/**
 * Formats URL with query parameters
 */
const formatUrl = (
  url: string,
  params?: Record<string, string | number | boolean | undefined>
): string => {
  if (!params) return url;

  const queryParams = Object.entries(params)
    .filter(([_, value]) => value !== undefined)
    .map(
      ([key, value]) =>
        `${encodeURIComponent(key)}=${encodeURIComponent(String(value))}`
    )
    .join("&");

  return queryParams
    ? `${url}${url.includes("?") ? "&" : "?"}${queryParams}`
    : url;
};

/**
 * Generic API request function using native fetch
 */
export const apiRequest = async <T>(
  endpoint: string,
  options: RequestOptions = {}
): Promise<ApiResponse<T>> => {
  // Always use real backend API for chatbot/conversation endpoints
  if (
    endpoint.startsWith("/conversation") ||
    endpoint.startsWith("/chatbot") ||
    endpoint.startsWith("/ai") ||
    endpoint === "/search/conversation" || // <-- ensure /search/conversation always uses backend
    endpoint.startsWith("/search/conversation/") ||
    endpoint === "/search/refine"
  ) {
    // Forward to backend regardless of USE_MOCK_API
    const url = `${API_BASE_URL}${endpoint}`;
    
    // Add city context to chatbot requests too
    const cityId = getCurrentCityId();
    
    const fetchOptions: RequestInit = {
      method: options.method || "GET",
      headers: {
        "Content-Type": "application/json",
        "X-City-ID": cityId,
        ...(options.headers || {}),
      },
      body: options.data ? JSON.stringify(options.data) : undefined,
    };
    try {
      const response = await fetch(url, fetchOptions);
      const data = await response.json();
      console.log('Chatbot API response:', data); // Add this line
      if (!response.ok) throw data;
      return data;
    } catch (error) {
      return Promise.reject(error);
    }
  }

  // All requests now go to the real PostgreSQL backend

  // Real API implementation
  const {
    method = "GET",
    headers = {},
    params,
    data,
    timeout = 10000, // 10 second default timeout
  } = options;

  // Add auth token to headers if available
  const token = localStorage.getItem("token");
  const authHeaders = token ? { Authorization: `Bearer ${token}` } : {};

  // Add city context to headers
  const cityId = getCurrentCityId();
  const cityHeaders = { 'X-City-ID': cityId };

  // Prepare request URL and options
  const url = formatUrl(`${API_BASE_URL}${endpoint}`, params);

  // Prepare fetch options
  const fetchOptions: RequestInit = {
    method,
    headers: {
      "Content-Type": "application/json",
      ...authHeaders,
      ...cityHeaders,
      ...headers,
    },
    credentials: "include", // Include cookies for CSRF protection
  };

  // Add request body for non-GET requests
  if (data && method !== "GET") {
    fetchOptions.body = JSON.stringify(data);
  }

  try {
    // Create abort controller for timeout
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeout);
    fetchOptions.signal = controller.signal;

    // Execute fetch request
    const response = await fetch(url, fetchOptions);
    clearTimeout(timeoutId);

    // Handle 401 Unauthorized globally
    if (response.status === 401) {
      // Only redirect if NOT on /auth/login (i.e., protected endpoints)
      if (!endpoint.startsWith("/auth/login")) {
        localStorage.removeItem("token");
        window.location.href = "/login";
      }
      // For login attempts, just throw error so form can handle it
      throw new Error("Unauthorized");
    }

    // Handle 429 Rate Limiting
    if (response.status === 429) {
      console.warn(`Rate limit exceeded for ${endpoint}. Retrying after delay...`);
      // Add a small delay before throwing error to help with rate limiting
      await new Promise(resolve => setTimeout(resolve, 1000));
    }

    // Parse response
    const responseData = await response.json();

    // Handle error responses
    if (!response.ok) {
      const errorResponse = responseData as ErrorResponse;
      throw errorResponse;
    }

    return responseData as ApiResponse<T>;
  } catch (error: any) {
    // Handle AbortController timeout
    if (error.name === "AbortError") {
      throw {
        error: {
          code: "TIMEOUT_ERROR",
          message: "Request timed out",
          details: { endpoint },
        },
        timestamp: new Date().toISOString(),
        requestId: "timeout",
      } as ErrorResponse;
    }

    // Handle network errors
    if (error instanceof TypeError && error.message.includes("NetworkError")) {
      throw {
        error: {
          code: "NETWORK_ERROR",
          message: "Network error occurred",
          details: { endpoint },
        },
        timestamp: new Date().toISOString(),
        requestId: "network",
      } as ErrorResponse;
    }

    // Re-throw API errors or already formatted errors
    throw error;
  }
};

// City management utilities
export const cityUtils = {
  getCurrentCityId,
  setCityId,
  
  /**
   * Get available cities (this would come from your backend in a real app)
   */
  getAvailableCities: () => [
    { id: 'default', name: 'Demo Library', domain: 'localhost' },
    // Hampton Roads Area Libraries
    { id: 'chesapeake-city', name: 'Chesapeake Public Library', domain: 'chesapeake.dewey-dex.com' },
    { id: 'hampton-city', name: 'Hampton Public Library', domain: 'hampton.dewey-dex.com' },
    { id: 'newport-news-city', name: 'Newport News Public Library', domain: 'newport-news.dewey-dex.com' },
    { id: 'norfolk-city', name: 'Norfolk Public Library', domain: 'norfolk.dewey-dex.com' },
    { id: 'portsmouth-city', name: 'Portsmouth Public Library', domain: 'portsmouth.dewey-dex.com' },
    { id: 'suffolk-city', name: 'Suffolk Public Library', domain: 'suffolk.dewey-dex.com' },
    { id: 'virginia-beach-city', name: 'Virginia Beach Public Library', domain: 'virginia-beach.dewey-dex.com' },
    // Other Demo Cities
    { id: 'springfield-city', name: 'Springfield Public Library', domain: 'springfield.dewey-dex.com' },
    { id: 'chicago-city', name: 'Chicago Public Library', domain: 'chicago.dewey-dex.com' },
    { id: 'boston-city', name: 'Boston Public Library', domain: 'boston.dewey-dex.com' }
  ],
  
  /**
   * Switch to a different city
   */
  switchCity: (cityId: string) => {
    setCityId(cityId);
    // Optionally redirect or refresh to apply changes
    window.location.reload();
  }
};

// API service with common endpoints
export const api = {
  // Auth endpoints
  auth: {
    login: (email: string, password: string) =>
      apiRequest<any>("/auth/login", {
        method: "POST",
        data: { email, password },
      }),
    register: (data: {
      email: string;
      password: string;
      libraryCardId: string;
      name: string;
    }) =>
      apiRequest<any>("/auth/register", {
        method: "POST",
        data,
      }),
    resetPassword: (email: string) =>
      apiRequest<void>("/auth/reset-password", {
        method: "POST",
        data: { email },
      }),
    verifyToken: () =>
      apiRequest<{ valid: boolean }>("/auth/verify-token", {
        method: "GET",
      }),
  },

  // Catalog endpoints
  catalog: {
    search: (query: string, options = {}) =>
      apiRequest<any>("/catalog/search", {
        method: "GET",
        params: { query, ...options },
      }),
    getItem: (id: string) =>
      apiRequest<any>(`/catalog/items/${id}`, {
        method: "GET",
      }),
    getNewArrivals: (limit: number = 20) =>
      apiRequest<any>("/catalog/new-arrivals", {
        method: "GET",
        params: { limit },
      }),
    getCategories: () =>
      apiRequest<{ categories: string[] }>("/catalog/categories", {
        method: "GET",
      }),
    borrow: (id: string) =>
      apiRequest<{ success: boolean }>(`/catalog/borrow/${id}`, {
        method: "POST",
      }),
    placeHold: (id: string) =>
      apiRequest<{ success: boolean; position: number }>(
        `/users/holds`,
        {
          method: "POST",
          body: JSON.stringify({ catalogItemId: id }),
        }
      ),
  },

  // User endpoints
  user: {
    getProfile: () =>
      apiRequest<any>("/users/profile", {
        method: "GET",
      }),
    updateProfile: (data: {
      name?: string;
      email?: string;
      interests?: string[];
    }) =>
      apiRequest<any>("/users/profile", {
        method: "PUT",
        data,
      }),
    setInterests: (interests: string[]) =>
      apiRequest<any>("/users/interests", {
        method: "PUT",
        data: { interests },
      }),
    getMyList: () =>
      apiRequest<any>("/users/my-list", {
        method: "GET",
      }),
    addToMyList: (itemId: string) =>
      apiRequest<any>("/users/my-list", {
        method: "POST",
        data: { itemId },
      }),
    removeFromMyList: (itemId: string) =>
      apiRequest<void>(`/users/my-list/${itemId}`, {
        method: "DELETE",
      }),
    clearMyList: () =>
      apiRequest<{ success: boolean }>("/users/my-list/clear", {
        method: "DELETE",
      }),
    getBorrowedItems: (status?: string) =>
      apiRequest<any>("/users/borrowed-items", {
        method: "GET",
        params: status ? { status } : undefined,
      }),
    renewItem: (id: string, additionalDays?: number) =>
      apiRequest<any>(`/users/borrowed-items/${id}/renew`, {
        method: "POST",
        data: additionalDays ? { additionalDays } : undefined,
      }),
    returnItem: (id: string) =>
      apiRequest<any>(`/users/borrowed-items/${id}/return`, {
        method: "POST",
      }),
    getBorrowingStats: () =>
      apiRequest<any>("/users/borrowing-stats", {
        method: "GET",
      }),
    getHolds: (status?: string) =>
      apiRequest<any>("/users/holds", {
        method: "GET",
        params: status ? { status } : undefined,
      }),
    placeHold: (catalogItemId: string) =>
      apiRequest<any>("/users/holds", {
        method: "POST",
        data: { catalogItemId },
      }),
    cancelHold: (holdId: string) =>
      apiRequest<any>(`/users/holds/${holdId}`, {
        method: "DELETE",
      }),
    getHoldStats: () =>
      apiRequest<any>("/users/hold-stats", {
        method: "GET",
      }),
  },

  // Recommendations endpoints
  recommendations: {
    getForYou: () =>
      apiRequest<any>("/recommendations/for-you", {
        method: "GET",
      }),
    getSimilar: (itemId: string) =>
      apiRequest<any>(`/recommendations/similar/${itemId}`, {
        method: "GET",
      }),
    getTopTitles: (limit: number = 20) =>
      apiRequest<any>("/recommendations/top-titles", {
        method: "GET",
        params: { limit },
      }),
    getByCategory: (category: string, limit: number = 20, offset: number = 0) =>
      apiRequest<any>(`/recommendations/by-category/${category}`, {
        method: "GET",
        params: { limit, offset },
      }),
    getTrending: (options = {}) =>
      apiRequest<any>("/recommendations/trending", {
        method: "GET",
        params: options,
      }),
  },

  // Search endpoints
  search: {
    conversation: (message: string, sessionId?: string) =>
      apiRequest<any>("/search/conversation", {
        method: "POST",
        data: { message, sessionId },
      }),
    getConversation: (sessionId: string) =>
      apiRequest<any>(`/search/conversation/${sessionId}`, {
        method: "GET",
      }),
    refine: (sessionId: string, refinement: string) =>
      apiRequest<any>("/search/refine", {
        method: "POST",
        data: { sessionId, refinement },
      }),
    // Smart search endpoints
    autocomplete: (query: string, limit?: number) =>
      apiRequest<{ titles: string[]; authors: string[]; categories: string[] }>("/search/autocomplete", {
        method: "GET",
        params: { q: query, limit },
      }),
    typoCorrection: (query: string) =>
      apiRequest<{ originalQuery: string; correctedQuery?: string; suggestions: string[]; confidence: number }>("/search/typo-correction", {
        method: "GET",
        params: { q: query },
      }),
    popular: (limit?: number) =>
      apiRequest<{ searches: string[] }>("/search/popular", {
        method: "GET",
        params: { limit },
      }),
    smart: (options: {
      query: string;
      limit?: number;
      offset?: number;
      filters?: any;
      userId?: string;
      enableTypoCorrection?: boolean;
      enableAnalytics?: boolean;
    }) =>
      apiRequest<any>("/search/smart", {
        method: "POST",
        data: options,
      }),
  },

  // Family endpoints
  family: {
    linkMinor: (minorLibraryCardId: string) =>
      apiRequest<any>("/family/link-minor", {
        method: "POST",
        data: { minorLibraryCardId },
      }),
    getAccounts: () =>
      apiRequest<any>("/family/accounts", {
        method: "GET",
      }),
    getActivity: () =>
      apiRequest<any>("/family/activity", {
        method: "GET",
      }),
    unlinkMinor: (minorId: string) =>
      apiRequest<void>(`/family/unlink/${minorId}`, {
        method: "DELETE",
      }),
  },
};