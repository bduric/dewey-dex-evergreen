/**
 * API response types
 */
import { UserProfile, CatalogItem, PersonalListItem } from '../types/shared';

// Auth responses
export interface LoginResponse {
  user: UserProfile;
  token: string;
}

export interface RegisterResponse {
  user: UserProfile;
  token: string;
}

// Catalog responses
export interface CatalogSearchResponse {
  items: CatalogItem[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export interface CatalogItemResponse extends CatalogItem {}

export interface NewArrivalsResponse {
  items: CatalogItem[];
}

// User responses
export interface UserProfileResponse extends UserProfile {}

export interface MyListResponse {
  items: (PersonalListItem & { catalogItem: CatalogItem })[];
}

export interface AddToListResponse {
  success: boolean;
  item?: PersonalListItem & { catalogItem: CatalogItem };
}