/**
 * MODELS INDEX
 * 
 * Main entry point - exports everything (schemas + connection)
 * 
 * Usage:
 *   import { db, users, orders } from './models';
 *   const allUsers = await db.select().from(users);
 */

// Export all schemas
export * from './users.schema';
export * from './tables.schema';
export * from './menu.schema';
export * from './orders.schema';
export * from './delivery.schema';
export * from './stock.schema';
export * from './audit.schema';

// Export connection and db instance
export * from './connection';
