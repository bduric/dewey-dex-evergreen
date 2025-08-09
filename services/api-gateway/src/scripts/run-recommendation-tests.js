const { execSync } = require('child_process');

// Run the recommendation API tests
try {
  console.log('Running recommendation API tests...');
  execSync('npx jest recommendation.api.test.ts --runInBand', { stdio: 'inherit' });
  console.log('Recommendation API tests completed successfully!');
} catch (error) {
  console.error('Error running recommendation API tests:', error.message);
  process.exit(1);
}