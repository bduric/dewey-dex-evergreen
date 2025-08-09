/**
 * Database connection pool manager
 * Optimizes database connections and provides monitoring
 */

import { Pool, PoolClient } from 'pg';
import { config } from '../config';
import { logger } from './logger';

/**
 * Database connection pool configuration
 */
const poolConfig = {
  connectionString: config.database.url,
  max: config.database.poolSize || 20, // Maximum number of clients in the pool
  idleTimeoutMillis: 30000, // How long a client is allowed to remain idle before being closed
  connectionTimeoutMillis: 2000, // How long to wait for a connection
};

/**
 * Create a singleton database connection pool
 */
class DatabasePool {
  private static instance: DatabasePool;
  private pool: Pool;
  private activeConnections: number = 0;
  private queryCount: number = 0;
  private lastHealthCheck: number = Date.now();
  
  private constructor() {
    this.pool = new Pool(poolConfig);
    
    // Log pool events
    this.pool.on('connect', () => {
      this.activeConnections++;
      logger.debug('Database connection established', { 
        activeConnections: this.activeConnections 
      });
    });
    
    this.pool.on('error', (err) => {
      logger.error('Unexpected database pool error', { error: err });
    });
    
    this.pool.on('remove', () => {
      this.activeConnections--;
      logger.debug('Database connection closed', { 
        activeConnections: this.activeConnections 
      });
    });
    
    // Start health check interval
    setInterval(() => this.healthCheck(), 60000); // Every minute
  }
  
  /**
   * Get the database pool instance
   * @returns Database pool instance
   */
  public static getInstance(): DatabasePool {
    if (!DatabasePool.instance) {
      DatabasePool.instance = new DatabasePool();
    }
    return DatabasePool.instance;
  }
  
  /**
   * Get the database pool
   * @returns Database pool
   */
  public getPool(): Pool {
    return this.pool;
  }
  
  /**
   * Get a client from the pool
   * @returns Database client
   */
  public async getClient(): Promise<PoolClient> {
    try {
      const client = await this.pool.connect();
      this.queryCount++;
      return client;
    } catch (error) {
      logger.error('Error getting database client from pool', { error });
      throw error;
    }
  }
  
  /**
   * Execute a query with performance tracking
   * @param text SQL query text
   * @param params Query parameters
   * @param name Optional query name for tracking
   * @returns Query result
   */
  public async query<T>(text: string, params: any[] = [], name?: string): Promise<T> {
    const startTime = process.hrtime();
    this.queryCount++;
    
    try {
      const result = await this.pool.query(text, params);
      
      // Calculate execution time
      const diff = process.hrtime(startTime);
      const executionTime = (diff[0] * 1e3 + diff[1] / 1e6).toFixed(2);
      
      // Log slow queries
      if (parseFloat(executionTime) > 100) {
        logger.warn('Slow database query detected', {
          queryName: name || 'unnamed query',
          executionTime: `${executionTime}ms`,
          rowCount: result.rowCount
        });
      }
      
      return result as unknown as T;
    } catch (error) {
      // Calculate execution time even for failed queries
      const diff = process.hrtime(startTime);
      const executionTime = (diff[0] * 1e3 + diff[1] / 1e6).toFixed(2);
      
      // Log error with execution time
      logger.error('Database query error', {
        queryName: name || 'unnamed query',
        executionTime: `${executionTime}ms`,
        error,
        query: text,
        params
      });
      
      throw error;
    }
  }
  
  /**
   * Perform a health check on the database pool
   */
  private async healthCheck(): Promise<void> {
    try {
      const now = Date.now();
      const timeSinceLastCheck = now - this.lastHealthCheck;
      this.lastHealthCheck = now;
      
      // Get pool statistics
      const idleCount = this.pool.idleCount;
      const totalCount = this.pool.totalCount;
      const waitingCount = this.pool.waitingCount;
      
      // Calculate queries per second
      const qps = this.queryCount / (timeSinceLastCheck / 1000);
      this.queryCount = 0; // Reset counter
      
      // Log pool statistics
      logger.info('Database pool health check', {
        activeConnections: this.activeConnections,
        idleConnections: idleCount,
        totalConnections: totalCount,
        waitingClients: waitingCount,
        queriesPerSecond: qps.toFixed(2)
      });
      
      // Test a simple query to verify connection
      await this.pool.query('SELECT 1');
    } catch (error) {
      logger.error('Database health check failed', { error });
    }
  }
  
  /**
   * Close the database pool
   */
  public async close(): Promise<void> {
    try {
      await this.pool.end();
      logger.info('Database pool closed');
    } catch (error) {
      logger.error('Error closing database pool', { error });
      throw error;
    }
  }
}

// Export the database pool instance
export const dbPool = DatabasePool.getInstance();

// Export a function to get a client from the pool
export async function getDbClient(): Promise<PoolClient> {
  return dbPool.getClient();
}

// Export a function to execute a query
export async function executeQuery<T>(
  text: string, 
  params: any[] = [], 
  name?: string
): Promise<T> {
  return dbPool.query<T>(text, params, name);
}