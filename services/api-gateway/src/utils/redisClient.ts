import { createClient } from 'redis';

/**
 * Redis client for caching
 * Used for caching external API responses and other frequently accessed data
 */
class RedisClient {
  private client: ReturnType<typeof createClient> | null = null;
  private _isReady: boolean = false;

  /**
   * Initialize Redis client
   */
  constructor() {
    this.initializeClient();
  }

  /**
   * Initialize Redis client connection
   */
  private async initializeClient(): Promise<void> {
    try {
      // Check if Redis is enabled via environment variable
      const redisEnabled = process.env.REDIS_ENABLED === 'true';
      
      if (!redisEnabled) {
        // Silently disable Redis
        return;
      }
      
      const redisUrl = process.env.REDIS_URL || 'redis://localhost:6379';
      
      this.client = createClient({
        url: redisUrl
      });
      
      // Set up event handlers
      this.client.on('error', (err) => {
        // Silently handle Redis errors
        this._isReady = false;
      });
      
      this.client.on('ready', () => {
        console.log('Redis client connected and ready');
        this._isReady = true;
      });
      
      this.client.on('reconnecting', () => {
        this._isReady = false;
      });
      
      this.client.on('end', () => {
        this._isReady = false;
      });
      
      // Connect to Redis
      await this.client.connect();
    } catch (error) {
      // Silently fail if Redis is not available
      this._isReady = false;
    }
  }

  /**
   * Check if Redis client is ready
   */
  get isReady(): boolean {
    return this._isReady && this.client !== null;
  }

  /**
   * Get value from Redis
   * @param key Cache key
   * @returns Cached value or null if not found
   */
  async get(key: string): Promise<string | null> {
    if (!this.isReady) {
      return null;
    }
    
    try {
      return await this.client!.get(key);
    } catch (error) {
      // Silently fail if Redis is not available
      return null;
    }
  }

  /**
   * Set value in Redis
   * @param key Cache key
   * @param value Value to cache
   * @param options Redis set options (e.g., expiration)
   * @returns Success status
   */
  async set(key: string, value: string, options?: any): Promise<boolean> {
    if (!this.isReady) {
      return false;
    }
    
    try {
      await this.client!.set(key, value, options);
      return true;
    } catch (error) {
      // Silently fail if Redis is not available
      return false;
    }
  }

  /**
   * Delete value from Redis
   * @param key Cache key
   * @returns Success status
   */
  async del(key: string): Promise<boolean> {
    if (!this.isReady) {
      return false;
    }
    
    try {
      await this.client!.del(key);
      return true;
    } catch (error) {
      // Silently fail if Redis is not available
      return false;
    }
  }

  /**
   * Close Redis connection
   */
  async close(): Promise<void> {
    if (this.client && this.isReady) {
      await this.client.quit();
      this._isReady = false;
    }
  }
}

// Export a singleton instance
export const redisClient = new RedisClient();