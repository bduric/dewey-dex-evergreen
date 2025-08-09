import React, { useState, useEffect } from 'react';
import VirtualScroller from '../ui/VirtualScroller';
import SearchResultItem from './SearchResultItem';
import SearchResultsSkeleton from './SearchResultsSkeleton';

interface SearchResult {
  id: string;
  title: string;
  authors: string[];
  coverImageUrl?: string;
  synopsis: string;
  availability: {
    isAvailable: boolean;
    holdQueueLength: number;
  };
}

interface VirtualizedSearchResultsProps {
  results: SearchResult[];
  loading?: boolean;
  error?: string | null;
  onAddToList?: (id: string) => void;
  myListIds?: string[];
  loadMore?: () => void;
  hasMore?: boolean;
}

/**
 * Virtualized search results component for efficient rendering of large result sets
 */
const VirtualizedSearchResults: React.FC<VirtualizedSearchResultsProps> = ({
  results,
  loading = false,
  error = null,
  onAddToList,
  myListIds = [],
  loadMore,
  hasMore = false
}) => {
  const [itemHeight, setItemHeight] = useState(160); // Default height
  
  // Adjust item height based on screen size
  useEffect(() => {
    const updateItemHeight = () => {
      if (window.innerWidth < 768) {
        setItemHeight(140); // Smaller height on mobile
      } else {
        setItemHeight(160); // Default height on larger screens
      }
    };
    
    updateItemHeight();
    window.addEventListener('resize', updateItemHeight);
    
    return () => {
      window.removeEventListener('resize', updateItemHeight);
    };
  }, []);
  
  if (error) {
    return (
      <div className="bg-red-900 bg-opacity-50 p-4 rounded-md">
        <p className="text-red-200">Error loading search results: {error}</p>
      </div>
    );
  }
  
  if (loading && results.length === 0) {
    return <SearchResultsSkeleton count={5} />;
  }
  
  if (results.length === 0) {
    return (
      <div className="bg-gray-800 p-8 rounded-md text-center">
        <p className="text-gray-400">No results found. Try adjusting your search terms.</p>
      </div>
    );
  }
  
  return (
    <div className="h-[calc(100vh-200px)]">
      <VirtualScroller
        items={results}
        itemHeight={itemHeight}
        overscan={3}
        loadMoreItems={loadMore}
        hasMore={hasMore}
        renderItem={(item) => (
          <div className="py-3">
            <SearchResultItem
              item={item}
              onAddToList={onAddToList}
              isInList={myListIds.includes(item.id)}
            />
          </div>
        )}
      />
      
      {loading && results.length > 0 && (
        <div className="py-4 text-center">
          <div className="inline-block h-8 w-8 animate-spin rounded-full border-4 border-solid border-red-600 border-r-transparent"></div>
          <p className="mt-2 text-gray-400">Loading more results...</p>
        </div>
      )}
    </div>
  );
};

export default VirtualizedSearchResults;