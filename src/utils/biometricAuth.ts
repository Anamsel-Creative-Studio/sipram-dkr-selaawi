/**
 * Biometric (Fingerprint / Face ID / Windows Hello) helper powered by WebAuthn Platform Authenticator.
 *
 * Security design:
 * - Never stores plaintext passwords or session secrets in localStorage.
 * - For server-verified quick sign-in (`mode: 'webauthn'`), the device creates a hardware-backed
 *   keypair and sends only the public key (SPKI) to `/api/auth/member-biometric-register-verify`.
 *   Subsequent logins sign a fresh single-use server challenge verified by Node `crypto.verify`.
 * - For accounts without a server credential session (e.g. Google Sign-In or preview),
 *   users can still enable a local device unlock (`mode: 'device-lock'`) that guards re-entry
 *   after the app returns from the background.
 */

export type BiometricMode = 'webauthn' | 'device-lock';

export interface BiometricCapability {
  supported: boolean;
  platformAuthenticator: boolean;
  inIframe: boolean;
  isSecureContext: boolean;
  label: string;
  shortLabel: string;
  deviceLabel: string;
  unavailableReason: string | null;
}

export interface BiometricPreference {
  enabled: boolean;
  mode: BiometricMode;
  credentialId: string;
  uid: string;
  username: string;
  identifier: string;
  displayName: string;
  deviceLabel: string;
  enrolledAt: string;
  lastVerifiedAt: string;
  autoLockEnabled: boolean;
  autoLockMinutes: number; // 0 = langsung, 1, 5, 15
}

export interface BiometricEnrollmentResult {
  ok: boolean;
  preference?: BiometricPreference;
  message: string;
}

export interface BiometricVerifyResult {
  ok: boolean;
  message: string;
  token?: string;
  user?: {
    uid: string;
    username: string;
    email?: string;
    namaLengkap?: string;
    role?: string;
    anggotaId?: string;
    nta?: string;
    ambalan?: string;
    fotoUrl?: string;
    [key: string]: unknown;
  };
}

const BIOMETRIC_PREF_KEY = 'sipram_biometric_pref_v1';

// ── Base64URL helpers ────────────────────────────────────────────────────────

export function arrayBufferToBase64Url(buffer: ArrayBuffer | Uint8Array): string {
  const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

export function base64UrlToUint8Array(base64url: string): Uint8Array<ArrayBuffer> {
  const padded = base64url.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (padded.length % 4)) % 4;
  const binary = atob(padded + '='.repeat(padLen));
  const buffer = new ArrayBuffer(binary.length);
  const bytes = new Uint8Array(buffer);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function randomChallengeBytes(len = 32): Uint8Array<ArrayBuffer> {
  const buffer = new ArrayBuffer(len);
  const out = new Uint8Array(buffer);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(out);
  } else {
    for (let i = 0; i < len; i++) {
      out[i] = Math.floor(Math.random() * 256);
    }
  }
  return out;
}

// ── Device / Platform labels ─────────────────────────────────────────────────

export function detectBiometricDeviceInfo(): {
  label: string;
  shortLabel: string;
  deviceLabel: string;
} {
  if (typeof navigator === 'undefined') {
    return {
      label: 'Sidik Jari / Face ID',
      shortLabel: 'Biometrik',
      deviceLabel: 'Perangkat Ini',
    };
  }
  const ua = navigator.userAgent || '';
  const platform = (navigator as Navigator & { userAgentData?: { platform?: string } }).userAgentData?.platform || navigator.platform || '';
  const isIOS = /iPhone|iPad|iPod/i.test(ua) || (platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const isMac = /Macintosh|Mac OS X/i.test(ua) && !isIOS;
  const isAndroid = /Android/i.test(ua);
  const isWindows = /Win/i.test(ua) || /Windows/i.test(platform);

  if (isIOS) {
    const isIpad = /iPad/i.test(ua) || (platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    return {
      label: 'Face ID / Touch ID',
      shortLabel: 'Face ID',
      deviceLabel: isIpad ? 'iPad' : 'iPhone',
    };
  }
  if (isAndroid) {
    return {
      label: 'Sidik Jari / Face Unlock',
      shortLabel: 'Sidik Jari',
      deviceLabel: 'Perangkat Android',
    };
  }
  if (isMac) {
    return {
      label: 'Touch ID',
      shortLabel: 'Touch ID',
      deviceLabel: 'Mac',
    };
  }
  if (isWindows) {
    return {
      label: 'Windows Hello',
      shortLabel: 'Windows Hello',
      deviceLabel: 'PC Windows',
    };
  }
  return {
    label: 'Sidik Jari / Face ID',
    shortLabel: 'Biometrik',
    deviceLabel: 'Perangkat Ini',
  };
}

export async function getBiometricCapability(): Promise<BiometricCapability> {
  const info = detectBiometricDeviceInfo();
  if (typeof window === 'undefined') {
    return {
      supported: false,
      platformAuthenticator: false,
      inIframe: false,
      isSecureContext: false,
      ...info,
      unavailableReason: 'Fitur biometrik hanya tersedia di browser perangkat.',
    };
  }

  let inIframe = false;
  try {
    inIframe = window.self !== window.top;
  } catch {
    inIframe = true;
  }

  const isSecureContext = Boolean(window.isSecureContext);
  const hasPublicKeyCredential = typeof window.PublicKeyCredential !== 'undefined';

  if (!isSecureContext) {
    return {
      supported: false,
      platformAuthenticator: false,
      inIframe,
      isSecureContext,
      ...info,
      unavailableReason: 'Fitur biometrik membutuhkan koneksi aman (HTTPS).',
    };
  }

  if (!hasPublicKeyCredential || !navigator.credentials) {
    return {
      supported: false,
      platformAuthenticator: false,
      inIframe,
      isSecureContext,
      ...info,
      unavailableReason: 'Browser ini belum mendukung autentikasi sidik jari / Face ID.',
    };
  }

  let platformAuthenticator = false;
  try {
    if (typeof window.PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable === 'function') {
      platformAuthenticator = await window.PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
    }
  } catch {
    platformAuthenticator = false;
  }

  if (inIframe) {
    return {
      supported: platformAuthenticator,
      platformAuthenticator,
      inIframe,
      isSecureContext,
      ...info,
      unavailableReason:
        'Buka aplikasi langsung di tab browser penuh atau pasang sebagai aplikasi (PWA) untuk mengaktifkan Sidik Jari / Face ID.',
    };
  }

  if (!platformAuthenticator) {
    return {
      supported: false,
      platformAuthenticator: false,
      inIframe,
      isSecureContext,
      ...info,
      unavailableReason:
        'Perangkat ini belum mengaktifkan kunci layar biometrik (Sidik Jari / Face ID / PIN perangkat).',
    };
  }

  return {
    supported: true,
    platformAuthenticator: true,
    inIframe,
    isSecureContext,
    ...info,
    unavailableReason: null,
  };
}

// ── Preference storage (non-sensitive metadata only) ─────────────────────────

export function loadBiometricPreference(): BiometricPreference | null {
  try {
    const raw = localStorage.getItem(BIOMETRIC_PREF_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<BiometricPreference>;
    if (!parsed || typeof parsed !== 'object' || !parsed.credentialId || !parsed.enabled) {
      return null;
    }
    return {
      enabled: Boolean(parsed.enabled),
      mode: parsed.mode === 'device-lock' ? 'device-lock' : 'webauthn',
      credentialId: String(parsed.credentialId),
      uid: String(parsed.uid || ''),
      username: String(parsed.username || ''),
      identifier: String(parsed.identifier || parsed.username || ''),
      displayName: String(parsed.displayName || 'Anggota'),
      deviceLabel: String(parsed.deviceLabel || detectBiometricDeviceInfo().deviceLabel),
      enrolledAt: String(parsed.enrolledAt || new Date().toISOString()),
      lastVerifiedAt: String(parsed.lastVerifiedAt || ''),
      autoLockEnabled: Boolean(parsed.autoLockEnabled),
      autoLockMinutes:
        typeof parsed.autoLockMinutes === 'number' && [0, 1, 5, 15].includes(parsed.autoLockMinutes)
          ? parsed.autoLockMinutes
          : 5,
    };
  } catch {
    return null;
  }
}

export function saveBiometricPreference(pref: BiometricPreference): void {
  try {
    localStorage.setItem(BIOMETRIC_PREF_KEY, JSON.stringify(pref));
  } catch {
    // ignore storage quota errors
  }
}

export function updateBiometricPreference(patch: Partial<BiometricPreference>): BiometricPreference | null {
  const current = loadBiometricPreference();
  if (!current) return null;
  const next: BiometricPreference = { ...current, ...patch };
  saveBiometricPreference(next);
  return next;
}

export function clearBiometricPreference(): void {
  try {
    localStorage.removeItem(BIOMETRIC_PREF_KEY);
  } catch {
    // ignore
  }
}

// ── Error mapping (Indonesian, user-friendly) ────────────────────────────────

export function mapBiometricErrorToMessage(err: unknown): string {
  const e = err as { name?: string; message?: string } | null;
  const name = e?.name || '';
  const msg = String(e?.message || '').toLowerCase();

  if (name === 'NotAllowedError') {
    if (msg.includes('permissions policy') || msg.includes('feature is not enabled')) {
      return 'Akses biometrik dibatasi di tampilan pratinjau. Buka aplikasi di tab baru atau pasang ke layar utama (PWA).';
    }
    return 'Verifikasi Sidik Jari / Face ID dibatalkan atau waktu habis.';
  }
  if (name === 'SecurityError') {
    return 'Akses biometrik diblokir oleh kebijakan keamanan browser. Pastikan aplikasi dibuka langsung melalui HTTPS (bukan di dalam frame).';
  }
  if (name === 'InvalidStateError') {
    return 'Perangkat ini sudah terdaftar untuk autentikasi biometrik.';
  }
  if (name === 'NotSupportedError') {
    return 'Perangkat atau browser ini belum mendukung kunci biometrik yang diperlukan.';
  }
  if (name === 'AbortError') {
    return 'Proses verifikasi biometrik dibatalkan.';
  }
  if (msg.includes('network') || msg.includes('failed to fetch')) {
    return 'Koneksi ke server gagal. Periksa internet Anda lalu coba lagi.';
  }
  return e?.message || 'Verifikasi biometrik belum dapat diselesaikan.';
}

// ── Server-verified WebAuthn Enrollment & Login ──────────────────────────────

function normalizePublicKeyAlgorithm(alg: number): 'ES256' | 'RS256' {
  if (alg === -257) return 'RS256';
  return 'ES256';
}

export async function enrollBiometricServer(params: {
  memberAuthToken: string;
  uid: string;
  username: string;
  identifier: string;
  displayName: string;
  autoLockEnabled?: boolean;
  autoLockMinutes?: number;
}): Promise<BiometricEnrollmentResult> {
  const cap = await getBiometricCapability();
  if (!cap.platformAuthenticator) {
    return { ok: false, message: cap.unavailableReason || 'Biometrik tidak tersedia di perangkat ini.' };
  }
  if (cap.inIframe) {
    return { ok: false, message: cap.unavailableReason || 'Buka aplikasi di tab penuh untuk mengaktifkan biometrik.' };
  }

  try {
    const optRes = await fetch('/api/auth/member-biometric-register-options', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${params.memberAuthToken}`,
      },
      body: JSON.stringify({
        deviceLabel: cap.deviceLabel,
      }),
    });

    const optData = await optRes.json().catch(() => ({}));
    if (!optRes.ok || !optData?.ok || !optData?.challenge) {
      return {
        ok: false,
        message: optData?.error || 'Gagal menyiapkan pendaftaran biometrik di server.',
      };
    }

    const userIdBytes = new TextEncoder().encode(String(optData.user?.id || params.uid).slice(0, 64));

    const credential = (await navigator.credentials.create({
      publicKey: {
        challenge: base64UrlToUint8Array(String(optData.challenge)),
        rp: {
          name: String(optData.rp?.name || 'SIPRAM'),
          id: String(optData.rp?.id || window.location.hostname),
        },
        user: {
          id: userIdBytes,
          name: String(optData.user?.name || params.username || params.identifier || 'anggota'),
          displayName: String(optData.user?.displayName || params.displayName || 'Anggota'),
        },
        pubKeyCredParams: [
          { type: 'public-key', alg: -7 },   // ES256 (ECDSA P-256)
          { type: 'public-key', alg: -257 }, // RS256 (fallback)
        ],
        authenticatorSelection: {
          authenticatorAttachment: 'platform',
          userVerification: 'required',
          residentKey: 'preferred',
        },
        timeout: 60000,
        attestation: 'none',
      },
    })) as PublicKeyCredential | null;

    if (!credential) {
      return { ok: false, message: 'Pendaftaran Sidik Jari / Face ID dibatalkan.' };
    }

    const response = credential.response as AuthenticatorAttestationResponse & {
      getPublicKey?: () => ArrayBuffer | null;
      getPublicKeyAlgorithm?: () => number;
    };

    const spkiBuf = typeof response.getPublicKey === 'function' ? response.getPublicKey() : null;
    if (!spkiBuf) {
      // Browser lacks getPublicKey(); fall back safely to device-only app lock.
      const fallbackPref: BiometricPreference = {
        enabled: true,
        mode: 'device-lock',
        credentialId: credential.id,
        uid: params.uid,
        username: params.username,
        identifier: params.identifier,
        displayName: params.displayName,
        deviceLabel: cap.deviceLabel,
        enrolledAt: new Date().toISOString(),
        lastVerifiedAt: new Date().toISOString(),
        autoLockEnabled: params.autoLockEnabled ?? true,
        autoLockMinutes: params.autoLockMinutes ?? 5,
      };
      saveBiometricPreference(fallbackPref);
      return {
        ok: true,
        preference: fallbackPref,
        message: `${cap.label} aktif untuk kunci cepat aplikasi di perangkat ini.`,
      };
    }

    const algNum = typeof response.getPublicKeyAlgorithm === 'function' ? response.getPublicKeyAlgorithm() : -7;
    const alg = normalizePublicKeyAlgorithm(algNum);

    const verifyRes = await fetch('/api/auth/member-biometric-register-verify', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${params.memberAuthToken}`,
      },
      body: JSON.stringify({
        challengeId: optData.challengeId,
        credentialId: credential.id,
        rawId: arrayBufferToBase64Url(credential.rawId),
        clientDataJSON: arrayBufferToBase64Url(response.clientDataJSON),
        publicKeySpki: arrayBufferToBase64Url(spkiBuf),
        alg,
        deviceLabel: cap.deviceLabel,
      }),
    });

    const verifyData = await verifyRes.json().catch(() => ({}));
    if (!verifyRes.ok || !verifyData?.ok) {
      return {
        ok: false,
        message: verifyData?.error || 'Server belum dapat memverifikasi pendaftaran biometrik.',
      };
    }

    const pref: BiometricPreference = {
      enabled: true,
      mode: 'webauthn',
      credentialId: credential.id,
      uid: params.uid,
      username: params.username,
      identifier: params.identifier,
      displayName: params.displayName,
      deviceLabel: cap.deviceLabel,
      enrolledAt: new Date().toISOString(),
      lastVerifiedAt: new Date().toISOString(),
      autoLockEnabled: params.autoLockEnabled ?? true,
      autoLockMinutes: params.autoLockMinutes ?? 5,
    };
    saveBiometricPreference(pref);

    return {
      ok: true,
      preference: pref,
      message: `${cap.label} berhasil diaktifkan untuk masuk cepat ke aplikasi.`,
    };
  } catch (err) {
    return {
      ok: false,
      message: mapBiometricErrorToMessage(err),
    };
  }
}

export async function enrollBiometricDeviceLock(params: {
  uid: string;
  username: string;
  identifier: string;
  displayName: string;
  autoLockEnabled?: boolean;
  autoLockMinutes?: number;
}): Promise<BiometricEnrollmentResult> {
  const cap = await getBiometricCapability();
  if (!cap.platformAuthenticator) {
    return { ok: false, message: cap.unavailableReason || 'Biometrik tidak tersedia di perangkat ini.' };
  }
  if (cap.inIframe) {
    return { ok: false, message: cap.unavailableReason || 'Buka aplikasi di tab penuh untuk mengaktifkan biometrik.' };
  }

  try {
    const userIdBytes = new TextEncoder().encode(String(params.uid || params.username || 'anggota').slice(0, 64));
    const credential = (await navigator.credentials.create({
      publicKey: {
        challenge: randomChallengeBytes(32),
        rp: {
          name: 'SIPRAM',
          id: window.location.hostname,
        },
        user: {
          id: userIdBytes,
          name: params.username || params.identifier || 'anggota',
          displayName: params.displayName || 'Anggota',
        },
        pubKeyCredParams: [
          { type: 'public-key', alg: -7 },
          { type: 'public-key', alg: -257 },
        ],
        authenticatorSelection: {
          authenticatorAttachment: 'platform',
          userVerification: 'required',
          residentKey: 'discouraged',
        },
        timeout: 60000,
        attestation: 'none',
      },
    })) as PublicKeyCredential | null;

    if (!credential) {
      return { ok: false, message: 'Pendaftaran Sidik Jari / Face ID dibatalkan.' };
    }

    const pref: BiometricPreference = {
      enabled: true,
      mode: 'device-lock',
      credentialId: credential.id,
      uid: params.uid,
      username: params.username,
      identifier: params.identifier,
      displayName: params.displayName,
      deviceLabel: cap.deviceLabel,
      enrolledAt: new Date().toISOString(),
      lastVerifiedAt: new Date().toISOString(),
      autoLockEnabled: params.autoLockEnabled ?? true,
      autoLockMinutes: params.autoLockMinutes ?? 5,
    };
    saveBiometricPreference(pref);

    return {
      ok: true,
      preference: pref,
      message: `${cap.label} aktif untuk mengunci & membuka cepat aplikasi di perangkat ini.`,
    };
  } catch (err) {
    return {
      ok: false,
      message: mapBiometricErrorToMessage(err),
    };
  }
}

export async function verifyBiometricServerLogin(pref?: BiometricPreference | null): Promise<BiometricVerifyResult> {
  const target = pref || loadBiometricPreference();
  if (!target || !target.enabled || !target.credentialId) {
    return { ok: false, message: 'Belum ada Sidik Jari / Face ID yang terdaftar di perangkat ini.' };
  }
  if (target.mode !== 'webauthn') {
    return {
      ok: false,
      message: 'Biometrik saat ini aktif sebagai kunci layar lokal. Silakan masuk dengan password/Google untuk sesi baru.',
    };
  }

  const cap = await getBiometricCapability();
  if (!cap.platformAuthenticator) {
    return { ok: false, message: cap.unavailableReason || 'Biometrik tidak tersedia di perangkat ini.' };
  }
  if (cap.inIframe) {
    return { ok: false, message: cap.unavailableReason || 'Buka aplikasi di tab penuh untuk masuk dengan biometrik.' };
  }

  try {
    const optRes = await fetch('/api/auth/member-biometric-login-options', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        credentialId: target.credentialId,
        identifier: target.identifier || target.username,
      }),
    });

    const optData = await optRes.json().catch(() => ({}));
    if (!optRes.ok || !optData?.ok || !optData?.challenge) {
      return {
        ok: false,
        message: optData?.error || 'Sesi masuk cepat biometrik belum tersedia. Silakan masuk dengan password.',
      };
    }

    const assertion = (await navigator.credentials.get({
      publicKey: {
        challenge: base64UrlToUint8Array(String(optData.challenge)),
        rpId: String(optData.rpId || window.location.hostname),
        allowCredentials: [
          {
            type: 'public-key',
            id: base64UrlToUint8Array(target.credentialId),
            transports: ['internal'],
          },
        ],
        userVerification: 'required',
        timeout: 60000,
      },
    })) as PublicKeyCredential | null;

    if (!assertion) {
      return { ok: false, message: 'Verifikasi Sidik Jari / Face ID dibatalkan.' };
    }

    const assertRes = assertion.response as AuthenticatorAssertionResponse;
    const verifyRes = await fetch('/api/auth/member-biometric-login-verify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        challengeId: optData.challengeId,
        credentialId: assertion.id,
        clientDataJSON: arrayBufferToBase64Url(assertRes.clientDataJSON),
        authenticatorData: arrayBufferToBase64Url(assertRes.authenticatorData),
        signature: arrayBufferToBase64Url(assertRes.signature),
      }),
    });

    const verifyData = await verifyRes.json().catch(() => ({}));
    if (!verifyRes.ok || !verifyData?.ok || !verifyData?.token) {
      return {
        ok: false,
        message: verifyData?.error || 'Verifikasi biometrik ditolak. Silakan masuk dengan password.',
      };
    }

    updateBiometricPreference({ lastVerifiedAt: new Date().toISOString() });

    return {
      ok: true,
      token: String(verifyData.token),
      user: verifyData.memberProfile || verifyData.user,
      message: 'Berhasil masuk dengan biometrik.',
    };
  } catch (err) {
    return { ok: false, message: mapBiometricErrorToMessage(err) };
  }
}

export async function verifyLocalDeviceBiometric(pref?: BiometricPreference | null): Promise<BiometricVerifyResult> {
  const target = pref || loadBiometricPreference();
  if (!target || !target.enabled || !target.credentialId) {
    return { ok: false, message: 'Belum ada Sidik Jari / Face ID yang aktif di perangkat ini.' };
  }

  const cap = await getBiometricCapability();
  if (!cap.platformAuthenticator) {
    return { ok: false, message: cap.unavailableReason || 'Biometrik tidak tersedia di perangkat ini.' };
  }
  if (cap.inIframe) {
    return { ok: false, message: cap.unavailableReason || 'Buka aplikasi di tab penuh untuk verifikasi biometrik.' };
  }

  try {
    const assertion = (await navigator.credentials.get({
      publicKey: {
        challenge: randomChallengeBytes(32),
        rpId: window.location.hostname,
        allowCredentials: [
          {
            type: 'public-key',
            id: base64UrlToUint8Array(target.credentialId),
            transports: ['internal'],
          },
        ],
        userVerification: 'required',
        timeout: 60000,
      },
    })) as PublicKeyCredential | null;

    if (!assertion) {
      return { ok: false, message: 'Verifikasi Sidik Jari / Face ID dibatalkan.' };
    }

    updateBiometricPreference({ lastVerifiedAt: new Date().toISOString() });
    return {
      ok: true,
      message: `${cap.label} berhasil diverifikasi.`,
    };
  } catch (err) {
    return { ok: false, message: mapBiometricErrorToMessage(err) };
  }
}

export async function revokeBiometricCredential(memberAuthToken?: string): Promise<void> {
  const pref = loadBiometricPreference();
  if (pref && pref.mode === 'webauthn' && memberAuthToken) {
    try {
      await fetch('/api/auth/member-biometric-revoke', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${memberAuthToken}`,
        },
        body: JSON.stringify({ credentialId: pref.credentialId }),
      });
    } catch {
      // Best-effort server revoke; still clear local preference
    }
  }
  clearBiometricPreference();
}
