import { eq, and, count, ilike, asc } from 'drizzle-orm';
import { db } from '../db';
import { menuItems, categories, orderItems, auditLogs } from '../models';
import { NotFoundError } from '../utils/errors';

export interface ListMenuItemsFilters {
  categoryId?: string;
  isAvailable?: boolean;
  isVeg?: boolean;
  search?: string;
  page?: number;
  limit?: number;
}

export interface CreateMenuItemInput {
  categoryId: string;
  name: string;
  description?: string;
  price: number; // integer paise
  imageUrl?: string;
  isVeg?: boolean;
  isAvailable?: boolean;
}

export interface UpdateMenuItemInput {
  categoryId?: string;
  name?: string;
  description?: string;
  price?: number;
  imageUrl?: string;
  isVeg?: boolean;
  isAvailable?: boolean;
}

export const MenuService = {
  async listMenuItems(filters: ListMenuItemsFilters) {
    const page = Math.max(1, filters.page ?? 1);
    const limit = Math.min(100, Math.max(1, filters.limit ?? 20));
    const offset = (page - 1) * limit;

    const conditions = [];
    if (filters.categoryId !== undefined) {
      conditions.push(eq(menuItems.categoryId, filters.categoryId));
    }
    if (filters.isAvailable !== undefined) {
      conditions.push(eq(menuItems.isAvailable, filters.isAvailable));
    }
    if (filters.isVeg !== undefined) {
      conditions.push(eq(menuItems.isVeg, filters.isVeg));
    }
    if (filters.search) {
      conditions.push(ilike(menuItems.name, `%${filters.search}%`));
    }
    const where = conditions.length > 0 ? and(...conditions) : undefined;

    const [rows, [{ total }]] = await Promise.all([
      db
        .select({
          id: menuItems.id,
          categoryId: menuItems.categoryId,
          categoryName: categories.name,
          name: menuItems.name,
          description: menuItems.description,
          price: menuItems.price,
          imageUrl: menuItems.imageUrl,
          isAvailable: menuItems.isAvailable,
          isVeg: menuItems.isVeg,
          createdAt: menuItems.createdAt,
          updatedAt: menuItems.updatedAt,
        })
        .from(menuItems)
        .leftJoin(categories, eq(menuItems.categoryId, categories.id))
        .where(where)
        .orderBy(asc(menuItems.name))
        .limit(limit)
        .offset(offset),
      db.select({ total: count() }).from(menuItems).where(where),
    ]);

    return {
      data: rows,
      pagination: {
        page,
        limit,
        total: Number(total),
        totalPages: Math.ceil(Number(total) / limit),
      },
    };
  },

  async getMenuItemById(id: string) {
    const [item] = await db
      .select({
        id: menuItems.id,
        categoryId: menuItems.categoryId,
        categoryName: categories.name,
        name: menuItems.name,
        description: menuItems.description,
        price: menuItems.price,
        imageUrl: menuItems.imageUrl,
        isAvailable: menuItems.isAvailable,
        isVeg: menuItems.isVeg,
        createdAt: menuItems.createdAt,
        updatedAt: menuItems.updatedAt,
      })
      .from(menuItems)
      .leftJoin(categories, eq(menuItems.categoryId, categories.id))
      .where(eq(menuItems.id, id))
      .limit(1);

    if (!item) throw new NotFoundError('Menu item not found');
    return item;
  },

  async createMenuItem(
    input: CreateMenuItemInput,
    requestingUserId: string,
    ipAddress?: string,
  ) {
    const [item] = await db
      .insert(menuItems)
      .values({
        categoryId: input.categoryId,
        name: input.name,
        description: input.description,
        price: input.price,
        imageUrl: input.imageUrl,
        isVeg: input.isVeg ?? true,
        isAvailable: input.isAvailable ?? true,
      })
      .returning();

    await db.insert(auditLogs).values({
      userId: requestingUserId,
      action: 'menu_item_created',
      resourceType: 'menu_item',
      resourceId: item.id,
      metadata: { name: item.name, price: item.price, categoryId: item.categoryId },
      ipAddress: ipAddress ?? null,
    });

    return item;
  },

  async updateMenuItem(
    id: string,
    input: UpdateMenuItemInput,
    requestingUserId: string,
    ipAddress?: string,
  ) {
    const existing = await db.query.menuItems.findFirst({
      where: eq(menuItems.id, id),
    });
    if (!existing) throw new NotFoundError('Menu item not found');

    const updateFields: Partial<typeof menuItems.$inferInsert> = {
      updatedAt: new Date(),
    };
    if (input.categoryId !== undefined) updateFields.categoryId = input.categoryId;
    if (input.name !== undefined) updateFields.name = input.name;
    if (input.description !== undefined) updateFields.description = input.description;
    if (input.price !== undefined) updateFields.price = input.price;
    if (input.imageUrl !== undefined) updateFields.imageUrl = input.imageUrl;
    if (input.isVeg !== undefined) updateFields.isVeg = input.isVeg;
    if (input.isAvailable !== undefined) updateFields.isAvailable = input.isAvailable;

    // Build changes object with old → new format
    const changes: Record<string, { old: unknown; new: unknown }> = {};
    if (input.categoryId !== undefined && input.categoryId !== existing.categoryId) {
      changes.categoryId = { old: existing.categoryId, new: input.categoryId };
    }
    if (input.name !== undefined && input.name !== existing.name) {
      changes.name = { old: existing.name, new: input.name };
    }
    if (input.description !== undefined && input.description !== existing.description) {
      changes.description = { old: existing.description ?? null, new: input.description };
    }
    if (input.price !== undefined && input.price !== existing.price) {
      changes.price = { old: existing.price, new: input.price };
    }
    if (input.imageUrl !== undefined && input.imageUrl !== existing.imageUrl) {
      changes.imageUrl = { old: existing.imageUrl ?? null, new: input.imageUrl };
    }
    if (input.isVeg !== undefined && input.isVeg !== existing.isVeg) {
      changes.isVeg = { old: existing.isVeg, new: input.isVeg };
    }
    if (input.isAvailable !== undefined && input.isAvailable !== existing.isAvailable) {
      changes.isAvailable = { old: existing.isAvailable, new: input.isAvailable };
    }

    const [updated] = await db
      .update(menuItems)
      .set(updateFields)
      .where(eq(menuItems.id, id))
      .returning();

    await db.insert(auditLogs).values({
      userId: requestingUserId,
      action: 'menu_item_updated',
      resourceType: 'menu_item',
      resourceId: id,
      metadata: { name: existing.name, changes },
      ipAddress: ipAddress ?? null,
    });

    return updated;
  },

  async deleteMenuItem(
    id: string,
    requestingUserId: string,
    ipAddress?: string,
  ) {
    const existing = await db.query.menuItems.findFirst({
      where: eq(menuItems.id, id),
    });
    if (!existing) throw new NotFoundError('Menu item not found');

    const [{ refCount }] = await db
      .select({ refCount: count() })
      .from(orderItems)
      .where(eq(orderItems.menuItemId, id));

    if (Number(refCount) > 0) {
      await db
        .update(menuItems)
        .set({ isAvailable: false, updatedAt: new Date() })
        .where(eq(menuItems.id, id));

      await db.insert(auditLogs).values({
        userId: requestingUserId,
        action: 'menu_item_deactivated',
        resourceType: 'menu_item',
        resourceId: id,
        metadata: { name: existing.name, reason: 'has_order_references' },
        ipAddress: ipAddress ?? null,
      });

      return { softDeleted: true };
    }

    await db.delete(menuItems).where(eq(menuItems.id, id));

    await db.insert(auditLogs).values({
      userId: requestingUserId,
      action: 'menu_item_deleted',
      resourceType: 'menu_item',
      resourceId: id,
      metadata: { name: existing.name },
      ipAddress: ipAddress ?? null,
    });

    return { softDeleted: false };
  },

  async toggleAvailability(
    id: string,
    requestingUserId: string,
    ipAddress?: string,
  ) {
    const existing = await db.query.menuItems.findFirst({
      where: eq(menuItems.id, id),
    });
    if (!existing) throw new NotFoundError('Menu item not found');

    const newAvailability = !existing.isAvailable;

    const [updated] = await db
      .update(menuItems)
      .set({ isAvailable: newAvailability, updatedAt: new Date() })
      .where(eq(menuItems.id, id))
      .returning();

    await db.insert(auditLogs).values({
      userId: requestingUserId,
      action: 'menu_item_availability_toggled',
      resourceType: 'menu_item',
      resourceId: id,
      metadata: { name: existing.name, isAvailable: newAvailability },
      ipAddress: ipAddress ?? null,
    });

    return updated;
  },
};
