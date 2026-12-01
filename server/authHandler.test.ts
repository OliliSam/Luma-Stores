import fs from 'node:fs';
import type { IncomingMessage, ServerResponse } from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { Readable } from 'node:stream';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { handleAuthApiRequest } from './authHandler';

async function invokeAuth(options: {
  method: 'GET' | 'POST';
  url: string;
  body?: unknown;
  cookie?: string;
}): Promise<{
  status: number;
  headers: Record<string, string | string[]>;
  json: Record<string, unknown>;
  rawCookieHeader?: string;
}> {
  const chunks =
    options.body !== undefined ? [Buffer.from(JSON.stringify(options.body), 'utf8')] : [];
  const req = Readable.from(chunks) as unknown as IncomingMessage;
  req.method = options.method;
  req.url = options.url;
  req.headers = {
    host: 'localhost:5174',
    origin: 'http://localhost:5174',
    ...(options.cookie ? { cookie: options.cookie } : {}),
  };
  (req as unknown as { socket: { remoteAddress: string } }).socket = {
    remoteAddress: '127.0.0.1',
  };

  const headers: Record<string, string | string[]> = {};
  let rawBody = '';
  let statusCode = 200;

  const res = {
    get statusCode() {
      return statusCode;
    },
    set statusCode(code: number) {
      statusCode = code;
    },
    setHeader(name: string, value: string | string[]) {
      headers[name.toLowerCase()] = value;
    },
    end(chunk?: string | Buffer) {
      if (chunk) rawBody += chunk.toString();
    },
  } as unknown as ServerResponse;

  const handled = await handleAuthApiRequest(req, res);
  expect(handled).toBe(true);

  const setCookie = headers['set-cookie'];
  const firstCookie = Array.isArray(setCookie) ? setCookie[0] : setCookie;
  const cookiePair = firstCookie ? firstCookie.split(';')[0] : undefined;

  return {
    status: statusCode,
    headers,
    json: rawBody ? (JSON.parse(rawBody) as Record<string, unknown>) : {},
    rawCookieHeader: cookiePair,
  };
}

describe('Server RBAC Auth Handler', () => {
  let tmpDir = '';
  let origAdminEmail: string | undefined;
  let origAdminPassword: string | undefined;
  let cwdSpy: ReturnType<typeof vi.spyOn>;

  beforeAll(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'luma-auth-test-'));
    cwdSpy = vi.spyOn(process, 'cwd').mockReturnValue(tmpDir);
    origAdminEmail = process.env.LUMA_ADMIN_EMAIL;
    origAdminPassword = process.env.LUMA_ADMIN_PASSWORD;
    process.env.LUMA_ADMIN_EMAIL = 'admin-ops@lumastores.test';
    process.env.LUMA_ADMIN_PASSWORD = 'StrongAdminPassword!99';
  });

  afterAll(() => {
    cwdSpy.mockRestore();
    if (origAdminEmail === undefined) delete process.env.LUMA_ADMIN_EMAIL;
    else process.env.LUMA_ADMIN_EMAIL = origAdminEmail;
    if (origAdminPassword === undefined) delete process.env.LUMA_ADMIN_PASSWORD;
    else process.env.LUMA_ADMIN_PASSWORD = origAdminPassword;
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it('ignores forged role on buyer registration and enforces server-side RBAC', async () => {
    const regRes = await invokeAuth({
      method: 'POST',
      url: '/api/auth/buyer/register',
      body: {
        fullName: 'Ada Buyer',
        email: 'ada.buyer@example.com',
        phone: '+2348011112222',
        password: 'BuyerPassword123',
        role: 'admin',
      },
    });

    expect(regRes.status).toBe(201);
    const sessionObj = regRes.json.session as { role: string };
    expect(sessionObj.role).toBe('buyer');
    expect(String(regRes.headers['set-cookie'])).toContain('HttpOnly');

    // Buyer cannot log into Seller Portal
    const escalationRes = await invokeAuth({
      method: 'POST',
      url: '/api/auth/seller/login',
      body: {
        email: 'ada.buyer@example.com',
        password: 'BuyerPassword123',
      },
    });
    expect(escalationRes.status).toBe(403);
  });

  it('requires admin approval before an applicant seller can authenticate', async () => {
    const applyRes = await invokeAuth({
      method: 'POST',
      url: '/api/auth/seller/apply',
      body: {
        businessName: 'Ikeja ColdChain Ltd',
        contactName: 'Sadiq Bello',
        email: 'sadiq@ikejacold.ng',
        phone: '+2348099990000',
        hubCity: 'Lagos',
        cacNumber: 'RC-910221',
        password: 'MerchantPassword123',
      },
    });

    expect(applyRes.status).toBe(202);
    expect(applyRes.json.status).toBe('pending_admin_approval');
    expect(applyRes.headers['set-cookie']).toBeUndefined();

    const applicationId = String(applyRes.json.applicationId);

    // Applicant cannot log in prior to admin approval
    const blockedSellerLogin = await invokeAuth({
      method: 'POST',
      url: '/api/auth/seller/login',
      body: {
        email: 'sadiq@ikejacold.ng',
        password: 'MerchantPassword123',
      },
    });
    expect(blockedSellerLogin.status).toBe(403);

    // Admin authenticates via server-provisioned credentials and approves merchant
    const adminLogin = await invokeAuth({
      method: 'POST',
      url: '/api/auth/seller/login',
      body: {
        email: 'admin-ops@lumastores.test',
        password: 'StrongAdminPassword!99',
      },
    });
    expect(adminLogin.status).toBe(200);
    expect((adminLogin.json.session as { role: string }).role).toBe('admin');
    expect(adminLogin.rawCookieHeader).toBeTruthy();

    const approveRes = await invokeAuth({
      method: 'POST',
      url: '/api/auth/admin/review',
      cookie: adminLogin.rawCookieHeader,
      body: {
        applicationId,
        decision: 'approve',
      },
    });
    expect(approveRes.status).toBe(200);

    // Approved seller can now sign in and receives role === 'seller'
    const approvedLogin = await invokeAuth({
      method: 'POST',
      url: '/api/auth/seller/login',
      body: {
        email: 'sadiq@ikejacold.ng',
        password: 'MerchantPassword123',
      },
    });
    expect(approvedLogin.status).toBe(200);
    expect((approvedLogin.json.session as { role: string }).role).toBe('seller');
  });

  it('enforces admin-only login, overview redaction, and immediate session revocation on suspend', async () => {
    // Non-admin accounts must be rejected by /api/auth/admin/login
    const buyerAdminAttempt = await invokeAuth({
      method: 'POST',
      url: '/api/auth/admin/login',
      body: {
        email: 'ada.buyer@example.com',
        password: 'BuyerPassword123',
      },
    });
    expect(buyerAdminAttempt.status).toBe(403);

    const sellerAdminAttempt = await invokeAuth({
      method: 'POST',
      url: '/api/auth/admin/login',
      body: {
        email: 'sadiq@ikejacold.ng',
        password: 'MerchantPassword123',
      },
    });
    expect(sellerAdminAttempt.status).toBe(403);

    // Non-admin seller cannot access /api/auth/admin/overview
    const sellerLogin = await invokeAuth({
      method: 'POST',
      url: '/api/auth/seller/login',
      body: {
        email: 'sadiq@ikejacold.ng',
        password: 'MerchantPassword123',
      },
    });
    expect(sellerLogin.status).toBe(200);

    const forbiddenOverview = await invokeAuth({
      method: 'GET',
      url: '/api/auth/admin/overview',
      cookie: sellerLogin.rawCookieHeader,
    });
    expect(forbiddenOverview.status).toBe(403);

    // Admin authenticates directly via /api/auth/admin/login
    const adminLogin = await invokeAuth({
      method: 'POST',
      url: '/api/auth/admin/login',
      body: {
        email: 'admin-ops@lumastores.test',
        password: 'StrongAdminPassword!99',
      },
    });
    expect(adminLogin.status).toBe(200);
    expect((adminLogin.json.session as { role: string }).role).toBe('admin');

    const overviewRes = await invokeAuth({
      method: 'GET',
      url: '/api/auth/admin/overview',
      cookie: adminLogin.rawCookieHeader,
    });
    expect(overviewRes.status).toBe(200);
    const listedAccounts = overviewRes.json.accounts as Array<Record<string, unknown>>;
    expect(listedAccounts.length).toBeGreaterThanOrEqual(3);
    for (const acc of listedAccounts) {
      expect(acc.passwordHash).toBeUndefined();
      expect(acc.passwordSalt).toBeUndefined();
    }

    const sellerUser = listedAccounts.find((a) => a.email === 'sadiq@ikejacold.ng');
    expect(sellerUser).toBeDefined();

    // Admin suspends seller -> active seller session cookie is invalidated immediately
    const suspendRes = await invokeAuth({
      method: 'POST',
      url: '/api/auth/admin/users/status',
      cookie: adminLogin.rawCookieHeader,
      body: {
        userId: sellerUser?.id,
        status: 'rejected',
      },
    });
    expect(suspendRes.status).toBe(200);

    const revokedSessionRes = await invokeAuth({
      method: 'GET',
      url: '/api/auth/session',
      cookie: sellerLogin.rawCookieHeader,
    });
    expect(revokedSessionRes.status).toBe(200);
    expect(revokedSessionRes.json.authenticated).toBe(false);
    expect((revokedSessionRes.json.session as { role: string }).role).toBe('guest');
  });
});
