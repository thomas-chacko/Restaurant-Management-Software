import { z } from 'zod';

/**
 * DELIVERY VALIDATION SCHEMAS
 * 
 * Validates delivery and rider related requests
 */

/**
 * ASSIGN DELIVERY SCHEMA
 * Validates rider assignment to order
 */
export const assignDeliverySchema = z.object({
  orderId: z.string().uuid('Invalid order ID'),
  deliveryUserId: z.string().uuid('Invalid rider ID'),
});

/**
 * UPDATE DELIVERY STATUS SCHEMA
 * Validates delivery status update
 */
export const updateDeliveryStatusSchema = z.object({
  pickedUp: z.boolean().optional(),
  delivered: z.boolean().optional(),
});

/**
 * CASH HANDOVER SCHEMA
 * Validates cash handover from rider to manager
 */
export const cashHandoverSchema = z.object({
  amount: z.number().int().min(0, 'Amount cannot be negative'), // In paise
  orderIds: z.array(z.string().uuid('Invalid order ID')).min(1, 'At least one order required'),
  notes: z.string().max(1000, 'Notes too long').optional(),
});

/**
 * VERIFY CASH HANDOVER SCHEMA
 * Validates manager verification of cash handover
 */
export const verifyCashHandoverSchema = z.object({
  verified: z.boolean(),
  notes: z.string().max(1000, 'Notes too long').optional(),
});
