'use strict';
const {plaidCredentials} = require('../../config/runtime.cjs');
const {createAdapter} = require('./adapter.cjs');
(async () => {
  if (process.env.NODE_ENV === 'production') throw new Error('Sandbox smoke test is development-only.');
  if (process.env.AB_PLAID_SANDBOX !== '1') throw new Error('Set AB_PLAID_SANDBOX=1 to run an external sandbox test.');
  const adapter = createAdapter(plaidCredentials(process.env));
  const result = await adapter.checkConnection();
  console.log(JSON.stringify(result));
})().catch(error => { console.error(error.message); process.exitCode = 1; });
