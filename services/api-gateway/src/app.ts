import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import { config } from './config';
import { errorHandler } from './middleware/error.middleware';
import { performanceMiddleware } from './middleware/performance.middleware';
import authRoutes from './routes/authRoutes';
import userRoutes from './routes/userRoutes';
import catalogRoutes from './routes/catalogRoutes';
import recommendationRoutes from './routes/recommendationRoutes';
import conversationRoutes from './routes/conversation.routes';
import llmChatRoutes from './routes/llmChat';
import smartSearchRoutes from './routes/smartSearchRoutes';
import imageProxyRoutes from './routes/imageProxyRoutes';

// Create Express app
const app = express();

// Apply middleware
app.use(helmet());

// More permissive CORS configuration for development
app.use(cors({
  origin: function (origin, callback) {
    // Allow requests with no origin (like mobile apps or curl requests)
    if (!origin) return callback(null, true);
    
    // In development, allow all origins
    if (process.env.NODE_ENV === 'development') {
      return callback(null, true);
    }
    
    const allowedOrigins = [
      'http://localhost:5173',
      'http://localhost:3000',
      'http://localhost:3002',
      'http://127.0.0.1:5173',
      'http://127.0.0.1:3000',
      'http://127.0.0.1:3002'
    ];
    
    if (allowedOrigins.indexOf(origin) !== -1) {
      callback(null, true);
    } else {
      console.log(`CORS blocked origin: ${origin}`);
      callback(new Error('CORS not allowed'), false);
    }
  },
  credentials: true,
  allowedHeaders: [
    'Content-Type',
    'Authorization',
    'X-City-ID',
    'x-city-id',
    'X-Requested-With',
    'Accept',
    'Origin',
    'Cache-Control',
    'Pragma'
  ],
  exposedHeaders: ['X-City-ID', 'x-city-id'],
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS', 'HEAD'],
  optionsSuccessStatus: 200 // Some legacy browsers choke on 204
}));

// Add explicit OPTIONS handler for all routes
app.options('*', (req, res) => {
  res.header('Access-Control-Allow-Origin', req.headers.origin || '*');
  res.header('Access-Control-Allow-Methods', 'GET,POST,PUT,DELETE,PATCH,OPTIONS');
  res.header('Access-Control-Allow-Headers', 'Content-Type,Authorization,X-City-ID,x-city-id,X-Requested-With,Accept,Origin');
  res.header('Access-Control-Allow-Credentials', 'true');
  res.sendStatus(200);
});
app.use(express.json());
app.use(morgan('dev'));

// Debug middleware to log headers
app.use((req, res, next) => {
  if (process.env.NODE_ENV === 'development') {
    console.log(`🔍 ${req.method} ${req.path}`);
    console.log(`   Origin: ${req.headers.origin}`);
    console.log(`   X-City-ID: ${req.headers['x-city-id']}`);
    console.log(`   Content-Type: ${req.headers['content-type']}`);
  }
  next();
});

app.use(performanceMiddleware());

// Apply routes
app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/catalog', catalogRoutes);
app.use('/api/recommendations', recommendationRoutes);
app.use('/api/conversation', conversationRoutes);
app.use('/api/llm', llmChatRoutes);
app.use('/api/search', smartSearchRoutes);

// Image proxy routes
app.use('/api/image-proxy', (req, res, next) => {
  // Remove CSP header for image proxy to prevent blocking
  res.removeHeader('Content-Security-Policy');
  // Skip performance middleware for streaming responses
  res.locals.skipPerformanceMiddleware = true;
  next();
}, imageProxyRoutes);

// Health check endpoint
app.get('/health', (req, res) => {
  res.status(200).json({ status: 'ok' });
});

// Apply error handler
app.use(errorHandler);

export default app;