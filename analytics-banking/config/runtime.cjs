'use strict';
const fs = require('node:fs');
const path = require('node:path');

// GitLab File variables and secret mounts pass a path, not the secret itself.
function readSecret(env, name) {
  const inline = env[name], file = env[name + '_FILE'];
  if (inline !== undefined && file !== undefined) {
    throw Error('Set only one of ' + name + ' or ' + name + '_FILE.');
  }
  let value = inline;
  if (file !== undefined) {
    let fd;
    try {
      // Reject directories/devices and avoid waiting for a named pipe.
      fd = fs.openSync(file, fs.constants.O_RDONLY | fs.constants.O_NONBLOCK);
      const stat = fs.fstatSync(fd);
      if (!stat.isFile() || stat.size < 1 || stat.size > 4096) throw Error();
      const bytes = Buffer.alloc(4097);
      let offset = 0;
      while (offset < bytes.length) {
        const size = fs.readSync(fd, bytes, offset, bytes.length - offset);
        if (!size) break;
        offset += size;
      }
      if (offset > 4096) throw Error();
      value = new TextDecoder('utf-8', {fatal: true}).decode(bytes.subarray(0, offset)).replace(/\r?\n$/, '');
    } catch {
      throw Error('Cannot read ' + name + '_FILE as a small UTF-8 secret file.');
    } finally {
      if (fd !== undefined) fs.closeSync(fd);
    }
  }
  if (typeof value !== 'string' || !/^[\x21-\x7e]{1,4096}$/.test(value)) {
    throw Error('Missing or invalid ' + name + '; expected a single nonempty value without whitespace.');
  }
  return value;
}

function plaidCredentials(env) {
  return {clientId: readSecret(env, 'PLAID_CLIENT_ID'), secret: readSecret(env, 'PLAID_SANDBOX_SECRET')};
}

function vaultConfig(env) {
  const filename = env.AB_SANDBOX_VAULT_DB;
  if (!sqlitePath(filename)) throw Error('Set AB_SANDBOX_VAULT_DB to a private SQLite path.');
  const hex = readSecret(env, 'AB_SANDBOX_VAULT_KEY');
  if (!/^[0-9a-fA-F]{64}$/.test(hex)) throw Error('AB_SANDBOX_VAULT_KEY must be 32 bytes encoded as hex.');
  return {filename, key: Buffer.from(hex, 'hex')};
}

function sqlitePath(value) {
  return typeof value === 'string' && !value.includes('\0') && /\.sqlite3?$/.test(value);
}

function backendConfig(env) {
  const mode = env.AB_BACKEND_MODE;
  if (env.NODE_ENV === 'production' || !['fixture','plaid-sandbox'].includes(mode)) {
    throw Error('Set AB_BACKEND_MODE to fixture or plaid-sandbox. Production mode is unsupported.');
  }
  const rawPort = env.AB_BACKEND_PORT ?? '4312', port = Number(rawPort);
  if (!/^\d{4,5}$/.test(rawPort) || port < 1024 || port > 65535) throw Error('Choose a local port between 1024 and 65535.');
  const filename = env.AB_FIXTURE_DB ?? ':memory:';
  if (filename !== ':memory:' && !sqlitePath(filename)) throw Error('Set AB_FIXTURE_DB to a private SQLite path or :memory:.');
  if (mode === 'fixture') return {port, filename};
  const vault = vaultConfig(env);
  if (!sqlitePath(filename) || path.resolve(vault.filename) === path.resolve(filename)) {
    throw Error('Use separate private SQLite paths for fixture and Sandbox vault state.');
  }
  return {port, filename, sandbox: {...vault, credentials: plaidCredentials(env)}};
}

module.exports = {backendConfig, plaidCredentials, vaultConfig};
