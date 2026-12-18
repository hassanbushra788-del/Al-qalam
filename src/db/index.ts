import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool, type PoolConfig } from 'pg';
import * as schema from './schema';

declare global {
  var _postgresPool: Pool | undefined;
}

function getConnectionString(): string | undefined {
  return (
    process.env['DATABASE_URL'] ||
    process.env['POSTGRES_URL'] ||
    process.env['POSTGRES_PRISMA_URL'] ||
    process.env['POSTGRES_URL_NON_POOLING'] ||
    process.env['SUPABASE_DB_URL'] ||
    undefined
  );
}

function shouldUseSslForConnectionString(connStr: string): boolean {
  const lower = connStr.toLowerCase();
  if (lower.includes('sslmode=disable')) return false;
  if (lower.includes('localhost') || lower.includes('127.0.0.1')) return false;
  return true;
}

function shouldUseSslForHost(host: string): boolean {
  if (!host || host.startsWith('/')) return false;
  if (host === 'localhost' || host === '127.0.0.1') return false;
  return true;
}

export const createPool = () => {
  if (!global._postgresPool) {
    const connectionString = getConnectionString();
    const isVercel = Boolean(process.env['VERCEL']);
    let poolConfig: PoolConfig;

    if (connectionString) {
      poolConfig = {
        connectionString,
        ssl: shouldUseSslForConnectionString(connectionString)
          ? { rejectUnauthorized: false }
          : undefined,
        max: isVercel ? 3 : 10,
        idleTimeoutMillis: 30000,
        connectionTimeoutMillis: 15000,
        keepAlive: true,
      };
    } else {
      const host = process.env['SQL_HOST'] || process.env['PGHOST'];
      const user = process.env['SQL_USER'] || process.env['PGUSER'];
      const password = process.env['SQL_PASSWORD'] || process.env['PGPASSWORD'];
      const database = process.env['SQL_DB_NAME'] || process.env['PGDATABASE'];
      const portRaw = process.env['SQL_PORT'] || process.env['PGPORT'];
      const port = portRaw ? Number(portRaw) : undefined;

      if (!host || !user || !database) {
        console.error(
          '[DB Config Error] Missing database environment variables:',
          JSON.stringify({
            hasDatabaseUrl: false,
            hasHost: Boolean(host),
            hasUser: Boolean(user),
            hasPassword: Boolean(password),
            hasDatabase: Boolean(database),
            isVercel,
          }),
        );
      }

      poolConfig = {
        host,
        port: port && Number.isInteger(port) ? port : undefined,
        user,
        password,
        database,
        ssl: host && shouldUseSslForHost(host) ? { rejectUnauthorized: false } : undefined,
        max: isVercel ? 3 : 10,
        idleTimeoutMillis: 30000,
        connectionTimeoutMillis: 15000,
        keepAlive: true,
      };
    }

    global._postgresPool = new Pool(poolConfig);

    global._postgresPool.on('error', (err) => {
      console.error('[DB Pool Error] Unexpected error on idle SQL pool client:', err);
    });
  }
  return global._postgresPool;
};

export function isDatabaseConfigured(): boolean {
  if (getConnectionString()) return true;
  const host = process.env['SQL_HOST'] || process.env['PGHOST'];
  const user = process.env['SQL_USER'] || process.env['PGUSER'];
  const database = process.env['SQL_DB_NAME'] || process.env['PGDATABASE'];
  return Boolean(host && user && database);
}

const pool = createPool();
export const db = drizzle(pool, { schema });
