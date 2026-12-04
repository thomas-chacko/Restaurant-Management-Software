import argon2 from 'argon2';
import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import { eq, and, gt, lt } from 'drizzle-orm';
import { db } from '../db';
import { users, sessions, auditLogs } from '../models';
import { env } from '../config';
import {
  UnauthorizedError,
  NotFoundError,
  ConflictError,
  BadRequestError,
} from '../utils/errors';
import { type AuthUser } from '../types';
import { type Role } from '../constants';
import { UserService } from './user.service';

// ─── Types ───────────────────────────────────────────────────────────────────

export interface RegisterInput {
  email: string;
  password: string;
  name: string;
  role: Role;
  phone: string;
}

export interface LoginInput {
  email: string;
  password: string;
}

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
}

export interface AuthResponse {
  user: SessionUser;
  tokens: AuthTokens;
}

// User shape returned to the client. The JWT only carries AuthUser.
export type SessionUser = AuthUser & { profileImageUrl: string | null };

// ─── Token Helpers ───────────────────────────────────────────────────────────

function generateAccessToken(user: AuthUser): string {
  return jwt.sign(
    { id: user.id, email: user.email, name: user.name, role: user.role },
    env.JWT_SECRET as string,
    { expiresIn: '15m' }
  );
}

function generateRefreshToken(): string {
  // 64 random bytes → 128 char hex string
  return crypto.randomBytes(64).toString('hex');
}

async function hashRefreshToken(token: string): Promise<string> {
  // SHA-256 hash — fast enough for refresh tokens (not passwords)
  return crypto.createHash('sha256').update(token).digest('hex');
}

async function hashPassword(password: string): Promise<string> {
  return argon2.hash(password, {
    type: argon2.argon2id,
    memoryCost: 65536,
    timeCost: 3,
    parallelism: 1,
  });
}

async function verifyPassword(hash: string, password: string): Promise<boolean> {
  return argon2.verify(hash, password);
}

function getRefreshTokenExpiry(): Date {
  // 7 days from now
  return new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
}

// ─── Auth Service ─────────────────────────────────────────────────────────────

export const AuthService = {

  // Register new staff account (admin only)
  async register(input: RegisterInput): Promise<AuthResponse> {
    const existing = await db.query.users.findFirst({
      where: eq(users.email, input.email.toLowerCase()),
    });

    if (existing) throw new ConflictError('Email already in use');

    const passwordHash = await hashPassword(input.password);

    const [newUser] = await db.insert(users).values({
      email: input.email.toLowerCase(),
      passwordHash,
      name: input.name,
      role: input.role,
      phone: input.phone,
    }).returning({
      id: users.id,
      email: users.email,
      name: users.name,
      role: users.role,
      profileImageUrl: users.profileImageUrl,
    });

    const accessToken = generateAccessToken(newUser);
    const refreshToken = generateRefreshToken();
    const refreshTokenHash = await hashRefreshToken(refreshToken);

    await db.insert(sessions).values({
      userId: newUser.id,
      refreshToken: refreshTokenHash,
      expiresAt: getRefreshTokenExpiry(),
    });

    return { user: newUser, tokens: { accessToken, refreshToken } };
  },

  // Login with email and password
  async login(input: LoginInput, ipAddress?: string): Promise<AuthResponse> {
    const user = await db.query.users.findFirst({
      where: eq(users.email, input.email.toLowerCase()),
    });

    // Same error for wrong email and wrong password (prevent enumeration)
    if (!user) throw new UnauthorizedError('Invalid email or password');
    if (!user.isActive) throw new UnauthorizedError('Account is deactivated');

    const isValid = await verifyPassword(user.passwordHash, input.password);
    if (!isValid) throw new UnauthorizedError('Invalid email or password');

    const authUser: AuthUser = {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
    };

    const accessToken = generateAccessToken(authUser);
    const refreshToken = generateRefreshToken();
    const refreshTokenHash = await hashRefreshToken(refreshToken);

    // Clean up expired sessions for this user before creating a new one
    await db.delete(sessions).where(
      and(
        eq(sessions.userId, user.id),
        lt(sessions.expiresAt, new Date())
      )
    );

    await db.insert(sessions).values({
      userId: user.id,
      refreshToken: refreshTokenHash,
      expiresAt: getRefreshTokenExpiry(),
    });

    await db.insert(auditLogs).values({
      userId: user.id,
      action: 'staff_login',
      resourceType: 'session',
      metadata: { email: user.email, role: user.role },
      ipAddress: ipAddress ?? null,
    });

    return {
      user: { ...authUser, profileImageUrl: user.profileImageUrl ?? null },
      tokens: { accessToken, refreshToken },
    };
  },

  // Refresh access token using refresh token
  async refresh(refreshToken: string): Promise<AuthTokens & { user: SessionUser }> {
    const refreshTokenHash = await hashRefreshToken(refreshToken);

    // Find valid session
    const session = await db.query.sessions.findFirst({
      where: and(
        eq(sessions.refreshToken, refreshTokenHash),
        gt(sessions.expiresAt, new Date())
      ),
    });

    if (!session) throw new UnauthorizedError('Invalid or expired refresh token');

    // Get user
    const user = await db.query.users.findFirst({
      where: eq(users.id, session.userId),
      columns: { id: true, email: true, name: true, role: true, isActive: true, profileImageUrl: true },
    });

    if (!user || !user.isActive) throw new UnauthorizedError('Account not found or deactivated');

    const authUser: AuthUser = {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
    };

    // Only rotate refresh token if it expires within 1 day
    // This prevents double-invocation (React StrictMode etc.) from invalidating the session
    const oneDayFromNow = new Date(Date.now() + 24 * 60 * 60 * 1000);
    const shouldRotate = session.expiresAt < oneDayFromNow;

    let newRefreshToken = refreshToken;

    if (shouldRotate) {
      newRefreshToken = generateRefreshToken();
      const newRefreshTokenHash = await hashRefreshToken(newRefreshToken);
      await db.delete(sessions).where(eq(sessions.id, session.id));
      await db.insert(sessions).values({
        userId: user.id,
        refreshToken: newRefreshTokenHash,
        expiresAt: getRefreshTokenExpiry(),
      });
    }

    const accessToken = generateAccessToken(authUser);

    return { accessToken, refreshToken: newRefreshToken, user: { ...authUser, profileImageUrl: user.profileImageUrl ?? null } };
  },

  // Logout - delete session
  async logout(refreshToken: string, userId?: string, ipAddress?: string): Promise<void> {
    const refreshTokenHash = await hashRefreshToken(refreshToken);
    await db.delete(sessions).where(eq(sessions.refreshToken, refreshTokenHash));

    if (userId) {
      await db.insert(auditLogs).values({
        userId,
        action: 'staff_logout',
        resourceType: 'session',
        metadata: {},
        ipAddress: ipAddress ?? null,
      });
    }
  },

  // Get current user's full profile (sensitive fields hidden unless the role may read them)
  async getMe(userId: string) {
    return UserService.getOwnProfile(userId);
  },

  // Change password
  async changePassword(userId: string, oldPassword: string, newPassword: string, ipAddress?: string): Promise<void> {
    const user = await db.query.users.findFirst({
      where: eq(users.id, userId),
    });

    if (!user) throw new NotFoundError('User not found');

    const isValid = await verifyPassword(user.passwordHash, oldPassword);
    if (!isValid) throw new BadRequestError('Current password is incorrect');

    if (oldPassword === newPassword) {
      throw new BadRequestError('New password must be different from current password');
    }

    const newHash = await hashPassword(newPassword);

    await db.update(users)
      .set({ passwordHash: newHash, updatedAt: new Date() })
      .where(eq(users.id, userId));

    // Invalidate all sessions — force re-login everywhere
    await db.delete(sessions).where(eq(sessions.userId, userId));

    await db.insert(auditLogs).values({
      userId,
      action: 'password_changed',
      resourceType: 'user',
      resourceId: userId,
      metadata: {},
      ipAddress: ipAddress ?? null,
    });
  },
};
