import React, { useState } from 'react';
import { CatalogItem } from '../../types/shared';
import LazyImage from '../ui/LazyImage';
import LoadingSpinner from '../ui/LoadingSpinner';
import ItemDropdown from '../ui/ItemDropdown';
import BackToTop from '../ui/BackToTop';

interface SearchResultsViewProps {
  query: string;
  results: CatalogItem[];
  loading: boolean;
  error: string | null;
  onClear: () => void;
}

const SearchResultsView: React.FC<SearchResultsViewProps> = ({ 
  query, 
  results, 
  loading, 
  error, 
  onClear 
}) => {
  const [selectedItem, setSelectedItem] = useState<CatalogItem | null>(null);
  const [dropdownPosition, setDropdownPosition] = useState({ top: 0, left: 0 });

  const handleItemClick = (event: React.MouseEvent, item: CatalogItem) => {
    event.preventDefault();
    const rect = event.currentTarget.getBoundingClientRect();
    setDropdownPosition({
      top: rect.top + window.scrollY,
      left: rect.left + window.scrollX
    });
    setSelectedItem(item);
  };

  const closeDropdown = () => {
    setSelectedItem(null);
  };

  return (
    <div className="min-h-screen">
      {/* Header */}
      <div className="mb-8">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-4">
            <h1 className="text-3xl font-bold text-white">Search Results</h1>
            {!loading && !error && (
              <span className="text-gray-400">
                ({results.length} result{results.length !== 1 ? 's' : ''} for "{query}")
              </span>
            )}
          </div>
          <button
            onClick={onClear}
            className="px-4 py-2 bg-gray-700 hover:bg-gray-600 text-white rounded-lg transition-colors"
          >
            Clear Search
          </button>
        </div>
      </div>

      {/* Content */}
      <div>
        {loading ? (
          <div className="flex justify-center items-center py-20">
            <LoadingSpinner />
            <span className="ml-3 text-gray-400">Searching catalog...</span>
          </div>
        ) : error ? (
          <div className="text-center py-20">
            <div className="text-6xl mb-4">🔍</div>
            <h2 className="text-2xl font-bold mb-4">Search Error</h2>
            <p className="text-gray-400 mb-6">{error}</p>
            <button
              onClick={onClear}
              className="bg-red-600 hover:bg-red-700 text-white px-6 py-3 rounded-lg transition-colors"
            >
              Clear Search & Browse Recommendations
            </button>
          </div>
        ) : results.length === 0 ? (
          <div className="text-center py-20">
            <div className="text-6xl mb-4">📚</div>
            <h2 className="text-2xl font-bold mb-4">No results found</h2>
            <p className="text-gray-400 mb-6">
              No results found for "{query}". Try different keywords or browse our recommendations.
            </p>
            <button
              onClick={onClear}
              className="bg-red-600 hover:bg-red-700 text-white px-6 py-3 rounded-lg transition-colors"
            >
              Clear Search & Browse Recommendations
            </button>
          </div>
        ) : (
          <>
            {/* Results Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-6">
              {results.map((item) => (
                <div key={item.id} className="group cursor-pointer">
                  <button
                    onClick={(e) => handleItemClick(e, item)}
                    className="block w-full transition-transform duration-300 transform hover:scale-105 focus:scale-105 focus:outline-none focus:ring-2 focus:ring-red-500"
                    aria-label={`View details for ${item.title}`}
                  >
                    <div className="relative aspect-[3/4] rounded-md overflow-hidden mb-3">
                      <LazyImage
                        src={item.coverImageUrl}
                        alt={`Cover for ${item.title}`}
                        className="absolute inset-0 w-full h-full object-cover"
                      />
                      
                      {/* Availability indicator */}
                      <div className="absolute top-2 right-2">
                        <span
                          className={`w-3 h-3 rounded-full block ${
                            item.availability.isAvailable ? 'bg-green-500' : 'bg-red-500'
                          }`}
                          title={
                            item.availability.isAvailable
                              ? `${item.availability.availableCopies || 1} available`
                              : item.availability.holdQueueLength > 0
                              ? `${item.availability.holdQueueLength} holds`
                              : 'Unavailable'
                          }
                        />
                      </div>

                      {/* Hover overlay */}
                      <div className="absolute inset-0 bg-gradient-to-t from-black via-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex flex-col justify-end p-3">
                        <h3 className="text-white font-bold text-sm truncate">{item.title}</h3>
                        <p className="text-gray-300 text-xs truncate">{item.authors.join(', ')}</p>
                        
                        {/* Rating if available */}
                        {item.rating && (
                          <div className="mt-1 flex items-center">
                            <div className="flex">
                              {[...Array(5)].map((_, i) => (
                                <svg
                                  key={i}
                                  className={`w-3 h-3 ${
                                    i < Math.floor(item.rating || 0)
                                      ? 'text-yellow-400'
                                      : 'text-gray-600'
                                  }`}
                                  fill="currentColor"
                                  viewBox="0 0 20 20"
                                >
                                  <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
                                </svg>
                              ))}
                            </div>
                            <span className="text-xs text-gray-300 ml-1">
                              {typeof item.rating === 'number' ? item.rating.toFixed(1) : item.rating}
                            </span>
                          </div>
                        )}
                      </div>
                    </div>
                  </button>
                  
                  {/* Title and author below image */}
                  <div className="text-center">
                    <h3 className="text-white font-medium text-sm truncate mb-1">{item.title}</h3>
                    <p className="text-gray-400 text-xs truncate">{item.authors.join(', ')}</p>
                  </div>
                </div>
              ))}
            </div>

            {/* End message */}
            <div className="text-center mt-12 py-8 border-t border-gray-800">
              <p className="text-gray-400">
                Showing all {results.length} result{results.length !== 1 ? 's' : ''} for "{query}"
              </p>
            </div>
          </>
        )}
      </div>

      {/* Item dropdown modal */}
      {selectedItem && (
        <ItemDropdown
          item={selectedItem}
          isOpen={!!selectedItem}
          onClose={closeDropdown}
          position={dropdownPosition}
        />
      )}
      
      {/* Back to Top Button */}
      <BackToTop />
    </div>
  );
};

export default SearchResultsView;