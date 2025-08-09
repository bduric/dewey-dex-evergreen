import { Request, Response } from 'express';
import axios from 'axios';
import { logger } from '../utils/logger';

export class ImageProxyController {
  /**
   * Proxy image requests to avoid CORS issues
   */
  static async proxyImage(req: Request, res: Response): Promise<void> {
    try {
      const { url } = req.query;
      
      if (!url || typeof url !== 'string') {
        res.status(400).json({ error: 'URL parameter is required' });
        return;
      }

      // Validate that it's a Google Books API URL for security
      const allowedDomains = [
        'books.google.com',
        'covers.openlibrary.org',
        'example.com' // For your test URLs
      ];
      
      const urlObj = new URL(url);
      const isAllowed = allowedDomains.some(domain => 
        urlObj.hostname === domain || urlObj.hostname.endsWith(`.${domain}`)
      );
      
      if (!isAllowed) {
        res.status(403).json({ error: 'Domain not allowed' });
        return;
      }

      // Set cache and security headers
      res.set({
        'Cache-Control': 'public, max-age=86400, immutable', // Cache for 24 hours
        'Cross-Origin-Resource-Policy': 'cross-origin',
        'Cross-Origin-Embedder-Policy': 'unsafe-none',
        'Timing-Allow-Origin': '*',
        'X-Content-Type-Options': 'nosniff'
      });
      
      // Let the global CORS middleware handle CORS headers
      res.removeHeader('Content-Security-Policy');
      res.removeHeader('Cross-Origin-Opener-Policy');

      // Make the request to the external API
      // Add retry logic with exponential backoff
      let attempt = 1;
      const maxAttempts = 3;
      let lastError = null;

      while (attempt <= maxAttempts) {
        try {
          const response = await axios.get<NodeJS.ReadableStream>(url, {
            responseType: 'stream',
            timeout: 10000 * attempt, // Increase timeout with each retry
            headers: {
              'User-Agent': 'LibraryApp/1.0',
              'Accept': 'image/*'
            },
            maxRedirects: 5,
            validateStatus: (status) => status >= 200 && status < 400 // Accept redirects
          });

          // Log successful response details in development
          if (process.env.NODE_ENV === 'development') {
            logger.debug(`Image proxy success [${attempt}]: ${url}`, {
              contentType: response.headers['content-type'],
              contentLength: response.headers['content-length'],
              status: response.status
            });
          }

          // Set content type and length
          if (response.headers['content-type']) {
            res.set('Content-Type', response.headers['content-type']);
          }
          if (response.headers['content-length']) {
            res.set('Content-Length', response.headers['content-length']);
          }

          // Pipe the image data to the response
          response.data.pipe(res);
          return;
        } catch (err) {
          lastError = err;
          if (attempt < maxAttempts) {
            // Log retry attempt in development
            if (process.env.NODE_ENV === 'development') {
              logger.debug(`Image proxy retry [${attempt}]: ${url}`, { error: err.message });
            }
            await new Promise(resolve => setTimeout(resolve, 1000 * attempt)); // Exponential backoff
            attempt++;
          } else {
            throw err; // Rethrow on final attempt
          }
        }
      }

    } catch (err) {
      const error = err as Error;
      
      // Detailed logging in development
      if (process.env.NODE_ENV === 'development') {
        logger.error('Image proxy error:', {
          url: req.query.url,
          error: error.message,
          stack: error.stack,
          code: (error as any).code,
          response: (error as any).response?.status
        });
      } else {
        logger.error('Image proxy error:', error);
      }

      // Clean up response and set appropriate status
      if (!res.headersSent) {
        // Set error response headers
        res.set({
          'Cache-Control': 'no-cache, no-store, must-revalidate',
          'Content-Type': 'application/json'
        });

        if (err instanceof Error) {
          if ('code' in error && error.code === 'ECONNABORTED') {
            res.status(408).json({ 
              error: 'Request timeout',
              details: process.env.NODE_ENV === 'development' ? error.message : undefined
            });
          } else if ('response' in error && (error as any).response?.status) {
            const status = (error as any).response.status;
            res.status(status).json({ 
              error: 'External service error',
              status,
              details: process.env.NODE_ENV === 'development' ? error.message : undefined
            });
          } else {
            res.status(502).json({ 
              error: 'Bad gateway',
              details: process.env.NODE_ENV === 'development' ? error.message : undefined
            });
          }
        } else {
          res.status(500).json({ 
            error: 'Internal server error',
            details: process.env.NODE_ENV === 'development' ? 'Unknown error type' : undefined
          });
        }
      }

      // Ensure streams are cleaned up
      if (res.writableEnded === false) {
        res.end();
      }
    }
  }
}