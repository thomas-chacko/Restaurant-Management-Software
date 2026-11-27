/**
 * SCHEMA INDEX
 * 
 * Exports all database schemas in one place
 * This is the "table of contents" for our database
 * 
 * Usage:
 *   import { users, orders, menuItems } from './db/schema';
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
