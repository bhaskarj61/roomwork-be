import pg from 'pg';

/** One shared pool per API process; each query borrows a connection. */
export function createDatabasePool(connectionString = process.env.DATABASE_URL) {
  if (!connectionString) throw new Error('DATABASE_URL is missing. Run npm run db:local for local setup.');
  return new pg.Pool({
    connectionString,
    max: 5,
    connectionTimeoutMillis: 5000,
    idleTimeoutMillis: 30000,
    statement_timeout: 15000,
    application_name: 'roomwork-api',
  });
}
