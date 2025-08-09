/**
 * Mock Redis client for testing
 */
export class MockRedisClient {
  private store: Map<string, string> = new Map();

  /**
   * Get a value from the mock Redis store
   * @param key The key to get
   * @returns The value or null if not found
   */
  public async get(key: string): Promise<string | null> {
    return this.store.get(key) || null;
  }

  /**
   * Set a value in the mock Redis store with expiration
   * @param key The key to set
   * @param ttl Time to live in seconds (ignored in mock)
   * @param value The value to set
   */
  public async setEx(key: string, ttl: number, value: string): Promise<void> {
    this.store.set(key, value);
  }

  /**
   * Delete a key from the mock Redis store
   * @param key The key to delete
   */
  public async del(key: string): Promise<void> {
    this.store.delete(key);
  }

  /**
   * Close the mock Redis connection (no-op)
   */
  public async close(): Promise<void> {
    // No-op
  }
}