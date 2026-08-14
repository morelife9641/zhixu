import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import * as schema from './schema';
import dotenv from 'dotenv';

dotenv.config();

if (!process.env.POSTGRES_URL) {
  throw new Error('POSTGRES_URL environment variable is not set');
}

const databaseUrl = new URL(process.env.POSTGRES_URL);
if (databaseUrl.hostname.includes('.neon.tech') && !databaseUrl.hostname.includes('-pooler.')) {
  databaseUrl.hostname = databaseUrl.hostname.replace(/(\.c-\d+\.)/, '-pooler$1');
}

type DatabaseClient = ReturnType<typeof postgres>;
const globalDatabase = globalThis as typeof globalThis & { zhixuPostgresClient?: DatabaseClient };

// Reuse one pool during Next.js development. Creating a client on every hot reload
// produces competing TLS connections and makes dashboard navigation unpredictable.
export const client = globalDatabase.zhixuPostgresClient || postgres(databaseUrl.toString(), {
  max: 10,
  idle_timeout: 20,
  connect_timeout: 10,
});
if (process.env.NODE_ENV !== 'production') globalDatabase.zhixuPostgresClient = client;
export const db = drizzle(client, { schema });
