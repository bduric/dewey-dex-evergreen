import React, { useState } from 'react';
import { CatalogItem } from '../types/shared';
import ItemDropdown from '../components/ui/ItemDropdown';

const TestItemDetails: React.FC = () => {
  const [selectedItem, setSelectedItem] = useState<CatalogItem | null>(null);
  const [dropdownPosition, setDropdownPosition] = useState({ top: 0, left: 0 });

  // Sample item for testing
  const sampleItem: CatalogItem = {
    id: '9780006163831',
    ilsId: '9780006163831',
    title: 'The One Tree',
    authors: ['Stephen R. Donaldson'],
    isbn: '9780006163831',
    genres: ['American fiction'],
    synopsis: 'Volume Two of Stephen Donaldson\'s acclaimed second trilogy featuring the compelling anti-hero Thomas Covenant.',
    publicationYear: 1982,
    itemType: 'PHYSICAL_BOOK',
    coverImageUrl: 'http://books.google.com/books/content?id=OmQawwEACAAJ&printsec=frontcover&img=1&zoom=1&source=gbs_api',
    availability: {
      isAvailable: true,
      totalCopies: 1,
      availableCopies: 1,
      holdQueueLength: 0,
    },
    rating: 3.97,
    ratingCount: 172,
    pageCount: 479,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  const handleItemClick = (event: React.MouseEvent) => {
    event.preventDefault();
    const rect = event.currentTarget.getBoundingClientRect();
    setDropdownPosition({
      top: rect.top + window.scrollY,
      left: rect.left + window.scrollX
    });
    setSelectedItem(sampleItem);
  };

  const closeDropdown = () => {
    setSelectedItem(null);
  };

  return (
    <div className="min-h-screen bg-black text-white p-8">
      <div className="max-w-4xl mx-auto">
        <h1 className="text-3xl font-bold mb-8">Test Item Details</h1>
        
        <div className="bg-gray-800 rounded-lg p-6">
          <h2 className="text-xl font-semibold mb-4">Click the item below to test the details popup:</h2>
          
          <button
            onClick={handleItemClick}
            className="flex items-center space-x-4 bg-gray-700 hover:bg-gray-600 rounded-lg p-4 transition-colors"
          >
            <img
              src={sampleItem.coverImageUrl}
              alt={sampleItem.title}
              className="w-16 h-24 object-cover rounded"
            />
            <div className="text-left">
              <h3 className="font-semibold">{sampleItem.title}</h3>
              <p className="text-gray-300">by {sampleItem.authors.join(', ')}</p>
              <p className="text-sm text-gray-400">Click to view details</p>
            </div>
          </button>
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
      </div>
    </div>
  );
};

export default TestItemDetails;