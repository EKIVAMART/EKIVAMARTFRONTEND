export type ApplicationStatus =
  'PENDING' | 'APPROVED' | 'REJECTED' | 'SUSPENDED';
export type ReferralStatus = 'REGISTERED' | 'REWARDED';
export type LedgerType =
  'REFERRAL_BONUS' | 'WITHDRAWAL' | 'REVERSAL' | 'CHARGEBACK';
export type WithdrawalStatus =
  'PENDING' | 'APPROVED' | 'PAID' | 'REJECTED' | 'FAILED';

export interface Ambassador {
  id: string;
  ambassadorId: string | null;
  status: ApplicationStatus;
  firstName: string;
  lastName: string;
  email: string;
  phoneNumber: string;
  whatsappNumber: string;
  state: string;
  city: string;
  institutionName: string | null;
  referralCode: string | null;
  referralLink: string | null;
  appliedAt: string;
  reviewedAt: string | null;
  rejectionReason: string | null;
  suspensionReason: string | null;
}

export interface ApplicationInput {
  state: string;
  city: string;
  institutionName?: string;
  phoneNumber?: string;
  whatsappNumber?: string;
}

export interface ReferralProgram {
  unlockThreshold?: number;
  tiers: { upToPrice: number | null; customerDiscount: number }[];
  oneTimePerCustomer: boolean;
}

export interface CodeValidation {
  state: 'VALID' | 'INVALID' | 'ALREADY_USED' | 'OWN_CODE';
  ambassadorFirstName: string | null;
}

export interface AmbassadorOverview {
  currency: 'NGN';
  totalReferrals: number;
  registeredCustomers: number;
  rewardedCustomers: number;
  pendingEarnings: number;
  approvedEarnings: number;
  availableBalance: number;
  withdrawnTotal: number;
}

export interface AmbassadorPage<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
}

export interface Referral {
  id: string;
  status: ReferralStatus;
  referredPerson: { displayName: string };
  registeredAt: string;
  rewardedAt: string | null;
  rewardAmount: number | null;
}

export interface LedgerEntry {
  id: string;
  type: LedgerType;
  direction: 'CREDIT' | 'DEBIT';
  amount: number;
  balanceAfter: number;
  status: string;
  orderNumber: string | null;
  createdAt: string;
}

export interface PayoutAccount {
  bankName: string;
  accountNumberMasked: string;
  accountName: string;
}

export interface Withdrawal {
  id: string;
  amount: number;
  currency: 'NGN';
  status: WithdrawalStatus;
  bankName: string;
  accountNumberMasked: string;
  rejectionReason: string | null;
  requestedAt: string;
  paidAt: string | null;
}

export interface ReferralUnlock {
  threshold: number;
  eligibleSubtotal: number;
  amountToUnlock: number;
  potentialDiscount: number;
  unlocked: boolean;
}

export interface ReferralSummary {
  unlock?: ReferralUnlock | null;
  eligible: boolean;
  discountTotal: number;
  reason: 'NOT_REFERRED' | 'ALREADY_USED' | 'AMBASSADOR_SUSPENDED' | null;
}

export interface ReferralLine {
  listedUnitPrice?: number;
  referralDiscount?: number;
}
