import axios from 'axios';
import { QueryIntent, QueryEntity } from '../../../shared/src/types';
import { logger } from '../utils/logger';
import { config } from '../config';

/**
 * Service for natural language processing
 */
export class NLPService {
  private apiUrl: string;
  private apiKey: string;

  constructor() {
    // These would be loaded from environment variables in a real application
    this.apiUrl = config.nlp.apiUrl || 'https://api.nlp-service.com/v1';
    this.apiKey = config.nlp.apiKey || 'dummy-api-key';
  }

  /**
   * Analyzes user input to extract intents and entities
   * @param text User input text
   * @returns Recognized intent and entities
   */
  public async analyzeText(text: string): Promise<QueryIntent> {
    try {
      // In a real implementation, this would call an external NLP API
      // For now, we'll implement a simple rule-based approach
      
      const intent = this.determineIntent(text);
      const entities = this.extractEntities(text);
      
      return {
        primaryIntent: intent,
        entities,
        confidence: 0.85 // Mock confidence score
      };
    } catch (error) {
      logger.error('Error analyzing text with NLP service', { error, text });
      throw new Error('Failed to analyze text');
    }
  }

  /**
   * Simple rule-based intent detection
   * In a real implementation, this would use a more sophisticated NLP model
   */
  private determineIntent(text: string): 'DISCOVERY' | 'SPECIFIC_SEARCH' | 'REFINEMENT' | 'INFORMATION' | 'HELP' {
    const lowerText = text.toLowerCase();
    
    if (lowerText.includes('help') || lowerText.includes('how do i')) {
      return 'HELP';
    }
    
    if (lowerText.includes('more like') || lowerText.includes('similar to')) {
      return 'REFINEMENT';
    }
    
    if (lowerText.includes('what is') || lowerText.includes('tell me about')) {
      return 'INFORMATION';
    }
    
    if (
      lowerText.includes('book by') || 
      lowerText.includes('written by') || 
      lowerText.includes('titled') ||
      lowerText.includes('called')
    ) {
      return 'SPECIFIC_SEARCH';
    }
    
    // Default to discovery for general queries
    return 'DISCOVERY';
  }

  /**
   * Extract entities from text using pattern matching
   * In a real implementation, this would use named entity recognition from an NLP model
   */
  private extractEntities(text: string): QueryEntity[] {
    const entities: QueryEntity[] = [];
    const lowerText = text.toLowerCase();
    
    // Extract genres
    const genrePatterns = [
      { regex: /science fiction|sci-fi|scifi/i, value: 'science fiction' },
      { regex: /fantasy/i, value: 'fantasy' },
      { regex: /mystery/i, value: 'mystery' },
      { regex: /romance/i, value: 'romance' },
      { regex: /thriller/i, value: 'thriller' },
      { regex: /horror/i, value: 'horror' },
      { regex: /biography|memoir/i, value: 'biography' },
      { regex: /historical|history/i, value: 'historical' },
      { regex: /non-fiction|nonfiction/i, value: 'non-fiction' }
    ];
    
    for (const pattern of genrePatterns) {
      if (pattern.regex.test(lowerText)) {
        entities.push({
          type: 'GENRE',
          value: pattern.value,
          confidence: 0.9
        });
      }
    }
    
    // Extract moods
    const moodPatterns = [
      { regex: /happy|uplifting|cheerful/i, value: 'uplifting' },
      { regex: /sad|melancholy|depressing/i, value: 'melancholy' },
      { regex: /funny|humorous|comedy/i, value: 'humorous' },
      { regex: /scary|frightening/i, value: 'scary' },
      { regex: /thought-provoking|philosophical/i, value: 'thought-provoking' },
      { regex: /exciting|thrilling|action/i, value: 'exciting' }
    ];
    
    for (const pattern of moodPatterns) {
      if (pattern.regex.test(lowerText)) {
        entities.push({
          type: 'MOOD',
          value: pattern.value,
          confidence: 0.85
        });
      }
    }
    
    // Extract authors (simple pattern - in real implementation would use NER)
    const authorMatch = lowerText.match(/(?:by|author) ([a-z]+ [a-z]+)/i);
    if (authorMatch && authorMatch[1]) {
      entities.push({
        type: 'AUTHOR',
        value: authorMatch[1],
        confidence: 0.8
      });
    }
    
    // Extract formats
    const formatPatterns = [
      { regex: /ebook|e-book|digital book/i, value: 'ebook' },
      { regex: /audiobook|audio book/i, value: 'audiobook' },
      { regex: /physical book|hardcover|paperback/i, value: 'physical' }
    ];
    
    for (const pattern of formatPatterns) {
      if (pattern.regex.test(lowerText)) {
        entities.push({
          type: 'FORMAT',
          value: pattern.value,
          confidence: 0.9
        });
      }
    }
    
    // Extract age groups
    const agePatterns = [
      { regex: /children|kids/i, value: 'children' },
      { regex: /young adult|ya|teen/i, value: 'young adult' },
      { regex: /adult/i, value: 'adult' }
    ];
    
    for (const pattern of agePatterns) {
      if (pattern.regex.test(lowerText)) {
        entities.push({
          type: 'AGE_GROUP',
          value: pattern.value,
          confidence: 0.85
        });
      }
    }
    
    return entities;
  }

  /**
   * Calls external NLP API (mock implementation)
   * In a real implementation, this would make an actual API call
   */
  private async callNlpApi(text: string): Promise<any> {
    try {
      // This is a mock implementation
      // In a real application, this would call an external API
      /*
      const response = await axios.post(
        `${this.apiUrl}/analyze`,
        { text },
        {
          headers: {
            'Authorization': `Bearer ${this.apiKey}`,
            'Content-Type': 'application/json'
          }
        }
      );
      return response.data;
      */
      
      // For now, return mock data
      return {
        intent: this.determineIntent(text),
        entities: this.extractEntities(text)
      };
    } catch (error) {
      logger.error('Error calling NLP API', { error });
      throw new Error('Failed to process text with NLP service');
    }
  }
}