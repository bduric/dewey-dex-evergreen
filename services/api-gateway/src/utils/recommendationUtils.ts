import { CatalogItem } from '@shared/types/catalog';

/**
 * Calculate text similarity using TF-IDF-like approach
 * @param text1 First text
 * @param text2 Second text
 * @returns Similarity score (0-1)
 */
export function calculateTextSimilarity(text1: string, text2: string): number {
  if (!text1 || !text2) return 0;
  
  // Convert to lowercase and split into words
  const words1 = text1.toLowerCase().split(/\W+/).filter(word => word.length > 2);
  const words2 = text2.toLowerCase().split(/\W+/).filter(word => word.length > 2);
  
  if (words1.length === 0 || words2.length === 0) return 0;
  
  // Create word frequency maps
  const freqMap1 = createWordFrequencyMap(words1);
  const freqMap2 = createWordFrequencyMap(words2);
  
  // Calculate cosine similarity
  return calculateCosineSimilarity(freqMap1, freqMap2);
}

/**
 * Create a word frequency map
 * @param words Array of words
 * @returns Map of word frequencies
 */
function createWordFrequencyMap(words: string[]): Map<string, number> {
  const freqMap = new Map<string, number>();
  
  for (const word of words) {
    const count = freqMap.get(word) || 0;
    freqMap.set(word, count + 1);
  }
  
  return freqMap;
}

/**
 * Calculate cosine similarity between two word frequency maps
 * @param map1 First word frequency map
 * @param map2 Second word frequency map
 * @returns Cosine similarity (0-1)
 */
function calculateCosineSimilarity(
  map1: Map<string, number>,
  map2: Map<string, number>
): number {
  let dotProduct = 0;
  let magnitude1 = 0;
  let magnitude2 = 0;
  
  // Calculate dot product
  for (const [word, count1] of map1.entries()) {
    const count2 = map2.get(word) || 0;
    dotProduct += count1 * count2;
  }
  
  // Calculate magnitudes
  for (const count of map1.values()) {
    magnitude1 += count * count;
  }
  
  for (const count of map2.values()) {
    magnitude2 += count * count;
  }
  
  magnitude1 = Math.sqrt(magnitude1);
  magnitude2 = Math.sqrt(magnitude2);
  
  // Avoid division by zero
  if (magnitude1 === 0 || magnitude2 === 0) return 0;
  
  return dotProduct / (magnitude1 * magnitude2);
}

/**
 * Calculate Jaccard similarity between two arrays
 * @param array1 First array
 * @param array2 Second array
 * @returns Jaccard similarity (0-1)
 */
export function calculateJaccardSimilarity(array1: string[], array2: string[]): number {
  if (array1.length === 0 && array2.length === 0) return 1;
  if (array1.length === 0 || array2.length === 0) return 0;

  // Convert arrays to lowercase for case-insensitive comparison
  const set1 = new Set(array1.map(item => item.toLowerCase()));
  const set2 = new Set(array2.map(item => item.toLowerCase()));

  // Calculate intersection
  const intersection = new Set([...set1].filter(item => set2.has(item)));

  // Calculate union
  const union = new Set([...set1, ...set2]);

  // Jaccard similarity = size of intersection / size of union
  return intersection.size / union.size;
}

/**
 * Filter out items that the user has already borrowed or interacted with
 * @param items List of catalog items
 * @param userInteractionIds IDs of items the user has already interacted with
 * @returns Filtered list of items
 */
export function filterOutUserInteractions(
  items: CatalogItem[],
  userInteractionIds: string[]
): CatalogItem[] {
  if (!userInteractionIds || userInteractionIds.length === 0) {
    return items;
  }
  
  return items.filter(item => !userInteractionIds.includes(item.id));
}

/**
 * Diversify recommendations to avoid too many similar items
 * @param items List of catalog items
 * @param maxItemsPerAuthor Maximum number of items per author
 * @param maxItemsPerGenre Maximum number of items per genre
 * @returns Diversified list of items
 */
export function diversifyRecommendations(
  items: CatalogItem[],
  maxItemsPerAuthor: number = 2,
  maxItemsPerGenre: number = 3
): CatalogItem[] {
  const result: CatalogItem[] = [];
  const authorCounts = new Map<string, number>();
  const genreCounts = new Map<string, number>();
  
  for (const item of items) {
    // Check if we should include this item based on author diversity
    const primaryAuthor = item.authors[0]?.toLowerCase() || '';
    const authorCount = authorCounts.get(primaryAuthor) || 0;
    
    if (primaryAuthor && authorCount >= maxItemsPerAuthor) {
      continue;
    }
    
    // Check if we should include this item based on genre diversity
    let shouldSkip = false;
    for (const genre of item.genres) {
      const genreLower = genre.toLowerCase();
      const genreCount = genreCounts.get(genreLower) || 0;
      
      if (genreCount >= maxItemsPerGenre) {
        shouldSkip = true;
        break;
      }
    }
    
    if (shouldSkip) {
      continue;
    }
    
    // Add the item to the result
    result.push(item);
    
    // Update counts
    if (primaryAuthor) {
      authorCounts.set(primaryAuthor, authorCount + 1);
    }
    
    for (const genre of item.genres) {
      const genreLower = genre.toLowerCase();
      const genreCount = genreCounts.get(genreLower) || 0;
      genreCounts.set(genreLower, genreCount + 1);
    }
  }
  
  return result;
}

/**
 * Track user interaction for collaborative filtering
 * @param userId User ID
 * @param catalogItemId Catalog item ID
 * @param interactionType Type of interaction
 * @param interactionValue Implicit rating value
 */
export async function trackUserInteraction(
  userId: string,
  catalogItemId: string,
  interactionType: string,
  interactionValue: number = 1.0
): Promise<void> {
  try {
    // Import here to avoid circular dependencies
    const { recommendationService } = await import('../services/RecommendationService');
    await recommendationService.trackUserInteraction(userId, catalogItemId, interactionType, interactionValue);
  } catch (error) {
    console.error('Error tracking user interaction:', error);
    // Don't throw error to avoid breaking the main functionality
  }
}