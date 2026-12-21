/**
 * Helper utility for public member registration routing and URL construction.
 * Ensures scanning the QR code or visiting any public link opens the form directly
 * without requiring authentication or being blocked by login guards.
 */

export const VERCEL_PRODUCTION_URL = 'https://siap-garut-psi.vercel.app';
export const PUBLIC_FORMULIR_PARAM = 'formulir';
export const PUBLIC_FORMULIR_VALUE = 'dkr-selaawi';

/**
 * Checks whether an origin string belongs to a local dev or private preview host
 * where phone QR scanning would fail or require platform login.
 */
export function isDevOrPreviewOrigin(origin: string): boolean {
  const lower = (origin || '').trim().toLowerCase();
  if (!lower) return true;
  return (
    lower.includes('localhost') ||
    lower.includes('127.0.0.1') ||
    lower.includes('0.0.0.0') ||
    lower.includes('ais-dev-') ||
    lower.includes('ais-pre-')
  );
}

/**
 * Normalizes a user-supplied base URL or full form URL down to its clean origin (protocol + host).
 * Returns an empty string if invalid.
 */
export function normalizeBaseOrigin(raw: string | undefined | null): string {
  const trimmed = (raw || '').trim();
  if (!trimmed) return '';
  try {
    const withProtocol = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
    const parsed = new URL(withProtocol);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return '';
    return parsed.origin.replace(/\/+$/, '');
  } catch {
    return '';
  }
}

/**
 * Checks whether the current browser URL is targeting the public member registration form.
 * Supports:
 * - Query params: ?formulir=dkr-selaawi, ?formulir=anggota, ?formulir=1, ?formulir=true, ?formulir (empty value)
 * - Query params: ?daftar=anggota, ?daftar=1, ?daftar=true, ?daftar, ?pendaftaran
 * - Query params: ?mode=formulir, ?view=formulir, ?page=formulir
 * - Pathnames: /formulir, /formulir/..., /daftar, /pendaftaran, /register, /join
 * - Hashes: #/formulir, #/daftar, #/pendaftaran, #formulir, #daftar
 */
export function isPublicRegistrationRoute(): boolean {
  if (typeof window === 'undefined') return false;

  try {
    const pathname = (window.location.pathname || '').toLowerCase().replace(/\/+$/, '');
    if (
      pathname === '/formulir' ||
      pathname === '/daftar' ||
      pathname === '/pendaftaran' ||
      pathname === '/register' ||
      pathname === '/join' ||
      pathname.startsWith('/formulir/') ||
      pathname.startsWith('/daftar/') ||
      pathname.startsWith('/pendaftaran/')
    ) {
      return true;
    }

    const hash = (window.location.hash || '').toLowerCase();
    if (
      hash === '#/formulir' ||
      hash === '#/daftar' ||
      hash === '#/pendaftaran' ||
      hash === '#formulir' ||
      hash === '#daftar' ||
      hash.includes('formulir') ||
      hash.includes('pendaftaran')
    ) {
      return true;
    }

    const search = window.location.search;
    if (search) {
      const params = new URLSearchParams(search);

      // Check ?formulir (exclude ?formulir=organisasi / ?formulir=org which targets org registration)
      if (params.has('formulir')) {
        const val = (params.get('formulir') || '').trim().toLowerCase();
        if (val !== 'false' && val !== '0' && val !== 'no' && val !== 'organisasi' && val !== 'org') {
          return true;
        }
      }

      // Check ?daftar (exclude ?daftar=organisasi / ?daftar=org)
      if (params.has('daftar')) {
        const val = (params.get('daftar') || '').trim().toLowerCase();
        if (val !== 'false' && val !== '0' && val !== 'no' && val !== 'organisasi' && val !== 'org') {
          return true;
        }
      }

      // Check ?pendaftaran
      if (params.has('pendaftaran')) {
        return true;
      }

      // Check ?mode, ?view, or ?page
      const mode = (
        params.get('mode') ||
        params.get('view') ||
        params.get('page') ||
        ''
      )
        .trim()
        .toLowerCase();
      if (
        mode === 'formulir' ||
        mode === 'daftar' ||
        mode === 'pendaftaran' ||
        mode === 'register' ||
        mode === 'public-form'
      ) {
        return true;
      }
    }
  } catch {
    // Fallback if URL parsing fails
  }

  return false;
}

/**
 * Checks whether the current browser URL explicitly targets the Member App portal
 * (e.g. ?app=anggota, ?app=member, ?mode=anggota, or ?unduh=aplikasi).
 */
export function isMemberAppQueryRoute(): boolean {
  if (typeof window === 'undefined') return false;
  if (isPublicRegistrationRoute() || isPublicOrgRegistrationRoute()) return false;
  try {
    const pathname = (window.location.pathname || '').toLowerCase().replace(/\/+$/, '');
    if (pathname === '/anggota' || pathname === '/member' || pathname === '/aplikasi-anggota') {
      return true;
    }
    const params = new URLSearchParams(window.location.search);
    const appParam = (params.get('app') || params.get('mode') || params.get('portal') || '')
      .trim()
      .toLowerCase();
    const unduhParam = (params.get('unduh') || '').trim().toLowerCase();
    return (
      appParam === 'anggota' ||
      appParam === 'member' ||
      unduhParam === 'aplikasi' ||
      unduhParam === '1' ||
      unduhParam === 'true'
    );
  } catch {
    return false;
  }
}

/**
 * Checks whether the current browser URL explicitly targets the Organization App portal
 * (e.g. ?app=organisasi, ?app=org, ?app=ambalan, or /organisasi).
 */
export function isPublicOrgRegistrationRoute(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const pathname = (window.location.pathname || '').toLowerCase().replace(/\/+$/, '');
    if (pathname === '/daftar-organisasi' || pathname === '/formulir-organisasi') {
      return true;
    }
    const params = new URLSearchParams(window.location.search);
    const fVal = (params.get('formulir') || params.get('daftar') || '').trim().toLowerCase();
    return fVal === 'organisasi' || fVal === 'org';
  } catch {
    return false;
  }
}

export function isOrgAppQueryRoute(): boolean {
  if (typeof window === 'undefined') return false;
  if (isPublicRegistrationRoute() || isPublicOrgRegistrationRoute()) return false;
  try {
    const pathname = (window.location.pathname || '').toLowerCase().replace(/\/+$/, '');
    if (
      pathname === '/organisasi' ||
      pathname === '/org' ||
      pathname === '/ambalan' ||
      pathname === '/aplikasi-organisasi'
    ) {
      return true;
    }
    const params = new URLSearchParams(window.location.search);
    const appParam = (params.get('app') || params.get('mode') || params.get('portal') || '')
      .trim()
      .toLowerCase();
    return appParam === 'organisasi' || appParam === 'org' || appParam === 'ambalan';
  } catch {
    return false;
  }
}

/**
 * Builds the canonical public member form URL for QR codes and sharing.
 * Priority:
 * 1. Explicit customOrigin (e.g. saved in settings.publicFormBaseUrl)
 * 2. VITE_PUBLIC_APP_URL env variable if configured
 * 3. Current window.location.origin if it is a public domain (e.g. *.vercel.app or custom domain)
 * 4. VERCEL_PRODUCTION_URL fallback when running on localhost or private preview hosts
 */
export function buildPublicMemberFormUrl(customOrigin?: string): string {
  let origin = normalizeBaseOrigin(customOrigin);

  if (!origin) {
    const envOrigin = normalizeBaseOrigin(import.meta.env?.VITE_PUBLIC_APP_URL as string | undefined);
    if (envOrigin) {
      origin = envOrigin;
    }
  }

  if (!origin && typeof window !== 'undefined' && window.location.origin) {
    const currentOrigin = normalizeBaseOrigin(window.location.origin);
    if (currentOrigin && !isDevOrPreviewOrigin(currentOrigin)) {
      origin = currentOrigin;
    }
  }

  if (!origin) {
    origin = VERCEL_PRODUCTION_URL;
  }

  return `${origin}/?${PUBLIC_FORMULIR_PARAM}=${PUBLIC_FORMULIR_VALUE}`;
}

export type PublicWebsitePageParam = 'berita' | 'profil' | 'organisasi' | 'agenda' | 'publikasi';

/**
 * Checks whether the current URL targets the public standalone Website portal
 * (?website, ?portal=website, ?app=website, or /website).
 */
export function isPublicWebsiteRoute(): boolean {
  if (typeof window === 'undefined') return false;
  if (isPublicRegistrationRoute() || isPublicOrgRegistrationRoute()) return false;
  try {
    const pathname = (window.location.pathname || '').toLowerCase().replace(/\/+$/, '');
    if (pathname === '/website' || pathname === '/berita-publik' || pathname === '/portal-publik') {
      return true;
    }
    const params = new URLSearchParams(window.location.search);
    if (params.has('website')) {
      const val = (params.get('website') || '').trim().toLowerCase();
      if (val !== 'false' && val !== '0' && val !== 'no') {
        return true;
      }
    }
    const portalParam = (params.get('portal') || params.get('app') || params.get('mode') || '')
      .trim()
      .toLowerCase();
    if (portalParam === 'website' || portalParam === 'publik' || portalParam === 'web') {
      return true;
    }
  } catch {
    // Ignore parse errors
  }
  return false;
}

export function getPublicWebsiteInitialPage(): PublicWebsitePageParam {
  if (typeof window === 'undefined') return 'berita';
  try {
    const params = new URLSearchParams(window.location.search);
    const page = (params.get('page') || params.get('tab') || '').trim().toLowerCase();
    if (
      page === 'berita' ||
      page === 'profil' ||
      page === 'organisasi' ||
      page === 'agenda' ||
      page === 'publikasi'
    ) {
      return page;
    }
  } catch {
    // Ignore
  }
  return 'berita';
}

export function buildPublicWebsiteUrl(
  customOrigin?: string,
  page?: PublicWebsitePageParam
): string {
  let origin = normalizeBaseOrigin(customOrigin);
  if (!origin) {
    const envOrigin = normalizeBaseOrigin(import.meta.env?.VITE_PUBLIC_APP_URL as string | undefined);
    if (envOrigin) origin = envOrigin;
  }
  if (!origin && typeof window !== 'undefined' && window.location.origin) {
    const currentOrigin = normalizeBaseOrigin(window.location.origin);
    if (currentOrigin && !isDevOrPreviewOrigin(currentOrigin)) {
      origin = currentOrigin;
    }
  }
  if (!origin) {
    origin = VERCEL_PRODUCTION_URL;
  }
  const suffix = page ? `&page=${encodeURIComponent(page)}` : '';
  return `${origin}/?website=1${suffix}`;
}

export function getVerificationQueryCode(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    const params = new URLSearchParams(window.location.search);
    const code = (params.get('verif') || params.get('verify') || '').trim();
    return code || null;
  } catch {
    return null;
  }
}

export function buildVerificationQrUrl(code: string, customOrigin?: string): string {
  const clean = (code || '').trim();
  if (!clean || clean === '-') return '-';
  let origin = normalizeBaseOrigin(customOrigin);
  if (!origin && typeof window !== 'undefined' && window.location.origin) {
    origin = normalizeBaseOrigin(window.location.origin);
  }
  if (!origin) {
    origin = VERCEL_PRODUCTION_URL;
  }
  return `${origin}/?verif=${encodeURIComponent(clean)}`;
}

