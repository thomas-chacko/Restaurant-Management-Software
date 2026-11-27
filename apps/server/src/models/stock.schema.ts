import { pgTable, uuid, integer, text, timestamp, pgEnum } from 'drizzle-orm/pg-core';
import { users } from './users.schema';
import { menuItems } from './menu.schema';

/**
 * STOCK MOVEMENT TYPE ENUM
 * Types of inventory movements
 */
export const stockMovementTypeEnum = pgEnum('stock_movement_type', [
  'purchase',    // Stock added (buying from supplier)
  'consumption', // Stock used (for order preparation)
  'waste',       // Stock discarded (expired, damaged)
  'adjustment',  // Manual correction (after audit)
]);

/**
 * STOCK_MOVEMENTS TABLE
 * 
 * Tracks ALL inventory changes (NEVER overwrite stock levels!)
 * 
 * Fields explained:
 * - id: Unique identifier
 * - menuItemId: FK to menu_items
 * - type: Movement type enum (purchase, consumption, waste, adjustment)
 * - quantity: Amount changed (+positive = added, -negative = removed)
 * - reason: Why this movement happened
 * - referenceId: Related order/purchase ID (optional)
 * - createdBy: FK to users (who recorded this movement)
 * - createdAt: When movement was recorded
 * 
 * Movement types:
 * - purchase: Stock added (+100 units bought)
 * - consumption: Stock used (-5 units for order)
 * - waste: Stock discarded (-3 units expired)
 * - adjustment: Manual correction (+/-X units after audit)
 * 
 * How to calculate current stock:
 * SELECT menu_item_id, SUM(quantity) as current_stock
 * FROM stock_movements
 * GROUP BY menu_item_id;
 * 
 * Why movements instead of levels?
 * - Complete audit trail
 * - Can track why stock changed
 * - Can generate reports (waste analysis, consumption trends)
 * - Can rollback mistakes
 * 
 * Example:
 * 1. Purchase: +100 (quantity = 100, type = 'purchase')
 * 2. Order used 5: -5 (quantity = -5, type = 'consumption', referenceId = order_id)
 * 3. Expired: -3 (quantity = -3, type = 'waste')
 * Current stock = 100 - 5 - 3 = 92
 */
export const stockMovements = pgTable('stock_movements', {
  id: uuid('id').primaryKey().defaultRandom(),
  menuItemId: uuid('menu_item_id').notNull().references(() => menuItems.id, { onDelete: 'restrict' }),
  type: stockMovementTypeEnum('type').notNull(),
  quantity: integer('quantity').notNull(), // +positive or -negative
  reason: text('reason'),
  referenceId: uuid('reference_id'), // order_id if consumption, purchase_id if purchase
  createdBy: uuid('created_by').notNull().references(() => users.id, { onDelete: 'restrict' }),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});
