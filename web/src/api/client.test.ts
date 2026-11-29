import { afterEach, describe, expect, it, vi } from 'vitest';
import { liveClient } from '@/api/client';
import { ApiError } from '@/api/types';

function respond(status: number, body?: unknown): Response {
  return new Response(body === undefined ? null : JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

afterEach(async () => {
  await liveClient.logout();
  vi.unstubAllGlobals();
});

describe('live api client', () => {
  it('has no user before sign-in and makes no request', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    expect(await liveClient.getCurrentUser()).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('sends the bearer token after login and builds transaction queries', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(respond(200, { user: { id: 'u1', email: 'a@b.co', displayName: 'A' }, token: 't0k' }))
      .mockResolvedValueOnce(respond(200, { items: [], nextCursor: null }));
    vi.stubGlobal('fetch', fetchMock);

    await liveClient.login({ email: 'a@b.co', password: 'a-long-enough-password' });
    await liveClient.listTransactions('acc 1', { category: 'Groceries', from: '2026-11-01' });

    const [url, init] = fetchMock.mock.calls[1] as [string, RequestInit];
    expect(url).toBe('/api/accounts/acc%201/transactions?from=2026-11-01&category=Groceries');
    expect((init.headers as Record<string, string>).Authorization).toBe('Bearer t0k');
  });

  it('maps API error envelopes and network failures to ApiError', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValueOnce(respond(401, { error: { code: 'UNAUTHORIZED', message: 'Bad credentials' } })),
    );
    await expect(liveClient.login({ email: 'a@b.co', password: 'x' })).rejects.toMatchObject({
      status: 401,
      code: 'UNAUTHORIZED',
      message: 'Bad credentials',
    });

    vi.stubGlobal('fetch', vi.fn().mockRejectedValueOnce(new TypeError('fetch failed')));
    await expect(liveClient.listAccounts()).rejects.toBeInstanceOf(ApiError);
  });

  it('treats 204 as success with no body', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(respond(204)));
    await expect(liveClient.deleteMyData()).resolves.toBeUndefined();
  });
});
