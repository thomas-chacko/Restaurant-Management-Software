/**
 * VALIDATION SCHEMAS INDEX
 * 
 * Central export for all Zod validation schemas
 * 
 * Usage:
 *   import { createUserSchema, createOrderSchema } from './schemas';
 *   
 *   router.post('/users', validate(createUserSchema), async (req, res) => {
 *     // req.body is validated and type-safe here
 *   });
 */

// User schemas
export * from './user.schema';

// Order schemas
export * from './order.schema';

// Menu schemas
export * from './menu.schema';

// Table schemas
export * from './table.schema';

// Delivery schemas
export * from './delivery.schema';

// Stock schemas
export * from './stock.schema';
