import { env } from './env.js';

// DB_DRIVER is only set by the test harness; the application uses "pg".
const driver = await import(process.env.DB_DRIVER || 'pg');
const { Pool, types } = driver.default ?? driver;
types.setTypeParser(1082, (v) => v); // keep DATE as 'YYYY-MM-DD' (no timezone shifting)

export const pool = new Pool({ connectionString: env.databaseUrl, max: 5,
  ssl: env.databaseUrl.includes('supabase') ? { rejectUnauthorized: false } : undefined });

export const query = async (sql, params) => (await pool.query(sql, params)).rows;
export const one = async (sql, params) => (await query(sql, params))[0] ?? null;

export async function transaction(work) {
  const client = await pool.connect();
  const tx = {
    query: async (sql, params) => (await client.query(sql, params)).rows,
    one: async (sql, params) => (await client.query(sql, params)).rows[0] ?? null,
  };
  try {
    await client.query('BEGIN');
    const result = await work(tx);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}
