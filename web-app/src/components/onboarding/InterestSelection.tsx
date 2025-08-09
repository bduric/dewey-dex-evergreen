import React, { useState, useEffect } from 'react';
import { api } from '../../services/api';
import FormAlert from '../auth/FormAlert';

interface InterestSelectionProps {
  onSubmit: (interests: string[]) => void;
  onBack: () => void;
  initialInterests?: string[];
  isLoading: boolean;
  error: string | null;
}

const InterestSelection: React.FC<InterestSelectionProps> = ({
  onSubmit,
  onBack,
  initialInterests = [],
  isLoading,
  error
}) => {
  const [availableCategories, setAvailableCategories] = useState<string[]>([]);
  const [selectedInterests, setSelectedInterests] = useState<string[]>(initialInterests);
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
          throw new Error('Unexpected response format');
        }
        
        setAvailableCategories(categories);
      } catch (err: any) {
        console.error('Failed to fetch categories:', err);
        setCategoryError('Failed to load categories. Please try again later.');
      } finally {
        setLoadingCategories(false);
      }
    };

    fetchCategories();
  }, []);

  const handleInterestToggle = (category: string) => {
    setSelectedInterests(prev => {
      if (prev.includes(category)) {
        return prev.filter(item => item !== category);
      } else {
        return [...prev, category];
      }
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmit(selectedInterests);
  };

  // Predefined categories in case API fails
  const fallbackCategories = [
    'Fiction', 'Non-Fiction', 'Mystery', 'Science Fiction', 'Fantasy', 
    'Biography', 'History', 'Self-Help', 'Romance', 'Thriller',
    'Children\'s Books', 'Young Adult', 'Science', 'Technology', 'Art',
    'Cooking', 'Travel', 'Poetry', 'Comics & Graphic Novels', 'Business'
  ];

  const categoriesToDisplay = availableCategories.length > 0 ? availableCategories : fallbackCategories;

  return (
    <div>
      <h2 className="text-2xl font-bold mb-6">Select Your Interests</h2>
      
      <p className="text-gray-400 mb-6">
        Choose categories that interest you. This helps us personalize your recommendations.
      </p>
      
      {(error || categoryError) && (
        <FormAlert 
          type="error" 
          message={error || categoryError || ''} 
          onClose={() => setCategoryError(null)} 
        />
      )}
      
      {loadingCategories ? (
        <div className="flex justify-center my-8">
          <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-red-600"></div>
        </div>
      ) : (
        <form onSubmit={handleSubmit}>
          <div className="grid grid-cols-2 md:grid-cols-3 gap-3 mb-8">
            {categoriesToDisplay.map((category) => (
              <div 
                key={category}
                onClick={() => handleInterestToggle(category)}
                className={`
                  p-4 rounded-lg cursor-pointer transition-all duration-200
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
          
          <div className="flex justify-between mt-8">
            <button
              type="button"
              onClick={onBack}
              className="px-6 py-2 border border-gray-600 rounded-md text-gray-300 hover:bg-gray-800 transition duration-200"
            >
              Back
            </button>
            
            <button
              type="submit"
              disabled={isLoading || selectedInterests.length === 0}
              className={`
                px-8 py-2 rounded-md font-medium transition duration-200
                ${selectedInterests.length === 0
                  ? 'bg-gray-700 text-gray-400 cursor-not-allowed'
                  : 'bg-red-600 hover:bg-red-700 text-white'}
              `}
            >
              {isLoading ? (
                <div className="flex items-center">
                  <div className="animate-spin h-5 w-5 mr-2 border-t-2 border-b-2 border-white rounded-full"></div>
                  Saving...
                </div>
              ) : (
                'Continue'
              )}
            </button>
          </div>
        </form>
      )}
    </div>
  );
};

export default InterestSelection;