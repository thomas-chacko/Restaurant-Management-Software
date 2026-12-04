import { eq, asc, count } from 'drizzle-orm';
import { db } from '../db';
import { categories, menuItems, auditLogs } from '../models';
import { NotFoundError, ConflictError, BadRequestError } from '../utils/errors';

export interface CreateCategoryInput {
  name: string;
  displayOrder?: number;
}

export interface UpdateCategoryInput {
  name?: string;
  displayOrder?: number;
  isActive?: boolean;
}

export const CategoryService = {
  async listCategories() {
    return db
      .select()
      .from(categories)
      .where(eq(categories.isActive, true))
      .orderBy(asc(categories.displayOrder));
  },

  async getAllCategories() {
    return db
      .select()
      .from(categories)
      .orderBy(asc(categories.displayOrder));
  },

  async createCategory(
    input: CreateCategoryInput,
    requestingUserId: string,
    ipAddress?: string,
  ) {
    const existing = await db.query.categories.findFirst({
      where: eq(categories.name, input.name),
    });
    if (existing) throw new ConflictError('Category name already in use');

    const [category] = await db
      .insert(categories)
      .values({
        name: input.name,
        displayOrder: input.displayOrder ?? 0,
      })
      .returning();

    await db.insert(auditLogs).values({
      userId: requestingUserId,
      action: 'category_created',
      resourceType: 'category',
      resourceId: category.id,
      metadata: { name: category.name },
      ipAddress: ipAddress ?? null,
    });

    return category;
  },

  async updateCategory(
    id: string,
    input: UpdateCategoryInput,
    requestingUserId: string,
    ipAddress?: string,
  ) {
    const existing = await db.query.categories.findFirst({
      where: eq(categories.id, id),
    });
    if (!existing) throw new NotFoundError('Category not found');

    if (input.name && input.name !== existing.name) {
      const nameConflict = await db.query.categories.findFirst({
        where: eq(categories.name, input.name),
      });
      if (nameConflict) throw new ConflictError('Category name already in use');
    }

    const updateFields: Partial<typeof categories.$inferInsert> = {
      updatedAt: new Date(),
    };
    if (input.name !== undefined) updateFields.name = input.name;
    if (input.displayOrder !== undefined) updateFields.displayOrder = input.displayOrder;
    if (input.isActive !== undefined) updateFields.isActive = input.isActive;

    // Build changes object with old → new format
    const changes: Record<string, { old: unknown; new: unknown }> = {};
    if (input.name !== undefined && input.name !== existing.name) {
      changes.name = { old: existing.name, new: input.name };
    }
    if (input.displayOrder !== undefined && input.displayOrder !== existing.displayOrder) {
      changes.displayOrder = { old: existing.displayOrder, new: input.displayOrder };
    }
    if (input.isActive !== undefined && input.isActive !== existing.isActive) {
      changes.isActive = { old: existing.isActive, new: input.isActive };
    }

    const [updated] = await db
      .update(categories)
      .set(updateFields)
      .where(eq(categories.id, id))
      .returning();

    await db.insert(auditLogs).values({
      userId: requestingUserId,
      action: 'category_updated',
      resourceType: 'category',
      resourceId: id,
      metadata: { name: existing.name, changes },
      ipAddress: ipAddress ?? null,
    });

    return updated;
  },

  async deleteCategory(
    id: string,
    requestingUserId: string,
    ipAddress?: string,
  ) {
    const existing = await db.query.categories.findFirst({
      where: eq(categories.id, id),
    });
    if (!existing) throw new NotFoundError('Category not found');

    const [{ itemCount }] = await db
      .select({ itemCount: count() })
      .from(menuItems)
      .where(eq(menuItems.categoryId, id));

    if (Number(itemCount) > 0) {
      throw new BadRequestError(
        'Cannot delete category: it has menu items. Remove or reassign them first.',
      );
    }

    await db.delete(categories).where(eq(categories.id, id));

    await db.insert(auditLogs).values({
      userId: requestingUserId,
      action: 'category_deleted',
      resourceType: 'category',
      resourceId: id,
      metadata: { name: existing.name },
      ipAddress: ipAddress ?? null,
    });
  },
};
