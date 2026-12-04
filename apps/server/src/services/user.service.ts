import argon2 from 'argon2';
import { eq, and, count, ilike, or } from 'drizzle-orm';
import { db } from '../db';
import { users, sessions, auditLogs } from '../models';
import { NotFoundError, ConflictError, BadRequestError } from '../utils/errors';
import {
  PROFILE_COLUMNS,
  LIST_COLUMNS,
  REDACTED_VALUE,
  isSensitiveProfileField,
  toVisibleProfile,
  type ProfileRecord,
} from '../utils/user-fields';
import { type UpdateUserInput, type UpdateProfileInput } from '../schemas/user.schema';
import { type Role } from '../constants';

// ─── Types ───────────────────────────────────────────────────────────────────

export interface CreateUserInput {
  email: string;
  password: string;
  name: string;
  role: Role;
  phone: string;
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

async function hashPassword(password: string): Promise<string> {
  return argon2.hash(password, {
    type: argon2.argon2id,
    memoryCost: 65536,
    timeCost: 3,
    parallelism: 1,
  });
}

// ─── User Service ─────────────────────────────────────────────────────────────

interface ProfileUpdateOptions {
  action: 'user_updated' | 'profile_updated';
  requestingUserId: string;
  ipAddress?: string;
}

// Shared update path for admin and self-service edits.
// Audit entries keep old and new values. Sensitive values are redacted.
async function applyProfileUpdate(
  targetId: string,
  input: UpdateUserInput | UpdateProfileInput,
  options: ProfileUpdateOptions,
): Promise<ProfileRecord> {
  const existing = await db.query.users.findFirst({
    where: eq(users.id, targetId),
  });
  if (!existing) throw new NotFoundError('User not found');

  const updateFields: Record<string, unknown> = { updatedAt: new Date() };
  const changes: Record<string, { old: unknown; new: unknown }> = {};

  for (const [field, value] of Object.entries(input)) {
    if (value === undefined) continue;
    const before = existing[field as keyof typeof existing];
    if (before === value) continue;

    updateFields[field] = value;
    const sensitive = isSensitiveProfileField(field);
    changes[field] = {
      old: sensitive ? REDACTED_VALUE : before,
      new: sensitive ? REDACTED_VALUE : value,
    };
  }

  const [updated] = await db
    .update(users)
    .set(updateFields as Partial<typeof users.$inferInsert>)
    .where(eq(users.id, targetId))
    .returning(PROFILE_COLUMNS);

  // Only log when something actually changed
  if (Object.keys(changes).length > 0) {
    await db.insert(auditLogs).values({
      userId: options.requestingUserId,
      action: options.action,
      resourceType: 'user',
      resourceId: targetId,
      metadata: { targetEmail: existing.email, targetName: existing.name, changes },
      ipAddress: options.ipAddress ?? null,
    });
  }

  return updated;
}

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
      db.select(LIST_COLUMNS).from(users).where(where).limit(limit).offset(offset),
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

  // Full profile for admins (used by the users page edit modal)
  async getUserById(id: string) {
    const [user] = await db
      .select(PROFILE_COLUMNS)
      .from(users)
      .where(eq(users.id, id))
      .limit(1);
    if (!user) throw new NotFoundError('User not found');
    return user;
  },

  // Own profile. Sensitive fields are removed unless the viewer may read them.
  async getOwnProfile(userId: string) {
    const [profile] = await db
      .select(PROFILE_COLUMNS)
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);
    if (!profile) throw new NotFoundError('User not found');
    return toVisibleProfile(profile);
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
      .returning(LIST_COLUMNS);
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

  // Admin update of any user (all profile, employment, bank and role fields)
  async updateUser(id: string, input: UpdateUserInput, requestingUserId: string, ipAddress?: string) {
    return applyProfileUpdate(id, input, {
      action: 'user_updated',
      requestingUserId,
      ipAddress,
    });
  },

  // Self-service profile update. The schema already blocks admin-only fields.
  async updateOwnProfile(userId: string, input: UpdateProfileInput, ipAddress?: string) {
    const updated = await applyProfileUpdate(userId, input, {
      action: 'profile_updated',
      requestingUserId: userId,
      ipAddress,
    });
    return toVisibleProfile(updated);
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
