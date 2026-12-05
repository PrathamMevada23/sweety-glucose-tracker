import { drizzle } from 'drizzle-orm/node-postgres';
import pg from 'pg';

export function connectDatabase(url: string) {
  const pool = new pg.Pool({
    connectionString: url,
    connectionTimeoutMillis: 5000,
  });
  pool.on('error', () => console.error('An idle database connection failed.'));
  return { pool, db: drizzle(pool) };
}

export type Database = ReturnType<typeof connectDatabase>['db'];
export type Transaction = Parameters<Parameters<Database['transaction']>[0]>[0];
