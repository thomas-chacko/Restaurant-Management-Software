import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import dotenv from 'dotenv';
import * as schema from './schema';

// Load environment variables
dotenv.config();

// Validate DATABASE_URL exists
if (!process.env.DATABASE_URL) {
  throw new Error('DATABASE_URL environment variable is not set');
}

/**
 * PostgreSQL connection client
 * This is the "phone line" to the database
 */
const client = postgres(process.env.DATABASE_URL, {
  max: 10, // Maximum 10 concurrent connections
  idle_timeout: 20, // Close idle connections after 20 seconds
  connect_timeout: 10, // Connection timeout: 10 seconds
});

/**
 * Drizzle ORM instance
 * This is what we'll use to query the database
 * 
 * Usage:
 *   import { db } from './models/connection';
 *   const users = await db.select().from(schema.users);
 */
export const db = drizzle(client, { 
  schema,
  logger: process.env.NODE_ENV === 'development', // Log SQL in development
});

// Export schema for convenience
export { schema };
