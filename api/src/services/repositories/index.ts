import type { IDatabaseService } from '../interfaces/IDatabaseService';
import { AccountRepository } from './AccountRepository';
import { AnalyticsRepository } from './AnalyticsRepository';
import { ConsentRepository } from './ConsentRepository';
import { InstitutionRepository } from './InstitutionRepository';
import { ProvenanceRepository } from './ProvenanceRepository';
import { TransactionRepository } from './TransactionRepository';
import { UserRepository } from './UserRepository';

export interface Repositories {
  users: UserRepository;
  institutions: InstitutionRepository;
  accounts: AccountRepository;
  transactions: TransactionRepository;
  analytics: AnalyticsRepository;
  consents: ConsentRepository;
  provenance: ProvenanceRepository;
}

/** Bind repositories to a database service; pass a transaction scope to run them atomically. */
export function createRepositories(db: IDatabaseService): Repositories {
  return {
    users: new UserRepository(db),
    institutions: new InstitutionRepository(db),
    accounts: new AccountRepository(db),
    transactions: new TransactionRepository(db),
    analytics: new AnalyticsRepository(db),
    consents: new ConsentRepository(db),
    provenance: new ProvenanceRepository(db),
  };
}
