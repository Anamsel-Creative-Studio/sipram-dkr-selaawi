/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, signOut, User as FirebaseUser } from 'firebase/auth';
import { doc, onSnapshot } from 'firebase/firestore';
import { ShinyAppLogo } from './components/RamyaLogo';
import { ToastContainer } from './components/ToastContainer';
import type { UpdateAuthAccountPayload } from './components/views/AgendaView';
import type { AuthSession, LoginRole } from './components/views/LoginView';
import { MENU_STRUCTURE } from './data/seedData';
import { usePWAInstall } from './hooks/usePWAInstall';
import { ALLOWED_UIDS, auth, db, FIRESTORE_COLLECTIONS } from './lib/firebase';
import { useSipramukaStore } from './store/useSipramukaStore';

const Header = lazy(() =>
  import('./components/Header').then((m) => ({ default: m.Header }))
);
const Sidebar = lazy(() =>
  import('./components/Sidebar').then((m) => ({ default: m.Sidebar }))
);
const SubmenuTabs = lazy(() =>
  import('./components/SubmenuTabs').then((m) => ({ default: m.SubmenuTabs }))
);

function shouldShowSubmenuRail(activeMenu: MenuId, activeSubmenu: SubmenuId): boolean {
  if (activeMenu === 'agenda' && activeSubmenu === 'pengaturan') return false;
  const menu = MENU_STRUCTURE.find((item) => item.id === activeMenu);
  return Boolean(menu && menu.submenus.length > 1);
}

function isAiStudioPreviewHost(): boolean {
  if (typeof window === 'undefined') return false;
  const host = window.location.hostname.toLowerCase();
  return (
    (host.startsWith('ais-dev-') && host.endsWith('.run.app')) ||
    (host.startsWith('ais-pre-') && host.endsWith('.run.app')) ||
    host === 'localhost' ||
    host === '127.0.0.1'
  );
}

function shouldBypassLoginInAiStudio(): boolean {
  if (!isAiStudioPreviewHost()) return false;
  if (
    isPublicRegistrationRoute() ||
    isPublicOrgRegistrationRoute() ||
    isPublicWebsiteRoute() ||
    isMemberAppQueryRoute() ||
    isOrgAppQueryRoute()
  ) {
    return false;
  }
  return true;
}

function createAiStudioPreviewSession(): AuthSession {
  return {
    id: 'aistudio-preview-admin',
    token: 'local-admin-token-aistudio-preview',
    username: 'Administrator',
    email: 'admin.dkrselaawi@gmail.com',
    role: 'Admin Utama',
    accountType: 'admin_utama',
    permissions: { canCreate: true, canEdit: true, canDelete: true },
    allowedMenus: resolveAllowedMenus('admin_utama', undefined),
    isEnvAdmin: true,
  };
}

function getInitialShouldLoadCollections(): boolean {
  if (typeof window === 'undefined') return false;
  if (isPublicRegistrationRoute() || isPublicOrgRegistrationRoute()) return false;
  if (isPublicWebsiteRoute() || Boolean(getVerificationQueryCode())) return true;
  if (shouldBypassLoginInAiStudio()) return true;
  if (isMemberAppQueryRoute() || isOrgAppQueryRoute()) return true;
  const params = new URLSearchParams(window.location.search);
  if (
    params.get('kta') ||
    params.get('checkin') ||
    params.get('nta') ||
    params.get('code') ||
    params.get('token')
  ) {
    return true;
  }
  try {
    const saved = localStorage.getItem('sipramuka_portal_mode');
    if (saved === 'member' || saved === 'org') return true;
  } catch {
    // Ignore storage access errors
  }
  return false;
}

const CommandSearchModal = lazy(() =>
  import('./components/CommandSearchModal').then((m) => ({ default: m.CommandSearchModal }))
);
const KtaInfoPopupModal = lazy(() =>
  import('./components/KtaInfoPopupModal').then((m) => ({ default: m.KtaInfoPopupModal }))
);
const PusatBantuanModal = lazy(() =>
  import('./components/PusatBantuanModal').then((m) => ({ default: m.PusatBantuanModal }))
);
const PWAInstallBanner = lazy(() =>
  import('./components/PWAInstallBanner').then((m) => ({ default: m.PWAInstallBanner }))
);
const AdministrasiView = lazy(() =>
  import('./components/views/AdministrasiView').then((m) => ({ default: m.AdministrasiView }))
);
const AgendaView = lazy(() =>
  import('./components/views/AgendaView').then((m) => ({ default: m.AgendaView }))
);
const DashboardView = lazy(() =>
  import('./components/views/DashboardView').then((m) => ({ default: m.DashboardView }))
);
const InventarisView = lazy(() =>
  import('./components/views/InventarisView').then((m) => ({ default: m.InventarisView }))
);
const KeanggotaanView = lazy(() =>
  import('./components/views/KeanggotaanView').then((m) => ({ default: m.KeanggotaanView }))
);
const KelolaAplikasiView = lazy(() =>
  import('./components/views/KelolaAplikasiView').then((m) => ({ default: m.KelolaAplikasiView }))
);
const KepengurusanView = lazy(() =>
  import('./components/views/KepengurusanView').then((m) => ({ default: m.KepengurusanView }))
);
const KeuanganView = lazy(() =>
  import('./components/views/KeuanganView').then((m) => ({ default: m.KeuanganView }))
);
const LoginView = lazy(() =>
  import('./components/views/LoginView').then((m) => ({ default: m.LoginView }))
);
const MemberAppView = lazy(() =>
  import('./components/views/MemberAppView').then((m) => ({ default: m.MemberAppView }))
);
const OrgAppView = lazy(() =>
  import('./components/views/OrgAppView').then((m) => ({ default: m.OrgAppView }))
);
const NotifikasiAplikasiView = lazy(() =>
  import('./components/views/NotifikasiAplikasiView').then((m) => ({
    default: m.NotifikasiAplikasiView,
  }))
);
const OrganisasiView = lazy(() =>
  import('./components/views/OrganisasiView').then((m) => ({ default: m.OrganisasiView }))
);
const PengembanganView = lazy(() =>
  import('./components/views/PengembanganView').then((m) => ({ default: m.PengembanganView }))
);
const PublicAnggotaFormView = lazy(() =>
  import('./components/views/PublicAnggotaFormView').then((m) => ({
    default: m.PublicAnggotaFormView,
  }))
);
const PublicOrgFormView = lazy(() =>
  import('./components/views/PublicOrgFormView').then((m) => ({
    default: m.PublicOrgFormView,
  }))
);
const KelolaWebsiteSection = lazy(() =>
  import('./components/kelola/KelolaWebsiteSection').then((m) => ({
    default: m.KelolaWebsiteSection,
  }))
);
const PublicVerifyDocModal = lazy(() =>
  import('./components/PublicVerifyDocModal').then((m) => ({
    default: m.PublicVerifyDocModal,
  }))
);
import {
  AccountType,
  CheckInResult,
  ManagedMenuId,
  MemberAccountProfile,
  MenuId,
  SubmenuId,
  UserPermissions,
} from './types/sipramuka';
import {
  ACCOUNT_TYPE_LABELS,
  areMenuListsEqual,
  canAccessMenu,
  getDefaultRouteForUser,
  normalizeAccountType,
  resolveAllowedMenus,
} from './utils/accessControl';
import { findKtaProfileByCode, parseQrCodePayload } from './utils/ktaQrUtils';
import {
  getPublicWebsiteInitialPage,
  getVerificationQueryCode,
  isMemberAppQueryRoute,
  isOrgAppQueryRoute,
  isPublicOrgRegistrationRoute,
  isPublicRegistrationRoute,
  isPublicWebsiteRoute,
  PublicWebsitePageParam,
} from './utils/publicRouteUtils';

export default function App() {
  const [shouldLoadCollections, setShouldLoadCollections] = useState<boolean>(
    getInitialShouldLoadCollections
  );
  const {
    data,
    toasts,
    isSyncing,
    isInitialLoading,
    firestoreError,
    addToast,
    dismissToast,
    addPengurus,
    updatePengurus,
    deletePengurus,
    addPembina,
    updatePembina,
    deletePembina,
    addOrganisasi,
    updateOrganisasi,
    deleteOrganisasi,
    addPasbaraAngkatan,
    updatePasbaraAngkatan,
    deletePasbaraAngkatan,
    addAnggota,
    submitPublicAnggota,
    registerPublicMember,
    registerPublicOrg,
    updateAnggota,
    deleteAnggota,
    addPartisipanKarier,
    updatePartisipanKarier,
    deletePartisipanKarier,
    addDiklat,
    updateDiklat,
    deleteDiklat,
    addInventaris,
    updateInventaris,
    inspectInventaris,
    deleteInventaris,
    addKategori,
    deleteKategori,
    addPeminjamanInventaris,
    updatePeminjamanInventaris,
    deletePeminjamanInventaris,
    addAgenda,
    updateAgenda,
    deleteAgenda,
    addRencanaKegiatan,
    updateRencanaKegiatan,
    deleteRencanaKegiatan,
    addBerita,
    updateBerita,
    deleteBerita,
    addPesertaAgenda,
    addTamuAgenda,
    markPesertaAgendaIzin,
    deletePesertaAgenda,
    addSurat,
    updateSurat,
    deleteSurat,
    addDokumenKegiatan,
    updateDokumenKegiatan,
    deleteDokumenKegiatan,
    addNotulensi,
    updateNotulensi,
    deleteNotulensi,
    addIuranAnggota,
    updateIuranAnggota,
    deleteIuranAnggota,
    addAnggaranKegiatan,
    updateAnggaranKegiatan,
    deleteAnggaranKegiatan,
    addTransaksiKeuangan,
    updateTransaksiKeuangan,
    deleteTransaksiKeuangan,
    checkInByTicketCode,
    undoCheckIn,
    setAuditActor,
    updatePengaturan,
    importFullBackup,
    resetToSeedData,
    syncWithGasEndpoint,
  } = useSipramukaStore({ enableFullSync: shouldLoadCollections });

  // Session token kept strictly in React memory (never persisted in localStorage/sessionStorage)
  const [authSession, setAuthSession] = useState<AuthSession | null>(() =>
    shouldBypassLoginInAiStudio() ? createAiStudioPreviewSession() : null
  );
  const pwaInstall = usePWAInstall();

  const [isHelpOpen, setIsHelpOpen] = useState(false);
  const [pendingKtaLinkCode, setPendingKtaLinkCode] = useState<string | null>(null);
  const [pendingCheckInLinkCode, setPendingCheckInLinkCode] = useState<string | null>(null);
  const [ktaPopupState, setKtaPopupState] = useState<{ code: string; scannedAt?: string } | null>(
    null
  );

  const [activeMenu, setActiveMenu] = useState<MenuId>('dashboard');
  const [activeSubmenu, setActiveSubmenu] = useState<SubmenuId>('ringkasan');
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [isDesktopSidebarCollapsed, setIsDesktopSidebarCollapsed] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [isNotificationsPageOpen, setIsNotificationsPageOpen] = useState(false);
  const [focusedAgendaId, setFocusedAgendaId] = useState<number | null>(null);
  const [initialCheckInResult, setInitialCheckInResult] = useState<CheckInResult | null>(null);
  const [isPublicFormRoute, setIsPublicFormRoute] = useState<boolean>(() => isPublicRegistrationRoute());
  const [isPublicOrgFormRoute, setIsPublicOrgFormRoute] = useState<boolean>(() =>
    isPublicOrgRegistrationRoute()
  );
  const [isPublicWebsite, setIsPublicWebsite] = useState<boolean>(() => isPublicWebsiteRoute());
  const [publicWebsiteInitialPage, setPublicWebsiteInitialPage] = useState<PublicWebsitePageParam>(
    () => getPublicWebsiteInitialPage()
  );
  const [verifyDocState, setVerifyDocState] = useState<{ open: boolean; code: string | null }>(
    () => {
      const code = getVerificationQueryCode();
      return { open: Boolean(code), code };
    }
  );
  const [isPreviewingPublicForm, setIsPreviewingPublicForm] = useState(false);
  const [isPreviewingMemberApp, setIsPreviewingMemberApp] = useState(false);
  const [isPreviewingOrgApp, setIsPreviewingOrgApp] = useState(false);
  const [previewInitialTab, setPreviewInitialTab] = useState<
    'beranda' | 'agenda' | 'notifikasi' | 'leaderboard' | 'profil'
  >('beranda');
  const [previewProfileKey, setPreviewProfileKey] = useState<string>('');
  const [previewProfileSubView, setPreviewProfileSubView] = useState<
    | 'menu'
    | 'data-anggota'
    | 'kta'
    | 'direktori'
    | 'pencapaian'
    | 'karier'
    | 'iuran'
    | 'inventaris'
    | 'aspirasi'
    | 'pengaturan'
  >('menu');
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [firebaseAuthChecking, setFirebaseAuthChecking] = useState(true);
  const [memberProfile, setMemberProfile] = useState<MemberAccountProfile | null>(null);
  const [memberProfileLoading, setMemberProfileLoading] = useState(false);
  // Credential-based member session token kept strictly in React memory (never localStorage/sessionStorage)
  const [memberAuthToken, setMemberAuthToken] = useState<string | null>(null);
  const [credentialMemberProfile, setCredentialMemberProfile] =
    useState<MemberAccountProfile | null>(null);
  const [shouldOpenMemberDownloadModal, setShouldOpenMemberDownloadModal] = useState<boolean>(
    () => {
      if (typeof window === 'undefined') return false;
      const params = new URLSearchParams(window.location.search);
      const unduh = (params.get('unduh') || '').trim().toLowerCase();
      return unduh === 'aplikasi' || unduh === '1' || unduh === 'true';
    }
  );
  const [memberLoginIdentifier, setMemberLoginIdentifier] = useState<string>('');
  const [preferredLoginRole, setPreferredLoginRole] = useState<LoginRole | null>(null);
  const [forceMemberPortal, setForceMemberPortal] = useState<boolean>(() => isMemberAppQueryRoute());
  const [forceOrgPortal, setForceOrgPortal] = useState<boolean>(() => isOrgAppQueryRoute());
  const [isOrgAppMode, setIsOrgAppMode] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    if (isPublicRegistrationRoute() || isPublicOrgRegistrationRoute() || isPublicWebsiteRoute()) {
      return false;
    }
    if (isOrgAppQueryRoute()) return true;
    try {
      return localStorage.getItem('sipramuka_portal_mode') === 'org';
    } catch {
      return false;
    }
  });
  const [isMemberAppMode, setIsMemberAppMode] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    // CRITICAL: Jika rute formulir atau website publik diakses, jangan masuk ke mode aplikasi anggota atau portal login
    if (isPublicRegistrationRoute() || isPublicOrgRegistrationRoute() || isPublicWebsiteRoute()) {
      return false;
    }
    if (isOrgAppQueryRoute()) return false;
    if (isMemberAppQueryRoute()) {
      return true;
    }
    try {
      const savedPortal = localStorage.getItem('sipramuka_portal_mode');
      if (savedPortal === 'member') return true;
      if (savedPortal === 'admin' || savedPortal === 'org') return false;
    } catch {
      // Ignore storage access errors
    }
    const isStandalone =
      (typeof window.matchMedia === 'function' &&
        window.matchMedia('(display-mode: standalone)').matches) ||
      Boolean((navigator as Navigator & { standalone?: boolean }).standalone);
    return isStandalone;
  });

  useEffect(() => {
    if (shouldLoadCollections) return;
    if (
      authSession ||
      firebaseUser ||
      isMemberAppMode ||
      isOrgAppMode ||
      isPublicWebsite ||
      verifyDocState.open ||
      isPreviewingMemberApp ||
      isPreviewingOrgApp ||
      pendingKtaLinkCode ||
      pendingCheckInLinkCode ||
      ktaPopupState
    ) {
      setShouldLoadCollections(true);
    }
  }, [
    shouldLoadCollections,
    authSession,
    firebaseUser,
    isMemberAppMode,
    isOrgAppMode,
    isPublicWebsite,
    verifyDocState.open,
    isPreviewingMemberApp,
    isPreviewingOrgApp,
    pendingKtaLinkCode,
    pendingCheckInLinkCode,
    ktaPopupState,
  ]);

  // Reaktif terhadap perubahan URL (popstate/hashchange) agar scan QR atau tautan ?app=anggota / ?app=organisasi / ?website=1 / ?verif= langsung membuka halaman yang tepat
  useEffect(() => {
    const handleUrlChange = () => {
      const isPublic = isPublicRegistrationRoute();
      const isPublicOrg = isPublicOrgRegistrationRoute();
      const isWebsite = isPublicWebsiteRoute();
      const verifCode = getVerificationQueryCode();
      setIsPublicFormRoute(isPublic);
      setIsPublicOrgFormRoute(isPublicOrg);
      setIsPublicWebsite(isWebsite);
      if (isWebsite) {
        setPublicWebsiteInitialPage(getPublicWebsiteInitialPage());
      }
      if (verifCode) {
        setVerifyDocState({ open: true, code: verifCode });
      }
      if (isPublic || isPublicOrg || isWebsite) {
        setIsMemberAppMode(false);
        setForceMemberPortal(false);
        setIsOrgAppMode(false);
        setForceOrgPortal(false);
      } else if (isOrgAppQueryRoute()) {
        setIsOrgAppMode(true);
        setForceOrgPortal(true);
        setIsMemberAppMode(false);
        setForceMemberPortal(false);
      } else if (isMemberAppQueryRoute()) {
        setIsMemberAppMode(true);
        setForceMemberPortal(true);
        setIsOrgAppMode(false);
        setForceOrgPortal(false);
      }
    };

    window.addEventListener('popstate', handleUrlChange);
    window.addEventListener('hashchange', handleUrlChange);
    return () => {
      window.removeEventListener('popstate', handleUrlChange);
      window.removeEventListener('hashchange', handleUrlChange);
    };
  }, []);
  const handledDeepLinkRef = useRef(false);
  const [expandedMenus, setExpandedMenus] = useState<Record<MenuId, boolean>>({
    dashboard: false,
    kepengurusan: true,
    organisasi: true,
    keanggotaan: true,
    pengembangan: true,
    inventaris: false,
    agenda: false,
    administrasi: true,
    keuangan: false,
    karier: true,
    'kelola-aplikasi': false,
  });

  const openKtaPopup = useCallback((rawCode: string, scannedAt?: string) => {
    const parsed = parseQrCodePayload(rawCode);
    const resolvedCode = (parsed.code || rawCode).trim();
    if (!resolvedCode) return;
    setKtaPopupState({
      code: resolvedCode,
      scannedAt:
        scannedAt ||
        new Intl.DateTimeFormat('id-ID', {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
          hour12: false,
        }).format(new Date()),
    });
  }, []);

  // Capture ?kta= or ?checkin= deep links once on startup
  useEffect(() => {
    if (handledDeepLinkRef.current) return;
    const params = new URLSearchParams(window.location.search);
    const ktaCode = params.get('kta');
    const checkInCode =
      params.get('checkin') || params.get('nta') || params.get('code') || params.get('token');

    if (ktaCode && ktaCode.trim()) {
      handledDeepLinkRef.current = true;
      setPendingKtaLinkCode(ktaCode.trim());
      try {
        window.history.replaceState({}, '', window.location.pathname);
      } catch {
        // Ignore restricted history environments
      }
    } else if (checkInCode && checkInCode.trim()) {
      handledDeepLinkRef.current = true;
      setPendingCheckInLinkCode(checkInCode.trim());
      try {
        window.history.replaceState({}, '', window.location.pathname);
      } catch {
        // Ignore restricted history environments
      }
    }
  }, []);

  // Open ?kta= QR Info Popup immediately once Firestore data finishes loading
  useEffect(() => {
    if (isInitialLoading || !pendingKtaLinkCode) return;
    openKtaPopup(pendingKtaLinkCode);
    setPendingKtaLinkCode(null);
  }, [isInitialLoading, pendingKtaLinkCode, openKtaPopup]);

  // Handle ?checkin= deep link once authenticated and Firestore data is ready
  useEffect(() => {
    if (!authSession || isInitialLoading || !pendingCheckInLinkCode) return;
    if (canAccessMenu(authSession.accountType, authSession.allowedMenus, 'agenda', 'cek-in-qr')) {
      setActiveMenu('agenda');
      setActiveSubmenu('cek-in-qr');
      setExpandedMenus((prev) => ({ ...prev, agenda: true }));
      const result = checkInByTicketCode(pendingCheckInLinkCode);
      setInitialCheckInResult(result);
      openKtaPopup(result.nta || pendingCheckInLinkCode, result.waktu);
    } else {
      addToast('Menu Agenda tidak tersedia untuk hak akses akun Anda.', 'error');
    }
    setPendingCheckInLinkCode(null);
  }, [authSession, isInitialLoading, pendingCheckInLinkCode, checkInByTicketCode, openKtaPopup, addToast]);

  useEffect(() => {
    const mode = data.pengaturanAgenda.themeMode === 'light' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', mode);
    document.documentElement.style.colorScheme = mode;
  }, [data.pengaturanAgenda.themeMode]);

  // Monitor Firebase Google Auth state & live member profile for Aplikasi Anggota
  useEffect(() => {
    let active = true;
    let unsubProfile: (() => void) | null = null;

    // Never stall MemberAppView login screen if Firebase Auth IndexedDB/iframe responds slowly
    const authSafetyTimer = window.setTimeout(() => {
      if (active) {
        setFirebaseAuthChecking(false);
      }
    }, 1200);

    const unsubscribeAuth = onAuthStateChanged(auth, async (user) => {
      if (!active) return;
      window.clearTimeout(authSafetyTimer);
      if (unsubProfile) {
        unsubProfile();
        unsubProfile = null;
      }

      setFirebaseUser(user);
      setFirebaseAuthChecking(false);

      if (!user) {
        setMemberProfile(null);
        setMemberProfileLoading(false);
        return;
      }

      // Validasi whitelist untuk akun admin (otomatis mengizinkan admin.dkrselaawi@gmail.com)
      const isOwnerEmail = user.email?.toLowerCase() === 'admin.dkrselaawi@gmail.com';
      const isAllowedAdmin =
        isOwnerEmail ||
        ALLOWED_UIDS.length === 0 ||
        ALLOWED_UIDS.includes(user.uid);

      if (isAllowedAdmin) {
        let token = '';
        try {
          token = await user.getIdToken();
        } catch (tokenErr) {
          console.warn('AuthGuard: Failed to acquire ID token', tokenErr);
          if (!active) return;
          setAuthSession(null);
          setMemberProfileLoading(false);
          return;
        }
        if (!active) return;
        setAuthSession((prev) => {
          if (prev?.id === user.uid && prev?.token === token) return prev;
          return {
            id: user.uid,
            token,
            username: user.displayName || user.email || 'Admin Utama',
            email: user.email || '',
            role: 'Admin Utama',
            accountType: 'admin_utama',
            permissions: { canCreate: true, canEdit: true, canDelete: true },
            allowedMenus: resolveAllowedMenus('admin_utama', undefined),
          };
        });
      } else {
        if (isPublicRegistrationRoute() || isPublicOrgRegistrationRoute()) {
          // Biarkan pengunjung formulir publik tetap mengisi form tanpa terganggu pesan penolakan admin
          setMemberProfile(null);
          setMemberProfileLoading(false);
          return;
        }
        let savedPortalMode = '';
        try {
          savedPortalMode = localStorage.getItem('sipramuka_portal_mode') || '';
        } catch {
          // Ignore storage restrictions
        }
        if (isMemberAppQueryRoute() || savedPortalMode === 'member') {
          // Akun anggota Google di portal Aplikasi Anggota: jangan beri akses admin, lanjutkan memuat profil anggota
          setAuthSession(null);
        } else {
          console.warn('AuthGuard: signOut triggered - technical reason: uid_not_allowed', {
            uid: user.uid,
            emailDomain: user.email?.split('@')[1],
          });
          await signOut(auth);
          setFirebaseUser(null);
          setMemberProfile(null);
          setAuthSession(null);
          setMemberProfileLoading(false);
          addToast('Akses ditolak: Akun Anda tidak terdaftar dalam whitelist admin yang diizinkan.', 'error');
          return;
        }
      }

      setMemberProfileLoading(true);
      unsubProfile = onSnapshot(
        doc(db, FIRESTORE_COLLECTIONS.memberAccounts, user.uid),
        async (snap) => {
          if (!active) return;
          if (snap.exists()) {
            const profile = snap.data() as Omit<MemberAccountProfile, 'status'> & {
              status?: string;
              disabled?: boolean;
              deleted?: boolean;
            };
            const statusLower = String(profile.status || '').toLowerCase();
            if (
              statusLower === 'deleted' ||
              statusLower === 'disabled' ||
              statusLower === 'nonaktif' ||
              profile.disabled ||
              profile.deleted
            ) {
              console.warn('AuthGuard: signOut triggered - technical reason: status_deleted', {
                uid: user.uid,
                status: profile.status,
              });
              await signOut(auth);
              setFirebaseUser(null);
              setMemberProfile(null);
              setAuthSession(null);
              setMemberProfileLoading(false);
              addToast('Akun Anda telah dinonaktifkan atau dihapus oleh Admin Utama.', 'error');
              return;
            }
            setMemberProfile(snap.data() as MemberAccountProfile);
          } else {
            console.warn('AuthGuard: profile document not found - technical reason: missing_doc (normal for non-member admin)');
            setMemberProfile(null);
          }
          setMemberProfileLoading(false);
        },
        (err) => {
          if (!active) return;
          console.warn('AuthGuard: Failed to read member profile - technical reason: permission_denied or network_error', {
            code: err?.code,
            message: err?.message,
          });
          setMemberProfile(null);
          setMemberProfileLoading(false);
        }
      );
    });

    return () => {
      active = false;
      window.clearTimeout(authSafetyTimer);
      if (unsubProfile) {
        unsubProfile();
      }
      unsubscribeAuth();
    };
  }, []);

  // Automatically open Member App Google onboarding on first launch of installed/downloaded PWA
  useEffect(() => {
    if (!pwaInstall.isInstalled || authSession || isPublicRegistrationRoute() || isPublicOrgRegistrationRoute()) return;
    try {
      const savedPortal = localStorage.getItem('sipramuka_portal_mode');
      if (savedPortal === 'admin') return;
    } catch {
      // Ignore storage errors
    }
    setIsMemberAppMode(true);
  }, [pwaInstall.isInstalled, authSession]);

  useEffect(() => {
    if (!authSession) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [authSession]);

  const resolvedKtaProfile = useMemo(() => {
    if (!ktaPopupState) return null;
    return findKtaProfileByCode(data, ktaPopupState.code);
  }, [data, ktaPopupState]);

  const handleToggleSection = (menuId: MenuId) => {
    setExpandedMenus((prev) => ({
      ...prev,
      [menuId]: !prev[menuId],
    }));
  };

  const handleNavigate = (menuId: MenuId, submenuId: SubmenuId) => {
    if (
      authSession &&
      !canAccessMenu(authSession.accountType, authSession.allowedMenus, menuId, submenuId)
    ) {
      addToast('Akses ditolak: menu tersebut tidak tersedia untuk akun Anda.', 'error');
      return;
    }
    setActiveMenu(menuId);
    setActiveSubmenu(submenuId);
    setExpandedMenus((prev) => ({ ...prev, [menuId]: true }));
    setIsNotificationsPageOpen(false);
    setIsMobileSidebarOpen(false);
  };

  const handleOpenAgendaFromNotification = (agendaId: number) => {
    setIsNotificationsPageOpen(false);
    setFocusedAgendaId(agendaId);
    if (
      authSession &&
      canAccessMenu(
        authSession.accountType,
        authSession.allowedMenus,
        'kelola-aplikasi',
        'aplikasi-anggota'
      )
    ) {
      setActiveMenu('kelola-aplikasi');
      setActiveSubmenu('aplikasi-anggota');
      setExpandedMenus((prev) => ({ ...prev, 'kelola-aplikasi': true }));
      return;
    }
    if (
      authSession &&
      canAccessMenu(authSession.accountType, authSession.allowedMenus, 'agenda', 'daftar-acara')
    ) {
      setActiveMenu('agenda');
      setActiveSubmenu('daftar-acara');
      setExpandedMenus((prev) => ({ ...prev, agenda: true }));
    }
  };

  const handleToggleSidebar = () => {
    if (window.innerWidth < 1024) {
      setIsMobileSidebarOpen((prev) => !prev);
    } else {
      setIsDesktopSidebarCollapsed((prev) => !prev);
    }
  };

  const handleLogout = useCallback(async () => {
    const token = authSession?.token;
    setAuthSession(null);
    setPreferredLoginRole('admin');
    try {
      localStorage.removeItem('sipramuka_admin_logged_in');
      localStorage.removeItem('sipramuka_admin_user');
      localStorage.setItem('sipramuka_portal_mode', 'admin');
    } catch {
      // Ignore storage errors
    }
    if (auth.currentUser) {
      console.warn('Auth: signOut triggered - technical reason: manual_user_logout');
      await signOut(auth);
    }
    if (token && !token.startsWith('local-admin-token')) {
      await fetch('/api/auth/logout', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      }).catch(() => undefined);
    }
    addToast('Anda telah keluar dari dashboard.', 'info');
  }, [authSession, addToast]);

  const handleUpdateAuthAccount = useCallback(
    async (payload: UpdateAuthAccountPayload): Promise<{ ok: boolean; error?: string }> => {
      if (!authSession) {
        return { ok: false, error: 'Sesi login tidak ditemukan.' };
      }
      try {
        const res = await fetch('/api/auth/update-account', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${authSession.token}`,
          },
          body: JSON.stringify(payload),
        });
        const json = (await res.json().catch(() => ({}))) as {
          ok?: boolean;
          token?: string;
          user?: {
            id?: string;
            username: string;
            email: string;
            role: string;
            accountType?: AccountType;
            permissions?: UserPermissions;
            allowedMenus?: ManagedMenuId[];
            isEnvAdmin?: boolean;
          };
          error?: string;
        };

        if (!res.ok || !json.token || !json.user) {
          return { ok: false, error: json.error || 'Gagal memperbarui akun.' };
        }

        const resolvedAccountType = normalizeAccountType(json.user.accountType);
        const resolvedPermissions: UserPermissions =
          resolvedAccountType === 'admin_utama'
            ? { canCreate: true, canEdit: true, canDelete: true }
            : {
                canCreate: Boolean(json.user.permissions?.canCreate),
                canEdit: Boolean(json.user.permissions?.canEdit),
                canDelete: Boolean(json.user.permissions?.canDelete),
              };
        const resolvedMenus = resolveAllowedMenus(resolvedAccountType, json.user.allowedMenus);

        setAuthSession({
          id: json.user.id,
          token: json.token,
          username: json.user.username,
          email: json.user.email,
          role: json.user.role,
          accountType: resolvedAccountType,
          permissions: resolvedPermissions,
          allowedMenus: resolvedMenus,
          isEnvAdmin: json.user.isEnvAdmin,
        });
        return { ok: true };
      } catch {
        return { ok: false, error: 'Koneksi ke server terputus.' };
      }
    },
    [authSession]
  );

  const handleMemberAuthenticated = useCallback(
    (session: { token: string; username: string; memberProfile: MemberAccountProfile }) => {
      try {
        localStorage.setItem('sipramuka_portal_mode', 'member');
      } catch {
        // Ignore storage errors
      }
      setMemberAuthToken(session.token);
      setCredentialMemberProfile(session.memberProfile);
      setIsPublicFormRoute(false);
      setIsPreviewingPublicForm(false);
      setIsOrgAppMode(false);
      setForceOrgPortal(false);
      setIsMemberAppMode(true);
    },
    []
  );

  const handleOrgAuthenticated = useCallback(
    (session: { token: string; username: string; memberProfile: MemberAccountProfile }) => {
      try {
        localStorage.setItem('sipramuka_portal_mode', 'org');
      } catch {
        // Ignore storage errors
      }
      setMemberAuthToken(session.token);
      setCredentialMemberProfile(session.memberProfile);
      setIsPublicFormRoute(false);
      setIsPreviewingPublicForm(false);
      setIsMemberAppMode(false);
      setForceMemberPortal(false);
      setIsOrgAppMode(true);
    },
    []
  );

  const handleMemberLogout = useCallback(async () => {
    const token = memberAuthToken;
    setPreferredLoginRole(isOrgAppMode ? 'organisasi' : 'anggota');
    setMemberAuthToken(null);
    setCredentialMemberProfile(null);
    if (token) {
      await fetch('/api/auth/member-logout', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      }).catch(() => undefined);
    }
  }, [memberAuthToken, isOrgAppMode]);

  const handleUpdateMemberAuthAccount = useCallback(
    async (payload: {
      currentPassword: string;
      newUsername?: string;
      newPassword?: string;
    }): Promise<{ ok: boolean; error?: string }> => {
      if (!memberAuthToken) {
        return { ok: false, error: 'Sesi anggota tidak ditemukan. Silakan masuk kembali.' };
      }
      try {
        const res = await fetch('/api/auth/member-update-account', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${memberAuthToken}`,
          },
          body: JSON.stringify(payload),
        });
        const json = (await res.json().catch(() => ({}))) as {
          ok?: boolean;
          token?: string;
          username?: string;
          memberProfile?: MemberAccountProfile;
          error?: string;
        };
        if (!res.ok || !json.token || !json.memberProfile) {
          return { ok: false, error: json.error || 'Gagal memperbarui kredensial anggota.' };
        }
        setMemberAuthToken(json.token);
        setCredentialMemberProfile(json.memberProfile);
        return { ok: true };
      } catch {
        return { ok: false, error: 'Koneksi ke server terputus.' };
      }
    },
    [memberAuthToken]
  );

  // Sync credential-based member session on focus when active
  useEffect(() => {
    if (!memberAuthToken) return;
    let cancelled = false;

    const refreshMemberSession = async () => {
      try {
        const res = await fetch('/api/auth/member-session', {
          headers: { Authorization: `Bearer ${memberAuthToken}` },
        });
        if (cancelled) return;
        if (res.status === 401) {
          setMemberAuthToken(null);
          setCredentialMemberProfile(null);
          addToast('Sesi akun anggota berakhir. Silakan masuk kembali.', 'info');
          return;
        }
        if (!res.ok) return;
        const json = (await res.json().catch(() => ({}))) as {
          authenticated?: boolean;
          memberProfile?: MemberAccountProfile;
        };
        if (cancelled || !json.authenticated || !json.memberProfile) return;
        setCredentialMemberProfile(json.memberProfile);
      } catch {
        // Ignore transient offline errors
      }
    };

    void refreshMemberSession();
    window.addEventListener('focus', refreshMemberSession);
    return () => {
      cancelled = true;
      window.removeEventListener('focus', refreshMemberSession);
    };
  }, [memberAuthToken, addToast]);

  const effectiveMemberProfile = memberProfile ?? credentialMemberProfile;

  useEffect(() => {
    if (authSession) {
      setAuditActor(authSession.username || 'Administrator', authSession.role || 'Admin Utama');
    } else if (isOrgAppMode && effectiveMemberProfile) {
      setAuditActor(effectiveMemberProfile.ambalan || effectiveMemberProfile.nama, 'Organisasi');
    } else if (isMemberAppMode && effectiveMemberProfile) {
      setAuditActor(effectiveMemberProfile.nama, 'Anggota');
    } else {
      setAuditActor('Publik / Sistem', 'Publik');
    }
  }, [authSession, isOrgAppMode, isMemberAppMode, effectiveMemberProfile, setAuditActor]);

  // Sync latest role & permissions from server when navigating or focusing window
  useEffect(() => {
    if (!authSession?.token) return;
    let cancelled = false;

    const refreshSession = async () => {
      // Jika pengguna masuk dengan Firebase Auth, sesi dikelola oleh Firebase.
      // Jangan panggil endpoint legacy /api/auth/session dengan token Firebase agar tidak memicu 401 dan logout otomatis!
      if (auth.currentUser) return;

      try {
        if (
          localStorage.getItem('sipramuka_admin_logged_in') === 'true' ||
          authSession?.isEnvAdmin ||
          authSession?.token?.startsWith('local-admin-token')
        ) {
          return;
        }
      } catch {
        // Ignore storage errors
      }

      try {
        const res = await fetch('/api/auth/session', {
          headers: { Authorization: `Bearer ${authSession.token}` },
        });
        if (cancelled) return;
        if (res.status === 401) {
          console.warn('Auth: session invalidated - technical reason: session_expired_or_revoked_by_admin');
          setAuthSession(null);
          addToast('Sesi akun berakhir atau telah dihapus oleh Admin Utama.', 'error');
          return;
        }
        if (!res.ok) return;
        const json = (await res.json().catch(() => ({}))) as {
          authenticated?: boolean;
          user?: {
            id?: string;
            username: string;
            email: string;
            role: string;
            accountType?: AccountType;
            permissions?: UserPermissions;
            allowedMenus?: ManagedMenuId[];
            isEnvAdmin?: boolean;
          };
        };
        if (cancelled || !json.authenticated || !json.user) return;
        const nextType = normalizeAccountType(json.user.accountType);
        const nextPerms: UserPermissions =
          nextType === 'admin_utama'
            ? { canCreate: true, canEdit: true, canDelete: true }
            : {
                canCreate: Boolean(json.user.permissions?.canCreate),
                canEdit: Boolean(json.user.permissions?.canEdit),
                canDelete: Boolean(json.user.permissions?.canDelete),
              };
        const nextMenus = resolveAllowedMenus(nextType, json.user.allowedMenus);
        setAuthSession((prev) => {
          if (!prev) return prev;
          const unchanged =
            prev.username === json.user!.username &&
            prev.email === json.user!.email &&
            prev.role === json.user!.role &&
            prev.accountType === nextType &&
            prev.permissions.canCreate === nextPerms.canCreate &&
            prev.permissions.canEdit === nextPerms.canEdit &&
            prev.permissions.canDelete === nextPerms.canDelete &&
            areMenuListsEqual(prev.allowedMenus, nextMenus);
          if (unchanged) return prev;
          return {
            ...prev,
            id: json.user!.id ?? prev.id,
            username: json.user!.username,
            email: json.user!.email,
            role: json.user!.role,
            accountType: nextType,
            permissions: nextPerms,
            allowedMenus: nextMenus,
          };
        });
      } catch {
        // Ignore transient offline errors
      }
    };

    void refreshSession();
    window.addEventListener('focus', refreshSession);
    return () => {
      cancelled = true;
      window.removeEventListener('focus', refreshSession);
    };
  }, [authSession?.token, activeMenu, activeSubmenu, addToast]);

  // Redirect automatically whenever active route is not permitted for the signed-in role
  useEffect(() => {
    if (!authSession) return;
    if (!canAccessMenu(authSession.accountType, authSession.allowedMenus, activeMenu, activeSubmenu)) {
      const fallback = getDefaultRouteForUser(authSession.accountType, authSession.allowedMenus);
      setActiveMenu(fallback.menuId);
      setActiveSubmenu(fallback.submenuId);
      setExpandedMenus((prev) => ({ ...prev, [fallback.menuId]: true }));
    }
  }, [authSession, activeMenu, activeSubmenu]);

  const isAdminUtama = authSession?.accountType === 'admin_utama';
  const activePermissions: UserPermissions = useMemo(() => {
    if (!authSession || authSession.accountType === 'admin_utama') {
      return { canCreate: true, canEdit: true, canDelete: true };
    }
    return {
      canCreate: Boolean(authSession.permissions?.canCreate),
      canEdit: Boolean(authSession.permissions?.canEdit),
      canDelete: Boolean(authSession.permissions?.canDelete),
    };
  }, [authSession]);

  const denyPermission = useCallback(
    (actionLabel: string) => {
      const roleLabel =
        authSession?.role ||
        ACCOUNT_TYPE_LABELS[authSession?.accountType ?? 'pengelola_administrasi'];
      addToast(`Akses dibatasi: akun ${roleLabel} tidak diizinkan untuk ${actionLabel}.`, 'error');
    },
    [authSession, addToast]
  );

  const guardedAddPengurus = useCallback(
    (payload: Parameters<typeof addPengurus>[0]) => {
      if (!activePermissions.canCreate) return denyPermission('menambah data pengurus');
      addPengurus(payload);
    },
    [activePermissions.canCreate, addPengurus, denyPermission]
  );
  const guardedUpdatePengurus = useCallback(
    (id: number, updates: Parameters<typeof updatePengurus>[1]) => {
      if (!activePermissions.canEdit) return denyPermission('mengubah data pengurus');
      updatePengurus(id, updates);
    },
    [activePermissions.canEdit, updatePengurus, denyPermission]
  );
  const guardedDeletePengurus = useCallback(
    (id: number) => {
      if (!activePermissions.canDelete) return denyPermission('menghapus data pengurus');
      deletePengurus(id);
    },
    [activePermissions.canDelete, deletePengurus, denyPermission]
  );

  const guardedAddPembina = useCallback(
    (payload: Parameters<typeof addPembina>[0]) => {
      if (!activePermissions.canCreate) return denyPermission('menambah data pembina');
      addPembina(payload);
    },
    [activePermissions.canCreate, addPembina, denyPermission]
  );
  const guardedUpdatePembina = useCallback(
    (id: number, updates: Parameters<typeof updatePembina>[1]) => {
      if (!activePermissions.canEdit) return denyPermission('mengubah data pembina');
      updatePembina(id, updates);
    },
    [activePermissions.canEdit, updatePembina, denyPermission]
  );
  const guardedDeletePembina = useCallback(
    (id: number) => {
      if (!activePermissions.canDelete) return denyPermission('menghapus data pembina');
      deletePembina(id);
    },
    [activePermissions.canDelete, deletePembina, denyPermission]
  );

  const guardedAddOrganisasi = useCallback(
    (payload: Parameters<typeof addOrganisasi>[0]) => {
      if (!activePermissions.canCreate) return denyPermission('menambah data organisasi');
      addOrganisasi(payload);
    },
    [activePermissions.canCreate, addOrganisasi, denyPermission]
  );
  const guardedUpdateOrganisasi = useCallback(
    (id: number, updates: Parameters<typeof updateOrganisasi>[1]) => {
      if (!activePermissions.canEdit) return denyPermission('mengubah data organisasi');
      updateOrganisasi(id, updates);
    },
    [activePermissions.canEdit, updateOrganisasi, denyPermission]
  );
  const guardedDeleteOrganisasi = useCallback(
    (id: number) => {
      if (!activePermissions.canDelete) return denyPermission('menghapus data organisasi');
      deleteOrganisasi(id);
    },
    [activePermissions.canDelete, deleteOrganisasi, denyPermission]
  );

  const guardedAddPasbaraAngkatan = useCallback(
    (payload: Parameters<typeof addPasbaraAngkatan>[0]) => {
      if (!activePermissions.canCreate) return denyPermission('menambah data angkatan Pasbara 14');
      addPasbaraAngkatan(payload);
    },
    [activePermissions.canCreate, addPasbaraAngkatan, denyPermission]
  );
  const guardedUpdatePasbaraAngkatan = useCallback(
    (id: number, updates: Parameters<typeof updatePasbaraAngkatan>[1]) => {
      if (!activePermissions.canEdit) return denyPermission('mengubah data angkatan & anggota Pasbara 14');
      updatePasbaraAngkatan(id, updates);
    },
    [activePermissions.canEdit, updatePasbaraAngkatan, denyPermission]
  );
  const guardedDeletePasbaraAngkatan = useCallback(
    (id: number) => {
      if (!activePermissions.canDelete) return denyPermission('menghapus data angkatan Pasbara 14');
      deletePasbaraAngkatan(id);
    },
    [activePermissions.canDelete, deletePasbaraAngkatan, denyPermission]
  );

  const guardedAddAnggota = useCallback(
    (payload: Parameters<typeof addAnggota>[0]) => {
      if (!activePermissions.canCreate) return denyPermission('menambah data anggota');
      const created = addAnggota(payload);
      const cleanEmail = (created.email || '').trim().toLowerCase();
      if (
        authSession?.token &&
        cleanEmail &&
        /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(cleanEmail) &&
        !cleanEmail.endsWith('.local')
      ) {
        void (async () => {
          try {
            const res = await fetch('/api/auth/admin-provision-member', {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${authSession.token}`,
              },
              body: JSON.stringify({
                anggotaId: created.id,
                nta: created.nta,
                nama: created.nama,
                email: cleanEmail,
                gender: created.gender,
                golongan: created.golongan,
                tingkatan: created.tingkatan,
                ambalan: created.ambalan,
                pangkalan: created.pangkalan,
                noTelepon: created.noTelepon,
                alamatLengkap: created.alamatLengkap,
                appOrigin: typeof window !== 'undefined' ? window.location.origin : '',
                resetIfExists: false,
              }),
            });
            const json = (await res.json().catch(() => ({}))) as {
              ok?: boolean;
              alreadyExisted?: boolean;
              emailSent?: boolean;
              emailError?: string;
              credentials?: { username?: string };
              username?: string;
              error?: string;
            };
            if (!res.ok || !json.ok) {
              addToast(
                json.error || `Gagal membuat akun otomatis untuk ${created.nama}.`,
                'error'
              );
              return;
            }
            const uname = json.credentials?.username || json.username || '';
            if (json.alreadyExisted) {
              addToast(
                `Email ${cleanEmail} sudah punya akun (${uname ? `@${uname}` : 'terdaftar'}). Kelola lewat menu Kelola User.`,
                'info'
              );
              return;
            }
            if (json.emailSent) {
              addToast(
                `Username (${uname}) & password default telah dikirim otomatis ke ${cleanEmail}.`,
                'success'
              );
            } else {
              addToast(
                `Akun ${uname || created.nama} dibuat, namun email belum terkirim: ${
                  json.emailError || 'Layanan email server belum aktif.'
                }`,
                'info'
              );
            }
          } catch {
            addToast(
              `Data ${created.nama} tersimpan, namun koneksi pembuatan akun email otomatis gagal.`,
              'error'
            );
          }
        })();
      }
    },
    [activePermissions.canCreate, addAnggota, denyPermission, authSession?.token, addToast]
  );
  const guardedUpdateAnggota = useCallback(
    (id: number, updates: Parameters<typeof updateAnggota>[1]) => {
      if (!activePermissions.canEdit) return denyPermission('mengubah data anggota');
      updateAnggota(id, updates);
    },
    [activePermissions.canEdit, updateAnggota, denyPermission]
  );
  const guardedDeleteAnggota = useCallback(
    (id: number) => {
      if (!activePermissions.canDelete) return denyPermission('menghapus data anggota');
      deleteAnggota(id);
    },
    [activePermissions.canDelete, deleteAnggota, denyPermission]
  );

  const guardedAddPartisipan = useCallback(
    (payload: Parameters<typeof addPartisipanKarier>[0]) => {
      if (!activePermissions.canCreate) return denyPermission('menambah data partisipan karier');
      addPartisipanKarier(payload);
    },
    [activePermissions.canCreate, addPartisipanKarier, denyPermission]
  );
  const guardedUpdatePartisipan = useCallback(
    (id: number, updates: Parameters<typeof updatePartisipanKarier>[1]) => {
      if (!activePermissions.canEdit) return denyPermission('mengubah data partisipan karier');
      updatePartisipanKarier(id, updates);
    },
    [activePermissions.canEdit, updatePartisipanKarier, denyPermission]
  );
  const guardedDeletePartisipan = useCallback(
    (id: number) => {
      if (!activePermissions.canDelete) return denyPermission('menghapus data partisipan karier');
      deletePartisipanKarier(id);
    },
    [activePermissions.canDelete, deletePartisipanKarier, denyPermission]
  );

  const guardedAddDiklat = useCallback(
    (payload: Parameters<typeof addDiklat>[0]) => {
      if (!activePermissions.canCreate) return denyPermission('menambah riwayat diklat');
      addDiklat(payload);
    },
    [activePermissions.canCreate, addDiklat, denyPermission]
  );
  const guardedUpdateDiklat = useCallback(
    (id: number, updates: Parameters<typeof updateDiklat>[1]) => {
      if (!activePermissions.canEdit) return denyPermission('mengubah riwayat diklat');
      updateDiklat(id, updates);
    },
    [activePermissions.canEdit, updateDiklat, denyPermission]
  );
  const guardedDeleteDiklat = useCallback(
    (id: number) => {
      if (!activePermissions.canDelete) return denyPermission('menghapus riwayat diklat');
      deleteDiklat(id);
    },
    [activePermissions.canDelete, deleteDiklat, denyPermission]
  );

  const guardedAddSurat = useCallback(
    (payload: Parameters<typeof addSurat>[0]) => {
      if (!activePermissions.canCreate) return denyPermission('menambah arsip surat');
      addSurat(payload);
    },
    [activePermissions.canCreate, addSurat, denyPermission]
  );
  const guardedUpdateSurat = useCallback(
    (id: number, updates: Parameters<typeof updateSurat>[1]) => {
      if (!activePermissions.canEdit) return denyPermission('mengubah arsip surat');
      updateSurat(id, updates);
    },
    [activePermissions.canEdit, updateSurat, denyPermission]
  );
  const guardedDeleteSurat = useCallback(
    (id: number) => {
      if (!activePermissions.canDelete) return denyPermission('menghapus arsip surat');
      deleteSurat(id);
    },
    [activePermissions.canDelete, deleteSurat, denyPermission]
  );

  const guardedAddDokumenKegiatan = useCallback(
    (payload: Parameters<typeof addDokumenKegiatan>[0]) => {
      if (!activePermissions.canCreate) return denyPermission('mengajukan E-Proposal / LPJ');
      addDokumenKegiatan(payload);
    },
    [activePermissions.canCreate, addDokumenKegiatan, denyPermission]
  );
  const guardedUpdateDokumenKegiatan = useCallback(
    (id: number, updates: Parameters<typeof updateDokumenKegiatan>[1]) => {
      if (!activePermissions.canEdit) return denyPermission('mengubah status atau isi E-Proposal / LPJ');
      updateDokumenKegiatan(id, updates);
    },
    [activePermissions.canEdit, updateDokumenKegiatan, denyPermission]
  );
  const guardedDeleteDokumenKegiatan = useCallback(
    (id: number) => {
      if (!activePermissions.canDelete) return denyPermission('menghapus dokumen E-Proposal / LPJ');
      deleteDokumenKegiatan(id);
    },
    [activePermissions.canDelete, deleteDokumenKegiatan, denyPermission]
  );

  const guardedAddNotulensi = useCallback(
    (payload: Parameters<typeof addNotulensi>[0]) => {
      if (!activePermissions.canCreate) return denyPermission('menambah notulensi rapat');
      addNotulensi(payload);
    },
    [activePermissions.canCreate, addNotulensi, denyPermission]
  );
  const guardedUpdateNotulensi = useCallback(
    (id: number, updates: Parameters<typeof updateNotulensi>[1]) => {
      if (!activePermissions.canEdit) return denyPermission('mengubah notulensi atau daftar hadir');
      updateNotulensi(id, updates);
    },
    [activePermissions.canEdit, updateNotulensi, denyPermission]
  );
  const guardedDeleteNotulensi = useCallback(
    (id: number) => {
      if (!activePermissions.canDelete) return denyPermission('menghapus notulensi rapat');
      deleteNotulensi(id);
    },
    [activePermissions.canDelete, deleteNotulensi, denyPermission]
  );

  const guardedAddIuran = useCallback(
    (payload: Parameters<typeof addIuranAnggota>[0]) => {
      if (!activePermissions.canCreate) return denyPermission('mencatat iuran anggota');
      addIuranAnggota(payload);
    },
    [activePermissions.canCreate, addIuranAnggota, denyPermission]
  );
  const guardedUpdateIuran = useCallback(
    (id: number, updates: Parameters<typeof updateIuranAnggota>[1]) => {
      if (!activePermissions.canEdit) return denyPermission('mengubah status atau nominal iuran anggota');
      updateIuranAnggota(id, updates);
    },
    [activePermissions.canEdit, updateIuranAnggota, denyPermission]
  );
  const guardedDeleteIuran = useCallback(
    (id: number) => {
      if (!activePermissions.canDelete) return denyPermission('menghapus data iuran anggota');
      deleteIuranAnggota(id);
    },
    [activePermissions.canDelete, deleteIuranAnggota, denyPermission]
  );

  const guardedAddAnggaran = useCallback(
    (payload: Parameters<typeof addAnggaranKegiatan>[0]) => {
      if (!activePermissions.canCreate) return denyPermission('menambah anggaran kegiatan');
      addAnggaranKegiatan(payload);
    },
    [activePermissions.canCreate, addAnggaranKegiatan, denyPermission]
  );
  const guardedUpdateAnggaran = useCallback(
    (id: number, updates: Parameters<typeof updateAnggaranKegiatan>[1]) => {
      if (!activePermissions.canEdit) return denyPermission('mengubah anggaran kegiatan');
      updateAnggaranKegiatan(id, updates);
    },
    [activePermissions.canEdit, updateAnggaranKegiatan, denyPermission]
  );
  const guardedDeleteAnggaran = useCallback(
    (id: number) => {
      if (!activePermissions.canDelete) return denyPermission('menghapus anggaran kegiatan');
      deleteAnggaranKegiatan(id);
    },
    [activePermissions.canDelete, deleteAnggaranKegiatan, denyPermission]
  );

  const guardedAddTransaksi = useCallback(
    (payload: Parameters<typeof addTransaksiKeuangan>[0]) => {
      if (!activePermissions.canCreate) return denyPermission('mencatat transaksi keuangan organisasi');
      addTransaksiKeuangan(payload);
    },
    [activePermissions.canCreate, addTransaksiKeuangan, denyPermission]
  );
  const guardedUpdateTransaksi = useCallback(
    (id: number, updates: Parameters<typeof updateTransaksiKeuangan>[1]) => {
      if (!activePermissions.canEdit) return denyPermission('mengubah transaksi keuangan organisasi');
      updateTransaksiKeuangan(id, updates);
    },
    [activePermissions.canEdit, updateTransaksiKeuangan, denyPermission]
  );
  const guardedDeleteTransaksi = useCallback(
    (id: number) => {
      if (!activePermissions.canDelete) return denyPermission('menghapus transaksi keuangan organisasi');
      deleteTransaksiKeuangan(id);
    },
    [activePermissions.canDelete, deleteTransaksiKeuangan, denyPermission]
  );

  const guardedAddInventaris = useCallback(
    (payload: Parameters<typeof addInventaris>[0]) => {
      if (!activePermissions.canCreate) return denyPermission('menambah data inventaris');
      addInventaris(payload);
    },
    [activePermissions.canCreate, addInventaris, denyPermission]
  );
  const guardedUpdateInventaris = useCallback(
    (id: number, updates: Parameters<typeof updateInventaris>[1]) => {
      if (!activePermissions.canEdit) return denyPermission('mengubah data inventaris');
      updateInventaris(id, updates);
    },
    [activePermissions.canEdit, updateInventaris, denyPermission]
  );
  const guardedInspectInventaris = useCallback(
    (id: number, kondisi: Parameters<typeof inspectInventaris>[1]) => {
      if (!activePermissions.canEdit) return denyPermission('mengubah kondisi aset inventaris');
      inspectInventaris(id, kondisi);
    },
    [activePermissions.canEdit, inspectInventaris, denyPermission]
  );
  const guardedDeleteInventaris = useCallback(
    (id: number) => {
      if (!activePermissions.canDelete) return denyPermission('menghapus data inventaris');
      deleteInventaris(id);
    },
    [activePermissions.canDelete, deleteInventaris, denyPermission]
  );
  const guardedAddKategori = useCallback(
    (payload: Parameters<typeof addKategori>[0]) => {
      if (!activePermissions.canCreate) return denyPermission('menambah kategori inventaris');
      addKategori(payload);
    },
    [activePermissions.canCreate, addKategori, denyPermission]
  );
  const guardedDeleteKategori = useCallback(
    (id: number) => {
      if (!activePermissions.canDelete) return denyPermission('menghapus kategori inventaris');
      deleteKategori(id);
    },
    [activePermissions.canDelete, deleteKategori, denyPermission]
  );
  const guardedAddPeminjamanInventaris = useCallback(
    (payload: Parameters<typeof addPeminjamanInventaris>[0]) => {
      if (!activePermissions.canCreate) {
        return denyPermission('mencatat peminjaman barang inventaris');
      }
      addPeminjamanInventaris(payload);
    },
    [activePermissions.canCreate, addPeminjamanInventaris, denyPermission]
  );
  const guardedUpdatePeminjamanInventaris = useCallback(
    (id: number, updates: Parameters<typeof updatePeminjamanInventaris>[1]) => {
      if (!activePermissions.canEdit) {
        return denyPermission('mengubah catatan peminjaman barang');
      }
      updatePeminjamanInventaris(id, updates);
    },
    [activePermissions.canEdit, updatePeminjamanInventaris, denyPermission]
  );
  const guardedDeletePeminjamanInventaris = useCallback(
    (id: number) => {
      if (!activePermissions.canDelete) {
        return denyPermission('menghapus catatan peminjaman barang');
      }
      deletePeminjamanInventaris(id);
    },
    [activePermissions.canDelete, deletePeminjamanInventaris, denyPermission]
  );

  const guardedAddAgenda = useCallback(
    (payload: Parameters<typeof addAgenda>[0]) => {
      if (!activePermissions.canCreate) return denyPermission('menambah agenda kegiatan');
      addAgenda(payload);
    },
    [activePermissions.canCreate, addAgenda, denyPermission]
  );
  const guardedUpdateAgenda = useCallback(
    (id: number, updates: Parameters<typeof updateAgenda>[1]) => {
      if (!activePermissions.canEdit) return denyPermission('mengubah agenda kegiatan');
      updateAgenda(id, updates);
    },
    [activePermissions.canEdit, updateAgenda, denyPermission]
  );
  const guardedDeleteAgenda = useCallback(
    (id: number) => {
      if (!activePermissions.canDelete) return denyPermission('menghapus agenda kegiatan');
      deleteAgenda(id);
    },
    [activePermissions.canDelete, deleteAgenda, denyPermission]
  );
  const guardedAddRencanaKegiatan = useCallback(
    (payload: Parameters<typeof addRencanaKegiatan>[0]) => {
      if (!activePermissions.canCreate) return denyPermission('menambah rencana kegiatan');
      addRencanaKegiatan(payload);
    },
    [activePermissions.canCreate, addRencanaKegiatan, denyPermission]
  );
  const guardedUpdateRencanaKegiatan = useCallback(
    (id: number, updates: Parameters<typeof updateRencanaKegiatan>[1]) => {
      if (!activePermissions.canEdit) return denyPermission('mengubah rencana kegiatan');
      updateRencanaKegiatan(id, updates);
    },
    [activePermissions.canEdit, updateRencanaKegiatan, denyPermission]
  );
  const guardedDeleteRencanaKegiatan = useCallback(
    (id: number) => {
      if (!activePermissions.canDelete) return denyPermission('menghapus rencana kegiatan');
      deleteRencanaKegiatan(id);
    },
    [activePermissions.canDelete, deleteRencanaKegiatan, denyPermission]
  );
  const guardedAddBerita = useCallback(
    (payload: Parameters<typeof addBerita>[0]) => {
      if (!activePermissions.canCreate) return denyPermission('menambah berita anggota');
      addBerita(payload);
    },
    [activePermissions.canCreate, addBerita, denyPermission]
  );
  const guardedUpdateBerita = useCallback(
    (id: number, updates: Parameters<typeof updateBerita>[1]) => {
      if (!activePermissions.canEdit) return denyPermission('mengubah berita anggota');
      updateBerita(id, updates);
    },
    [activePermissions.canEdit, updateBerita, denyPermission]
  );
  const guardedDeleteBerita = useCallback(
    (id: number) => {
      if (!activePermissions.canDelete) return denyPermission('menghapus berita anggota');
      deleteBerita(id);
    },
    [activePermissions.canDelete, deleteBerita, denyPermission]
  );
  const guardedAddPeserta = useCallback(
    (payload: Parameters<typeof addPesertaAgenda>[0]) => {
      if (!activePermissions.canCreate) return denyPermission('mendaftarkan peserta agenda');
      addPesertaAgenda(payload);
    },
    [activePermissions.canCreate, addPesertaAgenda, denyPermission]
  );
  const guardedAddTamuAgenda = useCallback(
    (payload: Parameters<typeof addTamuAgenda>[0]) => {
      if (!activePermissions.canCreate) {
        denyPermission('mencatat buku tamu atau pembina agenda');
        throw new Error('Tidak memiliki izin menambah tamu agenda.');
      }
      return addTamuAgenda(payload);
    },
    [activePermissions.canCreate, addTamuAgenda, denyPermission]
  );
  const guardedDeletePeserta = useCallback(
    (id: number) => {
      if (!activePermissions.canDelete) return denyPermission('menghapus peserta agenda');
      deletePesertaAgenda(id);
    },
    [activePermissions.canDelete, deletePesertaAgenda, denyPermission]
  );
  const guardedUpdatePengaturan = useCallback(
    (updates: Parameters<typeof updatePengaturan>[0]) => {
      const keys = Object.keys(updates);
      const isThemeOnly = keys.length === 1 && keys[0] === 'themeMode';
      const memberAppKeys = new Set([
        'memberAppAktif',
        'memberAgendaSelfRegister',
        'memberAppPengumuman',
      ]);
      const isMemberAppOnly = keys.length > 0 && keys.every((k) => memberAppKeys.has(k));
      const canManageMemberApp =
        isAdminUtama ||
        (Boolean(authSession) &&
          canAccessMenu(authSession!.accountType, authSession!.allowedMenus, 'kelola-aplikasi') &&
          activePermissions.canEdit);

      if (!isThemeOnly && !(isMemberAppOnly && canManageMemberApp) && !isAdminUtama) {
        addToast('Hanya Admin Utama yang dapat mengubah pengaturan gugus depan.', 'error');
        return;
      }
      updatePengaturan(updates);
    },
    [isAdminUtama, authSession, activePermissions.canEdit, updatePengaturan, addToast]
  );
  const guardedImportBackup = useCallback(
    (jsonText: string) => {
      if (!isAdminUtama) {
        addToast('Hanya Admin Utama yang dapat memulihkan cadangan database.', 'error');
        return false;
      }
      return importFullBackup(jsonText);
    },
    [isAdminUtama, importFullBackup, addToast]
  );
  const guardedResetSeed = useCallback(() => {
    if (!isAdminUtama) {
      addToast('Hanya Admin Utama yang dapat mereset database ke template awal.', 'error');
      return;
    }
    resetToSeedData();
  }, [isAdminUtama, resetToSeedData, addToast]);
  const guardedSyncGas = useCallback(
    (url?: string) => {
      if (!isAdminUtama && url) {
        addToast('Hanya Admin Utama yang dapat mengubah URL sinkronisasi GAS.', 'error');
        return;
      }
      syncWithGasEndpoint(url);
    },
    [isAdminUtama, syncWithGasEndpoint, addToast]
  );

  const renderSplashFallback = (memberCanvas = false) => {
    let memberTheme: 'light' | 'dark' =
      data.pengaturanAgenda.themeMode === 'light' ? 'light' : 'dark';
    if (memberCanvas) {
      try {
        const saved = localStorage.getItem('sipram_member_theme');
        if (saved === 'light' || saved === 'dark') {
          memberTheme = saved;
        }
      } catch {
        // Ignore storage errors
      }
    }
    const canvasClass = memberCanvas
      ? memberTheme === 'light'
        ? 'member-login-canvas-light'
        : 'member-login-canvas-dark'
      : 'app-glass-canvas text-[#F8EEF1]';

    const appDisplayName = memberCanvas
      ? data.pengaturanAgenda.memberAppName || 'SIPRAM'
      : 'SIPRAM';

    return (
      <div
        role="status"
        aria-label="Memuat aplikasi"
        className={`relative min-h-screen w-full flex items-center justify-center p-6 overflow-hidden ${canvasClass}`}
      >
        <div
          className="pointer-events-none fixed inset-0 z-0 overflow-hidden no-print"
          aria-hidden="true"
        >
          <div className="glass-orb glass-orb-1" />
          <div className="glass-orb glass-orb-2" />
          <div className="glass-orb glass-orb-3" />
        </div>
        <div className="relative z-10 flex items-center justify-center">
          <ShinyAppLogo
            variant="plain"
            logoUrl={memberCanvas ? data.pengaturanAgenda.memberAppLogoUrl : undefined}
            alt={appDisplayName}
            sizeClass="h-24 sm:h-28 w-auto"
          />
          <span className="sr-only">Memuat...</span>
        </div>
      </div>
    );
  };

  if (isPublicFormRoute || isPreviewingPublicForm) {
    return (
      <Suspense fallback={renderSplashFallback(false)}>
        <PublicAnggotaFormView
          data={data}
          themeMode={data.pengaturanAgenda.themeMode === 'light' ? 'light' : 'dark'}
          isPreviewMode={isPreviewingPublicForm}
          pwaInstall={pwaInstall}
          onToggleTheme={(mode) => updatePengaturan({ themeMode: mode })}
          onSubmitPublicAnggota={registerPublicMember}
          onOpenMemberAppLogin={(prefillIdentifier) => {
            if (isPreviewingPublicForm) {
              setIsPreviewingPublicForm(false);
            }
            setIsPublicFormRoute(false);
            setMemberLoginIdentifier((prefillIdentifier || '').trim().toLowerCase());
            try {
              localStorage.setItem('sipramuka_portal_mode', 'member');
              window.history.replaceState({}, '', `${window.location.pathname}?app=anggota`);
            } catch {
              // Ignore storage/history restrictions
            }
            setForceMemberPortal(true);
            setIsMemberAppMode(true);
          }}
          onExitToApp={() => {
            if (isPreviewingPublicForm) {
              setIsPreviewingPublicForm(false);
            }
            if (isPublicFormRoute) {
              setIsPublicFormRoute(false);
              try {
                window.history.replaceState({}, '', '/');
              } catch {
                // Ignore history restrictions
              }
            }
          }}
          onNotify={addToast}
        />
        <Suspense fallback={null}>
          <PWAInstallBanner
            pwaInstall={pwaInstall}
            themeMode={data.pengaturanAgenda.themeMode === 'light' ? 'light' : 'dark'}
            onNotify={addToast}
          />
        </Suspense>
        <ToastContainer toasts={toasts} onDismiss={dismissToast} />
      </Suspense>
    );
  }

  if (isPublicOrgFormRoute) {
    return (
      <Suspense fallback={renderSplashFallback(false)}>
        <PublicOrgFormView
          themeMode={data.pengaturanAgenda.themeMode === 'light' ? 'light' : 'dark'}
          onToggleTheme={(mode) => updatePengaturan({ themeMode: mode })}
          onSubmitPublicOrg={registerPublicOrg}
          onOpenOrgAppLogin={(prefillIdentifier) => {
            setIsPublicOrgFormRoute(false);
            setMemberLoginIdentifier((prefillIdentifier || '').trim());
            setPreferredLoginRole('organisasi');
            try {
              localStorage.setItem('sipramuka_portal_mode', 'org');
              window.history.replaceState({}, '', `${window.location.pathname}?app=organisasi`);
            } catch {
              // Ignore storage/history restrictions
            }
            setIsMemberAppMode(false);
            setForceMemberPortal(false);
            setForceOrgPortal(true);
            setIsOrgAppMode(true);
          }}
          onExitToApp={() => {
            setIsPublicOrgFormRoute(false);
            setPreferredLoginRole('organisasi');
            try {
              window.history.replaceState({}, '', '/');
            } catch {
              // Ignore history restrictions
            }
          }}
          onNotify={addToast}
        />
        <Suspense fallback={null}>
          <PWAInstallBanner
            pwaInstall={pwaInstall}
            themeMode={data.pengaturanAgenda.themeMode === 'light' ? 'light' : 'dark'}
            onNotify={addToast}
          />
        </Suspense>
        <ToastContainer toasts={toasts} onDismiss={dismissToast} />
      </Suspense>
    );
  }

  if (isPublicWebsite) {
    if (isInitialLoading) {
      return renderSplashFallback(false);
    }
    const closeVerifyModalFromWebsite = () => {
      setVerifyDocState({ open: false, code: null });
      try {
        const params = new URLSearchParams(window.location.search);
        if (params.has('verif') || params.has('verify')) {
          params.delete('verif');
          params.delete('verify');
          const qs = params.toString();
          window.history.replaceState(
            {},
            '',
            qs ? `${window.location.pathname}?${qs}` : window.location.pathname
          );
        }
      } catch {
        // Ignore history restrictions
      }
    };
    return (
      <Suspense fallback={renderSplashFallback(false)}>
        <KelolaWebsiteSection
          data={data}
          themeMode={data.pengaturanAgenda.themeMode === 'light' ? 'light' : 'dark'}
          publicMode={true}
          initialPage={publicWebsiteInitialPage}
          onOpenBeritaManager={() => undefined}
          onOpenMemberApp={(tab) => {
            setIsPublicWebsite(false);
            setPreferredLoginRole('anggota');
            try {
              localStorage.setItem('sipramuka_portal_mode', 'member');
              window.history.pushState({}, '', `${window.location.pathname}?app=anggota`);
            } catch {
              // Ignore storage/history restrictions
            }
            setForceMemberPortal(true);
            setIsMemberAppMode(true);
            if (tab) setPreviewInitialTab(tab);
          }}
          onOpenRegisterAnggota={() => {
            setIsPublicWebsite(false);
            setIsPublicOrgFormRoute(false);
            setIsPublicFormRoute(true);
            try {
              window.history.pushState({}, '', `${window.location.pathname}?formulir=dkr-selaawi`);
            } catch {
              // Ignore history restrictions
            }
          }}
          onOpenLogin={() => {
            setIsPublicWebsite(false);
            try {
              window.history.replaceState({}, '', '/');
            } catch {
              // Ignore history restrictions
            }
          }}
          onOpenVerifyDoc={() => setVerifyDocState({ open: true, code: '' })}
          onNotify={addToast}
        />
        {verifyDocState.open && (
          <Suspense fallback={null}>
            <PublicVerifyDocModal
              isOpen={verifyDocState.open}
              initialCode={verifyDocState.code}
              data={data}
              isLightMode={data.pengaturanAgenda.themeMode === 'light'}
              onClose={closeVerifyModalFromWebsite}
            />
          </Suspense>
        )}
        <Suspense fallback={null}>
          <PWAInstallBanner
            pwaInstall={pwaInstall}
            themeMode={data.pengaturanAgenda.themeMode === 'light' ? 'light' : 'dark'}
            onNotify={addToast}
          />
        </Suspense>
        <ToastContainer toasts={toasts} onDismiss={dismissToast} />
      </Suspense>
    );
  }

  const shouldShowOrgApp =
    isPreviewingOrgApp ||
    ((!authSession || forceOrgPortal) && isOrgAppMode && Boolean(effectiveMemberProfile));

  const shouldShowMemberApp =
    isPreviewingMemberApp ||
    ((!authSession || forceMemberPortal) &&
      isMemberAppMode &&
      Boolean(effectiveMemberProfile || (firebaseUser && !authSession)));

  // Render unified single-door LoginView (Admin, Organisasi, Anggota) when not authenticated
  if (!authSession && !shouldShowOrgApp && !shouldShowMemberApp) {
    const unifiedInitialRole: LoginRole =
      isOrgAppMode || forceOrgPortal
        ? 'organisasi'
        : isMemberAppMode || forceMemberPortal || Boolean(memberLoginIdentifier)
          ? 'anggota'
          : preferredLoginRole || 'admin';

    return (
      <Suspense fallback={renderSplashFallback(false)}>
        <LoginView
          namaGugusDepan={data.pengaturanAgenda.namaGugusDepan}
          themeMode={data.pengaturanAgenda.themeMode === 'light' ? 'light' : 'dark'}
          initialRole={unifiedInitialRole}
          initialIdentifier={memberLoginIdentifier}
          onToggleTheme={(mode) => updatePengaturan({ themeMode: mode })}
          onOpenPublicForm={() => {
            try {
              window.history.pushState({}, '', `${window.location.pathname}?formulir=dkr-selaawi`);
            } catch {
              // Ignore history restrictions
            }
            setIsPublicOrgFormRoute(false);
            setIsPublicFormRoute(true);
            setIsMemberAppMode(false);
            setIsOrgAppMode(false);
          }}
          onOpenOrgPublicForm={() => {
            try {
              window.history.pushState({}, '', `${window.location.pathname}?formulir=organisasi`);
            } catch {
              // Ignore history restrictions
            }
            setIsPublicFormRoute(false);
            setIsPublicOrgFormRoute(true);
            setIsMemberAppMode(false);
            setIsOrgAppMode(false);
          }}
          onOpenPublicWebsite={() => {
            try {
              window.history.pushState({}, '', `${window.location.pathname}?website=1`);
            } catch {
              // Ignore history restrictions
            }
            setIsPublicWebsite(true);
            setIsMemberAppMode(false);
            setIsOrgAppMode(false);
          }}
          onOpenVerifyDoc={() => setVerifyDocState({ open: true, code: '' })}
          onMemberAuthenticated={(session) => {
            setPreferredLoginRole(null);
            handleMemberAuthenticated(session);
            addToast(`Selamat datang di Aplikasi Anggota, ${session.memberProfile.nama}!`, 'success');
          }}
          onOrgAuthenticated={(session) => {
            setPreferredLoginRole(null);
            handleOrgAuthenticated(session);
            addToast(
              `Selamat datang di Aplikasi Organisasi, ${session.memberProfile.ambalan || session.memberProfile.nama}!`,
              'success'
            );
          }}
          onAuthenticated={(session) => {
            setPreferredLoginRole(null);
            try {
              localStorage.setItem('sipramuka_portal_mode', 'admin');
            } catch {
              // Ignore storage errors
            }
            const defaultRoute = getDefaultRouteForUser(session.accountType, session.allowedMenus);
            setForceMemberPortal(false);
            setIsMemberAppMode(false);
            setForceOrgPortal(false);
            setIsOrgAppMode(false);
            setAuthSession(session);
            setActiveMenu(defaultRoute.menuId);
            setActiveSubmenu(defaultRoute.submenuId);
            setExpandedMenus((prev) => ({
              ...prev,
              [defaultRoute.menuId]: true,
            }));
            addToast(`Selamat datang, ${session.username}!`, 'success');
          }}
        />
        {verifyDocState.open && (
          <Suspense fallback={null}>
            <PublicVerifyDocModal
              isOpen={verifyDocState.open}
              initialCode={verifyDocState.code}
              data={data}
              isLightMode={data.pengaturanAgenda.themeMode === 'light'}
              onClose={() => {
                setVerifyDocState({ open: false, code: null });
                try {
                  const params = new URLSearchParams(window.location.search);
                  if (params.has('verif') || params.has('verify')) {
                    params.delete('verif');
                    params.delete('verify');
                    const qs = params.toString();
                    window.history.replaceState(
                      {},
                      '',
                      qs ? `${window.location.pathname}?${qs}` : window.location.pathname
                    );
                  }
                } catch {
                  // Ignore history restrictions
                }
              }}
            />
          </Suspense>
        )}
        {Boolean(ktaPopupState) && (
          <Suspense fallback={null}>
            <KtaInfoPopupModal
              isOpen={Boolean(ktaPopupState)}
              scannedCode={ktaPopupState?.code ?? null}
              profile={resolvedKtaProfile}
              scannedAtLabel={ktaPopupState?.scannedAt}
              onClose={() => setKtaPopupState(null)}
              onNotify={addToast}
            />
          </Suspense>
        )}
        <Suspense fallback={null}>
          <PWAInstallBanner
            pwaInstall={pwaInstall}
            themeMode={data.pengaturanAgenda.themeMode === 'light' ? 'light' : 'dark'}
            onNotify={addToast}
          />
        </Suspense>
        <ToastContainer toasts={toasts} onDismiss={dismissToast} />
      </Suspense>
    );
  }

  if (isInitialLoading) {
    return renderSplashFallback(isMemberAppMode || isOrgAppMode);
  }

  if (shouldShowOrgApp) {
    return (
      <Suspense fallback={renderSplashFallback(true)}>
        <OrgAppView
          data={data}
          activeOrgProfile={isPreviewingOrgApp ? null : effectiveMemberProfile}
          themeMode={data.pengaturanAgenda.themeMode === 'light' ? 'light' : 'dark'}
          isPreviewMode={isPreviewingOrgApp}
          onToggleTheme={(mode) => updatePengaturan({ themeMode: mode })}
          onAddBerita={addBerita}
          onUpdateBerita={updateBerita}
          onDeleteBerita={deleteBerita}
          onAddAgenda={addAgenda}
          onUpdateAgenda={updateAgenda}
          onDeleteAgenda={deleteAgenda}
          onAddAnggota={addAnggota}
          onUpdateAnggota={updateAnggota}
          onUpdateOrganisasi={updateOrganisasi}
          memberAuthToken={memberAuthToken}
          onUpdateMemberAuthAccount={memberAuthToken ? handleUpdateMemberAuthAccount : undefined}
          onProfileSaved={(profile) => {
            if (memberAuthToken || profile.authProvider === 'credentials') {
              setCredentialMemberProfile(profile);
            } else {
              setMemberProfile(profile);
            }
          }}
          onUpdatePartisipanKarier={updatePartisipanKarier}
          onAddPeminjamanInventaris={addPeminjamanInventaris}
          onUpdatePeminjamanInventaris={updatePeminjamanInventaris}
          onAddRencanaKegiatan={addRencanaKegiatan}
          onUpdateRencanaKegiatan={updateRencanaKegiatan}
          onDeleteRencanaKegiatan={deleteRencanaKegiatan}
          onAddTamuAgenda={addTamuAgenda}
          onCheckInByCode={checkInByTicketCode}
          onUndoCheckIn={undoCheckIn}
          onLogout={async () => {
            await handleMemberLogout();
            try {
              localStorage.setItem('sipramuka_portal_mode', 'admin');
              window.history.replaceState({}, '', '/');
            } catch {
              // Ignore storage/history errors
            }
            setPreferredLoginRole('organisasi');
            setForceOrgPortal(false);
            setIsOrgAppMode(false);
          }}
          onExitToLogin={() => {
            if (isPreviewingOrgApp) {
              setIsPreviewingOrgApp(false);
              return;
            }
            try {
              localStorage.setItem('sipramuka_portal_mode', 'admin');
              window.history.replaceState({}, '', '/');
            } catch {
              // Ignore storage/history errors
            }
            setPreferredLoginRole('organisasi');
            setForceOrgPortal(false);
            setIsOrgAppMode(false);
          }}
          onNotify={addToast}
        />
        <ToastContainer toasts={toasts} onDismiss={dismissToast} />
      </Suspense>
    );
  }

  if (shouldShowMemberApp) {
    return (
      <Suspense fallback={renderSplashFallback(true)}>
        <MemberAppView
          data={data}
          firebaseUser={firebaseUser}
          authChecking={credentialMemberProfile ? false : firebaseAuthChecking}
          memberProfile={effectiveMemberProfile}
          profileLoading={credentialMemberProfile ? false : memberProfileLoading}
          themeMode={data.pengaturanAgenda.themeMode === 'light' ? 'light' : 'dark'}
          pwaInstall={pwaInstall}
          initialIdentifier={memberLoginIdentifier}
          initialOpenDownloadModal={shouldOpenMemberDownloadModal}
          onClearInitialDownloadModal={() => {
            setShouldOpenMemberDownloadModal(false);
            try {
              const params = new URLSearchParams(window.location.search);
              if (params.has('unduh')) {
                params.delete('unduh');
                if (!params.has('app')) params.set('app', 'anggota');
                const qs = params.toString();
                window.history.replaceState(
                  {},
                  '',
                  qs ? `${window.location.pathname}?${qs}` : window.location.pathname
                );
              }
            } catch {
              // Ignore history restrictions
            }
          }}
          isPreviewMode={isPreviewingMemberApp}
          initialTab={isPreviewingMemberApp ? previewInitialTab : 'beranda'}
          initialProfileKey={isPreviewingMemberApp ? previewProfileKey : undefined}
          initialProfileSubView={isPreviewingMemberApp ? previewProfileSubView : 'menu'}
          memberAuthToken={memberAuthToken}
          onMemberAuthenticated={handleMemberAuthenticated}
          onMemberLogout={handleMemberLogout}
          onUpdateMemberAuthAccount={memberAuthToken ? handleUpdateMemberAuthAccount : undefined}
          onOpenPublicRegistrationForm={() => {
            try {
              window.history.replaceState(
                {},
                '',
                `${window.location.pathname}?formulir=dkr-selaawi`
              );
            } catch {
              // Ignore history restrictions
            }
            setIsMemberAppMode(false);
            setIsPublicFormRoute(true);
          }}
          authUser={
            authSession
              ? {
                  username: authSession.username,
                  email: authSession.email,
                  accountType: authSession.accountType,
                  isEnvAdmin: authSession.isEnvAdmin,
                }
              : undefined
          }
          onUpdateAuthAccount={authSession ? handleUpdateAuthAccount : undefined}
          onToggleTheme={(mode) => updatePengaturan({ themeMode: mode })}
          onProfileSaved={(profile) => {
            if (memberAuthToken || profile.authProvider === 'credentials') {
              setCredentialMemberProfile(profile);
            } else {
              setMemberProfile(profile);
            }
          }}
          onRegisterMemberAnggota={submitPublicAnggota}
          onUpdateAnggota={updateAnggota}
          onAddPesertaAgenda={addPesertaAgenda}
          onAddBerita={addBerita}
          onAddPartisipanKarier={addPartisipanKarier}
          onUpdatePartisipanKarier={updatePartisipanKarier}
          onUpdateIuranAnggota={updateIuranAnggota}
          onAddPeminjamanInventaris={addPeminjamanInventaris}
          onMarkPesertaIzin={markPesertaAgendaIzin}
          onCheckInByCode={checkInByTicketCode}
          onPreviewQrScan={(code) => openKtaPopup(code)}
          onExitToAdminLogin={() => {
            if (isPreviewingMemberApp) {
              setIsPreviewingMemberApp(false);
              return;
            }
            try {
              localStorage.setItem('sipramuka_portal_mode', 'admin');
              window.history.replaceState({}, '', '/');
            } catch {
              // Ignore storage/history errors
            }
            setForceMemberPortal(false);
            setIsMemberAppMode(false);
          }}
          onNotify={addToast}
        />
        {Boolean(ktaPopupState) && (
          <Suspense fallback={null}>
            <KtaInfoPopupModal
              isOpen={Boolean(ktaPopupState)}
              scannedCode={ktaPopupState?.code ?? null}
              profile={resolvedKtaProfile}
              scannedAtLabel={ktaPopupState?.scannedAt}
              onClose={() => setKtaPopupState(null)}
              onNotify={addToast}
            />
          </Suspense>
        )}
        <Suspense fallback={null}>
          <PWAInstallBanner
            pwaInstall={pwaInstall}
            themeMode={data.pengaturanAgenda.themeMode === 'light' ? 'light' : 'dark'}
            liftAboveDock
            onNotify={addToast}
          />
        </Suspense>
        <ToastContainer toasts={toasts} onDismiss={dismissToast} />
      </Suspense>
    );
  }

  if (!authSession) {
    return null;
  }

  const canRenderCurrentRoute = canAccessMenu(
    authSession.accountType,
    authSession.allowedMenus,
    activeMenu,
    activeSubmenu
  );

  return (
    <div className="relative flex h-screen overflow-hidden app-glass-canvas text-[#F8EEF1]">
      {/* Latar cahaya ambient halus untuk efek kedalaman glassmorphism */}
      <div
        className="pointer-events-none fixed inset-0 z-0 overflow-hidden no-print"
        aria-hidden="true"
      >
        <div className="glass-orb glass-orb-1" />
        <div className="glass-orb glass-orb-2" />
        <div className="glass-orb glass-orb-3" />
      </div>

      <Suspense fallback={<aside className="hidden lg:block w-64 shrink-0" />}>
        <Sidebar
          activeMenu={activeMenu}
          activeSubmenu={activeSubmenu}
          expandedMenus={expandedMenus}
          isOpenMobile={isMobileSidebarOpen}
          isCollapsedDesktop={isDesktopSidebarCollapsed}
          adminName={authSession.username || data.pengaturanAgenda.namaAdmin}
          adminRole={authSession.role || data.pengaturanAgenda.jabatanAdmin}
          accountType={authSession.accountType}
          allowedMenus={authSession.allowedMenus}
          onToggleSection={handleToggleSection}
          onNavigate={handleNavigate}
          onOpenSearch={() => setIsSearchOpen(true)}
          onOpenHelp={() => setIsHelpOpen(true)}
          onCloseMobile={() => setIsMobileSidebarOpen(false)}
          onLogout={handleLogout}
        />
      </Suspense>

      <div className="relative z-10 flex-1 flex flex-col min-w-0 overflow-hidden">
        <Suspense fallback={<header className="h-16 shrink-0" />}>
          <Header
            activeMenu={activeMenu}
            activeSubmenu={activeSubmenu}
            data={data}
            isSyncing={isSyncing}
            isNotificationsOpen={isNotificationsPageOpen}
            accountType={authSession.accountType}
            allowedMenus={authSession.allowedMenus}
            onToggleSidebar={handleToggleSidebar}
            onSync={() => syncWithGasEndpoint()}
            onNavigate={handleNavigate}
            onOpenNotifications={() => setIsNotificationsPageOpen((v) => !v)}
            onOpenHelp={() => setIsHelpOpen(true)}
          />
        </Suspense>

        <main className="flex-1 overflow-y-auto p-4 sm:p-6">
          <div className="max-w-[1280px] mx-auto">
            <Suspense
              fallback={
                <div className="min-h-[260px] flex items-center justify-center">
                  <div className="w-7 h-7 rounded-full border-2 border-[#800020]/30 border-t-[#800020] animate-spin" />
                </div>
              }
            >
            {isNotificationsPageOpen && (
              <NotifikasiAplikasiView
                data={data}
                accountType={authSession.accountType}
                allowedMenus={authSession.allowedMenus}
                onBack={() => setIsNotificationsPageOpen(false)}
                onOpenAgenda={handleOpenAgendaFromNotification}
                onOpenAnnouncementSettings={() =>
                  handleNavigate('kelola-aplikasi', 'pengaturan-aplikasi')
                }
                onNotify={addToast}
                onUpdatePengaturan={guardedUpdatePengaturan}
              />
            )}

            {!isNotificationsPageOpen && (() => {
              const showRail = canRenderCurrentRoute && shouldShowSubmenuRail(activeMenu, activeSubmenu);
              return (
              <div className={showRail ? 'flex flex-col gap-5 pb-24 lg:pb-0' : ''}>
                {showRail && (
                  <SubmenuTabs
                    activeMenu={activeMenu}
                    activeSubmenu={activeSubmenu}
                    onSelectSubmenu={handleNavigate}
                  />
                )}
                <div className={showRail ? 'flex-1 min-w-0' : ''}>

                {canRenderCurrentRoute && activeMenu === 'dashboard' && (
                  <DashboardView
                    activeSubmenu={activeSubmenu}
                    data={data}
                    onNavigate={handleNavigate}
                    onSync={() => syncWithGasEndpoint()}
                    onAddBerita={guardedAddBerita}
                    onUpdateBerita={guardedUpdateBerita}
                    onDeleteBerita={guardedDeleteBerita}
                    onNotify={addToast}
                  />
                )}

                {canRenderCurrentRoute &&
              ((activeMenu === 'organisasi' && activeSubmenu === 'pembina') ||
                activeMenu === 'kepengurusan') && (
                <KepengurusanView
                  activeSubmenu={activeSubmenu}
                  data={data}
                  permissions={activePermissions}
                  onAddPengurus={guardedAddPengurus}
                  onUpdatePengurus={guardedUpdatePengurus}
                  onDeletePengurus={guardedDeletePengurus}
                  onAddPembina={guardedAddPembina}
                  onUpdatePembina={guardedUpdatePembina}
                  onDeletePembina={guardedDeletePembina}
                  onPreviewQrScan={(nta) => openKtaPopup(nta)}
                  onNotify={addToast}
                />
              )}

            {canRenderCurrentRoute &&
              activeMenu === 'organisasi' &&
              activeSubmenu !== 'pembina' &&
              activeSubmenu !== 'kelola-anggota' && (
                <OrganisasiView
                  activeSubmenu={activeSubmenu}
                  data={data}
                  permissions={activePermissions}
                  onAddOrganisasi={guardedAddOrganisasi}
                  onUpdateOrganisasi={guardedUpdateOrganisasi}
                  onDeleteOrganisasi={guardedDeleteOrganisasi}
                  onAddPengurus={guardedAddPengurus}
                  onAddPasbaraAngkatan={guardedAddPasbaraAngkatan}
                  onUpdatePasbaraAngkatan={guardedUpdatePasbaraAngkatan}
                  onDeletePasbaraAngkatan={guardedDeletePasbaraAngkatan}
                  onNotify={addToast}
                />
              )}

            {canRenderCurrentRoute &&
              ((activeMenu === 'organisasi' && activeSubmenu === 'kelola-anggota') ||
                activeMenu === 'keanggotaan') && (
                <KeanggotaanView
                  activeSubmenu={activeSubmenu}
                  data={data}
                  permissions={activePermissions}
                  onAddAnggota={guardedAddAnggota}
                  onUpdateAnggota={guardedUpdateAnggota}
                  onDeleteAnggota={guardedDeleteAnggota}
                  onPreviewQrScan={(nta) => openKtaPopup(nta)}
                  onNotify={addToast}
                />
              )}

            {canRenderCurrentRoute &&
              (activeMenu === 'pengembangan' || activeMenu === 'karier') && (
                <PengembanganView
                  activeSubmenu={activeSubmenu}
                  data={data}
                  permissions={activePermissions}
                  pengujiName={authSession.username || data.pengaturanAgenda.namaAdmin}
                  onAddDiklat={guardedAddDiklat}
                  onUpdateDiklat={guardedUpdateDiklat}
                  onDeleteDiklat={guardedDeleteDiklat}
                  onAddPartisipan={guardedAddPartisipan}
                  onUpdatePartisipan={guardedUpdatePartisipan}
                  onDeletePartisipan={guardedDeletePartisipan}
                  onUpdateAnggota={guardedUpdateAnggota}
                  onNotify={addToast}
                />
              )}

            {canRenderCurrentRoute && activeMenu === 'administrasi' && (
              <AdministrasiView
                activeSubmenu={activeSubmenu}
                data={data}
                permissions={activePermissions}
                onAddSurat={guardedAddSurat}
                onUpdateSurat={guardedUpdateSurat}
                onDeleteSurat={guardedDeleteSurat}
                onAddDokumen={guardedAddDokumenKegiatan}
                onUpdateDokumen={guardedUpdateDokumenKegiatan}
                onDeleteDokumen={guardedDeleteDokumenKegiatan}
                onAddNotulensi={guardedAddNotulensi}
                onUpdateNotulensi={guardedUpdateNotulensi}
                onDeleteNotulensi={guardedDeleteNotulensi}
                onNotify={addToast}
              />
            )}

            {canRenderCurrentRoute && activeMenu === 'inventaris' && (
              <InventarisView
                activeSubmenu={activeSubmenu}
                data={data}
                permissions={activePermissions}
                onAddInventaris={guardedAddInventaris}
                onUpdateInventaris={guardedUpdateInventaris}
                onInspectInventaris={guardedInspectInventaris}
                onDeleteInventaris={guardedDeleteInventaris}
                onAddKategori={guardedAddKategori}
                onDeleteKategori={guardedDeleteKategori}
                onAddPeminjaman={guardedAddPeminjamanInventaris}
                onUpdatePeminjaman={guardedUpdatePeminjamanInventaris}
                onDeletePeminjaman={guardedDeletePeminjamanInventaris}
              />
            )}

            {canRenderCurrentRoute && activeMenu === 'agenda' && (
              <AgendaView
                activeSubmenu={activeSubmenu}
                data={data}
                focusedAgendaId={focusedAgendaId}
                onClearFocusedAgenda={() => setFocusedAgendaId(null)}
                initialCheckInResult={initialCheckInResult}
                isSyncing={isSyncing}
                firestoreError={firestoreError}
                authToken={authSession.token}
                authUser={{
                  id: authSession.id,
                  username: authSession.username,
                  email: authSession.email,
                  role: authSession.role,
                  accountType: authSession.accountType,
                  permissions: activePermissions,
                  allowedMenus: authSession.allowedMenus,
                  isEnvAdmin: authSession.isEnvAdmin,
                }}
                permissions={activePermissions}
                onNavigate={handleNavigate}
                onAddAgenda={guardedAddAgenda}
                onUpdateAgenda={guardedUpdateAgenda}
                onDeleteAgenda={guardedDeleteAgenda}
                onUpdateRencanaKegiatan={guardedUpdateRencanaKegiatan}
                onAddPeserta={guardedAddPeserta}
                onAddTamuAgenda={guardedAddTamuAgenda}
                onDeletePeserta={guardedDeletePeserta}
                onCheckInByCode={checkInByTicketCode}
                onUndoCheckIn={undoCheckIn}
                onOpenKtaPopup={openKtaPopup}
                onOpenPublicMemberForm={() => setIsPreviewingPublicForm(true)}
                onUpdatePengaturan={guardedUpdatePengaturan}
                onImportBackup={guardedImportBackup}
                onResetSeed={guardedResetSeed}
                onSyncGas={guardedSyncGas}
                onUpdateAuthAccount={handleUpdateAuthAccount}
                pwaInstall={pwaInstall}
                onNotify={addToast}
              />
            )}

            {canRenderCurrentRoute && activeMenu === 'keuangan' && (
              <KeuanganView
                activeSubmenu={activeSubmenu}
                data={data}
                permissions={activePermissions}
                onAddIuran={guardedAddIuran}
                onUpdateIuran={guardedUpdateIuran}
                onDeleteIuran={guardedDeleteIuran}
                onAddAnggaran={guardedAddAnggaran}
                onUpdateAnggaran={guardedUpdateAnggaran}
                onDeleteAnggaran={guardedDeleteAnggaran}
                onAddTransaksi={guardedAddTransaksi}
                onUpdateTransaksi={guardedUpdateTransaksi}
                onDeleteTransaksi={guardedDeleteTransaksi}
                onNotify={addToast}
              />
            )}

            {canRenderCurrentRoute && activeMenu === 'kelola-aplikasi' && (
              <KelolaAplikasiView
                activeSubmenu={activeSubmenu}
                data={data}
                focusedAgendaId={focusedAgendaId}
                onClearFocusedAgenda={() => setFocusedAgendaId(null)}
                permissions={activePermissions}
                themeMode={data.pengaturanAgenda.themeMode === 'light' ? 'light' : 'dark'}
                pwaInstall={pwaInstall}
                authToken={authSession?.token}
                authUser={{
                  username: authSession.username,
                  email: authSession.email,
                  accountType: authSession.accountType,
                  isEnvAdmin: authSession.isEnvAdmin,
                }}
                onUpdateAuthAccount={handleUpdateAuthAccount}
                onToggleTheme={(mode) => updatePengaturan({ themeMode: mode })}
                onSelectSubmenu={(submenuId) => handleNavigate('kelola-aplikasi', submenuId)}
                onAddBerita={guardedAddBerita}
                onUpdateBerita={guardedUpdateBerita}
                onDeleteBerita={guardedDeleteBerita}
                onAddAgenda={guardedAddAgenda}
                onUpdateAgenda={guardedUpdateAgenda}
                onDeleteAgenda={guardedDeleteAgenda}
                onAddAnggota={guardedAddAnggota}
                onUpdateAnggota={guardedUpdateAnggota}
                onAddPartisipanKarier={guardedAddPartisipan}
                onUpdatePartisipanKarier={guardedUpdatePartisipan}
                onUpdatePeminjamanInventaris={guardedUpdatePeminjamanInventaris}
                onAddRencanaKegiatan={guardedAddRencanaKegiatan}
                onUpdateRencanaKegiatan={guardedUpdateRencanaKegiatan}
                onDeleteRencanaKegiatan={guardedDeleteRencanaKegiatan}
                onAddPesertaAgenda={addPesertaAgenda}
                onMarkPesertaIzin={markPesertaAgendaIzin}
                onUpdatePengaturan={guardedUpdatePengaturan}
                onCheckInByCode={checkInByTicketCode}
                onUndoCheckIn={undoCheckIn}
                onPreviewQrScan={(code) => openKtaPopup(code)}
                onOpenMemberApp={(context) => {
                  setPreviewInitialTab(context?.tab ?? 'beranda');
                  setPreviewProfileKey(context?.profileKey ?? '');
                  setPreviewProfileSubView(context?.profileSubView ?? 'menu');
                  setIsPreviewingMemberApp(true);
                }}
                onOpenOrgApp={() => {
                  setIsPreviewingOrgApp(true);
                }}
                onNotify={addToast}
              />
            )}
                </div>
              </div>
              );
            })()}
            </Suspense>
          </div>
        </main>
      </div>

      {isSearchOpen && (
        <Suspense fallback={null}>
          <CommandSearchModal
            isOpen={isSearchOpen}
            data={data}
            accountType={authSession.accountType}
            allowedMenus={authSession.allowedMenus}
            onClose={() => setIsSearchOpen(false)}
            onNavigate={handleNavigate}
            onOpenHelp={() => setIsHelpOpen(true)}
          />
        </Suspense>
      )}

      {isHelpOpen && (
        <Suspense fallback={null}>
          <PusatBantuanModal
            isOpen={isHelpOpen}
            accountType={authSession.accountType}
            allowedMenus={authSession.allowedMenus}
            onClose={() => setIsHelpOpen(false)}
            onNavigate={handleNavigate}
          />
        </Suspense>
      )}

      {verifyDocState.open && (
        <Suspense fallback={null}>
          <PublicVerifyDocModal
            isOpen={verifyDocState.open}
            initialCode={verifyDocState.code}
            data={data}
            isLightMode={data.pengaturanAgenda.themeMode === 'light'}
            onClose={() => {
              setVerifyDocState({ open: false, code: null });
              try {
                const params = new URLSearchParams(window.location.search);
                if (params.has('verif') || params.has('verify')) {
                  params.delete('verif');
                  params.delete('verify');
                  const qs = params.toString();
                  window.history.replaceState(
                    {},
                    '',
                    qs ? `${window.location.pathname}?${qs}` : window.location.pathname
                  );
                }
              } catch {
                // Ignore history restrictions
              }
            }}
          />
        </Suspense>
      )}

      {Boolean(ktaPopupState) && (
        <Suspense fallback={null}>
          <KtaInfoPopupModal
            isOpen={Boolean(ktaPopupState)}
            scannedCode={ktaPopupState?.code ?? null}
            profile={resolvedKtaProfile}
            scannedAtLabel={ktaPopupState?.scannedAt}
            onClose={() => setKtaPopupState(null)}
            onNotify={addToast}
            onCheckIn={(nta) => checkInByTicketCode(nta)}
          />
        </Suspense>
      )}

      <Suspense fallback={null}>
        <PWAInstallBanner
          pwaInstall={pwaInstall}
          themeMode={data.pengaturanAgenda.themeMode === 'light' ? 'light' : 'dark'}
          onNotify={addToast}
        />
      </Suspense>

      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}
