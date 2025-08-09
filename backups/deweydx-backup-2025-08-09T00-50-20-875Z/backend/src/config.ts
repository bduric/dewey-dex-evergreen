import dotenv from 'dotenv';

// Load environment variables from .env file
dotenv.config();

/**
 * Application configuration
 */
export const config = {
  port: process.env.PORT || 3000,
  logLevel: process.env.LOG_LEVEL || 'info',
  
  // Server configuration
  server: {
    env: process.env.NODE_ENV || 'development'
  },
  
  // Authentication configuration
  auth: {
    saltRounds: 10,
    jwtSecret: process.env.JWT_SECRET || 'your-secret-key',
    tokenExpiration: process.env.JWT_EXPIRES_IN || '1d'
  },
  
  // JWT configuration
  jwt: {
    secret: process.env.JWT_SECRET || 'your-secret-key',
    expiresIn: process.env.JWT_EXPIRES_IN || '1d'
  },
  
  // Database configuration
  database: {
    url: process.env.DATABASE_URL || 'postgres://postgres:postgres@localhost:5432/dewey_dex',
    pool: {
      max: parseInt(process.env.DB_POOL_MAX || '20'),
      min: parseInt(process.env.DB_POOL_MIN || '0')
    },
    poolSize: parseInt(process.env.DB_POOL_SIZE || '20')
  },
  
  // Redis configuration
  redis: {
    url: process.env.REDIS_URL || 'redis://localhost:6379'
  },
  
  // NLP service configuration
  nlp: {
    apiUrl: process.env.NLP_API_URL || 'https://api.nlp-service.com/v1',
    apiKey: process.env.NLP_API_KEY || 'dummy-api-key'
  },
  
  // ILS integration configuration
  ils: {
    apiUrl: process.env.ILS_API_URL || 'https://api.ils-service.com/v1',
    apiKey: process.env.ILS_API_KEY || 'dummy-api-key'
  }
};