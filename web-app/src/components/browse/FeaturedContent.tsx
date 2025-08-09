import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { CatalogItem } from '../../types/shared';
import LazyImage from '../ui/LazyImage';
import ItemDropdown from '../ui/ItemDropdown';
import { AppDispatch, RootState } from '../../store';
import { addToMyList, selectIsItemInList } from '../../store/slices/myListSlice';

interface FeaturedContentProps {
  item: CatalogItem | null;
  loading?: boolean;
  error?: string | null;
}

const FeaturedContent: React.FC<FeaturedContentProps> = ({ item, loading = false, error = null }) => {
  const dispatch = useDispatch<AppDispatch>();
  const { isAuthenticated } = useSelector((state: RootState) => state.auth);
  const { loading: myListLoading } = useSelector((state: RootState) => state.myList);
  const isInList = useSelector((state: RootState) => item ? selectIsItemInList(state, item.id) : false);
  const [selectedItem, setSelectedItem] = useState<CatalogItem | null>(null);
  const [dropdownPosition, setDropdownPosition] = useState({ top: 0, left: 0 });

  const handleViewDetails = (event: React.MouseEvent) => {
    event.preventDefault();
    console.log('FeaturedContent: handleViewDetails called', { item });
    if (item) {
      const rect = event.currentTarget.getBoundingClientRect();
      setDropdownPosition({
        top: rect.top + window.scrollY,
        left: rect.left + window.scrollX
      });
      console.log('FeaturedContent: Setting selectedItem', item);
      setSelectedItem(item);
    }
  };

  const closeDropdown = () => {
    setSelectedItem(null);
  };

  const handleAddToList = async () => {
    if (!isAuthenticated) {
      alert('Please sign in to add items to your list');
      return;
    }
    
    if (!item || isInList) return;
    
    try {
      await dispatch(addToMyList(item.id)).unwrap();
      alert(`"${item.title}" has been added to your list!`);
    } catch (error) {
      alert(`Failed to add "${item.title}" to your list. Please try again.`);
    }
  };
  if (loading) {
    return (
      <div className="w-full h-96 bg-gray-800 rounded-lg animate-pulse mb-8">
        <div className="h-full w-full flex items-center justify-center">
          <div className="w-12 h-12 border-4 border-red-600 border-t-transparent rounded-full animate-spin"></div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="w-full bg-gray-900 rounded-lg p-6 mb-8">
        <p className="text-red-400">Error loading featured content: {error}</p>
      </div>
    );
  }

  if (!item) {
    return (
      <div className="w-full bg-gray-900 rounded-lg p-6 mb-8">
        <p className="text-gray-400">No featured content available</p>
      </div>
    );
  }

  // Determine which image URL to use for the main background
  // Often, a featured section might use a different, wider aspect ratio image,
  // but for now, we'll use coverImageUrl.
  const mainBackgroundImageStyle = item.coverImageUrl
    ? {
        backgroundImage: `url(${item.coverImageUrl})`,
        backgroundSize: 'cover',
        backgroundPosition: 'center',
      }
    : {
        // Fallback if no image URL
        backgroundColor: 'rgb(31 41 55)', // bg-gray-800
      };

  return (
    <div className="relative w-full h-96 rounded-lg overflow-hidden mb-8 group">
      {/* Item dropdown modal */}
      {selectedItem && (
        <>
          {console.log('FeaturedContent: Rendering ItemDropdown', { selectedItem, position: dropdownPosition })}
          <ItemDropdown
            item={selectedItem}
            isOpen={!!selectedItem}
            onClose={closeDropdown}
            position={dropdownPosition}
          />
        </>
      )}
      
      {/* Background with gradient overlay */}
      <div className="absolute inset-0">
        {/* Main background image area */}
        <div
          className="w-full h-full bg-gray-800" // Keep bg-gray-800 as fallback/initial
          style={mainBackgroundImageStyle} // Apply the background image here
        >
          {/* Optional: Overlay text directly on the background image (can be removed if not desired) */}
          {/* This currently displays the title and author on the gray background.
              If the image loads, this text will appear on top of it.
              You might want to make this text visible only when the image ISN'T loaded
              or always, but styled differently. For simplicity, keeping it for now.
          */}
          <div className="absolute inset-0 flex items-center justify-center">
            <div className="text-center p-4">
              <h3 className="text-gray-200 text-2xl font-bold text-shadow-lg">{item.title}</h3>
              <p className="text-gray-300 mt-2 text-shadow-lg">{item.authors.join(', ')}</p>
            </div>
          </div>
        </div>
        {/* Gradient overlay on top of the background image */}
        <div className="absolute inset-0 bg-gradient-to-t from-black via-black/70 to-transparent"></div>
      </div>

      {/* Content details overlay */}
      <div className="absolute bottom-0 left-0 right-0 p-6 md:p-8">
        <div className="flex flex-col md:flex-row items-start md:items-end">
          {/* Book cover (smaller image) */}
          <div className="w-32 h-48 md:w-40 md:h-60 flex-shrink-0 rounded-md overflow-hidden shadow-lg transform transition-transform duration-300 group-hover:scale-105">
            {/* Use LazyImage here for the smaller cover */}
            <LazyImage
              src={item.coverImageUrl}
              alt={`Cover for ${item.title}`}
              className="w-full h-full object-cover" // Ensure it covers the div
              decorative={false} // This is not decorative, it's content
            />
          </div>

          {/* Details */}
          <div className="mt-4 md:mt-0 md:ml-6 flex-grow">
            <div className="mb-2 flex items-center">
              <span className="bg-red-600 text-white text-xs px-2 py-1 rounded">Featured</span>
              {item.availability.isAvailable && (
                <span className="ml-2 bg-green-600 text-white text-xs px-2 py-1 rounded">Available Now</span>
              )}
            </div>

            <h2 className="text-2xl md:text-4xl font-bold text-white mb-2">{item.title}</h2>

            <p className="text-gray-300 mb-3">
              {item.authors.join(', ')} • {item.publicationYear}
            </p>

            <div className="mb-4 flex items-center">
              {item.rating && (
                <div className="flex items-center mr-4">
                  <div 
                    className="flex"
                    role="img" 
                    aria-label={`Rating: ${item.rating} out of 5 stars`}
                  >
                    {[...Array(5)].map((_, i) => (
                      <svg
                        key={i}
                        className={`w-4 h-4 ${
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
                  <span className="ml-1 text-gray-300 text-sm">
                    {typeof item.rating === 'number' ? item.rating.toFixed(1) : item.rating}
                  </span>
                </div>
              )}

              <span className="text-gray-400 text-sm">
                {item.genres.slice(0, 3).join(' • ')}
              </span>
            </div>

            <p className="text-gray-400 mb-4 line-clamp-2 md:line-clamp-3">
              {item.synopsis}
            </p>

            <div className="flex flex-wrap gap-2">
              <button
                onClick={handleViewDetails}
                className="bg-red-600 hover:bg-red-700 text-white px-6 py-2 rounded-md font-medium transition-colors duration-200 focus:outline-none focus:ring-2 focus:ring-red-500 focus:ring-offset-2 focus:ring-offset-gray-900"
                aria-label={`View details for ${item.title}`}
              >
                View Details
              </button>

              <button
                onClick={handleAddToList}
                disabled={myListLoading || !isAuthenticated || isInList}
                className={`px-6 py-2 rounded-md font-medium transition-colors duration-200 flex items-center focus:outline-none focus:ring-2 focus:ring-gray-500 focus:ring-offset-2 focus:ring-offset-gray-900 ${
                  isInList 
                    ? 'bg-green-700 text-white cursor-default' 
                    : 'bg-gray-800 hover:bg-gray-700 disabled:bg-gray-600 disabled:cursor-not-allowed text-white'
                }`}
                aria-label={isInList ? `${item.title} is in your list` : `Add ${item.title} to your list`}
              >
                {myListLoading ? (
                  <>
                    <svg className="animate-spin -ml-1 mr-2 h-4 w-4 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                    </svg>
                    Adding...
                  </>
                ) : isInList ? (
                  <>
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 mr-1" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                    </svg>
                    In My List
                  </>
                ) : (
                  <>
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 mr-1" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                    </svg>
                    {isAuthenticated ? 'Add to List' : 'Sign in to Add'}
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default FeaturedContent;