import React, { useState, useEffect } from 'react';

interface BackToTopProps {
  threshold?: number; // Scroll threshold to show button (in pixels)
  className?: string;
}

const BackToTop: React.FC<BackToTopProps> = ({ 
  threshold = 400, 
  className = '' 
}) => {
  const [isVisible, setIsVisible] = useState(false);
  const [isScrolling, setIsScrolling] = useState(false);

  // Show/hide button based on scroll position
  useEffect(() => {
    const toggleVisibility = () => {
      if (window.pageYOffset > threshold) {
        setIsVisible(true);
      } else {
        setIsVisible(false);
      }
    };

    // Throttle scroll events for better performance
    let timeoutId: NodeJS.Timeout;
    const handleScroll = () => {
      setIsScrolling(true);
      clearTimeout(timeoutId);
      timeoutId = setTimeout(() => {
        setIsScrolling(false);
        toggleVisibility();
      }, 100);
    };

    window.addEventListener('scroll', handleScroll);
    
    // Check initial scroll position
    toggleVisibility();

    return () => {
      window.removeEventListener('scroll', handleScroll);
      clearTimeout(timeoutId);
    };
  }, [threshold]);

  const scrollToTop = () => {
    window.scrollTo({
      top: 0,
      behavior: 'smooth'
    });
  };

  if (!isVisible) {
    return null;
  }

  return (
    <button
      onClick={scrollToTop}
      className={`
        fixed bottom-6 left-1/2 transform -translate-x-1/2 z-50
        w-12 h-12 
        bg-red-600 hover:bg-red-700 
        text-white 
        rounded-full 
        shadow-lg hover:shadow-xl
        transition-all duration-300 ease-in-out
        hover:scale-110 active:scale-95
        focus:outline-none focus:ring-4 focus:ring-red-500 focus:ring-opacity-50
        group
        ${isScrolling ? 'opacity-70' : 'opacity-90 hover:opacity-100'}
        ${className}
      `}
      aria-label="Back to top"
      title="Back to top"
    >
      {/* Arrow Icon */}
      <svg 
        xmlns="http://www.w3.org/2000/svg" 
        className="h-6 w-6 mx-auto transition-transform duration-200 group-hover:-translate-y-0.5" 
        fill="none" 
        viewBox="0 0 24 24" 
        stroke="currentColor"
        strokeWidth={2}
      >
        <path 
          strokeLinecap="round" 
          strokeLinejoin="round" 
          d="M5 10l7-7m0 0l7 7m-7-7v18" 
        />
      </svg>
      
      {/* Subtle pulse animation when scrolling */}
      {isScrolling && (
        <div className="absolute inset-0 rounded-full bg-red-400 animate-ping opacity-20"></div>
      )}
    </button>
  );
};

export default BackToTop;