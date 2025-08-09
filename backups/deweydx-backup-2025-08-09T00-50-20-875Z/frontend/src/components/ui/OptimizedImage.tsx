import React from 'react';
import useOptimizedImage from '../../hooks/useOptimizedImage';
import { usePerformanceTracking } from '../../hooks/usePerformanceTracking';
import LazyImage from './LazyImage';

interface OptimizedImageProps {
  src: string;
  alt: string;
  className?: string;
  width?: number | string;
  height?: number | string;
  priority?: boolean;
  quality?: 'low' | 'medium' | 'high';
  objectFit?: 'cover' | 'contain' | 'fill' | 'none' | 'scale-down';
  onLoad?: () => void;
  onError?: () => void;
}

/**
 * Enhanced image component with optimization features
 * 
 * Features:
 * - Automatic placeholder generation
 * - Progressive loading
 * - Performance tracking
 * - Aspect ratio preservation
 * - Error handling
 */
const OptimizedImage: React.FC<OptimizedImageProps> = ({
  src,
  alt,
  className = '',
  width,
  height,
  priority = false,
  quality = 'high',
  objectFit = 'cover',
  onLoad,
  onError
}) => {
  const performance = usePerformanceTracking('OptimizedImage');
  const { 
    src: optimizedSrc, 
    placeholderSrc, 
    isLoading, 
    isError, 
    aspectRatio 
  } = useOptimizedImage(src, { priority, quality, placeholder: true });
  
  // Handle load event
  const handleLoad = () => {
    performance.markInteraction('loaded');
    const loadTime = performance.measureInteraction('loaded');
    console.debug(`Image loaded in ${loadTime.toFixed(2)}ms: ${src}`);
    
    if (onLoad) onLoad();
  };
  
  // Handle error event
  const handleError = () => {
    if (onError) onError();
  };
  
  // Calculate dimensions based on aspect ratio if only one dimension is provided
  const calculatedStyle: React.CSSProperties = {};
  if (aspectRatio && width && !height) {
    calculatedStyle.height = `${Number(width) / aspectRatio}px`;
  } else if (aspectRatio && height && !width) {
    calculatedStyle.width = `${Number(height) * aspectRatio}px`;
  }
  
  return (
    <div 
      className={`relative ${className}`} 
      style={{ 
        width, 
        height,
        ...calculatedStyle
      }}
    >
      {isLoading && (
        <div className="absolute inset-0 bg-gray-800 animate-pulse rounded" />
      )}
      
      <LazyImage
        src={optimizedSrc}
        alt={alt}
        placeholderSrc={placeholderSrc}
        className={`w-full h-full transition-opacity duration-300 ${isLoading ? 'opacity-0' : 'opacity-100'}`}
        priority={priority}
        onLoad={handleLoad}
        onError={handleError}
      />
      
      {isError && (
        <div className="absolute inset-0 flex items-center justify-center bg-gray-800 text-gray-400 text-sm">
          <span>Failed to load image</span>
        </div>
      )}
    </div>
  );
};

export default OptimizedImage;