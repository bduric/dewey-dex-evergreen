import { IDProcessingRequest, IDProcessingResult } from '@shared/types/idProcessing';
import { IDProcessingService } from './IDProcessingService';
import { logger } from '../utils/logger';

/**
 * Queue item for ID processing
 */
interface QueueItem {
  id: string;
  request: IDProcessingRequest;
  resolve: (result: IDProcessingResult) => void;
  reject: (error: Error) => void;
  retryCount: number;
  maxRetries: number;
  createdAt: Date;
}

/**
 * Async processing queue for ID OCR processing
 * Handles queuing, processing, and retry logic for ID image processing
 */
export class IDProcessingQueue {
  private queue: QueueItem[] = [];
  private processing = false;
  private processingService: IDProcessingService;
  private maxConcurrentProcessing = 3;
  private currentlyProcessing = 0;
  private maxRetries = 3;
  private retryDelayMs = 1000;

  constructor() {
    this.processingService = new IDProcessingService();
  }

  /**
   * Add an ID processing request to the queue
   * @param request ID processing request
   * @returns Promise that resolves with processing result
   */
  async enqueue(request: IDProcessingRequest): Promise<IDProcessingResult> {
    return new Promise((resolve, reject) => {
      const queueItem: QueueItem = {
        id: `queue_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
        request,
        resolve,
        reject,
        retryCount: 0,
        maxRetries: this.maxRetries,
        createdAt: new Date()
      };

      this.queue.push(queueItem);
      logger.info(`Added item to ID processing queue: ${queueItem.id}`, {
        queueLength: this.queue.length,
        currentlyProcessing: this.currentlyProcessing
      });

      // Start processing if not already running
      this.processQueue();
    });
  }

  /**
   * Process items in the queue
   */
  private async processQueue(): Promise<void> {
    if (this.processing || this.currentlyProcessing >= this.maxConcurrentProcessing) {
      return;
    }

    this.processing = true;

    while (this.queue.length > 0 && this.currentlyProcessing < this.maxConcurrentProcessing) {
      const item = this.queue.shift();
      if (item) {
        this.processItem(item);
      }
    }

    this.processing = false;
  }

  /**
   * Process a single queue item
   * @param item Queue item to process
   */
  private async processItem(item: QueueItem): Promise<void> {
    this.currentlyProcessing++;
    
    try {
      logger.info(`Processing ID queue item: ${item.id}`, {
        retryCount: item.retryCount,
        queueLength: this.queue.length
      });

      const result = await this.processingService.processIDImage(item.request);
      
      logger.info(`Successfully processed ID queue item: ${item.id}`, {
        processingTime: result.processingTimeMs,
        confidence: result.confidence
      });

      item.resolve(result);

    } catch (error) {
      logger.error(`Error processing ID queue item: ${item.id}`, {
        error: error instanceof Error ? error.message : 'Unknown error',
        retryCount: item.retryCount,
        maxRetries: item.maxRetries
      });

      // Check if we should retry
      if (item.retryCount < item.maxRetries) {
        item.retryCount++;
        
        // Add delay before retry
        setTimeout(() => {
          this.queue.unshift(item); // Add back to front of queue for retry
          this.processQueue();
        }, this.retryDelayMs * item.retryCount); // Exponential backoff

        logger.info(`Retrying ID queue item: ${item.id}`, {
          retryCount: item.retryCount,
          delayMs: this.retryDelayMs * item.retryCount
        });

      } else {
        // Max retries exceeded, reject the promise
        const finalError = error instanceof Error ? error : new Error('Unknown processing error');
        item.reject(finalError);
        
        logger.error(`Max retries exceeded for ID queue item: ${item.id}`, {
          maxRetries: item.maxRetries,
          finalError: finalError.message
        });
      }
    } finally {
      this.currentlyProcessing--;
      
      // Continue processing queue if there are more items
      if (this.queue.length > 0) {
        this.processQueue();
      }
    }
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
    return {
      queueLength: this.queue.length,
      currentlyProcessing: this.currentlyProcessing,
      maxConcurrentProcessing: this.maxConcurrentProcessing
    };
  }

  /**
   * Clear the queue (for testing/shutdown)
   */
  clearQueue(): void {
    // Reject all pending items
    this.queue.forEach(item => {
      item.reject(new Error('Queue cleared'));
    });
    
    this.queue = [];
    logger.info('ID processing queue cleared');
  }

  /**
   * Update queue configuration
   * @param config Queue configuration
   */
  updateConfig(config: {
    maxConcurrentProcessing?: number;
    maxRetries?: number;
    retryDelayMs?: number;
  }): void {
    if (config.maxConcurrentProcessing !== undefined) {
      this.maxConcurrentProcessing = config.maxConcurrentProcessing;
    }
    if (config.maxRetries !== undefined) {
      this.maxRetries = config.maxRetries;
    }
    if (config.retryDelayMs !== undefined) {
      this.retryDelayMs = config.retryDelayMs;
    }

    logger.info('ID processing queue configuration updated', config);
  }
}