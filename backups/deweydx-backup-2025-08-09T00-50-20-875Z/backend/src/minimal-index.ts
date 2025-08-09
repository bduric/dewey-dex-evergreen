/**
 * Minimal DeweyDex Backend Server
 * Uses working components only to avoid TypeScript compilation issues
 */

import express from 'express';
import cors from 'cors';
import { config } from './config';
import { logger } from './utils/logger';
import { SimpleAuthController } from './controllers/SimpleAuthController';

const app = express();

// Middleware
app.use(cors({
  origin: (config as any).cors?.origin || 'http://localhost:5173',
  credentials: true
}));

app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// Health check
app.get('/api/health', (req, res) => {
  res.json({
    success: true,
    data: {
      status: 'OK',
      timestamp: new Date().toISOString(),
      version: '1.0.0'
    }
  });
});

// Auth routes
const authController = new SimpleAuthController();
app.use('/api/auth', authController.getRouter());

// Basic catalog routes (using existing sample data)
app.get('/api/catalog', (req, res) => {
  // Return sample catalog data
  res.json({
    success: true,
    data: {
      items: [
        {
          id: '1',
          ilsId: 'ILS-001',
          title: 'The Great Gatsby',
          authors: ['F. Scott Fitzgerald'],
          genres: ['Fiction', 'Classic'],
          synopsis: 'A story of wealth, love, and tragedy in the Jazz Age.',
          publicationYear: 1925,
          itemType: 'PHYSICAL_BOOK',
          rating: 4.5,
          availability: {
            isAvailable: true,
            totalCopies: 3,
            availableCopies: 2,
            holdQueueLength: 0
          }
        },
        {
          id: '2',
          ilsId: 'ILS-002',
          title: 'To Kill a Mockingbird',
          authors: ['Harper Lee'],
          genres: ['Fiction', 'Classic'],
          synopsis: 'A story of racial injustice and moral growth in the American South.',
          publicationYear: 1960,
          itemType: 'PHYSICAL_BOOK',
          rating: 4.8,
          availability: {
            isAvailable: true,
            totalCopies: 2,
            availableCopies: 1,
            holdQueueLength: 1
          }
        }
      ],
      total: 2,
      page: 1,
      limit: 10
    }
  });
});

// Search endpoint
app.get('/api/search', (req, res) => {
  const { q } = req.query;
  
  // Simple search simulation
  const allItems = [
    {
      id: '1',
      title: 'The Great Gatsby',
      authors: ['F. Scott Fitzgerald'],
      genres: ['Fiction', 'Classic']
    },
    {
      id: '2', 
      title: 'To Kill a Mockingbird',
      authors: ['Harper Lee'],
      genres: ['Fiction', 'Classic']
    }
  ];
  
  const results = q 
    ? allItems.filter(item => 
        item.title.toLowerCase().includes(q.toString().toLowerCase()) ||
        item.authors.some(author => author.toLowerCase().includes(q.toString().toLowerCase()))
      )
    : allItems;
  
  res.json({
    success: true,
    data: {
      items: results,
      total: results.length,
      query: q
    }
  });
});

// Error handling
app.use((err: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
  logger.error('Unhandled error:', err);
  
  res.status(err.statusCode || 500).json({
    success: false,
    error: {
      code: err.code || 'INTERNAL_ERROR',
      message: err.message || 'An unexpected error occurred'
    },
    timestamp: new Date().toISOString()
  });
});

// 404 handler
app.use('*', (req, res) => {
  res.status(404).json({
    success: false,
    error: {
      code: 'NOT_FOUND',
      message: `Route ${req.method} ${req.originalUrl} not found`
    },
    timestamp: new Date().toISOString()
  });
});

// Start server
const PORT = (config as any).server?.port || 3001;

app.listen(PORT, () => {
  logger.info(`🚀 DeweyDex Backend Server running on port ${PORT}`);
  logger.info(`📊 Health check: http://localhost:${PORT}/api/health`);
  logger.info(`🔐 Auth endpoints: http://localhost:${PORT}/api/auth`);
  logger.info(`📚 Catalog: http://localhost:${PORT}/api/catalog`);
  logger.info(`🔍 Search: http://localhost:${PORT}/api/search`);
});

// Graceful shutdown
process.on('SIGTERM', () => {
  logger.info('Shutting down server...');
  process.exit(0);
});

process.on('SIGINT', () => {
  logger.info('Shutting down server...');
  process.exit(0);
});