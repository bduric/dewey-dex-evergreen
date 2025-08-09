/**
 * Hold model for tracking user holds on catalog items
 */

export interface Hold {
  id: string;
  userId: string;
  catalogItemId: string;
  position: number;
  placedAt: string;
  estimatedAvailableDate?: string;
  status: 'ACTIVE' | 'READY' | 'EXPIRED' | 'CANCELLED';
  notifiedAt?: string;
  expiresAt?: string;
}

export interface HoldWithItem extends Hold {
  catalogItem?: any; // Will be populated with catalog item details
}

export interface HoldStats {
  totalHolds: number;
  activeHolds: number;
  readyHolds: number;
  expiredHolds: number;
}