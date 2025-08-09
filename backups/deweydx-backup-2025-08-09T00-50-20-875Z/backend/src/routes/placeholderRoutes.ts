import { Router, Request, Response } from 'express';

const router = Router();

// Color mapping for different genres
const genreColors: { [key: string]: string } = {
  'non-fiction': '#4A5568',
  'biography': '#B8860B',
  'cooking': '#8B4513',
  'history': '#8B4513',
  'science': '#4169E1',
  'art': '#9932CC',
  'mystery': '#2F2F2F',
  'romance': '#FF1493',
  'fantasy': '#9370DB',
  'travel': '#228B22',
  'business': '#2F4F4F',
  'education': '#708090',
  'young-adult': '#FF6347',
  'religion': '#DAA520',
  'health': '#FF4500',
  'technology': '#4682B4',
  'philosophy': '#800080',
  'psychology': '#20B2AA',
  'law': '#2F4F4F',
  'music': '#FF8C00',
  'sports': '#006400',
  'fiction': '#6B7280'
};

/**
 * Generate SVG placeholder for book covers
 */
router.get('/:genre', (req: Request, res: Response) => {
  const genre = req.params.genre.toLowerCase();
  const color = genreColors[genre] || genreColors['fiction'];
  const label = genre.split('-').map(word => 
    word.charAt(0).toUpperCase() + word.slice(1)
  ).join(' ');

  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" width="300" height="450">
      <rect width="100%" height="100%" fill="${color}"/>
      <text x="50%" y="50%" font-family="Arial, sans-serif" font-size="24" 
            fill="white" text-anchor="middle" dy=".3em">${label}</text>
    </svg>
  `;

  res.setHeader('Content-Type', 'image/svg+xml');
  res.setHeader('Cache-Control', 'public, max-age=86400'); // Cache for 24 hours
  res.send(svg);
});

export default router;