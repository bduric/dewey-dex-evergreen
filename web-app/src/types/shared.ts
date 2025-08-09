/**
 * Shared types for the frontend
 */

// User types
export interface UserProfile {
  id: string;
  libraryCardId: string;
  email: string;
  name: string;
  interests: string[];
  isMinor: boolean;
  parentUserId?: string;
  createdAt?: string;
  updatedAt?: string;
}

// Catalog types
export interface CatalogItem {
  id: string;
  ilsId: string;
  title: string;
  authors: string[];
  isbn?: string;
  genres: string[];
  synopsis?: string;
  description?: string;
  publicationYear: number;
  itemType: 'PHYSICAL_BOOK' | 'EBOOK' | 'AUDIOBOOK';
  coverImageUrl?: string;
  availability: ItemAvailability;
  rating?: number;
  ratingCount?: number;
  pageCount?: number;
  publisher?: string;
  language?: string;
  series?: string;
  seriesOrder?: number;
  createdAt: string;
  updatedAt: string;
}

export interface ItemAvailability {
  isAvailable: boolean;
  totalCopies: number;
  availableCopies: number;
  dueDate?: string;
  holdQueueLength: number;
  estimatedWaitTime?: string;
  locationCode?: string;
  callNumber?: string;
}

// Personal list types
export interface PersonalListItem {
  id: string;
  userId: string;
  catalogItemId: string;
  addedAt: string;
}

export interface PersonalListItemWithDetails extends PersonalListItem {
  catalogItem: CatalogItem;
}

// Conversation types
export interface ChatUIState {
  isOpen: boolean;
  isMinimized: boolean;
  position?: {
    x: number;
    y: number;
  };
  size?: {
    width: number;
    height: number;
  };
  lastPage?: string; // Tracks which page the chat was last opened from
}

export interface ConversationSession {
  id: string;
  userId: string;
  messages: ConversationMessage[];
  context: SearchContext;
  uiState?: ChatUIState;
  createdAt: string;
  updatedAt: string;
}

export interface ConversationMessage {
  id: string;
  role: 'USER' | 'ASSISTANT';
  content: string;
  recommendations?: string[];
  timestamp: string;
}

export interface SearchContext {
  query: string;
  filters: Record<string, any>;
  refinements: Refinement[];
}

export interface Refinement {
  type: 'GENRE' | 'AUTHOR' | 'MOOD' | 'FORMAT' | 'AGE_GROUP' | 'TIMEFRAME' | 'EXCLUDE_GENRE' | 'EXCLUDE_AUTHOR';
  value: string;
}

// Family types
export interface FamilyAccount {
  id: string;
  name: string;
  libraryCardId: string;
  isMinor: boolean;
}

export interface FamilyActivity {
  id: string;
  userId: string;
  userName: string;
  itemId: string;
  itemTitle: string;
  activityType: 'BORROW' | 'RETURN' | 'HOLD' | 'RENEW';
  timestamp: string;
  dueDate?: string;
}

// API response types
export interface ApiResponse<T> {
  data: T;
  success?: boolean;
  timestamp?: string;
}

export interface ErrorResponse {
  error: {
    code: string;
    message: string;
    details?: any;
  };
  timestamp: string;
  requestId: string;
}