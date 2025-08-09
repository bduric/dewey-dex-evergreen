/**
 * Cover image utilities for catalog items
 */

/**
 * Get a deterministic cover image based on item properties
 * @param title Book title
 * @param authors Array of authors
 * @param isbn ISBN if available
 * @returns URL to a deterministic cover image
 */
export const getDeterministicCover = (title: string, authors: string[] = [], isbn?: string): string => {
  // First try to get a real cover from Open Library API
  if (isbn) {
    return `https://covers.openlibrary.org/b/isbn/${isbn}-M.jpg`;
  }
  
  // If no ISBN, try to get cover by title (this is less reliable)
  if (title && title.trim()) {
    const cleanTitle = title.toLowerCase().replace(/[^a-z0-9]/g, '');
    if (cleanTitle) {
      // Try Open Library title search (this may not always work)
      return `https://covers.openlibrary.org/b/title/${encodeURIComponent(title)}-M.jpg`;
    }
  }
  
  // Fallback to local placeholder images
  const placeholders = [
    '/placeholder-cover.jpg',
    '/book-placeholder.svg',
    '/placeholder-cover.svg'
  ];
  
  // Create a simple hash to select a consistent placeholder
  const text = `${title}${authors[0] || ''}`.toLowerCase();
  let hash = 0;
  for (let i = 0; i < text.length; i++) {
    const char = text.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash; // Convert to 32-bit integer
  }
  
  const placeholderIndex = Math.abs(hash) % placeholders.length;
  return placeholders[placeholderIndex];
};

/**
 * Check if an image URL is likely to have CORS issues
 * @param url Image URL to check
 * @returns true if the URL is likely to have CORS issues
 */
export const hasCorsIssues = (url: string): boolean => {
  return url.includes('books.google.com') || 
         url.includes('googleusercontent.com');
};

/**
 * Get a safe image URL that avoids CORS issues
 * @param originalUrl Original image URL
 * @param title Book title for fallback
 * @param authors Authors for fallback
 * @param isbn ISBN for fallback
 * @returns Safe image URL
 */
export const getSafeImageUrl = (originalUrl: string, title: string, authors: string[] = [], isbn?: string): string => {
  // If the original URL has CORS issues, use our image proxy
  if (hasCorsIssues(originalUrl)) {
    const apiUrl = process.env.REACT_APP_API_URL || 'http://localhost:3001';
    return `${apiUrl}/api/image-proxy?url=${encodeURIComponent(originalUrl)}`;
  }
  
  return originalUrl;
};

/**
 * Get a proxied image URL for external images
 * @param originalUrl Original image URL
 * @returns Proxied image URL
 */
export const getProxiedImageUrl = (originalUrl: string): string => {
  if (!originalUrl || originalUrl.startsWith('/') || originalUrl.startsWith('data:')) {
    return originalUrl;
  }
  
  const apiUrl = process.env.REACT_APP_API_URL || 'http://localhost:3001';
  return `${apiUrl}/api/image-proxy?url=${encodeURIComponent(originalUrl)}`;
};

