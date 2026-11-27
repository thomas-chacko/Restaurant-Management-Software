import { pgTable, uuid, serial, varchar, text, integer, timestamp, pgEnum } from 'drizzle-orm/pg-core';
import { users } from './users.schema';
import { tables } from './tables.schema';
import { menuItems } from './menu.schema';

/**
 * ORDER TYPE ENUM
 * Types of orders: dine-in (eat at restaurant), delivery (home delivery), takeaway (pick up)
 */
export const orderTypeEnum = pgEnum('order_type', [
  'dine-in',
  'delivery',
  'takeaway',
]);

/**
 * ORDER STATUS ENUM
 * 
 * Order lifecycle states (see business-rules.md for state machine)
 * 
 * Flow:
 * pending → cooking → ready → served → completed
 *             ↓         ↓       ↓
 *         cancelled  assigned  cancelled
 *                       ↓
 *                 out_for_delivery → delivered → completed
 */
export const orderStatusEnum = pgEnum('order_status', [
  'pending',
  'cooking',
  'ready',
  'served',
  'assigned',         // Assigned to delivery rider
  'out_for_delivery', // Rider picked up, on the way
  'delivered',        // Delivered to customer
  'completed',        // Final state
  'cancelled',        // Order cancelled
  'voided',           // Admin voided (after completion)
]);

/**
 * PAYMENT METHOD ENUM
 * How customer paid for the order
 */
export const paymentMethodEnum = pgEnum('payment_method', [
  'cash',
  'card',
  'upi',
  'online',
]);

/**
 * PAYMENT STATUS ENUM
 * Payment completion status
 */
export const paymentStatusEnum = pgEnum('payment_status', [
  'pending',
  'paid',
  'failed',
  'refunded',
]);

/**
 * ORDERS TABLE
 * 
 * Core orders table for dine-in, delivery, and takeaway
 * 
 * Fields explained:
 * - id: Unique identifier (UUID)
 * - orderNumber: Human-readable order number (1001, 1002, auto-increment)
 * - type: Order type enum (dine-in, delivery, takeaway)
 * - status: Current status enum (pending, cooking, ready, etc.)
 * - tableId: FK to tables (for dine-in only, null for delivery/takeaway)
 * - customerName: Customer name (for delivery/takeaway)
 * - customerPhone: Customer phone (for delivery/takeaway)
 * - customerAddress: Delivery address (for delivery only)
 * - subtotal: Sum of all items (in paise)
 * - discount: Discount amount (in paise)
 * - discountReason: Why discount was applied (required for audit)
 * - tax: GST amount (in paise, usually 18%)
 * - total: Final amount = subtotal - discount + tax (in paise)
 * - paymentMethod: How paid enum (cash, card, upi, online)
 * - paymentStatus: Payment status enum (pending, paid, failed, refunded)
 * - notes: Special instructions
 * - version: For optimistic locking (prevents race conditions)
 * - createdBy: FK to users (waiter who created order)
 * - createdAt: Order creation time
 * - updatedAt: Last modification time
 * - completedAt: When status became 'completed'
 */
export const orders = pgTable('orders', {
  id: uuid('id').primaryKey().defaultRandom(),
  orderNumber: serial('order_number').notNull(),
  type: orderTypeEnum('type').notNull(),
  status: orderStatusEnum('status').notNull(),
  
  // For dine-in orders
  tableId: uuid('table_id').references(() => tables.id, { onDelete: 'set null' }),
  
  // For delivery/takeaway orders
  customerName: varchar('customer_name', { length: 255 }),
  customerPhone: varchar('customer_phone', { length: 20 }),
  customerAddress: text('customer_address'),
  
  // Money fields (all in paise - NO DECIMALS!)
  subtotal: integer('subtotal').notNull(),
  discount: integer('discount').default(0).notNull(),
  discountReason: text('discount_reason'),
  tax: integer('tax').notNull(),
  total: integer('total').notNull(),
  
  // Payment
  paymentMethod: paymentMethodEnum('payment_method'),
  paymentStatus: paymentStatusEnum('payment_status'),
  
  // Additional info
  notes: text('notes'),
  version: integer('version').default(1).notNull(), // Optimistic locking
  
  // Audit
  createdBy: uuid('created_by').notNull().references(() => users.id, { onDelete: 'restrict' }),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
  completedAt: timestamp('completed_at'),
});

/**
 * ORDER_ITEMS TABLE
 * 
 * Individual items within each order (line items)
 * 
 * Fields explained:
 * - id: Unique identifier
 * - orderId: FK to orders (CASCADE delete - when order deleted, items are too)
 * - menuItemId: FK to menu_items (reference to original menu item)
 * - menuItemName: Item name at order time (in case menu changes later)
 * - quantity: How many ordered
 * - unitPrice: Price per unit at order time (in paise)
 * - totalPrice: quantity × unitPrice (in paise)
 * - notes: Special requests (e.g., "no onions", "extra spicy")
 * - createdAt: When item was added to order
 * 
 * Why store menuItemName and unitPrice?
 * - Menu prices may change later
 * - Need to preserve what customer actually paid
 * - Historical record for reports
 */
export const orderItems = pgTable('order_items', {
  id: uuid('id').primaryKey().defaultRandom(),
  orderId: uuid('order_id').notNull().references(() => orders.id, { onDelete: 'cascade' }),
  menuItemId: uuid('menu_item_id').notNull().references(() => menuItems.id, { onDelete: 'restrict' }),
  menuItemName: varchar('menu_item_name', { length: 255 }).notNull(),
  quantity: integer('quantity').notNull(),
  unitPrice: integer('unit_price').notNull(), // In paise
  totalPrice: integer('total_price').notNull(), // quantity × unitPrice (in paise)
  notes: text('notes'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});
