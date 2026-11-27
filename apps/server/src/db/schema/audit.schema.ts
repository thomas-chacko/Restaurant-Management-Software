import { pgTable, uuid, varchar, timestamp, jsonb } from 'drizzle-orm/pg-core';
import { users } from './users.schema';

/**
 * AUDIT_LOGS TABLE
 * 
 * Logs all money-sensitive and permission-sensitive actions
 * 
 * Fields explained:
 * - id: Unique identifier
 * - userId: FK to users (who performed the action)
 * - action: What action was performed
 * - resourceType: Type of resource affected (order, user, stock, etc.)
 * - resourceId: ID of the affected resource
 * - metadata: Action-specific details (JSONB format)
 * - ipAddress: User's IP address
 * - createdAt: When action happened
 * 
 * Common actions:
 * - discount_applied
 * - order_voided
 * - order_cancelled
 * - refund_issued
 * - staff_created
 * - staff_deleted
 * - price_changed
 * - stock_adjusted
 * 
 * Why JSONB for metadata?
 * - Different actions need different data
 * - Flexible schema
 * - Can store arrays, objects, nested data
 * 
 * Example metadata for discount_applied:
 * {
 *   "orderId": "uuid",
 *   "originalTotal": 50000,
 *   "discountAmount": 10000,
 *   "newTotal": 40000,
 *   "discountReason": "Birthday offer",
 *   "approvedBy": "manager-uuid"
 * }
 * 
 * Example metadata for price_changed:
 * {
 *   "menuItemId": "uuid",
 *   "menuItemName": "Butter Chicken",
 *   "oldPrice": 35000,
 *   "newPrice": 40000,
 *   "reason": "Ingredient cost increase"
 * }
 * 
 * Why audit logging?
 * - Compliance requirements
 * - Dispute resolution
 * - Fraud detection
 * - Performance review
 * - Admin-only access
 */
export const auditLogs = pgTable('audit_logs', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'restrict' }),
  action: varchar('action', { length: 50 }).notNull(),
  resourceType: varchar('resource_type', { length: 50 }),
  resourceId: uuid('resource_id'),
  metadata: jsonb('metadata'),
  ipAddress: varchar('ip_address', { length: 50 }),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});
