import dotenv from 'dotenv';

// Load environment variables
dotenv.config();

/**
 * Application configuration
 */
export const config = {
  // Server configuration
  server: {
    port: process.env.PORT || 3000,
    env: process.env.NODE_ENV || 'development',
    apiPrefix: '/api'
  },
  
  // Database configuration
  database: {
    url: process.env.DATABASE_URL || 'mongodb://localhost:27017/deweydex',
    options: {
      useNewUrlParser: true,
      useUnifiedTopology: true
    }
  },
  
  // JWT configuration
  jwt: {
    secret: process.env.JWT_SECRET || 'deweydex-secret-key',
    expiresIn: process.env.JWT_EXPIRES_IN || '7d'
  },
  
  // ILS configuration
  ils: {
    apiUrl: process.env.ILS_API_URL || 'http://ils-api.example.com',
    apiKey: process.env.ILS_API_KEY || 'demo-key'
  },
  
  // Redis configuration
  redis: {
    url: process.env.REDIS_URL || 'redis://localhost:6379'
  },
  
  // Search service configuration
  search: {
    apiUrl: process.env.SEARCH_API_URL || 'http://search-api.example.com',
    apiKey: process.env.SEARCH_API_KEY || 'demo-key'
  },
  
  // Recommendation service configuration
  recommendations: {
    modelUpdateInterval: parseInt(process.env.RECOMMENDATION_UPDATE_INTERVAL || '86400000') // Default: 24 hours
  },
  
  // Email configuration
  email: {
    from: process.env.EMAIL_FROM || 'noreply@deweydex.example.com',
    smtpHost: process.env.SMTP_HOST || 'smtp.example.com',
    smtpPort: parseInt(process.env.SMTP_PORT || '587'),
    smtpUser: process.env.SMTP_USER || 'user',
    smtpPass: process.env.SMTP_PASS || 'password'
  },
  
  // Logging configuration
  logging: {
    level: process.env.LOG_LEVEL || 'info'
  }
};