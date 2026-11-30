import { pgTable, uuid, varchar, integer, timestamp, pgEnum } from 'drizzle-orm/pg-core';

export const tableStatusEnum = pgEnum('table_status', ['available', 'occupied', 'reserved']);

// Tables: restaurant tables for dine-in orders
export const tables = pgTable('tables', {
  id: uuid('id').primaryKey().defaultRandom(),
  tableNumber: varchar('table_number', { length: 20 }).notNull().unique(),
  capacity: integer('capacity').notNull(),
  status: tableStatusEnum('status').default('available').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});
