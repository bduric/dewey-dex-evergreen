import React, { useState, useEffect } from 'react';
import { generatePlaceholderUrl, preloadImage } from '../../utils/imageUtils';
import { getProxiedImageUrl } from '../../utils/imageProxy';

interface LazyImageProps {
  src: string;
  alt: string;
  placeholderSrc?: string;
  className?: string;
  width?: number | string;
  height?: number | string;
  onLoad?: () => void;
  onError?: () => void;
  priority?: boolean;
  decorative?: boolean; // New prop to indicate if image is decorative
}

/**
 * LazyImage component with progressive loading and placeholder support
 */
const LazyImage: React.FC<LazyImageProps> = ({
  src,
  alt,
  placeholderSrc,
  className = '',
  width,
  height,
  onLoad,
  onError,
  priority = false,
  decorative = false
}) => {
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState(false);
  const [imageAttempts, setImageAttempts] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  
  // Use JPG placeholder as fallback
  const fallbackImage = '/placeholder-cover.jpg';
  
  // Get the proxied URL for external images
  const proxiedSrc = getProxiedImageUrl(src);
  
  // Reset state when src changes
  useEffect(() => {
    setLoaded(false);
    setError(false);
    setImageAttempts(0);
    setIsLoading(true);
  }, [proxiedSrc]);

  const handleLoad = () => {
    setLoaded(true);
    setIsLoading(false);
    if (onLoad) onLoad();
  };

  const handleError = () => {
    console.log('Image failed to load:', proxiedSrc, 'Attempt:', imageAttempts + 1);
    setImageAttempts(prev => prev + 1);
    setIsLoading(false);
    setError(true);
    if (onError) onError();
  };

  return (
    <div className={`relative ${className}`} style={{ width, height }}>
      {/* Show loading state */}
      {isLoading && !loaded && !error && (
        <div className="absolute inset-0 flex items-center justify-center bg-gray-800" aria-hidden="true">
          <div className="w-8 h-8 border-2 border-red-600 border-t-transparent rounded-full animate-spin" role="status">
            <span className="sr-only">Loading image...</span>
          </div>
        </div>
      )}
      
      {/* Main image */}
      <img
        src={error ? fallbackImage : proxiedSrc}
        alt={decorative ? "" : alt} // Empty alt for decorative images
        aria-hidden={decorative}
        loading="lazy"
        className={`w-full h-full object-cover transition-opacity duration-300 ${loaded ? 'opacity-100' : 'opacity-0'}`}
        onLoad={handleLoad}
        onError={handleError}
      />
      
      {/* Debug info in development */}
      {process.env.NODE_ENV === 'development' && error && (
        <div className="absolute top-0 left-0 bg-red-500 text-white text-xs p-1 opacity-75">
          Failed: {proxiedSrc.length > 30 ? proxiedSrc.substring(0, 30) + '...' : proxiedSrc}
        </div>
      )}
    </div>
  );
};

export default LazyImage;