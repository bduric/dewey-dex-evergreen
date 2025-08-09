/**
 * Frontend performance metrics collection utility
 * Collects and reports Web Vitals and custom performance metrics
 */

import { performanceMonitor } from './performanceMonitor';

/**
 * Web Vitals metrics
 */
interface WebVitalsMetrics {
  FCP: number; // First Contentful Paint
  LCP: number; // Largest Contentful Paint
  FID: number; // First Input Delay
  CLS: number; // Cumulative Layout Shift
  TTFB: number; // Time to First Byte
  TTI: number; // Time to Interactive
}

/**
 * Custom performance metrics
 */
interface CustomMetrics {
  initialLoadTime: number;
  jsExecutionTime: number;
  resourceLoadTime: number;
  apiResponseTimes: Record<string, number>;
  componentRenderTimes: Record<string, number>;
  interactionTimes: Record<string, number>;
}

/**
 * Performance metrics collector
 */
class PerformanceMetricsCollector {
  private webVitals: Partial<WebVitalsMetrics> = {};
  private customMetrics: Partial<CustomMetrics> = {
    apiResponseTimes: {},
    componentRenderTimes: {},
    interactionTimes: {}
  };
  private isCollecting: boolean = false;
  private analyticsEndpoint: string | null = null;
  
  /**
   * Start collecting performance metrics
   * @param analyticsEndpoint Optional endpoint to send metrics to
   */
  public startCollection(analyticsEndpoint?: string): void {
    if (this.isCollecting) return;
    
    this.isCollecting = true;
    this.analyticsEndpoint = analyticsEndpoint || null;
    
    // Collect Web Vitals
    this.collectWebVitals();
    
    // Collect custom metrics
    this.collectCustomMetrics();
    
    // Log start of collection
    console.debug('Started performance metrics collection');
  }
  
  /**
   * Collect Web Vitals metrics
   */
  private collectWebVitals(): void {
    // Use Performance Observer API if available
    if (typeof PerformanceObserver !== 'undefined') {
      try {
        // First Contentful Paint
        const fcpObserver = new PerformanceObserver((entryList) => {
          const entries = entryList.getEntries();
          if (entries.length > 0) {
            this.webVitals.FCP = entries[0].startTime;
            this.reportMetric('FCP', this.webVitals.FCP);
          }
        });
        fcpObserver.observe({ type: 'paint', buffered: true });
        
        // Largest Contentful Paint
        const lcpObserver = new PerformanceObserver((entryList) => {
          const entries = entryList.getEntries();
          if (entries.length > 0) {
            // We take the latest LCP value
            const lastEntry = entries[entries.length - 1];
            this.webVitals.LCP = lastEntry.startTime;
            this.reportMetric('LCP', this.webVitals.LCP);
          }
        });
        lcpObserver.observe({ type: 'largest-contentful-paint', buffered: true });
        
        // First Input Delay
        const fidObserver = new PerformanceObserver((entryList) => {
          const entries = entryList.getEntries();
          if (entries.length > 0) {
            this.webVitals.FID = entries[0].processingStart - entries[0].startTime;
            this.reportMetric('FID', this.webVitals.FID);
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
          this.webVitals.CLS = clsValue;
          this.reportMetric('CLS', this.webVitals.CLS);
        });
        clsObserver.observe({ type: 'layout-shift', buffered: true });
        
        // Time to First Byte (from Navigation Timing API)
        if (performance.getEntriesByType) {
          const navEntry = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming;
          if (navEntry) {
            this.webVitals.TTFB = navEntry.responseStart - navEntry.requestStart;
            this.reportMetric('TTFB', this.webVitals.TTFB);
          }
        }
        
      } catch (e) {
        console.warn('Performance observer not fully supported', e);
      }
    }
  }
  
  /**
   * Collect custom performance metrics
   */
  private collectCustomMetrics(): void {
    // Initial load time
    window.addEventListener('load', () => {
      if (performance.timing) {
        const timing = performance.timing;
        this.customMetrics.initialLoadTime = timing.loadEventEnd - timing.navigationStart;
        this.reportMetric('initialLoadTime', this.customMetrics.initialLoadTime);
      }
    });
    
    // Resource load times
    if (typeof PerformanceObserver !== 'undefined') {
      try {
        const resourceObserver = new PerformanceObserver((entryList) => {
          const entries = entryList.getEntries();
          let totalResourceTime = 0;
          
          entries.forEach(entry => {
            totalResourceTime += entry.duration;
          });
          
          this.customMetrics.resourceLoadTime = totalResourceTime;
          this.reportMetric('resourceLoadTime', totalResourceTime);
        });
        resourceObserver.observe({ type: 'resource', buffered: true });
      } catch (e) {
        console.warn('Resource performance observer not supported', e);
      }
    }
  }
  
  /**
   * Track API response time
   * @param endpoint API endpoint
   * @param responseTime Response time in milliseconds
   */
  public trackApiResponse(endpoint: string, responseTime: number): void {
    if (!this.isCollecting) return;
    
    if (!this.customMetrics.apiResponseTimes) {
      this.customMetrics.apiResponseTimes = {};
    }
    
    this.customMetrics.apiResponseTimes[endpoint] = responseTime;
    this.reportMetric(`apiResponse_${endpoint}`, responseTime);
  }
  
  /**
   * Track component render time
   * @param componentName Component name
   * @param renderTime Render time in milliseconds
   */
  public trackComponentRender(componentName: string, renderTime: number): void {
    if (!this.isCollecting) return;
    
    if (!this.customMetrics.componentRenderTimes) {
      this.customMetrics.componentRenderTimes = {};
    }
    
    this.customMetrics.componentRenderTimes[componentName] = renderTime;
    this.reportMetric(`componentRender_${componentName}`, renderTime);
  }
  
  /**
   * Track user interaction time
   * @param interactionName Interaction name
   * @param time Time in milliseconds
   */
  public trackInteraction(interactionName: string, time: number): void {
    if (!this.isCollecting) return;
    
    if (!this.customMetrics.interactionTimes) {
      this.customMetrics.interactionTimes = {};
    }
    
    this.customMetrics.interactionTimes[interactionName] = time;
    this.reportMetric(`interaction_${interactionName}`, time);
  }
  
  /**
   * Report a metric
   * @param name Metric name
   * @param value Metric value
   */
  private reportMetric(name: string, value: number): void {
    // Log metric
    console.debug(`Performance metric: ${name} = ${value}`);
    
    // Send to analytics if endpoint is configured
    if (this.analyticsEndpoint) {
      this.sendToAnalytics(name, value);
    }
  }
  
  /**
   * Send a metric to analytics
   * @param name Metric name
   * @param value Metric value
   */
  private sendToAnalytics(name: string, value: number): void {
    if (!this.analyticsEndpoint) return;
    
    // In a real app, you would send this to your analytics service
    // For now, we'll just log it
    console.debug(`Sending metric to analytics: ${name} = ${value}`);
    
    // Example of how you might send metrics to an analytics service
    // fetch(this.analyticsEndpoint, {
    //   method: 'POST',
    //   headers: { 'Content-Type': 'application/json' },
    //   body: JSON.stringify({ name, value, timestamp: Date.now() })
    // }).catch(error => {
    //   console.error('Failed to send metric to analytics', error);
    // });
  }
  
  /**
   * Get all collected metrics
   * @returns All metrics
   */
  public getMetrics(): { webVitals: Partial<WebVitalsMetrics>, customMetrics: Partial<CustomMetrics> } {
    return {
      webVitals: { ...this.webVitals },
      customMetrics: { ...this.customMetrics }
    };
  }
  
  /**
   * Generate a performance report
   * @returns Performance report
   */
  public generateReport(): string {
    const metrics = this.getMetrics();
    
    let report = '=== Performance Report ===\n\n';
    
    // Web Vitals
    report += '== Web Vitals ==\n';
    Object.entries(metrics.webVitals).forEach(([key, value]) => {
      report += `${key}: ${value.toFixed(2)} ms\n`;
    });
    
    // Custom metrics
    report += '\n== Custom Metrics ==\n';
    Object.entries(metrics.customMetrics).forEach(([key, value]) => {
      if (typeof value === 'object') {
        report += `\n${key}:\n`;
        Object.entries(value).forEach(([subKey, subValue]) => {
          report += `  ${subKey}: ${typeof subValue === 'number' ? subValue.toFixed(2) + ' ms' : subValue}\n`;
        });
      } else if (typeof value === 'number') {
        report += `${key}: ${value.toFixed(2)} ms\n`;
      }
    });
    
    return report;
  }
}

// Create singleton instance
export const performanceMetrics = new PerformanceMetricsCollector();

// Start collecting metrics
performanceMetrics.startCollection();

// Export a function to track API response time
export function trackApiResponse(endpoint: string, responseTime: number): void {
  performanceMetrics.trackApiResponse(endpoint, responseTime);
}

// Export a function to track component render time
export function trackComponentRender(componentName: string, renderTime: number): void {
  performanceMetrics.trackComponentRender(componentName, renderTime);
  performanceMonitor.measure(`render_${componentName}`, componentName);
}

// Export a function to track user interaction time
export function trackInteraction(interactionName: string, time: number): void {
  performanceMetrics.trackInteraction(interactionName, time);
}