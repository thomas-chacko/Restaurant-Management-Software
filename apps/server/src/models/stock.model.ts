import { pgTable, uuid, integer, text, timestamp, pgEnum } from 'drizzle-orm/pg-core';
import { users } from './users.model';
import { menuItems } from './menu.model';

export const stockMovementTypeEnum = pgEnum('stock_movement_type', [
  'purchase',    // Stock added
  'consumption', // Stock used
  'waste',       // Stock discarded
  'adjustment',  // Manual correction
]);

// Stock movements: tracks ALL inventory changes (never overwrite stock levels)
// quantity: +positive = added, -negative = removed
// Current stock = SUM(quantity) for each menu_item_id
export const stockMovements = pgTable('stock_movements', {
  id: uuid('id').primaryKey().defaultRandom(),
  menuItemId: uuid('menu_item_id').notNull().references(() => menuItems.id, { onDelete: 'restrict' }),
  type: stockMovementTypeEnum('type').notNull(),
  quantity: integer('quantity').notNull(),
  reason: text('reason'),
  referenceId: uuid('reference_id'), // order_id or purchase_id
  createdBy: uuid('created_by').notNull().references(() => users.id, { onDelete: 'restrict' }),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});
