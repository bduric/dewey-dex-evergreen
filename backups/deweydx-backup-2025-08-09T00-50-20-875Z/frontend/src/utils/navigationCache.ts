// Simple navigation cache to improve performance
export class NavigationCache {
  private static instance: NavigationCache;
  private cache = new Map<string, { data: any; timestamp: number; ttl: number }>();

  static getInstance(): NavigationCache {
    if (!NavigationCache.instance) {
      NavigationCache.instance = new NavigationCache();
    }
    return NavigationCache.instance;
  }

  set(key: string, data: any, ttlMinutes: number = 15): void {
    const ttl = ttlMinutes * 60 * 1000; // Convert to milliseconds
    this.cache.set(key, {
      data,
      timestamp: Date.now(),
      ttl
    });
    console.log(`📦 Cached data for key: ${key}`);
  }

  get(key: string): any | null {
    const cached = this.cache.get(key);
    if (!cached) {
      console.log(`❌ No cache found for key: ${key}`);
      return null;
    }

    const isExpired = Date.now() - cached.timestamp > cached.ttl;
    if (isExpired) {
      console.log(`⏰ Cache expired for key: ${key}`);
      this.cache.delete(key);
      return null;
    }

    console.log(`✅ Using cached data for key: ${key}`);
    return cached.data;
  }

  clear(): void {
    this.cache.clear();
    console.log('🗑️ Navigation cache cleared');
  }

  has(key: string): boolean {
    const cached = this.cache.get(key);
    if (!cached) return false;
    
    const isExpired = Date.now() - cached.timestamp > cached.ttl;
    if (isExpired) {
      this.cache.delete(key);
      return false;
    }
    
    return true;
  }
}

export const navigationCache = NavigationCache.getInstance();