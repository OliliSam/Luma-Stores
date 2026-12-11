export type UserRole = 'guest' | 'buyer' | 'seller' | 'admin';

export type Permission =
  | 'view:buyer_portal'
  | 'manage:own_orders'
  | 'view:seller_portal'
  | 'manage:catalog_pricing'
  | 'manage:orders_dispatch'
  | 'view:admin_portal'
  | 'approve:sellers'
  | 'manage:users'
  | 'manage:own_profile';

export interface AuthSession {
  userId: string;
  name: string;
  email: string;
  role: UserRole;
  signedInAt: string;
}

export const ROLE_LABELS: Record<UserRole, string> = {
  guest: 'Guest',
  buyer: 'Buyer',
  seller: 'Merchant / Seller',
  admin: 'Store Operations Admin',
};

export const ROLE_PERMISSIONS: Record<UserRole, ReadonlySet<Permission>> = {
  guest: new Set<Permission>(),
  buyer: new Set<Permission>(['view:buyer_portal', 'manage:own_orders', 'manage:own_profile']),
  seller: new Set<Permission>([
    'view:seller_portal',
    'manage:catalog_pricing',
    'manage:orders_dispatch',
    'manage:own_profile',
  ]),
  admin: new Set<Permission>([
    'view:buyer_portal',
    'manage:own_orders',
    'view:seller_portal',
    'manage:catalog_pricing',
    'manage:orders_dispatch',
    'view:admin_portal',
    'approve:sellers',
    'manage:users',
    'manage:own_profile',
  ]),
};

export const GUEST_SESSION: AuthSession = {
  userId: 'guest',
  name: 'Guest',
  email: '',
  role: 'guest',
  signedInAt: '',
};

const VALID_ROLES: ReadonlySet<UserRole> = new Set(['guest', 'buyer', 'seller', 'admin']);

export function hasPermission(session: AuthSession, permission: Permission): boolean {
  return ROLE_PERMISSIONS[session.role].has(permission);
}

import type { ActiveView } from '../types/store';

export function canAccessView(
  session: AuthSession,
  view: ActiveView,
): { allowed: boolean; requiredPermission?: Permission } {
  switch (view) {
    case 'store':
    case 'privacy':
    case 'terms':
    case 'accessibility':
    case 'not_found':
      return { allowed: true };
    case 'buyer':
      return {
        allowed: hasPermission(session, 'view:buyer_portal'),
        requiredPermission: 'view:buyer_portal',
      };
    case 'seller':
      return {
        allowed: hasPermission(session, 'view:seller_portal'),
        requiredPermission: 'view:seller_portal',
      };
    case 'admin':
      return {
        allowed: hasPermission(session, 'view:admin_portal'),
        requiredPermission: 'view:admin_portal',
      };
    case 'me':
      return {
        allowed: hasPermission(session, 'manage:own_profile'),
        requiredPermission: 'manage:own_profile',
      };
  }
}

export function normalizeServerSession(raw: unknown): AuthSession {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
    return GUEST_SESSION;
  }
  const rec = raw as Record<string, unknown>;
  const role = VALID_ROLES.has(rec.role as UserRole) ? (rec.role as UserRole) : 'guest';
  if (role === 'guest' || typeof rec.userId !== 'string' || !rec.userId) {
    return GUEST_SESSION;
  }
  return {
    userId: rec.userId.slice(0, 64),
    name: typeof rec.name === 'string' ? rec.name.slice(0, 120) : 'User',
    email: typeof rec.email === 'string' ? rec.email.slice(0, 160) : '',
    role,
    signedInAt: typeof rec.signedInAt === 'string' ? rec.signedInAt.slice(0, 40) : '',
  };
}
