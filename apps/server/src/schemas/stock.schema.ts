import { z } from 'zod';

/**
 * STOCK VALIDATION SCHEMAS
 * 
 * Validates inventory/stock related requests
 */

/**
 * RECORD STOCK MOVEMENT SCHEMA
 * Validates stock movement recording
 */
export const recordStockMovementSchema = z.object({
  menuItemId: z.string().uuid('Invalid menu item ID'),
  type: z.enum(['purchase', 'consumption', 'waste', 'adjustment'], {
    errorMap: () => ({ message: 'Invalid movement type' }),
  }),
  quantity: z.number().int(), // Can be positive or negative
  reason: z.string().min(5, 'Reason must be at least 5 characters').optional(),
  referenceId: z.string().uuid('Invalid reference ID').optional(),
}).refine(
  (data) => {
    // Quantity validation based on type
    if (data.type === 'purchase') {
      return data.quantity > 0; // Purchase must be positive
    }
    if (data.type === 'consumption' || data.type === 'waste') {
      return data.quantity < 0; // Consumption/waste must be negative
    }
    return true; // Adjustment can be either
  },
  {
    message: 'Invalid quantity for movement type',
  }
);

/**
 * BULK STOCK UPDATE SCHEMA
 * Validates multiple stock movements at once
 */
export const bulkStockUpdateSchema = z.object({
  movements: z.array(recordStockMovementSchema).min(1, 'At least one movement required'),
});
