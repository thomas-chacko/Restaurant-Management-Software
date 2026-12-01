import argon2 from 'argon2';
import { eq } from 'drizzle-orm';
import { db } from './connection';
import { users } from '../models';
import { env } from '../config';
import { logger } from '../utils';

export async function bootstrapAdmin(): Promise<void> {
  // Skip if no admin credentials provided in env
  if (!env.ADMIN_EMAIL || !env.ADMIN_PASSWORD) {
    return;
  }

  // Check if any admin already exists
  const existingAdmin = await db.query.users.findFirst({
    where: eq(users.role, 'admin'),
  });

  if (existingAdmin) {
    // Admin already exists — skip silently
    return;
  }

  // No admin found — create one from env vars
  const passwordHash = await argon2.hash(env.ADMIN_PASSWORD, {
    type: argon2.argon2id,
    memoryCost: 65536,
    timeCost: 3,
    parallelism: 1,
  });

  await db.insert(users).values({
    email: env.ADMIN_EMAIL.toLowerCase(),
    passwordHash,
    name: 'Admin',
    role: 'admin',
    phone: '0000000000',
  });

  logger.info(`✅ Admin user created: ${env.ADMIN_EMAIL}`);
  logger.warn('⚠️  Change the admin password after first login!');
}
