import React, { useState, useEffect } from 'react';
import { api } from '../../services/api';

interface InterestSelectorProps {
  selectedInterests: string[];
  onInterestsChange: (interests: string[]) => void;
  isLoading?: boolean;
}

const InterestSelector: React.FC<InterestSelectorProps> = ({
  selectedInterests,
  onInterestsChange,
  isLoading = false
}) => {
  const [availableCategories, setAvailableCategories] = useState<string[]>([]);
  const [loadingCategories, setLoadingCategories] = useState(true);
  const [categoryError, setCategoryError] = useState<string | null>(null);

  // Fetch available categories from the API
  useEffect(() => {
    const fetchCategories = async () => {
      try {
        const response = await api.catalog.getCategories();
        console.log('Categories API response:', response);
        
        // Handle different response formats
        let categories = [];
        if (response.categories && Array.isArray(response.categories)) {
          categories = response.categories;
        } else if (response.data && response.data.categories) {
          categories = response.data.categories;
        } else if (response.data && Array.isArray(response.data)) {
          categories = response.data;
        } else {
          console.warn('Unexpected categories response format:', response);
          categories = [];
        }
        
        setAvailableCategories(categories);
      } catch (err: any) {
        console.error('Failed to fetch categories:', err);
        setCategoryError('Failed to load categories. Using fallback categories.');
        // Use fallback categories
        setAvailableCategories([
          'Fiction', 'Non-Fiction', 'Mystery', 'Science Fiction', 'Fantasy', 
          'Biography', 'History', 'Self-Help', 'Romance', 'Thriller',
          'Children\'s Books', 'Young Adult', 'Science', 'Technology', 'Art',
          'Cooking', 'Travel', 'Poetry', 'Comics & Graphic Novels', 'Business'
        ]);
      } finally {
        setLoadingCategories(false);
      }
    };

    fetchCategories();
  }, []);

  const handleInterestToggle = (category: string) => {
    if (selectedInterests.includes(category)) {
      onInterestsChange(selectedInterests.filter(item => item !== category));
    } else {
      onInterestsChange([...selectedInterests, category]);
    }
  };

  if (loadingCategories) {
    return (
      <div className="flex justify-center my-8">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-red-600"></div>
      </div>
    );
  }

  return (
    <div>
      {categoryError && (
        <div className="mb-4 p-3 bg-yellow-800 border border-yellow-600 rounded-md text-yellow-200 text-sm">
          {categoryError}
        </div>
      )}
      
      <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
        {availableCategories.map((category) => (
          <div 
            key={category}
            onClick={() => !isLoading && handleInterestToggle(category)}
            className={`
              p-4 rounded-lg cursor-pointer transition-all duration-200
              ${isLoading ? 'opacity-50 cursor-not-allowed' : ''}
              ${selectedInterests.includes(category) 
                ? 'bg-red-600 text-white' 
                : 'bg-gray-800 text-gray-300 hover:bg-gray-700'}
            `}
          >
            <div className="flex items-center justify-between">
              <span>{category}</span>
              {selectedInterests.includes(category) && (
                <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                  <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                </svg>
              )}
            </div>
          </div>
        ))}
      </div>
      
      <div className="mt-4 text-sm text-gray-400">
        {selectedInterests.length === 0 
          ? 'Select categories that interest you'
          : `${selectedInterests.length} categories selected`
        }
      </div>
    </div>
  );
};

export default InterestSelector;