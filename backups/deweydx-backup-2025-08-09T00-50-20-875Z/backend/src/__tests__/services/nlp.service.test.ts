import { NLPService } from '../../services/nlp.service';
import { QueryIntent } from '../../../../shared/src/types';

describe('NLPService', () => {
  let nlpService: NLPService;

  beforeEach(() => {
    nlpService = new NLPService();
  });

  describe('analyzeText', () => {
    it('should detect DISCOVERY intent for general queries', async () => {
      const result = await nlpService.analyzeText('I want to find a good book to read');
      
      expect(result).toBeDefined();
      expect(result.primaryIntent).toBe('DISCOVERY');
    });

    it('should detect SPECIFIC_SEARCH intent for author queries', async () => {
      const result = await nlpService.analyzeText('I want a book by Stephen King');
      
      expect(result).toBeDefined();
      expect(result.primaryIntent).toBe('SPECIFIC_SEARCH');
      
      const authorEntity = result.entities.find(e => e.type === 'AUTHOR');
      expect(authorEntity).toBeDefined();
      expect(authorEntity?.value).toBe('stephen king');
    });

    it('should detect HELP intent for help queries', async () => {
      const result = await nlpService.analyzeText('How do I search for books?');
      
      expect(result).toBeDefined();
      expect(result.primaryIntent).toBe('HELP');
    });

    it('should detect REFINEMENT intent for refinement queries', async () => {
      const result = await nlpService.analyzeText('I want something similar to what I just saw');
      
      expect(result).toBeDefined();
      expect(result.primaryIntent).toBe('REFINEMENT');
    });

    it('should detect INFORMATION intent for information queries', async () => {
      const result = await nlpService.analyzeText('Tell me about science fiction');
      
      expect(result).toBeDefined();
      expect(result.primaryIntent).toBe('INFORMATION');
    });

    it('should extract genre entities correctly', async () => {
      const result = await nlpService.analyzeText('I want a science fiction book');
      
      expect(result).toBeDefined();
      
      const genreEntity = result.entities.find(e => e.type === 'GENRE');
      expect(genreEntity).toBeDefined();
      expect(genreEntity?.value).toBe('science fiction');
    });

    it('should extract mood entities correctly', async () => {
      const result = await nlpService.analyzeText('I want a funny book');
      
      expect(result).toBeDefined();
      
      const moodEntity = result.entities.find(e => e.type === 'MOOD');
      expect(moodEntity).toBeDefined();
      expect(moodEntity?.value).toBe('humorous');
    });

    it('should extract format entities correctly', async () => {
      const result = await nlpService.analyzeText('I want an audiobook');
      
      expect(result).toBeDefined();
      
      const formatEntity = result.entities.find(e => e.type === 'FORMAT');
      expect(formatEntity).toBeDefined();
      expect(formatEntity?.value).toBe('audiobook');
    });

    it('should extract age group entities correctly', async () => {
      const result = await nlpService.analyzeText('I want a book for young adults');
      
      expect(result).toBeDefined();
      
      const ageGroupEntity = result.entities.find(e => e.type === 'AGE_GROUP');
      expect(ageGroupEntity).toBeDefined();
      expect(ageGroupEntity?.value).toBe('young adult');
    });

    it('should extract multiple entities from a complex query', async () => {
      const result = await nlpService.analyzeText('I want a funny science fiction book for young adults');
      
      expect(result).toBeDefined();
      expect(result.entities.length).toBeGreaterThanOrEqual(3);
      
      const genreEntity = result.entities.find(e => e.type === 'GENRE');
      expect(genreEntity).toBeDefined();
      expect(genreEntity?.value).toBe('science fiction');
      
      const moodEntity = result.entities.find(e => e.type === 'MOOD');
      expect(moodEntity).toBeDefined();
      expect(moodEntity?.value).toBe('humorous');
      
      const ageGroupEntity = result.entities.find(e => e.type === 'AGE_GROUP');
      expect(ageGroupEntity).toBeDefined();
      expect(ageGroupEntity?.value).toBe('young adult');
    });
  });
});