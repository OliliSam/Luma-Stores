import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { supabase } from './supabase.js';

type UserRole = 'buyer' | 'seller' | 'admin';
type AccountStatus = 'active' | 'pending_admin_approval' | 'rejected';

interface StoredAccount {
  id: string;
  name: string;
  email: string;
  phone: string;
  role: UserRole;
  status: AccountStatus;
  passwordSalt: string;
  passwordHash: string;
  businessName?: string;
  hubCity?: string;
  cacNumber?: string;
  createdAt: string;
}

const SESSION_COOKIE_NAME = 'luma_sid';
const SESSION_TTL_MS = 8 * 60 * 60 * 1000;
const MAX_BODY_BYTES = 16 * 1024;
const RATE_WINDOW_MS = 5 * 60 * 1000;
const RATE_MAX_ATTEMPTS = 20;
const rateBuckets = new Map<string, { count: number; resetAt: number }>();

function hashPassword(password: string, salt = crypto.randomBytes(16).toString('hex')) {
  return { salt, hash: crypto.scryptSync(password, salt, 64).toString('hex') };
}

function verifyPassword(password: string, salt: string, expectedHex: string): boolean {
  try {
    const derived = crypto.scryptSync(password, salt, 64);
    const expected = Buffer.from(expectedHex, 'hex');
    return derived.length === expected.length && crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

function loadEnvLocalOverrides(): Record<string, string> {
  const result: Record<string, string> = {};
  const envPath = path.resolve(process.cwd(), '.env.local');
  if (!fs.existsSync(envPath)) return result;
  try {
    for (const rawLine of fs.readFileSync(envPath, 'utf8').split(/\r?\n/)) {
      const line = rawLine.trim();
      if (!line || line.startsWith('#')) continue;
      const eq = line.indexOf('=');
      if (eq <= 0) continue;
      const key = line.slice(0, eq).trim();
      let value = line.slice(eq + 1).trim();
      if ((value.startsWith('"') && value.endsWith('"')) ||
          (value.startsWith("'") && value.endsWith("'"))) {
        value = value.slice(1, -1);
      }
      result[key] = value;
    }
  } catch {
    // Environment-file loading is best-effort; production uses Vercel environment variables.
  }
  return result;
}

function serverEnv(key: string): string | undefined {
  return process.env[key] ?? loadEnvLocalOverrides()[key];
}

function fromRow(row: any): StoredAccount {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    phone: row.phone ?? '',
    role: row.role,
    status: row.status,
    passwordSalt: row.password_salt,
    passwordHash: row.password_hash,
    businessName: row.business_name ?? undefined,
    hubCity: row.hub_city ?? undefined,
    cacNumber: row.cac_number ?? undefined,
    createdAt: row.created_at,
  };
}

function toRow(account: StoredAccount) {
  return {
    id: account.id,
    name: account.name,
    email: account.email,
    phone: account.phone,
    role: account.role,
    status: account.status,
    password_salt: account.passwordSalt,
    password_hash: account.passwordHash,
    business_name: account.businessName ?? null,
    hub_city: account.hubCity ?? null,
    cac_number: account.cacNumber ?? null,
    created_at: account.createdAt,
  };
}

async function ensureBootstrapAccounts(): Promise<void> {
  const localEnv = loadEnvLocalOverrides();
  const getEnv = (key: string) => process.env[key] ?? localEnv[key];
  const candidates: Array<{ email?: string; password?: string; role: UserRole; name: string }> = [
    {
      email: getEnv('LUMA_ADMIN_EMAIL'),
      password: getEnv('LUMA_ADMIN_PASSWORD'),
      role: 'admin',
      name: 'Store Operations Admin',
    },
    {
      email: getEnv('LUMA_SELLER_EMAIL'),
      password: getEnv('LUMA_SELLER_PASSWORD'),
      role: 'seller',
      name: 'Authorized Merchant',
    },
  ];

  for (const candidate of candidates) {
    if (!candidate.email || !candidate.password) continue;
    const email = candidate.email.trim().toLowerCase();
    if (!email) continue;
    const { data, error } = await supabase
      .from('luma_accounts')
      .select('id')
      .eq('email', email)
      .maybeSingle();
    if (error) throw error;
    if (data) continue;

    const { salt, hash } = hashPassword(candidate.password);
    const account: StoredAccount = {
      id: `usr-${candidate.role}-${crypto.randomUUID().slice(0, 8)}`,
      name: candidate.name,
      email,
      phone: '',
      role: candidate.role,
      status: 'active',
      passwordSalt: salt,
      passwordHash: hash,
      createdAt: new Date().toISOString(),
    };
    const { error: insertError } = await supabase
      .from('luma_accounts')
      .insert(toRow(account));
    // A concurrent request may have inserted the same unique email.
    if (insertError && insertError.code !== '23505') throw insertError;
  }
}

async function getAccountByEmail(email: string): Promise<StoredAccount | null> {
  const { data, error } = await supabase
    .from('luma_accounts')
    .select('*')
    .eq('email', email)
    .maybeSingle();
  if (error) throw error;
  return data ? fromRow(data) : null;
}

async function getAccountById(id: string): Promise<StoredAccount | null> {
  const { data, error } = await supabase
    .from('luma_accounts')
    .select('*')
    .eq('id', id)
    .maybeSingle();
  if (error) throw error;
  return data ? fromRow(data) : null;
}

async function getAllAccounts(): Promise<StoredAccount[]> {
  const { data, error } = await supabase
    .from('luma_accounts')
    .select('*')
    .order('created_at', { ascending: false });
  if (error) throw error;
  return (data ?? []).map(fromRow);
}

async function insertAccount(account: StoredAccount): Promise<void> {
  const { error } = await supabase.from('luma_accounts').insert(toRow(account));
  if (error) {
    if (error.code === '23505') {
      const duplicate = new Error('DUPLICATE_ACCOUNT');
      throw duplicate;
    }
    throw error;
  }
}

function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  if (!cookieHeader) return out;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const value = part.slice(idx + 1).trim();
    try {
      out[key] = decodeURIComponent(value);
    } catch {
      out[key] = value;
    }
  }
  return out;
}

function sendJson(
  res: ServerResponse,
  statusCode: number,
  body: unknown,
  extraHeaders: Record<string, string | string[]> = {},
): void {
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  for (const [key, value] of Object.entries(extraHeaders)) res.setHeader(key, value);
  res.end(JSON.stringify(body));
}

function readJsonBody(req: IncomingMessage): Promise<Record<string, unknown>> {
  const preParsed = (req as IncomingMessage & { body?: unknown }).body;
  if (typeof preParsed === 'object' && preParsed !== null && !Array.isArray(preParsed)) {
    return Promise.resolve(preParsed as Record<string, unknown>);
  }
  if (typeof preParsed === 'string') {
    try {
      const parsed: unknown = JSON.parse(preParsed);
      if (typeof parsed === 'object' && parsed !== null && !Array.isArray(parsed)) {
        return Promise.resolve(parsed as Record<string, unknown>);
      }
    } catch {
      return Promise.reject(new Error('INVALID_JSON'));
    }
  }

  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let total = 0;
    req.on('data', (chunk: Buffer) => {
      total += chunk.length;
      if (total > MAX_BODY_BYTES) {
        reject(new Error('PAYLOAD_TOO_LARGE'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      if (chunks.length === 0) return resolve({});
      try {
        const parsed: unknown = JSON.parse(Buffer.concat(chunks).toString('utf8'));
        if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
          reject(new Error('INVALID_JSON'));
          return;
        }
        resolve(parsed as Record<string, unknown>);
      } catch {
        reject(new Error('INVALID_JSON'));
      }
    });
    req.on('error', reject);
  });
}

function isSameOrigin(req: IncomingMessage): boolean {
  const hostHeader = req.headers['x-forwarded-host'] ?? req.headers.host;
  const host = Array.isArray(hostHeader) ? hostHeader[0] : hostHeader;
  const origin = req.headers.origin;
  if (!origin || !host) {
    const referer = req.headers.referer;
    if (referer && host) {
      try {
        return new URL(referer).host === host;
      } catch {
        return false;
      }
    }
    return process.env.NODE_ENV !== 'production' && process.env.VERCEL !== '1';
  }
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

function getClientIp(req: IncomingMessage): string {
  const forwarded = req.headers['x-vercel-forwarded-for'] ?? req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.length > 0) {
    return forwarded.split(',')[0].trim();
  }
  return req.socket?.remoteAddress ?? 'local';
}

function checkRateLimit(key: string): boolean {
  const now = Date.now();
  const bucket = rateBuckets.get(key);
  if (!bucket || now > bucket.resetAt) {
    rateBuckets.set(key, { count: 1, resetAt: now + RATE_WINDOW_MS });
    return true;
  }
  bucket.count += 1;
  return bucket.count <= RATE_MAX_ATTEMPTS;
}

function hashSessionToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

function isSecureRequest(req: IncomingMessage): boolean {
  return (
    process.env.VERCEL === '1' ||
    req.headers['x-forwarded-proto'] === 'https' ||
    Boolean((req.socket as { encrypted?: boolean } | undefined)?.encrypted)
  );
}

async function createSessionCookie(req: IncomingMessage, userId: string): Promise<string> {
  const token = crypto.randomBytes(32).toString('base64url');
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS).toISOString();
  const { error } = await supabase.from('luma_sessions').insert({
    token_hash: hashSessionToken(token),
    user_id: userId,
    expires_at: expiresAt,
  });
  if (error) throw error;

  const parts = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'HttpOnly',
    'SameSite=Lax',
    'Path=/',
    `Max-Age=${Math.floor(SESSION_TTL_MS / 1000)}`,
  ];
  if (isSecureRequest(req)) parts.push('Secure');
  return parts.join('; ');
}

function clearSessionCookie(req: IncomingMessage): string {
  const parts = [
    `${SESSION_COOKIE_NAME}=`,
    'HttpOnly',
    'SameSite=Lax',
    'Path=/',
    'Max-Age=0',
  ];
  if (isSecureRequest(req)) parts.push('Secure');
  return parts.join('; ');
}

async function deleteSession(token: string): Promise<void> {
  const { error } = await supabase
    .from('luma_sessions')
    .delete()
    .eq('token_hash', hashSessionToken(token));
  if (error) throw error;
}

async function revokeUserSessions(userId: string): Promise<void> {
  const { error } = await supabase.from('luma_sessions').delete().eq('user_id', userId);
  if (error) throw error;
}

async function getAuthenticatedAccount(req: IncomingMessage): Promise<StoredAccount | null> {
  const token = parseCookies(req.headers.cookie)[SESSION_COOKIE_NAME];
  if (!token) return null;

  const { data: session, error } = await supabase
    .from('luma_sessions')
    .select('user_id, expires_at')
    .eq('token_hash', hashSessionToken(token))
    .gt('expires_at', new Date().toISOString())
    .maybeSingle();
  if (error) throw error;
  if (!session) {
    // Remove an expired matching token if it exists.
    await deleteSession(token);
    return null;
  }

  const account = await getAccountById(session.user_id);
  if (!account || account.status !== 'active') {
    await deleteSession(token);
    return null;
  }
  return account;
}

function toPublicSession(account: StoredAccount | null) {
  if (!account) {
    return {
      userId: 'guest',
      name: 'Guest',
      email: '',
      role: 'guest' as const,
      signedInAt: '',
    };
  }
  return {
    userId: account.id,
    name: account.name,
    email: account.email,
    role: account.role,
    signedInAt: new Date().toISOString(),
  };
}

export async function handleAuthApiRequest(
  req: IncomingMessage,
  res: ServerResponse,
): Promise<boolean> {
  const url = (req.url ?? '').split('?')[0];
  if (!url.startsWith('/api/auth/')) return false;

  try {
    const method = (req.method ?? 'GET').toUpperCase();
    if (method !== 'GET' && !isSameOrigin(req)) {
      sendJson(res, 403, { error: 'Cross-origin request rejected.' });
      return true;
    }

    await ensureBootstrapAccounts();

    if (method === 'GET' && url === '/api/auth/session') {
      const account = await getAuthenticatedAccount(req);
      sendJson(res, 200, {
        authenticated: Boolean(account),
        session: toPublicSession(account),
      });
      return true;
    }

    if (method === 'POST' && url === '/api/auth/logout') {
      const token = parseCookies(req.headers.cookie)[SESSION_COOKIE_NAME];
      if (token) await deleteSession(token);
      sendJson(
        res,
        200,
        { ok: true, session: toPublicSession(null) },
        { 'Set-Cookie': clearSessionCookie(req) },
      );
      return true;
    }

    const clientIp = getClientIp(req);

    if (method === 'POST' && url === '/api/auth/buyer/register') {
      if (!checkRateLimit(`reg:${clientIp}`)) {
        sendJson(res, 429, { error: 'Too many requests. Please wait a few minutes.' });
        return true;
      }

      let body: Record<string, unknown>;
      try {
        body = await readJsonBody(req);
      } catch {
        sendJson(res, 400, { error: 'Invalid request payload.' });
        return true;
      }

      const fullName = typeof body.fullName === 'string' ? body.fullName.trim().slice(0, 120) : '';
      const email = typeof body.email === 'string' ? body.email.trim().toLowerCase().slice(0, 160) : '';
      const phone = typeof body.phone === 'string' ? body.phone.trim().slice(0, 40) : '';
      const password = typeof body.password === 'string' ? body.password : '';

      if (!fullName || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        sendJson(res, 400, { error: 'Enter your full name and a valid email address.' });
        return true;
      }
      if (password.length < 8 || password.length > 128) {
        sendJson(res, 400, { error: 'Password must be between 8 and 128 characters.' });
        return true;
      }

      const { salt, hash } = hashPassword(password);
      const newAccount: StoredAccount = {
        id: `usr-buyer-${crypto.randomUUID().slice(0, 8)}`,
        name: fullName,
        email,
        phone,
        role: 'buyer',
        status: 'active',
        passwordSalt: salt,
        passwordHash: hash,
        createdAt: new Date().toISOString(),
      };
      try {
        await insertAccount(newAccount);
      } catch (error) {
        if (error instanceof Error && error.message === 'DUPLICATE_ACCOUNT') {
          sendJson(res, 409, { error: 'An account with this email already exists.' });
          return true;
        }
        throw error;
      }

      const cookie = await createSessionCookie(req, newAccount.id);
      sendJson(
        res,
        201,
        { authenticated: true, session: toPublicSession(newAccount) },
        { 'Set-Cookie': cookie },
      );
      return true;
    }

    if (
      method === 'POST' &&
      (url === '/api/auth/buyer/login' ||
        url === '/api/auth/seller/login' ||
        url === '/api/auth/admin/login')
    ) {
      let body: Record<string, unknown>;
      try {
        body = await readJsonBody(req);
      } catch {
        sendJson(res, 400, { error: 'Invalid request payload.' });
        return true;
      }

      const email = typeof body.email === 'string' ? body.email.trim().toLowerCase().slice(0, 160) : '';
      const password = typeof body.password === 'string' ? body.password : '';
      if (!email || password.length === 0 || password.length > 128) {
        sendJson(res, 401, { error: 'Invalid email or password.' });
        return true;
      }
      if (!checkRateLimit(`login:${clientIp}:${email}`)) {
        sendJson(res, 429, { error: 'Too many login attempts. Please try again shortly.' });
        return true;
      }

      const account = await getAccountByEmail(email);
      if (!account || !verifyPassword(password, account.passwordSalt, account.passwordHash)) {
        sendJson(res, 401, { error: 'Invalid email or password.' });
        return true;
      }
      if (account.status === 'pending_admin_approval') {
        sendJson(res, 403, {
          error: 'Your merchant application is pending Store Operations approval.',
        });
        return true;
      }
      if (account.status !== 'active') {
        sendJson(res, 403, { error: 'This account is not active.' });
        return true;
      }

      const isAdminEndpoint = url === '/api/auth/admin/login';
      const isSellerEndpoint = url === '/api/auth/seller/login';
      if (isAdminEndpoint && account.role !== 'admin') {
        sendJson(res, 403, { error: 'Store Operations Admin authorization is required.' });
        return true;
      }
      if (isSellerEndpoint && account.role !== 'seller' && account.role !== 'admin') {
        sendJson(res, 403, { error: 'This account does not have Seller Portal authorization.' });
        return true;
      }
      if (!isAdminEndpoint && !isSellerEndpoint && account.role !== 'buyer' && account.role !== 'admin') {
        sendJson(res, 403, {
          error: 'Please sign in through the Seller Portal with your merchant account.',
        });
        return true;
      }

      const cookie = await createSessionCookie(req, account.id);
      sendJson(
        res,
        200,
        { authenticated: true, session: toPublicSession(account) },
        { 'Set-Cookie': cookie },
      );
      return true;
    }

    if (method === 'POST' && url === '/api/auth/seller/apply') {
      if (!checkRateLimit(`apply:${clientIp}`)) {
        sendJson(res, 429, { error: 'Too many applications submitted. Try again later.' });
        return true;
      }

      let body: Record<string, unknown>;
      try {
        body = await readJsonBody(req);
      } catch {
        sendJson(res, 400, { error: 'Invalid application payload.' });
        return true;
      }

      const businessName = typeof body.businessName === 'string' ? body.businessName.trim().slice(0, 120) : '';
      const contactName = typeof body.contactName === 'string' ? body.contactName.trim().slice(0, 120) : '';
      const email = typeof body.email === 'string' ? body.email.trim().toLowerCase().slice(0, 160) : '';
      const phone = typeof body.phone === 'string' ? body.phone.trim().slice(0, 40) : '';
      const hubCity = typeof body.hubCity === 'string' ? body.hubCity.trim().slice(0, 80) : '';
      const cacNumber = typeof body.cacNumber === 'string' ? body.cacNumber.trim().slice(0, 40) : '';
      const password = typeof body.password === 'string' ? body.password : '';

      if (!businessName || !contactName || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !phone) {
        sendJson(res, 400, {
          error: 'Business name, contact name, valid work email, and phone are required.',
        });
        return true;
      }
      if (password.length < 8 || password.length > 128) {
        sendJson(res, 400, { error: 'Choose a password of at least 8 characters for future login.' });
        return true;
      }

      const { salt, hash } = hashPassword(password);
      const application: StoredAccount = {
        id: `APP-${crypto.randomBytes(3).toString('hex').toUpperCase()}`,
        name: contactName,
        email,
        phone,
        role: 'seller',
        status: 'pending_admin_approval',
        passwordSalt: salt,
        passwordHash: hash,
        businessName,
        hubCity,
        cacNumber,
        createdAt: new Date().toISOString(),
      };
      try {
        await insertAccount(application);
      } catch (error) {
        if (error instanceof Error && error.message === 'DUPLICATE_ACCOUNT') {
          sendJson(res, 409, {
            error: 'An account or pending application already exists for this email.',
          });
          return true;
        }
        throw error;
      }

      sendJson(res, 202, {
        accepted: true,
        applicationId: application.id,
        status: 'pending_admin_approval',
        message:
          'Application received. Store Operations will review and approve your merchant credentials before Seller Portal access is enabled.',
      });
      return true;
    }

    if (method === 'GET' && url === '/api/auth/admin/applications') {
      const actor = await getAuthenticatedAccount(req);
      if (!actor) {
        sendJson(res, 401, { error: 'Authentication required.' });
        return true;
      }
      if (actor.role !== 'admin') {
        sendJson(res, 403, { error: 'Admin permission required.' });
        return true;
      }

      const accounts = await getAllAccounts();
      const applications = accounts
        .filter((account) => account.role === 'seller' && account.status !== 'active')
        .map((account) => ({
          id: account.id,
          contactName: account.name,
          email: account.email,
          phone: account.phone,
          businessName: account.businessName ?? '',
          hubCity: account.hubCity ?? '',
          cacNumber: account.cacNumber ?? '',
          status: account.status,
          createdAt: account.createdAt,
        }));
      sendJson(res, 200, { applications });
      return true;
    }

    if (method === 'POST' && url === '/api/auth/admin/review') {
      const actor = await getAuthenticatedAccount(req);
      if (!actor) {
        sendJson(res, 401, { error: 'Authentication required.' });
        return true;
      }
      if (actor.role !== 'admin') {
        sendJson(res, 403, { error: 'Admin permission required.' });
        return true;
      }

      let body: Record<string, unknown>;
      try {
        body = await readJsonBody(req);
      } catch {
        sendJson(res, 400, { error: 'Invalid request payload.' });
        return true;
      }

      const applicationId = typeof body.applicationId === 'string' ? body.applicationId : '';
      const decision =
        body.decision === 'approve' ? 'active' :
        body.decision === 'reject' ? 'rejected' : null;
      if (!applicationId || !decision) {
        sendJson(res, 400, { error: 'applicationId and decision (approve|reject) are required.' });
        return true;
      }

      const target = await getAccountById(applicationId);
      if (!target || target.role !== 'seller') {
        sendJson(res, 404, { error: 'Application not found.' });
        return true;
      }

      const { error } = await supabase
        .from('luma_accounts')
        .update({ status: decision })
        .eq('id', applicationId);
      if (error) throw error;
      if (decision === 'rejected') await revokeUserSessions(target.id);
      sendJson(res, 200, { ok: true, id: target.id, status: decision });
      return true;
    }

    if (method === 'GET' && url === '/api/auth/admin/overview') {
      const actor = await getAuthenticatedAccount(req);
      if (!actor) {
        sendJson(res, 401, { error: 'Authentication required.' });
        return true;
      }
      if (actor.role !== 'admin') {
        sendJson(res, 403, { error: 'Admin permission required.' });
        return true;
      }

      const [allAccounts, sessionsResult] = await Promise.all([
        getAllAccounts(),
        supabase
          .from('luma_sessions')
          .select('token_hash', { count: 'exact', head: true })
          .gt('expires_at', new Date().toISOString()),
      ]);
      if (sessionsResult.error) throw sessionsResult.error;

      const accounts = allAccounts.map((account) => ({
        id: account.id,
        name: account.name,
        email: account.email,
        phone: account.phone,
        role: account.role,
        status: account.status,
        businessName: account.businessName ?? '',
        hubCity: account.hubCity ?? '',
        cacNumber: account.cacNumber ?? '',
        createdAt: account.createdAt,
      }));
      const stats = {
        totalAccounts: accounts.length,
        activeBuyers: accounts.filter((account) => account.role === 'buyer' && account.status === 'active').length,
        activeSellers: accounts.filter((account) => account.role === 'seller' && account.status === 'active').length,
        pendingSellers: accounts.filter((account) => account.role === 'seller' && account.status === 'pending_admin_approval').length,
        rejectedAccounts: accounts.filter((account) => account.status === 'rejected').length,
        adminCount: accounts.filter((account) => account.role === 'admin' && account.status === 'active').length,
        activeSessionsCount: sessionsResult.count ?? 0,
      };
      sendJson(res, 200, { accounts, stats });
      return true;
    }

    if (method === 'POST' && url === '/api/auth/admin/users/status') {
      const actor = await getAuthenticatedAccount(req);
      if (!actor) {
        sendJson(res, 401, { error: 'Authentication required.' });
        return true;
      }
      if (actor.role !== 'admin') {
        sendJson(res, 403, { error: 'Admin permission required.' });
        return true;
      }

      let body: Record<string, unknown>;
      try {
        body = await readJsonBody(req);
      } catch {
        sendJson(res, 400, { error: 'Invalid request payload.' });
        return true;
      }

      const userId = typeof body.userId === 'string' ? body.userId : '';
      const nextStatus =
        body.status === 'active' ? 'active' :
        body.status === 'rejected' ? 'rejected' : null;
      if (!userId || !nextStatus) {
        sendJson(res, 400, { error: 'userId and status (active|rejected) are required.' });
        return true;
      }

      const target = await getAccountById(userId);
      if (!target) {
        sendJson(res, 404, { error: 'Account not found.' });
        return true;
      }
      if (target.id === actor.id) {
        sendJson(res, 400, { error: 'Admins cannot suspend their own active session account.' });
        return true;
      }
      if (target.role === 'admin') {
        sendJson(res, 403, { error: 'Admin accounts cannot be suspended from the directory UI.' });
        return true;
      }

      const { error } = await supabase
        .from('luma_accounts')
        .update({ status: nextStatus })
        .eq('id', userId);
      if (error) throw error;
      if (nextStatus === 'rejected') await revokeUserSessions(userId);
      sendJson(res, 200, { ok: true, id: userId, status: nextStatus });
      return true;
    }

    sendJson(res, 404, { error: 'Auth endpoint not found.' });
    return true;
  } catch (error) {
    // Log server-side details for diagnosis; never expose database credentials or internals.
    console.error('Auth API error:', error);
    if (!res.headersSent) {
      sendJson(res, 500, { error: 'Authentication service temporarily unavailable.' });
    }
    return true;
  }
}
