/**
 * Performance monitoring utility for tracking and reporting frontend performance metrics
 */

// Define performance metric types
export interface PerformanceMetrics {
  // Navigation timing metrics
  timeToFirstByte?: number;
  domContentLoaded?: number;
  windowLoaded?: number;
  
  // Custom metrics
  timeToFirstRender?: number;
  timeToInteractive?: number;
  firstContentfulPaint?: number;
  largestContentfulPaint?: number;
  
  // Interaction metrics
  firstInputDelay?: number;
  cumulativeLayoutShift?: number;
  
  // Resource metrics
  resourceLoadTimes?: Record<string, number>;
  
  // Custom component metrics
  componentRenderTimes?: Record<string, number>;
}

class PerformanceMonitor {
  private metrics: PerformanceMetrics = {};
  private marks: Record<string, number> = {};
  private isEnabled: boolean = true;
  
  constructor() {
    // Initialize performance monitoring if the browser supports it
    this.isEnabled = typeof window !== 'undefined' && 
                    window.performance !== undefined && 
                    window.performance.mark !== undefined;
    
    if (this.isEnabled) {
      this.initializeNavigationMetrics();
      this.initializeObservers();
    }
  }
  
  /**
   * Initialize navigation timing metrics
   */
  private initializeNavigationMetrics(): void {
    window.addEventListener('load', () => {
      if (performance.timing) {
        const timing = performance.timing;
        
        // Calculate navigation timing metrics
        this.metrics.timeToFirstByte = timing.responseStart - timing.navigationStart;
        this.metrics.domContentLoaded = timing.domContentLoadedEventEnd - timing.navigationStart;
        this.metrics.windowLoaded = timing.loadEventEnd - timing.navigationStart;
        
        // Log initial metrics
        this.logMetrics('Navigation Timing Metrics');
      }
    });
  }
  
  /**
   * Initialize performance observers for modern metrics
   */
  private initializeObservers(): void {
    // Use Performance Observer API if available
    if (typeof PerformanceObserver !== 'undefined') {
      try {
        // First Contentful Paint
        const fcpObserver = new PerformanceObserver((entryList) => {
          const entries = entryList.getEntries();
          if (entries.length > 0) {
            this.metrics.firstContentfulPaint = entries[0].startTime;
            this.logMetrics('First Contentful Paint');
          }
        });
        fcpObserver.observe({ type: 'paint', buffered: true });
        
        // Largest Contentful Paint
        const lcpObserver = new PerformanceObserver((entryList) => {
          const entries = entryList.getEntries();
          if (entries.length > 0) {
            // We take the latest LCP value
            const lastEntry = entries[entries.length - 1];
            this.metrics.largestContentfulPaint = lastEntry.startTime;
            this.logMetrics('Largest Contentful Paint');
          }
        });
        lcpObserver.observe({ type: 'largest-contentful-paint', buffered: true });
        
        // First Input Delay
        const fidObserver = new PerformanceObserver((entryList) => {
          const entries = entryList.getEntries();
          if (entries.length > 0) {
            this.metrics.firstInputDelay = entries[0].processingStart - entries[0].startTime;
            this.logMetrics('First Input Delay');
          }
        });
        fidObserver.observe({ type: 'first-input', buffered: true });
        
        // Cumulative Layout Shift
        const clsObserver = new PerformanceObserver((entryList) => {
          let clsValue = 0;
          for (const entry of entryList.getEntries()) {
            if (!entry.hadRecentInput) {
              clsValue += (entry as any).value;
            }
          }
          this.metrics.cumulativeLayoutShift = clsValue;
          this.logMetrics('Cumulative Layout Shift');
        });
        clsObserver.observe({ type: 'layout-shift', buffered: true });
        
      } catch (e) {
        console.warn('Performance observer not fully supported', e);
      }
    }
  }
  
  /**
   * Mark the start of a performance measurement
   * @param name Name of the mark
   */
  public mark(name: string): void {
    if (!this.isEnabled) return;
    
    this.marks[name] = performance.now();
    try {
      performance.mark(`${name}_start`);
    } catch (e) {
      // Ignore errors
    }
  }
  
  /**
   * Measure the time since a mark was created
   * @param name Name of the mark
   * @param componentName Optional component name for grouping
   * @returns Time elapsed in milliseconds
   */
  public measure(name: string, componentName?: string): number {
    if (!this.isEnabled || !this.marks[name]) return 0;
    
    const startTime = this.marks[name];
    const endTime = performance.now();
    const duration = endTime - startTime;
    
    try {
      performance.mark(`${name}_end`);
      performance.measure(name, `${name}_start`, `${name}_end`);
    } catch (e) {
      // Ignore errors
    }
    
    // Store component render times if component name is provided
    if (componentName) {
      if (!this.metrics.componentRenderTimes) {
        this.metrics.componentRenderTimes = {};
      }
      this.metrics.componentRenderTimes[componentName] = duration;
    }
    
    return duration;
  }
  
  /**
   * Track resource load time
   * @param resourceUrl URL of the resource
   * @param loadTime Load time in milliseconds
   */
  public trackResourceLoad(resourceUrl: string, loadTime: number): void {
    if (!this.isEnabled) return;
    
    if (!this.metrics.resourceLoadTimes) {
      this.metrics.resourceLoadTimes = {};
    }
    
    // Extract resource type from URL
    const resourceType = this.getResourceTypeFromUrl(resourceUrl);
    const key = `${resourceType}:${resourceUrl.split('/').pop()}`;
    
    this.metrics.resourceLoadTimes[key] = loadTime;
  }
  
  /**
   * Get resource type from URL
   * @param url Resource URL
   * @returns Resource type
   */
  private getResourceTypeFromUrl(url: string): string {
    const extension = url.split('.').pop()?.toLowerCase();
    
    if (!extension) return 'unknown';
    
    if (['jpg', 'jpeg', 'png', 'gif', 'webp', 'svg'].includes(extension)) {
      return 'image';
    } else if (['js'].includes(extension)) {
      return 'script';
    } else if (['css'].includes(extension)) {
      return 'style';
    } else if (['woff', 'woff2', 'ttf', 'otf'].includes(extension)) {
      return 'font';
    } else {
      return extension;
    }
  }
  
  /**
   * Log performance metrics to console
   * @param label Label for the metrics
   */
  public logMetrics(label: string = 'Performance Metrics'): void {
    if (!this.isEnabled) return;
    
    console.group(`📊 ${label}`);
    console.table(this.metrics);
    console.groupEnd();
  }
  
  /**
   * Send metrics to analytics service
   * @param endpoint Analytics endpoint
   */
  public sendMetricsToAnalytics(endpoint: string): void {
    if (!this.isEnabled) return;
    
    try {
      // In a real app, you would send this to your analytics service
      // For now, we'll just log it
      console.log(`Sending metrics to ${endpoint}`, this.metrics);
      
      // Example of how you might send metrics to an analytics service
      // fetch(endpoint, {
      //   method: 'POST',
      //   headers: { 'Content-Type': 'application/json' },
      //   body: JSON.stringify(this.metrics)
      // });
    } catch (e) {
      console.error('Failed to send metrics to analytics', e);
    }
  }
  
  /**
   * Get all collected metrics
   * @returns Performance metrics
   */
  public getMetrics(): PerformanceMetrics {
    return { ...this.metrics };
  }
}

// Create singleton instance
export const performanceMonitor = new PerformanceMonitor();

// Create React hook for performance monitoring
export function usePerformanceMonitoring(componentName: string) {
  return {
    markRenderStart: () => performanceMonitor.mark(`render_${componentName}`),
    measureRenderTime: () => performanceMonitor.measure(`render_${componentName}`, componentName),
    trackResourceLoad: (url: string, time: number) => performanceMonitor.trackResourceLoad(url, time)
  };
}