'use strict';
const SANDBOX = 'https://sandbox.plaid.com';
const allowed = new Set(['/sandbox/public_token/create', '/item/public_token/exchange', '/accounts/get', '/transactions/sync', '/item/remove']);
const pause = ms => new Promise(resolve => setTimeout(resolve, ms));

function createAdapter({ clientId, secret, fetchFn = globalThis.fetch }) {
  if (!clientId || !secret) throw new Error('Sandbox credentials are required.');
  async function post(path, body) {
    if (!allowed.has(path)) throw new Error('Unsupported sandbox operation.');
    let response;
    try {
      response = await fetchFn(SANDBOX + path, {
        method: 'POST', redirect: 'error', signal: AbortSignal.timeout(10000),
        headers: {'Content-Type': 'application/json', 'PLAID-CLIENT-ID': clientId, 'PLAID-SECRET': secret, 'Plaid-Version': '2020-09-14'},
        body: JSON.stringify(body)
      });
    } catch { throw new Error('Sandbox request failed.'); }
    if (!response.ok) throw new Error('Sandbox operation failed: ' + path);
    try { return await response.json(); } catch { throw new Error('Invalid sandbox response.'); }
  }
  return {
    async checkConnection({ wait = pause } = {}) {
      let token, summary, error, cleanupFailed = false;
      try {
        const publicResult = await post('/sandbox/public_token/create', {institution_id: 'ins_109508', initial_products: ['transactions']});
        if (typeof publicResult.public_token !== 'string' || !publicResult.public_token.startsWith('public-sandbox-')) throw new Error('Expected a sandbox public token.');
        const item = await post('/item/public_token/exchange', {public_token: publicResult.public_token});
        if (typeof item.access_token !== 'string' || !item.access_token.startsWith('access-sandbox-')) throw new Error('Expected a sandbox access token.');
        token = item.access_token;
        const accounts = await post('/accounts/get', {access_token: token});
        if (!Array.isArray(accounts.accounts) || !accounts.accounts.length) throw new Error('No sandbox accounts available.');
        let count = 0, cursor, seen = new Set();
        // An initial sync may be empty while synthetic history is prepared.
        for (let attempt = 0; attempt < 6 && !count; attempt++) {
          for (let page = 0; ; page++) {
            if (page >= 10) throw new Error('Sandbox pagination limit reached.');
            const sync = await post('/transactions/sync', {access_token: token, count: 100, ...(cursor ? {cursor} : {})});
            if (!Array.isArray(sync.added) || typeof sync.has_more !== 'boolean') throw new Error('Invalid sandbox sync result.');
            count += sync.added.length;
            if (sync.next_cursor) cursor = sync.next_cursor;
            if (!sync.has_more) break;
            if (!sync.next_cursor || seen.has(cursor)) throw new Error('Sandbox cursor did not advance.');
            seen.add(cursor);
          }
          if (!count && attempt < 5) await wait(2000);
        }
        if (!count) throw new Error('Synthetic transactions were not ready; rerun the smoke test.');
        summary = {accountCount: accounts.accounts.length, addedTransactionCount: count};
      } catch (reason) { error = reason; }
      finally {
        if (token) {
          try { await post('/item/remove', {access_token: token}); }
          catch { cleanupFailed = true; }
        }
      }
      if (cleanupFailed) throw new Error('Sandbox cleanup not confirmed. Review the test item in the Plaid dashboard.');
      if (error) throw error;
      return {...summary, disconnected: true};
    }
  };
}
module.exports = {createAdapter};
