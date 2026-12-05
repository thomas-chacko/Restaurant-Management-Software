import { ROLES, ROLE_HIERARCHY, type Role } from '../constants';

// Permission map: which roles can access which resources
export const PERMISSIONS = {
  // User management
  'users:create': [ROLES.ADMIN],
  'users:read': [ROLES.ADMIN, ROLES.MANAGER],
  'users:update': [ROLES.ADMIN],
  'users:delete': [ROLES.ADMIN],
  'users:read_sensitive': [ROLES.ADMIN], // identity, bank and salary fields

  // Order management
  'orders:create': [ROLES.ADMIN, ROLES.MANAGER, ROLES.WAITER],
  'orders:read': [ROLES.ADMIN, ROLES.MANAGER, ROLES.WAITER, ROLES.KITCHEN, ROLES.DELIVERY],
  'orders:update': [ROLES.ADMIN, ROLES.MANAGER, ROLES.WAITER, ROLES.KITCHEN],
  'orders:cancel': [ROLES.ADMIN, ROLES.MANAGER],
  'orders:discount': [ROLES.ADMIN, ROLES.MANAGER],
  'orders:payment': [ROLES.ADMIN, ROLES.MANAGER],
  'orders:void': [ROLES.ADMIN],

  // Menu management
  'menu:create': [ROLES.ADMIN, ROLES.MANAGER],
  'menu:read': [ROLES.ADMIN, ROLES.MANAGER, ROLES.WAITER],
  'menu:update': [ROLES.ADMIN, ROLES.MANAGER],
  'menu:delete': [ROLES.ADMIN, ROLES.MANAGER],

  // Table management
  'tables:create': [ROLES.ADMIN, ROLES.MANAGER],
  'tables:read': [ROLES.ADMIN, ROLES.MANAGER, ROLES.WAITER, ROLES.KITCHEN, ROLES.DELIVERY],
  'tables:update': [ROLES.ADMIN, ROLES.MANAGER],
  'tables:update_status': [ROLES.ADMIN, ROLES.MANAGER, ROLES.WAITER],
  'tables:delete': [ROLES.ADMIN, ROLES.MANAGER],

  // Delivery management
  'delivery:read': [ROLES.ADMIN, ROLES.MANAGER, ROLES.DELIVERY],
  'delivery:assign': [ROLES.ADMIN, ROLES.MANAGER],
  'delivery:update': [ROLES.ADMIN, ROLES.MANAGER, ROLES.DELIVERY],

  // Stock management
  'stock:create': [ROLES.ADMIN, ROLES.MANAGER],
  'stock:read': [ROLES.ADMIN, ROLES.MANAGER],

  // Reports
  'reports:read': [ROLES.ADMIN, ROLES.MANAGER],

  // Audit logs
  'audit:read': [ROLES.ADMIN],
} as const;

export type Permission = keyof typeof PERMISSIONS;

/**
 * Check if user has permission
 */
export function hasPermission(userRole: Role, permission: Permission): boolean {
  const allowedRoles = PERMISSIONS[permission] as readonly Role[];
  return (allowedRoles as readonly string[]).includes(userRole);
}

/**
 * Check if user role is higher or equal to required role
 */
export function hasRoleLevel(userRole: Role, requiredRole: Role): boolean {
  return ROLE_HIERARCHY[userRole] >= ROLE_HIERARCHY[requiredRole];
}
