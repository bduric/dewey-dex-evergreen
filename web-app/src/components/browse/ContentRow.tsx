import React, { useRef, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { CatalogItem } from '../../types/shared';
import LazyImage from '../ui/LazyImage';
import ContentRowSkeleton from '../ui/ContentRowSkeleton';
import ItemDropdown from '../ui/ItemDropdown';
import { fetchCatalogItem, setSelectedItem } from '../../store/slices/catalogSlice';
import { RootState } from '../../store';

interface ContentRowProps {
  title: string;
  items: CatalogItem[];
  loading?: boolean;
  error?: string | null;
  showTitle?: boolean;
}

const ContentRow: React.FC<ContentRowProps> = ({ title, items, loading = false, error = null, showTitle = true }) => {
  // Defensive programming: ensure items is always an array
  const safeItems = Array.isArray(items) ? items : [];
  
  // Debug logging to understand what's being passed
  if (!Array.isArray(items)) {
    console.warn(`ContentRow "${title}" received non-array items:`, items);
  }
  const rowRef = useRef<HTMLDivElement>(null);
  const [dropdownPosition, setDropdownPosition] = useState({ top: 0, left: 0 });
  const { selectedItem, loading: catalogLoading } = useSelector((state: RootState) => state.catalog);

  const scrollLeft = () => {
    if (rowRef.current) {
      rowRef.current.scrollBy({ left: -300, behavior: 'smooth' });
    }
  };

  const scrollRight = () => {
    if (rowRef.current) {
      rowRef.current.scrollBy({ left: 300, behavior: 'smooth' });
    }
  };

  const dispatch = useDispatch<any>();
  
  const handleItemClick = async (event: React.MouseEvent, item: CatalogItem) => {
    event.preventDefault();
    const rect = event.currentTarget.getBoundingClientRect();
    setDropdownPosition({
      top: rect.top + window.scrollY,
      left: rect.left + window.scrollX
    });
    
    // First set the basic item data so UI can show immediately
    dispatch(setSelectedItem(item));
    // Then fetch detailed item data
    dispatch(fetchCatalogItem(item.id));
  };

  const closeDropdown = () => {
    dispatch(setSelectedItem(null));
  };

  if (loading) {
    return <ContentRowSkeleton title={title} />;
  }

  if (error) {
    return (
      <div className="mb-8">
        {showTitle && <h2 className="text-2xl font-bold mb-4 text-white">{title}</h2>}
        <div className="bg-red-900 bg-opacity-50 p-4 rounded-md">
          <p className="text-red-200">Error loading content: {error}</p>
        </div>
      </div>
    );
  }

  if (safeItems.length === 0) {
    return (
      <div className="mb-8">
        {showTitle && <h2 className="text-2xl font-bold mb-4 text-white">{title}</h2>}
        <div className="bg-gray-800 p-4 rounded-md">
          <p className="text-gray-400">No items available</p>
        </div>
      </div>
    );
  }

  return (
    <div className="mb-8 relative group">
      {showTitle && <h2 className="text-2xl font-bold mb-4 text-white">{title}</h2>}

      {/* Navigation buttons */}
      <button
        onClick={scrollLeft}
        className="absolute left-0 top-1/2 transform -translate-y-1/2 z-10 bg-black bg-opacity-70 p-2 rounded-full text-white opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity duration-300 focus:outline-none focus:ring-2 focus:ring-red-500"
        aria-label={`Scroll left to see more ${title} items`}
      >
        <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
        </svg>
      </button>

      <button
        onClick={scrollRight}
        className="absolute right-0 top-1/2 transform -translate-y-1/2 z-10 bg-black bg-opacity-70 p-2 rounded-full text-white opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity duration-300 focus:outline-none focus:ring-2 focus:ring-red-500"
        aria-label={`Scroll right to see more ${title} items`}
      >
        <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
        </svg>
      </button>

      {/* Items row with horizontal scrolling */}
      <div
        ref={rowRef}
        className="flex space-x-4 overflow-x-auto pb-4 scrollbar-hide"
        style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}
        role="region"
        aria-label={`${title} content carousel`}
      >
        {safeItems.map((item) => (
          <div key={item.id} className="flex-shrink-0 w-48 relative group">
            {/* Main item card - clickable to open popup */}
            <button
              onClick={(e) => handleItemClick(e, item)}
              className="block w-full transition-transform duration-300 transform hover:scale-105 focus:scale-105 focus:outline-none focus:ring-2 focus:ring-red-500 cursor-pointer"
              aria-label={`View details for ${item.title}`}
            >
              <div className="relative h-72 rounded-md overflow-hidden">
                {/* Item cover image */}
                <LazyImage
                  src={item.coverImageUrl || '/placeholder-cover.jpg'}
                  alt={`Cover for ${item.title}`}
                  className="absolute inset-0 w-full h-full object-cover"
                />

                {/* Hover overlay with item details */}
                <div className="absolute inset-0 bg-gradient-to-t from-black via-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex flex-col justify-end p-3">
                  <h3 className="text-white font-bold truncate">{item.title}</h3>
                  <p className="text-gray-300 text-sm truncate">{item.authors.join(', ')}</p>

                  {/* Availability indicator */}
                  <div className="mt-2 flex items-center">
                    <span
                      className={`w-2 h-2 rounded-full mr-2 ${
                        item.availability.isAvailable ? 'bg-green-500' : 'bg-red-500'
                      }`}
                    />
                    <span className="text-xs text-gray-300">
                      {item.availability.isAvailable
                        ? `${item.availability.availableCopies || 1} available`
                        : item.availability.holdQueueLength > 0
                        ? `${item.availability.holdQueueLength} holds`
                        : 'Unavailable'}
                    </span>
                  </div>

                  {/* Rating if available */}
                  {item.rating && (
                    <div className="mt-1 flex items-center">
                      <div 
                        className="flex" 
                        role="img" 
                        aria-label={`Rating: ${item.rating} out of 5 stars`}
                      >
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
                            aria-hidden="true"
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
          </div>
        ))}
      </div>

      {/* Item dropdown modal */}
      {selectedItem && (
        <ItemDropdown
          item={selectedItem}
          isOpen={true}
          onClose={closeDropdown}
          position={dropdownPosition}
        />
      )}
    </div>
  );
};

export default ContentRow;