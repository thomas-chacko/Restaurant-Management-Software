import { z } from 'zod';

/**
 * MENU VALIDATION SCHEMAS
 * 
 * Validates menu and category related requests
 */

/**
 * CREATE CATEGORY SCHEMA
 * Validates category creation
 */
export const createCategorySchema = z.object({
  name: z.string().min(2, 'Category name must be at least 2 characters'),
  displayOrder: z.number().int().min(0).optional(),
  isActive: z.boolean().optional(),
});

/**
 * UPDATE CATEGORY SCHEMA
 * Validates category update
 */
export const updateCategorySchema = z.object({
  name: z.string().min(2, 'Category name must be at least 2 characters').optional(),
  displayOrder: z.number().int().min(0).optional(),
  isActive: z.boolean().optional(),
});

/**
 * CREATE MENU ITEM SCHEMA
 * Validates menu item creation
 */
export const createMenuItemSchema = z.object({
  categoryId: z.string().uuid('Invalid category ID'),
  name: z.string().min(2, 'Item name must be at least 2 characters'),
  description: z.string().max(1000, 'Description too long').optional(),
  price: z.number().int().min(0, 'Price cannot be negative'), // In paise
  imageUrl: z.string().url('Invalid image URL').optional(),
  isAvailable: z.boolean().optional(),
  isVeg: z.boolean().optional(),
});

/**
 * UPDATE MENU ITEM SCHEMA
 * Validates menu item update (all fields optional)
 */
export const updateMenuItemSchema = z.object({
  categoryId: z.string().uuid('Invalid category ID').optional(),
  name: z.string().min(2, 'Item name must be at least 2 characters').optional(),
  description: z.string().max(1000, 'Description too long').optional(),
  price: z.number().int().min(0, 'Price cannot be negative').optional(),
  imageUrl: z.string().url('Invalid image URL').optional(),
  isAvailable: z.boolean().optional(),
  isVeg: z.boolean().optional(),
});

/**
 * TOGGLE AVAILABILITY SCHEMA
 * Validates availability toggle
 */
export const toggleAvailabilitySchema = z.object({
  isAvailable: z.boolean(),
});
