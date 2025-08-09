/**
 * Redux store types
 * Contains type definitions for the Redux store
 */
import { 
  UserProfile, 
  CatalogItem, 
  PersonalListItem,
  ConversationSession, 
  ConversationMessage,
  FamilyAccount,
  FamilyActivity
} from '../types/shared';

/**
 * Authentication state interface
 */
export interface AuthState {
  user: UserProfile | null;
  token: string | null;
  isAuthenticated: boolean;
  loading: boolean;
  error: string | null;
}

/**
 * Catalog state interface
 */
export interface CatalogState {
  items: CatalogItem[];
  selectedItem: CatalogItem | null;
  newArrivals: CatalogItem[];
  loading: boolean;
  error: string | null;
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
  lastFetched: string | null;
  cacheExpiry: number;
  sessionId: string | null;
}

/**
 * My List state interface
 */
export interface MyListState {
  items: (PersonalListItem & { catalogItem: CatalogItem })[];
  loading: boolean;
  error: string | null;
}

/**
 * Borrowed Items state interface
 */
export interface BorrowedItemsState {
  items: any[];
  stats: any | null;
  loading: boolean;
  error: string | null;
}

/**
 * Holds state interface
 */
export interface HoldsState {
  holds: any[];
  stats: any | null;
  loading: boolean;
  error: string | null;
  placingHold: boolean;
  cancellingHold: string | null;
}

/**
 * Recommendations state interface
 */
export interface RecommendationsState {
  forYou: CatalogItem[];
  similar: CatalogItem[];
  topTitles: CatalogItem[];
  byCategory: Record<string, CatalogItem[]>;
  categoryPagination: Record<string, {
    items: CatalogItem[];
    offset: number;
    hasMore: boolean;
    loading: boolean;
  }>;
  loading: boolean;
  error: string | null;
  lastFetched: string | null;
  cacheExpiry: number;
  sessionId: string | null;
}

/**
 * Search state interface
 */
export interface SearchState {
  currentSession: ConversationSession | null;
  messages: ConversationMessage[];
  results: CatalogItem[];
  loading: boolean;
  error: string | null;
}

/**
 * Family state interface
 */
export interface FamilyState {
  linkedAccounts: FamilyAccount[];
  familyActivity: FamilyActivity[];
  loading: boolean;
  error: string | null;
}

/**
 * Categories state interface
 */
export interface CategoriesState {
  categories: string[];
  loading: boolean;
  error: string | null;
}

/**
 * Chat popup state interface
 */
export interface ChatPopupState {
  isOpen: boolean;
  isMinimized: boolean;
  position: {
    x: number;
    y: number;
  };
  size: {
    width: number;
    height: number;
  };
  lastPage: string;
}

/**
 * Root state interface
 * Represents the entire Redux store state
 */
export interface RootState {
  auth: AuthState;
  catalog: CatalogState;
  myList: MyListState;
  borrowedItems: BorrowedItemsState;
  holds: HoldsState;
  recommendations: RecommendationsState;
  search: SearchState;
  family: FamilyState;
  categories: CategoriesState;
  chatPopup: ChatPopupState;
}