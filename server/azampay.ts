import type express from 'express';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const DATA_DIR = path.resolve(ROOT_DIR, '.data');
const LEDGER_FILE = path.join(DATA_DIR, 'azampay-transactions.json');

const ADMIN_EMAIL = 'aljumahbindaaud@gmail.com';

const AZAMPAY_PROVIDER_MAP: Record<string, 'Mpesa' | 'Tigo' | 'Airtel' | 'Halopesa' | 'Azampesa'> = {
  mpesa: 'Mpesa',
  tigopesa: 'Tigo',
  airtelmoney: 'Airtel',
  halopesa: 'Halopesa',
  azampesa: 'Azampesa',
};

const AZAMPAY_BANK_MAP: Record<string, 'CRDB' | 'NMB'> = {
  crdb: 'CRDB',
  'crdb bank': 'CRDB',
  nmb: 'NMB',
  'nmb bank': 'NMB',
};

const AZAMPAY_ENDPOINTS = {
  sandbox: {
    auth: 'https://authenticator-sandbox.azampay.co.tz/AppRegistration/GenerateToken',
    mnoCheckout: 'https://sandbox.azampay.co.tz/azampay/mno/checkout',
    bankCheckout: 'https://sandbox.azampay.co.tz/azampay/bank/checkout',
    partners: 'https://sandbox.azampay.co.tz/api/v1/Checkout/GetPaymentPartners',
    transactionStatus: 'https://sandbox.azampay.co.tz/api/v1/Checkout/GetTransactionStatus',
  },
  production: {
    auth: 'https://authenticator.azampay.co.tz/AppRegistration/GenerateToken',
    mnoCheckout: 'https://checkout.azampay.co.tz/azampay/mno/checkout',
    bankCheckout: 'https://checkout.azampay.co.tz/azampay/bank/checkout',
    partners: 'https://checkout.azampay.co.tz/api/v1/Checkout/GetPaymentPartners',
    transactionStatus: 'https://checkout.azampay.co.tz/api/v1/Checkout/GetTransactionStatus',
  },
} as const;

export interface AzamPayEnvConfig {
  env: 'sandbox' | 'production';
  appName: string;
  clientId: string;
  clientSecret: string;
  apiKey: string;
  callbackSecret: string;
  missingKeys: string[];
  configured: boolean;
}

export interface TransactionEvent {
  at: string;
  source: 'initiate' | 'webhook' | 'reconcile';
  status: 'pending' | 'paid' | 'failed';
  note: string;
}

export interface PaymentTxRecord {
  externalId: string;
  orderCode: string;
  ownerUid: string;
  channel: 'mno' | 'bank';
  amount: number;
  currency: 'TZS';
  provider: string;
  maskedAccount: string;
  status: 'pending' | 'paid' | 'failed';
  transactionId?: string;
  message?: string;
  createdAt: number;
  updatedAt: number;
  events: TransactionEvent[];
}

interface VerifiedCaller {
  uid: string;
  email: string;
  emailVerified: boolean;
  isAdmin: boolean;
}

const MAX_TX_RECORDS = 1000;
const TX_TTL_MS = 30 * 24 * 60 * 60 * 1000;
const RATE_WINDOW_MS = 60_000;
const RATE_MAX_INITIATIONS = 20;

const paymentTransactions = new Map<string, PaymentTxRecord>();
const rateBuckets = new Map<string, { count: number; resetAt: number }>();
let cachedToken: { token: string; expiresAt: number; env: string } | null = null;

function getAzamPayConfig(): AzamPayEnvConfig {
  const env: 'sandbox' | 'production' =
    process.env.AZAMPAY_ENV?.toLowerCase() === 'production' ? 'production' : 'sandbox';
  const appName = (process.env.AZAMPAY_APP_NAME || '').trim();
  const clientId = (process.env.AZAMPAY_CLIENT_ID || '').trim();
  const clientSecret = (process.env.AZAMPAY_CLIENT_SECRET || '').trim();
  const apiKey = (process.env.AZAMPAY_API_KEY || '').trim();
  const callbackSecret = (process.env.AZAMPAY_CALLBACK_SECRET || '').trim();

  const missingKeys: string[] = [];
  if (!appName) missingKeys.push('AZAMPAY_APP_NAME');
  if (!clientId) missingKeys.push('AZAMPAY_CLIENT_ID');
  if (!clientSecret) missingKeys.push('AZAMPAY_CLIENT_SECRET');

  return {
    env,
    appName,
    clientId,
    clientSecret,
    apiKey,
    callbackSecret,
    missingKeys,
    configured: missingKeys.length === 0,
  };
}

function loadFirebaseWebApiKey(): string {
  try {
    const cfgPath = path.resolve(ROOT_DIR, 'firebase-applet-config.json');
    const raw = JSON.parse(fs.readFileSync(cfgPath, 'utf8')) as { apiKey?: string };
    return typeof raw.apiKey === 'string' ? raw.apiKey : '';
  } catch {
    return '';
  }
}

const FIREBASE_WEB_API_KEY = loadFirebaseWebApiKey();

function loadLedgerFromDisk() {
  try {
    if (!fs.existsSync(LEDGER_FILE)) return;
    const raw = JSON.parse(fs.readFileSync(LEDGER_FILE, 'utf8')) as PaymentTxRecord[];
    if (!Array.isArray(raw)) return;
    const now = Date.now();
    for (const tx of raw) {
      if (tx && typeof tx.externalId === 'string' && now - Number(tx.createdAt || 0) <= TX_TTL_MS) {
        paymentTransactions.set(tx.externalId, {
          ...tx,
          events: Array.isArray(tx.events) ? tx.events.slice(-20) : [],
        });
      }
    }
  } catch (err) {
    console.warn('AzamPay ledger load skipped:', err instanceof Error ? err.message : String(err));
  }
}

function persistLedgerToDisk() {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    const items = Array.from(paymentTransactions.values()).slice(-MAX_TX_RECORDS);
    const tmpPath = `${LEDGER_FILE}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(items, null, 2), { mode: 0o600 });
    fs.renameSync(tmpPath, LEDGER_FILE);
  } catch (err) {
    console.warn('AzamPay ledger persist warning:', err instanceof Error ? err.message : String(err));
  }
}

function pruneTransactions() {
  const now = Date.now();
  for (const [key, tx] of paymentTransactions.entries()) {
    if (now - tx.createdAt > TX_TTL_MS) {
      paymentTransactions.delete(key);
    }
  }
  while (paymentTransactions.size > MAX_TX_RECORDS) {
    const oldestKey = paymentTransactions.keys().next().value;
    if (!oldestKey) break;
    paymentTransactions.delete(oldestKey);
  }
}

function checkRateLimit(uid: string): boolean {
  const now = Date.now();
  const bucket = rateBuckets.get(uid);
  if (!bucket || now > bucket.resetAt) {
    rateBuckets.set(uid, { count: 1, resetAt: now + RATE_WINDOW_MS });
    return true;
  }
  if (bucket.count >= RATE_MAX_INITIATIONS) {
    return false;
  }
  bucket.count += 1;
  return true;
}

function maskPhone(msisdn: string): string {
  if (msisdn.length < 9) return '***';
  return `+${msisdn.slice(0, 6)}***${msisdn.slice(-3)}`;
}

function maskAccountNumber(acct: string): string {
  const clean = acct.replace(/\s+/g, '');
  if (clean.length <= 4) return `****${clean}`;
  return `••••${clean.slice(-4)}`;
}

function normalizeTzMsisdn(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const digits = raw.replace(/\D/g, '');
  if (digits.startsWith('255') && digits.length === 12 && /^255[67]\d{8}$/.test(digits)) return digits;
  if (digits.startsWith('0') && digits.length === 10 && /^0[67]\d{8}$/.test(digits)) {
    return `255${digits.slice(1)}`;
  }
  if (digits.length === 9 && /^[67]\d{8}$/.test(digits)) {
    return `255${digits}`;
  }
  return null;
}

function safeEqualSecret(expected: string, provided: string): boolean {
  if (!expected || !provided) return false;
  const a = Buffer.from(expected, 'utf8');
  const b = Buffer.from(provided, 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function parseError(error: unknown): { status: number; message: string } {
  if (error instanceof Error) {
    const withStatus = error as Error & { status?: number };
    const status =
      typeof withStatus.status === 'number' && withStatus.status >= 400 && withStatus.status < 600
        ? withStatus.status
        : 502;
    return { status, message: error.message || 'AzamPay request failed.' };
  }
  return { status: 500, message: 'Unexpected payment gateway error.' };
}

export async function verifyFirebaseCaller(req: express.Request): Promise<VerifiedCaller | null> {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  const idToken = header.slice('Bearer '.length).trim();
  if (!idToken || !FIREBASE_WEB_API_KEY) return null;

  try {
    const res = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(FIREBASE_WEB_API_KEY)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
        signal: AbortSignal.timeout(8_000),
      }
    );
    if (!res.ok) return null;
    const data = (await res.json().catch(() => ({}))) as {
      users?: Array<{ localId?: string; email?: string; emailVerified?: boolean }>;
    };
    const u = data.users?.[0];
    if (!u?.localId || !u.emailVerified) return null;
    const email = (u.email || '').toLowerCase();
    return {
      uid: u.localId,
      email,
      emailVerified: Boolean(u.emailVerified),
      isAdmin: email === ADMIN_EMAIL.toLowerCase(),
    };
  } catch {
    return null;
  }
}

async function fetchAzamToken(cfg: AzamPayEnvConfig, forceRefresh = false): Promise<string> {
  const now = Date.now();
  if (!forceRefresh && cachedToken && cachedToken.env === cfg.env && cachedToken.expiresAt > now + 60_000) {
    return cachedToken.token;
  }

  const res = await fetch(AZAMPAY_ENDPOINTS[cfg.env].auth, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify({
      appName: cfg.appName,
      clientId: cfg.clientId,
      clientSecret: cfg.clientSecret,
    }),
    signal: AbortSignal.timeout(15_000),
  });

  const data = (await res.json().catch(() => ({}))) as {
    message?: string;
    data?: { accessToken?: string; expire?: string };
  };

  const token = data?.data?.accessToken;
  if (!res.ok || !token) {
    const err = new Error(data?.message || `AzamPay authentication failed (HTTP ${res.status}).`) as Error & {
      status?: number;
    };
    err.status = res.status >= 400 && res.status < 600 ? res.status : 502;
    throw err;
  }

  const parsedExpiry = data?.data?.expire ? Date.parse(data.data.expire) : NaN;
  const expiresAt = Number.isFinite(parsedExpiry) ? parsedExpiry : now + 50 * 60_000;
  cachedToken = { token, expiresAt, env: cfg.env };
  return token;
}

async function azamAuthorizedFetch(
  cfg: AzamPayEnvConfig,
  url: string,
  options: { method: 'GET' | 'POST'; body?: unknown; timeoutMs?: number }
): Promise<{ status: number; ok: boolean; data: Record<string, unknown> }> {
  const runOnce = async (forceRefresh: boolean) => {
    const token = await fetchAzamToken(cfg, forceRefresh);
    const headers: Record<string, string> = {
      Accept: 'application/json',
      Authorization: `Bearer ${token}`,
    };
    if (options.method === 'POST') {
      headers['Content-Type'] = 'application/json';
    }
    if (cfg.apiKey) {
      headers['X-API-KEY'] = cfg.apiKey;
    }

    const res = await fetch(url, {
      method: options.method,
      headers,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
      signal: AbortSignal.timeout(options.timeoutMs ?? 20_000),
    });
    const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
    return { status: res.status, ok: res.ok, data };
  };

  const first = await runOnce(false);
  if (first.status === 401) {
    return runOnce(true);
  }
  return first;
}

function recordTx(tx: PaymentTxRecord) {
  pruneTransactions();
  paymentTransactions.set(tx.externalId, tx);
  persistLedgerToDisk();
}

export function registerAzamPayRoutes(app: express.Express) {
  loadLedgerFromDisk();

  // Public non-secret gateway readiness check
  app.get('/api/payments/config', (_req, res) => {
    const cfg = getAzamPayConfig();
    res.json({
      configured: cfg.configured,
      provider: 'azampay',
      environment: cfg.env,
      supportedMnoMethods: Object.keys(AZAMPAY_PROVIDER_MAP),
      supportedBanks: ['CRDB', 'NMB'],
      missingKeys: cfg.missingKeys,
      callbackConfigured: Boolean(cfg.callbackSecret),
      callbackPath: '/api/payments/azampay/callback',
      endpoints: {
        mnoCheckout: '/api/payments/azampay/initiate',
        bankCheckout: '/api/payments/azampay/bank-checkout',
        partners: '/api/payments/azampay/partners',
        status: '/api/payments/azampay/status/:externalId',
        callback: '/api/payments/azampay/callback',
        adminLedger: '/api/payments/azampay/transactions',
      },
    });
  });

  // Live enabled payment partners from AzamPay
  app.get('/api/payments/azampay/partners', async (req, res) => {
    const caller = await verifyFirebaseCaller(req);
    if (!caller) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }

    const cfg = getAzamPayConfig();
    if (!cfg.configured) {
      res.status(503).json({
        code: 'GATEWAY_NOT_CONFIGURED',
        error: `Add ${cfg.missingKeys.join(', ')} in Settings → Secrets to query live AzamPay partners.`,
        missingKeys: cfg.missingKeys,
      });
      return;
    }

    try {
      const result = await azamAuthorizedFetch(cfg, AZAMPAY_ENDPOINTS[cfg.env].partners, {
        method: 'GET',
        timeoutMs: 12_000,
      });
      if (!result.ok) {
        res.status(result.status >= 400 ? result.status : 502).json({
          error: String(result.data.message || 'Could not retrieve AzamPay payment partners.'),
        });
        return;
      }
      res.json({
        environment: cfg.env,
        partners: Array.isArray(result.data.data) ? result.data.data : result.data,
      });
    } catch (error) {
      const { status, message } = parseError(error);
      console.error('AzamPay partners error:', message);
      res.status(status).json({ error: message });
    }
  });

  // Real AzamPay MNO Checkout (Vodacom M-Pesa, Mixx by Yas, Airtel Money, Halopesa, AzamPesa)
  app.post('/api/payments/azampay/initiate', async (req, res) => {
    try {
      const caller = await verifyFirebaseCaller(req);
      if (!caller) {
        res.status(401).json({ error: 'Please sign in with a verified Google account to initiate payment.' });
        return;
      }
      if (!checkRateLimit(caller.uid)) {
        res.status(429).json({ error: 'Too many payment requests. Please wait a minute and try again.' });
        return;
      }

      const cfg = getAzamPayConfig();
      if (!cfg.configured) {
        res.status(503).json({
          code: 'GATEWAY_NOT_CONFIGURED',
          error: `Live AzamPay backend is awaiting credentials. Add ${cfg.missingKeys.join(', ')} in Settings → Secrets to trigger real carrier USSD/SIM PIN prompts.`,
          missingKeys: cfg.missingKeys,
        });
        return;
      }

      const { phone, amount, paymentMethod, orderCode } = req.body ?? {};
      const msisdn = normalizeTzMsisdn(phone);
      if (!msisdn) {
        res.status(400).json({ error: 'Enter a valid Tanzanian mobile number (e.g., 0754 123 456 or +255754123456).' });
        return;
      }

      const numericAmount = Number(amount);
      if (!Number.isFinite(numericAmount) || numericAmount < 100 || numericAmount > 500_000_000) {
        res.status(400).json({ error: 'Amount must be between 100 and 500,000,000 TZS.' });
        return;
      }
      const roundedAmount = Math.round(numericAmount);

      const providerKey = typeof paymentMethod === 'string' ? paymentMethod.toLowerCase() : '';
      const azamProvider = AZAMPAY_PROVIDER_MAP[providerKey];
      if (!azamProvider) {
        res.status(400).json({ error: 'Selected payment method does not support AzamPay MNO push checkout.' });
        return;
      }

      const cleanOrderCode =
        typeof orderCode === 'string' && /^[A-Z0-9-]{4,40}$/.test(orderCode.toUpperCase())
          ? orderCode.toUpperCase()
          : `ORD-${Date.now().toString(36).toUpperCase()}`;

      const externalId = `${cleanOrderCode}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`.slice(0, 64);

      const result = await azamAuthorizedFetch(cfg, AZAMPAY_ENDPOINTS[cfg.env].mnoCheckout, {
        method: 'POST',
        body: {
          accountNumber: msisdn,
          amount: String(roundedAmount),
          currency: 'TZS',
          provider: azamProvider,
          externalId,
        },
      });

      if (!result.ok || result.data.success === false) {
        res.status(result.status >= 400 ? result.status : 502).json({
          error: String(result.data.message || `AzamPay rejected the checkout request (HTTP ${result.status}).`),
        });
        return;
      }

      const now = Date.now();
      const txMessage = String(
        result.data.message || 'USSD push prompt dispatched. Please confirm with your PIN on your phone.'
      );
      const txId =
        typeof result.data.transactionId === 'string' ? result.data.transactionId.slice(0, 80) : undefined;

      recordTx({
        externalId,
        orderCode: cleanOrderCode,
        ownerUid: caller.uid,
        channel: 'mno',
        amount: roundedAmount,
        currency: 'TZS',
        provider: azamProvider,
        maskedAccount: maskPhone(msisdn),
        status: 'pending',
        transactionId: txId,
        message: txMessage,
        createdAt: now,
        updatedAt: now,
        events: [
          {
            at: new Date(now).toISOString(),
            source: 'initiate',
            status: 'pending',
            note: `MNO checkout initiated via ${azamProvider} (${cfg.env})`,
          },
        ],
      });

      res.status(202).json({
        externalId,
        transactionId: txId,
        status: 'pending',
        provider: azamProvider,
        environment: cfg.env,
        message: txMessage,
      });
    } catch (error) {
      const { status, message } = parseError(error);
      console.error('AzamPay MNO initiate error:', message);
      res.status(status).json({ error: message });
    }
  });

  // Real AzamPay Bank Checkout (CRDB / NMB OTP Checkout — OTP is never stored or logged)
  app.post('/api/payments/azampay/bank-checkout', async (req, res) => {
    try {
      const caller = await verifyFirebaseCaller(req);
      if (!caller) {
        res.status(401).json({ error: 'Please sign in with a verified Google account.' });
        return;
      }
      if (!checkRateLimit(caller.uid)) {
        res.status(429).json({ error: 'Too many payment requests. Please wait a minute and try again.' });
        return;
      }

      const cfg = getAzamPayConfig();
      if (!cfg.configured) {
        res.status(503).json({
          code: 'GATEWAY_NOT_CONFIGURED',
          error: `Live AzamPay bank checkout requires ${cfg.missingKeys.join(', ')} in Settings → Secrets.`,
          missingKeys: cfg.missingKeys,
        });
        return;
      }

      const { bankName, accountNumber, mobileNumber, otp, amount, orderCode, merchantName } = req.body ?? {};
      const bankProvider = AZAMPAY_BANK_MAP[String(bankName || '').trim().toLowerCase()];
      if (!bankProvider) {
        res.status(400).json({ error: 'AzamPay bank checkout supports CRDB and NMB.' });
        return;
      }

      const cleanAccount = String(accountNumber || '').replace(/\D/g, '');
      if (cleanAccount.length < 6 || cleanAccount.length > 24) {
        res.status(400).json({ error: 'Enter a valid CRDB or NMB bank account number.' });
        return;
      }

      const msisdn = normalizeTzMsisdn(mobileNumber);
      if (!msisdn) {
        res.status(400).json({ error: 'Enter the Tanzanian phone number linked to your bank account.' });
        return;
      }

      const cleanOtp = String(otp || '').replace(/\D/g, '');
      if (cleanOtp.length < 4 || cleanOtp.length > 10) {
        res.status(400).json({ error: 'Enter the valid OTP code generated from your bank mobile app/USSD.' });
        return;
      }

      const numericAmount = Number(amount);
      if (!Number.isFinite(numericAmount) || numericAmount < 100 || numericAmount > 500_000_000) {
        res.status(400).json({ error: 'Amount must be between 100 and 500,000,000 TZS.' });
        return;
      }
      const roundedAmount = Math.round(numericAmount);

      const cleanOrderCode =
        typeof orderCode === 'string' && /^[A-Z0-9-]{4,40}$/.test(orderCode.toUpperCase())
          ? orderCode.toUpperCase()
          : `ORD-${Date.now().toString(36).toUpperCase()}`;

      const externalId = `${cleanOrderCode}-BNK-${crypto.randomBytes(2).toString('hex').toUpperCase()}`.slice(0, 64);

      const result = await azamAuthorizedFetch(cfg, AZAMPAY_ENDPOINTS[cfg.env].bankCheckout, {
        method: 'POST',
        body: {
          amount: String(roundedAmount),
          currencyCode: 'TZS',
          merchantAccountNumber: cleanAccount,
          merchantMobileNumber: msisdn,
          merchantName: typeof merchantName === 'string' && merchantName.trim() ? merchantName.trim().slice(0, 80) : 'ALJUMAHTZ MOBILES',
          otp: cleanOtp,
          provider: bankProvider,
          referenceId: externalId,
        },
      });

      if (!result.ok || result.data.success === false) {
        res.status(result.status >= 400 ? result.status : 502).json({
          error: String(result.data.message || `${bankProvider} bank checkout was rejected.`),
        });
        return;
      }

      const now = Date.now();
      const txMessage = String(result.data.message || `${bankProvider} payment initiated. Awaiting final confirmation.`);
      const propObj = (result.data.properties || {}) as Record<string, unknown>;
      const txId =
        typeof propObj.ReferenceID === 'string'
          ? propObj.ReferenceID.slice(0, 80)
          : typeof result.data.transactionId === 'string'
            ? result.data.transactionId.slice(0, 80)
            : undefined;

      recordTx({
        externalId,
        orderCode: cleanOrderCode,
        ownerUid: caller.uid,
        channel: 'bank',
        amount: roundedAmount,
        currency: 'TZS',
        provider: bankProvider,
        maskedAccount: `${bankProvider} ${maskAccountNumber(cleanAccount)}`,
        status: 'pending',
        transactionId: txId,
        message: txMessage,
        createdAt: now,
        updatedAt: now,
        events: [
          {
            at: new Date(now).toISOString(),
            source: 'initiate',
            status: 'pending',
            note: `Bank OTP checkout initiated via ${bankProvider} (${cfg.env})`,
          },
        ],
      });

      res.status(202).json({
        externalId,
        transactionId: txId,
        status: 'pending',
        provider: bankProvider,
        environment: cfg.env,
        message: txMessage,
      });
    } catch (error) {
      const { status, message } = parseError(error);
      console.error('AzamPay bank checkout error:', message);
      res.status(status).json({ error: message });
    }
  });

  // Real idempotent AzamPay Webhook / Callback endpoint (fail-closed)
  app.post('/api/payments/azampay/callback', (req, res) => {
    const cfg = getAzamPayConfig();
    if (!cfg.callbackSecret) {
      res.status(503).json({ error: 'AZAMPAY_CALLBACK_SECRET is not configured on this server.' });
      return;
    }

    const providedSecret =
      (typeof req.headers['x-callback-secret'] === 'string' && req.headers['x-callback-secret']) ||
      (typeof req.headers.authorization === 'string' && req.headers.authorization.startsWith('Bearer ')
        ? req.headers.authorization.slice('Bearer '.length).trim()
        : '') ||
      (typeof req.query.token === 'string' ? req.query.token : '');

    if (!safeEqualSecret(cfg.callbackSecret, providedSecret)) {
      res.status(401).json({ error: 'Unauthorized callback signature.' });
      return;
    }

    const body = (req.body ?? {}) as Record<string, unknown>;
    const externalId = String(
      body.externalId ?? body.externalreference ?? body.utilityref ?? body.referenceId ?? ''
    )
      .trim()
      .toUpperCase();

    if (!externalId || !/^[A-Z0-9-]{4,64}$/.test(externalId)) {
      res.status(400).json({ error: 'Invalid externalId in callback payload.' });
      return;
    }

    const tx = paymentTransactions.get(externalId);
    if (!tx) {
      res.status(404).json({ error: 'Unknown transaction reference.' });
      return;
    }

    if (body.amount !== undefined) {
      const callbackAmount = Number(body.amount);
      if (Number.isFinite(callbackAmount) && Math.round(callbackAmount) !== tx.amount) {
        res.status(400).json({ error: 'Callback amount does not match initiated transaction.' });
        return;
      }
    }

    // Never downgrade an already-paid transaction via late/duplicate webhooks
    if (tx.status === 'paid') {
      res.json({ ok: true, externalId, status: tx.status, idempotent: true });
      return;
    }

    const rawStatus = String(body.transactionstatus ?? body.status ?? '').trim().toLowerCase();
    let nextStatus: PaymentTxRecord['status'] = tx.status;
    if (['success', 'successful', 'completed', 'paid'].includes(rawStatus)) {
      nextStatus = 'paid';
      tx.message = String(body.message || 'Payment confirmed by operator webhook.');
    } else if (['failed', 'cancelled', 'canceled', 'rejected', 'expired'].includes(rawStatus)) {
      nextStatus = 'failed';
      tx.message = String(body.message || 'Payment was declined or cancelled on your phone.');
    }

    const ref = body.reference ?? body.transid ?? body.azampayReference ?? body.pgReferenceId;
    if (typeof ref === 'string' && ref.trim()) {
      tx.transactionId = ref.trim().slice(0, 80);
    }

    const now = Date.now();
    tx.status = nextStatus;
    tx.updatedAt = now;
    tx.events = [
      ...tx.events.slice(-19),
      {
        at: new Date(now).toISOString(),
        source: 'webhook',
        status: nextStatus,
        note: tx.message || `Webhook status: ${rawStatus || 'unknown'}`,
      },
    ];
    recordTx(tx);

    res.json({ ok: true, externalId, status: tx.status });
  });

  // Owner or Admin transaction status check with optional live AzamPay reconciliation
  app.get('/api/payments/azampay/status/:externalId', async (req, res) => {
    const caller = await verifyFirebaseCaller(req);
    if (!caller) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }

    const externalId = String(req.params.externalId || '').trim().toUpperCase();
    if (!/^[A-Z0-9-]{4,64}$/.test(externalId)) {
      res.status(400).json({ error: 'Invalid transaction reference.' });
      return;
    }

    const tx = paymentTransactions.get(externalId);
    if (!tx || (tx.ownerUid !== caller.uid && !caller.isAdmin)) {
      res.status(404).json({ error: 'Transaction not found.' });
      return;
    }

    const shouldReconcile = req.query.reconcile === '1' && tx.status === 'pending' && Boolean(tx.transactionId);
    if (shouldReconcile) {
      const cfg = getAzamPayConfig();
      if (cfg.configured) {
        try {
          const url = new URL(AZAMPAY_ENDPOINTS[cfg.env].transactionStatus);
          url.searchParams.set('pgReferenceId', tx.transactionId || tx.externalId);
          url.searchParams.set('bankName', tx.provider);
          const check = await azamAuthorizedFetch(cfg, url.toString(), { method: 'GET', timeoutMs: 10_000 });
          const rawStatus = String(
            (check.data.data as Record<string, unknown> | undefined)?.transactionStatus ??
              check.data.transactionStatus ??
              check.data.status ??
              ''
          )
            .trim()
            .toLowerCase();

          if (['success', 'successful', 'completed', 'paid'].includes(rawStatus)) {
            tx.status = 'paid';
            tx.message = 'Confirmed via AzamPay status reconciliation.';
            tx.updatedAt = Date.now();
            tx.events = [
              ...tx.events.slice(-19),
              {
                at: new Date(tx.updatedAt).toISOString(),
                source: 'reconcile',
                status: 'paid',
                note: tx.message,
              },
            ];
            recordTx(tx);
          } else if (['failed', 'cancelled', 'rejected'].includes(rawStatus)) {
            tx.status = 'failed';
            tx.message = 'Declined or cancelled (confirmed via AzamPay status check).';
            tx.updatedAt = Date.now();
            tx.events = [
              ...tx.events.slice(-19),
              {
                at: new Date(tx.updatedAt).toISOString(),
                source: 'reconcile',
                status: 'failed',
                note: tx.message,
              },
            ];
            recordTx(tx);
          }
        } catch (err) {
          console.warn('AzamPay reconcile warning:', err instanceof Error ? err.message : String(err));
        }
      }
    }

    res.json({
      externalId: tx.externalId,
      status: tx.status,
      transactionId: tx.transactionId,
      message: tx.message,
      updatedAt: new Date(tx.updatedAt).toISOString(),
    });
  });

  // Admin-only backend transaction ledger & webhook audit log
  app.get('/api/payments/azampay/transactions', async (req, res) => {
    const caller = await verifyFirebaseCaller(req);
    if (!caller) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    if (!caller.isAdmin) {
      res.status(403).json({ error: 'Admin access required.' });
      return;
    }

    const cfg = getAzamPayConfig();
    const list = Array.from(paymentTransactions.values())
      .sort((a, b) => b.updatedAt - a.updatedAt)
      .slice(0, 100)
      .map((tx) => ({
        externalId: tx.externalId,
        orderCode: tx.orderCode,
        channel: tx.channel,
        provider: tx.provider,
        amount: tx.amount,
        currency: tx.currency,
        maskedAccount: tx.maskedAccount,
        status: tx.status,
        transactionId: tx.transactionId,
        message: tx.message,
        createdAt: new Date(tx.createdAt).toISOString(),
        updatedAt: new Date(tx.updatedAt).toISOString(),
        events: tx.events,
      }));

    res.json({
      configured: cfg.configured,
      environment: cfg.env,
      callbackConfigured: Boolean(cfg.callbackSecret),
      missingKeys: cfg.missingKeys,
      totalCount: paymentTransactions.size,
      transactions: list,
    });
  });
}
