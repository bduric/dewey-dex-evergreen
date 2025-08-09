import { CatalogItem } from '../types/shared';
import { getDeterministicCover } from './coverImageUtils';

// Book data for consistent fallbacks
export const bookData = [
  { 
    title: 'To Kill a Mockingbird', 
    author: 'Harper Lee',
    synopsis: 'A gripping, heart-wrenching, and wholly remarkable tale of coming-of-age in a South poisoned by virulent prejudice.',
    year: 1960,
    genres: ['Fiction', 'Classic', 'Historical']
  },
  { 
    title: '1984', 
    author: 'George Orwell',
    synopsis: 'A dystopian novel set in a totalitarian society where critical thought is suppressed under a regime of surveillance and propaganda.',
    year: 1949,
    genres: ['Fiction', 'Dystopian', 'Political']
  },
  { 
    title: 'The Great Gatsby', 
    author: 'F. Scott Fitzgerald',
    synopsis: 'A portrait of the Jazz Age in all of its decadence and excess, exploring themes of wealth, class, love and the American Dream.',
    year: 1925,
    genres: ['Fiction', 'Classic', 'Literary']
  },
  { 
    title: 'Pride and Prejudice', 
    author: 'Jane Austen',
    synopsis: 'A romantic novel of manners that follows the character development of Elizabeth Bennet, who learns about the repercussions of hasty judgments.',
    year: 1813,
    genres: ['Fiction', 'Romance', 'Classic']
  },
  { 
    title: 'The Catcher in the Rye', 
    author: 'J.D. Salinger',
    synopsis: 'A story of teenage alienation and loss of innocence that has been translated into almost all of the world\'s major languages.',
    year: 1951,
    genres: ['Fiction', 'Coming-of-age', 'Classic']
  },
  { 
    title: 'The Hobbit', 
    author: 'J.R.R. Tolkien',
    synopsis: 'A fantasy novel about the adventures of hobbit Bilbo Baggins, who is hired by the wizard Gandalf as a burglar for a group of dwarves.',
    year: 1937,
    genres: ['Fiction', 'Fantasy', 'Adventure']
  },
  { 
    title: 'Harry Potter and the Sorcerer\'s Stone', 
    author: 'J.K. Rowling',
    synopsis: 'The first novel in the Harry Potter series that follows a young wizard, Harry Potter, and his friends at Hogwarts School of Witchcraft and Wizardry.',
    year: 1997,
    genres: ['Fiction', 'Fantasy', 'Young Adult']
  },
  { 
    title: 'The Lord of the Rings', 
    author: 'J.R.R. Tolkien',
    synopsis: 'An epic high-fantasy novel that follows the quest to destroy the One Ring, which was created by the Dark Lord Sauron.',
    year: 1954,
    genres: ['Fiction', 'Fantasy', 'Epic']
  },
  { 
    title: 'The Alchemist', 
    author: 'Paulo Coelho',
    synopsis: 'A philosophical novel about a young Andalusian shepherd who dreams of finding worldly treasures and embarks on a journey to find his destiny.',
    year: 1988,
    genres: ['Fiction', 'Philosophy', 'Adventure']
  },
  { 
    title: 'The Hunger Games', 
    author: 'Suzanne Collins',
    synopsis: 'A dystopian novel set in a post-apocalyptic nation where young people must participate in a televised death match called the Hunger Games.',
    year: 2008,
    genres: ['Fiction', 'Dystopian', 'Young Adult']
  }
];

// Fixed IDs for consistent results
const fixedIds = [
  'BOOK_1000',
  'BOOK_1001',
  'BOOK_1002',
  'BOOK_1003',
  'BOOK_1004',
  'BOOK_1005',
  'OL1006W',
  'OL1007W',
  'OL1008W',
  'OL1009W'
];

/**
 * Generate fallback items when API calls fail
 */
export const generateFallbackItems = (category: string, count: number = 10): CatalogItem[] => {
  const items: CatalogItem[] = [];
  
  // Create fallback items
  for (let i = 0; i < Math.min(count, bookData.length); i++) {
    const book = bookData[i];
    
    // Use fixed ID for consistent results
    const id = fixedIds[i];
    
    // Add relevant genres based on category
    const genres = [category];
    if (!genres.includes(book.genres[0])) {
      genres.push(book.genres[0]);
    }
    
    items.push({
      id,
      ilsId: id,
      title: book.title,
      authors: [book.author],
      genres,
      synopsis: book.synopsis,
      publicationYear: book.year,
      itemType: 'PHYSICAL_BOOK',
      coverImageUrl: getDeterministicCover(book.title),
      availability: {
        isAvailable: true,
        totalCopies: 3,
        availableCopies: 2,
        holdQueueLength: 0
      },
      rating: 4.5,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    });
  }
  
  return items;
};