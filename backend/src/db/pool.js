import pg from 'pg';
import { env } from '../config/env.js';

const { Pool } = pg;

function resolveSslConfig(connectionString) {
  if (!connectionString) return false;
  if (/sslmode=disable/i.test(connectionString) || process.env.DATABASE_SSL === 'false') {
    return false;
  }
  const isLocal =
    /localhost|127\.0\.0\.1|@postgres:|@db:/i.test(connectionString);
  const requiresSsl =
    /sslmode=require/i.test(connectionString) ||
    process.env.DATABASE_SSL === 'true' ||
    (env.nodeEnv === 'production' && !isLocal);
  return requiresSsl ? { rejectUnauthorized: false } : false;
}

export const pool = new Pool({
  connectionString: env.databaseUrl,
  ssl: resolveSslConfig(env.databaseUrl),
  max: 20,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 5000,
});

pool.on('error', (err) => {
  console.error('[PostgreSQL Pool Error]', err.message);
});

export async function query(text, params = []) {
  return pool.query(text, params);
}

export async function withTransaction(fn) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

export async function closePool() {
  await pool.end();
}
