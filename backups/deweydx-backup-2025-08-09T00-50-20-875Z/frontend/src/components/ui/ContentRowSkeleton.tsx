import React from 'react';
import SkeletonLoader from './SkeletonLoader';

interface ContentRowSkeletonProps {
  title?: string;
  itemCount?: number;
  itemWidth?: number;
  itemHeight?: number;
}

/**
 * Skeleton loader component for content rows
 */
const ContentRowSkeleton: React.FC<ContentRowSkeletonProps> = ({
  title = 'Loading...',
  itemCount = 6,
  itemWidth = 180,
  itemHeight = 270
}) => {
  return (
    <div className="mb-8">
      <div className="flex justify-between items-center mb-4">
        <h2 className="text-2xl font-bold text-white">{title}</h2>
        <SkeletonLoader width={100} height={20} rounded />
      </div>
      
      <div className="flex space-x-4 overflow-x-auto pb-4">
        {Array.from({ length: itemCount }).map((_, index) => (
          <div key={index} className="flex-shrink-0" style={{ width: itemWidth }}>
            <SkeletonLoader 
              height={itemHeight} 
              rounded 
              className="mb-2"
            />
            <SkeletonLoader height={20} rounded className="mb-2 w-3/4" />
            <SkeletonLoader height={16} rounded className="w-1/2" />
          </div>
        ))}
      </div>
    </div>
  );
};

export default ContentRowSkeleton;