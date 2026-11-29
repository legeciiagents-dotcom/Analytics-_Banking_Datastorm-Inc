'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {spawnSync} = require('node:child_process');
const {backendConfig, plaidCredentials, vaultConfig} = require('../config/runtime.cjs');
const {createVault} = require('../backend/hosted/vault.cjs');

const values = {
  PLAID_CLIENT_ID: 'synthetic-id',
  PLAID_SANDBOX_SECRET: 'synthetic-secret',
  AB_SANDBOX_VAULT_KEY: 'a1'.repeat(32)
};
const temp = t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ab-config-'));
  t.after(() => fs.rmSync(dir, {recursive: true, force: true}));
  return dir;
};
const sandbox = dir => ({
  AB_BACKEND_MODE: 'plaid-sandbox',
  AB_FIXTURE_DB: path.join(dir, 'fixture.sqlite'),
  AB_SANDBOX_VAULT_DB: path.join(dir, 'vault.sqlite')
});

test('fixture is explicit, secret-free and rejects invalid startup configuration', () => {
  assert.deepEqual(backendConfig({AB_BACKEND_MODE: 'fixture', PLAID_SANDBOX_SECRET_FILE: '/never-read'}), {filename: ':memory:', port: 4312});
  assert.throws(() => backendConfig({}), /AB_BACKEND_MODE/);
  assert.throws(() => backendConfig({AB_BACKEND_MODE: 'fixture', NODE_ENV: 'production'}), /Production/);
  for (const port of ['0','1023','65536','4e3','3.14',''])
    assert.throws(() => backendConfig({AB_BACKEND_MODE: 'fixture', AB_BACKEND_PORT: port}), /local port/);
  assert.throws(() => backendConfig({AB_BACKEND_MODE: 'fixture', AB_FIXTURE_DB: 'unsafe.txt'}), /AB_FIXTURE_DB/);
});

test('Sandbox accepts either direct values or secret file paths, including CRLF', t => {
  const dir = temp(t), files = {};
  for (const [key, value] of Object.entries(values)) {
    const p = path.join(dir, key);
    fs.writeFileSync(p, value + '\r\n', {mode: 0o600});
    files[key + '_FILE'] = p;
  }
  const direct = backendConfig({...sandbox(dir), ...values});
  assert.deepEqual(backendConfig({...sandbox(dir), ...files}), direct);
  assert.equal(direct.sandbox.key.length, 32);
  assert.throws(() => backendConfig({...sandbox(dir), ...values, AB_SANDBOX_VAULT_DB: direct.filename}), /separate/);
  assert.throws(() => vaultConfig({...sandbox(dir), AB_SANDBOX_VAULT_KEY: 'nothex'}), /32 bytes/);
});

test('invalid, ambiguous and unreadable file references fail without echoing secrets or paths', t => {
  const dir = temp(t), file = path.join(dir, 'not-for-output');
  const check = secretFile => plaidCredentials({PLAID_CLIENT_ID: 'synthetic-id', PLAID_SANDBOX_SECRET_FILE: secretFile});
  assert.throws(() => plaidCredentials({...values, PLAID_SANDBOX_SECRET_FILE: file}), /Set only one/);
  assert.throws(() => check(dir), /Cannot read PLAID_SANDBOX_SECRET_FILE/);
  assert.throws(() => check(file), e => !e.message.includes(file) && /Cannot read/.test(e.message));
  for (const invalid of ['','synthetic-secret\nsecond', 'synthetic-secret\n\n', 'x'.repeat(4097), Buffer.from([255])]) {
    fs.writeFileSync(file, invalid);
    assert.throws(() => check(file), e => !e.message.includes('synthetic-secret') && !e.message.includes(file));
  }
});

test('recovery list uses a key file and does not need provider credentials or network', t => {
  const dir = temp(t), env = sandbox(dir);
  const keyFile = path.join(dir, 'key');
  fs.writeFileSync(keyFile, values.AB_SANDBOX_VAULT_KEY + '\n', {mode: 0o600});
  createVault(env.AB_SANDBOX_VAULT_DB, Buffer.from(values.AB_SANDBOX_VAULT_KEY, 'hex')).close();
  const run = spawnSync(process.execPath, ['backend/hosted/recovery.cjs', 'list'],
    {env: {...env, AB_SANDBOX_VAULT_KEY_FILE: keyFile}, encoding: 'utf8', timeout: 5000});
  assert.equal(run.status, 0, run.stderr);
  assert.deepEqual(JSON.parse(run.stdout), []);
});
