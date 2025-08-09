import React from 'react';
import SkeletonLoader from '../ui/SkeletonLoader';

interface SearchResultsSkeletonProps {
  count?: number;
}

/**
 * Skeleton loader component for search results
 */
const SearchResultsSkeleton: React.FC<SearchResultsSkeletonProps> = ({ count = 5 }) => {
  return (
    <div className="space-y-6">
      {Array.from({ length: count }).map((_, index) => (
        <div key={index} className="flex bg-gray-800 rounded-lg overflow-hidden">
          {/* Thumbnail skeleton */}
          <div className="w-24 h-32 md:w-32 md:h-44">
            <SkeletonLoader className="h-full w-full" />
          </div>
          
          {/* Content skeleton */}
          <div className="p-4 flex-grow">
            <SkeletonLoader className="h-6 w-3/4 mb-2" />
            <SkeletonLoader className="h-4 w-1/2 mb-4" />
            <SkeletonLoader className="h-16 w-full mb-2" />
            <div className="flex items-center mt-4">
              <SkeletonLoader className="h-8 w-24 rounded-full mr-2" />
              <SkeletonLoader className="h-8 w-24 rounded-full" />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
};

export default SearchResultsSkeleton;