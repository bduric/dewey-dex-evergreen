import { Router } from 'express';
import { SmartSearchService } from '../services/SmartSearchService';
import { extractCityId } from '../middleware/cityMiddleware';

const router = Router();
const smartSearchService = new SmartSearchService();

// Apply city detection middleware to all routes
router.use(extractCityId);

/**
 * Get auto-complete suggestions from catalog data
 * GET /api/search/autocomplete?q=query&cityId=springfield
 * Headers: X-City-ID: springfield
 */
router.get('/autocomplete', async (req, res) => {
  try {
    const { q: query, limit = 10 } = req.query;
    const cityId = (req as any).cityId;
    
    if (!query || typeof query !== 'string') {
      return res.status(400).json({ error: 'Query parameter is required' });
    }

    const suggestions = await smartSearchService.getAutoCompleteSuggestions(
      cityId,
      query, 
      parseInt(limit as string) || 10
    );

    res.json(suggestions);
  } catch (error) {
    console.error('Auto-complete error:', error);
    res.status(500).json({ error: 'Failed to get suggestions' });
  }
});

/**
 * Get typo correction suggestions
 * GET /api/search/typo-correction?q=query&cityId=springfield
 * Headers: X-City-ID: springfield
 */
router.get('/typo-correction', async (req, res) => {
  try {
    const { q: query } = req.query;
    const cityId = (req as any).cityId;
    
    if (!query || typeof query !== 'string') {
      return res.status(400).json({ error: 'Query parameter is required' });
    }

    const correction = await smartSearchService.correctTypos(cityId, query);
    res.json(correction);
  } catch (error) {
    console.error('Typo correction error:', error);
    res.status(500).json({ error: 'Failed to correct typos' });
  }
});

/**
 * Get popular search terms
 * GET /api/search/popular?limit=10&cityId=springfield
 * Headers: X-City-ID: springfield
 */
router.get('/popular', async (req, res) => {
  try {
    const { limit = 10 } = req.query;
    const cityId = (req as any).cityId;
    
    const popularSearches = await smartSearchService.getPopularSearches(
      cityId,
      parseInt(limit as string) || 10
    );

    res.json({ searches: popularSearches });
  } catch (error) {
    console.error('Popular searches error:', error);
    res.status(500).json({ error: 'Failed to get popular searches' });
  }
});

/**
 * Enhanced search with smart features
 * POST /api/search/smart
 * Body: { query, cityId?, limit?, offset?, filters?, userId?, enableTypoCorrection?, enableAnalytics? }
 * Headers: X-City-ID: springfield
 */
router.post('/smart', async (req, res) => {
  try {
    const { 
      query, 
      limit = 20, 
      offset = 0, 
      filters = {},
      userId,
      enableTypoCorrection = true,
      enableAnalytics = true
    } = req.body;
    
    const cityId = (req as any).cityId;

    const results = await smartSearchService.smartSearch({
      query,
      cityId,
      limit,
      offset,
      filters,
      userId,
      enableTypoCorrection,
      enableAnalytics
    });

    res.json(results);
  } catch (error) {
    console.error('Smart search error:', error);
    res.status(500).json({ error: 'Failed to perform smart search' });
  }
});

/**
 * Get search analytics insights (admin only)
 * GET /api/search/insights?days=30&cityId=springfield
 * Headers: X-City-ID: springfield
 */
router.get('/insights', async (req, res) => {
  try {
    // TODO: Add admin authentication middleware
    const { days = 30 } = req.query;
    const cityId = (req as any).cityId;
    
    const insights = await smartSearchService.getSearchInsights(
      cityId,
      parseInt(days as string) || 30
    );

    res.json(insights);
  } catch (error) {
    console.error('Search insights error:', error);
    res.status(500).json({ error: 'Failed to get search insights' });
  }
});

export default router;