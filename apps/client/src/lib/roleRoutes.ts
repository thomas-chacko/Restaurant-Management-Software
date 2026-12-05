export type UserRole = "admin" | "manager" | "waiter" | "kitchen" | "delivery";

export const ROLE_HOME: Record<string, string> = {
  admin: "/dashboard",
  manager: "/dashboard",
  waiter: "/orders",
  kitchen: "/kitchen",
  delivery: "/delivery",
};

export const ROLE_ALLOWED_ROUTES: Record<string, string[]> = {
  admin: [
    "/dashboard",
    "/orders",
    "/kitchen",
    "/billing",
    "/delivery",
    "/tables",
    "/menu",
    "/inventory",
    "/customers",
    "/staff",
    "/reports",
    "/settings",
    "/categories",
    "/tax-billing",
    "/users",
    "/audit-logs",
  ],
  manager: [
    "/dashboard",
    "/orders",
    "/kitchen",
    "/billing",
    "/delivery",
    "/tables",
    "/menu",
    "/inventory",
    "/customers",
    "/staff",
    "/reports",
    "/settings",
  ],
  waiter: ["/orders", "/tables", "/settings", "/profile"],
  kitchen: ["/kitchen", "/settings", "/profile"],
  delivery: ["/delivery", "/settings", "/profile"],
};

export function canAccess(role: string, pathname: string): boolean {
  const allowed = ROLE_ALLOWED_ROUTES[role];
  if (!allowed) return false;
  return allowed.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));
}

export function getHomeRoute(role: string): string {
  return ROLE_HOME[role] ?? "/login";
}
