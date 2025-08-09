/**
 * Preload an image and return a promise that resolves when the image is loaded
 * @param src Image source URL
 * @returns Promise that resolves when the image is loaded
 */
export const preloadImage = (src: string): Promise<HTMLImageElement> => {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
};

/**
 * Generate a low-quality image placeholder URL
 * @param originalUrl Original image URL
 * @param width Width of the placeholder
 * @returns Placeholder image URL
 */
export const generatePlaceholderUrl = (originalUrl: string, width: number = 20): string => {
  // In a real implementation, this would call an image processing service
  // For now, we'll just return a placeholder
  if (originalUrl.startsWith('http')) {
    // For external URLs, we can't easily generate a placeholder
    return '/placeholder-cover.jpg';
  }
  
  // For internal URLs, we could append query parameters for resizing
  // This is just a placeholder implementation
  return originalUrl;
};

/**
 * Check if an image exists
 * @param url Image URL to check
 * @returns Promise that resolves to true if the image exists, false otherwise
 */
export const imageExists = async (url: string): Promise<boolean> => {
  try {
    const response = await fetch(url, { method: 'HEAD' });
    return response.ok;
  } catch (error) {
    return false;
  }
};

/**
 * Get image dimensions
 * @param url Image URL
 * @returns Promise that resolves to the image dimensions
 */
export const getImageDimensions = (url: string): Promise<{ width: number; height: number }> => {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      resolve({
        width: img.width,
        height: img.height
      });
    };
    img.onerror = reject;
    img.src = url;
  });
};