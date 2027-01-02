import { drizzle } from 'drizzle-orm/neon-http';
import { getCloudflareContext } from '@opennextjs/cloudflare';

type Database = ReturnType<typeof drizzle>;

let database: Database | undefined;

function getDatabase(): Database {
  if (database) return database;

  let connectionString: string | undefined;
  try {
    connectionString = getCloudflareContext().env.DATABASE_URL;
  } catch {
    // Outside a Cloudflare request, use the local Next.js environment.
  }

  connectionString ??= process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error('DATABASE_URL is not configured for this runtime.');
  }

  database = drizzle(connectionString);
  return database;
}

const db = new Proxy({} as Database, {
  get(_target, property) {
    const instance = getDatabase();
    const value = Reflect.get(instance, property, instance);
    return typeof value === 'function' ? value.bind(instance) : value;
  },
});

export default db;
