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

      // Set cache and CORS headers
      res.set({
        'Cache-Control': 'public, max-age=86400', // Cache for 24 hours
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET',
        'Access-Control-Allow-Headers': 'Content-Type',
        'Cross-Origin-Resource-Policy': 'cross-origin',
      });

      // Make the request to the external API
      const response = await axios.get(url, {
        responseType: 'stream',
        timeout: 10000,
        headers: {
          'User-Agent': 'LibraryApp/1.0'
        }
      });

      // Set the content type from the response
      if (response.headers['content-type']) {
        res.set('Content-Type', response.headers['content-type']);
      }

      // Set content length if available
      if (response.headers['content-length']) {
        res.set('Content-Length', response.headers['content-length']);
      }

      // Pipe the image data to the response
      response.data.pipe(res);

    } catch (error) {
      logger.error('Image proxy error:', error);
      
      if (axios.isAxiosError(error)) {
        if (error.code === 'ECONNABORTED') {
          res.status(408).json({ error: 'Request timeout' });
        } else if (error.response?.status) {
          res.status(error.response.status).json({ error: 'External service error' });
        } else {
          res.status(502).json({ error: 'Bad gateway' });
        }
      } else {
        res.status(500).json({ error: 'Internal server error' });
      }
    }
  }
}