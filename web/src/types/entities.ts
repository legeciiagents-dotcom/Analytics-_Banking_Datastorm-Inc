// Wire contracts come from the shared package so the web app and API cannot drift apart.
export type {
  Account,
  AccountStatus,
  AccountType,
  BreakdownItem,
  Institution,
  InstitutionStatus,
  NetWorthSummary,
  ProviderId,
  SpendingCategory,
  SpendingSummary,
  Transaction,
  TransactionStatus,
  TrendPoint,
  User,
} from '../../../shared/types/entities';
export type { Session, TransactionPage } from '../../../shared/types/api';

import type { ProviderId } from '../../../shared/types/entities';

export interface Provider {
  id: ProviderId;
  name: string;
  description: string;
}

export interface Credentials {
  email: string;
  password: string;
}

export interface CreateAccountInput {
  email: string;
  password: string;
  displayName?: string;
}
