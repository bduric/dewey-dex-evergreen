import React from 'react';
import { useSelector } from 'react-redux';
import { RootState } from '../../store/types';

/**
 * Debug component to help diagnose rendering issues
 */
const DebugComponent: React.FC = () => {
  // Try to access Redux store
  const reduxState = useSelector((state: any) => state);
  
  return (
    <div className="p-4 bg-white text-black">
      <h1 className="text-2xl font-bold mb-4">Debug Component</h1>
      
      <div className="mb-4">
        <h2 className="text-xl font-semibold mb-2">Redux Store State:</h2>
        <pre className="bg-gray-100 p-3 rounded overflow-auto">
          {JSON.stringify(reduxState, null, 2)}
        </pre>
      </div>
      
      <div className="mb-4">
        <h2 className="text-xl font-semibold mb-2">Test Image:</h2>
        <div className="flex space-x-4">
          <div>
            <h3 className="font-medium mb-1">Local Image:</h3>
            <img 
              src="/placeholder-cover.jpg" 
              alt="Local Placeholder" 
              className="w-32 h-48 object-cover border border-gray-300"
              onError={(e) => {
                console.error('Local image failed to load');
                e.currentTarget.src = 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="100" height="150" viewBox="0 0 100 150"><rect width="100" height="150" fill="%23cccccc"/><text x="50%" y="50%" font-family="Arial" font-size="12" text-anchor="middle" fill="%23666666">Image Error</text></svg>';
              }}
            />
          </div>
          
          <div>
            <h3 className="font-medium mb-1">External Image:</h3>
            <img 
              src="https://via.placeholder.com/200x300/4F46E5/FFFFFF?text=Sample" 
              alt="External Placeholder" 
              className="w-32 h-48 object-cover border border-gray-300"
              onError={(e) => {
                console.error('External image failed to load');
                e.currentTarget.src = 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="100" height="150" viewBox="0 0 100 150"><rect width="100" height="150" fill="%23cccccc"/><text x="50%" y="50%" font-family="Arial" font-size="12" text-anchor="middle" fill="%23666666">Image Error</text></svg>';
              }}
            />
          </div>
          
          <div>
            <h3 className="font-medium mb-1">Inline SVG:</h3>
            <div className="w-32 h-48 bg-gray-200 flex items-center justify-center">
              <svg width="32" height="32" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                <path d="M12 6.25278V19.2528M12 6.25278C10.8321 5.47686 9.24649 5 7.5 5C5.75351 5 4.16789 5.47686 3 6.25278V19.2528C4.16789 18.4769 5.75351 18 7.5 18C9.24649 18 10.8321 18.4769 12 19.2528M12 6.25278C13.1679 5.47686 14.7535 5 16.5 5C18.2465 5 19.8321 5.47686 21 6.25278V19.2528C19.8321 18.4769 18.2465 18 16.5 18C14.7535 18 13.1679 18.4769 12 19.2528" stroke="#666666" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
              </svg>
            </div>
          </div>
        </div>
      </div>
      
      <div className="mb-4">
        <h2 className="text-xl font-semibold mb-2">Browser Information:</h2>
        <ul className="list-disc pl-5">
          <li>User Agent: {navigator.userAgent}</li>
          <li>Window Size: {window.innerWidth}x{window.innerHeight}</li>
          <li>Device Pixel Ratio: {window.devicePixelRatio}</li>
        </ul>
      </div>
    </div>
  );
};

export default DebugComponent;