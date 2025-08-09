/**
 * BorrowedItem model for tracking user borrowings
 */

export interface BorrowedItem {
  id: string;
  userId: string;
  catalogItemId: string;
  borrowedAt: string;
  dueDate: string;
  returnedAt?: string;
  renewalCount: number;
  maxRenewals: number;
  transactionId: string;
  status: 'ACTIVE' | 'RETURNED' | 'OVERDUE' | 'RENEWED';
  itemType: 'PHYSICAL_BOOK' | 'EBOOK' | 'AUDIOBOOK' | 'DVD' | 'MAGAZINE' | 'CD' | 'JOURNAL' | 'OTHER';
  createdAt: string;
  updatedAt: string;
}

export interface BorrowingLimits {
  maxPhysicalBooks: number;
  maxEbooks: number;
  maxAudiobooks: number;
  maxDvds: number;
  maxOther: number;
  defaultLoanPeriodDays: number;
  maxRenewals: number;
}

export interface BorrowingStats {
  totalBorrowed: number;
  currentlyBorrowed: number;
  overdue: number;
  renewalsUsed: number;
  availableRenewals: number;
}