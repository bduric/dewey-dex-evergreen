import React from 'react';
import SkeletonLoader from '../ui/SkeletonLoader';

/**
 * Skeleton loader component for item detail page
 */
const ItemDetailSkeleton: React.FC = () => {
  return (
    <div className="container mx-auto p-4 max-w-6xl">
      <div className="flex flex-col md:flex-row gap-8">
        {/* Cover image skeleton */}
        <div className="w-full md:w-1/3 lg:w-1/4">
          <SkeletonLoader 
            className="aspect-[2/3] rounded-lg" 
            animate
          />
        </div>
        
        {/* Content skeleton */}
        <div className="flex-1">
          <SkeletonLoader className="h-10 w-3/4 mb-4" />
          <SkeletonLoader className="h-6 w-1/2 mb-6" />
          
          {/* Availability skeleton */}
          <div className="mb-6">
            <SkeletonLoader className="h-8 w-32 rounded-full mb-3" />
            <SkeletonLoader className="h-6 w-48 mb-2" />
          </div>
          
          {/* Synopsis skeleton */}
          <div className="mb-6">
            <SkeletonLoader className="h-5 w-full mb-2" />
            <SkeletonLoader className="h-5 w-full mb-2" />
            <SkeletonLoader className="h-5 w-full mb-2" />
            <SkeletonLoader className="h-5 w-3/4" />
          </div>
          
          {/* Action buttons skeleton */}
          <div className="flex flex-wrap gap-3 mb-8">
            <SkeletonLoader className="h-10 w-32 rounded-full" />
            <SkeletonLoader className="h-10 w-32 rounded-full" />
            <SkeletonLoader className="h-10 w-32 rounded-full" />
          </div>
        </div>
      </div>
      
      {/* Similar items section skeleton */}
      <div className="mt-12">
        <SkeletonLoader className="h-8 w-64 mb-6" />
        <div className="flex space-x-4 overflow-x-auto pb-4">
          {Array.from({ length: 6 }).map((_, index) => (
            <div key={index} className="flex-shrink-0 w-48">
              <SkeletonLoader height={270} rounded className="mb-2" />
              <SkeletonLoader height={20} rounded className="mb-2 w-3/4" />
              <SkeletonLoader height={16} rounded className="w-1/2" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export default ItemDetailSkeleton;