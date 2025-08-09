import React from 'react';

/**
 * Simple API debugger component
 */
const ApiDebugger: React.FC = () => {
  return (
    <div className="p-4 bg-white text-black">
      <h1 className="text-2xl font-bold mb-4">API Debugger</h1>
      <p>This is a simple API debugger page.</p>
      <p>Check the browser console for API debugging information.</p>
    </div>
  );
};

export default ApiDebugger;