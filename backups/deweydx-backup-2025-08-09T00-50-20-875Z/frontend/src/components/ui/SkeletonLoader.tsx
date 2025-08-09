import React from 'react';

interface SkeletonLoaderProps {
  width?: string | number;
  height?: string | number;
  className?: string;
  rounded?: boolean;
  circle?: boolean;
  animate?: boolean;
}

/**
 * Skeleton loader component for showing loading states
 */
const SkeletonLoader: React.FC<SkeletonLoaderProps> = ({
  width,
  height,
  className = '',
  rounded = false,
  circle = false,
  animate = true
}) => {
  const baseClasses = 'bg-gray-700';
  const animationClass = animate ? 'animate-pulse' : '';
  const shapeClass = circle ? 'rounded-full' : rounded ? 'rounded-md' : '';
  
  return (
    <div 
      className={`${baseClasses} ${animationClass} ${shapeClass} ${className}`}
      style={{ 
        width: width || '100%', 
        height: height || '1rem'
      }}
    />
  );
};

export default SkeletonLoader;