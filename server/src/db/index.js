import fs from 'fs';
import path from 'path';
import pg from 'pg';
import { PGlite } from '@electric-sql/pglite';
import { env } from '../config/env.js';

const { Pool } = pg;

let pool = null;
let pglite = null;
let initPromise = null;

/**
 * Initializes the PostgreSQL connection (pg Pool or embedded PGlite).
 * Uses PGlite when DATABASE_URL is not configured, and memory:// in tests.
 */
export async function initDb() {
  if (initPromise) return initPromise;

  initPromise = (async () => {
    if (env.nodeEnv === 'test') {
      pglite = new PGlite('memory://');
      await pglite.waitReady;
      return;
    }

    if (env.databaseUrl && !env.usePglite) {
      pool = new Pool({
        connectionString: env.databaseUrl,
        ssl: env.nodeEnv === 'production' ? { rejectUnauthorized: false } : false,
      });
      await pool.query('SELECT 1');
    } else {
      fs.mkdirSync(env.pgliteDir, { recursive: true });
      pglite = new PGlite(env.pgliteDir);
      await pglite.waitReady;
    }
  })();

  return initPromise;
}

/**
 * Executes a parameterized SQL query against PostgreSQL.
 */
export async function query(text, params = []) {
  await initDb();
  if (pool) {
    return pool.query(text, params);
  }
  return pglite.query(text, params);
}

/**
 * Executes multiple SQL statements (used for migrations).
 */
export async function execSql(sql) {
  await initDb();
  if (pool) {
    return pool.query(sql);
  }
  return pglite.exec(sql);
}

/**
 * Runs a callback inside a database transaction.
 */
export async function transaction(fn) {
  await initDb();
  if (pool) {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const res = await fn({
        query: (text, params = []) => client.query(text, params),
      });
      await client.query('COMMIT');
      return res;
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }

  return pglite.transaction(async (tx) => {
    return fn({
      query: (text, params = []) => tx.query(text, params),
    });
  });
}

export async function closeDb() {
  if (pool) {
    await pool.end();
    pool = null;
  }
  if (pglite) {
    await pglite.close();
    pglite = null;
  }
  initPromise = null;
}

export function getDbEngine() {
  if (pool) return 'postgresql-pool';
  if (pglite) return env.nodeEnv === 'test' ? 'pglite-memory' : 'pglite-disk';
  return 'uninitialized';
}
