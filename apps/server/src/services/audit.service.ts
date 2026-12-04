import { desc, eq, and, gte, lte, ilike, count } from 'drizzle-orm';
import { db } from '../db';
import { auditLogs, users } from '../models';

export interface ListAuditLogsFilters {
  userId?: string;
  action?: string;
  resourceType?: string;
  from?: Date;
  to?: Date;
  search?: string;
  page?: number;
  limit?: number;
}

export const AuditService = {
  async listAuditLogs(filters: ListAuditLogsFilters) {
    const page = Math.max(1, filters.page ?? 1);
    const limit = Math.min(100, Math.max(1, filters.limit ?? 20));
    const offset = (page - 1) * limit;

    const conditions = [];

    if (filters.userId) {
      conditions.push(eq(auditLogs.userId, filters.userId));
    }
    if (filters.action) {
      conditions.push(eq(auditLogs.action, filters.action));
    }
    if (filters.resourceType) {
      conditions.push(eq(auditLogs.resourceType, filters.resourceType));
    }
    if (filters.from) {
      conditions.push(gte(auditLogs.createdAt, filters.from));
    }
    if (filters.to) {
      conditions.push(lte(auditLogs.createdAt, filters.to));
    }
    if (filters.search) {
      conditions.push(ilike(auditLogs.action, `%${filters.search}%`));
    }

    const where = conditions.length > 0 ? and(...conditions) : undefined;

    const [rows, [{ total }]] = await Promise.all([
      db
        .select({
          id: auditLogs.id,
          action: auditLogs.action,
          resourceType: auditLogs.resourceType,
          resourceId: auditLogs.resourceId,
          metadata: auditLogs.metadata,
          ipAddress: auditLogs.ipAddress,
          createdAt: auditLogs.createdAt,
          user: {
            id: users.id,
            name: users.name,
            email: users.email,
            role: users.role,
            profileImageUrl: users.profileImageUrl,
          },
        })
        .from(auditLogs)
        .innerJoin(users, eq(auditLogs.userId, users.id))
        .where(where)
        .orderBy(desc(auditLogs.createdAt))
        .limit(limit)
        .offset(offset),
      db.select({ total: count() }).from(auditLogs).where(where),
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
};
