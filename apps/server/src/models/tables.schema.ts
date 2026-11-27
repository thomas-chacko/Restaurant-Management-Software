import { pgTable, uuid, varchar, integer, timestamp, pgEnum } from 'drizzle-orm/pg-core';

/**
 * TABLE STATUS ENUM
 * Current status of a restaurant table
 */
export const tableStatusEnum = pgEnum('table_status', [
  'available',  // Ready for new customers
  'occupied',   // Currently has customers
  'reserved',   // Reserved for upcoming booking
]);

/**
 * TABLES TABLE
 * 
 * Restaurant tables for dine-in orders
 * 
 * Fields explained:
 * - id: Unique identifier
 * - tableNumber: Display name (T-01, T-02, etc.) - must be unique
 * - capacity: Maximum number of guests
 * - status: Current status enum (available, occupied, reserved)
 * - createdAt: When table was added
 * - updatedAt: Last status change
 * 
 * Status flow:
 * available → occupied (when order created)
 * occupied → available (when order completed)
 * available → reserved (for reservations - future feature)
 */
export const tables = pgTable('tables', {
  id: uuid('id').primaryKey().defaultRandom(),
  tableNumber: varchar('table_number', { length: 20 }).notNull().unique(),
  capacity: integer('capacity').notNull(),
  status: tableStatusEnum('status').default('available').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});
