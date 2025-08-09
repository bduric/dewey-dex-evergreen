import { IIDProcessingService } from './interfaces/IIDProcessingService';
import { IDProcessingRequest, IDProcessingResult } from '@shared/types/idProcessing';
import { IDProcessingQueue } from './IDProcessingQueue';

/**
 * Queued ID Processing Service
 * Wraps the ID processing functionality with async queue processing
 */
export class QueuedIDProcessingService implements IIDProcessingService {
  private queue: IDProcessingQueue;

  constructor() {
    this.queue = new IDProcessingQueue();
  }

  /**
   * Process an ID image through the async queue
   * @param request ID processing request
   * @returns Promise resolving to processing result
   */
  async processIDImage(request: IDProcessingRequest): Promise<IDProcessingResult> {
    return this.queue.enqueue(request);
  }

  /**
   * Get queue statistics
   * @returns Queue statistics
   */
  getQueueStats(): {
    queueLength: number;
    currentlyProcessing: number;
    maxConcurrentProcessing: number;
  } {
    return this.queue.getQueueStats();
  }

  /**
   * Update queue configuration
   * @param config Queue configuration
   */
  updateQueueConfig(config: {
    maxConcurrentProcessing?: number;
    maxRetries?: number;
    retryDelayMs?: number;
  }): void {
    this.queue.updateConfig(config);
  }

  /**
   * Clear the queue (for testing/shutdown)
   */
  clearQueue(): void {
    this.queue.clearQueue();
  }
}