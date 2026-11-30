import { type InferSelectModel } from 'drizzle-orm';
import { users } from '../models';

// Auth user attached to every authenticated request
export type AuthUser = Pick<InferSelectModel<typeof users>, 'id' | 'role' | 'name' | 'email'>;

// Standard API response shape
export interface ApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: string;
}

// Pagination
export interface PaginationParams {
  page: number;
  limit: number;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}

export interface PaginatedResponse<T> {
  data: T[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

// Extend Express Request to include authenticated user
declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}
