import { getTableColumns, type InferSelectModel } from 'drizzle-orm';
import { users } from '../models';
import { hasPermission } from './permissions';
import { type Role } from '../constants';

// Every user column except the password hash. Used for profile reads.
// eslint-disable-next-line @typescript-eslint/no-unused-vars -- intentionally omitted from the profile columns
const { passwordHash: _passwordHash, ...profileColumns } = getTableColumns(users);
export const PROFILE_COLUMNS = profileColumns;

// Compact columns for list views (users table, etc.)
export const LIST_COLUMNS = {
  id: users.id,
  email: users.email,
  name: users.name,
  role: users.role,
  phone: users.phone,
  isActive: users.isActive,
  profileImageUrl: users.profileImageUrl,
  createdAt: users.createdAt,
  updatedAt: users.updatedAt,
} as const;

export type ProfileRecord = Omit<InferSelectModel<typeof users>, 'passwordHash'>;

// Identity, bank and salary data. Only admins may read these.
export const SENSITIVE_PROFILE_FIELDS = [
  'aadharNumber',
  'panNumber',
  'bankAccountNumber',
  'bankName',
  'ifscCode',
  'accountHolderName',
  'salary',
] as const;

export type SensitiveProfileField = (typeof SENSITIVE_PROFILE_FIELDS)[number];

const SENSITIVE_SET: ReadonlySet<string> = new Set(SENSITIVE_PROFILE_FIELDS);

export const REDACTED_VALUE = '[redacted]';

export function isSensitiveProfileField(field: string): boolean {
  return SENSITIVE_SET.has(field);
}

export function canReadSensitiveFields(role: Role): boolean {
  return hasPermission(role, 'users:read_sensitive');
}

export function redactSensitiveFields(profile: ProfileRecord): Omit<ProfileRecord, SensitiveProfileField> {
  return Object.fromEntries(
    Object.entries(profile).filter(([key]) => !SENSITIVE_SET.has(key)),
  ) as Omit<ProfileRecord, SensitiveProfileField>;
}

// Returns the profile the viewer is allowed to see.
export function toVisibleProfile(profile: ProfileRecord): ProfileRecord | Omit<ProfileRecord, SensitiveProfileField> {
  return canReadSensitiveFields(profile.role) ? profile : redactSensitiveFields(profile);
}
