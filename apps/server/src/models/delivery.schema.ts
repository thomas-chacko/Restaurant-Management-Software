import { pgTable, uuid, integer, text, boolean, timestamp, jsonb } from 'drizzle-orm/pg-core';
import { users } from './users.schema';
import { orders } from './orders.schema';

/**
 * DELIVERY_ASSIGNMENTS TABLE
 * 
 * Tracks which rider is assigned to which delivery order
 * 
 * Fields explained:
 * - id: Unique identifier
 * - orderId: FK to orders
 * - deliveryUserId: FK to users (the rider)
 * - assignedBy: FK to users (manager who assigned)
 * - assignedAt: When assignment was made
 * - pickedUpAt: When rider picked up the order
 * - deliveredAt: When rider delivered the order
 * - isActive: Current assignment (false if reassigned)
 * - createdAt: Record creation time
 * 
 * Why isActive?
 * - An order can be reassigned to different rider
 * - isActive = true means current assignment
 * - Old assignments kept for history
 */
export const deliveryAssignments = pgTable('delivery_assignments', {
  id: uuid('id').primaryKey().defaultRandom(),
  orderId: uuid('order_id').notNull().references(() => orders.id, { onDelete: 'cascade' }),
  deliveryUserId: uuid('delivery_user_id').notNull().references(() => users.id, { onDelete: 'restrict' }),
  assignedBy: uuid('assigned_by').notNull().references(() => users.id, { onDelete: 'restrict' }),
  assignedAt: timestamp('assigned_at').defaultNow().notNull(),
  pickedUpAt: timestamp('picked_up_at'),
  deliveredAt: timestamp('delivered_at'),
  isActive: boolean('is_active').default(true).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

/**
 * CASH_HANDOVERS TABLE
 * 
 * Tracks cash collected by riders and handed over to managers
 * 
 * Fields explained:
 * - id: Unique identifier
 * - deliveryUserId: FK to users (the rider)
 * - managerId: FK to users (manager receiving cash)
 * - amount: Total cash amount (in paise)
 * - orderIds: Array of order UUIDs (JSONB format)
 * - verified: Manager has verified the amount
 * - notes: Any discrepancy notes
 * - createdAt: Handover time
 * 
 * Why JSONB for orderIds?
 * - Flexible array storage
 * - Can store variable number of orders
 * - PostgreSQL has powerful JSONB query operators
 * 
 * Example orderIds:
 * ["uuid-1", "uuid-2", "uuid-3"]
 */
export const cashHandovers = pgTable('cash_handovers', {
  id: uuid('id').primaryKey().defaultRandom(),
  deliveryUserId: uuid('delivery_user_id').notNull().references(() => users.id, { onDelete: 'restrict' }),
  managerId: uuid('manager_id').notNull().references(() => users.id, { onDelete: 'restrict' }),
  amount: integer('amount').notNull(), // In paise
  orderIds: jsonb('order_ids').notNull(), // Array of order UUIDs
  verified: boolean('verified').default(false).notNull(),
  notes: text('notes'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});
