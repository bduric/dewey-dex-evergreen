import React, { useState } from 'react';
import { api } from '../../services/api';

/**
 * Component for testing API endpoints directly
 */
const ApiTester: React.FC = () => {
  const [results, setResults] = useState<any>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const testCategories = async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await api.catalog.getCategories();
      console.log('Categories API response:', response);
      setResults(response);
    } catch (err: any) {
      console.error('API test error:', err);
      setError(err.message || 'An error occurred');
    } finally {
      setLoading(false);
    }
  };

  const testItems = async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await api.catalog.search('');
      console.log('Items API response:', response);
      setResults(response);
    } catch (err: any) {
      console.error('API test error:', err);
      setError(err.message || 'An error occurred');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="p-4 bg-white rounded-lg shadow">
      <h2 className="text-xl font-bold mb-4">API Tester</h2>
      
      <div className="flex space-x-2 mb-4">
        <button
          onClick={testCategories}
          disabled={loading}
          className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700 disabled:opacity-50"
        >
          Test Categories API
        </button>
        
        <button
          onClick={testItems}
          disabled={loading}
          className="px-4 py-2 bg-green-600 text-white rounded hover:bg-green-700 disabled:opacity-50"
        >
          Test Items API
        </button>
      </div>
      
      {loading && <div className="text-gray-500 mb-2">Loading...</div>}
      
      {error && (
        <div className="p-3 mb-3 bg-red-100 border border-red-400 text-red-700 rounded">
          {error}
        </div>
      )}
      
      {results && (
        <div>
          <h3 className="font-semibold mb-2">Results:</h3>
          <pre className="bg-gray-100 p-3 rounded overflow-x-auto">
            {JSON.stringify(results, null, 2)}
          </pre>
        </div>
      )}
    </div>
  );
};

export default ApiTester;