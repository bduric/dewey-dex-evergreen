/**
 * Base interface for all service classes
 * Defines common functionality that all services should implement
 */
export interface BaseService {
  /**
   * Initialize the service
   * This method should be called when the application starts
   */
  initialize?(): Promise<void>;
  
  /**
   * Shutdown the service gracefully
   * This method should be called when the application is shutting down
   */
  shutdown?(): Promise<void>;
}