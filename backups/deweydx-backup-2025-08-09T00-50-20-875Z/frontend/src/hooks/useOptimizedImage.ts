import { useState, useEffect } from 'react';
import { preloadImage, imageExists, generatePlaceholderUrl } from '../utils/imageUtils';
import { usePerformanceTracking } from './usePerformanceTracking';

interface UseOptimizedImageOptions {
  priority?: boolean;
  quality?: 'low' | 'medium' | 'high';
  placeholder?: boolean;
}

interface UseOptimizedImageResult {
  src: string;
  placeholderSrc: string | undefined;
  isLoading: boolean;
  isError: boolean;
  aspectRatio: number | undefined;
}

/**
 * Hook for optimizing image loading with performance tracking
 * @param originalSrc Original image source URL
 * @param options Image loading options
 * @returns Optimized image data
 */
export function useOptimizedImage(
  originalSrc: string | undefined,
  options: UseOptimizedImageOptions = {}
): UseOptimizedImageResult {
  const [src, setSrc] = useState<string>(originalSrc || '');
  const [placeholderSrc, setPlaceholderSrc] = useState<string | undefined>(undefined);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isError, setIsError] = useState<boolean>(false);
  const [aspectRatio, setAspectRatio] = useState<number | undefined>(undefined);
  
  const { priority = false, quality = 'high', placeholder = true } = options;
  const performance = usePerformanceTracking('useOptimizedImage');
  
  useEffect(() => {
    if (!originalSrc) {
      setIsError(true);
      setIsLoading(false);
      return;
    }
    
    // Reset state when source changes
    setSrc(originalSrc);
    setIsLoading(true);
    setIsError(false);
    
    // Start tracking load time
    const startTime = performance.now();
    
    // Generate placeholder if needed
    if (placeholder) {
      setPlaceholderSrc(generatePlaceholderUrl(originalSrc));
    }
    
    // Check if image exists
    imageExists(originalSrc).then((exists) => {
      if (!exists) {
        setIsError(true);
        setIsLoading(false);
        return;
      }
      
      // Preload image if it has priority
      if (priority) {
        preloadImage(originalSrc)
          .then((img) => {
            // Calculate aspect ratio
            setAspectRatio(img.width / img.height);
            setIsLoading(false);
            
            // Track load time
            const loadTime = performance.now() - startTime;
            performance.trackResourceLoad(originalSrc, loadTime);
          })
          .catch(() => {
            setIsError(true);
            setIsLoading(false);
          });
      } else {
        // For non-priority images, we'll let the browser handle loading
        // but still track when the image is loaded
        const img = new Image();
        img.onload = () => {
          setAspectRatio(img.width / img.height);
          setIsLoading(false);
          
          // Track load time
          const loadTime = performance.now() - startTime;
          performance.trackResourceLoad(originalSrc, loadTime);
        };
        img.onerror = () => {
          setIsError(true);
          setIsLoading(false);
        };
        img.src = originalSrc;
      }
    });
  }, [originalSrc, priority, placeholder, quality]);
  
  return {
    src,
    placeholderSrc,
    isLoading,
    isError,
    aspectRatio
  };
}

export default useOptimizedImage;