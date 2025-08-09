const axios = require('axios');

// Configuration
const BASE_URL = 'http://localhost:3001/api/recommendations';
const AUTH_TOKEN = 'test-token'; // Replace with a valid token for testing

// Helper function to make API requests
async function makeRequest(endpoint, options = {}) {
  const url = `${BASE_URL}${endpoint}`;
  const headers = options.auth ? { Authorization: `Bearer ${AUTH_TOKEN}` } : {};
  
  try {
    console.log(`Testing endpoint: ${url}`);
    const response = await axios.get(url, { headers, params: options.params });
    console.log(`✅ Success: ${endpoint}`);
    console.log(`   Status: ${response.status}`);
    console.log(`   Items returned: ${response.data.length || 'N/A'}`);
    return response.data;
  } catch (error) {
    console.error(`❌ Error: ${endpoint}`);
    console.error(`   Status: ${error.response?.status || 'Unknown'}`);
    console.error(`   Message: ${error.response?.data?.error || error.message}`);
    return null;
  }
}

// Test all recommendation API endpoints
async function testRecommendationAPI() {
  console.log('=== Testing Recommendation API Endpoints ===\n');
  
  // Test similar items endpoint
  await makeRequest('/similar/catalog_001', { params: { limit: 5 } });
  
  // Test personalized recommendations endpoint
  await makeRequest('/for-you', { auth: true, params: { limit: 10 } });
  
  // Test top titles endpoint
  await makeRequest('/top-titles', { params: { limit: 10, externalRatings: true } });
  
  // Test recommendations by category endpoint
  await makeRequest('/by-category/Fiction', { params: { limit: 10 } });
  
  // Test trending items endpoint
  await makeRequest('/trending', { params: { limit: 10, days: 30 } });
  
  // Test enhance item endpoint
  await makeRequest('/enhance/catalog_001');
  
  // Test legacy endpoints for backward compatibility
  console.log('\n=== Testing Legacy Endpoints ===\n');
  
  await makeRequest('/similar/catalog_001', { params: { limit: 5 } });
  await makeRequest('/personalized', { auth: true, params: { limit: 10 } });
  await makeRequest('/popular', { params: { limit: 10, externalRatings: true } });
  await makeRequest('/category/Fiction', { params: { limit: 10 } });
  
  console.log('\n=== Testing Complete ===');
}

// Run the tests
testRecommendationAPI().catch(error => {
  console.error('Error running tests:', error);
  process.exit(1);
});