import { Router } from 'express';

/**
 * Base interface for all controllers
 * Defines common functionality that all controllers should implement
 */
export interface BaseController {
  /**
   * Get the router for this controller
   * This method should return an Express router with all routes defined
   */
  getRouter(): Router;
}