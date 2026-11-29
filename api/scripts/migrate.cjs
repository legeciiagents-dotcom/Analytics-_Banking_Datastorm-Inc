// Plain-SQL migration runner: `node scripts/migrate.cjs [up|down|status]`.
// Files: migrations/NNNN_name.up.sql and NNNN_name.down.sql, applied in filename order.
const fs = require('node:fs');
const path = require('node:path');
const { Client } = require('pg');

const MIGRATIONS_DIR = path.join(__dirname, '..', 'migrations');

function databaseUrl() {
  if (process.env.DATABASE_URL) return process.env.DATABASE_URL;
  const settings = path.join(__dirname, '..', 'local.settings.json');
  if (fs.existsSync(settings)) {
    const url = JSON.parse(fs.readFileSync(settings, 'utf8')).Values?.DATABASE_URL;
    if (url) return url;
  }
  throw new Error('DATABASE_URL is not set (env or api/local.settings.json)');
}

function listMigrations() {
  return fs
    .readdirSync(MIGRATIONS_DIR)
    .filter((file) => file.endsWith('.up.sql'))
    .map((file) => file.replace(/\.up\.sql$/, ''))
    .sort();
}

async function main() {
  const command = process.argv[2] ?? 'up';
  const client = new Client({ connectionString: databaseUrl() });
  await client.connect();
  try {
    await client.query(
      `CREATE TABLE IF NOT EXISTS schema_migrations (
         name text PRIMARY KEY,
         applied_at timestamptz NOT NULL DEFAULT now()
       )`,
    );
    const applied = new Set((await client.query('SELECT name FROM schema_migrations')).rows.map((r) => r.name));
    const all = listMigrations();

    if (command === 'status') {
      for (const name of all) console.log(`${applied.has(name) ? 'applied' : 'pending'}  ${name}`);
      return;
    }

    if (command === 'up') {
      for (const name of all.filter((n) => !applied.has(n))) {
        const sql = fs.readFileSync(path.join(MIGRATIONS_DIR, `${name}.up.sql`), 'utf8');
        await client.query('BEGIN');
        try {
          await client.query(sql);
          await client.query('INSERT INTO schema_migrations (name) VALUES ($1)', [name]);
          await client.query('COMMIT');
        } catch (error) {
          await client.query('ROLLBACK');
          throw error;
        }
        console.log(`applied  ${name}`);
      }
      return;
    }

    if (command === 'down') {
      const last = all.filter((n) => applied.has(n)).pop();
      if (!last) {
        console.log('nothing to roll back');
        return;
      }
      const sql = fs.readFileSync(path.join(MIGRATIONS_DIR, `${last}.down.sql`), 'utf8');
      await client.query('BEGIN');
      try {
        await client.query(sql);
        await client.query('DELETE FROM schema_migrations WHERE name = $1', [last]);
        await client.query('COMMIT');
      } catch (error) {
        await client.query('ROLLBACK');
        throw error;
      }
      console.log(`rolled back  ${last}`);
      return;
    }

    throw new Error(`Unknown command: ${command}`);
  } finally {
    await client.end();
  }
}

main().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
