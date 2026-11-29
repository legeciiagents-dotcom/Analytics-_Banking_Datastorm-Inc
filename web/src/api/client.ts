import type { ErrorResponse } from '../../../shared/types/api';
import type { Provider, Session, User } from '../types';
import { ApiError, type ApiClient, type TransactionQuery } from './types';

const BASE_URL = (import.meta.env.VITE_API_BASE_URL as string | undefined) ?? '/api';

const PROVIDERS: Provider[] = [
  { id: 'plaid', name: 'Plaid', description: 'US and Canada banks, cards and brokerages' },
  { id: 'mx', name: 'MX', description: 'US banks and credit unions' },
  { id: 'finicity', name: 'Finicity', description: 'US retirement and investment accounts' },
  { id: 'tink', name: 'Tink', description: 'European banks and cards' },
  { id: 'truelayer', name: 'TrueLayer', description: 'UK and European open banking' },
  { id: 'akoya', name: 'Akoya', description: 'Data-access network for US brokerages' },
];

// The session token lives only in memory; it is never written to storage.
let sessionToken: string | null = null;

function isErrorResponse(value: unknown): value is ErrorResponse {
  if (typeof value !== 'object' || value === null || !('error' in value)) return false;
  const error = (value as { error: unknown }).error;
  return (
    typeof error === 'object' &&
    error !== null &&
    typeof (error as { code?: unknown }).code === 'string' &&
    typeof (error as { message?: unknown }).message === 'string'
  );
}

function withQuery(path: string, params: Record<string, string | undefined>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value) search.set(key, value);
  }
  const text = search.toString();
  return text ? `${path}?${text}` : path;
}

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (sessionToken) headers.Authorization = `Bearer ${sessionToken}`;

  let response: Response;
  try {
    response = await fetch(`${BASE_URL}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, 'NETWORK_ERROR', 'The service could not be reached. Check your connection and try again.');
  }

  if (response.status === 204) return undefined as T;

  const payload: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    if (isErrorResponse(payload)) throw new ApiError(response.status, payload.error.code, payload.error.message);
    throw new ApiError(response.status, 'HTTP_ERROR', `The request failed with status ${response.status}.`);
  }
  return payload as T;
}

export const liveClient: ApiClient = {
  createLinkToken: ({ provider, institutionId }) =>
    request('POST', '/links/token', { provider, ...(institutionId ? { institutionId } : {}) }),

  exchangeLinkToken: ({ provider, publicToken }) => request('POST', '/links/exchange', { provider, publicToken }),

  listInstitutions: () => request('GET', '/institutions'),

  syncInstitution: (id) => request('POST', `/institutions/${encodeURIComponent(id)}/sync`),

  deleteInstitution: (id) => request('DELETE', `/institutions/${encodeURIComponent(id)}`),

  listAccounts: () => request('GET', '/accounts'),

  getAccount: (id) => request('GET', `/accounts/${encodeURIComponent(id)}`),

  listTransactions: (accountId, query: TransactionQuery = {}) =>
    request(
      'GET',
      withQuery(`/accounts/${encodeURIComponent(accountId)}/transactions`, {
        cursor: query.cursor,
        from: query.from,
        to: query.to,
        category: query.category,
      }),
    ),

  getNetWorth: () => request('GET', '/analytics/net-worth'),

  getSpending: ({ period }) => request('GET', withQuery('/analytics/spending', { period })),

  deleteMyData: () => request('DELETE', '/me/data'),

  getCurrentUser: async (): Promise<User | null> => {
    if (!sessionToken) return null;
    try {
      return await request<User>('GET', '/auth/me');
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        sessionToken = null;
        return null;
      }
      throw error;
    }
  },

  login: async (credentials): Promise<Session> => {
    const session = await request<Session>('POST', '/auth/login', credentials);
    sessionToken = session.token;
    return session;
  },

  logout: async () => {
    sessionToken = null;
  },

  createAccount: (input) => request<User>('POST', '/auth/register', input),

  listProviders: () => Promise.resolve(PROVIDERS.map((provider) => ({ ...provider }))),
};
