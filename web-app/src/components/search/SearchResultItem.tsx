import React, { useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import LazyImage from '../ui/LazyImage';
import ItemDropdown from '../ui/ItemDropdown';
import { AppDispatch, RootState } from '../../store';
import { addToMyList, selectIsItemInList } from '../../store/slices/myListSlice';

interface SearchResultItemProps {
  item: {
    id: string;
    title: string;
    authors: string[];
    coverImageUrl?: string;
    synopsis: string;
    availability: {
      isAvailable: boolean;
      holdQueueLength: number;
    };
  };
  onAddToList?: (id: string) => void;
  isInList?: boolean;
}

/**
 * Optimized search result item component with lazy loading
 */
const SearchResultItem: React.FC<SearchResultItemProps> = ({ 
  item, 
  onAddToList
}) => {
  const dispatch = useDispatch<AppDispatch>();
  const { isAuthenticated } = useSelector((state: RootState) => state.auth);
  const { loading: myListLoading } = useSelector((state: RootState) => state.myList);
  const isInList = useSelector((state: RootState) => selectIsItemInList(state, item.id));
  const [selectedItem, setSelectedItem] = useState<any>(null);
  const [dropdownPosition, setDropdownPosition] = useState({ top: 0, left: 0 });

  const handleItemClick = (event: React.MouseEvent) => {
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

  const handleAddToList = async () => {
    if (!isAuthenticated || isInList) {
      if (!isAuthenticated) {
        alert('Please sign in to add items to your list');
      }
      return;
    }
    
    try {
      await dispatch(addToMyList(item.id)).unwrap();
      alert(`"${item.title}" has been added to your list!`);
    } catch (error) {
      alert(`Failed to add "${item.title}" to your list. Please try again.`);
    }
  };
  return (
    <div className="flex bg-gray-800 rounded-lg overflow-hidden transition-transform hover:scale-[1.01]">
      {/* Item dropdown modal */}
      {selectedItem && (
        <ItemDropdown
          item={selectedItem}
          isOpen={!!selectedItem}
          onClose={closeDropdown}
          position={dropdownPosition}
        />
      )}
      
      {/* Cover image with lazy loading */}
      <button 
        onClick={handleItemClick} 
        className="block w-24 h-32 md:w-32 md:h-44 flex-shrink-0 focus:outline-none focus:ring-2 focus:ring-red-500"
        aria-label={`View details for ${item.title}`}
      >
        <LazyImage
          src={item.coverImageUrl || '/placeholder-cover.jpg'}
          alt={item.title}
          className="w-full h-full object-cover"
          decorative={false}
        />
      </button>
      
      {/* Content */}
      <div className="p-4 flex-grow">
        <button 
          onClick={handleItemClick} 
          className="block text-left w-full focus:outline-none focus:ring-2 focus:ring-red-500 rounded"
          aria-label={`View details for ${item.title}`}
        >
          <h3 className="text-lg font-semibold mb-1 hover:text-red-500">{item.title}</h3>
        </button>
        <p className="text-gray-400 text-sm mb-2">
          {item.authors.join(', ')}
        </p>
        
        <p className="text-gray-300 text-sm line-clamp-3 mb-2">
          {item.synopsis}
        </p>
        
        <div className="flex items-center mt-4">
          {/* Availability indicator */}
          <div className="flex items-center mr-4">
            <div 
              className={`w-2 h-2 rounded-full mr-2 ${
                item.availability.isAvailable ? 'bg-green-500' : 'bg-red-500'
              }`}
              aria-hidden="true"
            />
            <span className="text-sm">
              {item.availability.isAvailable 
                ? 'Available' 
                : `${item.availability.holdQueueLength} holds`}
            </span>
          </div>
          
          {/* Add to list button */}
          <button
            onClick={onAddToList ? () => onAddToList(item.id) : handleAddToList}
            disabled={myListLoading || !isAuthenticated || isInList}
            className={`text-sm px-3 py-1 rounded-full focus:outline-none focus:ring-2 focus:ring-red-500 disabled:cursor-not-allowed ${
              isInList 
                ? 'bg-green-700 text-white' 
                : myListLoading || !isAuthenticated
                ? 'bg-gray-500 text-gray-300'
                : 'bg-red-600 hover:bg-red-700 text-white'
            }`}
            aria-label={isInList ? `${item.title} is in your list` : `Add ${item.title} to your list`}
          >
            {myListLoading ? (
              <>
                <svg className="animate-spin -ml-1 mr-1 h-3 w-3 text-white inline" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                </svg>
                Adding...
              </>
            ) : isInList ? (
              <>
                <svg xmlns="http://www.w3.org/2000/svg" className="h-3 w-3 mr-1 inline" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                </svg>
                In My List
              </>
            ) : isAuthenticated ? (
              'Add to My List'
            ) : (
              'Sign in to Add'
            )}
          </button>
        </div>
      </div>
    </div>
  );
};

export default SearchResultItem;