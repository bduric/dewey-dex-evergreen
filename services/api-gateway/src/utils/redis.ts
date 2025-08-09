import { createClient, RedisClientType } from 'redis';
import { logger } from './logger';
import { config } from '../config';

/**
 * Default TTL values for different types of cached data (in seconds)
 */
export const CACHE_TTL = {
  CATALOG_ITEM: 3600, // 1 hour
  CATALOG_CATEGORY: 7200, // 2 hours
  CATALOG_SEARCH: 1800, // 30 minutes
  USER_PROFILE: 1800, // 30 minutes
  RECOMMENDATIONS: 1800, // 30 minutes
  NEW_ARRIVALS: 3600, // 1 hour
  TOP_TITLES: 7200, // 2 hours
};

/**
 * Cache key prefixes for different data types
 */
export const CACHE_PREFIX = {
  CATALOG_ITEM: 'catalog:item:',
  CATALOG_CATEGORY: 'catalog:category:',
  CATALOG_SEARCH: 'catalog:search:',
  USER_PROFILE: 'user:profile:',
  USER_LIST: 'user:list:',
  RECOMMENDATIONS: 'recommendations:',
  NEW_ARRIVALS: 'new-arrivals',
  TOP_TITLES: 'top-titles',
};

/**
 * Enhanced Redis client wrapper with pattern-based operations and caching strategies
 */
export class RedisClient {
  private client: RedisClientType | null = null;
  private isConnected: boolean = false;
  private isRedisAvailable: boolean = false;

  constructor() {
    this.initializeClient();
  }

  private async initializeClient(): Promise<void> {
    try {
      this.client = createClient({
        url: config.redis.url
      });

      this.client.on('error', (err) => {
        // Silently handle Redis errors - don't spam logs
        this.isConnected = false;
        this.isRedisAvailable = false;
      });

      this.client.on('connect', () => {
        logger.info('Redis client connected');
        this.isConnected = true;
        this.isRedisAvailable = true;
      });

      // Try to connect to Redis
      await this.connect();
    } catch (error) {
      // Redis is not available, continue without it
      this.isRedisAvailable = false;
      this.client = null;
    }
  }

  /**
   * Connect to Redis
   */
  private async connect(): Promise<void> {
    try {
      if (!this.isConnected && this.client) {
        await this.client.connect();
      }
    } catch (error) {
      // Silently fail if Redis is not available
      this.isRedisAvailable = false;
      this.isConnected = false;
    }
  }

  /**
   * Get a value from Redis
   * @param key The key to get
   * @returns The value or null if not found
   */
  public async get(key: string): Promise<string | null> {
    try {
      if (!this.isRedisAvailable || !this.client) return null;
      await this.ensureConnection();
      return await this.client.get(key);
    } catch (error) {
      return null;
    }
  }

  /**
   * Get multiple values from Redis by keys
   * @param keys Array of keys to get
   * @returns Array of values (null for keys not found)
   */
  public async mget(keys: string[]): Promise<(string | null)[]> {
    try {
      if (keys.length === 0) return [];
      if (!this.isRedisAvailable || !this.client) return keys.map(() => null);
      
      await this.ensureConnection();
      return await this.client.mGet(keys);
    } catch (error) {
      return keys.map(() => null);
    }
  }

  /**
   * Get a JSON value from Redis and parse it
   * @param key The key to get
   * @returns The parsed JSON value or null if not found
   */
  public async getJSON<T>(key: string): Promise<T | null> {
    try {
      const value = await this.get(key);
      if (!value) return null;
      return JSON.parse(value) as T;
    } catch (error) {
      // Silently fail if Redis is not available
      return null;
    }
  }

  /**
   * Set a value in Redis with expiration
   * @param key The key to set
   * @param ttl Time to live in seconds
   * @param value The value to set
   */
  public async setEx(key: string, ttl: number, value: string): Promise<void> {
    try {
      if (!this.isRedisAvailable || !this.client) return;
      await this.ensureConnection();
      await this.client.setEx(key, ttl, value);
    } catch (error) {
      // Silently fail if Redis is not available
    }
  }

  /**
   * Set a JSON value in Redis with expiration
   * @param key The key to set
   * @param ttl Time to live in seconds
   * @param value The object to serialize and store
   */
  public async setJSON<T>(key: string, ttl: number, value: T): Promise<void> {
    try {
      const serialized = JSON.stringify(value);
      await this.setEx(key, ttl, serialized);
    } catch (error) {
      // Silently fail if Redis is not available
    }
  }

  /**
   * Delete a key from Redis
   * @param key The key to delete
   */
  public async del(key: string): Promise<void> {
    try {
      if (!this.isRedisAvailable || !this.client) return;
      await this.ensureConnection();
      await this.client.del(key);
    } catch (error) {
      // Silently fail if Redis is not available
    }
  }

  /**
   * Delete multiple keys from Redis
   * @param keys Array of keys to delete
   */
  public async mDel(keys: string[]): Promise<void> {
    try {
      if (keys.length === 0) return;
      if (!this.isRedisAvailable || !this.client) return;
      
      await this.ensureConnection();
      await this.client.del(keys);
    } catch (error) {
      // Silently fail if Redis is not available
    }
  }

  /**
   * Find keys matching a pattern
   * @param pattern The pattern to match (e.g., "user:*")
   * @returns Array of matching keys
   */
  public async keys(pattern: string): Promise<string[]> {
    try {
      if (!this.isRedisAvailable || !this.client) return [];
      await this.ensureConnection();
      return await this.client.keys(pattern);
    } catch (error) {
      return [];
    }
  }

  /**
   * Delete all keys matching a pattern
   * @param pattern The pattern to match (e.g., "user:*")
   * @returns Number of keys deleted
   */
  public async deleteByPattern(pattern: string): Promise<number> {
    try {
      const keys = await this.keys(pattern);
      if (keys.length === 0) return 0;
      
      await this.mDel(keys);
      return keys.length;
    } catch (error) {
      // Silently fail if Redis is not available
      return 0;
    }
  }

  /**
   * Check if a key exists in Redis
   * @param key The key to check
   * @returns True if the key exists, false otherwise
   */
  public async exists(key: string): Promise<boolean> {
    try {
      if (!this.isRedisAvailable || !this.client) return false;
      await this.ensureConnection();
      const result = await this.client.exists(key);
      return result === 1;
    } catch (error) {
      return false;
    }
  }

  /**
   * Set key expiration time
   * @param key The key to set expiration for
   * @param ttl Time to live in seconds
   */
  public async expire(key: string, ttl: number): Promise<void> {
    try {
      if (!this.isRedisAvailable || !this.client) return;
      await this.ensureConnection();
      await this.client.expire(key, ttl);
    } catch (error) {
      // Silently fail if Redis is not available
    }
  }

  /**
   * Increment a counter in Redis
   * @param key The key to increment
   * @param increment The amount to increment by (default: 1)
   * @returns The new value
   */
  public async increment(key: string, increment: number = 1): Promise<number> {
    try {
      if (!this.isRedisAvailable || !this.client) return 0;
      await this.ensureConnection();
      return await this.client.incrBy(key, increment);
    } catch (error) {
      return 0;
    }
  }

  /**
   * Add multiple items to a set
   * @param key The set key
   * @param members Members to add to the set
   * @returns Number of members added
   */
  public async sAdd(key: string, members: string[]): Promise<number> {
    try {
      if (members.length === 0) return 0;
      if (!this.isRedisAvailable || !this.client) return 0;
      
      await this.ensureConnection();
      return await this.client.sAdd(key, members);
    } catch (error) {
      return 0;
    }
  }

  /**
   * Get all members of a set
   * @param key The set key
   * @returns Array of set members
   */
  public async sMembers(key: string): Promise<string[]> {
    try {
      if (!this.isRedisAvailable || !this.client) return [];
      await this.ensureConnection();
      return await this.client.sMembers(key);
    } catch (error) {
      return [];
    }
  }

  /**
   * Ensure Redis connection is established
   */
  private async ensureConnection(): Promise<void> {
    if (!this.isConnected && this.isRedisAvailable) {
      await this.connect();
    }
  }

  /**
   * Close Redis connection
   */
  public async close(): Promise<void> {
    try {
      if (this.isConnected && this.client) {
        await this.client.quit();
        this.isConnected = false;
      }
    } catch (error) {
      // Silently fail if Redis is not available
    }
  }
}