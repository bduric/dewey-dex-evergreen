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
  const maxAttempts = 3;
  
  // Use JPG placeholder as fallback
  const fallbackImage = '/placeholder-cover.jpg';
  
  // Get the proxied URL for external images with cache buster if retrying
  const proxiedSrc = getProxiedImageUrl(src) + (imageAttempts > 0 ? `&retry=${imageAttempts}` : '');
  
  // Reset state when source image changes (but not when just retrying)
  useEffect(() => {
    setLoaded(false);
    setError(false);
    setImageAttempts(0);
    setIsLoading(true);
  }, [src]); // Only reset on src change, not proxiedSrc

  const handleLoad = () => {
    setLoaded(true);
    setIsLoading(false);
    setImageAttempts(0); // Reset attempts on successful load
    if (onLoad) onLoad();
  };

  const handleError = () => {
    const nextAttempt = imageAttempts + 1;
    console.log('Image failed to load:', src, 'Attempt:', nextAttempt);
    
    if (nextAttempt < maxAttempts) {
      // If we haven't reached max attempts, try again
      setImageAttempts(nextAttempt);
      setIsLoading(true); // Keep showing loading state
      // Don't set error yet since we're retrying
    } else {
      // If we've reached max attempts, show error state
      setIsLoading(false);
      setError(true);
      if (onError) onError();
    }
  };

  return (
    <div className={`relative ${className}`} style={{ width, height }}>
      {/* Show loading state with attempt counter in development */}
      {isLoading && !loaded && !error && (
        <div className="absolute inset-0 flex items-center justify-center bg-gray-800" aria-hidden="true">
          <div className="flex flex-col items-center">
            <div className="w-8 h-8 border-2 border-red-600 border-t-transparent rounded-full animate-spin" role="status">
              <span className="sr-only">Loading image...</span>
            </div>
            {process.env.NODE_ENV === 'development' && imageAttempts > 0 && (
              <div className="text-white text-xs mt-2">Attempt {imageAttempts + 1}/{maxAttempts}</div>
            )}
          </div>
        </div>
      )}
      
      {/* Main image */}
      <img
        key={imageAttempts} // Force new image element on retry
        src={error ? fallbackImage : proxiedSrc}
        alt={decorative ? "" : alt} // Empty alt for decorative images
        aria-hidden={decorative}
        loading={priority ? 'eager' : 'lazy'}
        className={`w-full h-full object-cover transition-opacity duration-300 ${loaded ? 'opacity-100' : 'opacity-0'}`}
        onLoad={handleLoad}
        onError={handleError}
      />
      
      {/* Error state */}
      {error && !isLoading && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-gray-800 bg-opacity-90 text-white">
          <svg className="w-8 h-8 mb-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
          </svg>
          <span className="text-sm">Failed to load image</span>
          {process.env.NODE_ENV === 'development' && (
            <div className="text-xs mt-1 max-w-[200px] truncate">
              {src}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default LazyImage;