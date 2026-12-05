import { z } from 'zod';

/**
 * ORDER VALIDATION SCHEMAS
 * 
 * Validates order-related API requests
 */

/**
 * ORDER ITEM SCHEMA
 * Validates a single item in an order
 */
export const orderItemSchema = z.object({
  menuItemId: z.string().uuid('Invalid menu item ID'),
  quantity: z.number().int().min(1, 'Quantity must be at least 1'),
  notes: z.string().max(500, 'Notes too long').optional(),
});

/**
 * CREATE ORDER SCHEMA
 * Validates data when creating a new order
 */
export const createOrderSchema = z.object({
  type: z.enum(['dine-in', 'delivery', 'takeaway'], {
    errorMap: () => ({ message: 'Invalid order type' }),
  }),
  items: z.array(orderItemSchema).min(1, 'Order must have at least 1 item'),
  
  // For dine-in orders
  tableId: z.string().uuid('Invalid table ID').optional(),
  
  // For delivery/takeaway orders
  customerName: z.string().min(2, 'Customer name required').optional(),
  customerPhone: z.string().regex(/^\+?[1-9]\d{9,14}$/, 'Invalid phone').optional(),
  customerAddress: z.string().min(10, 'Address too short').optional(),
  
  // Optional fields
  notes: z.string().max(1000, 'Notes too long').optional(),
}).refine(
  (data) => {
    // If dine-in, tableId is required
    if (data.type === 'dine-in') {
      return !!data.tableId;
    }
    // If delivery, customer info + address are required
    if (data.type === 'delivery') {
      return !!data.customerName && !!data.customerPhone && !!data.customerAddress;
    }
    // If takeaway, customer name + phone are required
    if (data.type === 'takeaway') {
      return !!data.customerName && !!data.customerPhone;
    }
    return true;
  },
  {
    message: 'Missing required fields for order type',
  }
);

/**
 * UPDATE ORDER STATUS SCHEMA
 * Validates status change request
 */
export const updateOrderStatusSchema = z.object({
  status: z.enum([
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
  ]),
  version: z.number().int().min(1), // For optimistic locking
});

/**
 * APPLY DISCOUNT SCHEMA
 * Validates discount application
 */
export const applyDiscountSchema = z.object({
  discountAmount: z.number().int().min(0, 'Discount cannot be negative'),
  discountReason: z.string().min(5, 'Reason must be at least 5 characters'),
  version: z.number().int().min(1),
});

/**
 * PROCESS PAYMENT SCHEMA
 * Validates payment processing
 */
export const processPaymentSchema = z.object({
  paymentMethod: z.enum(['cash', 'card', 'upi', 'online']),
  version: z.number().int().min(1),
});

/**
 * VOID ORDER SCHEMA
 * Validates voiding a completed order (admin only)
 */
export const voidOrderSchema = z.object({
  reason: z.string().min(5, 'Reason must be at least 5 characters'),
  version: z.number().int().min(1),
});
