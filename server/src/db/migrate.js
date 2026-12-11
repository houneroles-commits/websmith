import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { execSql, query, closeDb } from './index.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const MIGRATIONS_DIR = path.join(__dirname, 'migrations');

export async function runMigrations() {
  const files = fs
    .readdirSync(MIGRATIONS_DIR)
    .filter((f) => f.endsWith('.sql'))
    .sort();

  for (const file of files) {
    const version = file.replace('.sql', '');
    let alreadyApplied = false;
    try {
      const check = await query('SELECT version FROM schema_migrations WHERE version = $1', [version]);
      alreadyApplied = check.rows.length > 0;
    } catch {
      // schema_migrations does not exist yet on first run
      alreadyApplied = false;
    }

    if (!alreadyApplied) {
      const sql = fs.readFileSync(path.join(MIGRATIONS_DIR, file), 'utf8');
      await execSql(sql);
      await query('INSERT INTO schema_migrations (version) VALUES ($1) ON CONFLICT DO NOTHING', [version]);
      console.log(`[migrate] Applied ${file}`);
    }
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url))) {
  runMigrations()
    .then(async () => {
      console.log('[migrate] All migrations complete.');
      await closeDb();
    })
    .catch(async (err) => {
      console.error('[migrate] Failed:', err);
      await closeDb();
      process.exit(1);
    });
}
