import argon2 from 'argon2';
import { eq, and, count, ilike, or } from 'drizzle-orm';
import { db } from '../db';
import { users, sessions, auditLogs } from '../models';
import { NotFoundError, ConflictError, BadRequestError } from '../utils/errors';
import { type Role } from '../constants';

// ─── Types ───────────────────────────────────────────────────────────────────

export interface CreateUserInput {
  email: string;
  password: string;
  name: string;
  role: Role;
  phone: string;
}

export interface UpdateUserInput {
  name?: string;
  phone?: string;
  role?: Role;
}

export interface ListUsersFilters {
  role?: Role;
  isActive?: boolean;
  search?: string;
  page?: number;
  limit?: number;
}

export interface PaginatedResult<T> {
  data: T[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

// Selected user columns — passwordHash is never included
const userColumns = {
  id: users.id,
  email: users.email,
  name: users.name,
  role: users.role,
  phone: users.phone,
  isActive: users.isActive,
  createdAt: users.createdAt,
  updatedAt: users.updatedAt,
} as const;

async function hashPassword(password: string): Promise<string> {
  return argon2.hash(password, {
    type: argon2.argon2id,
    memoryCost: 65536,
    timeCost: 3,
    parallelism: 1,
  });
}

// ─── User Service ─────────────────────────────────────────────────────────────

export const UserService = {
  async listUsers(filters: ListUsersFilters) {
    const page = Math.max(1, filters.page ?? 1);
    const limit = Math.min(100, Math.max(1, filters.limit ?? 20));
    const offset = (page - 1) * limit;

    const conditions = [];
    if (filters.role !== undefined) {
      conditions.push(eq(users.role, filters.role));
    }
    if (filters.isActive !== undefined) {
      conditions.push(eq(users.isActive, filters.isActive));
    }
    if (filters.search) {
      conditions.push(
        or(
          ilike(users.name, `%${filters.search}%`),
          ilike(users.email, `%${filters.search}%`),
        )
      );
    }
    const where = conditions.length > 0 ? and(...conditions) : undefined;

    const [rows, [{ total }]] = await Promise.all([
      db.select(userColumns).from(users).where(where).limit(limit).offset(offset),
      db.select({ total: count() }).from(users).where(where),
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

  async getUserById(id: string) {
    const [user] = await db
      .select(userColumns)
      .from(users)
      .where(eq(users.id, id))
      .limit(1);
    if (!user) throw new NotFoundError('User not found');
    return user;
  },

  async createUser(
    input: CreateUserInput,
    requestingUserId: string,
    ipAddress?: string,
  ) {
    const existing = await db.query.users.findFirst({
      where: eq(users.email, input.email.toLowerCase()),
    });
    if (existing) throw new ConflictError('Email already in use');
    const passwordHash = await hashPassword(input.password);
    const [newUser] = await db
      .insert(users)
      .values({
        email: input.email.toLowerCase(),
        passwordHash,
        name: input.name,
        role: input.role,
        phone: input.phone,
      })
      .returning(userColumns);
    await db.insert(auditLogs).values({
      userId: requestingUserId,
      action: 'user_created',
      resourceType: 'user',
      resourceId: newUser.id,
      metadata: { name: newUser.name, email: newUser.email, role: newUser.role },
      ipAddress: ipAddress ?? null,
    });
    return newUser;
  },

  async updateUser(id: string, input: UpdateUserInput, requestingUserId: string, ipAddress?: string) {
    const existing = await db.query.users.findFirst({
      where: eq(users.id, id),
    });
    if (!existing) throw new NotFoundError('User not found');
    
    const updateFields: Partial<typeof users.$inferInsert> = {
      updatedAt: new Date(),
    };
    if (input.name !== undefined) updateFields.name = input.name;
    if (input.phone !== undefined) updateFields.phone = input.phone;
    if (input.role !== undefined) updateFields.role = input.role;
    
    // Build changes object with old → new format
    const changes: Record<string, { old: unknown; new: unknown }> = {};
    if (input.name !== undefined && input.name !== existing.name) {
      changes.name = { old: existing.name, new: input.name };
    }
    if (input.phone !== undefined && input.phone !== existing.phone) {
      changes.phone = { old: existing.phone, new: input.phone };
    }
    if (input.role !== undefined && input.role !== existing.role) {
      changes.role = { old: existing.role, new: input.role };
    }
    
    const [updated] = await db
      .update(users)
      .set(updateFields)
      .where(eq(users.id, id))
      .returning(userColumns);
    
    // Only log if there were actual changes
    if (Object.keys(changes).length > 0) {
      await db.insert(auditLogs).values({
        userId: requestingUserId,
        action: 'user_updated',
        resourceType: 'user',
        resourceId: id,
        metadata: { targetEmail: existing.email, targetName: existing.name, changes },
        ipAddress: ipAddress ?? null,
      });
    }
    
    return updated;
  },

  async deactivateUser(
    id: string,
    requestingUserId: string,
    ipAddress?: string,
  ) {
    if (id === requestingUserId) {
      throw new BadRequestError('Cannot deactivate your own account');
    }
    const user = await db.query.users.findFirst({
      where: eq(users.id, id),
    });
    if (!user) throw new NotFoundError('User not found');
    await db
      .update(users)
      .set({ isActive: false, updatedAt: new Date() })
      .where(eq(users.id, id));
    await db.insert(auditLogs).values({
      userId: requestingUserId,
      action: 'user_deactivated',
      resourceType: 'user',
      resourceId: id,
      metadata: { targetEmail: user.email, targetName: user.name },
      ipAddress: ipAddress ?? null,
    });
  },

  async activateUser(
    id: string,
    requestingUserId: string,
    ipAddress?: string,
  ) {
    const user = await db.query.users.findFirst({
      where: eq(users.id, id),
    });
    if (!user) throw new NotFoundError('User not found');
    await db
      .update(users)
      .set({ isActive: true, updatedAt: new Date() })
      .where(eq(users.id, id));
    await db.insert(auditLogs).values({
      userId: requestingUserId,
      action: 'user_activated',
      resourceType: 'user',
      resourceId: id,
      metadata: { targetEmail: user.email, targetName: user.name },
      ipAddress: ipAddress ?? null,
    });
  },

  async resetPassword(
    id: string,
    newPassword: string,
    requestingUserId: string,
    ipAddress?: string,
  ) {
    const user = await db.query.users.findFirst({
      where: eq(users.id, id),
    });
    if (!user) throw new NotFoundError('User not found');
    const passwordHash = await hashPassword(newPassword);
    await db
      .update(users)
      .set({ passwordHash, updatedAt: new Date() })
      .where(eq(users.id, id));
    await db.delete(sessions).where(eq(sessions.userId, id));
    await db.insert(auditLogs).values({
      userId: requestingUserId,
      action: 'password_reset',
      resourceType: 'user',
      resourceId: id,
      metadata: { targetEmail: user.email },
      ipAddress: ipAddress ?? null,
    });
  },
};
