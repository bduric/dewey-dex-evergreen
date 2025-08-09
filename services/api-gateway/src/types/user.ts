/**
 * User-related types
 */

// User types
export interface User {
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

// Authentication types
export interface AuthRequest {
  email?: string;
  libraryCardId?: string;
  password: string;
  name?: string;
  isMinor?: boolean;
  parentUserId?: string;
}

export interface AuthResponse {
  user: User;
  token: string;
  expiresAt: string;
}

// Personal list types
export interface PersonalListItem {
  id: string;
  userId: string;
  catalogItemId: string;
  addedAt: string;
}

export interface PersonalListItemWithDetails {
  id: string;
  userId: string;
  catalogItemId: string;
  addedAt: string;
  title: string;
  author: string;
  coverImageUrl?: string;
  availability: {
    isAvailable: boolean;
    totalCopies: number;
    availableCopies: number;
    dueDate?: string;
    holdQueueLength: number;
  };
}

export interface AddToListRequest {
  catalogItemId: string;
}

export interface PersonalListResponse {
  items: PersonalListItemWithDetails[];
  total: number;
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