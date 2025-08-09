import React, { useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { useSelector, useDispatch } from 'react-redux';
import { RootState, AppDispatch } from '../../store';
import { fetchCategories, forceRefreshCategories } from '../../store/slices/categoriesSlice';

// Category icons mapping
const categoryIcons: Record<string, string> = {
  'Fiction': '📚',
  'Non-Fiction': '🧠',
  'Mystery': '🔍',
  'Science Fiction': '🚀',
  'Fantasy': '🧙‍♂️',
  'Biography': '👤',
  'History': '🏛️',
  'Self-Help': '🌱',
  'Romance': '❤️',
  'Thriller': '😱',
  'Children\'s Books': '🧸',
  'Young Adult': '👫',
  'Science': '🔬',
  'Technology': '💻',
  'Art': '🎨',
  'Cooking': '🍳',
  'Travel': '✈️',
  'Poetry': '📝',
  'Comics & Graphic Novels': '💬',
  'Business': '💼'
};

// Default categories to use as fallback
const defaultCategories = [
  'Fiction', 'Non-Fiction', 'Mystery', 'Science Fiction', 'Fantasy', 
  'Biography', 'History', 'Self-Help', 'Romance', 'Thriller',
  'Children\'s Books', 'Young Adult', 'Science', 'Technology', 'Art'
];

interface CategoryNavProps {
  onCategorySelect?: (category: string) => void;
}

const CategoryNav: React.FC<CategoryNavProps> = ({ onCategorySelect }) => {
  const dispatch = useDispatch<AppDispatch>();
  const location = useLocation();
  const navRef = useRef<HTMLDivElement>(null);
  
  // Get categories from Redux store
  const { categories, loading, error } = useSelector((state: RootState) => state.categories);

  // Extract the current category from the URL if present
  const currentCategory = new URLSearchParams(location.search).get('category') || '';

  // Scroll navigation
  const scrollLeft = () => {
    if (navRef.current) {
      navRef.current.scrollBy({ left: -200, behavior: 'smooth' });
    }
  };

  const scrollRight = () => {
    if (navRef.current) {
      navRef.current.scrollBy({ left: 200, behavior: 'smooth' });
    }
  };

  // Fetch categories on mount - always fetch fresh
  useEffect(() => {
    dispatch(forceRefreshCategories());
    dispatch(fetchCategories());
  }, [dispatch]);

  const handleCategoryClick = (category: string) => {
    if (onCategorySelect) {
      onCategorySelect(category);
    }
  };

  // Scroll to the active category when it changes
  useEffect(() => {
    if (currentCategory && navRef.current) {
      const activeElement = navRef.current.querySelector('.active-category');
      if (activeElement) {
        activeElement.scrollIntoView({
          behavior: 'smooth',
          block: 'nearest',
          inline: 'center'
        });
      }
    }
  }, [currentCategory]);

  if (loading) {
    return (
      <div className="sticky top-0 z-20 bg-gray-900 py-4 px-4 shadow-md">
        <div className="flex space-x-4 overflow-x-auto pb-2">
          {[...Array(8)].map((_, index) => (
            <div 
              key={index} 
              className="h-10 w-28 bg-gray-800 rounded-full animate-pulse flex-shrink-0"
            />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="sticky top-0 z-20 bg-gray-900 py-4 px-4 shadow-md category-nav">
      <div className="relative">
        {/* Left scroll button */}
        <button 
          onClick={scrollLeft}
          className="absolute left-0 top-1/2 transform -translate-y-1/2 z-10 bg-gradient-to-r from-gray-900 to-transparent pl-1 pr-4 h-full flex items-center"
          aria-label="Scroll left"
        >
          <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6 text-gray-400 hover:text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
          </svg>
        </button>
        
        {/* Categories */}
        <div 
          ref={navRef}
          className="flex space-x-3 overflow-x-auto py-1 px-8 scrollbar-hide"
          style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}
        >

          <button
            className={`px-4 py-2 rounded-full text-sm font-medium transition-colors duration-200 flex items-center space-x-2 flex-shrink-0 ${
              currentCategory === '' 
                ? 'bg-red-600 text-white active-category' 
                : 'bg-gray-800 text-gray-300 hover:bg-gray-700'
            }`}
            onClick={() => handleCategoryClick('')}
          >
            <span className="text-lg">🏠</span>
            <span>All</span>
          </button>
          
          {(categories && categories.length > 0 ? categories : defaultCategories).map((category) => (
            <button
              key={category}
              className={`px-4 py-2 rounded-full text-sm font-medium transition-colors duration-200 flex items-center space-x-2 flex-shrink-0 ${
                currentCategory === category 
                  ? 'bg-red-600 text-white active-category' 
                  : 'bg-gray-800 text-gray-300 hover:bg-gray-700'
              }`}
              onClick={() => handleCategoryClick(category)}
            >
              <span className="text-lg">{categoryIcons[category] || '📚'}</span>
              <span>{category}</span>
            </button>
          ))}
        </div>
        
        {/* Right scroll button */}
        <button 
          onClick={scrollRight}
          className="absolute right-0 top-1/2 transform -translate-y-1/2 z-10 bg-gradient-to-l from-gray-900 to-transparent pr-1 pl-4 h-full flex items-center"
          aria-label="Scroll right"
        >
          <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6 text-gray-400 hover:text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
          </svg>
        </button>
      </div>
    </div>
  );
};

export default CategoryNav;