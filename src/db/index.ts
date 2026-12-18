import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import * as schema from './schema.ts';

declare global {
  var _postgresPool: Pool | undefined;
}

export const createPool = () => {
  if (!global._postgresPool) {
    const host = process.env['SQL_HOST'];
    const user = process.env['SQL_USER'];
    const password = process.env['SQL_PASSWORD'];
    const database = process.env['SQL_DB_NAME'];

    if (!host || !user || !database) {
      console.error(
        '[DB Config Warning] Missing database env vars:',
        JSON.stringify({
          hasHost: Boolean(host),
          hasUser: Boolean(user),
          hasPassword: Boolean(password),
          hasDatabase: Boolean(database),
        }),
      );
    }

    global._postgresPool = new Pool({
      host,
      user,
      password,
      database,
      max: 10,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 15000,
      keepAlive: true,
    });

    global._postgresPool.on('error', (err) => {
      console.error('[DB Pool Error] Unexpected error on idle SQL pool client:', err);
    });
  }
  return global._postgresPool;
};

const pool = createPool();
export const db = drizzle(pool, { schema });
