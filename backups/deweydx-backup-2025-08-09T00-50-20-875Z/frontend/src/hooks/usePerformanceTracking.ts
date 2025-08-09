import { useEffect, useRef } from 'react';
import { performanceMonitor } from '../utils/performanceMonitor';

/**
 * Hook for tracking component render performance
 * @param componentName Name of the component
 * @returns Object with tracking methods
 */
export function usePerformanceTracking(componentName: string) {
  const markRef = useRef<string>(`render_${componentName}_${Date.now()}`);
  
  // Mark render start on mount
  useEffect(() => {
    performanceMonitor.mark(markRef.current);
    
    return () => {
      // Measure render time on unmount
      const renderTime = performanceMonitor.measure(markRef.current, componentName);
      
      // Log if render time is above threshold (100ms)
      if (renderTime > 100) {
        console.warn(`Slow render detected in ${componentName}: ${renderTime.toFixed(2)}ms`);
      }
    };
  }, [componentName]);
  
  return {
    trackResourceLoad: (url: string, loadTime: number) => {
      performanceMonitor.trackResourceLoad(url, loadTime);
    },
    
    markInteraction: (interactionName: string) => {
      performanceMonitor.mark(`${componentName}_${interactionName}`);
    },
    
    measureInteraction: (interactionName: string) => {
      return performanceMonitor.measure(`${componentName}_${interactionName}`);
    }
  };
}