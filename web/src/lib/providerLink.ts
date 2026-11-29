import type { ProviderId } from '@/types';
import { PROVIDER_NAMES } from './accounts';

const PLAID_LINK_SCRIPT = 'https://cdn.plaid.com/link/v2/stable/link-initialize.js';

interface PlaidHandler {
  open(): void;
  destroy(): void;
}

interface PlaidGlobal {
  create(config: {
    token: string;
    onSuccess: (publicToken: string) => void;
    onExit: (error: unknown) => void;
  }): PlaidHandler;
}

const plaidGlobal = (): PlaidGlobal | undefined => (window as unknown as { Plaid?: PlaidGlobal }).Plaid;

function loadPlaidScript(): Promise<PlaidGlobal> {
  const existing = plaidGlobal();
  if (existing) return Promise.resolve(existing);
  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = PLAID_LINK_SCRIPT;
    script.async = true;
    script.onload = () => {
      const loaded = plaidGlobal();
      if (loaded) resolve(loaded);
      else reject(new Error('The Plaid Link widget did not load.'));
    };
    script.onerror = () => reject(new Error('The Plaid Link widget could not be loaded.'));
    document.head.appendChild(script);
  });
}

/** Opens the provider's hosted widget and resolves with the public token it returns. */
export async function openProviderLink(provider: ProviderId, linkToken: string): Promise<string> {
  if (provider !== 'plaid') {
    throw new Error(`Linking through ${PROVIDER_NAMES[provider]} is not available yet. Choose Plaid.`);
  }
  const plaid = await loadPlaidScript();
  return new Promise<string>((resolve, reject) => {
    const handler = plaid.create({
      token: linkToken,
      onSuccess: (publicToken) => {
        handler.destroy();
        resolve(publicToken);
      },
      onExit: () => {
        handler.destroy();
        reject(new Error('Linking was cancelled before it finished.'));
      },
    });
    handler.open();
  });
}
