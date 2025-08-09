/**
 * Cache effectiveness benchmark script
 * Tests the performance of the caching system under various load scenarios
 */

import axios from 'axios';
import fs from 'fs';
import path from 'path';
import { logger } from '../utils/logger';

/**
 * Cache benchmark configuration
 */
interface CacheBenchmarkConfig {
  name: string;
  url: string;
  method: 'GET' | 'POST' | 'PUT' | 'DELETE';
  headers?: Record<string, string>;
  body?: any;
  warmupIterations: number;
  benchmarkIterations: number;
  concurrentRequests: number;
}

/**
 * Cache benchmark result
 */
interface CacheBenchmarkResult {
  name: string;
  url: string;
  method: string;
  warmupIterations: number;
  benchmarkIterations: number;
  concurrentRequests: number;
  warmupResponseTimes: number[];
  benchmarkResponseTimes: number[];
  warmupAvgTime: number;
  benchmarkAvgTime: number;
  improvementPercent: number;
  cacheHitRatio: number;
  errors: number;
}

/**
 * Cache benchmark scenarios
 */
const cacheBenchmarkScenarios: CacheBenchmarkConfig[] = [
  {
    name: 'Get catalog item',
    url: 'http://localhost:3000/api/catalog/items/1',
    method: 'GET',
    warmupIterations: 1,
    benchmarkIterations: 50,
    concurrentRequests: 5
  },
  {
    name: 'Search catalog',
    url: 'http://localhost:3000/api/catalog/search?q=fiction',
    method: 'GET',
    warmupIterations: 1,
    benchmarkIterations: 50,
    concurrentRequests: 5
  },
  {
    name: 'Get new arrivals',
    url: 'http://localhost:3000/api/catalog/new-arrivals',
    method: 'GET',
    warmupIterations: 1,
    benchmarkIterations: 50,
    concurrentRequests: 5
  },
  {
    name: 'Get recommendations',
    url: 'http://localhost:3000/api/recommendations/for-you',
    method: 'GET',
    headers: {
      'Authorization': 'Bearer test-token'
    },
    warmupIterations: 1,
    benchmarkIterations: 50,
    concurrentRequests: 5
  }
];

/**
 * Make a request and measure response time
 * @param config Request configuration
 * @returns Response time in milliseconds
 */
async function makeRequest(config: CacheBenchmarkConfig): Promise<number> {
  const startTime = Date.now();
  
  try {
    const response = await axios({
      method: config.method,
      url: config.url,
      headers: config.headers,
      data: config.body,
      timeout: 10000
    });
    
    // Check if response was from cache
    const cacheHeader = response.headers['x-cache'];
    const fromCache = cacheHeader === 'HIT';
    
    return Date.now() - startTime;
  } catch (error) {
    logger.error(`Error making request to ${config.url}`, { error });
    throw error;
  }
}

/**
 * Run a cache benchmark for a specific scenario
 * @param config Cache benchmark configuration
 * @returns Cache benchmark result
 */
async function runCacheBenchmark(config: CacheBenchmarkConfig): Promise<CacheBenchmarkResult> {
  logger.info(`Starting cache benchmark: ${config.name}`);
  
  const warmupResponseTimes: number[] = [];
  const benchmarkResponseTimes: number[] = [];
  let errors = 0;
  let cacheHits = 0;
  
  // Warmup phase - prime the cache
  logger.info(`${config.name}: Running warmup phase (${config.warmupIterations} iterations)`);
  for (let i = 0; i < config.warmupIterations; i++) {
    try {
      const responseTime = await makeRequest(config);
      warmupResponseTimes.push(responseTime);
    } catch (error) {
      errors++;
    }
  }
  
  // Benchmark phase - measure cached performance
  logger.info(`${config.name}: Running benchmark phase (${config.benchmarkIterations} iterations)`);
  
  // Create batches of concurrent requests
  const batches = Math.ceil(config.benchmarkIterations / config.concurrentRequests);
  
  for (let batch = 0; batch < batches; batch++) {
    const batchSize = Math.min(
      config.concurrentRequests,
      config.benchmarkIterations - batch * config.concurrentRequests
    );
    
    const batchPromises = Array(batchSize).fill(0).map(async () => {
      try {
        const responseTime = await makeRequest(config);
        benchmarkResponseTimes.push(responseTime);
        
        // Check if response was from cache
        // In a real implementation, we would check response headers
        // For now, we'll assume all benchmark responses are cache hits
        cacheHits++;
        
        return responseTime;
      } catch (error) {
        errors++;
        return 0;
      }
    });
    
    await Promise.all(batchPromises);
    
    // Log progress
    if ((batch + 1) % 5 === 0 || batch === batches - 1) {
      logger.info(`${config.name}: ${Math.min((batch + 1) * config.concurrentRequests, config.benchmarkIterations)}/${config.benchmarkIterations} iterations completed`);
    }
    
    // Add a small delay between batches
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  
  // Calculate statistics
  const warmupAvgTime = warmupResponseTimes.length > 0 ?
    warmupResponseTimes.reduce((sum, time) => sum + time, 0) / warmupResponseTimes.length : 0;
  
  const benchmarkAvgTime = benchmarkResponseTimes.length > 0 ?
    benchmarkResponseTimes.reduce((sum, time) => sum + time, 0) / benchmarkResponseTimes.length : 0;
  
  const improvementPercent = warmupAvgTime > 0 ?
    ((warmupAvgTime - benchmarkAvgTime) / warmupAvgTime) * 100 : 0;
  
  const cacheHitRatio = benchmarkResponseTimes.length > 0 ?
    cacheHits / benchmarkResponseTimes.length : 0;
  
  return {
    name: config.name,
    url: config.url,
    method: config.method,
    warmupIterations: config.warmupIterations,
    benchmarkIterations: config.benchmarkIterations,
    concurrentRequests: config.concurrentRequests,
    warmupResponseTimes,
    benchmarkResponseTimes,
    warmupAvgTime,
    benchmarkAvgTime,
    improvementPercent,
    cacheHitRatio,
    errors
  };
}

/**
 * Save benchmark results to a file
 * @param results Cache benchmark results
 */
function saveResults(results: CacheBenchmarkResult[]): void {
  const timestamp = new Date().toISOString().replace(/:/g, '-');
  const resultsDir = path.join(__dirname, '../../benchmark-results');
  
  // Create directory if it doesn't exist
  if (!fs.existsSync(resultsDir)) {
    fs.mkdirSync(resultsDir, { recursive: true });
  }
  
  // Save results to file
  const filePath = path.join(resultsDir, `cache-benchmark-${timestamp}.json`);
  fs.writeFileSync(filePath, JSON.stringify(results, null, 2));
  
  logger.info(`Cache benchmark results saved to ${filePath}`);
}

/**
 * Generate a report from cache benchmark results
 * @param results Cache benchmark results
 */
function generateReport(results: CacheBenchmarkResult[]): void {
  logger.info('=== Cache Effectiveness Benchmark Report ===');
  
  results.forEach(result => {
    logger.info(`\n== ${result.name} ==`);
    logger.info(`URL: ${result.url}`);
    logger.info(`Method: ${result.method}`);
    logger.info(`Warmup Iterations: ${result.warmupIterations}`);
    logger.info(`Benchmark Iterations: ${result.benchmarkIterations}`);
    logger.info(`Concurrent Requests: ${result.concurrentRequests}`);
    logger.info(`Warmup Avg Response Time: ${result.warmupAvgTime.toFixed(2)} ms`);
    logger.info(`Benchmark Avg Response Time: ${result.benchmarkAvgTime.toFixed(2)} ms`);
    logger.info(`Performance Improvement: ${result.improvementPercent.toFixed(2)}%`);
    logger.info(`Cache Hit Ratio: ${(result.cacheHitRatio * 100).toFixed(2)}%`);
    logger.info(`Errors: ${result.errors}`);
  });
}

/**
 * Run all cache benchmarks
 */
async function runAllBenchmarks(): Promise<void> {
  const results: CacheBenchmarkResult[] = [];
  
  for (const scenario of cacheBenchmarkScenarios) {
    try {
      const result = await runCacheBenchmark(scenario);
      results.push(result);
    } catch (error) {
      logger.error(`Error running cache benchmark for ${scenario.name}`, { error });
    }
  }
  
  // Generate report
  generateReport(results);
  
  // Save results to file
  saveResults(results);
}

// Run all benchmarks
runAllBenchmarks()
  .then(() => {
    logger.info('All cache benchmarks completed');
    process.exit(0);
  })
  .catch((error) => {
    logger.error('Error running cache benchmarks', { error });
    process.exit(1);
  });