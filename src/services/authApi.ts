import { GUEST_SESSION, normalizeServerSession, type AuthSession } from '@/utils/rbac';

export interface SellerApplicationSummary {
  id: string;
  contactName: string;
  email: string;
  phone: string;
  businessName: string;
  hubCity: string;
  cacNumber: string;
  status: string;
  createdAt: string;
}

function isJsonResponse(res: Response): boolean {
  const ct = res.headers.get('content-type') ?? '';
  return ct.toLowerCase().includes('application/json');
}

const BACKEND_UNAVAILABLE_MSG =
  'Authentication API unavailable (start via npm.cmd run dev or connect backend).';

async function postJson<T extends { error?: string }>(
  url: string,
  payload: unknown,
): Promise<{ ok: boolean; status: number; data: T }> {
  try {
    const res = await fetch(url, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!isJsonResponse(res)) {
      return {
        ok: false,
        status: res.status || 503,
        data: { error: BACKEND_UNAVAILABLE_MSG } as T,
      };
    }
    const data = (await res.json().catch(() => ({}))) as T;
    return { ok: res.ok, status: res.status, data };
  } catch {
    return {
      ok: false,
      status: 0,
      data: { error: BACKEND_UNAVAILABLE_MSG } as T,
    };
  }
}

export async function fetchSession(): Promise<AuthSession> {
  try {
    const res = await fetch('/api/auth/session', {
      method: 'GET',
      credentials: 'include',
      cache: 'no-store',
    });
    if (!res.ok || !isJsonResponse(res)) return GUEST_SESSION;
    const data = (await res.json()) as { session?: unknown };
    return normalizeServerSession(data.session);
  } catch {
    return GUEST_SESSION;
  }
}

export async function logoutSession(): Promise<AuthSession> {
  try {
    await postJson('/api/auth/logout', {});
  } catch {
    // Ignore network error on logout
  }
  return GUEST_SESSION;
}

export async function registerBuyerAccount(input: {
  fullName: string;
  email: string;
  phone: string;
  password: string;
}): Promise<{ ok: true; session: AuthSession } | { ok: false; error: string }> {
  const { ok, data } = await postJson<{ session?: unknown; error?: string }>(
    '/api/auth/buyer/register',
    input,
  );
  if (!ok) {
    return { ok: false, error: data.error ?? 'Could not create buyer account.' };
  }
  return { ok: true, session: normalizeServerSession(data.session) };
}

export async function loginBuyerAccount(input: {
  email: string;
  password: string;
}): Promise<{ ok: true; session: AuthSession } | { ok: false; error: string }> {
  const { ok, data } = await postJson<{ session?: unknown; error?: string }>(
    '/api/auth/buyer/login',
    input,
  );
  if (!ok) {
    return { ok: false, error: data.error ?? 'Invalid email or password.' };
  }
  return { ok: true, session: normalizeServerSession(data.session) };
}

export async function loginSellerAccount(input: {
  email: string;
  password: string;
}): Promise<{ ok: true; session: AuthSession } | { ok: false; error: string }> {
  const { ok, data } = await postJson<{ session?: unknown; error?: string }>(
    '/api/auth/seller/login',
    input,
  );
  if (!ok) {
    return { ok: false, error: data.error ?? 'Seller authorization failed.' };
  }
  return { ok: true, session: normalizeServerSession(data.session) };
}

export async function loginAdminAccount(input: {
  email: string;
  password: string;
}): Promise<{ ok: true; session: AuthSession } | { ok: false; error: string }> {
  const { ok, data } = await postJson<{ session?: unknown; error?: string }>(
    '/api/auth/admin/login',
    input,
  );
  if (!ok) {
    return { ok: false, error: data.error ?? 'Admin authorization failed.' };
  }
  return { ok: true, session: normalizeServerSession(data.session) };
}

export async function applyForSellerAccount(input: {
  businessName: string;
  contactName: string;
  email: string;
  phone: string;
  hubCity: string;
  cacNumber: string;
  password: string;
}): Promise<
  | { ok: true; applicationId: string; message: string }
  | { ok: false; error: string }
> {
  const { ok, data } = await postJson<{
    applicationId?: string;
    message?: string;
    error?: string;
  }>('/api/auth/seller/apply', input);
  if (!ok || !data.applicationId) {
    return { ok: false, error: data.error ?? 'Could not submit application.' };
  }
  return {
    ok: true,
    applicationId: data.applicationId,
    message:
      data.message ??
      'Application received. Pending Store Operations admin approval.',
  };
}

export async function fetchPendingSellerApplications(): Promise<SellerApplicationSummary[]> {
  try {
    const res = await fetch('/api/auth/admin/applications', {
      credentials: 'include',
      cache: 'no-store',
    });
    if (!res.ok || !isJsonResponse(res)) return [];
    const data = (await res.json()) as { applications?: SellerApplicationSummary[] };
    return Array.isArray(data.applications) ? data.applications : [];
  } catch {
    return [];
  }
}

export async function reviewSellerApplication(
  applicationId: string,
  decision: 'approve' | 'reject',
): Promise<boolean> {
  const { ok } = await postJson('/api/auth/admin/review', { applicationId, decision });
  return ok;
}

export interface AdminAccountSummary {
  id: string;
  name: string;
  email: string;
  phone: string;
  role: 'buyer' | 'seller' | 'admin';
  status: 'active' | 'pending_admin_approval' | 'rejected';
  businessName: string;
  hubCity: string;
  cacNumber: string;
  createdAt: string;
}

export interface AdminOverviewStats {
  totalAccounts: number;
  activeBuyers: number;
  activeSellers: number;
  pendingSellers: number;
  rejectedAccounts: number;
  adminCount: number;
  activeSessionsCount: number;
}

export interface AdminOverviewResponse {
  accounts: AdminAccountSummary[];
  stats: AdminOverviewStats;
}

export async function fetchAdminOverview(): Promise<AdminOverviewResponse | null> {
  try {
    const res = await fetch('/api/auth/admin/overview', {
      credentials: 'include',
      cache: 'no-store',
    });
    if (!res.ok || !isJsonResponse(res)) return null;
    const data = (await res.json()) as Partial<AdminOverviewResponse>;
    if (!Array.isArray(data.accounts) || !data.stats) return null;
    return {
      accounts: data.accounts,
      stats: data.stats,
    };
  } catch {
    return null;
  }
}

export async function updateAdminUserStatus(
  userId: string,
  status: 'active' | 'rejected',
): Promise<{ ok: true } | { ok: false; error: string }> {
  const { ok, data } = await postJson<{ ok?: boolean; error?: string }>(
    '/api/auth/admin/users/status',
    { userId, status },
  );
  if (!ok) {
    return { ok: false, error: data.error ?? 'Could not update account status.' };
  }
  return { ok: true };
}
