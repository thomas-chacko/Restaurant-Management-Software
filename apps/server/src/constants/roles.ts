export const ROLES = {
  ADMIN: 'admin',
  MANAGER: 'manager',
  WAITER: 'waiter',
  KITCHEN: 'kitchen',
  DELIVERY: 'delivery',
} as const;

export type Role = (typeof ROLES)[keyof typeof ROLES];

// Role hierarchy for permissions
export const ROLE_HIERARCHY: Record<Role, number> = {
  [ROLES.ADMIN]: 5,
  [ROLES.MANAGER]: 4,
  [ROLES.WAITER]: 3,
  [ROLES.KITCHEN]: 2,
  [ROLES.DELIVERY]: 1,
};
