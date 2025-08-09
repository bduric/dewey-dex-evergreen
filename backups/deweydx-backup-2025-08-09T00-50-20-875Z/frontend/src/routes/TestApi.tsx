import React from 'react';
import ApiTester from '../components/debug/ApiTester';

/**
 * Test API page for debugging API issues
 */
const TestApi: React.FC = () => {
  return (
    <div className="container mx-auto p-4">
      <h1 className="text-2xl font-bold mb-6">API Testing Page</h1>
      <p className="mb-4">Use this page to test API endpoints and debug issues.</p>
      
      <ApiTester />
    </div>
  );
};

export default TestApi;