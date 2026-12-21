import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

interface VercelRequestLike {
  method?: string;
  headers?: Record<string, string | string[] | undefined>;
  body?: unknown;
  socket?: { remoteAddress?: string };
  ip?: string;
}

interface VercelResponseLike {
  setHeader?: (name: string, value: string) => void;
  status: (code: number) => VercelResponseLike;
  json: (data: unknown) => void;
}

interface FirebaseRestConfig {
  projectId: string;
  apiKey: string;
  databaseId: string;
}

interface AppletConfigFile {
  projectId?: string;
  apiKey?: string;
  firestoreDatabaseId?: string;
}

type FirestoreValue =
  | { nullValue: null }
  | { booleanValue: boolean }
  | { integerValue: string }
  | { doubleValue: number }
  | { stringValue: string }
  | { arrayValue: { values?: FirestoreValue[] } }
  | { mapValue: { fields?: Record<string, FirestoreValue> } };

const ANGGOTA_COLLECTION = 'anggota';
const MEMBER_ACCOUNTS_COLLECTION = 'memberAccounts';
const MEMBER_CREDENTIALS_COLLECTION = 'memberCredentials';
const USERS_COLLECTION = 'authUsers';
const PENGATURAN_COLLECTION = 'pengaturan';

const rateLimitBuckets = new Map<string, { count: number; resetAt: number }>();

function readEnv(value?: string): string {
  return typeof value === 'string' ? value.trim() : '';
}

function getHeader(req: VercelRequestLike, name: string): string | undefined {
  const headers = req.headers ?? {};
  const value = headers[name.toLowerCase()];
  if (typeof value === 'string') return value;
  if (Array.isArray(value)) return value[0];
  return undefined;
}

function getClientIp(req: VercelRequestLike): string {
  const forwarded = getHeader(req, 'x-forwarded-for');
  if (forwarded && forwarded.trim()) {
    return forwarded.split(',')[0].trim();
  }
  return req.ip || req.socket?.remoteAddress || 'unknown';
}

function checkRateLimit(key: string, maxRequests: number, windowMs: number): boolean {
  const now = Date.now();
  const entry = rateLimitBuckets.get(key);
  if (!entry || now > entry.resetAt) {
    rateLimitBuckets.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (entry.count >= maxRequests) {
    return false;
  }
  entry.count += 1;
  return true;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) && email.length <= 120;
}

function isValidUsername(username: string): boolean {
  return /^[a-zA-Z0-9._-]{3,40}$/.test(username);
}

function loadAppletConfigFallback(): AppletConfigFile | null {
  try {
    const configPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
    if (fs.existsSync(configPath)) {
      return JSON.parse(fs.readFileSync(configPath, 'utf8')) as AppletConfigFile;
    }
  } catch {
    // Ignore missing local applet config on Vercel
  }
  return null;
}

function resolveFirebaseConfig(): FirebaseRestConfig {
  const envApiKey =
    readEnv(process.env.FIREBASE_API_KEY) || readEnv(process.env.VITE_FIREBASE_API_KEY);
  const envProjectId =
    readEnv(process.env.FIREBASE_PROJECT_ID) || readEnv(process.env.VITE_FIREBASE_PROJECT_ID);
  const envDatabaseId =
    readEnv(process.env.FIREBASE_DATABASE_ID) || readEnv(process.env.VITE_FIREBASE_DATABASE_ID);

  const fallback = envApiKey && envProjectId ? null : loadAppletConfigFallback();
  const projectId = envProjectId || readEnv(fallback?.projectId);
  const apiKey = envApiKey || readEnv(fallback?.apiKey);
  const databaseId = envDatabaseId
    ? envDatabaseId
    : envApiKey && envProjectId && envProjectId !== readEnv(fallback?.projectId)
      ? '(default)'
      : readEnv(fallback?.firestoreDatabaseId) || '(default)';

  return { projectId, apiKey, databaseId };
}

function buildDocBaseUrl(cfg: FirebaseRestConfig): string {
  return `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(cfg.projectId)}/databases/${encodeURIComponent(cfg.databaseId)}/documents`;
}

function toFirestoreValue(val: unknown): FirestoreValue | undefined {
  if (val === undefined) return undefined;
  if (val === null) return { nullValue: null };
  if (typeof val === 'boolean') return { booleanValue: val };
  if (typeof val === 'number') {
    if (!Number.isFinite(val)) return undefined;
    return Number.isInteger(val) ? { integerValue: String(val) } : { doubleValue: val };
  }
  if (typeof val === 'string') {
    if (val.length > 850_000) return undefined;
    return { stringValue: val };
  }
  if (Array.isArray(val)) {
    const values: FirestoreValue[] = [];
    for (const item of val) {
      const encoded = toFirestoreValue(item);
      if (encoded !== undefined) values.push(encoded);
    }
    return { arrayValue: { values } };
  }
  if (typeof val === 'object') {
    return { mapValue: { fields: toFirestoreFields(val as Record<string, unknown>) } };
  }
  return undefined;
}

function toFirestoreFields(obj: Record<string, unknown>): Record<string, FirestoreValue> {
  const fields: Record<string, FirestoreValue> = {};
  for (const [k, v] of Object.entries(obj)) {
    const encoded = toFirestoreValue(v);
    if (encoded !== undefined) {
      fields[k] = encoded;
    }
  }
  return fields;
}

function fromFirestoreValue(val: unknown): unknown {
  if (!val || typeof val !== 'object') return undefined;
  const v = val as Record<string, unknown>;
  if ('nullValue' in v) return null;
  if ('booleanValue' in v) return Boolean(v.booleanValue);
  if ('integerValue' in v) return Number(v.integerValue);
  if ('doubleValue' in v) return Number(v.doubleValue);
  if ('stringValue' in v) return String(v.stringValue);
  if ('timestampValue' in v) return String(v.timestampValue);
  if ('arrayValue' in v) {
    const arr = (v.arrayValue as { values?: unknown[] } | undefined)?.values;
    return Array.isArray(arr) ? arr.map((item) => fromFirestoreValue(item)) : [];
  }
  if ('mapValue' in v) {
    const fields = (v.mapValue as { fields?: Record<string, unknown> } | undefined)?.fields;
    return fields ? fromFirestoreFields(fields) : {};
  }
  return undefined;
}

function fromFirestoreFields(fields: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(fields)) {
    const decoded = fromFirestoreValue(v);
    if (decoded !== undefined) out[k] = decoded;
  }
  return out;
}

async function fetchWithTimeout(url: string, init: RequestInit, timeoutMs = 8000): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

function withKey(url: string, apiKey: string): string {
  if (!apiKey) return url;
  const sep = url.includes('?') ? '&' : '?';
  return `${url}${sep}key=${encodeURIComponent(apiKey)}`;
}

async function fsGetDoc(
  cfg: FirebaseRestConfig,
  collectionName: string,
  docId: string
): Promise<Record<string, unknown> | null> {
  const url = withKey(
    `${buildDocBaseUrl(cfg)}/${encodeURIComponent(collectionName)}/${encodeURIComponent(docId)}`,
    cfg.apiKey
  );
  const res = await fetchWithTimeout(url, { method: 'GET' }, 4500);
  if (res.status === 404) return null;
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`Firestore GET ${collectionName}/${docId} failed (${res.status}): ${text.slice(0, 180)}`);
  }
  const json = (await res.json()) as { fields?: Record<string, unknown> };
  return json.fields ? fromFirestoreFields(json.fields) : {};
}

async function fsSetDoc(
  cfg: FirebaseRestConfig,
  collectionName: string,
  docId: string,
  data: Record<string, unknown>
): Promise<void> {
  const url = withKey(
    `${buildDocBaseUrl(cfg)}/${encodeURIComponent(collectionName)}/${encodeURIComponent(docId)}`,
    cfg.apiKey
  );
  const res = await fetchWithTimeout(
    url,
    {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ fields: toFirestoreFields(data) }),
    },
    8000
  );
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    const err = new Error(
      res.status === 403
        ? `Akses tulis Firestore ditolak (HTTP 403) pada koleksi ${collectionName}. Periksa Firestore Rules.`
        : `Gagal menyimpan ke Firestore (${collectionName}, HTTP ${res.status}): ${text.slice(0, 180)}`
    );
    throw err;
  }
}

async function fsQueryEq(
  cfg: FirebaseRestConfig,
  collectionName: string,
  fieldPath: string,
  value: string,
  limitCount = 1
): Promise<Array<Record<string, unknown>>> {
  const url = withKey(`${buildDocBaseUrl(cfg)}:runQuery`, cfg.apiKey);
  const res = await fetchWithTimeout(
    url,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        structuredQuery: {
          from: [{ collectionId: collectionName }],
          where: {
            fieldFilter: {
              field: { fieldPath },
              op: 'EQUAL',
              value: { stringValue: value },
            },
          },
          limit: limitCount,
        },
      }),
    },
    4500
  );
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`Firestore query ${collectionName}.${fieldPath} failed (${res.status}): ${text.slice(0, 180)}`);
  }
  const rows = (await res.json()) as Array<{ document?: { fields?: Record<string, unknown> } }>;
  const docs: Array<Record<string, unknown>> = [];
  if (Array.isArray(rows)) {
    for (const row of rows) {
      if (row?.document?.fields) {
        docs.push(fromFirestoreFields(row.document.fields));
      }
    }
  }
  return docs;
}

function resolveSafeAppOrigin(req: VercelRequestLike, candidateOrigin?: unknown): string {
  const forwardedHost = getHeader(req, 'x-forwarded-host')?.split(',')[0]?.trim();
  const directHost = getHeader(req, 'host')?.trim();
  const requestHost = forwardedHost || directHost || '';
  const forwardedProto = getHeader(req, 'x-forwarded-proto')?.split(',')[0]?.trim().toLowerCase();
  const isLocalHost =
    requestHost.startsWith('localhost') || requestHost.startsWith('127.0.0.1');
  const proto =
    forwardedProto === 'http' || forwardedProto === 'https'
      ? forwardedProto
      : isLocalHost
        ? 'http'
        : 'https';

  const requestOrigin = requestHost ? `${proto}://${requestHost}` : '';

  if (typeof candidateOrigin === 'string' && candidateOrigin.trim()) {
    try {
      const parsed = new URL(candidateOrigin.trim());
      if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
        if (!requestHost || parsed.host.toLowerCase() === requestHost.toLowerCase()) {
          return parsed.origin;
        }
      }
    } catch {
      // Ignore invalid candidate origin
    }
  }

  return requestOrigin || 'https://sipram.app';
}

function resolveMemberLoginUrl(req: VercelRequestLike, candidateOrigin?: unknown): string {
  const envLoginUrl = readEnv(process.env.APP_LOGIN_URL);
  if (envLoginUrl) {
    try {
      const parsed = new URL(envLoginUrl);
      if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
        return parsed.toString();
      }
    } catch {
      // Ignore malformed APP_LOGIN_URL and fall back
    }
  }
  return `${resolveSafeAppOrigin(req, candidateOrigin)}/?app=anggota`;
}

function generateSecureMemberPassword(): string {
  const upper = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  const lower = 'abcdefghjkmnpqrstuvwxyz';
  const digits = '23456789';
  const all = upper + lower + digits;

  const chars: string[] = [
    upper[crypto.randomInt(0, upper.length)],
    upper[crypto.randomInt(0, upper.length)],
    lower[crypto.randomInt(0, lower.length)],
    lower[crypto.randomInt(0, lower.length)],
    digits[crypto.randomInt(0, digits.length)],
    digits[crypto.randomInt(0, digits.length)],
  ];
  while (chars.length < 10) {
    chars.push(all[crypto.randomInt(0, all.length)]);
  }
  for (let i = chars.length - 1; i > 0; i -= 1) {
    const j = crypto.randomInt(0, i + 1);
    const tmp = chars[i];
    chars[i] = chars[j];
    chars[j] = tmp;
  }
  return chars.join('');
}

function hashPasswordScrypt(password: string, saltHex: string): string {
  return crypto.scryptSync(password, saltHex, 64).toString('hex');
}

async function isUsernameTakenAnywhere(
  cfg: FirebaseRestConfig,
  usernameLower: string
): Promise<boolean> {
  const [staff, memberCred, memberAcc] = await Promise.all([
    fsQueryEq(cfg, USERS_COLLECTION, 'usernameLower', usernameLower, 1).catch(() => []),
    fsQueryEq(cfg, MEMBER_CREDENTIALS_COLLECTION, 'usernameLower', usernameLower, 1).catch(() => []),
    fsQueryEq(cfg, MEMBER_ACCOUNTS_COLLECTION, 'username', usernameLower, 1).catch(() => []),
  ]);
  return staff.length > 0 || memberCred.length > 0 || memberAcc.length > 0;
}

async function generateUniqueUsername(
  cfg: FirebaseRestConfig,
  nama: string,
  emailLower: string
): Promise<string> {
  const tokens = nama
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  let base = tokens.slice(0, 2).join('.');
  if (!base) {
    base = emailLower.split('@')[0]?.replace(/[^a-z0-9._-]/g, '') || 'anggota';
  }
  base = base.replace(/^\.+|\.+$/g, '').slice(0, 20);
  if (base.length < 3) {
    base = `anggota.${base || 'dkr'}`.slice(0, 20);
  }

  for (let attempt = 0; attempt < 6; attempt += 1) {
    const suffix = attempt === 0 ? String(crypto.randomInt(10, 99)) : String(crypto.randomInt(100, 9999));
    const candidate = `${base}${suffix}`.slice(0, 32);
    if (isValidUsername(candidate) && !(await isUsernameTakenAnywhere(cfg, candidate.toLowerCase()))) {
      return candidate;
    }
  }
  return `anggota${crypto.randomInt(100000, 999999)}`;
}

function buildWelcomeEmail(options: {
  nama: string;
  nta: string;
  golongan: string;
  tingkatan: string;
  ambalan: string;
  pangkalan?: string;
  namaGugusDepan: string;
  username: string;
  password: string;
  loginUrl: string;
  downloadUrl: string;
  senderName?: string;
}): { subject: string; textBody: string; htmlBody: string } {
  const gudep = options.namaGugusDepan || 'DKR Selaawi';
  const safeNama = escapeHtml(options.nama);
  const safeNta = escapeHtml(options.nta || '-');
  const safeGolongan = escapeHtml(
    `${options.golongan || 'Penegak'}${options.tingkatan ? ` · ${options.tingkatan}` : ''}`
  );
  const safeAmbalan = escapeHtml(options.ambalan || gudep);
  const safePangkalan = escapeHtml(options.pangkalan || '-');
  const safeGudep = escapeHtml(gudep);
  const safeUsername = escapeHtml(options.username);
  const safePassword = escapeHtml(options.password);
  const safeLoginUrl = escapeHtml(options.loginUrl);
  const safeDownloadUrl = escapeHtml(options.downloadUrl);
  const safeSenderName = escapeHtml(options.senderName || `Pengurus ${gudep}`);

  const subject = `Selamat! Akun Anggota ${gudep} Sudah Aktif — SIPRAM`;
  const textBody = [
    'Salam Pramuka!',
    '',
    `Yth. Kak ${options.nama},`,
    `Akun anggota Anda di ${gudep} (SIPRAM) sudah AKTIF.`,
    '',
    `Nama Lengkap       : ${options.nama}`,
    `No. NTA / Kode     : ${options.nta}`,
    `Golongan / SKU     : ${options.golongan}${options.tingkatan ? ` · ${options.tingkatan}` : ''}`,
    `Ambalan / Satuan   : ${options.ambalan}`,
    ...(options.pangkalan ? [`Pangkalan          : ${options.pangkalan}`] : []),
    '',
    'INFORMASI LOGIN (AKTIF):',
    `Username           : ${options.username}`,
    `Password Sementara : ${options.password}`,
    '',
    `Masuk ke Aplikasi Anggota : ${options.loginUrl}`,
    `Unduh Aplikasi SIPRAM     : ${options.downloadUrl}`,
    '',
    'Demi keamanan, mohon segera mengganti password sementara Anda setelah login pertama.',
    '',
    'Hormat kami,',
    options.senderName || `Pengurus ${gudep}`,
  ].join('\n');

  const htmlBody = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 600px; margin: 0 auto; background: #14050A; color: #F8EEF1; border: 1px solid #3D1A26; border-radius: 18px; padding: 28px;">
      <div style="font-size: 11px; letter-spacing: 0.14em; text-transform: uppercase; color: #FDA4AF; font-weight: 700;">
        Gerakan Pramuka · ${safeGudep}
      </div>
      <h2 style="margin: 10px 0 8px; font-size: 22px; line-height: 1.3; color: #FFFFFF;">
        Selamat, Akun Anggota ${safeGudep} Sudah Aktif
      </h2>
      <p style="font-size: 14px; line-height: 1.65; color: #DFC7CF; margin: 0 0 18px;">
        Salam Pramuka, <strong style="color: #FFFFFF;">${safeNama}</strong>.<br/>
        Pendaftaran Anda telah berhasil diproses dan akun Aplikasi Anggota SIPRAM Anda kini sudah <strong>aktif</strong>.
      </p>
      <div style="background: #1C0810; border: 1px solid #3D1A26; border-radius: 14px; padding: 16px; margin-bottom: 18px;">
        <table style="width: 100%; border-collapse: collapse; font-size: 13px; color: #F8EEF1;">
          <tr><td style="padding: 4px 0; color: #B894A1; width: 140px;">No. NTA / Kode</td><td style="padding: 4px 0; font-weight: 700; color: #FDA4AF;">${safeNta}</td></tr>
          <tr><td style="padding: 4px 0; color: #B894A1;">Golongan &amp; SKU</td><td style="padding: 4px 0;">${safeGolongan}</td></tr>
          <tr><td style="padding: 4px 0; color: #B894A1;">Ambalan / Satuan</td><td style="padding: 4px 0;">${safeAmbalan}</td></tr>
          <tr><td style="padding: 4px 0; color: #B894A1;">Pangkalan</td><td style="padding: 4px 0;">${safePangkalan}</td></tr>
        </table>
      </div>
      <div style="background: #240A13; border: 1px solid #9F1239; border-radius: 14px; padding: 18px; margin-bottom: 20px;">
        <div style="font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.08em; color: #FDA4AF; margin-bottom: 10px;">
          Akses Login Anggota (Aktif)
        </div>
        <table style="width: 100%; border-collapse: collapse; font-size: 13px; background: #14050A; border: 1px solid #4E2231; border-radius: 10px;">
          <tr>
            <td style="padding: 10px 14px; color: #B894A1; width: 150px; border-bottom: 1px solid #2C101A;">Username</td>
            <td style="padding: 10px 14px; font-size: 15px; font-weight: 700; color: #FFFFFF; border-bottom: 1px solid #2C101A;">${safeUsername}</td>
          </tr>
          <tr>
            <td style="padding: 10px 14px; color: #B894A1;">Password Sementara</td>
            <td style="padding: 10px 14px; font-size: 15px; font-weight: 700; color: #FDA4AF;">${safePassword}</td>
          </tr>
        </table>
        <p style="font-size: 11px; color: #B894A1; margin: 10px 0 0; line-height: 1.5;">
          Demi keamanan akun, mohon segera mengganti password sementara Anda setelah login pertama melalui menu <strong>Profil → Pengaturan</strong>.
        </p>
      </div>
      <table style="width: 100%; border-collapse: collapse; margin-bottom: 18px;">
        <tr>
          <td style="padding: 0 6px 8px 0;">
            <a href="${safeLoginUrl}" style="display: block; text-align: center; background: #9F1239; color: #FFFFFF; text-decoration: none; font-size: 13px; font-weight: 700; padding: 12px 16px; border-radius: 10px;">
              Masuk Aplikasi Anggota
            </a>
          </td>
          <td style="padding: 0 0 8px 6px;">
            <a href="${safeDownloadUrl}" style="display: block; text-align: center; background: #2A1019; border: 1px solid #6E223A; color: #FFFFFF; text-decoration: none; font-size: 13px; font-weight: 700; padding: 11px 16px; border-radius: 10px;">
              Unduh Aplikasi SIPRAM
            </a>
          </td>
        </tr>
      </table>
      <div style="border-top: 1px solid #3D1A26; padding-top: 12px; font-size: 12px; color: #B894A1;">
        Hormat kami,<br/><strong style="color: #FFFFFF;">${safeSenderName}</strong>
      </div>
    </div>
  `;

  return { subject, textBody, htmlBody };
}

async function sendViaResend(options: {
  toEmail: string;
  subject: string;
  textBody: string;
  htmlBody: string;
  fromName: string;
  replyTo?: string;
}): Promise<{ emailSent: boolean; emailProvider?: 'resend'; emailError?: string }> {
  const apiKey = readEnv(process.env.RESEND_API_KEY);
  if (!apiKey) {
    return {
      emailSent: false,
      emailError:
        'Layanan email Resend belum aktif. Tambahkan RESEND_API_KEY di Environment Variables Vercel/server.',
    };
  }

  const rawFrom = readEnv(process.env.EMAIL_FROM);
  const safeName = options.fromName.replace(/[\r\n<>"]/g, ' ').trim().slice(0, 80) || 'SIPRAM';
  const fromHeader = rawFrom || `${safeName} <onboarding@resend.dev>`;

  try {
    const response = await fetchWithTimeout(
      'https://api.resend.com/emails',
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: fromHeader,
          to: [options.toEmail],
          ...(options.replyTo && isValidEmail(options.replyTo) ? { reply_to: options.replyTo } : {}),
          subject: options.subject,
          text: options.textBody,
          html: options.htmlBody,
        }),
      },
      9000
    );

    if (!response.ok) {
      const errText = await response.text().catch(() => '');
      return {
        emailSent: false,
        emailError: `Resend API error (${response.status}): ${errText.slice(0, 260) || 'Gagal mengirim email.'}`,
      };
    }

    return { emailSent: true, emailProvider: 'resend' };
  } catch (err) {
    return {
      emailSent: false,
      emailError: err instanceof Error ? err.message : 'Gagal menghubungi layanan email Resend.',
    };
  }
}

export default async function handler(req: VercelRequestLike, res: VercelResponseLike) {
  try {
    const method = (req.method || 'GET').toUpperCase();
    if (method !== 'POST') {
      res.setHeader?.('Allow', 'POST');
      res.status(405).json({ ok: false, error: 'Method tidak diizinkan. Gunakan POST.' });
      return;
    }

    let bodyRaw: unknown = req.body;
    if (Buffer.isBuffer(bodyRaw)) {
      bodyRaw = bodyRaw.toString('utf8');
    }
    if (typeof bodyRaw === 'string') {
      try {
        bodyRaw = JSON.parse(bodyRaw);
      } catch {
        res.status(400).json({ ok: false, error: 'Format payload JSON tidak valid.' });
        return;
      }
    }
    const body = (bodyRaw && typeof bodyRaw === 'object' ? bodyRaw : {}) as Record<string, unknown>;

    const cfg = resolveFirebaseConfig();
    if (!cfg.projectId) {
      res.status(500).json({
        ok: false,
        error: 'Konfigurasi Firebase server (FIREBASE_PROJECT_ID / VITE_FIREBASE_PROJECT_ID) belum diisi.',
      });
      return;
    }

    const clientIp = getClientIp(req);
    const action = typeof body.action === 'string' ? body.action.trim().toLowerCase() : 'register';

    if (action === 'request-reset' || action === 'reset-password') {
      if (!checkRateLimit(`member-reset-ip:${clientIp}`, 10, 10 * 60 * 1000)) {
        res.status(429).json({
          ok: false,
          error: 'Terlalu banyak permintaan kirim ulang akses. Tunggu beberapa saat lalu coba kembali.',
        });
        return;
      }

      const emailLower = (typeof body.email === 'string' ? body.email : '').trim().toLowerCase();
      if (!isValidEmail(emailLower) || emailLower.endsWith('.local')) {
        res.status(400).json({ ok: false, error: 'Masukkan alamat email anggota yang valid.' });
        return;
      }

      if (!checkRateLimit(`member-reset-email:${emailLower}`, 3, 15 * 60 * 1000)) {
        res.status(429).json({
          ok: false,
          error: 'Permintaan untuk email ini baru saja diproses. Periksa kotak masuk atau folder Spam Anda.',
        });
        return;
      }

      if (!readEnv(process.env.RESEND_API_KEY)) {
        res.status(503).json({
          ok: false,
          error: 'Layanan email Resend belum dikonfigurasi. Tambahkan RESEND_API_KEY di Environment Variables.',
        });
        return;
      }

      const genericMessage =
        'Jika email tersebut terdaftar sebagai anggota aktif, password sementara baru dan tautan masuk telah dikirim ke email Anda.';

      const found = await fsQueryEq(cfg, MEMBER_CREDENTIALS_COLLECTION, 'emailLower', emailLower, 1);
      if (!found.length) {
        res.status(200).json({ ok: true, message: genericMessage });
        return;
      }

      const cred = found[0];
      if (cred.status === 'Nonaktif') {
        res.status(200).json({ ok: true, message: genericMessage });
        return;
      }

      const uid = String(cred.uid || '');
      if (!uid) {
        res.status(200).json({ ok: true, message: genericMessage });
        return;
      }

      const nowIso = new Date().toISOString();
      const plainPassword = generateSecureMemberPassword();
      const salt = crypto.randomBytes(16).toString('hex');
      const hash = hashPasswordScrypt(plainPassword, salt);

      const updatedCred = {
        ...cred,
        email: emailLower,
        emailLower,
        salt,
        hash,
        status: 'Aktif',
        activatedAt: typeof cred.activatedAt === 'string' && cred.activatedAt ? cred.activatedAt : nowIso,
        mustChangePassword: true,
        updatedAt: nowIso,
      };

      const existingAccount = (await fsGetDoc(cfg, MEMBER_ACCOUNTS_COLLECTION, uid).catch(() => null)) || {};
      const updatedAccount = {
        ...existingAccount,
        uid,
        username: String(existingAccount.username || cred.username || ''),
        email: emailLower,
        nama: String(existingAccount.nama || cred.nama || 'Anggota'),
        nta: String(existingAccount.nta || cred.nta || ''),
        status: 'Aktif',
        activatedAt:
          typeof existingAccount.activatedAt === 'string' && existingAccount.activatedAt
            ? existingAccount.activatedAt
            : nowIso,
        mustChangePassword: true,
        updatedAt: nowIso,
      };

      await Promise.all([
        fsSetDoc(cfg, MEMBER_CREDENTIALS_COLLECTION, uid, updatedCred),
        fsSetDoc(cfg, MEMBER_ACCOUNTS_COLLECTION, uid, updatedAccount),
      ]);

      const settings = (await fsGetDoc(cfg, PENGATURAN_COLLECTION, 'default').catch(() => null)) || {};
      const namaGugusDepan = String(settings.namaGugusDepan || 'DKR Selaawi').trim() || 'DKR Selaawi';
      const namaAdmin = String(settings.namaAdmin || '').trim();
      const replyTo = String(settings.emailAdmin || '').trim() || undefined;
      const loginUrl = resolveMemberLoginUrl(req, body.appOrigin);
      const downloadUrl = `${resolveSafeAppOrigin(req, body.appOrigin)}/?app=anggota&unduh=aplikasi`;

      const mail = buildWelcomeEmail({
        nama: String(cred.nama || existingAccount.nama || 'Anggota'),
        nta: String(cred.nta || '-'),
        golongan: String(existingAccount.golongan || 'Penegak'),
        tingkatan: String(existingAccount.tingkatan || 'Calon'),
        ambalan: String(existingAccount.ambalan || namaGugusDepan),
        pangkalan: existingAccount.pangkalan ? String(existingAccount.pangkalan) : undefined,
        namaGugusDepan,
        username: String(cred.username || ''),
        password: plainPassword,
        loginUrl,
        downloadUrl,
        senderName: namaAdmin ? `${namaAdmin} — ${namaGugusDepan}` : `Pengurus ${namaGugusDepan}`,
      });

      const mailResult = await sendViaResend({
        toEmail: emailLower,
        subject: mail.subject,
        textBody: mail.textBody,
        htmlBody: mail.htmlBody,
        fromName: `SIPRAM ${namaGugusDepan}`,
        replyTo,
      });

      if (!mailResult.emailSent) {
        res.status(502).json({
          ok: false,
          error: mailResult.emailError || 'Gagal mengirim email melalui layanan Resend.',
        });
        return;
      }

      res.status(200).json({
        ok: true,
        message: genericMessage,
        emailSent: true,
        emailProvider: 'resend',
      });
      return;
    }

    // Default action: register
    if (!checkRateLimit(`public-reg:${clientIp}`, 15, 10 * 60 * 1000)) {
      res.status(429).json({
        ok: false,
        error: 'Terlalu banyak percobaan pendaftaran dari jaringan ini. Coba lagi beberapa saat lagi.',
      });
      return;
    }

    const settings = (await fsGetDoc(cfg, PENGATURAN_COLLECTION, 'default').catch(() => null)) || {};
    if (settings.formulirAnggotaAktif === false) {
      res.status(403).json({
        ok: false,
        error: 'Formulir pendaftaran anggota sedang ditutup oleh pengurus.',
      });
      return;
    }

    const cleanNama = typeof body.nama === 'string' ? body.nama.trim().slice(0, 120) : '';
    const emailLower = (typeof body.email === 'string' ? body.email : '').trim().toLowerCase();
    const cleanPhone = typeof body.noTelepon === 'string' ? body.noTelepon.trim().slice(0, 40) : '';
    const cleanAmbalan = typeof body.ambalan === 'string' ? body.ambalan.trim().slice(0, 120) : '';
    const cleanPangkalan = typeof body.pangkalan === 'string' ? body.pangkalan.trim().slice(0, 120) : '';
    const cleanAmbacana = typeof body.ambacana === 'string' ? body.ambacana.trim().slice(0, 120) : '';
    const rawNta = typeof body.nta === 'string' ? body.nta.trim().slice(0, 50) : '';
    const gender = body.gender === 'Pi' ? 'Pi' : 'Pa';
    const validGolongan = ['Siaga', 'Penggalang', 'Penegak', 'Pandega'] as const;
    const golongan = validGolongan.includes(body.golongan as (typeof validGolongan)[number])
      ? (body.golongan as (typeof validGolongan)[number])
      : 'Penegak';
    const validTingkatan = ['Calon', 'Bantara', 'Laksana', 'Garuda', '-'] as const;
    const tingkatan = validTingkatan.includes(body.tingkatan as (typeof validTingkatan)[number])
      ? (body.tingkatan as (typeof validTingkatan)[number])
      : golongan === 'Pandega'
        ? '-'
        : 'Calon';

    const foto =
      typeof body.foto === 'string' &&
      body.foto.startsWith('data:image/') &&
      body.foto.length <= 850_000
        ? body.foto
        : undefined;

    if (cleanNama.length < 2) {
      res.status(400).json({ ok: false, error: 'Nama lengkap wajib diisi minimal 2 karakter.' });
      return;
    }
    if (!cleanAmbalan) {
      res.status(400).json({ ok: false, error: 'Organisasi / Ambalan wajib diisi.' });
      return;
    }
    if (cleanPhone.length < 5) {
      res.status(400).json({ ok: false, error: 'No. Telepon / WhatsApp aktif wajib diisi.' });
      return;
    }
    if (!isValidEmail(emailLower) || emailLower.endsWith('.local')) {
      res.status(400).json({
        ok: false,
        error: 'Alamat email aktif wajib diisi dengan format yang valid.',
      });
      return;
    }

    const existing = await fsQueryEq(cfg, MEMBER_CREDENTIALS_COLLECTION, 'emailLower', emailLower, 1).catch(
      () => []
    );
    if (existing.length > 0) {
      res.status(409).json({
        ok: false,
        error:
          'Alamat email ini sudah terdaftar sebagai anggota. Silakan masuk ke Aplikasi Anggota menggunakan email/username dan kata sandi Anda.',
      });
      return;
    }

    const nowIso = new Date().toISOString();
    const yearShort = String(new Date().getFullYear()).slice(-2);
    const cleanNta = rawNta || `CALON-DKR-${yearShort}-${crypto.randomInt(1000, 10000)}`;
    const anggotaId = Date.now();
    const uid = `mbr_${crypto.randomUUID()}`;
    const username = await generateUniqueUsername(cfg, cleanNama, emailLower).catch(() => {
      const base = emailLower.split('@')[0]?.replace(/[^a-z0-9._-]/g, '').slice(0, 14) || 'anggota';
      return `${base}.${crypto.randomInt(100, 9999)}`;
    });

    const plainPassword = generateSecureMemberPassword();
    const salt = crypto.randomBytes(16).toString('hex');
    const hash = hashPasswordScrypt(plainPassword, salt);

    const optStr = (val: unknown, max: number): string | undefined =>
      typeof val === 'string' && val.trim() ? val.trim().slice(0, max) : undefined;

    const newAnggotaDoc: Record<string, unknown> = {
      id: anggotaId,
      nta: cleanNta,
      nama: cleanNama,
      gender,
      golongan,
      tingkatan,
      ambalan: cleanAmbalan,
      pangkalan: cleanPangkalan,
      ambacana: cleanAmbacana,
      status: 'Aktif',
      kotaKelahiran: optStr(body.kotaKelahiran, 80),
      tanggalLahir: optStr(body.tanggalLahir, 30),
      provinsi: optStr(body.provinsi, 80),
      kabupaten: optStr(body.kabupaten, 80),
      kecamatan: optStr(body.kecamatan, 80),
      kelurahan: optStr(body.kelurahan, 80),
      alamatLengkap: optStr(body.alamatLengkap, 300),
      noTelepon: cleanPhone,
      email: emailLower,
      rujukanNta: optStr(body.rujukanNta, 50),
      foto,
    };

    const newMemberAccountDoc: Record<string, unknown> = {
      uid,
      username,
      email: emailLower,
      nama: cleanNama,
      photoURL: foto,
      nta: cleanNta,
      anggotaId,
      gender,
      golongan,
      tingkatan,
      ambalan: cleanAmbalan,
      pangkalan: cleanPangkalan || undefined,
      noTelepon: cleanPhone,
      alamatLengkap: optStr(body.alamatLengkap, 300),
      registeredAt: nowIso,
      updatedAt: nowIso,
      activatedAt: nowIso,
      status: 'Aktif',
      mustChangePassword: true,
      authProvider: 'credentials',
      accountRole: 'anggota',
    };

    const newMemberCredDoc: Record<string, unknown> = {
      uid,
      anggotaId,
      nta: cleanNta,
      username,
      usernameLower: username.toLowerCase(),
      email: emailLower,
      emailLower,
      nama: cleanNama,
      salt,
      hash,
      status: 'Aktif',
      activatedAt: nowIso,
      mustChangePassword: true,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    await Promise.all([
      fsSetDoc(cfg, ANGGOTA_COLLECTION, String(anggotaId), newAnggotaDoc),
      fsSetDoc(cfg, MEMBER_ACCOUNTS_COLLECTION, uid, newMemberAccountDoc),
      fsSetDoc(cfg, MEMBER_CREDENTIALS_COLLECTION, uid, newMemberCredDoc),
    ]);

    const namaGugusDepan = String(settings.namaGugusDepan || 'DKR Selaawi').trim() || 'DKR Selaawi';
    const namaAdmin = String(settings.namaAdmin || '').trim();
    const replyTo = String(settings.emailAdmin || '').trim() || undefined;
    const loginUrl = resolveMemberLoginUrl(req, body.appOrigin);
    const downloadUrl = `${resolveSafeAppOrigin(req, body.appOrigin)}/?app=anggota&unduh=aplikasi`;

    const mail = buildWelcomeEmail({
      nama: cleanNama,
      nta: cleanNta,
      golongan,
      tingkatan,
      ambalan: cleanAmbalan,
      pangkalan: cleanPangkalan || undefined,
      namaGugusDepan,
      username,
      password: plainPassword,
      loginUrl,
      downloadUrl,
      senderName: namaAdmin ? `${namaAdmin} — ${namaGugusDepan}` : `Pengurus ${namaGugusDepan}`,
    });

    const mailResult = await sendViaResend({
      toEmail: emailLower,
      subject: mail.subject,
      textBody: mail.textBody,
      htmlBody: mail.htmlBody,
      fromName: `SIPRAM ${namaGugusDepan}`,
      replyTo,
    });

    res.status(201).json({
      ok: true,
      accountStatus: 'Aktif',
      anggota: newAnggotaDoc,
      credentials: {
        username,
        password: plainPassword,
        loginUrl,
      },
      loginUrl,
      downloadUrl,
      emailSent: mailResult.emailSent,
      ...(mailResult.emailProvider ? { emailProvider: mailResult.emailProvider } : {}),
      ...(mailResult.emailError ? { emailError: mailResult.emailError } : {}),
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Terjadi kesalahan internal pada server.';
    res.status(500).json({ ok: false, error: msg });
  }
}
