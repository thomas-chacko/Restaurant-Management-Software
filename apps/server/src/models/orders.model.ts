import { pgTable, uuid, serial, varchar, text, integer, timestamp, pgEnum } from 'drizzle-orm/pg-core';
import { users } from './users.model';
import { tables } from './tables.model';
import { menuItems } from './menu.model';

export const orderTypeEnum = pgEnum('order_type', ['dine-in', 'delivery', 'takeaway']);

// Order status flow: pending → cooking → ready → served/assigned → completed
export const orderStatusEnum = pgEnum('order_status', [
  'pending',
  'cooking',
  'ready',
  'served',
  'assigned',
  'out_for_delivery',
  'delivered',
  'completed',
  'cancelled',
  'voided',
]);

export const paymentMethodEnum = pgEnum('payment_method', ['cash', 'card', 'upi', 'online']);

export const paymentStatusEnum = pgEnum('payment_status', ['pending', 'paid', 'failed', 'refunded']);

// Orders table: core order data for dine-in, delivery, takeaway
// Note: All money fields stored as integer paise (no decimals!)
export const orders = pgTable('orders', {
  id: uuid('id').primaryKey().defaultRandom(),
  orderNumber: serial('order_number').notNull(),
  type: orderTypeEnum('type').notNull(),
  status: orderStatusEnum('status').notNull(),
  
  tableId: uuid('table_id').references(() => tables.id, { onDelete: 'set null' }), // For dine-in only
  
  customerName: varchar('customer_name', { length: 255 }),
  customerPhone: varchar('customer_phone', { length: 20 }),
  customerAddress: text('customer_address'),
  
  subtotal: integer('subtotal').notNull(), // In paise
  discount: integer('discount').default(0).notNull(), // In paise
  discountReason: text('discount_reason'),
  tax: integer('tax').notNull(), // In paise
  total: integer('total').notNull(), // In paise
  
  paymentMethod: paymentMethodEnum('payment_method'),
  paymentStatus: paymentStatusEnum('payment_status'),
  
  notes: text('notes'),
  version: integer('version').default(1).notNull(), // For optimistic locking
  
  createdBy: uuid('created_by').notNull().references(() => users.id, { onDelete: 'restrict' }),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
  completedAt: timestamp('completed_at'),
});

// Order items: line items for each order
// Note: Stores menuItemName and unitPrice at order time (in case menu changes later)
export const orderItems = pgTable('order_items', {
  id: uuid('id').primaryKey().defaultRandom(),
  orderId: uuid('order_id').notNull().references(() => orders.id, { onDelete: 'cascade' }),
  menuItemId: uuid('menu_item_id').notNull().references(() => menuItems.id, { onDelete: 'restrict' }),
  menuItemName: varchar('menu_item_name', { length: 255 }).notNull(),
  quantity: integer('quantity').notNull(),
  unitPrice: integer('unit_price').notNull(), // In paise
  totalPrice: integer('total_price').notNull(), // In paise
  notes: text('notes'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});
