import React, { Suspense, lazy, ComponentType } from 'react';
import SkeletonLoader from '../components/ui/SkeletonLoader';

/**
 * Default fallback component to show while lazy loading
 */
const DefaultFallback = () => (
  <div className="flex justify-center items-center p-8 h-full w-full">
    <SkeletonLoader width="100%" height="200px" rounded animate />
  </div>
);

/**
 * Lazy loads a component with a custom or default loading fallback
 * @param importFunc Dynamic import function for the component
 * @param fallback Optional custom fallback component
 * @returns Lazy loaded component with suspense
 */
export function lazyLoad<T extends ComponentType<any>>(
  importFunc: () => Promise<{ default: T }>,
  fallback: React.ReactNode = <DefaultFallback />
) {
  const LazyComponent = lazy(importFunc);
  
  return (props: React.ComponentProps<T>) => (
    <Suspense fallback={fallback}>
      <LazyComponent {...props} />
    </Suspense>
  );
}