import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useDebounce } from '../../hooks/useDebounce';
import { api } from '../../services/api';

// Helper functions for search history
const getSearchHistory = (): string[] => {
  try {
    const history = localStorage.getItem('searchHistory');
    return history ? JSON.parse(history) : [];
  } catch {
    return [];
  }
};

const saveToSearchHistory = (query: string): void => {
  try {
    const history = getSearchHistory();
    const updatedHistory = [query, ...history.filter(item => item !== query)].slice(0, 10);
    localStorage.setItem('searchHistory', JSON.stringify(updatedHistory));
  } catch {
    // Silently fail if localStorage is not available
  }
};

const clearSearchHistory = (): void => {
  try {
    localStorage.removeItem('searchHistory');
  } catch {
    // Silently fail if localStorage is not available
  }
};

interface AutoCompleteSuggestions {
  titles: string[];
  authors: string[];
  categories: string[];
}

interface SmartSearchBarProps {
  className?: string;
  placeholder?: string;
  onSearch?: (query: string) => void;
  onClear?: () => void;
  initialValue?: string;
  enableSmartFeatures?: boolean;
}

const SmartSearchBar: React.FC<SmartSearchBarProps> = ({ 
  className = '', 
  placeholder = 'Search for books, authors, or genres...',
  onSearch,
  onClear,
  initialValue = '',
  enableSmartFeatures = true
}) => {
  const [query, setQuery] = useState(initialValue);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [searchHistory, setSearchHistory] = useState<string[]>([]);
  const [catalogSuggestions, setCatalogSuggestions] = useState<AutoCompleteSuggestions>({
    titles: [],
    authors: [],
    categories: []
  });
  const [selectedSuggestionIndex, setSelectedSuggestionIndex] = useState(-1);
  const [loading, setLoading] = useState(false);
  const [typoCorrection, setTypoCorrection] = useState<string | null>(null);
  
  const navigate = useNavigate();
  const inputRef = useRef<HTMLInputElement>(null);
  const suggestionsRef = useRef<HTMLDivElement>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  
  // Debounce the query input for better performance - increased to 500ms to reduce API calls
  const debouncedQuery = useDebounce(query, 500);

  // Load search history on component mount
  useEffect(() => {
    setSearchHistory(getSearchHistory());
  }, []);

  // Sync input with initialValue when it changes
  useEffect(() => {
    setQuery(initialValue);
  }, [initialValue]);

  // Fetch catalog-based suggestions when query changes - increased minimum length to 3
  useEffect(() => {
    if (enableSmartFeatures && debouncedQuery.length >= 3) {
      fetchCatalogSuggestions(debouncedQuery);
    } else {
      setCatalogSuggestions({ titles: [], authors: [], categories: [] });
      setTypoCorrection(null);
    }
  }, [debouncedQuery, enableSmartFeatures]);

  // Handle clicks outside to close suggestions
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        suggestionsRef.current &&
        !suggestionsRef.current.contains(event.target as Node) &&
        inputRef.current &&
        !inputRef.current.contains(event.target as Node)
      ) {
        setShowSuggestions(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const fetchCatalogSuggestions = async (searchQuery: string) => {
    if (!searchQuery.trim()) return;
    
    // Cancel previous request if it exists
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
    
    // Create new abort controller for this request
    abortControllerRef.current = new AbortController();
    
    setLoading(true);
    try {
      // Make API calls sequentially to avoid rate limiting
      const autoCompleteResponse = await api.search.autocomplete(searchQuery, 10).catch(() => null);
      
      if (autoCompleteResponse?.data) {
        setCatalogSuggestions(autoCompleteResponse.data);
      }

      // Only fetch typo correction if autocomplete didn't return good results
      if (!autoCompleteResponse?.data || 
          (autoCompleteResponse.data.titles.length === 0 && 
           autoCompleteResponse.data.authors.length === 0 && 
           autoCompleteResponse.data.categories.length === 0)) {
        
        const typoResponse = await api.search.typoCorrection(searchQuery).catch(() => null);
        
        if (typoResponse?.data) {
          const correction = typoResponse.data;
          if (correction.correctedQuery && correction.confidence > 0.7) {
            setTypoCorrection(correction);
          }
        }
      }
    } catch (error) {
      console.error('Error fetching smart suggestions:', error);
      // Reset suggestions on error to prevent stale data
      setCatalogSuggestions({ titles: [], authors: [], categories: [] });
      setTypoCorrection(null);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    if (query.trim()) {
      const trimmedQuery = query.trim();
      saveToSearchHistory(trimmedQuery);
      setSearchHistory(getSearchHistory());
      setShowSuggestions(false);
      
      if (onSearch) {
        onSearch(trimmedQuery);
      } else {
        navigate(`/catalog?search=${encodeURIComponent(trimmedQuery)}`);
      }
    }
  };

  const handleInputFocus = () => {
    setShowSuggestions(true);
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setQuery(e.target.value);
    setShowSuggestions(true);
    setSelectedSuggestionIndex(-1);
    setTypoCorrection(null);
  };

  const handleSuggestionClick = (suggestion: string) => {
    setQuery(suggestion);
    setShowSuggestions(false);
    setSelectedSuggestionIndex(-1);
    inputRef.current?.focus();
    
    // Automatically trigger search when suggestion is selected
    saveToSearchHistory(suggestion);
    setSearchHistory(getSearchHistory());
    
    if (onSearch) {
      onSearch(suggestion);
    } else {
      navigate(`/catalog?search=${encodeURIComponent(suggestion)}`);
    }
  };

  const handleTypoCorrectionClick = () => {
    if (typoCorrection) {
      setQuery(typoCorrection);
      setTypoCorrection(null);
      handleSuggestionClick(typoCorrection);
    }
  };

  const handleClearHistory = () => {
    clearSearchHistory();
    setSearchHistory([]);
  };

  const handleClearInput = () => {
    setQuery('');
    setShowSuggestions(false);
    setCatalogSuggestions({ titles: [], authors: [], categories: [] });
    setTypoCorrection(null);
    if (onClear) {
      onClear();
    } else if (onSearch) {
      onSearch('');
    }
  };

  // Combine all suggestions for keyboard navigation
  const allSuggestions = [
    ...searchHistory.filter(item => 
      debouncedQuery.length === 0 || item.toLowerCase().includes(debouncedQuery.toLowerCase())
    ),
    ...catalogSuggestions.titles,
    ...catalogSuggestions.authors,
    ...catalogSuggestions.categories
  ];

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!showSuggestions || allSuggestions.length === 0) return;

    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault();
        setSelectedSuggestionIndex(prev => 
          prev < allSuggestions.length - 1 ? prev + 1 : 0
        );
        break;
      case 'ArrowUp':
        e.preventDefault();
        setSelectedSuggestionIndex(prev => 
          prev > 0 ? prev - 1 : allSuggestions.length - 1
        );
        break;
      case 'Enter':
        if (selectedSuggestionIndex >= 0 && allSuggestions[selectedSuggestionIndex]) {
          e.preventDefault();
          handleSuggestionClick(allSuggestions[selectedSuggestionIndex]);
        }
        break;
      case 'Escape':
        setShowSuggestions(false);
        setSelectedSuggestionIndex(-1);
        break;
    }
  };

  const shouldShowSuggestions = showSuggestions && (
    searchHistory.length > 0 || 
    catalogSuggestions.titles.length > 0 ||
    catalogSuggestions.authors.length > 0 ||
    catalogSuggestions.categories.length > 0 ||
    typoCorrection ||
    debouncedQuery.length === 0
  );

  return (
    <div className={`relative ${className}`}>
      <form onSubmit={handleSubmit} className="relative">
        <div className="relative">
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={handleInputChange}
            onFocus={handleInputFocus}
            onKeyDown={handleKeyDown}
            placeholder={placeholder}
            className="w-full bg-gray-800 text-white rounded-full py-2 pl-10 pr-4 focus:outline-none focus:ring-2 focus:ring-red-600"
            aria-label="Search"
            aria-expanded={shouldShowSuggestions}
            aria-haspopup="listbox"
            autoComplete="off"
          />
          <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
            <svg 
              xmlns="http://www.w3.org/2000/svg" 
              className="h-5 w-5 text-gray-400" 
              fill="none" 
              viewBox="0 0 24 24" 
              stroke="currentColor"
            >
              <path 
                strokeLinecap="round" 
                strokeLinejoin="round" 
                strokeWidth={2} 
                d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" 
              />
            </svg>
          </div>
          {loading && (
            <div className="absolute inset-y-0 right-10 flex items-center">
              <div className="animate-spin h-4 w-4 border-2 border-red-600 border-t-transparent rounded-full"></div>
            </div>
          )}
          {query && (
            <button
              type="button"
              onClick={handleClearInput}
              className="absolute inset-y-0 right-0 pr-3 flex items-center text-gray-400 hover:text-white"
              aria-label="Clear search"
            >
              <svg 
                xmlns="http://www.w3.org/2000/svg" 
                className="h-5 w-5" 
                fill="none" 
                viewBox="0 0 24 24" 
                stroke="currentColor"
              >
                <path 
                  strokeLinecap="round" 
                  strokeLinejoin="round" 
                  strokeWidth={2} 
                  d="M6 18L18 6M6 6l12 12" 
                />
              </svg>
            </button>
          )}
        </div>
      </form>

      {/* Smart Search Suggestions Dropdown */}
      {shouldShowSuggestions && (
        <div 
          ref={suggestionsRef}
          className="absolute top-full left-0 right-0 bg-gray-800 rounded-lg shadow-lg border border-gray-600 mt-2 max-h-80 overflow-y-auto z-50"
        >
          {/* Typo Correction */}
          {typoCorrection && (
            <div className="p-2 border-b border-gray-600">
              <div className="px-2 py-1 text-sm text-gray-400">
                Did you mean:
              </div>
              <button
                onClick={handleTypoCorrectionClick}
                className="w-full text-left px-3 py-2 rounded text-yellow-300 text-sm hover:bg-gray-700 flex items-center"
              >
                <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                {typoCorrection}
              </button>
            </div>
          )}

          {/* Recent Searches */}
          {searchHistory.length > 0 && (
            <div className="p-2">
              <div className="flex items-center justify-between px-2 py-1 text-sm text-gray-400">
                <div className="flex items-center">
                  <svg className="w-4 h-4 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                  Recent Searches
                </div>
                <button
                  onClick={handleClearHistory}
                  className="text-red-400 hover:text-red-300 text-xs"
                  aria-label="Clear search history"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>
              {searchHistory.slice(0, 3).map((item, index) => (
                <button
                  key={`history-${index}`}
                  onClick={() => handleSuggestionClick(item)}
                  className="w-full text-left px-3 py-2 rounded text-white text-sm hover:bg-gray-700"
                >
                  {item}
                </button>
              ))}
            </div>
          )}
          
          {/* Book Titles */}
          {catalogSuggestions.titles.length > 0 && (
            <div className="p-2">
              <div className="flex items-center px-2 py-1 text-sm text-gray-400">
                <svg className="w-4 h-4 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.746 0 3.332.477 4.5 1.253v13C19.832 18.477 18.246 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
                </svg>
                Book Titles
              </div>
              {catalogSuggestions.titles.slice(0, 3).map((title, index) => (
                <button
                  key={`title-${index}`}
                  onClick={() => handleSuggestionClick(title)}
                  className="w-full text-left px-3 py-2 rounded text-blue-300 text-sm hover:bg-gray-700"
                >
                  {title}
                </button>
              ))}
            </div>
          )}

          {/* Authors */}
          {catalogSuggestions.authors.length > 0 && (
            <div className="p-2">
              <div className="flex items-center px-2 py-1 text-sm text-gray-400">
                <svg className="w-4 h-4 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                </svg>
                Authors
              </div>
              {catalogSuggestions.authors.slice(0, 3).map((author, index) => (
                <button
                  key={`author-${index}`}
                  onClick={() => handleSuggestionClick(author)}
                  className="w-full text-left px-3 py-2 rounded text-green-300 text-sm hover:bg-gray-700"
                >
                  {author}
                </button>
              ))}
            </div>
          )}

          {/* Categories */}
          {catalogSuggestions.categories.length > 0 && (
            <div className="p-2">
              <div className="flex items-center px-2 py-1 text-sm text-gray-400">
                <svg className="w-4 h-4 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7A1.994 1.994 0 013 12V7a4 4 0 014-4z" />
                </svg>
                Categories
              </div>
              {catalogSuggestions.categories.slice(0, 3).map((category, index) => (
                <button
                  key={`category-${index}`}
                  onClick={() => handleSuggestionClick(category)}
                  className="w-full text-left px-3 py-2 rounded text-purple-300 text-sm hover:bg-gray-700"
                >
                  {category}
                </button>
              ))}
            </div>
          )}
          
          {/* No suggestions message */}
          {debouncedQuery.length > 0 && 
           !typoCorrection &&
           catalogSuggestions.titles.length === 0 && 
           catalogSuggestions.authors.length === 0 && 
           catalogSuggestions.categories.length === 0 && (
            <div className="p-4 text-center text-gray-400 text-sm">
              No matching suggestions found
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default SmartSearchBar;