/**
 * Image loading queue to prevent overwhelming the image proxy with requests
 */

class ImageLoadingQueue {
  private queue: Array<() => Promise<void>> = [];
  private activeRequests = 0;
  private maxConcurrentRequests = 5; // Limit concurrent image requests
  private requestDelay = 100; // Delay between requests in ms

  /**
   * Add an image loading request to the queue
   */
  async enqueue(loadFunction: () => Promise<void>): Promise<void> {
    return new Promise((resolve, reject) => {
      const wrappedFunction = async () => {
        try {
          await loadFunction();
          resolve();
        } catch (error) {
          reject(error);
        } finally {
          this.activeRequests--;
          this.processNext();
        }
      };

      this.queue.push(wrappedFunction);
      this.processNext();
    });
  }

  private async processNext(): Promise<void> {
    if (this.activeRequests >= this.maxConcurrentRequests || this.queue.length === 0) {
      return;
    }

    const nextRequest = this.queue.shift();
    if (nextRequest) {
      this.activeRequests++;
      
      // Add a small delay to prevent overwhelming the server
      if (this.activeRequests > 1) {
        await new Promise(resolve => setTimeout(resolve, this.requestDelay));
      }
      
      nextRequest();
    }
  }

  /**
   * Get current queue status
   */
  getStatus() {
    return {
      queueLength: this.queue.length,
      activeRequests: this.activeRequests,
      maxConcurrentRequests: this.maxConcurrentRequests
    };
  }
}

// Global instance
export const imageLoadingQueue = new ImageLoadingQueue();