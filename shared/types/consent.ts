import type { ProviderId } from './entities';
import { PROVIDER_IDS } from './entities';

export const CONSENT_PURPOSES = ['account_aggregation_read_only', 'ai_assistant_analysis'] as const;
export type ConsentPurpose = (typeof CONSENT_PURPOSES)[number];

/** Purpose that gates linking and syncing bank data. */
export const CONSENT_PURPOSE = 'account_aggregation_read_only' satisfies ConsentPurpose;
/** Purpose that gates sending data to the AI assistant's model provider. */
export const ASSISTANT_PURPOSE = 'ai_assistant_analysis' satisfies ConsentPurpose;

export const CONSENT_SCOPES = ['balances', 'transactions', 'net_worth', 'holdings'] as const;
export type ConsentScope = (typeof CONSENT_SCOPES)[number];

/** Scopes a consent must include before an institution may be linked or synced. */
export const REQUIRED_LINK_SCOPES: readonly ConsentScope[] = ['balances', 'transactions'];

export const DISCLOSURE_VERSION = '2026-11-29.1';

export interface DisclosureScope {
  id: ConsentScope;
  label: string;
  description: string;
}

export interface Disclosure {
  version: string;
  purpose: ConsentPurpose;
  scopes: DisclosureScope[];
  providers: readonly ProviderId[];
  /** Third parties that receive data under this consent, when it is not a bank provider. */
  recipients?: string[];
  cannot: string[];
  neverCollected: string[];
  commitments: string[];
}

/**
 * The text a user consents to. Its SHA-256 (over canonical JSON) is stored with each consent, so a record
 * proves exactly which wording was shown. Changing any wording requires bumping DISCLOSURE_VERSION.
 */
export const DISCLOSURE: Disclosure = {
  version: DISCLOSURE_VERSION,
  purpose: CONSENT_PURPOSE,
  scopes: [
    {
      id: 'balances',
      label: 'Account balances',
      description: 'The current balance of each account you choose to connect.',
    },
    {
      id: 'transactions',
      label: 'Transaction history',
      description: 'Up to 90 days of transactions, so we can show spending by category.',
    },
    {
      id: 'net_worth',
      label: 'Net worth tracking',
      description: 'Daily snapshots of your total assets and debts to draw your net worth trend.',
    },
    {
      id: 'holdings',
      label: 'Investment holdings',
      description: 'Positions in investment accounts, when your bank provides them.',
    },
  ],
  providers: PROVIDER_IDS,
  cannot: [
    'Move money or start payments',
    'Change or close your bank accounts',
    'Sell your data or use it for advertising',
  ],
  neverCollected: [
    'Your bank username or password (you enter them only with your bank or its connection provider)',
    'Your full card or account numbers',
    'Anything from accounts you do not choose to connect',
  ],
  commitments: [
    'Access is read-only and tied to this purpose only',
    'You can withdraw consent at any time; syncing stops immediately',
    'You can delete your connected data whenever you like',
    'Every consent decision is recorded in a tamper-evident log you can inspect',
  ],
};

export const ASSISTANT_DISCLOSURE: Disclosure = {
  version: '2026-11-29.1',
  purpose: ASSISTANT_PURPOSE,
  scopes: DISCLOSURE.scopes,
  providers: [],
  recipients: ['Google (Gemini API)'],
  cannot: [
    'Move money, start payments or change your accounts',
    'See anything beyond the data categories you allow here',
    'Use your data to train models or for advertising (requests are sent without being stored by the provider)',
  ],
  neverCollected: [
    'Your bank username or password',
    'Your full card or account numbers',
    'Your name or email address (only the figures needed to answer your question are sent)',
  ],
  commitments: [
    'Your question and the minimum account figures needed to answer it are sent to Google to generate a reply',
    'The assistant is an AI and does not give financial advice; check important answers yourself',
    'Withdraw consent at any time; the assistant stops immediately',
    'Your chat history is deleted when you delete your data',
  ],
};

export function getDisclosure(purpose: ConsentPurpose): Disclosure {
  return purpose === ASSISTANT_PURPOSE ? ASSISTANT_DISCLOSURE : DISCLOSURE;
}

