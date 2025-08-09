import React, { useState, useEffect } from 'react';
import { CatalogItem } from '../../types/shared';
import { enhancedBookDataService } from '../../services/enhancedBookDataService';

interface ItemDetailInfoProps {
  item: CatalogItem;
}

const SafeItemDetailInfo: React.FC<ItemDetailInfoProps> = ({ item }) => {
  const [expanded, setExpanded] = useState(false);
  const [enhancedItem, setEnhancedItem] = useState<CatalogItem | null>(null);
  
  // Handle null or undefined item
  if (!item) {
    return <div className="mb-8">Loading item details...</div>;
  }
  
  // Try to enhance the item with better data
  useEffect(() => {
    const enhanceData = async () => {
      try {
        console.log('Enhancing item data in SafeItemDetailInfo');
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
  
  // Determine if synopsis needs to be truncated with null check
  const synopsis = displayItem.synopsis || 'No description available';
  const isSynopsisLong = synopsis.length > 300;
  const displaySynopsis = expanded || !isSynopsisLong 
    ? synopsis 
    : `${synopsis.substring(0, 300)}...`;
  
  return (
    <div className="mb-8">
      <h2 className="text-2xl font-semibold mb-4">About this title</h2>
      
      <div className="mb-6">
        <p className="text-gray-300 leading-relaxed">
          {displaySynopsis}
        </p>
        
        {isSynopsisLong && (
          <button 
            onClick={() => setExpanded(!expanded)} 
            className="mt-2 text-red-500 hover:text-red-400"
          >
            {expanded ? 'Show less' : 'Show more'}
          </button>
        )}
      </div>
      
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <h3 className="text-lg font-semibold mb-2">Details</h3>
          <table className="w-full">
            <tbody>
              {displayItem.publisher && (
                <tr>
                  <td className="py-1 pr-4 text-gray-400">Publisher</td>
                  <td className="py-1">{displayItem.publisher}</td>
                </tr>
              )}
              <tr>
                <td className="py-1 pr-4 text-gray-400">Publication Year</td>
                <td className="py-1">{displayItem.publicationYear || 'Unknown'}</td>
              </tr>
              {displayItem.language && (
                <tr>
                  <td className="py-1 pr-4 text-gray-400">Language</td>
                  <td className="py-1">{displayItem.language}</td>
                </tr>
              )}
              {displayItem.isbn && (
                <tr>
                  <td className="py-1 pr-4 text-gray-400">ISBN</td>
                  <td className="py-1">{displayItem.isbn}</td>
                </tr>
              )}
              {displayItem.pageCount && (
                <tr>
                  <td className="py-1 pr-4 text-gray-400">Pages</td>
                  <td className="py-1">{displayItem.pageCount}</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        
        <div>
          <h3 className="text-lg font-semibold mb-2">Categories</h3>
          <div className="flex flex-wrap gap-2">
            {displayItem.genres?.map((genre, index) => (
              <span 
                key={index} 
                className="px-3 py-1 bg-gray-800 text-gray-300 text-sm rounded-full"
              >
                {genre}
              </span>
            )) || <span className="text-gray-400">No genres available</span>}
          </div>
          
          {displayItem.series && (
            <div className="mt-4">
              <h3 className="text-lg font-semibold mb-2">Series</h3>
              <p>
                {displayItem.series} {displayItem.seriesOrder && `(Book ${displayItem.seriesOrder})`}
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default SafeItemDetailInfo;