import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import { env } from '../config';
import * as schema from '../models';

const client = postgres(env.DATABASE_URL, {
  max: 10,
  idle_timeout: 20,
  connect_timeout: 10,
  // Neon requires SSL in production, local Docker does not
  ssl: env.NODE_ENV === 'production' ? { rejectUnauthorized: true } : false,
});

export const db = drizzle(client, {
  schema,
  logger: env.NODE_ENV === 'development',
});

export type Database = typeof db;
