import React, { lazy, Suspense, ComponentType } from 'react';
import { performanceMonitor } from './performanceMonitor';

/**
 * Options for dynamic imports
 */
interface DynamicImportOptions {
  fallback?: React.ReactNode;
  chunkName?: string;
  preload?: boolean;
}

/**
 * Dynamically import a component with performance tracking
 * @param importFunc Function that imports the component
 * @param options Import options
 * @returns Dynamically imported component
 */
export function dynamicImport<T extends ComponentType<any>>(
  importFunc: () => Promise<{ default: T }>,
  options: DynamicImportOptions = {}
) {
  const { 
    fallback = React.createElement('div', { className: "p-4 bg-gray-800 animate-pulse rounded-md" }), 
    chunkName = 'dynamic-chunk',
    preload = false
  } = options;
  
  // Mark the start of the import
  const importStartTime = performance.now();
  
  // Create a wrapped import function that tracks performance
  const wrappedImport = () => {
    performanceMonitor.mark(`import_${chunkName}`);
    
    return importFunc().then(module => {
      const importTime = performanceMonitor.measure(`import_${chunkName}`);
      console.debug(`Chunk "${chunkName}" imported in ${importTime.toFixed(2)}ms`);
      
      return module;
    });
  };
  
  // Create lazy component
  const LazyComponent = lazy(wrappedImport);
  
  // Preload the component if needed
  if (preload) {
    // Use requestIdleCallback if available, otherwise use setTimeout
    const schedulePreload = (typeof window !== 'undefined' && 'requestIdleCallback' in window) 
      ? (window as any).requestIdleCallback 
      : ((cb: Function) => setTimeout(cb, 1000));
    
    schedulePreload(() => {
      console.debug(`Preloading chunk: ${chunkName}`);
      wrappedImport().catch(err => {
        console.warn(`Failed to preload chunk "${chunkName}":`, err);
      });
    });
  }
  
  // Return wrapped component
  return function DynamicComponent(props: React.ComponentProps<T>) {
    return React.createElement(
      Suspense,
      { fallback },
      React.createElement(LazyComponent, props)
    );
  };
}