import { pgTable, uuid, varchar, boolean, timestamp, pgEnum } from 'drizzle-orm/pg-core';

/**
 * USER ROLES ENUM
 * 
 * Defines allowed user roles in the system
 * Using PostgreSQL ENUM for:
 * - Type safety (only these values allowed)
 * - Database constraint (invalid values rejected)
 * - Better performance than varchar with check constraint
 * - Auto-completion in code
 * 
 * Usage in TypeScript:
 *   const role: typeof userRoleEnum.enumValues[number] = 'admin'; // ✅ Valid
 *   const role: typeof userRoleEnum.enumValues[number] = 'invalid'; // ❌ TypeScript error
 */
export const userRoleEnum = pgEnum('user_role', [
  'admin',
  'manager', 
  'waiter',
  'kitchen',
  'delivery',
]);

/**
 * USERS TABLE
 * 
 * Stores all user accounts (admin, manager, waiter, kitchen, delivery)
 * 
 * Fields explained:
 * - id: Unique identifier (UUID auto-generated)
 * - email: Login email (must be unique)
 * - passwordHash: Hashed password (never store plain password!)
 * - name: Full name of the user
 * - role: User role (enum - only allowed values: admin, manager, waiter, kitchen, delivery)
 * - phone: Contact phone number (required - needed for staff communication)
 * - isActive: Account status (true = active, false = disabled)
 * - createdAt: When account was created
 * - updatedAt: Last time account was modified
 */
export const users = pgTable('users', {
  id: uuid('id').primaryKey().defaultRandom(),
  email: varchar('email', { length: 255 }).notNull().unique(),
  passwordHash: varchar('password_hash', { length: 255 }).notNull(),
  name: varchar('name', { length: 255 }).notNull(),
  role: userRoleEnum('role').notNull(), // Type-safe enum!
  phone: varchar('phone', { length: 20 }).notNull(), // Required for communication
  isActive: boolean('is_active').default(true).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

/**
 * SESSIONS TABLE (Optional - for tracking active sessions)
 * 
 * Stores active user sessions for logout-all-devices functionality
 * Can also use stateless JWT without this table
 */
export const sessions = pgTable('sessions', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  token: varchar('token', { length: 500 }).notNull(),
  expiresAt: timestamp('expires_at').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});
