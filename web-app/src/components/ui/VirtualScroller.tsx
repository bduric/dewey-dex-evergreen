import React, { useState, useEffect, useRef, ReactNode } from 'react';

interface VirtualScrollerProps<T> {
  items: T[];
  itemHeight: number;
  renderItem: (item: T, index: number) => ReactNode;
  className?: string;
  overscan?: number;
  loadMoreItems?: () => void;
  hasMore?: boolean;
  loadingIndicator?: ReactNode;
}

/**
 * VirtualScroller component for efficiently rendering large lists
 * Only renders items that are visible in the viewport plus an overscan buffer
 */
function VirtualScroller<T>({
  items,
  itemHeight,
  renderItem,
  className = '',
  overscan = 5,
  loadMoreItems,
  hasMore = false,
  loadingIndicator = <div className="py-4 text-center">Loading more items...</div>
}: VirtualScrollerProps<T>) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [visibleRange, setVisibleRange] = useState({ start: 0, end: 10 });
  const [isLoadingMore, setIsLoadingMore] = useState(false);

  // Calculate which items should be visible based on scroll position
  const updateVisibleRange = () => {
    if (!containerRef.current) return;

    const { scrollTop, clientHeight } = containerRef.current;
    const startIndex = Math.floor(scrollTop / itemHeight);
    const endIndex = Math.min(
      items.length - 1,
      Math.floor((scrollTop + clientHeight) / itemHeight)
    );

    // Add overscan buffer
    const start = Math.max(0, startIndex - overscan);
    const end = Math.min(items.length - 1, endIndex + overscan);

    setVisibleRange({ start, end });

    // Check if we need to load more items
    if (
      loadMoreItems &&
      hasMore &&
      !isLoadingMore &&
      endIndex + overscan >= items.length - 1
    ) {
      setIsLoadingMore(true);
      loadMoreItems();
      // Reset loading state after a delay to prevent multiple calls
      setTimeout(() => setIsLoadingMore(false), 1000);
    }
  };

  // Update visible range when component mounts or items change
  useEffect(() => {
    updateVisibleRange();
  }, [items.length]);

  // Add scroll event listener
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    container.addEventListener('scroll', updateVisibleRange);
    window.addEventListener('resize', updateVisibleRange);

    return () => {
      container.removeEventListener('scroll', updateVisibleRange);
      window.removeEventListener('resize', updateVisibleRange);
    };
  }, [items, itemHeight, overscan, loadMoreItems, hasMore, isLoadingMore]);

  // Calculate total height of all items
  const totalHeight = items.length * itemHeight;

  // Render only the visible items
  const visibleItems = items.slice(visibleRange.start, visibleRange.end + 1);

  return (
    <div
      ref={containerRef}
      className={`overflow-y-auto ${className}`}
      style={{ position: 'relative', height: '100%' }}
    >
      <div style={{ height: totalHeight, position: 'relative' }}>
        {visibleItems.map((item, index) => (
          <div
            key={visibleRange.start + index}
            style={{
              position: 'absolute',
              top: (visibleRange.start + index) * itemHeight,
              height: itemHeight,
              width: '100%'
            }}
          >
            {renderItem(item, visibleRange.start + index)}
          </div>
        ))}
      </div>
      {hasMore && isLoadingMore && loadingIndicator}
    </div>
  );
}

export default VirtualScroller;