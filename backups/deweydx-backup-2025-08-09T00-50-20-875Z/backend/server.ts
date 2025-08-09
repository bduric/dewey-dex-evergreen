import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import searchRouter from './routes/search';
import conversationRouter from './src/routes/conversation.routes';
import apiRoutes from './src/routes/index';

const app = express();

app.use(express.json());
app.use(cors({
  origin: process.env.CORS_ORIGIN || 'http://localhost:5173',
  credentials: true,
}));

// Mount the main API routes (includes users, auth, catalog, etc.)
app.use('/api', apiRoutes);

// Legacy route mounts (keeping for backward compatibility)
app.use('/api/search', searchRouter);
app.use('/api/conversation', conversationRouter);

// Health check endpoint
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok' });
});

// Error handling middleware
app.use((error: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
  console.error('Error:', error);
  
  // Handle ApiError instances
  if (error.name === 'ApiError') {
    return res.status(error.statusCode || 500).json({
      error: {
        code: error.code,
        message: error.message,
        details: error.details
      }
    });
  }
  
  // Handle other errors
  res.status(500).json({
    error: {
      code: 'INTERNAL_SERVER_ERROR',
      message: 'An unexpected error occurred'
    }
  });
});

// Start the server
const PORT = process.env.PORT || 3001;
app.listen(PORT, () => {
  console.log(`Backend server running on port ${PORT}`);
});