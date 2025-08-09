/**
 * API benchmark script for catalog and search operations
 * Measures response times for critical API endpoints
 */

import axios from 'axios';
import fs from 'fs';
import path from 'path';
import { logger } from '../utils/logger';

/**
 * Benchmark configuration
 */
interface BenchmarkConfig {
  name: string;
  url: string;
  method: 'GET' | 'POST' | 'PUT' | 'DELETE';
  headers?: Record<string, string>;
  body?: any;
  iterations: number;
}

/**
 * Benchmark result
 */
interface BenchmarkResult {
  name: string;
  url: string;
  method: string;
  iterations: number;
  responseTimes: number[];
  minTime: number;
  maxTime: number;
  avgTime: number;
  p50: number;
  p90: number;
  p95: number;
  p99: number;
  successRate: number;
  errors: any[];
}

/**
 * Benchmark scenarios
 */
const benchmarkScenarios: BenchmarkConfig[] = [
  {
    name: 'Get catalog item',
    url: 'http://localhost:3000/api/catalog/items/1',
    method: 'GET',
    iterations: 50
  },
  {
    name: 'Search catalog - simple query',
    url: 'http://localhost:3000/api/catalog/search?q=fiction',
    method: 'GET',
    iterations: 50
  },
  {
    name: 'Search catalog - complex query',
    url: 'http://localhost:3000/api/catalog/search?q=science%20fiction&genres=Science%20Fiction,Fantasy&authors=Isaac%20Asimov',
    method: 'GET',
    iterations: 50
  },
  {
    name: 'Get new arrivals',
    url: 'http://localhost:3000/api/catalog/new-arrivals',
    method: 'GET',
    iterations: 50
  },
  {
    name: 'Get recommendations',
    url: 'http://localhost:3000/api/recommendations/for-you',
    method: 'GET',
    headers: {
      'Authorization': 'Bearer test-token'
    },
    iterations: 50
  },
  {
    name: 'Conversational search - simple query',
    url: 'http://localhost:3000/api/search/conversation',
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': 'Bearer test-token'
    },
    body: {
      query: 'I want a science fiction book'
    },
    iterations: 20
  },
  {
    name: 'Conversational search - complex query',
    url: 'http://localhost:3000/api/search/conversation',
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': 'Bearer test-token'
    },
    body: {
      query: 'I want a science fiction book about space travel with aliens and time travel published after 2010'
    },
    iterations: 20
  }
];

/**
 * Run a benchmark for a specific scenario
 * @param config Benchmark configuration
 * @returns Benchmark result
 */
async function runBenchmark(config: BenchmarkConfig): Promise<BenchmarkResult> {
  logger.info(`Starting benchmark: ${config.name}`);
  
  const responseTimes: number[] = [];
  const errors: any[] = [];
  
  for (let i = 0; i < config.iterations; i++) {
    try {
      const startTime = Date.now();
      
      // Make the request
      await axios({
        method: config.method,
        url: config.url,
        headers: config.headers,
        data: config.body,
        timeout: 10000
      });
      
      // Calculate response time
      const responseTime = Date.now() - startTime;
      responseTimes.push(responseTime);
      
      // Log progress
      if ((i + 1) % 10 === 0 || i === config.iterations - 1) {
        logger.info(`${config.name}: ${i + 1}/${config.iterations} iterations completed`);
      }
      
      // Add a small delay between requests
      await new Promise(resolve => setTimeout(resolve, 100));
    } catch (error) {
      errors.push(error);
      logger.error(`Error in benchmark ${config.name}`, { error });
    }
  }
  
  // Sort response times for percentile calculations
  responseTimes.sort((a, b) => a - b);
  
  // Calculate statistics
  const minTime = responseTimes.length > 0 ? Math.min(...responseTimes) : 0;
  const maxTime = responseTimes.length > 0 ? Math.max(...responseTimes) : 0;
  const avgTime = responseTimes.length > 0 ? 
    responseTimes.reduce((sum, time) => sum + time, 0) / responseTimes.length : 0;
  
  // Calculate percentiles
  const p50 = calculatePercentile(responseTimes, 50);
  const p90 = calculatePercentile(responseTimes, 90);
  const p95 = calculatePercentile(responseTimes, 95);
  const p99 = calculatePercentile(responseTimes, 99);
  
  // Calculate success rate
  const successRate = (config.iterations - errors.length) / config.iterations * 100;
  
  return {
    name: config.name,
    url: config.url,
    method: config.method,
    iterations: config.iterations,
    responseTimes,
    minTime,
    maxTime,
    avgTime,
    p50,
    p90,
    p95,
    p99,
    successRate,
    errors
  };
}

/**
 * Calculate a percentile value
 * @param values Sorted array of values
 * @param percentile Percentile to calculate (0-100)
 * @returns Percentile value
 */
function calculatePercentile(values: number[], percentile: number): number {
  if (values.length === 0) return 0;
  
  const index = Math.ceil((percentile / 100) * values.length) - 1;
  return values[Math.max(0, Math.min(values.length - 1, index))];
}

/**
 * Save benchmark results to a file
 * @param results Benchmark results
 */
function saveResults(results: BenchmarkResult[]): void {
  const timestamp = new Date().toISOString().replace(/:/g, '-');
  const resultsDir = path.join(__dirname, '../../benchmark-results');
  
  // Create directory if it doesn't exist
  if (!fs.existsSync(resultsDir)) {
    fs.mkdirSync(resultsDir, { recursive: true });
  }
  
  // Save results to file
  const filePath = path.join(resultsDir, `api-benchmark-${timestamp}.json`);
  fs.writeFileSync(filePath, JSON.stringify(results, null, 2));
  
  logger.info(`Benchmark results saved to ${filePath}`);
}

/**
 * Generate a report from benchmark results
 * @param results Benchmark results
 */
function generateReport(results: BenchmarkResult[]): void {
  logger.info('=== API Benchmark Report ===');
  
  results.forEach(result => {
    logger.info(`\n== ${result.name} ==`);
    logger.info(`URL: ${result.url}`);
    logger.info(`Method: ${result.method}`);
    logger.info(`Iterations: ${result.iterations}`);
    logger.info(`Success Rate: ${result.successRate.toFixed(2)}%`);
    logger.info(`Min Response Time: ${result.minTime} ms`);
    logger.info(`Max Response Time: ${result.maxTime} ms`);
    logger.info(`Avg Response Time: ${result.avgTime.toFixed(2)} ms`);
    logger.info(`P50 Response Time: ${result.p50} ms`);
    logger.info(`P90 Response Time: ${result.p90} ms`);
    logger.info(`P95 Response Time: ${result.p95} ms`);
    logger.info(`P99 Response Time: ${result.p99} ms`);
    logger.info(`Errors: ${result.errors.length}`);
  });
}

/**
 * Run all benchmarks
 */
async function runAllBenchmarks(): Promise<void> {
  const results: BenchmarkResult[] = [];
  
  for (const scenario of benchmarkScenarios) {
    try {
      const result = await runBenchmark(scenario);
      results.push(result);
    } catch (error) {
      logger.error(`Error running benchmark for ${scenario.name}`, { error });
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
    logger.info('All benchmarks completed');
    process.exit(0);
  })
  .catch((error) => {
    logger.error('Error running benchmarks', { error });
    process.exit(1);
  });