import { z } from 'zod';

/**
 * TABLE VALIDATION SCHEMAS
 * 
 * Validates restaurant table related requests
 */

/**
 * CREATE TABLE SCHEMA
 * Validates table creation
 */
export const createTableSchema = z.object({
  tableNumber: z.string().min(1, 'Table number is required'),
  capacity: z.number().int().min(1, 'Capacity must be at least 1'),
  status: z.enum(['available', 'occupied', 'reserved']).optional(),
});

/**
 * UPDATE TABLE SCHEMA
 * Validates table update
 */
export const updateTableSchema = z.object({
  tableNumber: z.string().min(1, 'Table number is required').optional(),
  capacity: z.number().int().min(1, 'Capacity must be at least 1').optional(),
  status: z.enum(['available', 'occupied', 'reserved']).optional(),
});

/**
 * UPDATE TABLE STATUS SCHEMA
 * Validates status change only
 */
export const updateTableStatusSchema = z.object({
  status: z.enum(['available', 'occupied', 'reserved']),
});
