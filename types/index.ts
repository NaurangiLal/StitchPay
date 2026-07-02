export type UserRole = 'OWNER' | 'MANAGER' | 'CASHIER';
export type LoyaltyTier = 'BRONZE' | 'SILVER' | 'GOLD';
export type TransactionStatus = 'COMPLETED' | 'PENDING' | 'FAILED';
export type PaymentType = 'UPI' | 'CASH' | 'CARD';
export type RewardRuleType = 'POINTS' | 'CASHBACK' | 'VISIT';

export interface Merchant {
  id: string;
  name: string;
  email: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface Store {
  id: string;
  name: string;
  address: string | null;
  phone: string | null;
  merchantId: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface User {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  merchantId: string;
  /**
   * Stores this staff member may access.
   * Empty array (or OWNER role) = access to every store in the merchant.
   */
  assignedStoreIds?: string[];
  createdAt: Date;
  updatedAt: Date;
}

export interface Customer {
  id: string;
  name: string;
  email: string | null;
  phone: string;
  segment: 'NEW' | 'REPEAT' | 'HIGH_SPENDER' | 'AT_RISK';
  storeId: string;
  createdAt: Date;
  updatedAt: Date;
  loyaltyAccount?: LoyaltyAccount | null;
}

export interface LoyaltyAccount {
  id: string;
  customerId: string;
  pointsBalance: number;
  cashbackBalance: number;
  visitsCount: number;
  tier: LoyaltyTier;
  createdAt: Date;
  updatedAt: Date;
}

export interface Transaction {
  id: string;
  storeId: string;
  customerId: string | null;
  customerName?: string | null;
  amount: number;
  status: TransactionStatus;
  paymentMethods: PaymentMethod[];
  loyaltyPointsEarned: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface PaymentMethod {
  id: string;
  transactionId: string;
  method: PaymentType;
  amount: number;
  createdAt: Date;
}

export interface RewardRule {
  id: string;
  storeId: string;
  name: string;
  type: RewardRuleType;
  ratio: number;
  minPurchase: number;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface Redemption {
  id: string;
  loyaltyAccountId: string;
  pointsRedeemed: number;
  cashbackRedeemed: number;
  value: number;
  createdAt: Date;
}

export interface DailySummary {
  id: string;
  storeId: string;
  date: Date;
  totalRevenue: number;
  transactionCount: number;
  upiRevenue: number;
  cashRevenue: number;
  cardRevenue: number;
  repeatCustomerCount: number;
  createdAt: Date;
  updatedAt: Date;
}
