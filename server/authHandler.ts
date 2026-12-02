import crypto from 'node:crypto';
import fs from 'node:fs';
import type { IncomingMessage, ServerResponse } from 'node:http';
import os from 'node:os';
import path from 'node:path';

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

interface SessionRecord {
  userId: string;
  expiresAt: number;
}

interface PersistedAuthDb {
  accounts: StoredAccount[];
}

const SESSION_COOKIE_NAME = 'luma_sid';
const SESSION_TTL_MS = 8 * 60 * 60 * 1000; // 8 hours
const MAX_BODY_BYTES = 16 * 1024;
const RATE_WINDOW_MS = 5 * 60 * 1000;
const RATE_MAX_ATTEMPTS = 20;

const sessions = new Map<string, SessionRecord>();
const rateBuckets = new Map<string, { count: number; resetAt: number }>();

function hashPassword(password: string, salt = crypto.randomBytes(16).toString('hex')): {
  salt: string;
  hash: string;
} {
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return { salt, hash: derived };
}

function verifyPassword(password: string, salt: string, expectedHex: string): boolean {
  try {
    const derived = crypto.scryptSync(password, salt, 64);
    const expected = Buffer.from(expectedHex, 'hex');
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

function getStorePath(): string {
  if (process.env.VERCEL === '1') {
    return path.join(os.tmpdir(), '.luma-auth-store.json');
  }
  return path.resolve(process.cwd(), '.luma-auth-store.json');
}

function loadEnvLocalOverrides(): Record<string, string> {
  const result: Record<string, string> = {};
  const envPath = path.resolve(process.cwd(), '.env.local');
  if (!fs.existsSync(envPath)) return result;
  try {
    const content = fs.readFileSync(envPath, 'utf8');
    for (const rawLine of content.split(/\r?\n/)) {
      const line = rawLine.trim();
      if (!line || line.startsWith('#')) continue;
      const eq = line.indexOf('=');
      if (eq <= 0) continue;
      const key = line.slice(0, eq).trim();
      let val = line.slice(eq + 1).trim();
      if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
        val = val.slice(1, -1);
      }
      result[key] = val;
    }
  } catch {
    // Ignore unreadable .env.local
  }
  return result;
}

function readAuthDb(): PersistedAuthDb {
  const storePath = getStorePath();
  let accounts: StoredAccount[] = [];
  if (fs.existsSync(storePath)) {
    try {
      const raw = JSON.parse(fs.readFileSync(storePath, 'utf8')) as Partial<PersistedAuthDb>;
      if (Array.isArray(raw.accounts)) {
        accounts = raw.accounts;
      }
    } catch {
      accounts = [];
    }
  }

  // Optional server-only bootstrap from process.env / .env.local (never VITE_* client env)
  const localEnv = loadEnvLocalOverrides();
  const getServerEnv = (k: string) => process.env[k] ?? localEnv[k];

  const ensureBootstrapAccount = (
    email: string | undefined,
    password: string | undefined,
    role: UserRole,
    name: string,
  ) => {
    if (!email || !password) return;
    const normEmail = email.trim().toLowerCase();
    if (!normEmail || accounts.some((a) => a.email === normEmail)) return;
    const { salt, hash } = hashPassword(password);
    accounts.push({
      id: `usr-${role}-${crypto.randomUUID().slice(0, 8)}`,
      name,
      email: normEmail,
      phone: '',
      role,
      status: 'active',
      passwordSalt: salt,
      passwordHash: hash,
      createdAt: new Date().toISOString(),
    });
  };

  ensureBootstrapAccount(
    getServerEnv('LUMA_ADMIN_EMAIL'),
    getServerEnv('LUMA_ADMIN_PASSWORD'),
    'admin',
    'Store Operations Admin',
  );
  ensureBootstrapAccount(
    getServerEnv('LUMA_SELLER_EMAIL'),
    getServerEnv('LUMA_SELLER_PASSWORD'),
    'seller',
    'Authorized Merchant',
  );

  return { accounts };
}

function writeAuthDb(db: PersistedAuthDb): void {
  fs.writeFileSync(getStorePath(), JSON.stringify(db, null, 2), 'utf8');
}

function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  if (!cookieHeader) return out;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const k = part.slice(0, idx).trim();
    const v = part.slice(idx + 1).trim();
    out[k] = decodeURIComponent(v);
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
  for (const [k, v] of Object.entries(extraHeaders)) {
    res.setHeader(k, v);
  }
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
      if (chunks.length === 0) {
        resolve({});
        return;
      }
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
  const origin = req.headers.origin;
  const host = req.headers.host;
  if (!origin || !host) return true;
  try {
    const parsedOrigin = new URL(origin);
    return parsedOrigin.host === host;
  } catch {
    return false;
  }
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

function createSessionCookie(req: IncomingMessage, userId: string): string {
  const token = crypto.randomBytes(32).toString('base64url');
  sessions.set(token, { userId, expiresAt: Date.now() + SESSION_TTL_MS });
  const isHttps =
    req.headers['x-forwarded-proto'] === 'https' ||
    Boolean((req.socket as { encrypted?: boolean }).encrypted);
  const parts = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'HttpOnly',
    'SameSite=Lax',
    'Path=/',
    `Max-Age=${Math.floor(SESSION_TTL_MS / 1000)}`,
  ];
  if (isHttps) parts.push('Secure');
  return parts.join('; ');
}

function clearSessionCookie(): string {
  return `${SESSION_COOKIE_NAME}=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0`;
}

function revokeUserSessions(userId: string): void {
  for (const [token, sess] of sessions.entries()) {
    if (sess.userId === userId) {
      sessions.delete(token);
    }
  }
}

function getAuthenticatedAccount(req: IncomingMessage, db: PersistedAuthDb): StoredAccount | null {
  const cookies = parseCookies(req.headers.cookie);
  const token = cookies[SESSION_COOKIE_NAME];
  if (!token) return null;
  const sess = sessions.get(token);
  if (!sess) return null;
  if (Date.now() > sess.expiresAt) {
    sessions.delete(token);
    return null;
  }
  const account = db.accounts.find((a) => a.id === sess.userId && a.status === 'active');
  return account ?? null;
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

  const method = (req.method ?? 'GET').toUpperCase();
  if (method !== 'GET' && !isSameOrigin(req)) {
    sendJson(res, 403, { error: 'Cross-origin request rejected.' });
    return true;
  }

  const db = readAuthDb();

  if (method === 'GET' && url === '/api/auth/session') {
    const account = getAuthenticatedAccount(req, db);
    sendJson(res, 200, {
      authenticated: Boolean(account),
      session: toPublicSession(account),
    });
    return true;
  }

  if (method === 'POST' && url === '/api/auth/logout') {
    const cookies = parseCookies(req.headers.cookie);
    const token = cookies[SESSION_COOKIE_NAME];
    if (token) sessions.delete(token);
    sendJson(
      res,
      200,
      { ok: true, session: toPublicSession(null) },
      { 'Set-Cookie': clearSessionCookie() },
    );
    return true;
  }

  const clientIp = req.socket.remoteAddress ?? 'local';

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
    if (db.accounts.some((a) => a.email === email)) {
      sendJson(res, 409, { error: 'An account with this email already exists.' });
      return true;
    }

    // Strict least-privilege: buyer registration ALWAYS creates role='buyer', ignoring any client role field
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
    db.accounts.push(newAccount);
    writeAuthDb(db);

    const cookie = createSessionCookie(req, newAccount.id);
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

    if (!checkRateLimit(`login:${clientIp}:${email}`)) {
      sendJson(res, 429, { error: 'Too many login attempts. Please try again shortly.' });
      return true;
    }

    const account = db.accounts.find((a) => a.email === email);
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
      sendJson(res, 403, {
        error: 'Store Operations Admin authorization is required.',
      });
      return true;
    }

    if (isSellerEndpoint && account.role !== 'seller' && account.role !== 'admin') {
      sendJson(res, 403, {
        error: 'This account does not have Seller Portal authorization.',
      });
      return true;
    }

    if (!isAdminEndpoint && !isSellerEndpoint && account.role !== 'buyer' && account.role !== 'admin') {
      sendJson(res, 403, {
        error: 'Please sign in through the Seller Portal with your merchant account.',
      });
      return true;
    }

    const cookie = createSessionCookie(req, account.id);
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

    const businessName =
      typeof body.businessName === 'string' ? body.businessName.trim().slice(0, 120) : '';
    const contactName =
      typeof body.contactName === 'string' ? body.contactName.trim().slice(0, 120) : '';
    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase().slice(0, 160) : '';
    const phone = typeof body.phone === 'string' ? body.phone.trim().slice(0, 40) : '';
    const hubCity = typeof body.hubCity === 'string' ? body.hubCity.trim().slice(0, 80) : '';
    const cacNumber =
      typeof body.cacNumber === 'string' ? body.cacNumber.trim().slice(0, 40) : '';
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
    if (db.accounts.some((a) => a.email === email)) {
      sendJson(res, 409, {
        error: 'An account or pending application already exists for this email.',
      });
      return true;
    }

    // Never issue a session cookie or active seller role on application
    const { salt, hash } = hashPassword(password);
    const applicationId = `APP-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    db.accounts.push({
      id: applicationId,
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
    });
    writeAuthDb(db);

    sendJson(res, 202, {
      accepted: true,
      applicationId,
      status: 'pending_admin_approval',
      message:
        'Application received. Store Operations will review and approve your merchant credentials before Seller Portal access is enabled.',
    });
    return true;
  }

  // Admin-only Merchant Application Review endpoints
  if (method === 'GET' && url === '/api/auth/admin/applications') {
    const actor = getAuthenticatedAccount(req, db);
    if (!actor) {
      sendJson(res, 401, { error: 'Authentication required.' });
      return true;
    }
    if (actor.role !== 'admin') {
      sendJson(res, 403, { error: 'Admin permission required.' });
      return true;
    }
    const applications = db.accounts
      .filter((a) => a.role === 'seller' && a.status !== 'active')
      .map((a) => ({
        id: a.id,
        contactName: a.name,
        email: a.email,
        phone: a.phone,
        businessName: a.businessName ?? '',
        hubCity: a.hubCity ?? '',
        cacNumber: a.cacNumber ?? '',
        status: a.status,
        createdAt: a.createdAt,
      }));
    sendJson(res, 200, { applications });
    return true;
  }

  if (method === 'POST' && url === '/api/auth/admin/review') {
    const actor = getAuthenticatedAccount(req, db);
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
    const decision = body.decision === 'approve' ? 'active' : body.decision === 'reject' ? 'rejected' : null;
    if (!applicationId || !decision) {
      sendJson(res, 400, { error: 'applicationId and decision (approve|reject) are required.' });
      return true;
    }

    const target = db.accounts.find((a) => a.id === applicationId && a.role === 'seller');
    if (!target) {
      sendJson(res, 404, { error: 'Application not found.' });
      return true;
    }

    target.status = decision;
    if (decision === 'rejected') {
      revokeUserSessions(target.id);
    }
    writeAuthDb(db);
    sendJson(res, 200, { ok: true, id: target.id, status: target.status });
    return true;
  }

  // Admin-only full user directory & platform overview
  if (method === 'GET' && url === '/api/auth/admin/overview') {
    const actor = getAuthenticatedAccount(req, db);
    if (!actor) {
      sendJson(res, 401, { error: 'Authentication required.' });
      return true;
    }
    if (actor.role !== 'admin') {
      sendJson(res, 403, { error: 'Admin permission required.' });
      return true;
    }

    const now = Date.now();
    for (const [token, sess] of sessions.entries()) {
      if (now > sess.expiresAt) sessions.delete(token);
    }

    const accounts = db.accounts.map((a) => ({
      id: a.id,
      name: a.name,
      email: a.email,
      phone: a.phone,
      role: a.role,
      status: a.status,
      businessName: a.businessName ?? '',
      hubCity: a.hubCity ?? '',
      cacNumber: a.cacNumber ?? '',
      createdAt: a.createdAt,
    }));

    const stats = {
      totalAccounts: accounts.length,
      activeBuyers: accounts.filter((a) => a.role === 'buyer' && a.status === 'active').length,
      activeSellers: accounts.filter((a) => a.role === 'seller' && a.status === 'active').length,
      pendingSellers: accounts.filter(
        (a) => a.role === 'seller' && a.status === 'pending_admin_approval',
      ).length,
      rejectedAccounts: accounts.filter((a) => a.status === 'rejected').length,
      adminCount: accounts.filter((a) => a.role === 'admin' && a.status === 'active').length,
      activeSessionsCount: sessions.size,
    };

    sendJson(res, 200, { accounts, stats });
    return true;
  }

  // Admin-only user status control (activate / suspend non-admin accounts)
  if (method === 'POST' && url === '/api/auth/admin/users/status') {
    const actor = getAuthenticatedAccount(req, db);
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
      body.status === 'active' ? 'active' : body.status === 'rejected' ? 'rejected' : null;
    if (!userId || !nextStatus) {
      sendJson(res, 400, { error: 'userId and status (active|rejected) are required.' });
      return true;
    }

    const target = db.accounts.find((a) => a.id === userId);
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

    target.status = nextStatus;
    if (nextStatus === 'rejected') {
      revokeUserSessions(target.id);
    }
    writeAuthDb(db);
    sendJson(res, 200, { ok: true, id: target.id, status: target.status });
    return true;
  }

  sendJson(res, 404, { error: 'Auth endpoint not found.' });
  return true;
}
