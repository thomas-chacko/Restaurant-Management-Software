import { z } from 'zod';

/**
 * USER VALIDATION SCHEMAS
 * 
 * These schemas validate incoming data from API requests
 * Before saving to database, we check if data is correct
 */

/**
 * CREATE USER SCHEMA
 * Validates data when creating a new user
 */
export const createUserSchema = z.object({
  email: z.string().email('Invalid email format'),
  password: z.string().min(8, 'Password must be at least 8 characters'),
  name: z.string().min(2, 'Name must be at least 2 characters'),
  role: z.enum(['admin', 'manager', 'waiter', 'kitchen', 'delivery'], {
    errorMap: () => ({ message: 'Invalid role' }),
  }),
  phone: z.string().regex(/^\+?[1-9]\d{9,14}$/, 'Invalid phone number'),
});

/**
 * UPDATE USER SCHEMA
 * Validates data when updating a user (all fields optional)
 */
export const updateUserSchema = z.object({
  email: z.string().email('Invalid email format').optional(),
  name: z.string().min(2, 'Name must be at least 2 characters').optional(),
  phone: z.string().regex(/^\+?[1-9]\d{9,14}$/, 'Invalid phone number').optional(),
  isActive: z.boolean().optional(),
});

/**
 * LOGIN SCHEMA
 * Validates login credentials
 */
export const loginSchema = z.object({
  email: z.string().email('Invalid email format'),
  password: z.string().min(1, 'Password is required'),
});

/**
 * CHANGE PASSWORD SCHEMA
 * Validates password change request
 */
export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required'),
  newPassword: z.string().min(8, 'New password must be at least 8 characters'),
});
