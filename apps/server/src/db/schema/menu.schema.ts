import { pgTable, uuid, varchar, text, integer, boolean, timestamp } from 'drizzle-orm/pg-core';

/**
 * CATEGORIES TABLE
 * 
 * Menu categories (Starters, Main Course, Desserts, Beverages, etc.)
 * 
 * Fields explained:
 * - id: Unique identifier
 * - name: Category name (must be unique)
 * - displayOrder: Sort order in menu (lower number = appears first)
 * - isActive: Show/hide in menu
 * - createdAt: When category was created
 * - updatedAt: Last modification time
 */
export const categories = pgTable('categories', {
  id: uuid('id').primaryKey().defaultRandom(),
  name: varchar('name', { length: 100 }).notNull().unique(),
  displayOrder: integer('display_order').default(0).notNull(),
  isActive: boolean('is_active').default(true).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

/**
 * MENU_ITEMS TABLE
 * 
 * All food and beverage items
 * 
 * Fields explained:
 * - id: Unique identifier
 * - categoryId: Foreign key to categories table
 * - name: Item name
 * - description: Item description (optional)
 * - price: Price in PAISE (₹1 = 100 paise) - NO DECIMALS!
 * - imageUrl: Cloudinary image URL (optional)
 * - isAvailable: Currently available for ordering
 * - isVeg: Vegetarian flag
 * - createdAt: When item was added
 * - updatedAt: Last modification time
 * 
 * Why price in paise?
 * - Avoids decimal precision errors
 * - ₹299.50 stored as 29950 paise
 * - All calculations use integers
 */
export const menuItems = pgTable('menu_items', {
  id: uuid('id').primaryKey().defaultRandom(),
  categoryId: uuid('category_id').notNull().references(() => categories.id, { onDelete: 'restrict' }),
  name: varchar('name', { length: 255 }).notNull(),
  description: text('description'),
  price: integer('price').notNull(), // In paise (₹1 = 100 paise)
  imageUrl: varchar('image_url', { length: 500 }),
  isAvailable: boolean('is_available').default(true).notNull(),
  isVeg: boolean('is_veg').default(true).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});
