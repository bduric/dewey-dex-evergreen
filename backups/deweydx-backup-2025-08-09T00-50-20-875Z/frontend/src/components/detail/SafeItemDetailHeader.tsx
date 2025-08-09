import React, { useState, useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { CatalogItem } from '../../types/shared';
import { getDeterministicCover } from '../../utils/coverImageUtils';
import { enhancedBookDataService } from '../../services/enhancedBookDataService';
import { getCorrectCoverUrl } from '../../utils/coverImageHelpers';
import { AppDispatch, RootState } from '../../store';
import { addToMyList } from '../../store/slices/myListSlice';

interface ItemDetailHeaderProps {
  item: CatalogItem;
}

const SafeItemDetailHeader: React.FC<ItemDetailHeaderProps> = ({ item }) => {
  const dispatch = useDispatch<AppDispatch>();
  const { isAuthenticated } = useSelector((state: RootState) => state.auth);
  const { loading: myListLoading } = useSelector((state: RootState) => state.myList);
  const [enhancedItem, setEnhancedItem] = useState<CatalogItem | null>(null);
  
  // Handle null or undefined item
  if (!item) {
    return <div className="flex flex-col md:flex-row mb-8">Loading item details...</div>;
  }
  
  // Try to enhance the item with better data
  useEffect(() => {
    const enhanceData = async () => {
      try {
        console.log('Enhancing item data in SafeItemDetailHeader');
        const enhanced = await enhancedBookDataService.enhanceBookData(item);
        setEnhancedItem(enhanced);
      } catch (error) {
        console.error('Error enhancing item data:', error);
      }
    };
    
    enhanceData();
  }, [item.id]);  // Only re-run when item ID changes
  
  // Use enhanced item if available, otherwise use original item
  const displayItem = enhancedItem || item;

  const handleAddToList = async () => {
    if (!isAuthenticated) {
      alert('Please sign in to add items to your list');
      return;
    }
    
    try {
      await dispatch(addToMyList(displayItem.id)).unwrap();
      alert(`"${displayItem.title}" has been added to your list!`);
    } catch (error) {
      alert(`Failed to add "${displayItem.title}" to your list. Please try again.`);
    }
  };

  // Format authors list for display with better handling
  let authorsText = 'Unknown Author';
  if (displayItem.authors && Array.isArray(displayItem.authors) && displayItem.authors.length > 0) {
    // Filter out any null, undefined, or empty string values
    const validAuthors = displayItem.authors.filter(author => author && author.trim() !== '');
    if (validAuthors.length > 0) {
      authorsText = validAuthors.join(', ');
    }
  }
  
  // Get a consistent cover URL
  const coverUrl = getCorrectCoverUrl(displayItem.coverImageUrl, displayItem.id, displayItem.title);
  
  return (
    <div className="flex flex-col md:flex-row mb-8">
      <div className="flex-shrink-0 mb-4 md:mb-0 md:mr-6">
        <div className="w-48 h-72 bg-gray-800 rounded overflow-hidden">
          <img 
            src={coverUrl}
            alt={`Cover for ${displayItem.title || 'Unknown Title'}`} 
            className="w-full h-full object-cover"
            onError={(e) => {
              // If image fails to load, use deterministic fallback
              e.currentTarget.src = getCorrectCoverUrl(undefined, displayItem.id, displayItem.title);
            }}
          />
        </div>
      </div>
      
      <div className="flex-grow">
        <h1 className="text-3xl font-bold mb-2">{displayItem.title || 'Unknown Title'}</h1>
        
        <div className="text-xl text-gray-300 mb-4">
          {authorsText}
        </div>
        
        <div className="flex items-center mb-4">
          {displayItem.rating !== undefined && (
            <div className="flex items-center mr-4">
              <div className="flex">
                {[1, 2, 3, 4, 5].map((star) => (
                  <svg 
                    key={star}
                    className={`w-5 h-5 ${star <= Math.round(parseFloat(displayItem.rating?.toString() || '0')) ? 'text-yellow-400' : 'text-gray-600'}`}
                    fill="currentColor" 
                    viewBox="0 0 20 20"
                  >
                    <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118l-2.8-2.034c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
                  </svg>
                ))}
              </div>
              <span className="ml-1 text-gray-400">
                {typeof displayItem.rating === 'number' ? displayItem.rating.toFixed(1) : displayItem.rating} {displayItem.ratingCount && `(${displayItem.ratingCount})`}
              </span>
            </div>
          )}
          
          <div className="text-gray-400 mr-4">
            {displayItem.publicationYear}
          </div>
          
          {displayItem.pageCount && (
            <div className="text-gray-400">
              {displayItem.pageCount} pages
            </div>
          )}
        </div>
        
        <div className="flex flex-wrap gap-2 mb-4">
          {displayItem.genres?.map((genre, index) => (
            <span 
              key={index} 
              className="px-3 py-1 bg-gray-800 text-gray-300 text-sm rounded-full"
            >
              {genre}
            </span>
          )) || <span className="text-gray-400">No genres available</span>}
        </div>
      </div>
    </div>
  );
};

export default SafeItemDetailHeader;