/**
 * Utility functions for handling image URLs through the backend proxy
 */

/**
 * Convert an external image URL to use our backend proxy
 * This helps avoid CORS issues with external image sources
 */
export function getProxiedImageUrl(originalUrl: string | undefined): string {
  if (!originalUrl) {
    return '/placeholder-cover.jpg';
  }

  // If it's already a local URL, return as-is
  if (originalUrl.startsWith('/') || originalUrl.startsWith(window.location.origin)) {
    return originalUrl;
  }

  // For external URLs, use our proxy
  const apiBase = import.meta.env.VITE_API_BASE_URL || 'http://localhost:3001/api';
  return `${apiBase}/image-proxy?url=${encodeURIComponent(originalUrl)}`;
}

/**
 * Check if an image URL needs proxying
 */
export function needsProxy(url: string | undefined): boolean {
  if (!url) return false;
  
  // Local URLs don't need proxying
  if (url.startsWith('/') || url.startsWith(window.location.origin)) {
    return false;
  }
  
  // External URLs need proxying
  return true;
}

/**
 * Get the best available image URL, with fallback handling
 */
export function getBestImageUrl(
  primaryUrl: string | undefined,
  fallbackUrl: string | undefined = '/placeholder-cover.jpg'
): string {
  if (primaryUrl && primaryUrl.trim()) {
    return getProxiedImageUrl(primaryUrl);
  }
  
  return fallbackUrl || '/placeholder-cover.jpg';
}