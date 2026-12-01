import argon2 from 'argon2';
import jwt from 'jsonwebtoken';
import { eq } from 'drizzle-orm';
import { db } from '../db';
import { users, sessions } from '../models';
import { env } from '../config';
import {
  UnauthorizedError,
  NotFoundError,
  ConflictError,
  BadRequestError,
} from '../utils/errors';
import { type AuthUser } from '../types';
import { type Role } from '../constants';

// Types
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

export interface AuthResponse {
  user: AuthUser;
  token: string;
}

// Generate JWT token
function generateToken(user: AuthUser): string {
  return jwt.sign(
    {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
    },
    env.JWT_SECRET as string,
    { expiresIn: '24h' }
  );
}

// Hash password using argon2id
async function hashPassword(password: string): Promise<string> {
  return argon2.hash(password, {
    type: argon2.argon2id,
    memoryCost: 65536, // 64MB
    timeCost: 3,
    parallelism: 1,
  });
}

// Verify password against hash
async function verifyPassword(hash: string, password: string): Promise<boolean> {
  return argon2.verify(hash, password);
}

export const AuthService = {

  // Create new staff account (admin only)
  async register(input: RegisterInput): Promise<AuthResponse> {
    // Check email not already taken
    const existing = await db.query.users.findFirst({
      where: eq(users.email, input.email.toLowerCase()),
    });

    if (existing) {
      throw new ConflictError('Email already in use');
    }

    // Hash password
    const passwordHash = await hashPassword(input.password);

    // Insert user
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
    });

    const token = generateToken(newUser);

    // Save session
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000); // 24 hours
    await db.insert(sessions).values({
      userId: newUser.id,
      token,
      expiresAt,
    });

    return { user: newUser, token };
  },

  // Login with email and password
  async login(input: LoginInput): Promise<AuthResponse> {
    // Find user by email
    const user = await db.query.users.findFirst({
      where: eq(users.email, input.email.toLowerCase()),
    });

    if (!user) {
      // Use same error as wrong password to prevent email enumeration
      throw new UnauthorizedError('Invalid email or password');
    }

    if (!user.isActive) {
      throw new UnauthorizedError('Account is deactivated');
    }

    // Verify password
    const isValid = await verifyPassword(user.passwordHash, input.password);

    if (!isValid) {
      throw new UnauthorizedError('Invalid email or password');
    }

    const authUser: AuthUser = {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
    };

    const token = generateToken(authUser);

    // Save session
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
    await db.insert(sessions).values({
      userId: user.id,
      token,
      expiresAt,
    });

    return { user: authUser, token };
  },

  // Logout - delete session
  async logout(token: string): Promise<void> {
    await db.delete(sessions).where(eq(sessions.token, token));
  },

  // Get current user info
  async getMe(userId: string): Promise<AuthUser> {
    const user = await db.query.users.findFirst({
      where: eq(users.id, userId),
      columns: {
        id: true,
        email: true,
        name: true,
        role: true,
      },
    });

    if (!user) {
      throw new NotFoundError('User not found');
    }

    return user;
  },

  // Change password
  async changePassword(
    userId: string,
    oldPassword: string,
    newPassword: string
  ): Promise<void> {
    const user = await db.query.users.findFirst({
      where: eq(users.id, userId),
    });

    if (!user) {
      throw new NotFoundError('User not found');
    }

    // Verify old password first
    const isValid = await verifyPassword(user.passwordHash, oldPassword);

    if (!isValid) {
      throw new BadRequestError('Current password is incorrect');
    }

    // Then check new password is different
    if (oldPassword === newPassword) {
      throw new BadRequestError('New password must be different from current password');
    }

    // Hash and update new password
    const newHash = await hashPassword(newPassword);

    await db.update(users)
      .set({ passwordHash: newHash, updatedAt: new Date() })
      .where(eq(users.id, userId));

    // Invalidate all existing sessions (force re-login everywhere)
    await db.delete(sessions).where(eq(sessions.userId, userId));
  },
};
