import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { getApp, getApps, initializeApp } from 'firebase/app';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  getFirestore,
  limit,
  query,
  setDoc,
  where,
} from 'firebase/firestore';
import { buildMemberWelcomeEmail } from './emailCore.js';

const readServerEnv = (value?: string): string =>
  typeof value === 'string' ? value.trim() : '';

interface AppletFirebaseFile {
  apiKey?: string;
  authDomain?: string;
  projectId?: string;
  storageBucket?: string;
  messagingSenderId?: string;
  appId?: string;
  measurementId?: string;
  firestoreDatabaseId?: string;
}

function loadLocalAppletFirebaseConfig(): AppletFirebaseFile | null {
  try {
    const configPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
    if (fs.existsSync(configPath)) {
      return JSON.parse(fs.readFileSync(configPath, 'utf8')) as AppletFirebaseFile;
    }
  } catch {
    // Ignore missing or unreadable local applet config
  }
  return null;
}

const envServerApiKey =
  readServerEnv(process.env.FIREBASE_API_KEY) ||
  readServerEnv(process.env.VITE_FIREBASE_API_KEY);
const appletFallback = envServerApiKey ? null : loadLocalAppletFirebaseConfig();

const firebaseServerConfig = {
  apiKey: envServerApiKey || readServerEnv(appletFallback?.apiKey),
  authDomain:
    readServerEnv(process.env.FIREBASE_AUTH_DOMAIN) ||
    readServerEnv(process.env.VITE_FIREBASE_AUTH_DOMAIN) ||
    readServerEnv(appletFallback?.authDomain),
  projectId:
    readServerEnv(process.env.FIREBASE_PROJECT_ID) ||
    readServerEnv(process.env.VITE_FIREBASE_PROJECT_ID) ||
    readServerEnv(appletFallback?.projectId),
  storageBucket:
    readServerEnv(process.env.FIREBASE_STORAGE_BUCKET) ||
    readServerEnv(process.env.VITE_FIREBASE_STORAGE_BUCKET) ||
    readServerEnv(appletFallback?.storageBucket),
  messagingSenderId:
    readServerEnv(process.env.FIREBASE_MESSAGING_SENDER_ID) ||
    readServerEnv(process.env.VITE_FIREBASE_MESSAGING_SENDER_ID) ||
    readServerEnv(appletFallback?.messagingSenderId),
  appId:
    readServerEnv(process.env.FIREBASE_APP_ID) ||
    readServerEnv(process.env.VITE_FIREBASE_APP_ID) ||
    readServerEnv(appletFallback?.appId),
  measurementId:
    readServerEnv(process.env.FIREBASE_MEASUREMENT_ID) ||
    readServerEnv(process.env.VITE_FIREBASE_MEASUREMENT_ID) ||
    readServerEnv(appletFallback?.measurementId),
};

const firebaseServerDatabaseId = envServerApiKey
  ? readServerEnv(process.env.FIREBASE_DATABASE_ID) ||
    readServerEnv(process.env.VITE_FIREBASE_DATABASE_ID)
  : readServerEnv(appletFallback?.firestoreDatabaseId);

const firebaseApp =
  getApps().length > 0 ? getApp() : initializeApp(firebaseServerConfig);
const firestore = firebaseServerDatabaseId
  ? getFirestore(firebaseApp, firebaseServerDatabaseId)
  : getFirestore(firebaseApp);

const USERS_COLLECTION = 'authUsers';
const OTPS_COLLECTION = 'authOtps';
const MEMBER_CREDENTIALS_COLLECTION = 'memberCredentials';
const MEMBER_ACCOUNTS_COLLECTION = 'memberAccounts';
const MEMBER_BIOMETRICS_COLLECTION = 'memberBiometrics';
const ANGGOTA_COLLECTION = 'anggota';
const ORGANISASI_COLLECTION = 'organisasi';
const PENGATURAN_COLLECTION = 'pengaturan';

const SESSION_TTL_MS = 12 * 60 * 60 * 1000; // 12 hours
const OTP_TTL_MS = 10 * 60 * 1000; // 10 minutes
const WEBAUTHN_CHALLENGE_TTL_MS = 5 * 60 * 1000; // 5 minutes
const OTP_RESEND_COOLDOWN_MS = 45 * 1000; // 45 seconds
const OTP_MAX_ATTEMPTS = 5;

const SESSION_SECRET =
  process.env.SESSION_SECRET && process.env.SESSION_SECRET.trim().length >= 16
    ? process.env.SESSION_SECRET.trim()
    : crypto.randomBytes(32).toString('hex');

export type ManagedMenuId =
  | 'administrasi'
  | 'organisasi'
  | 'pengembangan'
  | 'inventaris'
  | 'agenda'
  | 'keuangan'
  | 'kelola-aplikasi';

export type AccountType =
  | 'admin_utama'
  | 'pengelola_administrasi'
  | 'pengelola_keuangan'
  | 'pengelola_data';

const ALL_MANAGED_MENUS: ManagedMenuId[] = [
  'administrasi',
  'organisasi',
  'pengembangan',
  'inventaris',
  'agenda',
  'keuangan',
  'kelola-aplikasi',
];

const DEFAULT_MENUS_BY_ROLE: Record<AccountType, ManagedMenuId[]> = {
  admin_utama: [...ALL_MANAGED_MENUS],
  pengelola_administrasi: ['administrasi', 'organisasi', 'pengembangan', 'agenda'],
  pengelola_keuangan: ['inventaris', 'keuangan'],
  pengelola_data: ['administrasi', 'organisasi', 'pengembangan', 'agenda'],
};

const DEFAULT_ROLE_LABELS: Record<AccountType, string> = {
  admin_utama: 'Admin Utama',
  pengelola_administrasi: 'Pengelola Data Administrasi',
  pengelola_keuangan: 'Pengelola Data Keuangan',
  pengelola_data: 'Pengelola Data',
};

export interface UserPermissions {
  canCreate: boolean;
  canEdit: boolean;
  canDelete: boolean;
}

interface StoredUserRecord {
  id: string;
  username: string;
  usernameLower: string;
  email: string;
  emailLower: string;
  role: string;
  accountType?: AccountType;
  permissions?: Partial<UserPermissions>;
  allowedMenus?: ManagedMenuId[];
  salt: string;
  hash: string;
  emailVerified: boolean;
  createdAt: string;
  updatedAt: string;
}

type OtpPurpose = 'register' | 'reset';

interface StoredOtpRecord {
  emailLower: string;
  purpose: OtpPurpose;
  otpSalt: string;
  otpHash: string;
  pendingUsername?: string;
  attempts: number;
  lastSentAt: number;
  expiresAt: number;
}

interface SessionPayload {
  uid: string;
  sub: string;
  email: string;
  role: string;
  accountType: AccountType;
  permissions: UserPermissions;
  allowedMenus: ManagedMenuId[];
  jti: string;
  exp: number;
  isEnvAdmin?: boolean;
}

export interface MemberSessionPayload {
  kind: 'member';
  uid: string;
  sub: string;
  email: string;
  anggotaId?: number;
  nta?: string;
  jti: string;
  exp: number;
}

interface StoredMemberCredentialRecord {
  uid: string;
  anggotaId: number;
  nta: string;
  username: string;
  usernameLower: string;
  email: string;
  emailLower: string;
  nama: string;
  salt: string;
  hash: string;
  status?: 'Aktif' | 'Nonaktif';
  activatedAt?: string;
  mustChangePassword?: boolean;
  createdAt: string;
  updatedAt: string;
}

interface MemberAccountDoc {
  uid: string;
  username?: string;
  email: string;
  nama: string;
  photoURL?: string;
  nta?: string;
  anggotaId?: number;
  gender: 'Pa' | 'Pi';
  golongan: 'Siaga' | 'Penggalang' | 'Penegak' | 'Pandega';
  tingkatan: 'Calon' | 'Bantara' | 'Laksana' | 'Garuda' | '-';
  ambalan: string;
  pangkalan?: string;
  noTelepon?: string;
  alamatLengkap?: string;
  registeredAt: string;
  updatedAt: string;
  authProvider: 'google' | 'credentials';
  accountRole?: 'anggota' | 'ambalan';
  status?: 'Aktif' | 'Nonaktif';
  activatedAt?: string;
  mustChangePassword?: boolean;
}

export interface AuthRequestLike {
  method?: string;
  ip?: string;
  headers: Record<string, string | string[] | undefined>;
  body?: unknown;
}

export interface AuthResponseLike {
  status: (code: number) => AuthResponseLike;
  json: (data: unknown) => void;
}

const revokedTokenIds = new Set<string>();
const rateLimitBuckets = new Map<string, { count: number; resetAt: number }>();

interface StoredMemberBiometricRecord {
  credentialId: string;
  uid: string;
  username: string;
  publicKeySpki: string; // base64url SPKI DER
  alg: 'ES256' | 'RS256';
  counter: number;
  rpId: string;
  deviceLabel: string;
  enrolledAt: string;
  lastUsedAt: string;
}

interface PendingWebAuthnChallenge {
  challenge: string; // base64url
  kind: 'register' | 'login';
  uid?: string;
  credentialId?: string;
  rpId: string;
  origin: string;
  expiresAt: number;
}

const webAuthnChallenges = new Map<string, PendingWebAuthnChallenge>();

function pruneExpiredWebAuthnChallenges(): void {
  const now = Date.now();
  for (const [id, entry] of webAuthnChallenges.entries()) {
    if (now > entry.expiresAt) {
      webAuthnChallenges.delete(id);
    }
  }
}

function resolveRequestOriginAndRpId(req: AuthRequestLike): { origin: string; rpId: string } {
  const originHeader = getHeader(req, 'origin') || '';
  const forwardedHost = getHeader(req, 'x-forwarded-host') || getHeader(req, 'host') || '';
  const forwardedProto = getHeader(req, 'x-forwarded-proto') || 'https';
  let origin = originHeader.trim();
  let rpId = '';

  if (origin) {
    try {
      const parsed = new URL(origin);
      rpId = parsed.hostname;
      origin = parsed.origin;
    } catch {
      origin = '';
    }
  }

  if (!rpId && forwardedHost) {
    const cleanHost = forwardedHost.split(',')[0].trim();
    rpId = cleanHost.split(':')[0];
    if (!origin) {
      const proto = forwardedProto.split(',')[0].trim() || 'https';
      origin = `${proto}://${cleanHost}`;
    }
  }

  return { origin, rpId: rpId || 'localhost' };
}

function decodeBase64Url(input: string): Buffer | null {
  if (typeof input !== 'string' || !input.trim()) return null;
  try {
    return Buffer.from(input.trim(), 'base64url');
  } catch {
    return null;
  }
}

function isValidBiometricDocId(credentialId: string): boolean {
  return typeof credentialId === 'string' && credentialId.length >= 8 && credentialId.length <= 512 && /^[A-Za-z0-9_-]+$/.test(credentialId);
}

function parseClientDataJSON(clientDataB64u: string): {
  type?: string;
  challenge?: string;
  origin?: string;
} | null {
  const buf = decodeBase64Url(clientDataB64u);
  if (!buf) return null;
  try {
    const parsed = JSON.parse(buf.toString('utf8'));
    if (!parsed || typeof parsed !== 'object') return null;
    return parsed as { type?: string; challenge?: string; origin?: string };
  } catch {
    return null;
  }
}

function verifyWebAuthnAssertionSignature(params: {
  publicKeySpkiB64u: string;
  alg: 'ES256' | 'RS256';
  authenticatorDataB64u: string;
  clientDataJSONB64u: string;
  signatureB64u: string;
}): { ok: boolean; signCount: number; flags: number; rpIdHash: Buffer } | null {
  const spkiBuf = decodeBase64Url(params.publicKeySpkiB64u);
  const authDataBuf = decodeBase64Url(params.authenticatorDataB64u);
  const clientDataBuf = decodeBase64Url(params.clientDataJSONB64u);
  const signatureBuf = decodeBase64Url(params.signatureB64u);

  if (!spkiBuf || !authDataBuf || !clientDataBuf || !signatureBuf || authDataBuf.length < 37) {
    return null;
  }

  const rpIdHash = authDataBuf.subarray(0, 32);
  const flags = authDataBuf[32];
  const signCount = authDataBuf.readUInt32BE(33);

  const clientDataHash = crypto.createHash('sha256').update(clientDataBuf).digest();
  const signedPayload = Buffer.concat([authDataBuf, clientDataHash]);

  try {
    const publicKey = crypto.createPublicKey({
      key: spkiBuf,
      format: 'der',
      type: 'spki',
    });
    const verified = crypto.verify(
      'sha256',
      signedPayload,
      params.alg === 'RS256' ? publicKey : { key: publicKey, dsaEncoding: 'der' },
      signatureBuf
    );
    return { ok: verified, signCount, flags, rpIdHash };
  } catch {
    return null;
  }
}

export function checkRateLimit(key: string, maxRequests = 25, windowMs = 10 * 60 * 1000): boolean {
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

export function getClientIp(req: AuthRequestLike): string {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim()) {
    return forwarded.split(',')[0].trim();
  }
  return req.ip || 'unknown';
}

function getHeader(req: AuthRequestLike, name: string): string | undefined {
  const value = req.headers[name.toLowerCase()];
  if (typeof value === 'string') return value;
  if (Array.isArray(value)) return value[0];
  return undefined;
}

export function extractBearerToken(req: AuthRequestLike): string | null {
  const auth = getHeader(req, 'authorization');
  if (!auth || !auth.startsWith('Bearer ')) return null;
  return auth.slice(7).trim() || null;
}

function timingSafeTextEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) {
    const padLen = Math.max(bufA.length, bufB.length, 1);
    const padA = Buffer.alloc(padLen);
    const padB = Buffer.alloc(padLen);
    bufA.copy(padA);
    bufB.copy(padB);
    crypto.timingSafeEqual(padA, padB);
    return false;
  }
  return crypto.timingSafeEqual(bufA, bufB);
}

function hashPasswordScrypt(password: string, saltHex: string): string {
  return crypto.scryptSync(password, saltHex, 64).toString('hex');
}

function verifyPasswordScrypt(password: string, saltHex: string, storedHashHex: string): boolean {
  const derived = crypto.scryptSync(password, saltHex, 64);
  const stored = Buffer.from(storedHashHex, 'hex');
  if (derived.length !== stored.length) return false;
  return crypto.timingSafeEqual(derived, stored);
}

function computeOtpHash(purpose: OtpPurpose, emailLower: string, otpSalt: string, code: string): string {
  return crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(`${purpose}:${emailLower}:${otpSalt}:${code}`)
    .digest('hex');
}

function getOtpDocId(purpose: OtpPurpose, emailLower: string): string {
  return crypto.createHash('sha256').update(`${purpose}:${emailLower}`).digest('hex');
}

function isSupportedAccountType(raw: unknown): raw is AccountType {
  return (
    raw === 'admin_utama' ||
    raw === 'pengelola_administrasi' ||
    raw === 'pengelola_keuangan' ||
    raw === 'pengelola_data'
  );
}

function sanitizeAllowedMenus(raw: unknown, accountType: AccountType): ManagedMenuId[] {
  if (accountType === 'admin_utama') {
    return [...ALL_MANAGED_MENUS];
  }
  if (Array.isArray(raw)) {
    const validSet = new Set(
      raw.filter(
        (item): item is ManagedMenuId =>
          typeof item === 'string' && (ALL_MANAGED_MENUS as string[]).includes(item)
      )
    );
    const ordered = ALL_MANAGED_MENUS.filter((id) => validSet.has(id));
    if (ordered.length > 0) {
      return ordered;
    }
  }
  return [...DEFAULT_MENUS_BY_ROLE[accountType]];
}

function resolveUserAccess(user: {
  accountType?: AccountType;
  permissions?: Partial<UserPermissions>;
  allowedMenus?: ManagedMenuId[];
  isEnvAdmin?: boolean;
}): { accountType: AccountType; permissions: UserPermissions; allowedMenus: ManagedMenuId[] } {
  if (user.isEnvAdmin || !user.accountType || user.accountType === 'admin_utama') {
    return {
      accountType: 'admin_utama',
      permissions: { canCreate: true, canEdit: true, canDelete: true },
      allowedMenus: [...ALL_MANAGED_MENUS],
    };
  }

  const resolvedType: AccountType = isSupportedAccountType(user.accountType)
    ? user.accountType
    : 'pengelola_administrasi';

  return {
    accountType: resolvedType,
    permissions: {
      canCreate: user.permissions?.canCreate !== undefined ? Boolean(user.permissions.canCreate) : true,
      canEdit: Boolean(user.permissions?.canEdit ?? false),
      canDelete: Boolean(user.permissions?.canDelete ?? false),
    },
    allowedMenus: sanitizeAllowedMenus(user.allowedMenus, resolvedType),
  };
}

function signSessionToken(user: {
  id: string;
  username: string;
  email: string;
  role: string;
  accountType?: AccountType;
  permissions?: Partial<UserPermissions>;
  allowedMenus?: ManagedMenuId[];
  isEnvAdmin?: boolean;
}): string {
  const access = resolveUserAccess(user);
  const payload: SessionPayload = {
    uid: user.id,
    sub: user.username,
    email: user.email,
    role: user.role,
    accountType: access.accountType,
    permissions: access.permissions,
    allowedMenus: access.allowedMenus,
    jti: crypto.randomUUID(),
    exp: Date.now() + SESSION_TTL_MS,
    ...(user.isEnvAdmin ? { isEnvAdmin: true } : {}),
  };
  const encodedPayload = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encodedPayload)
    .digest('base64url');
  return `${encodedPayload}.${sig}`;
}

export function verifySessionToken(token: string): SessionPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encodedPayload, sig] = parts;
  if (!encodedPayload || !sig) return null;

  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encodedPayload)
    .digest('base64url');

  if (!timingSafeTextEqual(sig, expectedSig)) {
    return null;
  }

  try {
    const parsed = JSON.parse(
      Buffer.from(encodedPayload, 'base64url').toString('utf8')
    ) as Partial<SessionPayload> & { kind?: unknown };
    if (parsed.kind === 'member') {
      return null;
    }
    if (
      typeof parsed.uid !== 'string' ||
      typeof parsed.sub !== 'string' ||
      typeof parsed.email !== 'string' ||
      typeof parsed.role !== 'string' ||
      typeof parsed.jti !== 'string' ||
      typeof parsed.exp !== 'number'
    ) {
      return null;
    }
    if (Date.now() > parsed.exp || revokedTokenIds.has(parsed.jti)) {
      return null;
    }
    const access = resolveUserAccess({
      accountType: parsed.accountType,
      permissions: parsed.permissions,
      allowedMenus: parsed.allowedMenus,
      isEnvAdmin: parsed.isEnvAdmin,
    });
    return {
      uid: parsed.uid,
      sub: parsed.sub,
      email: parsed.email,
      role: parsed.role,
      accountType: access.accountType,
      permissions: access.permissions,
      allowedMenus: access.allowedMenus,
      jti: parsed.jti,
      exp: parsed.exp,
      ...(parsed.isEnvAdmin ? { isEnvAdmin: true } : {}),
    };
  } catch {
    return null;
  }
}

function signMemberSessionToken(member: {
  uid: string;
  username: string;
  email: string;
  anggotaId?: number;
  nta?: string;
}): string {
  const payload: MemberSessionPayload = {
    kind: 'member',
    uid: member.uid,
    sub: member.username,
    email: member.email,
    ...(typeof member.anggotaId === 'number' ? { anggotaId: member.anggotaId } : {}),
    ...(member.nta ? { nta: member.nta } : {}),
    jti: crypto.randomUUID(),
    exp: Date.now() + SESSION_TTL_MS,
  };
  const encodedPayload = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encodedPayload)
    .digest('base64url');
  return `${encodedPayload}.${sig}`;
}

export function verifyMemberSessionToken(token: string): MemberSessionPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encodedPayload, sig] = parts;
  if (!encodedPayload || !sig) return null;

  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encodedPayload)
    .digest('base64url');

  if (!timingSafeTextEqual(sig, expectedSig)) {
    return null;
  }

  try {
    const parsed = JSON.parse(
      Buffer.from(encodedPayload, 'base64url').toString('utf8')
    ) as Partial<MemberSessionPayload>;
    if (
      parsed.kind !== 'member' ||
      typeof parsed.uid !== 'string' ||
      typeof parsed.sub !== 'string' ||
      typeof parsed.email !== 'string' ||
      typeof parsed.jti !== 'string' ||
      typeof parsed.exp !== 'number'
    ) {
      return null;
    }
    if (Date.now() > parsed.exp || revokedTokenIds.has(parsed.jti)) {
      return null;
    }
    return {
      kind: 'member',
      uid: parsed.uid,
      sub: parsed.sub,
      email: parsed.email,
      ...(typeof parsed.anggotaId === 'number' ? { anggotaId: parsed.anggotaId } : {}),
      ...(typeof parsed.nta === 'string' ? { nta: parsed.nta } : {}),
      jti: parsed.jti,
      exp: parsed.exp,
    };
  } catch {
    return null;
  }
}

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) && email.length <= 120;
}

function isValidUsername(username: string): boolean {
  return /^[a-zA-Z0-9._-]{3,40}$/.test(username);
}

function isEnvPasscodeConfigured(): boolean {
  return Boolean(process.env.ADMIN_PASSCODE && process.env.ADMIN_PASSCODE.trim().length > 0);
}

export function isResendConfigured(): boolean {
  return Boolean(process.env.RESEND_API_KEY && process.env.RESEND_API_KEY.trim().length > 0);
}

export function isSmtpConfigured(): boolean {
  return Boolean(
    process.env.SMTP_USER &&
      process.env.SMTP_USER.trim().length > 0 &&
      process.env.SMTP_PASS &&
      process.env.SMTP_PASS.trim().length > 0
  );
}

export function isEmailDeliveryConfigured(): boolean {
  return isResendConfigured() || isSmtpConfigured();
}

function sanitizeHeaderDisplayName(raw?: string): string {
  if (!raw) return 'SIPRAM';
  return raw.replace(/[\r\n<>"]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 100) || 'SIPRAM';
}

function extractAddressFromHeader(raw: string): string {
  const angleMatch = raw.match(/<([^<>@\s]+@[^<>@\s]+)>/);
  if (angleMatch) return angleMatch[1].trim();
  return raw.trim();
}

function getEmailDomain(email: string): string {
  const parts = email.toLowerCase().split('@');
  return parts.length === 2 ? parts[1].trim() : '';
}

export async function sendTransactionalEmail(options: {
  toEmail: string;
  subject: string;
  textBody: string;
  htmlBody: string;
  fromName?: string;
  fromEmail?: string;
  replyTo?: string;
}): Promise<void> {
  const { toEmail, subject, textBody, htmlBody, fromName, fromEmail: customFromEmail, replyTo } =
    options;

  const cleanDisplayName = sanitizeHeaderDisplayName(fromName);
  const validAdminEmail =
    customFromEmail && isValidEmail(customFromEmail) && !customFromEmail.toLowerCase().endsWith('.local')
      ? customFromEmail.trim()
      : undefined;
  const validReplyTo =
    replyTo && isValidEmail(replyTo) && !replyTo.toLowerCase().endsWith('.local')
      ? replyTo.trim()
      : validAdminEmail;

  if (isResendConfigured()) {
    const envFromRaw = process.env.EMAIL_FROM?.trim();
    const envFromAddress = envFromRaw ? extractAddressFromHeader(envFromRaw) : 'onboarding@resend.dev';
    const sameDomain =
      Boolean(validAdminEmail) &&
      Boolean(envFromRaw) &&
      getEmailDomain(validAdminEmail!) === getEmailDomain(envFromAddress);

    const resolvedFromHeader = validAdminEmail
      ? sameDomain
        ? `${cleanDisplayName} <${validAdminEmail}>`
        : `${cleanDisplayName} (${validAdminEmail}) <${envFromAddress}>`
      : envFromRaw || `${cleanDisplayName} <onboarding@resend.dev>`;

    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${process.env.RESEND_API_KEY!.trim()}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: resolvedFromHeader,
        to: [toEmail],
        ...(validReplyTo ? { reply_to: validReplyTo } : {}),
        subject,
        text: textBody,
        html: htmlBody,
      }),
    });
    if (!response.ok) {
      const errText = await response.text().catch(() => '');
      throw new Error(`Resend API error (${response.status}): ${errText || 'Gagal mengirim email'}`);
    }
    return;
  }

  if (isSmtpConfigured()) {
    const smtpUser = process.env.SMTP_USER!.trim();
    const smtpPass = process.env.SMTP_PASS!.trim();
    const smtpHost =
      process.env.SMTP_HOST?.trim() ||
      (smtpUser.toLowerCase().endsWith('@gmail.com') ? 'smtp.gmail.com' : '');
    if (!smtpHost) {
      throw new Error('SMTP_HOST belum diisi pada konfigurasi server.');
    }
    const smtpPort = Number(process.env.SMTP_PORT || '465');
    const smtpSecure =
      process.env.SMTP_SECURE !== undefined
        ? process.env.SMTP_SECURE.trim().toLowerCase() === 'true'
        : smtpPort === 465;

    const envFromRaw = process.env.EMAIL_FROM?.trim();
    const fallbackAddress = envFromRaw ? extractAddressFromHeader(envFromRaw) : smtpUser;
    const isGmailSmtp = smtpHost.toLowerCase().includes('gmail.com');

    let resolvedFromHeader: string;
    if (validAdminEmail) {
      if (validAdminEmail.toLowerCase() === fallbackAddress.toLowerCase() || !isGmailSmtp) {
        resolvedFromHeader = `${cleanDisplayName} <${validAdminEmail}>`;
      } else {
        resolvedFromHeader = `${cleanDisplayName} (${validAdminEmail}) <${fallbackAddress}>`;
      }
    } else {
      resolvedFromHeader = envFromRaw || `${cleanDisplayName} <${smtpUser}>`;
    }

    const nodemailerMod = await import('nodemailer');
    const createTransport =
      nodemailerMod.createTransport ?? nodemailerMod.default?.createTransport;
    if (!createTransport) {
      throw new Error('Nodemailer tidak tersedia pada runtime server.');
    }
    const transporter = createTransport({
      host: smtpHost,
      port: smtpPort,
      secure: smtpSecure,
      auth: {
        user: smtpUser,
        pass: smtpPass,
      },
    });

    await transporter.sendMail({
      from: resolvedFromHeader,
      ...(validReplyTo ? { replyTo: validReplyTo } : {}),
      to: toEmail,
      subject,
      text: textBody,
      html: htmlBody,
    });
    return;
  }

  throw new Error('EMAIL_PROVIDER_NOT_CONFIGURED');
}

export function resolveAllowedGasWebAppUrl(rawUrl?: unknown): string | null {
  if (typeof rawUrl !== 'string') return null;
  const trimmed = rawUrl.trim();
  if (!trimmed || trimmed.length > 500) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return null;
    if (parsed.username || parsed.password) return null;
    const host = parsed.hostname.toLowerCase();
    if (host !== 'script.google.com' && host !== 'script.googleusercontent.com') {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

export async function sendViaGasEmailRelay(
  gasWebAppUrl: string,
  payload: {
    toEmail: string;
    subject: string;
    textBody: string;
    htmlBody: string;
    senderName?: string;
    replyTo?: string;
  }
): Promise<void> {
  const safeUrl = resolveAllowedGasWebAppUrl(gasWebAppUrl);
  if (!safeUrl) {
    throw new Error('URL Google Apps Script tidak valid (harus HTTPS script.google.com).');
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 9000);
  try {
    const response = await fetch(safeUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      redirect: 'follow',
      signal: controller.signal,
      body: JSON.stringify({
        action: 'sendMemberEmail',
        toEmail: payload.toEmail,
        subject: payload.subject,
        textBody: payload.textBody,
        htmlBody: payload.htmlBody,
        senderName: payload.senderName || 'SIPRAM',
        ...(payload.replyTo ? { replyTo: payload.replyTo } : {}),
      }),
    });

    if (!response.ok) {
      throw new Error(`GAS Email Relay merespons HTTP ${response.status}`);
    }

    const rawText = await response.text().catch(() => '');
    if (rawText.trim()) {
      try {
        const parsed = JSON.parse(rawText) as { ok?: boolean; error?: string };
        if (parsed.ok === false) {
          throw new Error(parsed.error || 'Google Apps Script menolak permintaan pengiriman email.');
        }
      } catch (parseErr) {
        if (parseErr instanceof Error && parseErr.message.includes('Google Apps Script')) {
          throw parseErr;
        }
      }
    }
  } finally {
    clearTimeout(timer);
  }
}

export async function readPengaturanSettingsForEmail(): Promise<{
  formulirAnggotaAktif?: boolean;
  namaGugusDepan?: string;
  namaAdmin?: string;
  emailAdmin?: string;
  gasWebAppUrl?: string;
}> {
  try {
    const snap = await Promise.race([
      getDoc(doc(firestore, PENGATURAN_COLLECTION, 'default')),
      new Promise<null>((_, reject) => setTimeout(() => reject(new Error('timeout')), 2500)),
    ]);
    if (snap && snap.exists()) {
      return snap.data() as {
        formulirAnggotaAktif?: boolean;
        namaGugusDepan?: string;
        namaAdmin?: string;
        emailAdmin?: string;
        gasWebAppUrl?: string;
      };
    }
  } catch {
    // Fallback to empty defaults when settings fetch times out
  }
  return {};
}

async function deliverMemberWelcomeEmail(options: {
  toEmail: string;
  nama: string;
  nta: string;
  golongan: string;
  tingkatan: string;
  ambalan: string;
  pangkalan?: string;
  username: string;
  password: string;
  loginUrl: string;
  downloadUrl: string;
  settingsData: {
    namaGugusDepan?: string;
    namaAdmin?: string;
    emailAdmin?: string;
    gasWebAppUrl?: string;
  };
}): Promise<{ emailSent: boolean; emailProvider?: 'resend' | 'smtp' | 'gas'; emailError?: string }> {
  const namaGugusDepan = options.settingsData.namaGugusDepan?.trim() || 'DKR Selaawi';
  const senderName = options.settingsData.namaAdmin?.trim()
    ? `${options.settingsData.namaAdmin.trim()} — ${namaGugusDepan}`
    : `Pengurus ${namaGugusDepan}`;
  const replyTo = options.settingsData.emailAdmin?.trim() || undefined;

  const emailPayload = buildMemberWelcomeEmail({
    nama: options.nama,
    nta: options.nta,
    golongan: options.golongan,
    tingkatan: options.tingkatan,
    ambalan: options.ambalan,
    pangkalan: options.pangkalan,
    namaGugusDepan,
    username: options.username,
    password: options.password,
    loginUrl: options.loginUrl,
    downloadUrl: options.downloadUrl,
    senderName,
    senderEmail: replyTo,
  });

  if (isEmailDeliveryConfigured()) {
    try {
      await Promise.race([
        sendTransactionalEmail({
          toEmail: options.toEmail,
          subject: emailPayload.subject,
          textBody: emailPayload.textBody,
          htmlBody: emailPayload.htmlBody,
          fromName: `SIPRAM ${namaGugusDepan}`,
          replyTo,
        }),
        new Promise<never>((_, reject) =>
          setTimeout(() => reject(new Error('Timeout mengirim email melalui server.')), 9000)
        ),
      ]);
      return {
        emailSent: true,
        emailProvider: isResendConfigured() ? 'resend' : 'smtp',
      };
    } catch (mailErr) {
      return {
        emailSent: false,
        emailError:
          mailErr instanceof Error
            ? mailErr.message
            : 'Gagal mengirim email akun anggota.',
      };
    }
  }

  const safeGasUrl = resolveAllowedGasWebAppUrl(options.settingsData.gasWebAppUrl);
  if (safeGasUrl) {
    try {
      await sendViaGasEmailRelay(safeGasUrl, {
        toEmail: options.toEmail,
        subject: emailPayload.subject,
        textBody: emailPayload.textBody,
        htmlBody: emailPayload.htmlBody,
        senderName: `SIPRAM ${namaGugusDepan}`,
        replyTo,
      });
      return {
        emailSent: true,
        emailProvider: 'gas',
      };
    } catch (gasErr) {
      return {
        emailSent: false,
        emailError:
          gasErr instanceof Error
            ? `Relay Apps Script gagal: ${gasErr.message}`
            : 'Gagal mengirim email melalui relay Apps Script.',
      };
    }
  }

  return {
    emailSent: false,
    emailError:
      'Layanan email server belum aktif. Atur SMTP_USER & SMTP_PASS (Gmail App Password) atau RESEND_API_KEY di Secrets/Environment Variables server.',
  };
}

async function sendOtpEmail(options: {
  toEmail: string;
  username: string;
  otpCode: string;
  purpose: OtpPurpose;
}): Promise<void> {
  const { toEmail, username, otpCode, purpose } = options;
  const subject =
    purpose === 'register'
      ? `Kode OTP Pendaftaran SIPRAM: ${otpCode}`
      : `Kode OTP Reset Kata Sandi SIPRAM: ${otpCode}`;

  const heading =
    purpose === 'register'
      ? 'Verifikasi Pendaftaran Akun SIPRAM'
      : 'Permintaan Reset Kata Sandi SIPRAM';

  const intro =
    purpose === 'register'
      ? `Halo ${username || 'Pengguna'}, gunakan kode OTP berikut untuk menyelesaikan pendaftaran akun SIPRAM Anda:`
      : `Halo ${username || 'Pengguna'}, gunakan kode OTP berikut untuk mengatur ulang kata sandi akun SIPRAM Anda:`;

  const textBody = `${heading}\n\n${intro}\n\nKode OTP: ${otpCode}\n\nKode ini berlaku selama 10 menit. Jangan bagikan kode ini kepada siapa pun.`;

  const htmlBody = `
    <div style="font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 520px; margin: 0 auto; background: #14050A; color: #F8EEF1; border: 1px solid #3D1A26; border-radius: 16px; padding: 28px;">
      <div style="font-size: 13px; letter-spacing: 0.08em; text-transform: uppercase; color: #FDA4AF; font-weight: 700;">SIPRAM</div>
      <h2 style="margin: 8px 0 12px; font-size: 20px; color: #FFFFFF;">${heading}</h2>
      <p style="font-size: 14px; line-height: 1.6; color: #DFC7CF; margin: 0 0 20px;">${intro}</p>
      <div style="background: #220911; border: 1px solid #800020; border-radius: 12px; padding: 18px; text-align: center; margin-bottom: 20px;">
        <div style="font-size: 11px; text-transform: uppercase; letter-spacing: 0.12em; color: #B894A1; margin-bottom: 6px;">Kode Verifikasi OTP</div>
        <div style="font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; font-variant-numeric: tabular-nums; font-size: 32px; font-weight: 800; letter-spacing: 0.25em; color: #FFFFFF;">${otpCode}</div>
      </div>
      <p style="font-size: 12px; line-height: 1.5; color: #B894A1; margin: 0;">
        Kode berlaku selama <strong>10 menit</strong>. Abaikan email ini jika Anda tidak merasa melakukan permintaan ini.
      </p>
    </div>
  `;

  await sendTransactionalEmail({
    toEmail,
    subject,
    textBody,
    htmlBody,
  });
}

async function findUserByIdentifier(identifier: string): Promise<StoredUserRecord | null> {
  const lower = identifier.trim().toLowerCase();
  if (!lower) return null;

  const colRef = collection(firestore, USERS_COLLECTION);
  const byUsername = await getDocs(query(colRef, where('usernameLower', '==', lower), limit(1)));
  if (!byUsername.empty) {
    return byUsername.docs[0].data() as StoredUserRecord;
  }

  const byEmail = await getDocs(query(colRef, where('emailLower', '==', lower), limit(1)));
  if (!byEmail.empty) {
    return byEmail.docs[0].data() as StoredUserRecord;
  }

  return null;
}

async function findUserById(uid: string): Promise<StoredUserRecord | null> {
  const snap = await getDoc(doc(firestore, USERS_COLLECTION, uid));
  if (!snap.exists()) return null;
  return snap.data() as StoredUserRecord;
}

async function checkHasAnyUsers(): Promise<boolean> {
  const snap = await getDocs(query(collection(firestore, USERS_COLLECTION), limit(1)));
  return !snap.empty;
}

function sanitizeFirestoreDocServer<T>(value: T): T {
  if (value === null || value === undefined) return value;
  if (Array.isArray(value)) {
    return value
      .filter((item) => item !== undefined)
      .map((item) => sanitizeFirestoreDocServer(item)) as unknown as T;
  }
  if (typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v === undefined) continue;
      if (typeof v === 'string' && v.length > 850_000) continue;
      out[k] = sanitizeFirestoreDocServer(v);
    }
    return out as T;
  }
  return value;
}

function resolveSafeAppOrigin(req: AuthRequestLike, candidateOrigin?: unknown): string {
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
      // Ignore malformed candidate origin and fall back to request headers
    }
  }

  return requestOrigin || 'https://sipram.app';
}

export function resolveMemberLoginUrl(req: AuthRequestLike, candidateOrigin?: unknown): string {
  const envLoginUrl = readServerEnv(process.env.APP_LOGIN_URL);
  if (envLoginUrl) {
    try {
      const parsed = new URL(envLoginUrl);
      if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
        return parsed.toString();
      }
    } catch {
      // Ignore malformed APP_LOGIN_URL and fall back to derived app origin
    }
  }
  const safeOrigin = resolveSafeAppOrigin(req, candidateOrigin);
  return `${safeOrigin}/?app=anggota`;
}

async function findMemberCredentialByIdentifier(
  identifier: string
): Promise<StoredMemberCredentialRecord | null> {
  const trimmed = identifier.trim();
  const lower = trimmed.toLowerCase();
  const upper = trimmed.toUpperCase();
  if (!lower) return null;

  const colRef = collection(firestore, MEMBER_CREDENTIALS_COLLECTION);
  const byUsername = await getDocs(query(colRef, where('usernameLower', '==', lower), limit(1)));
  if (!byUsername.empty) {
    return byUsername.docs[0].data() as StoredMemberCredentialRecord;
  }

  const byEmailLower = await getDocs(query(colRef, where('emailLower', '==', lower), limit(1)));
  if (!byEmailLower.empty) {
    return byEmailLower.docs[0].data() as StoredMemberCredentialRecord;
  }

  const byEmail = await getDocs(query(colRef, where('email', '==', lower), limit(1)));
  if (!byEmail.empty) {
    return byEmail.docs[0].data() as StoredMemberCredentialRecord;
  }

  const byNtaExact = await getDocs(query(colRef, where('nta', '==', trimmed), limit(1)));
  if (!byNtaExact.empty) {
    return byNtaExact.docs[0].data() as StoredMemberCredentialRecord;
  }

  if (upper !== trimmed) {
    const byNtaUpper = await getDocs(query(colRef, where('nta', '==', upper), limit(1)));
    if (!byNtaUpper.empty) {
      return byNtaUpper.docs[0].data() as StoredMemberCredentialRecord;
    }
  }

  return null;
}

async function findMemberCredentialById(uid: string): Promise<StoredMemberCredentialRecord | null> {
  const snap = await getDoc(doc(firestore, MEMBER_CREDENTIALS_COLLECTION, uid));
  if (!snap.exists()) return null;
  return snap.data() as StoredMemberCredentialRecord;
}

async function findMemberCredentialByEmail(
  emailLower: string
): Promise<StoredMemberCredentialRecord | null> {
  const snap = await getDocs(
    query(
      collection(firestore, MEMBER_CREDENTIALS_COLLECTION),
      where('emailLower', '==', emailLower),
      limit(1)
    )
  );
  if (snap.empty) return null;
  return snap.docs[0].data() as StoredMemberCredentialRecord;
}

async function isUsernameTakenAnywhere(usernameLower: string, excludeMemberUid?: string): Promise<boolean> {
  const [staffSnap, memberSnap, accountSnap] = await Promise.all([
    getDocs(
      query(collection(firestore, USERS_COLLECTION), where('usernameLower', '==', usernameLower), limit(1))
    ),
    getDocs(
      query(
        collection(firestore, MEMBER_CREDENTIALS_COLLECTION),
        where('usernameLower', '==', usernameLower),
        limit(1)
      )
    ),
    getDocs(
      query(
        collection(firestore, MEMBER_ACCOUNTS_COLLECTION),
        where('username', '==', usernameLower),
        limit(1)
      )
    ),
  ]);

  if (!staffSnap.empty) return true;
  if (!memberSnap.empty) {
    const existing = memberSnap.docs[0].data() as StoredMemberCredentialRecord;
    if (!excludeMemberUid || existing.uid !== excludeMemberUid) {
      return true;
    }
  }
  if (!accountSnap.empty) {
    const existingAcc = accountSnap.docs[0].data() as MemberAccountDoc;
    if (!excludeMemberUid || existingAcc.uid !== excludeMemberUid) {
      return true;
    }
  }
  return false;
}

async function isEmailTakenByOtherMember(
  emailLower: string,
  excludeMemberUid?: string
): Promise<boolean> {
  const [credSnap, accSnap] = await Promise.all([
    getDocs(
      query(
        collection(firestore, MEMBER_CREDENTIALS_COLLECTION),
        where('emailLower', '==', emailLower),
        limit(5)
      )
    ),
    getDocs(
      query(
        collection(firestore, MEMBER_ACCOUNTS_COLLECTION),
        where('email', '==', emailLower),
        limit(5)
      )
    ),
  ]);

  for (const d of credSnap.docs) {
    const rec = d.data() as StoredMemberCredentialRecord;
    if (!excludeMemberUid || rec.uid !== excludeMemberUid) {
      return true;
    }
  }
  for (const d of accSnap.docs) {
    const rec = d.data() as MemberAccountDoc;
    if (!excludeMemberUid || rec.uid !== excludeMemberUid) {
      return true;
    }
  }
  return false;
}

async function generateUniqueMemberUsername(nama: string, emailLower: string): Promise<string> {
  const nameTokens = nama
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  let base = nameTokens.slice(0, 2).join('.');
  if (!base) {
    base = emailLower.split('@')[0]?.replace(/[^a-z0-9._-]/g, '') || 'anggota';
  }
  base = base.replace(/^\.+|\.+$/g, '').slice(0, 20);
  if (base.length < 3) {
    base = `anggota.${base || 'dkr'}`.slice(0, 20);
  }

  for (let attempt = 0; attempt < 10; attempt += 1) {
    const suffix = attempt === 0 ? String(crypto.randomInt(10, 99)) : String(crypto.randomInt(100, 9999));
    const candidate = `${base}${suffix}`.slice(0, 32);
    if (isValidUsername(candidate) && !(await isUsernameTakenAnywhere(candidate.toLowerCase()))) {
      return candidate;
    }
  }

  return `anggota${crypto.randomInt(100000, 999999)}`;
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

async function resolveMemberAccountDoc(cred: StoredMemberCredentialRecord): Promise<MemberAccountDoc> {
  const accSnap = await getDoc(doc(firestore, MEMBER_ACCOUNTS_COLLECTION, cred.uid));
  if (accSnap.exists()) {
    const existing = accSnap.data() as MemberAccountDoc;
    return {
      ...existing,
      username: existing.username || cred.username,
      authProvider: existing.authProvider || 'credentials',
    };
  }
  return {
    uid: cred.uid,
    username: cred.username,
    email: cred.email,
    nama: cred.nama,
    nta: cred.nta,
    anggotaId: cred.anggotaId,
    gender: 'Pa',
    golongan: 'Penegak',
    tingkatan: 'Calon',
    ambalan: 'DKR Selaawi',
    registeredAt: cred.createdAt,
    updatedAt: cred.updatedAt,
    authProvider: 'credentials',
  };
}

function safeUserResponse(user: {
  id: string;
  username: string;
  email: string;
  role: string;
  accountType?: AccountType;
  permissions?: Partial<UserPermissions>;
  allowedMenus?: ManagedMenuId[];
  createdAt?: string;
  updatedAt?: string;
  isEnvAdmin?: boolean;
}) {
  const access = resolveUserAccess(user);
  const resolvedRole =
    access.accountType === 'admin_utama' && user.role === 'Admin SIPRAM'
      ? 'Admin Utama'
      : user.role || DEFAULT_ROLE_LABELS[access.accountType];
  return {
    id: user.id,
    username: user.username,
    email: user.email,
    role: resolvedRole,
    accountType: access.accountType,
    permissions: access.permissions,
    allowedMenus: access.allowedMenus,
    ...(user.createdAt ? { createdAt: user.createdAt } : {}),
    ...(user.updatedAt ? { updatedAt: user.updatedAt } : {}),
    ...(user.isEnvAdmin ? { isEnvAdmin: true } : {}),
  };
}

async function requireAdminUtama(
  req: AuthRequestLike,
  res: AuthResponseLike
): Promise<SessionPayload | null> {
  const token = extractBearerToken(req);
  const session = token ? verifySessionToken(token) : null;
  if (!session) {
    res.status(401).json({ error: 'Sesi login tidak valid atau telah berakhir.' });
    return null;
  }

  if (session.isEnvAdmin) {
    return session;
  }

  const user = await findUserById(session.uid);
  if (!user) {
    res.status(401).json({ error: 'Akun pengguna tidak ditemukan atau telah dihapus.' });
    return null;
  }

  const access = resolveUserAccess(user);
  if (access.accountType !== 'admin_utama') {
    res.status(403).json({
      error: 'Akses ditolak. Fitur manajemen akun hanya tersedia untuk Admin Utama.',
    });
    return null;
  }

  return {
    ...session,
    accountType: access.accountType,
    permissions: access.permissions,
    allowedMenus: access.allowedMenus,
    role: user.role,
  };
}

async function getFirebaseAdminAuthForVerify() {
  const projectId = firebaseServerConfig.projectId;
  if (!projectId || projectId === 'remixed-project-id') {
    return null;
  }
  const [{ getApp: getAdminApp, getApps: getAdminApps, initializeApp: initializeAdminApp }, { getAuth: getAdminAuth }] =
    await Promise.all([import('firebase-admin/app'), import('firebase-admin/auth')]);
  const adminApp =
    getAdminApps().length > 0 ? getAdminApp() : initializeAdminApp({ projectId });
  return getAdminAuth(adminApp);
}

async function resolveAdminSession(req: AuthRequestLike): Promise<SessionPayload | null> {
  const token = extractBearerToken(req);
  if (!token) return null;

  const hmacSession = verifySessionToken(token);
  if (hmacSession) {
    if (hmacSession.isEnvAdmin) {
      return hmacSession;
    }
    const user = await findUserById(hmacSession.uid);
    if (!user) return null;
    const access = resolveUserAccess(user);
    return {
      ...hmacSession,
      accountType: access.accountType,
      permissions: access.permissions,
      allowedMenus: access.allowedMenus,
      role: user.role,
    };
  }

  if (
    process.env.NODE_ENV !== 'production' &&
    (token === 'local-admin-token-aistudio-preview' || token === 'local-admin-token-admin123')
  ) {
    return {
      uid: 'aistudio-preview-admin',
      sub: 'Administrator',
      email: 'admin.dkrselaawi@gmail.com',
      role: 'Admin Utama',
      accountType: 'admin_utama',
      permissions: { canCreate: true, canEdit: true, canDelete: true },
      allowedMenus: [...ALL_MANAGED_MENUS],
      jti: 'aistudio-preview',
      exp: Date.now() + 3600_000,
      isEnvAdmin: true,
    };
  }

  try {
    const adminAuth = await getFirebaseAdminAuthForVerify();
    if (!adminAuth) return null;
    const decoded = await adminAuth.verifyIdToken(token);
    const decodedEmail = (decoded.email || '').trim().toLowerCase();
    const isOwnerEmail = decodedEmail === 'admin.dkrselaawi@gmail.com';
    const allowedUids = [
      process.env.VITE_UID_ORANG_1,
      process.env.VITE_UID_ORANG_2,
      process.env.ADMIN_UIDS,
    ]
      .flatMap((v) => (typeof v === 'string' ? v.split(',') : []))
      .map((v) => v.trim())
      .filter((uid) => Boolean(uid) && uid !== 'UID_ORANG_1' && uid !== 'UID_ORANG_2');

    if (allowedUids.length > 0) {
      if (!isOwnerEmail && !allowedUids.includes(decoded.uid)) {
        return null;
      }
    } else if (!isOwnerEmail) {
      const settingsData = await readPengaturanSettingsForEmail();
      const settingsAdminEmail = settingsData.emailAdmin?.trim().toLowerCase() || '';
      const isSettingsAdmin = Boolean(settingsAdminEmail && decodedEmail === settingsAdminEmail);
      if (!isSettingsAdmin) {
        const memberSnap = await getDoc(doc(firestore, MEMBER_ACCOUNTS_COLLECTION, decoded.uid));
        if (memberSnap.exists()) {
          return null;
        }
      }
    }

    return {
      uid: decoded.uid,
      sub: (typeof decoded.name === 'string' && decoded.name.trim()) || decodedEmail || 'Admin Utama',
      email: decodedEmail,
      role: 'Admin Utama',
      accountType: 'admin_utama',
      permissions: { canCreate: true, canEdit: true, canDelete: true },
      allowedMenus: [...ALL_MANAGED_MENUS],
      jti: decoded.uid,
      exp: typeof decoded.exp === 'number' ? decoded.exp * 1000 : Date.now() + 3600_000,
      isEnvAdmin: true,
    };
  } catch {
    return null;
  }
}

export async function handleAuthAction(
  action: string,
  req: AuthRequestLike,
  res: AuthResponseLike
): Promise<void> {
  const method = (req.method || 'GET').toUpperCase();
  const clientIp = getClientIp(req);

  try {
    if (action === 'status' && method === 'GET') {
      let hasUsers = false;
      try {
        hasUsers = await checkHasAnyUsers();
      } catch {
        hasUsers = false;
      }
      const envAdminEnabled = isEnvPasscodeConfigured();
      res.status(200).json({
        configured: hasUsers || envAdminEnabled,
        hasUsers,
        envAdminEnabled,
        emailDeliveryConfigured: isEmailDeliveryConfigured(),
        publicRegistrationEnabled: false,
      });
      return;
    }

    if (
      (action === 'register-request-otp' || action === 'register-verify') &&
      method === 'POST'
    ) {
      res.status(403).json({
        error:
          'Pendaftaran akun publik dinonaktifkan. Akun baru hanya dapat dibuat oleh Admin Utama melalui menu Pengaturan.',
      });
      return;
    }

    if (action === 'login' && method === 'POST') {
      if (!checkRateLimit(`login:${clientIp}`, 25, 10 * 60 * 1000)) {
        res.status(429).json({
          error: 'Terlalu banyak percobaan masuk. Coba lagi beberapa menit lagi.',
        });
        return;
      }

      const body = (req.body ?? {}) as { identifier?: unknown; username?: unknown; password?: unknown };
      const rawIdentifier =
        typeof body.identifier === 'string'
          ? body.identifier.trim()
          : typeof body.username === 'string'
            ? body.username.trim()
            : '';
      const password = typeof body.password === 'string' ? body.password : '';

      if (!rawIdentifier || !password) {
        res.status(400).json({ error: 'Username/email dan kata sandi wajib diisi.' });
        return;
      }

      if (isEnvPasscodeConfigured()) {
        const envUser = process.env.ADMIN_USERNAME?.trim() || 'admin';
        const envPass = process.env.ADMIN_PASSCODE!.trim();
        if (rawIdentifier.toLowerCase() === envUser.toLowerCase()) {
          if (!timingSafeTextEqual(password, envPass)) {
            res.status(401).json({ error: 'Username/email atau kata sandi tidak sesuai.' });
            return;
          }
          const envSessionUser = {
            id: 'env-admin',
            username: envUser,
            email: `${envUser}@env.local`,
            role: 'Admin Utama',
            accountType: 'admin_utama' as AccountType,
            permissions: { canCreate: true, canEdit: true, canDelete: true },
            allowedMenus: [...ALL_MANAGED_MENUS],
            isEnvAdmin: true,
          };
          const token = signSessionToken(envSessionUser);
          res.status(200).json({
            token,
            user: safeUserResponse(envSessionUser),
          });
          return;
        }
      }

      const user = await findUserByIdentifier(rawIdentifier);
      if (user) {
        const passOk = verifyPasswordScrypt(password, user.salt, user.hash);
        if (!passOk) {
          res.status(401).json({ error: 'Username/email atau kata sandi tidak sesuai.' });
          return;
        }
        const token = signSessionToken(user);
        res.status(200).json({
          accountScope: 'staff',
          token,
          user: safeUserResponse(user),
        });
        return;
      }

      const memberCred = await findMemberCredentialByIdentifier(rawIdentifier);
      if (memberCred) {
        const passOk = verifyPasswordScrypt(password, memberCred.salt, memberCred.hash);
        if (!passOk) {
          res.status(401).json({ error: 'Username/email atau kata sandi tidak sesuai.' });
          return;
        }
        const memberProfile = await resolveMemberAccountDoc(memberCred);
        const token = signMemberSessionToken({
          uid: memberCred.uid,
          username: memberCred.username,
          email: memberCred.email,
          anggotaId: memberCred.anggotaId,
          nta: memberCred.nta,
        });
        res.status(200).json({
          ok: true,
          accountScope: 'member',
          token,
          username: memberCred.username,
          memberProfile,
        });
        return;
      }

      res.status(401).json({ error: 'Username/email atau kata sandi tidak sesuai.' });
      return;
    }

    if (action === 'public-member-register' && method === 'POST') {
      await handlePublicMemberRegister(req, res, clientIp);
      return;
    }

    if (action === 'public-org-register' && method === 'POST') {
      if (!checkRateLimit(`public-org-reg:${clientIp}`, 15, 10 * 60 * 1000)) {
        res.status(429).json({
          error: 'Terlalu banyak percobaan pendaftaran organisasi. Coba lagi beberapa saat lagi.',
        });
        return;
      }

      const withTimeout = <T,>(promise: Promise<T>, ms: number, label: string): Promise<T> =>
        new Promise<T>((resolve, reject) => {
          const timer = setTimeout(() => reject(new Error(`Timeout: ${label}`)), ms);
          promise
            .then((val) => {
              clearTimeout(timer);
              resolve(val);
            })
            .catch((err) => {
              clearTimeout(timer);
              reject(err);
            });
        });

      const body = (req.body ?? {}) as Record<string, unknown>;
      const cleanNama = typeof body.nama === 'string' ? body.nama.trim().slice(0, 120) : '';
      const validJenis = [
        'Ambacana',
        'Ambalan',
        'Racana',
        'Ambalan (Pa)',
        'Ambalan (Pi)',
        'Racana (Pa)',
        'Racana (Pi)',
        'Satuan Karya (Saka)',
        'Satuan Komunitas (Sako)',
        'Dewan Kerja Ranting',
        'Unit Kegiatan',
        'Unit Protokol',
        'Unit Media Informasi',
      ] as const;
      const jenis = validJenis.includes(body.jenis as (typeof validJenis)[number])
        ? (body.jenis as (typeof validJenis)[number])
        : 'Ambalan';
      const cleanPangkalan =
        typeof body.pangkalan === 'string' ? body.pangkalan.trim().slice(0, 120) : '';
      const cleanPembina =
        typeof body.pembina === 'string' ? body.pembina.trim().slice(0, 120) : '';
      const cleanKetua = typeof body.ketua === 'string' ? body.ketua.trim().slice(0, 120) : '';
      const cleanEmailRaw = typeof body.email === 'string' ? body.email.trim() : '';
      const emailLower = cleanEmailRaw.toLowerCase();
      const cleanPhone =
        typeof body.telepon === 'string' ? body.telepon.trim().slice(0, 40) : '';
      const cleanAlamat =
        typeof body.alamat === 'string' ? body.alamat.trim().slice(0, 300) : '';
      const cleanKodeInput =
        typeof body.kode === 'string' ? body.kode.trim().slice(0, 32) : '';
      const requestedUsername =
        typeof body.username === 'string' ? body.username.trim().slice(0, 32) : '';
      const requestedPassword =
        typeof body.password === 'string' ? body.password : '';
      const logo =
        typeof body.logo === 'string' &&
        body.logo.startsWith('data:image/') &&
        body.logo.length <= 850_000
          ? body.logo
          : undefined;

      if (cleanNama.length < 2) {
        res.status(400).json({ error: 'Nama organisasi / ambalan wajib diisi minimal 2 karakter.' });
        return;
      }
      if (cleanPangkalan.length < 2) {
        res.status(400).json({ error: 'Nama pangkalan / sekolah / kampus wajib diisi.' });
        return;
      }
      if (cleanPhone.length < 5) {
        res.status(400).json({ error: 'Nomor telepon / WhatsApp aktif wajib diisi.' });
        return;
      }
      if (!isValidEmail(emailLower) || emailLower.endsWith('.local')) {
        res.status(400).json({
          error: 'Alamat email organisasi aktif wajib diisi dengan format yang valid.',
        });
        return;
      }
      if (requestedUsername && !isValidUsername(requestedUsername)) {
        res.status(400).json({
          error:
            'Username hanya boleh berisi huruf, angka, titik, garis bawah, atau tanda hubung (3–32 karakter).',
        });
        return;
      }
      if (requestedPassword && requestedPassword.length < 6) {
        res.status(400).json({ error: 'Kata sandi minimal terdiri dari 6 karakter.' });
        return;
      }

      let existingCred: StoredMemberCredentialRecord | null = null;
      try {
        existingCred = await withTimeout(
          findMemberCredentialByEmail(emailLower),
          3500,
          'find_org_email'
        );
      } catch (err: any) {
        console.warn('Backend: findMemberCredentialByEmail (org) skipped/timeout', {
          code: err?.code,
          message: err?.message,
        });
      }
      if (existingCred) {
        res.status(409).json({
          error:
            'Alamat email ini sudah terdaftar. Silakan masuk melalui tab Organisasi menggunakan username dan kata sandi Anda.',
        });
        return;
      }

      let username = '';
      if (requestedUsername) {
        if (await isUsernameTakenAnywhere(requestedUsername.toLowerCase())) {
          res.status(409).json({
            error: `Username "${requestedUsername}" sudah digunakan akun lain. Pilih username berbeda.`,
          });
          return;
        }
        username = requestedUsername;
      } else {
        try {
          username = await withTimeout(
            generateUniqueMemberUsername(cleanNama, emailLower),
            3500,
            'generate_org_username'
          );
        } catch {
          const base =
            emailLower.split('@')[0]?.replace(/[^a-z0-9._-]/g, '').slice(0, 14) || 'organisasi';
          username = `${base}.${crypto.randomInt(100, 9999)}`;
        }
      }

      const nowIso = new Date().toISOString();
      const orgId = Date.now();
      const uid = `org_${crypto.randomUUID()}`;
      const generatedKode =
        cleanKodeInput || `ORG-${String(new Date().getFullYear()).slice(-2)}-${crypto.randomInt(100, 999)}`;
      const plainPassword = requestedPassword || generateSecureMemberPassword();
      const salt = crypto.randomBytes(16).toString('hex');
      const hash = hashPasswordScrypt(plainPassword, salt);

      const newOrganisasiDoc = sanitizeFirestoreDocServer({
        id: orgId,
        kode: generatedKode,
        nama: cleanNama,
        jenis,
        pangkalan: cleanPangkalan,
        jumlahAnggota: 0,
        pembina: cleanPembina || '-',
        ketua: cleanKetua || undefined,
        email: emailLower,
        telepon: cleanPhone,
        alamat: cleanAlamat || undefined,
        logo: logo || undefined,
      });

      const accountDisplayName = cleanKetua || cleanPembina || `Pengurus ${cleanNama}`;
      const newOrgAccountDoc: MemberAccountDoc = sanitizeFirestoreDocServer({
        uid,
        username,
        email: emailLower,
        nama: accountDisplayName,
        photoURL: logo || undefined,
        nta: 'ORG',
        anggotaId: orgId,
        gender: 'Pa',
        golongan: 'Penegak',
        tingkatan: '-',
        ambalan: cleanNama,
        pangkalan: cleanPangkalan,
        noTelepon: cleanPhone,
        alamatLengkap: cleanAlamat || undefined,
        registeredAt: nowIso,
        updatedAt: nowIso,
        authProvider: 'credentials',
        accountRole: 'ambalan',
      });

      const newOrgCredDoc: StoredMemberCredentialRecord = {
        uid,
        anggotaId: orgId,
        nta: 'ORG',
        username,
        usernameLower: username.toLowerCase(),
        email: emailLower,
        emailLower,
        nama: accountDisplayName,
        salt,
        hash,
        createdAt: nowIso,
        updatedAt: nowIso,
      };

      try {
        await withTimeout(
          Promise.all([
            setDoc(doc(firestore, ORGANISASI_COLLECTION, String(orgId)), newOrganisasiDoc, {
              merge: true,
            }),
            setDoc(doc(firestore, MEMBER_ACCOUNTS_COLLECTION, uid), newOrgAccountDoc),
            setDoc(doc(firestore, MEMBER_CREDENTIALS_COLLECTION, uid), newOrgCredDoc),
          ]),
          10000,
          'save_org_docs'
        );
      } catch (saveErr: any) {
        const code = String(saveErr?.code || '').trim();
        const message = String(saveErr?.message || '').trim();
        console.warn('Backend: Failed/timed out saving organization docs', {
          projectId: firebaseServerConfig.projectId,
          code,
          message,
        });
        res.status(503).json({
          error: message.includes('timeout')
            ? `Koneksi ke database (${firebaseServerConfig.projectId}) melewati batas waktu. Silakan coba kirim ulang.`
            : `Database pendaftaran (${firebaseServerConfig.projectId}) belum merespons${code ? ` (${code})` : ''}. Coba lagi nanti.`,
        });
        return;
      }

      const settingsData = await readPengaturanSettingsForEmail();
      const safeOrigin = resolveSafeAppOrigin(req, body.appOrigin);
      const loginUrl = `${safeOrigin}/?app=organisasi`;
      const downloadUrl = `${safeOrigin}/?app=organisasi`;

      const mailDelivery = await deliverMemberWelcomeEmail({
        toEmail: emailLower,
        nama: cleanNama,
        nta: generatedKode,
        golongan: jenis,
        tingkatan: '-',
        ambalan: cleanNama,
        pangkalan: cleanPangkalan,
        username,
        password: plainPassword,
        loginUrl,
        downloadUrl,
        settingsData,
      });

      res.status(201).json({
        ok: true,
        organisasi: newOrganisasiDoc,
        account: newOrgAccountDoc,
        credentials: {
          username,
          password: plainPassword,
          loginUrl,
        },
        emailSent: mailDelivery.emailSent,
        ...(mailDelivery.emailProvider ? { emailProvider: mailDelivery.emailProvider } : {}),
        ...(mailDelivery.emailError ? { emailError: mailDelivery.emailError } : {}),
      });
      return;
    }

    if (action === 'admin-provision-member' && method === 'POST') {
      const session = await resolveAdminSession(req);
      if (!session) {
        res.status(401).json({ error: 'Sesi admin tidak valid atau telah berakhir.' });
        return;
      }
      if (
        session.accountType !== 'admin_utama' &&
        !session.permissions.canCreate &&
        !session.permissions.canEdit &&
        !session.allowedMenus.includes('kelola-aplikasi')
      ) {
        res.status(403).json({ error: 'Anda tidak memiliki izin membuat atau mengirim akun anggota.' });
        return;
      }
      if (!checkRateLimit(`admin-provision:${session.uid}:${clientIp}`, 60, 10 * 60 * 1000)) {
        res.status(429).json({
          error: 'Terlalu banyak permintaan pengelolaan akun anggota. Tunggu sebentar lalu coba lagi.',
        });
        return;
      }

      const body = (req.body ?? {}) as Record<string, unknown>;
      const cleanNama = typeof body.nama === 'string' ? body.nama.trim().slice(0, 120) : '';
      const cleanEmailRaw = typeof body.email === 'string' ? body.email.trim() : '';
      const emailLower = cleanEmailRaw.toLowerCase();
      const rawNta = typeof body.nta === 'string' ? body.nta.trim().slice(0, 50) : '';
      const cleanAmbalan = typeof body.ambalan === 'string' ? body.ambalan.trim().slice(0, 120) : '';
      const cleanPangkalan = typeof body.pangkalan === 'string' ? body.pangkalan.trim().slice(0, 120) : '';
      const cleanPhone = typeof body.noTelepon === 'string' ? body.noTelepon.trim().slice(0, 40) : '';
      const alamatLengkap =
        typeof body.alamatLengkap === 'string' ? body.alamatLengkap.trim().slice(0, 300) : undefined;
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
      const anggotaId =
        typeof body.anggotaId === 'number' && Number.isFinite(body.anggotaId)
          ? Math.trunc(body.anggotaId)
          : undefined;
      const targetUidInput = typeof body.uid === 'string' ? body.uid.trim().slice(0, 120) : '';
      const requestedUsername =
        typeof body.username === 'string' ? body.username.trim().slice(0, 40) : '';
      const requestedPassword =
        typeof body.password === 'string' ? body.password : '';
      const accountRole = body.accountRole === 'ambalan' ? 'ambalan' : 'anggota';
      const resetIfExists = body.resetIfExists === true;
      const shouldSendEmail = body.sendEmail !== false;

      if (cleanNama.length < 2) {
        res.status(400).json({ error: 'Nama lengkap anggota wajib diisi.' });
        return;
      }
      if (!isValidEmail(emailLower) || emailLower.endsWith('.local')) {
        res.status(400).json({ error: 'Alamat email anggota tidak valid.' });
        return;
      }
      if (requestedUsername && !isValidUsername(requestedUsername)) {
        res.status(400).json({
          error:
            'Username hanya boleh berisi huruf, angka, titik, garis bawah, atau tanda hubung (3–40 karakter).',
        });
        return;
      }
      if (requestedPassword && (requestedPassword.length < 6 || requestedPassword.length > 128)) {
        res.status(400).json({ error: 'Kata sandi harus terdiri dari 6–128 karakter.' });
        return;
      }

      let existingCred: StoredMemberCredentialRecord | null = null;
      if (targetUidInput) {
        existingCred = await findMemberCredentialById(targetUidInput);
      }
      if (!existingCred) {
        existingCred = await findMemberCredentialByEmail(emailLower);
      }

      if (existingCred && !resetIfExists) {
        res.status(409).json({
          ok: false,
          alreadyExisted: true,
          username: existingCred.username,
          error: `Email ${emailLower} sudah terdaftar (username: ${existingCred.username}). Gunakan fitur Atur Login / Buat Ulang jika ingin memperbarui akun tersebut.`,
        });
        return;
      }

      const nowIso = new Date().toISOString();
      const settingsData = await readPengaturanSettingsForEmail();
      const safeOrigin = resolveSafeAppOrigin(req, body.appOrigin);
      const loginUrl =
        accountRole === 'ambalan' ? `${safeOrigin}/?app=organisasi` : `${safeOrigin}/?app=anggota`;
      const downloadUrl =
        accountRole === 'ambalan'
          ? `${safeOrigin}/?app=organisasi`
          : `${safeOrigin}/?app=anggota&unduh=aplikasi`;
      const cleanNta = rawNta || existingCred?.nta || '-';

      const uid = existingCred ? existingCred.uid : targetUidInput || `mbr_${crypto.randomUUID()}`;

      if (await isEmailTakenByOtherMember(emailLower, uid)) {
        res.status(409).json({
          error: `Email "${emailLower}" sudah digunakan oleh akun lain.`,
        });
        return;
      }

      let username = existingCred ? existingCred.username : '';
      if (requestedUsername) {
        if (await isUsernameTakenAnywhere(requestedUsername.toLowerCase(), uid)) {
          res.status(409).json({
            error: `Username "${requestedUsername}" sudah digunakan akun lain. Pilih username berbeda.`,
          });
          return;
        }
        username = requestedUsername;
      } else if (!username) {
        username = await generateUniqueMemberUsername(cleanNama, emailLower);
      }

      const plainPassword = requestedPassword || generateSecureMemberPassword();
      const salt = crypto.randomBytes(16).toString('hex');
      const hash = hashPasswordScrypt(plainPassword, salt);

      const existingAccSnap = await getDoc(doc(firestore, MEMBER_ACCOUNTS_COLLECTION, uid));
      const prevAcc = existingAccSnap.exists()
        ? (existingAccSnap.data() as Partial<MemberAccountDoc>)
        : {};
      const resolvedAnggotaId =
        typeof anggotaId === 'number'
          ? anggotaId
          : existingCred?.anggotaId ?? prevAcc.anggotaId ?? Date.now();

      const credDoc: StoredMemberCredentialRecord = {
        uid,
        anggotaId: resolvedAnggotaId,
        nta: cleanNta,
        username,
        usernameLower: username.toLowerCase(),
        email: emailLower,
        emailLower,
        nama: cleanNama,
        salt,
        hash,
        createdAt: existingCred?.createdAt || nowIso,
        updatedAt: nowIso,
      };

      const accountDoc: MemberAccountDoc = sanitizeFirestoreDocServer({
        ...prevAcc,
        uid,
        username,
        email: emailLower,
        nama: cleanNama,
        nta: cleanNta,
        anggotaId: resolvedAnggotaId,
        gender: prevAcc.gender || gender,
        golongan: prevAcc.golongan || golongan,
        tingkatan: prevAcc.tingkatan || tingkatan,
        ambalan: cleanAmbalan || prevAcc.ambalan || settingsData.namaGugusDepan || 'DKR Selaawi',
        pangkalan: cleanPangkalan || prevAcc.pangkalan || undefined,
        noTelepon: cleanPhone || prevAcc.noTelepon || undefined,
        alamatLengkap: alamatLengkap || prevAcc.alamatLengkap || undefined,
        registeredAt: prevAcc.registeredAt || nowIso,
        updatedAt: nowIso,
        authProvider: 'credentials',
        accountRole: prevAcc.accountRole || accountRole,
      });

      await Promise.all([
        setDoc(doc(firestore, MEMBER_CREDENTIALS_COLLECTION, uid), credDoc),
        setDoc(doc(firestore, MEMBER_ACCOUNTS_COLLECTION, uid), accountDoc, { merge: true }),
      ]);

      let mailDelivery: { emailSent: boolean; emailProvider?: 'resend' | 'smtp' | 'gas'; emailError?: string } = {
        emailSent: false,
      };
      if (shouldSendEmail) {
        mailDelivery = await deliverMemberWelcomeEmail({
          toEmail: emailLower,
          nama: cleanNama,
          nta: cleanNta,
          golongan: accountDoc.golongan,
          tingkatan: accountDoc.tingkatan,
          ambalan: accountDoc.ambalan,
          pangkalan: accountDoc.pangkalan,
          username,
          password: plainPassword,
          loginUrl,
          downloadUrl,
          settingsData,
        });
      }

      res.status(200).json({
        ok: true,
        created: !existingCred,
        reset: Boolean(existingCred),
        account: accountDoc,
        credentials: {
          username,
          password: plainPassword,
          loginUrl,
        },
        downloadUrl,
        emailSent: mailDelivery.emailSent,
        ...(mailDelivery.emailProvider ? { emailProvider: mailDelivery.emailProvider } : {}),
        ...(mailDelivery.emailError ? { emailError: mailDelivery.emailError } : {}),
      });
      return;
    }

    if (action === 'admin-provision-org' && method === 'POST') {
      const session = await resolveAdminSession(req);
      if (!session) {
        res.status(401).json({ error: 'Sesi admin tidak valid atau telah berakhir.' });
        return;
      }
      if (
        session.accountType !== 'admin_utama' &&
        !session.permissions.canCreate &&
        !session.permissions.canEdit &&
        !session.allowedMenus.includes('kelola-aplikasi')
      ) {
        res.status(403).json({
          error: 'Anda tidak memiliki izin membuat atau mengelola akun organisasi.',
        });
        return;
      }
      if (!checkRateLimit(`admin-provision-org:${session.uid}:${clientIp}`, 60, 10 * 60 * 1000)) {
        res.status(429).json({
          error: 'Terlalu banyak permintaan pembuatan akun organisasi. Tunggu sebentar lalu coba lagi.',
        });
        return;
      }

      const body = (req.body ?? {}) as Record<string, unknown>;
      const cleanAmbalan =
        typeof body.ambalan === 'string' ? body.ambalan.trim().slice(0, 120) : '';
      const cleanNamaRaw =
        typeof body.nama === 'string' ? body.nama.trim().slice(0, 120) : '';
      const cleanNama = cleanNamaRaw || cleanAmbalan;
      const cleanEmailRaw = typeof body.email === 'string' ? body.email.trim() : '';
      const emailLower = cleanEmailRaw.toLowerCase();
      const cleanPangkalan =
        typeof body.pangkalan === 'string' ? body.pangkalan.trim().slice(0, 120) : '';
      const cleanPhone =
        typeof body.noTelepon === 'string' ? body.noTelepon.trim().slice(0, 40) : '';
      const requestedUsername =
        typeof body.username === 'string' ? body.username.trim().slice(0, 40) : '';
      const requestedPassword =
        typeof body.password === 'string' ? body.password : '';
      const targetUidInput =
        typeof body.uid === 'string' ? body.uid.trim().slice(0, 120) : '';
      const resetIfExists = body.resetIfExists === true;
      const shouldSendEmail = body.sendEmail !== false;

      if (cleanAmbalan.length < 2) {
        res.status(400).json({ error: 'Nama satuan / organisasi wajib diisi.' });
        return;
      }
      if (!isValidEmail(emailLower) || emailLower.endsWith('.local')) {
        res.status(400).json({ error: 'Alamat email organisasi tidak valid.' });
        return;
      }
      if (requestedUsername && !isValidUsername(requestedUsername)) {
        res.status(400).json({
          error:
            'Username hanya boleh berisi huruf, angka, titik, garis bawah, atau tanda hubung (3–40 karakter).',
        });
        return;
      }
      if (requestedPassword && (requestedPassword.length < 6 || requestedPassword.length > 128)) {
        res.status(400).json({ error: 'Kata sandi harus terdiri dari 6–128 karakter.' });
        return;
      }

      let existingCred: StoredMemberCredentialRecord | null = null;
      if (targetUidInput) {
        existingCred = await findMemberCredentialById(targetUidInput);
      }
      if (!existingCred && !targetUidInput) {
        existingCred = await findMemberCredentialByEmail(emailLower);
      }

      if (existingCred && !resetIfExists) {
        res.status(409).json({
          ok: false,
          alreadyExisted: true,
          username: existingCred.username,
          error: `Email ${emailLower} sudah terdaftar (username: ${existingCred.username}). Gunakan fitur Atur Login pada daftar akun jika ingin memperbarui akun.`,
        });
        return;
      }

      const uid = existingCred
        ? existingCred.uid
        : targetUidInput || `org_${crypto.randomUUID()}`;

      if (await isEmailTakenByOtherMember(emailLower, uid)) {
        res.status(409).json({
          error: `Email "${emailLower}" sudah digunakan oleh akun lain.`,
        });
        return;
      }

      let username = existingCred ? existingCred.username : '';
      if (requestedUsername) {
        const lowerReq = requestedUsername.toLowerCase();
        if (await isUsernameTakenAnywhere(lowerReq, uid)) {
          res.status(409).json({
            error: `Username "${requestedUsername}" sudah digunakan akun lain. Pilih username berbeda.`,
          });
          return;
        }
        username = requestedUsername;
      } else if (!username) {
        username = await generateUniqueMemberUsername(cleanAmbalan, emailLower);
      }

      const nowIso = new Date().toISOString();
      const settingsData = await readPengaturanSettingsForEmail();
      const safeOrigin = resolveSafeAppOrigin(req, body.appOrigin);
      const loginUrl = `${safeOrigin}/?app=organisasi`;
      const downloadUrl = `${safeOrigin}/?app=organisasi`;

      const plainPassword = requestedPassword || generateSecureMemberPassword();
      const salt = crypto.randomBytes(16).toString('hex');
      const hash = hashPasswordScrypt(plainPassword, salt);

      const existingAccSnap = await getDoc(doc(firestore, MEMBER_ACCOUNTS_COLLECTION, uid));
      const prevAcc = existingAccSnap.exists()
        ? (existingAccSnap.data() as Partial<MemberAccountDoc>)
        : {};
      const resolvedAnggotaId = existingCred?.anggotaId ?? prevAcc.anggotaId ?? Date.now();

      const credDoc: StoredMemberCredentialRecord = {
        uid,
        anggotaId: resolvedAnggotaId,
        nta: existingCred?.nta || 'ORG',
        username,
        usernameLower: username.toLowerCase(),
        email: emailLower,
        emailLower,
        nama: cleanNama,
        salt,
        hash,
        createdAt: existingCred?.createdAt || nowIso,
        updatedAt: nowIso,
      };

      const accountDoc: MemberAccountDoc = sanitizeFirestoreDocServer({
        ...prevAcc,
        uid,
        username,
        email: emailLower,
        nama: cleanNama,
        nta: prevAcc.nta || 'ORG',
        anggotaId: resolvedAnggotaId,
        gender: prevAcc.gender || 'Pa',
        golongan: prevAcc.golongan || 'Penegak',
        tingkatan: prevAcc.tingkatan || '-',
        ambalan: cleanAmbalan,
        pangkalan: cleanPangkalan || prevAcc.pangkalan || undefined,
        noTelepon: cleanPhone || prevAcc.noTelepon || undefined,
        registeredAt: prevAcc.registeredAt || nowIso,
        updatedAt: nowIso,
        authProvider: 'credentials',
        accountRole: 'ambalan',
      });

      await Promise.all([
        setDoc(doc(firestore, MEMBER_CREDENTIALS_COLLECTION, uid), credDoc),
        setDoc(doc(firestore, MEMBER_ACCOUNTS_COLLECTION, uid), accountDoc, { merge: true }),
      ]);

      let mailDelivery: { emailSent: boolean; emailProvider?: 'resend' | 'smtp' | 'gas'; emailError?: string } = {
        emailSent: false,
      };
      if (shouldSendEmail) {
        mailDelivery = await deliverMemberWelcomeEmail({
          toEmail: emailLower,
          nama: cleanNama,
          nta: 'ORG',
          golongan: 'Organisasi / Ambalan',
          tingkatan: '-',
          ambalan: cleanAmbalan,
          pangkalan: accountDoc.pangkalan,
          username,
          password: plainPassword,
          loginUrl,
          downloadUrl,
          settingsData,
        });
      }

      res.status(200).json({
        ok: true,
        created: !existingCred,
        reset: Boolean(existingCred),
        account: accountDoc,
        credentials: {
          username,
          password: plainPassword,
          loginUrl,
        },
        emailSent: mailDelivery.emailSent,
        ...(mailDelivery.emailProvider ? { emailProvider: mailDelivery.emailProvider } : {}),
        ...(mailDelivery.emailError ? { emailError: mailDelivery.emailError } : {}),
      });
      return;
    }

    if (
      (action === 'admin-update-member-password' || action === 'admin-update-member-credentials') &&
      method === 'POST'
    ) {
      const session = await resolveAdminSession(req);
      if (!session) {
        res.status(401).json({ error: 'Sesi admin tidak valid atau telah berakhir.' });
        return;
      }
      if (
        session.accountType !== 'admin_utama' &&
        !session.permissions.canEdit &&
        !session.allowedMenus.includes('kelola-aplikasi')
      ) {
        res.status(403).json({
          error: 'Anda tidak memiliki izin mengubah kredensial akun.',
        });
        return;
      }
      if (!checkRateLimit(`admin-pwd:${session.uid}:${clientIp}`, 60, 10 * 60 * 1000)) {
        res.status(429).json({
          error: 'Terlalu banyak permintaan perubahan kredensial. Tunggu sebentar lalu coba lagi.',
        });
        return;
      }

      const body = (req.body ?? {}) as Record<string, unknown>;
      const targetUidInput = typeof body.uid === 'string' ? body.uid.trim().slice(0, 120) : '';
      const rawEmailLookup = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
      const requestedNewEmail =
        typeof body.newEmail === 'string' ? body.newEmail.trim().toLowerCase() : '';
      const newPassword = typeof body.newPassword === 'string' ? body.newPassword : '';
      const requestedUsername =
        typeof body.newUsername === 'string' ? body.newUsername.trim().slice(0, 40) : '';
      const requestedRole =
        body.accountRole === 'ambalan'
          ? 'ambalan'
          : body.accountRole === 'anggota'
            ? 'anggota'
            : undefined;
      const sendEmail = body.sendEmail === true;

      if (!targetUidInput && !rawEmailLookup) {
        res.status(400).json({ error: 'ID akun atau email target wajib disertakan.' });
        return;
      }
      if (newPassword && (newPassword.length < 6 || newPassword.length > 128)) {
        res.status(400).json({ error: 'Kata sandi baru harus terdiri dari 6–128 karakter.' });
        return;
      }
      if (requestedUsername && !isValidUsername(requestedUsername)) {
        res.status(400).json({
          error:
            'Username harus 3–40 karakter (huruf, angka, titik, garis bawah, atau tanda hubung).',
        });
        return;
      }
      if (requestedNewEmail && (!isValidEmail(requestedNewEmail) || requestedNewEmail.endsWith('.local'))) {
        res.status(400).json({ error: 'Format alamat email baru tidak valid.' });
        return;
      }

      let existingCred: StoredMemberCredentialRecord | null = null;
      if (targetUidInput) {
        existingCred = await findMemberCredentialById(targetUidInput);
      }
      if (!existingCred && rawEmailLookup) {
        existingCred = await findMemberCredentialByEmail(rawEmailLookup);
      }

      const lookupUid = existingCred?.uid || targetUidInput;
      const accSnap = lookupUid
        ? await getDoc(doc(firestore, MEMBER_ACCOUNTS_COLLECTION, lookupUid))
        : null;
      const prevAcc =
        accSnap && accSnap.exists() ? (accSnap.data() as Partial<MemberAccountDoc>) : null;

      if (!existingCred && !prevAcc) {
        res.status(404).json({ error: 'Akun anggota/organisasi tidak ditemukan.' });
        return;
      }

      if (!existingCred && !newPassword) {
        res.status(400).json({
          error:
            'Akun ini belum memiliki kata sandi sistem. Masukkan kata sandi baru (minimal 6 karakter).',
        });
        return;
      }

      const uid = existingCred?.uid || prevAcc?.uid || lookupUid;
      const resolvedEmail = (
        requestedNewEmail ||
        existingCred?.email ||
        prevAcc?.email ||
        rawEmailLookup ||
        ''
      )
        .trim()
        .toLowerCase();

      if (!resolvedEmail || !isValidEmail(resolvedEmail) || resolvedEmail.endsWith('.local')) {
        res.status(400).json({ error: 'Alamat email akun wajib valid.' });
        return;
      }

      if (await isEmailTakenByOtherMember(resolvedEmail, uid)) {
        res.status(409).json({
          error: `Email "${resolvedEmail}" sudah digunakan oleh akun lain. Gunakan email berbeda.`,
        });
        return;
      }

      const resolvedNama = (prevAcc?.nama || existingCred?.nama || 'Pengguna SIPRAM').trim();

      let username = existingCred?.username || '';
      if (requestedUsername) {
        const lowerReq = requestedUsername.toLowerCase();
        if (await isUsernameTakenAnywhere(lowerReq, uid)) {
          res.status(409).json({
            error: `Username "${requestedUsername}" sudah digunakan akun lain. Pilih username berbeda.`,
          });
          return;
        }
        username = requestedUsername;
      } else if (username) {
        // Keep existing credential username
      } else if (
        prevAcc?.username &&
        isValidUsername(prevAcc.username) &&
        !(await isUsernameTakenAnywhere(prevAcc.username.toLowerCase(), uid))
      ) {
        username = prevAcc.username;
      } else {
        username = await generateUniqueMemberUsername(resolvedNama, resolvedEmail || uid);
      }

      const nowIso = new Date().toISOString();
      const salt = newPassword ? crypto.randomBytes(16).toString('hex') : existingCred!.salt;
      const hash = newPassword ? hashPasswordScrypt(newPassword, salt) : existingCred!.hash;
      const resolvedRole =
        requestedRole || (prevAcc?.accountRole === 'ambalan' ? 'ambalan' : 'anggota');
      const isOrgAccount = resolvedRole === 'ambalan';
      const resolvedAnggotaId =
        existingCred?.anggotaId ?? prevAcc?.anggotaId ?? Date.now();
      const resolvedNta = prevAcc?.nta || existingCred?.nta || (isOrgAccount ? 'ORG' : '-');

      const credDoc: StoredMemberCredentialRecord = {
        uid,
        anggotaId: resolvedAnggotaId,
        nta: resolvedNta,
        username,
        usernameLower: username.toLowerCase(),
        email: resolvedEmail,
        emailLower: resolvedEmail,
        nama: resolvedNama,
        salt,
        hash,
        createdAt: existingCred?.createdAt || prevAcc?.registeredAt || nowIso,
        updatedAt: nowIso,
      };

      const accountDoc: MemberAccountDoc = sanitizeFirestoreDocServer({
        ...prevAcc,
        uid,
        username,
        email: resolvedEmail,
        nama: resolvedNama,
        nta: resolvedNta,
        anggotaId: resolvedAnggotaId,
        gender: prevAcc?.gender || 'Pa',
        golongan: prevAcc?.golongan || 'Penegak',
        tingkatan: prevAcc?.tingkatan || (isOrgAccount ? '-' : 'Calon'),
        ambalan: prevAcc?.ambalan || 'DKR Selaawi',
        registeredAt: prevAcc?.registeredAt || nowIso,
        updatedAt: nowIso,
        authProvider: newPassword ? 'credentials' : prevAcc?.authProvider || 'credentials',
        accountRole: resolvedRole,
      });

      const writeTasks: Promise<unknown>[] = [
        setDoc(doc(firestore, MEMBER_CREDENTIALS_COLLECTION, uid), credDoc),
        setDoc(doc(firestore, MEMBER_ACCOUNTS_COLLECTION, uid), accountDoc, { merge: true }),
      ];

      if (!isOrgAccount && prevAcc?.anggotaId && requestedNewEmail) {
        const anggotaRef = doc(firestore, ANGGOTA_COLLECTION, String(prevAcc.anggotaId));
        const anggotaSnap = await getDoc(anggotaRef);
        if (anggotaSnap.exists()) {
          writeTasks.push(setDoc(anggotaRef, { email: resolvedEmail }, { merge: true }));
        }
      }

      await Promise.all(writeTasks);

      let emailSent = false;
      let emailProvider: 'resend' | 'smtp' | 'gas' | undefined;
      let emailError: string | undefined;

      if (sendEmail && isValidEmail(resolvedEmail) && !resolvedEmail.endsWith('.local')) {
        if (!newPassword) {
          emailError =
            'Username/email diperbarui tanpa mengubah kata sandi, sehingga email berisi kata sandi tidak dikirim.';
        } else {
          const settingsData = await readPengaturanSettingsForEmail();
          const safeOrigin = resolveSafeAppOrigin(req, body.appOrigin);
          const loginUrl = isOrgAccount
            ? `${safeOrigin}/?app=organisasi`
            : `${safeOrigin}/?app=anggota`;
          const downloadUrl = isOrgAccount
            ? `${safeOrigin}/?app=organisasi`
            : `${safeOrigin}/?app=anggota&unduh=aplikasi`;

          const mailDelivery = await deliverMemberWelcomeEmail({
            toEmail: resolvedEmail,
            nama: resolvedNama,
            nta: resolvedNta,
            golongan: isOrgAccount ? 'Organisasi / Ambalan' : accountDoc.golongan,
            tingkatan: isOrgAccount ? '-' : accountDoc.tingkatan,
            ambalan: accountDoc.ambalan,
            pangkalan: accountDoc.pangkalan,
            username,
            password: newPassword,
            loginUrl,
            downloadUrl,
            settingsData,
          });
          emailSent = mailDelivery.emailSent;
          emailProvider = mailDelivery.emailProvider;
          emailError = mailDelivery.emailError;
        }
      }

      res.status(200).json({
        ok: true,
        uid,
        username,
        email: resolvedEmail,
        accountRole: resolvedRole,
        passwordUpdated: Boolean(newPassword),
        emailSent,
        ...(emailProvider ? { emailProvider } : {}),
        ...(emailError ? { emailError } : {}),
      });
      return;
    }

    if (action === 'admin-delete-member' && method === 'POST') {
      const session = await resolveAdminSession(req);
      if (!session) {
        res.status(401).json({ error: 'Sesi admin tidak valid atau telah berakhir.' });
        return;
      }
      if (
        session.accountType !== 'admin_utama' &&
        !session.permissions.canDelete &&
        !session.allowedMenus.includes('kelola-aplikasi')
      ) {
        res.status(403).json({
          error: 'Anda tidak memiliki izin menghapus akun pengguna.',
        });
        return;
      }
      if (!checkRateLimit(`admin-del:${session.uid}:${clientIp}`, 60, 10 * 60 * 1000)) {
        res.status(429).json({
          error: 'Terlalu banyak permintaan penghapusan akun. Tunggu sebentar lalu coba lagi.',
        });
        return;
      }

      const body = (req.body ?? {}) as Record<string, unknown>;
      const uid = typeof body.uid === 'string' ? body.uid.trim().slice(0, 120) : '';
      if (!uid) {
        res.status(400).json({ error: 'ID akun wajib disertakan.' });
        return;
      }

      const bioSnap = await getDocs(
        query(collection(firestore, MEMBER_BIOMETRICS_COLLECTION), where('uid', '==', uid), limit(25))
      );

      await Promise.all([
        deleteDoc(doc(firestore, MEMBER_ACCOUNTS_COLLECTION, uid)),
        deleteDoc(doc(firestore, MEMBER_CREDENTIALS_COLLECTION, uid)),
        ...bioSnap.docs.map((d) => deleteDoc(doc(firestore, MEMBER_BIOMETRICS_COLLECTION, d.id))),
      ]);

      res.status(200).json({ ok: true, uid });
      return;
    }

    if (action === 'member-login' && method === 'POST') {
      if (!checkRateLimit(`member-login:${clientIp}`, 30, 10 * 60 * 1000)) {
        res.status(429).json({
          error: 'Terlalu banyak percobaan masuk. Tunggu beberapa menit lalu coba kembali.',
        });
        return;
      }

      const body = (req.body ?? {}) as { identifier?: unknown; username?: unknown; password?: unknown };
      const rawIdentifier =
        typeof body.identifier === 'string'
          ? body.identifier.trim()
          : typeof body.username === 'string'
            ? body.username.trim()
            : '';
      const password = typeof body.password === 'string' ? body.password : '';

      if (!rawIdentifier || !password) {
        res.status(400).json({ error: 'Username/email dan kata sandi wajib diisi.' });
        return;
      }

      const cred = await findMemberCredentialByIdentifier(rawIdentifier);
      if (!cred || !verifyPasswordScrypt(password, cred.salt, cred.hash)) {
        res.status(401).json({ error: 'Username/email atau kata sandi anggota tidak sesuai.' });
        return;
      }

      if (cred.status === 'Nonaktif') {
        res.status(403).json({
          error: 'Akun anggota Anda sedang dinonaktifkan. Silakan hubungi pengurus.',
        });
        return;
      }

      const memberProfile = await resolveMemberAccountDoc(cred);
      if (memberProfile.status === 'Nonaktif') {
        res.status(403).json({
          error: 'Akun anggota Anda sedang dinonaktifkan. Silakan hubungi pengurus.',
        });
        return;
      }

      const token = signMemberSessionToken({
        uid: cred.uid,
        username: cred.username,
        email: cred.email,
        anggotaId: cred.anggotaId,
        nta: cred.nta,
      });

      res.status(200).json({
        ok: true,
        accountScope: 'member',
        token,
        username: cred.username,
        memberProfile,
      });
      return;
    }

    if (action === 'member-session' && method === 'GET') {
      const token = extractBearerToken(req);
      const payload = token ? verifyMemberSessionToken(token) : null;
      if (!payload) {
        res.status(401).json({ authenticated: false });
        return;
      }
      const cred = await findMemberCredentialById(payload.uid);
      if (!cred) {
        res.status(401).json({ authenticated: false });
        return;
      }
      const memberProfile = await resolveMemberAccountDoc(cred);
      res.status(200).json({
        authenticated: true,
        username: cred.username,
        memberProfile,
      });
      return;
    }

    if (action === 'member-update-account' && method === 'POST') {
      const token = extractBearerToken(req);
      const payload = token ? verifyMemberSessionToken(token) : null;
      if (!payload) {
        res.status(401).json({ error: 'Sesi anggota tidak valid atau telah berakhir.' });
        return;
      }

      const cred = await findMemberCredentialById(payload.uid);
      if (!cred) {
        res.status(404).json({ error: 'Data akun anggota tidak ditemukan.' });
        return;
      }

      const body = (req.body ?? {}) as {
        currentPassword?: unknown;
        newUsername?: unknown;
        newPassword?: unknown;
      };
      const currentPassword = typeof body.currentPassword === 'string' ? body.currentPassword : '';
      const newUsername = typeof body.newUsername === 'string' ? body.newUsername.trim() : '';
      const newPassword = typeof body.newPassword === 'string' ? body.newPassword : '';

      if (!currentPassword) {
        res.status(400).json({ error: 'Kata sandi saat ini wajib diisi untuk konfirmasi.' });
        return;
      }
      if (!verifyPasswordScrypt(currentPassword, cred.salt, cred.hash)) {
        res.status(401).json({ error: 'Kata sandi saat ini salah.' });
        return;
      }

      const targetUsername = newUsername || cred.username;
      const targetUsernameLower = targetUsername.toLowerCase();
      if (!isValidUsername(targetUsername)) {
        res.status(400).json({
          error: 'Username harus 3–40 karakter (huruf, angka, titik, garis bawah, atau tanda hubung).',
        });
        return;
      }
      if (newPassword && (newPassword.length < 6 || newPassword.length > 128)) {
        res.status(400).json({ error: 'Kata sandi baru harus 6–128 karakter.' });
        return;
      }
      if (targetUsernameLower !== cred.usernameLower) {
        const taken = await isUsernameTakenAnywhere(targetUsernameLower, cred.uid);
        if (taken) {
          res.status(409).json({ error: 'Username tersebut sudah digunakan akun lain.' });
          return;
        }
      }

      const nowIso = new Date().toISOString();
      const salt = newPassword ? crypto.randomBytes(16).toString('hex') : cred.salt;
      const hash = newPassword ? hashPasswordScrypt(newPassword, salt) : cred.hash;

      const updatedCred: StoredMemberCredentialRecord = {
        ...cred,
        username: targetUsername,
        usernameLower: targetUsernameLower,
        salt,
        hash,
        ...(newPassword ? { mustChangePassword: false } : {}),
        updatedAt: nowIso,
      };

      const existingAccount = await resolveMemberAccountDoc(cred);
      const updatedAccount: MemberAccountDoc = sanitizeFirestoreDocServer({
        ...existingAccount,
        username: targetUsername,
        ...(newPassword ? { mustChangePassword: false } : {}),
        updatedAt: nowIso,
      });

      await Promise.all([
        setDoc(doc(firestore, MEMBER_CREDENTIALS_COLLECTION, cred.uid), updatedCred),
        setDoc(doc(firestore, MEMBER_ACCOUNTS_COLLECTION, cred.uid), updatedAccount, { merge: true }),
      ]);

      const newToken = signMemberSessionToken({
        uid: updatedCred.uid,
        username: updatedCred.username,
        email: updatedCred.email,
        anggotaId: updatedCred.anggotaId,
        nta: updatedCred.nta,
      });

      res.status(200).json({
        ok: true,
        token: newToken,
        username: updatedCred.username,
        memberProfile: updatedAccount,
      });
      return;
    }

    if (action === 'member-logout' && method === 'POST') {
      const token = extractBearerToken(req);
      if (token) {
        const payload = verifyMemberSessionToken(token);
        if (payload) {
          revokedTokenIds.add(payload.jti);
        }
      }
      res.status(200).json({ ok: true });
      return;
    }

    // ── WebAuthn Biometric (Fingerprint / Face ID) Endpoints ──────────────
    if (action === 'member-biometric-register-options' && method === 'POST') {
      const token = extractBearerToken(req);
      const payload = token ? verifyMemberSessionToken(token) : null;
      if (!payload) {
        res.status(401).json({ error: 'Sesi anggota tidak valid atau telah berakhir.' });
        return;
      }

      if (!checkRateLimit(`bio-reg:${payload.uid}`, 15, 10 * 60 * 1000)) {
        res.status(429).json({ error: 'Terlalu banyak percobaan aktivasi biometrik. Coba lagi nanti.' });
        return;
      }

      const cred = await findMemberCredentialById(payload.uid);
      if (!cred) {
        res.status(404).json({ error: 'Data akun anggota tidak ditemukan.' });
        return;
      }

      pruneExpiredWebAuthnChallenges();
      const { origin, rpId } = resolveRequestOriginAndRpId(req);
      const challenge = crypto.randomBytes(32).toString('base64url');
      const challengeId = crypto.randomUUID();
      webAuthnChallenges.set(challengeId, {
        challenge,
        kind: 'register',
        uid: cred.uid,
        rpId,
        origin,
        expiresAt: Date.now() + WEBAUTHN_CHALLENGE_TTL_MS,
      });

      res.status(200).json({
        ok: true,
        challengeId,
        challenge,
        rp: {
          name: 'SIPRAM',
          id: rpId,
        },
        user: {
          id: cred.uid,
          name: cred.username,
          displayName: cred.nama || cred.username,
        },
      });
      return;
    }

    if (action === 'member-biometric-register-verify' && method === 'POST') {
      const token = extractBearerToken(req);
      const payload = token ? verifyMemberSessionToken(token) : null;
      if (!payload) {
        res.status(401).json({ error: 'Sesi anggota tidak valid atau telah berakhir.' });
        return;
      }

      pruneExpiredWebAuthnChallenges();
      const body = (req.body ?? {}) as {
        challengeId?: unknown;
        credentialId?: unknown;
        clientDataJSON?: unknown;
        publicKeySpki?: unknown;
        alg?: unknown;
        deviceLabel?: unknown;
      };

      const challengeId = typeof body.challengeId === 'string' ? body.challengeId.trim() : '';
      const credentialId = typeof body.credentialId === 'string' ? body.credentialId.trim() : '';
      const clientDataJSON = typeof body.clientDataJSON === 'string' ? body.clientDataJSON.trim() : '';
      const publicKeySpki = typeof body.publicKeySpki === 'string' ? body.publicKeySpki.trim() : '';
      const alg: 'ES256' | 'RS256' = body.alg === 'RS256' ? 'RS256' : 'ES256';
      const deviceLabel =
        typeof body.deviceLabel === 'string' && body.deviceLabel.trim()
          ? body.deviceLabel.trim().slice(0, 60)
          : 'Perangkat Ini';

      const pending = webAuthnChallenges.get(challengeId);
      webAuthnChallenges.delete(challengeId); // single-use

      if (
        !pending ||
        pending.kind !== 'register' ||
        pending.uid !== payload.uid ||
        Date.now() > pending.expiresAt
      ) {
        res.status(400).json({ error: 'Tantangan verifikasi biometrik tidak valid atau kedaluwarsa.' });
        return;
      }

      if (!isValidBiometricDocId(credentialId)) {
        res.status(400).json({ error: 'ID kredensial biometrik tidak valid.' });
        return;
      }

      const clientData = parseClientDataJSON(clientDataJSON);
      if (
        !clientData ||
        clientData.type !== 'webauthn.create' ||
        clientData.challenge !== pending.challenge
      ) {
        res.status(400).json({ error: 'Data verifikasi pendaftaran biometrik tidak sesuai.' });
        return;
      }

      if (pending.origin && clientData.origin && clientData.origin !== pending.origin) {
        res.status(400).json({ error: 'Asal permintaan biometrik tidak diizinkan.' });
        return;
      }

      const spkiBuf = decodeBase64Url(publicKeySpki);
      if (!spkiBuf || spkiBuf.length < 32 || spkiBuf.length > 2048) {
        res.status(400).json({ error: 'Kunci publik biometrik tidak valid.' });
        return;
      }

      try {
        crypto.createPublicKey({ key: spkiBuf, format: 'der', type: 'spki' });
      } catch {
        res.status(400).json({ error: 'Format kunci publik biometrik tidak didukung.' });
        return;
      }

      const cred = await findMemberCredentialById(payload.uid);
      if (!cred) {
        res.status(404).json({ error: 'Data akun anggota tidak ditemukan.' });
        return;
      }

      const nowIso = new Date().toISOString();
      const record: StoredMemberBiometricRecord = {
        credentialId,
        uid: cred.uid,
        username: cred.username,
        publicKeySpki,
        alg,
        counter: 0,
        rpId: pending.rpId,
        deviceLabel,
        enrolledAt: nowIso,
        lastUsedAt: nowIso,
      };

      await setDoc(doc(firestore, MEMBER_BIOMETRICS_COLLECTION, credentialId), record);

      res.status(200).json({
        ok: true,
        credentialId,
        deviceLabel,
        enrolledAt: nowIso,
      });
      return;
    }

    if (action === 'member-biometric-login-options' && method === 'POST') {
      if (!checkRateLimit(`bio-login-opt:${clientIp}`, 30, 10 * 60 * 1000)) {
        res.status(429).json({
          error: 'Terlalu banyak percobaan masuk biometrik. Silakan tunggu beberapa menit.',
        });
        return;
      }

      const body = (req.body ?? {}) as { credentialId?: unknown };
      const credentialId = typeof body.credentialId === 'string' ? body.credentialId.trim() : '';
      if (!isValidBiometricDocId(credentialId)) {
        res.status(400).json({ error: 'Kredensial biometrik tidak ditemukan.' });
        return;
      }

      const bioSnap = await getDoc(doc(firestore, MEMBER_BIOMETRICS_COLLECTION, credentialId));
      if (!bioSnap.exists()) {
        res.status(404).json({
          error: 'Data Sidik Jari / Face ID belum terdaftar di server. Masuk dengan kata sandi lalu aktifkan kembali di Pengaturan.',
        });
        return;
      }

      const bioRecord = bioSnap.data() as StoredMemberBiometricRecord;
      pruneExpiredWebAuthnChallenges();
      const { origin, rpId } = resolveRequestOriginAndRpId(req);
      const effectiveRpId = bioRecord.rpId || rpId;
      const challenge = crypto.randomBytes(32).toString('base64url');
      const challengeId = crypto.randomUUID();
      webAuthnChallenges.set(challengeId, {
        challenge,
        kind: 'login',
        uid: bioRecord.uid,
        credentialId: bioRecord.credentialId,
        rpId: effectiveRpId,
        origin,
        expiresAt: Date.now() + WEBAUTHN_CHALLENGE_TTL_MS,
      });

      res.status(200).json({
        ok: true,
        challengeId,
        challenge,
        rpId: effectiveRpId,
      });
      return;
    }

    if (action === 'member-biometric-login-verify' && method === 'POST') {
      if (!checkRateLimit(`bio-login-verify:${clientIp}`, 30, 10 * 60 * 1000)) {
        res.status(429).json({
          error: 'Terlalu banyak percobaan verifikasi biometrik. Silakan tunggu beberapa menit.',
        });
        return;
      }

      pruneExpiredWebAuthnChallenges();
      const body = (req.body ?? {}) as {
        challengeId?: unknown;
        credentialId?: unknown;
        clientDataJSON?: unknown;
        authenticatorData?: unknown;
        signature?: unknown;
      };

      const challengeId = typeof body.challengeId === 'string' ? body.challengeId.trim() : '';
      const credentialId = typeof body.credentialId === 'string' ? body.credentialId.trim() : '';
      const clientDataJSON = typeof body.clientDataJSON === 'string' ? body.clientDataJSON.trim() : '';
      const authenticatorData = typeof body.authenticatorData === 'string' ? body.authenticatorData.trim() : '';
      const signature = typeof body.signature === 'string' ? body.signature.trim() : '';

      const pending = webAuthnChallenges.get(challengeId);
      webAuthnChallenges.delete(challengeId); // single-use

      if (
        !pending ||
        pending.kind !== 'login' ||
        pending.credentialId !== credentialId ||
        Date.now() > pending.expiresAt
      ) {
        res.status(401).json({ error: 'Sesi verifikasi biometrik kedaluwarsa. Coba lagi.' });
        return;
      }

      if (!isValidBiometricDocId(credentialId)) {
        res.status(401).json({ error: 'Kredensial biometrik tidak valid.' });
        return;
      }

      const clientData = parseClientDataJSON(clientDataJSON);
      if (
        !clientData ||
        clientData.type !== 'webauthn.get' ||
        clientData.challenge !== pending.challenge
      ) {
        res.status(401).json({ error: 'Respons verifikasi biometrik tidak valid.' });
        return;
      }

      if (pending.origin && clientData.origin && clientData.origin !== pending.origin) {
        res.status(401).json({ error: 'Asal permintaan masuk biometrik tidak sesuai.' });
        return;
      }

      const bioRef = doc(firestore, MEMBER_BIOMETRICS_COLLECTION, credentialId);
      const bioSnap = await getDoc(bioRef);
      if (!bioSnap.exists()) {
        res.status(404).json({ error: 'Kredensial biometrik tidak ditemukan.' });
        return;
      }

      const bioRecord = bioSnap.data() as StoredMemberBiometricRecord;
      if (pending.uid && bioRecord.uid !== pending.uid) {
        res.status(401).json({ error: 'Kredensial biometrik tidak cocok.' });
        return;
      }

      const sigResult = verifyWebAuthnAssertionSignature({
        publicKeySpkiB64u: bioRecord.publicKeySpki,
        alg: bioRecord.alg === 'RS256' ? 'RS256' : 'ES256',
        authenticatorDataB64u: authenticatorData,
        clientDataJSONB64u: clientDataJSON,
        signatureB64u: signature,
      });

      if (!sigResult || !sigResult.ok) {
        res.status(401).json({ error: 'Tanda tangan biometrik tidak valid.' });
        return;
      }

      // Verify RP ID hash
      const expectedRpHash = crypto.createHash('sha256').update(pending.rpId).digest();
      if (!crypto.timingSafeEqual(sigResult.rpIdHash, expectedRpHash)) {
        res.status(401).json({ error: 'Domain autentikasi biometrik tidak sesuai.' });
        return;
      }

      // Require User Present (bit 0) and User Verified (bit 2)
      const userPresent = Boolean(sigResult.flags & 0x01);
      const userVerified = Boolean(sigResult.flags & 0x04);
      if (!userPresent || !userVerified) {
        res.status(401).json({ error: 'Verifikasi pengguna (Sidik Jari / Face ID) tidak terpenuhi.' });
        return;
      }

      // Replay protection via authenticator counter when supported (>0)
      if (
        (bioRecord.counter > 0 || sigResult.signCount > 0) &&
        sigResult.signCount <= bioRecord.counter
      ) {
        res.status(401).json({ error: 'Terdeteksi anomali kunci biometrik. Silakan masuk dengan kata sandi.' });
        return;
      }

      const cred = await findMemberCredentialById(bioRecord.uid);
      if (!cred) {
        res.status(401).json({ error: 'Akun anggota terkait tidak ditemukan.' });
        return;
      }

      const nowIso = new Date().toISOString();
      await setDoc(
        bioRef,
        {
          counter: sigResult.signCount,
          lastUsedAt: nowIso,
        },
        { merge: true }
      );

      const memberProfile = await resolveMemberAccountDoc(cred);
      const token = signMemberSessionToken({
        uid: cred.uid,
        username: cred.username,
        email: cred.email,
        anggotaId: cred.anggotaId,
        nta: cred.nta,
      });

      res.status(200).json({
        ok: true,
        accountScope: 'member',
        token,
        username: cred.username,
        memberProfile,
      });
      return;
    }

    if (action === 'member-biometric-revoke' && method === 'POST') {
      const token = extractBearerToken(req);
      const payload = token ? verifyMemberSessionToken(token) : null;
      if (!payload) {
        res.status(401).json({ error: 'Sesi anggota tidak valid atau telah berakhir.' });
        return;
      }

      const body = (req.body ?? {}) as { credentialId?: unknown };
      const credentialId = typeof body.credentialId === 'string' ? body.credentialId.trim() : '';
      if (!isValidBiometricDocId(credentialId)) {
        res.status(400).json({ error: 'ID kredensial biometrik tidak valid.' });
        return;
      }

      const bioRef = doc(firestore, MEMBER_BIOMETRICS_COLLECTION, credentialId);
      const bioSnap = await getDoc(bioRef);
      if (bioSnap.exists()) {
        const bioRecord = bioSnap.data() as StoredMemberBiometricRecord;
        if (bioRecord.uid === payload.uid) {
          await deleteDoc(bioRef);
        }
      }

      res.status(200).json({ ok: true });
      return;
    }

    if (action === 'forgot-request-otp' && method === 'POST') {
      if (!checkRateLimit(`forgot:${clientIp}`, 10, 10 * 60 * 1000)) {
        res.status(429).json({
          error: 'Terlalu banyak permintaan reset sandi. Silakan tunggu beberapa menit.',
        });
        return;
      }

      if (!isEmailDeliveryConfigured()) {
        res.status(503).json({
          error:
            'Layanan pengiriman email OTP belum dikonfigurasi pada server. Tambahkan RESEND_API_KEY atau SMTP_USER & SMTP_PASS di Environment Variables.',
        });
        return;
      }

      const body = (req.body ?? {}) as { identifier?: unknown };
      const identifier = typeof body.identifier === 'string' ? body.identifier.trim() : '';
      if (!identifier) {
        res.status(400).json({ error: 'Masukkan username atau email akun terdaftar.' });
        return;
      }

      const user = await findUserByIdentifier(identifier);
      if (!user) {
        // Generic success response to prevent account enumeration
        res.status(200).json({
          ok: true,
          message:
            'Jika akun terdaftar dengan email tersebut, kode OTP reset kata sandi telah dikirim.',
        });
        return;
      }

      const otpDocId = getOtpDocId('reset', user.emailLower);
      const otpRef = doc(firestore, OTPS_COLLECTION, otpDocId);
      const existingOtpSnap = await getDoc(otpRef);
      if (existingOtpSnap.exists()) {
        const existingOtp = existingOtpSnap.data() as StoredOtpRecord;
        const elapsed = Date.now() - existingOtp.lastSentAt;
        if (elapsed < OTP_RESEND_COOLDOWN_MS) {
          const waitSec = Math.ceil((OTP_RESEND_COOLDOWN_MS - elapsed) / 1000);
          res.status(429).json({
            error: `Tunggu ${waitSec} detik sebelum mengirim ulang kode OTP.`,
            cooldownSeconds: waitSec,
          });
          return;
        }
      }

      const otpCode = String(crypto.randomInt(100000, 1000000));
      const otpSalt = crypto.randomBytes(16).toString('hex');
      const otpHash = computeOtpHash('reset', user.emailLower, otpSalt, otpCode);
      const now = Date.now();

      await setDoc(otpRef, {
        emailLower: user.emailLower,
        purpose: 'reset',
        otpSalt,
        otpHash,
        attempts: 0,
        lastSentAt: now,
        expiresAt: now + OTP_TTL_MS,
      } satisfies StoredOtpRecord);

      try {
        await sendOtpEmail({
          toEmail: user.email,
          username: user.username,
          otpCode,
          purpose: 'reset',
        });
      } catch (mailErr) {
        await deleteDoc(otpRef).catch(() => undefined);
        const msg = mailErr instanceof Error ? mailErr.message : 'Gagal mengirim email OTP.';
        res.status(502).json({
          error: `Gagal mengirim kode OTP ke email: ${msg}`,
        });
        return;
      }

      res.status(200).json({
        ok: true,
        message: 'Jika akun terdaftar dengan email tersebut, kode OTP reset kata sandi telah dikirim.',
      });
      return;
    }

    if (action === 'forgot-reset' && method === 'POST') {
      if (!checkRateLimit(`forgotverify:${clientIp}`, 15, 10 * 60 * 1000)) {
        res.status(429).json({ error: 'Terlalu banyak percobaan. Coba lagi nanti.' });
        return;
      }

      const body = (req.body ?? {}) as {
        identifier?: unknown;
        otp?: unknown;
        newPassword?: unknown;
      };
      const identifier = typeof body.identifier === 'string' ? body.identifier.trim() : '';
      const otp = typeof body.otp === 'string' ? body.otp.replace(/\s+/g, '') : '';
      const newPassword = typeof body.newPassword === 'string' ? body.newPassword : '';

      if (!identifier || !/^\d{6}$/.test(otp) || newPassword.length < 6 || newPassword.length > 128) {
        res.status(400).json({
          error: 'Username/email, kode OTP 6 digit, dan kata sandi baru (minimal 6 karakter) wajib valid.',
        });
        return;
      }

      const user = await findUserByIdentifier(identifier);
      if (!user) {
        res.status(400).json({ error: 'Kode OTP tidak valid atau sudah kedaluwarsa.' });
        return;
      }

      const otpDocId = getOtpDocId('reset', user.emailLower);
      const otpRef = doc(firestore, OTPS_COLLECTION, otpDocId);
      const otpSnap = await getDoc(otpRef);
      if (!otpSnap.exists()) {
        res.status(400).json({ error: 'Kode OTP tidak valid atau sudah kedaluwarsa.' });
        return;
      }

      const otpRecord = otpSnap.data() as StoredOtpRecord;
      if (Date.now() > otpRecord.expiresAt || otpRecord.attempts >= OTP_MAX_ATTEMPTS) {
        await deleteDoc(otpRef).catch(() => undefined);
        res.status(400).json({ error: 'Kode OTP telah kedaluwarsa. Silakan minta ulang kode baru.' });
        return;
      }

      const expectedHash = computeOtpHash('reset', user.emailLower, otpRecord.otpSalt, otp);
      if (!timingSafeTextEqual(expectedHash, otpRecord.otpHash)) {
        await setDoc(
          otpRef,
          { ...otpRecord, attempts: otpRecord.attempts + 1 },
          { merge: true }
        );
        res.status(400).json({ error: 'Kode OTP salah.' });
        return;
      }

      const newSalt = crypto.randomBytes(16).toString('hex');
      const newHash = hashPasswordScrypt(newPassword, newSalt);
      const updatedUser: StoredUserRecord = {
        ...user,
        salt: newSalt,
        hash: newHash,
        updatedAt: new Date().toISOString(),
      };

      await setDoc(doc(firestore, USERS_COLLECTION, user.id), updatedUser);
      await deleteDoc(otpRef).catch(() => undefined);

      const token = signSessionToken(updatedUser);
      res.status(200).json({
        ok: true,
        token,
        user: safeUserResponse(updatedUser),
      });
      return;
    }

    if (action === 'update-account' && method === 'POST') {
      const token = extractBearerToken(req);
      const session = token ? verifySessionToken(token) : null;
      if (!session) {
        res.status(401).json({ error: 'Sesi login tidak valid atau telah berakhir.' });
        return;
      }

      if (session.isEnvAdmin) {
        res.status(403).json({
          error:
            'Anda masuk menggunakan akun environment variable (ADMIN_USERNAME). Daftar atau masuk dengan akun reguler untuk mengubah kredensial di sini.',
        });
        return;
      }

      const user = await findUserById(session.uid);
      if (!user) {
        res.status(404).json({ error: 'Data akun pengguna tidak ditemukan.' });
        return;
      }

      const body = (req.body ?? {}) as {
        currentPassword?: unknown;
        newUsername?: unknown;
        newEmail?: unknown;
        newPassword?: unknown;
      };

      const currentPassword = typeof body.currentPassword === 'string' ? body.currentPassword : '';
      const newUsername = typeof body.newUsername === 'string' ? body.newUsername.trim() : '';
      const newEmail = typeof body.newEmail === 'string' ? body.newEmail.trim() : '';
      const newPassword = typeof body.newPassword === 'string' ? body.newPassword : '';

      if (!currentPassword) {
        res.status(400).json({ error: 'Kata sandi saat ini wajib diisi untuk konfirmasi.' });
        return;
      }

      if (!verifyPasswordScrypt(currentPassword, user.salt, user.hash)) {
        res.status(401).json({ error: 'Kata sandi saat ini salah.' });
        return;
      }

      const access = resolveUserAccess(user);
      const canModifyIdentity = access.accountType === 'admin_utama';

      const targetUsername =
        canModifyIdentity && newUsername ? newUsername : user.username;
      const targetEmail = canModifyIdentity && newEmail ? newEmail : user.email;
      const targetUsernameLower = targetUsername.toLowerCase();
      const targetEmailLower = targetEmail.toLowerCase();

      if (!isValidUsername(targetUsername)) {
        res.status(400).json({
          error: 'Username harus 3–40 karakter (huruf, angka, titik, garis bawah, atau tanda hubung).',
        });
        return;
      }
      if (!isValidEmail(targetEmailLower)) {
        res.status(400).json({ error: 'Format email baru tidak valid.' });
        return;
      }
      if (newPassword && (newPassword.length < 6 || newPassword.length > 128)) {
        res.status(400).json({ error: 'Kata sandi baru harus 6–128 karakter.' });
        return;
      }

      const colRef = collection(firestore, USERS_COLLECTION);
      if (targetUsernameLower !== user.usernameLower) {
        const dupUser = await getDocs(
          query(colRef, where('usernameLower', '==', targetUsernameLower), limit(1))
        );
        if (!dupUser.empty) {
          res.status(409).json({ error: 'Username tersebut sudah digunakan akun lain.' });
          return;
        }
      }
      if (targetEmailLower !== user.emailLower) {
        const dupEmail = await getDocs(
          query(colRef, where('emailLower', '==', targetEmailLower), limit(1))
        );
        if (!dupEmail.empty) {
          res.status(409).json({ error: 'Email tersebut sudah digunakan akun lain.' });
          return;
        }
      }

      const salt = newPassword ? crypto.randomBytes(16).toString('hex') : user.salt;
      const hash = newPassword ? hashPasswordScrypt(newPassword, salt) : user.hash;

      const updatedUser: StoredUserRecord = {
        ...user,
        username: targetUsername,
        usernameLower: targetUsernameLower,
        email: targetEmail,
        emailLower: targetEmailLower,
        accountType: access.accountType,
        permissions: access.permissions,
        allowedMenus: access.allowedMenus,
        salt,
        hash,
        updatedAt: new Date().toISOString(),
      };

      await setDoc(doc(firestore, USERS_COLLECTION, user.id), updatedUser);
      const newToken = signSessionToken(updatedUser);
      res.status(200).json({
        ok: true,
        token: newToken,
        user: safeUserResponse(updatedUser),
      });
      return;
    }

    if (action === 'users' && method === 'GET') {
      const caller = await requireAdminUtama(req, res);
      if (!caller) return;

      const roleOrder: Record<AccountType, number> = {
        admin_utama: 0,
        pengelola_administrasi: 1,
        pengelola_keuangan: 2,
        pengelola_data: 3,
      };
      const snap = await getDocs(collection(firestore, USERS_COLLECTION));
      const users = snap.docs
        .map((d) => safeUserResponse(d.data() as StoredUserRecord))
        .sort((a, b) => {
          if (a.accountType !== b.accountType) {
            return (roleOrder[a.accountType] ?? 9) - (roleOrder[b.accountType] ?? 9);
          }
          return a.username.localeCompare(b.username, 'id');
        });

      res.status(200).json({ ok: true, users });
      return;
    }

    if (action === 'create-user' && method === 'POST') {
      const caller = await requireAdminUtama(req, res);
      if (!caller) return;

      const body = (req.body ?? {}) as {
        username?: unknown;
        email?: unknown;
        password?: unknown;
        role?: unknown;
        accountType?: unknown;
        permissions?: Partial<UserPermissions>;
        allowedMenus?: unknown;
      };

      const username = typeof body.username === 'string' ? body.username.trim() : '';
      const email = typeof body.email === 'string' ? body.email.trim() : '';
      const password = typeof body.password === 'string' ? body.password : '';
      const requestedType: AccountType = isSupportedAccountType(body.accountType)
        ? body.accountType
        : 'pengelola_administrasi';
      const defaultRole = DEFAULT_ROLE_LABELS[requestedType];
      const role =
        typeof body.role === 'string' && body.role.trim()
          ? body.role.trim().slice(0, 60)
          : defaultRole;

      const usernameLower = username.toLowerCase();
      const emailLower = email.toLowerCase();

      if (!isValidUsername(username)) {
        res.status(400).json({
          error:
            'Username harus 3–40 karakter (huruf, angka, titik, garis bawah, atau tanda hubung).',
        });
        return;
      }
      if (!isValidEmail(emailLower)) {
        res.status(400).json({ error: 'Format alamat email tidak valid.' });
        return;
      }
      if (password.length < 6 || password.length > 128) {
        res.status(400).json({ error: 'Kata sandi wajib 6–128 karakter.' });
        return;
      }

      let allowedMenus: ManagedMenuId[];
      if (requestedType === 'admin_utama') {
        allowedMenus = [...ALL_MANAGED_MENUS];
      } else if (Array.isArray(body.allowedMenus)) {
        const validSet = new Set(
          body.allowedMenus.filter(
            (item): item is ManagedMenuId =>
              typeof item === 'string' && (ALL_MANAGED_MENUS as string[]).includes(item)
          )
        );
        const filtered = ALL_MANAGED_MENUS.filter((id) => validSet.has(id));
        if (filtered.length === 0) {
          res.status(400).json({
            error: 'Pilih minimal satu menu yang dapat diakses oleh pengguna.',
          });
          return;
        }
        allowedMenus = filtered;
      } else {
        allowedMenus = [...DEFAULT_MENUS_BY_ROLE[requestedType]];
      }

      const colRef = collection(firestore, USERS_COLLECTION);
      const [dupUsername, dupEmail] = await Promise.all([
        getDocs(query(colRef, where('usernameLower', '==', usernameLower), limit(1))),
        getDocs(query(colRef, where('emailLower', '==', emailLower), limit(1))),
      ]);

      if (!dupUsername.empty) {
        res.status(409).json({ error: 'Username sudah digunakan akun lain.' });
        return;
      }
      if (!dupEmail.empty) {
        res.status(409).json({ error: 'Alamat email sudah terdaftar.' });
        return;
      }

      const permissions: UserPermissions =
        requestedType === 'admin_utama'
          ? { canCreate: true, canEdit: true, canDelete: true }
          : {
              canCreate:
                body.permissions?.canCreate !== undefined
                  ? Boolean(body.permissions.canCreate)
                  : true,
              canEdit:
                body.permissions?.canEdit !== undefined ? Boolean(body.permissions.canEdit) : true,
              canDelete: Boolean(body.permissions?.canDelete ?? false),
            };

      const salt = crypto.randomBytes(16).toString('hex');
      const hash = hashPasswordScrypt(password, salt);
      const nowIso = new Date().toISOString();
      const userId = `usr_${crypto.randomUUID()}`;

      const newUser: StoredUserRecord = {
        id: userId,
        username,
        usernameLower,
        email,
        emailLower,
        role,
        accountType: requestedType,
        permissions,
        allowedMenus,
        salt,
        hash,
        emailVerified: true,
        createdAt: nowIso,
        updatedAt: nowIso,
      };

      await setDoc(doc(firestore, USERS_COLLECTION, userId), newUser);
      res.status(201).json({
        ok: true,
        user: safeUserResponse(newUser),
      });
      return;
    }

    if (action === 'update-user' && method === 'POST') {
      const caller = await requireAdminUtama(req, res);
      if (!caller) return;

      const body = (req.body ?? {}) as {
        userId?: unknown;
        role?: unknown;
        email?: unknown;
        newPassword?: unknown;
        accountType?: unknown;
        permissions?: Partial<UserPermissions>;
        allowedMenus?: unknown;
      };

      const targetId = typeof body.userId === 'string' ? body.userId.trim() : '';
      if (!targetId) {
        res.status(400).json({ error: 'ID akun target wajib disertakan.' });
        return;
      }

      const targetUser = await findUserById(targetId);
      if (!targetUser) {
        res.status(404).json({ error: 'Akun pengguna tidak ditemukan.' });
        return;
      }

      const currentAccess = resolveUserAccess(targetUser);
      const nextAccountType: AccountType = isSupportedAccountType(body.accountType)
        ? body.accountType
        : currentAccess.accountType;

      if (targetUser.id === caller.uid && nextAccountType !== 'admin_utama') {
        res.status(400).json({
          error: 'Anda tidak dapat menurunkan hak akses Admin Utama pada akun sendiri.',
        });
        return;
      }

      const nextEmail =
        typeof body.email === 'string' && body.email.trim()
          ? body.email.trim()
          : targetUser.email;
      const nextEmailLower = nextEmail.toLowerCase();
      if (!isValidEmail(nextEmailLower)) {
        res.status(400).json({ error: 'Format alamat email tidak valid.' });
        return;
      }

      if (nextEmailLower !== targetUser.emailLower) {
        const dupEmail = await getDocs(
          query(collection(firestore, USERS_COLLECTION), where('emailLower', '==', nextEmailLower), limit(1))
        );
        if (!dupEmail.empty) {
          res.status(409).json({ error: 'Email tersebut sudah digunakan akun lain.' });
          return;
        }
      }

      const newPassword = typeof body.newPassword === 'string' ? body.newPassword : '';
      if (newPassword && (newPassword.length < 6 || newPassword.length > 128)) {
        res.status(400).json({ error: 'Kata sandi baru wajib 6–128 karakter.' });
        return;
      }

      const nextRole =
        typeof body.role === 'string' && body.role.trim()
          ? body.role.trim().slice(0, 60)
          : DEFAULT_ROLE_LABELS[nextAccountType];

      const nextPermissions: UserPermissions =
        nextAccountType === 'admin_utama'
          ? { canCreate: true, canEdit: true, canDelete: true }
          : {
              canCreate:
                body.permissions?.canCreate !== undefined
                  ? Boolean(body.permissions.canCreate)
                  : currentAccess.permissions.canCreate,
              canEdit:
                body.permissions?.canEdit !== undefined
                  ? Boolean(body.permissions.canEdit)
                  : currentAccess.permissions.canEdit,
              canDelete:
                body.permissions?.canDelete !== undefined
                  ? Boolean(body.permissions.canDelete)
                  : currentAccess.permissions.canDelete,
            };

      let nextAllowedMenus: ManagedMenuId[];
      if (nextAccountType === 'admin_utama') {
        nextAllowedMenus = [...ALL_MANAGED_MENUS];
      } else if (Array.isArray(body.allowedMenus)) {
        const validSet = new Set(
          body.allowedMenus.filter(
            (item): item is ManagedMenuId =>
              typeof item === 'string' && (ALL_MANAGED_MENUS as string[]).includes(item)
          )
        );
        const filtered = ALL_MANAGED_MENUS.filter((id) => validSet.has(id));
        if (filtered.length === 0) {
          res.status(400).json({
            error: 'Pilih minimal satu menu yang dapat diakses oleh pengguna.',
          });
          return;
        }
        nextAllowedMenus = filtered;
      } else if (nextAccountType !== currentAccess.accountType) {
        nextAllowedMenus = [...DEFAULT_MENUS_BY_ROLE[nextAccountType]];
      } else {
        nextAllowedMenus = currentAccess.allowedMenus;
      }

      const salt = newPassword ? crypto.randomBytes(16).toString('hex') : targetUser.salt;
      const hash = newPassword ? hashPasswordScrypt(newPassword, salt) : targetUser.hash;

      const updated: StoredUserRecord = {
        ...targetUser,
        email: nextEmail,
        emailLower: nextEmailLower,
        role: nextRole,
        accountType: nextAccountType,
        permissions: nextPermissions,
        allowedMenus: nextAllowedMenus,
        salt,
        hash,
        updatedAt: new Date().toISOString(),
      };

      await setDoc(doc(firestore, USERS_COLLECTION, targetUser.id), updated);
      res.status(200).json({
        ok: true,
        user: safeUserResponse(updated),
      });
      return;
    }

    if (action === 'delete-user' && method === 'POST') {
      const caller = await requireAdminUtama(req, res);
      if (!caller) return;

      const body = (req.body ?? {}) as { userId?: unknown };
      const targetId = typeof body.userId === 'string' ? body.userId.trim() : '';
      if (!targetId) {
        res.status(400).json({ error: 'ID akun target wajib disertakan.' });
        return;
      }

      if (targetId === caller.uid) {
        res.status(400).json({
          error: 'Anda tidak dapat menghapus akun yang sedang aktif digunakan.',
        });
        return;
      }

      const targetUser = await findUserById(targetId);
      if (!targetUser) {
        res.status(404).json({ error: 'Akun pengguna tidak ditemukan.' });
        return;
      }

      const targetAccess = resolveUserAccess(targetUser);
      if (targetAccess.accountType === 'admin_utama') {
        const allSnap = await getDocs(collection(firestore, USERS_COLLECTION));
        const adminCount = allSnap.docs.filter((d) => {
          const rec = d.data() as StoredUserRecord;
          return resolveUserAccess(rec).accountType === 'admin_utama';
        }).length;
        if (adminCount <= 1 && !isEnvPasscodeConfigured()) {
          res.status(400).json({
            error: 'Minimal harus terdapat satu akun Admin Utama yang aktif.',
          });
          return;
        }
      }

      await deleteDoc(doc(firestore, USERS_COLLECTION, targetId));
      res.status(200).json({ ok: true });
      return;
    }

    if (action === 'session' && method === 'GET') {
      const token = extractBearerToken(req);
      if (!token) {
        res.status(401).json({ authenticated: false });
        return;
      }
      const payload = verifySessionToken(token);
      if (!payload) {
        res.status(401).json({ authenticated: false });
        return;
      }
      if (!payload.isEnvAdmin) {
        const latestUser = await findUserById(payload.uid);
        if (!latestUser) {
          res.status(401).json({ authenticated: false });
          return;
        }
        res.status(200).json({
          authenticated: true,
          user: safeUserResponse(latestUser),
        });
        return;
      }
      res.status(200).json({
        authenticated: true,
        user: safeUserResponse({
          id: payload.uid,
          username: payload.sub,
          email: payload.email,
          role: payload.role,
          accountType: payload.accountType,
          permissions: payload.permissions,
          allowedMenus: payload.allowedMenus,
          isEnvAdmin: true,
        }),
      });
      return;
    }

    if (action === 'logout' && method === 'POST') {
      const token = extractBearerToken(req);
      if (token) {
        const payload = verifySessionToken(token);
        if (payload) {
          revokedTokenIds.add(payload.jti);
        }
      }
      res.status(200).json({ ok: true });
      return;
    }

    res.status(404).json({ error: 'Endpoint autentikasi tidak ditemukan.' });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Terjadi kesalahan pada server.';
    res.status(500).json({ error: msg });
  }
}

function withPromiseTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`Timeout: ${label}`)), ms);
    promise
      .then((val) => {
        clearTimeout(timer);
        resolve(val);
      })
      .catch((err) => {
        clearTimeout(timer);
        reject(err);
      });
  });
}

async function handlePublicMemberRegister(
  req: AuthRequestLike,
  res: AuthResponseLike,
  clientIp: string
): Promise<void> {
  if (!checkRateLimit(`public-reg:${clientIp}`, 15, 10 * 60 * 1000)) {
    res.status(429).json({
      error: 'Terlalu banyak percobaan pendaftaran dari jaringan ini. Coba lagi beberapa saat lagi.',
    });
    return;
  }

  let formulirAktif = true;
  const settingsData = await readPengaturanSettingsForEmail();
  if (settingsData.formulirAnggotaAktif === false) {
    formulirAktif = false;
  }

  if (!formulirAktif) {
    res.status(403).json({
      error: 'Formulir pendaftaran anggota sedang ditutup oleh pengurus.',
    });
    return;
  }

  const body = (req.body ?? {}) as Record<string, unknown>;
  const cleanNama = typeof body.nama === 'string' ? body.nama.trim().slice(0, 120) : '';
  const cleanEmailRaw = typeof body.email === 'string' ? body.email.trim() : '';
  const emailLower = cleanEmailRaw.toLowerCase();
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
  const kotaKelahiran =
    typeof body.kotaKelahiran === 'string' ? body.kotaKelahiran.trim().slice(0, 80) : undefined;
  const tanggalLahir =
    typeof body.tanggalLahir === 'string' ? body.tanggalLahir.trim().slice(0, 30) : undefined;
  const provinsi = typeof body.provinsi === 'string' ? body.provinsi.trim().slice(0, 80) : undefined;
  const kabupaten =
    typeof body.kabupaten === 'string' ? body.kabupaten.trim().slice(0, 80) : undefined;
  const kecamatan =
    typeof body.kecamatan === 'string' ? body.kecamatan.trim().slice(0, 80) : undefined;
  const kelurahan =
    typeof body.kelurahan === 'string' ? body.kelurahan.trim().slice(0, 80) : undefined;
  const alamatLengkap =
    typeof body.alamatLengkap === 'string' ? body.alamatLengkap.trim().slice(0, 300) : undefined;
  const rujukanNta =
    typeof body.rujukanNta === 'string' ? body.rujukanNta.trim().slice(0, 50) : undefined;
  const foto =
    typeof body.foto === 'string' &&
    body.foto.startsWith('data:image/') &&
    body.foto.length <= 850_000
      ? body.foto
      : undefined;

  if (cleanNama.length < 2) {
    res.status(400).json({ error: 'Nama lengkap wajib diisi minimal 2 karakter.' });
    return;
  }
  if (!cleanAmbalan) {
    res.status(400).json({ error: 'Organisasi / Ambalan wajib diisi.' });
    return;
  }
  if (cleanPhone.length < 5) {
    res.status(400).json({ error: 'No. Telepon / WhatsApp aktif wajib diisi.' });
    return;
  }
  if (!isValidEmail(emailLower) || emailLower.endsWith('.local')) {
    res.status(400).json({
      error: 'Alamat email aktif wajib diisi dengan format yang valid untuk pengiriman akun dan aplikasi.',
    });
    return;
  }

  let existingMemberCred: StoredMemberCredentialRecord | null = null;
  try {
    existingMemberCred = await withPromiseTimeout(
      findMemberCredentialByEmail(emailLower),
      3500,
      'find_member_email'
    );
  } catch (err: unknown) {
    const e = err as { code?: string; message?: string };
    console.warn('Backend: findMemberCredentialByEmail skipped/timeout', {
      code: e?.code,
      message: e?.message,
    });
  }
  if (existingMemberCred) {
    res.status(409).json({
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
  let username: string;
  try {
    username = await withPromiseTimeout(
      generateUniqueMemberUsername(cleanNama, emailLower),
      3500,
      'generate_username'
    );
  } catch {
    const base = emailLower.split('@')[0]?.replace(/[^a-z0-9._-]/g, '').slice(0, 14) || 'anggota';
    username = `${base}.${crypto.randomInt(100, 9999)}`;
  }

  const plainPassword = generateSecureMemberPassword();
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = hashPasswordScrypt(plainPassword, salt);

  const newAnggotaDoc = sanitizeFirestoreDocServer({
    id: anggotaId,
    nta: cleanNta,
    nama: cleanNama,
    gender,
    golongan,
    tingkatan,
    ambalan: cleanAmbalan,
    pangkalan: cleanPangkalan,
    ambacana: cleanAmbacana,
    status: 'Aktif' as const,
    kotaKelahiran: kotaKelahiran || undefined,
    tanggalLahir: tanggalLahir || undefined,
    provinsi: provinsi || undefined,
    kabupaten: kabupaten || undefined,
    kecamatan: kecamatan || undefined,
    kelurahan: kelurahan || undefined,
    alamatLengkap: alamatLengkap || undefined,
    noTelepon: cleanPhone,
    email: emailLower,
    rujukanNta: rujukanNta || undefined,
    foto: foto || undefined,
  });

  const newMemberAccountDoc: MemberAccountDoc = sanitizeFirestoreDocServer({
    uid,
    username,
    email: emailLower,
    nama: cleanNama,
    photoURL: foto || undefined,
    nta: cleanNta,
    anggotaId,
    gender,
    golongan,
    tingkatan,
    ambalan: cleanAmbalan,
    pangkalan: cleanPangkalan || undefined,
    noTelepon: cleanPhone,
    alamatLengkap: alamatLengkap || undefined,
    registeredAt: nowIso,
    updatedAt: nowIso,
    activatedAt: nowIso,
    status: 'Aktif',
    mustChangePassword: true,
    authProvider: 'credentials',
    accountRole: 'anggota',
  });

  const newMemberCredDoc: StoredMemberCredentialRecord = {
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

  try {
    await withPromiseTimeout(
      Promise.all([
        setDoc(doc(firestore, ANGGOTA_COLLECTION, String(anggotaId)), newAnggotaDoc, { merge: true }),
        setDoc(doc(firestore, MEMBER_ACCOUNTS_COLLECTION, uid), newMemberAccountDoc),
        setDoc(doc(firestore, MEMBER_CREDENTIALS_COLLECTION, uid), newMemberCredDoc),
      ]),
      10000,
      'save_member_docs'
    );
  } catch (saveErr: unknown) {
    const e = saveErr as { code?: string; message?: string };
    const code = String(e?.code || '').trim();
    const message = String(e?.message || '').trim();
    console.warn('Backend: Failed/timed out saving member docs', {
      projectId: firebaseServerConfig.projectId,
      code,
      message,
    });
    const detail =
      code === 'permission-denied'
        ? 'Akses tulis Firestore ditolak (permission-denied). Periksa Firestore Rules untuk koleksi anggota, memberAccounts, dan memberCredentials.'
        : message.toLowerCase().includes('timeout')
          ? `Koneksi ke database (${firebaseServerConfig.projectId}) melewati batas waktu. Silakan coba kirim ulang.`
          : `Database pendaftaran (${firebaseServerConfig.projectId}) belum merespons${code ? ` (${code})` : ''}. Coba lagi nanti.`;
    res.status(503).json({
      error: detail,
    });
    return;
  }

  const loginUrl = resolveMemberLoginUrl(req, body.appOrigin);
  const safeOrigin = resolveSafeAppOrigin(req, body.appOrigin);
  const downloadUrl = `${safeOrigin}/?app=anggota&unduh=aplikasi`;

  const mailDelivery = await deliverMemberWelcomeEmail({
    toEmail: emailLower,
    nama: cleanNama,
    nta: cleanNta,
    golongan,
    tingkatan,
    ambalan: cleanAmbalan,
    pangkalan: cleanPangkalan || undefined,
    username,
    password: plainPassword,
    loginUrl,
    downloadUrl,
    settingsData,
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
    emailSent: mailDelivery.emailSent,
    ...(mailDelivery.emailProvider ? { emailProvider: mailDelivery.emailProvider } : {}),
    ...(mailDelivery.emailError ? { emailError: mailDelivery.emailError } : {}),
  });
}

export async function handleMemberAccessRequest(
  req: AuthRequestLike,
  res: AuthResponseLike
): Promise<void> {
  try {
    const method = (req.method || 'GET').toUpperCase();
    if (method !== 'POST') {
      res.status(405).json({ error: 'Method tidak diizinkan. Gunakan POST.' });
      return;
    }

    const clientIp = getClientIp(req);
    const body = (req.body ?? {}) as Record<string, unknown>;
    const action = typeof body.action === 'string' ? body.action.trim().toLowerCase() : 'register';

    if (action === 'request-reset' || action === 'reset-password') {
      if (!checkRateLimit(`member-reset-ip:${clientIp}`, 10, 10 * 60 * 1000)) {
        res.status(429).json({
          error: 'Terlalu banyak permintaan kirim ulang akses. Tunggu beberapa saat lalu coba kembali.',
        });
        return;
      }

      const rawEmail = typeof body.email === 'string' ? body.email.trim() : '';
      const emailLower = rawEmail.toLowerCase();
      if (!isValidEmail(emailLower) || emailLower.endsWith('.local')) {
        res.status(400).json({ error: 'Masukkan alamat email anggota yang valid.' });
        return;
      }

      if (!checkRateLimit(`member-reset-email:${emailLower}`, 3, 15 * 60 * 1000)) {
        res.status(429).json({
          error: 'Permintaan untuk email ini baru saja diproses. Periksa kotak masuk atau folder Spam Anda.',
        });
        return;
      }

      if (!isEmailDeliveryConfigured()) {
        res.status(503).json({
          error:
            'Layanan email Resend belum dikonfigurasi di server. Tambahkan RESEND_API_KEY di Environment Variables.',
        });
        return;
      }

      const genericMessage =
        'Jika email tersebut terdaftar sebagai anggota aktif, password sementara baru dan tautan masuk telah dikirim ke email Anda.';

      const existingCred = await findMemberCredentialByEmail(emailLower);
      if (!existingCred || existingCred.status === 'Nonaktif') {
        res.status(200).json({ ok: true, message: genericMessage });
        return;
      }

      const nowIso = new Date().toISOString();
      const plainPassword = generateSecureMemberPassword();
      const salt = crypto.randomBytes(16).toString('hex');
      const hash = hashPasswordScrypt(plainPassword, salt);

      const updatedCred: StoredMemberCredentialRecord = {
        ...existingCred,
        email: emailLower,
        emailLower,
        salt,
        hash,
        status: 'Aktif',
        activatedAt: existingCred.activatedAt || nowIso,
        mustChangePassword: true,
        updatedAt: nowIso,
      };

      const existingAccount = await resolveMemberAccountDoc(existingCred);
      const updatedAccount: MemberAccountDoc = sanitizeFirestoreDocServer({
        ...existingAccount,
        email: emailLower,
        status: 'Aktif',
        activatedAt: existingAccount.activatedAt || nowIso,
        mustChangePassword: true,
        updatedAt: nowIso,
      });

      await Promise.all([
        setDoc(doc(firestore, MEMBER_CREDENTIALS_COLLECTION, existingCred.uid), updatedCred),
        setDoc(doc(firestore, MEMBER_ACCOUNTS_COLLECTION, existingCred.uid), updatedAccount, {
          merge: true,
        }),
      ]);

      const settingsData = await readPengaturanSettingsForEmail();
      const loginUrl = resolveMemberLoginUrl(req, body.appOrigin);
      const safeOrigin = resolveSafeAppOrigin(req, body.appOrigin);
      const downloadUrl = `${safeOrigin}/?app=anggota&unduh=aplikasi`;

      const mailDelivery = await deliverMemberWelcomeEmail({
        toEmail: emailLower,
        nama: existingCred.nama || existingAccount.nama,
        nta: existingCred.nta,
        golongan: existingAccount.golongan,
        tingkatan: existingAccount.tingkatan,
        ambalan: existingAccount.ambalan,
        pangkalan: existingAccount.pangkalan,
        username: existingCred.username,
        password: plainPassword,
        loginUrl,
        downloadUrl,
        settingsData,
      });

      if (!mailDelivery.emailSent) {
        res.status(502).json({
          ok: false,
          error: mailDelivery.emailError || 'Gagal mengirim email melalui layanan Resend.',
        });
        return;
      }

      res.status(200).json({
        ok: true,
        message: genericMessage,
        emailSent: true,
        ...(mailDelivery.emailProvider ? { emailProvider: mailDelivery.emailProvider } : {}),
      });
      return;
    }

    await handlePublicMemberRegister(req, res, clientIp);
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Terjadi kesalahan pada server.';
    res.status(500).json({ error: msg });
  }
}

