import { pgTable, uuid, integer, text, boolean, timestamp, jsonb } from 'drizzle-orm/pg-core';
import { users } from './users.model';
import { orders } from './orders.model';

// Delivery assignments: tracks which rider is assigned to which order
// isActive = true means current assignment (can be reassigned)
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

// Cash handovers: tracks cash collected by riders and handed to managers
// orderIds is JSONB array of order UUIDs
export const cashHandovers = pgTable('cash_handovers', {
  id: uuid('id').primaryKey().defaultRandom(),
  deliveryUserId: uuid('delivery_user_id').notNull().references(() => users.id, { onDelete: 'restrict' }),
  managerId: uuid('manager_id').notNull().references(() => users.id, { onDelete: 'restrict' }),
  amount: integer('amount').notNull(), // In paise
  orderIds: jsonb('order_ids').notNull(), // Array: ["uuid-1", "uuid-2"]
  verified: boolean('verified').default(false).notNull(),
  notes: text('notes'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});
