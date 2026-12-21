import React, { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import { User as FirebaseUser, signInWithPopup, signOut } from 'firebase/auth';
import { collection, doc, limit, onSnapshot, query, setDoc, where } from 'firebase/firestore';
import {
  Activity,
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Award,
  Bell,
  BellOff,
  BellRing,
  CalendarDays,
  CalendarPlus,
  Check,
  CheckCircle2,
  ChevronRight,
  ClipboardCheck,
  Copy,
  Download,
  Eye,
  EyeOff,
  FileBadge2,
  Fingerprint,
  Flame,
  IdCard,
  KeyRound,
  Lock,
  LogOut,
  Medal,
  Megaphone,
  Moon,
  Pencil,
  Printer,
  QrCode,
  ScanFace,
  Search,
  Send,
  Settings,
  Shield,
  ShieldCheck,
  Smartphone,
  Star,
  Sun,
  Ticket,
  Trash2,
  Trophy,
  Upload,
  UserCheck,
  UserPlus,
  User as UserIcon,
  Users,
  Wallet,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { INITIAL_SEED_DATA } from '../../data/seedData';
import { PWAInstallState } from '../../hooks/usePWAInstall';
import { auth, db, FIRESTORE_COLLECTIONS, googleProvider } from '../../lib/firebase';
import {
  AccountType,
  Agenda,
  Anggota,
  BeritaItem,
  BeritaKategori,
  CheckInResult,
  GenderCode,
  IuranAnggota,
  MemberAccountProfile,
  MemberActivityLogEntry,
  PartisipanKarier,
  PeminjamanInventaris,
  PesertaAgenda,
  SipramukaData,
} from '../../types/sipramuka';
import {
  ACTIVITY_POINT_RULES,
  buildAmbalanLeaderboard,
  buildMemberLeaderboard,
  computeMemberLeaderboardEntry,
  getActivityTier,
  getLocalTodayDateStr,
  isMemberProfileComplete,
  MAX_RECENT_ACTIVITIES,
  recordAmbalanBeritaPublish,
  recordDailyMemberVisit,
  recordMemberActivity,
  resolveAgendaLevel,
} from '../../utils/activityPoints';
import {
  AgendaViewerContext,
  canViewAgenda,
  getAgendaVisibilityMeta,
} from '../../utils/agendaVisibility';
import { compressImageDataUrlForFirestore } from '../../utils/firestoreSync';
import { buildKtaQrUrl, parseQrCodePayload } from '../../utils/ktaQrUtils';
import { buildVerificationQrUrl } from '../../utils/publicRouteUtils';
import { mapFirebaseAuthError, saveMemberAccount } from '../../utils/memberAuthSync';
import {
  getBrowserNotificationPermission,
  hasSentPushKeyToday,
  loadNotificationPrefs,
  loadSeenAgendaIds,
  loadSeenAnnouncement,
  markPushKeySentToday,
  MemberNotificationPrefs,
  requestBrowserNotificationPermission,
  saveNotificationPrefs,
  saveSeenAgendaIds,
  saveSeenAnnouncement,
  triggerLocalPushNotification,
} from '../../utils/memberNotifications';
import type { InstallPlatform } from '../../hooks/usePWAInstall';
import { loadMemberOfflineVault, saveMemberOfflineVault } from '../../utils/memberOfflineVault';
import {
  BiometricCapability,
  BiometricPreference,
  enrollBiometricDeviceLock,
  enrollBiometricServer,
  getBiometricCapability,
  loadBiometricPreference,
  revokeBiometricCredential,
  updateBiometricPreference,
  verifyBiometricServerLogin,
  verifyLocalDeviceBiometric,
} from '../../utils/biometricAuth';
import { Modal } from '../Modal';
import { RamyaLogo, ShinyAppLogo } from '../RamyaLogo';
import { MemberBeritaView } from '../member/MemberBeritaView';
import { MemberBrandHeading } from '../member/MemberBrandHeading';
import type { PengajuanAnggotaItem } from '../member/MemberAspirasiSubView';
import { MemberIosModal } from '../member/MemberIosModal';
import { MemberBottomDock, MemberDesktopSidebar } from '../member/MemberNavigation';
import {
  buildPublicMemberTarget,
  type PublicMemberProfileTarget,
} from '../member/MemberPublicProfileModal';
import {
  MemberAgendaCalendarPanel,
  downloadAgendaIcsFile,
  getDaysUntilAgenda,
  loadAgendaReminders,
  saveAgendaReminders,
} from '../member/MemberAgendaCalendarPanel';

const KartuAnggotaVirtual = lazy(() =>
  import('../KartuAnggotaVirtual').then((m) => ({ default: m.KartuAnggotaVirtual }))
);
const SipramyaAppDownloadModal = lazy(() =>
  import('../SipramyaAppDownloadModal').then((m) => ({ default: m.SipramyaAppDownloadModal }))
);
const MemberBeritaDetailPage = lazy(() =>
  import('../member/MemberBeritaDetailPage').then((m) => ({ default: m.MemberBeritaDetailPage }))
);
const MemberKarierSubView = lazy(() =>
  import('../member/MemberExtendedSubViews').then((m) => ({ default: m.MemberKarierSubView }))
);
const MemberIuranSubView = lazy(() =>
  import('../member/MemberExtendedSubViews').then((m) => ({ default: m.MemberIuranSubView }))
);
const MemberInventarisSubView = lazy(() =>
  import('../member/MemberExtendedSubViews').then((m) => ({
    default: m.MemberInventarisSubView,
  }))
);
const MemberLeaderboardView = lazy(() =>
  import('../member/MemberLeaderboardView').then((m) => ({ default: m.MemberLeaderboardView }))
);
const MemberProfileView = lazy(() =>
  import('../member/MemberProfileView').then((m) => ({ default: m.MemberProfileView }))
);
const MemberQrScannerModal = lazy(() =>
  import('../member/MemberQrScannerModal').then((m) => ({ default: m.MemberQrScannerModal }))
);
const MemberDirectorySubView = lazy(() =>
  import('../member/MemberDirectorySubView').then((m) => ({ default: m.MemberDirectorySubView }))
);
const MemberPublicProfileModal = lazy(() =>
  import('../member/MemberPublicProfileModal').then((m) => ({
    default: m.MemberPublicProfileModal,
  }))
);
const MemberAchievementsSubView = lazy(() =>
  import('../member/MemberAchievementsSubView').then((m) => ({
    default: m.MemberAchievementsSubView,
  }))
);
const MemberAspirasiSubView = lazy(() =>
  import('../member/MemberAspirasiSubView').then((m) => ({
    default: m.MemberAspirasiSubView,
  }))
);

export type MemberTabId = 'beranda' | 'agenda' | 'notifikasi' | 'leaderboard' | 'profil';
export type MemberProfileSubView =
  | 'menu'
  | 'data-anggota'
  | 'kta'
  | 'direktori'
  | 'pencapaian'
  | 'karier'
  | 'iuran'
  | 'inventaris'
  | 'aspirasi'
  | 'pengaturan';

interface MemberAppViewProps {
  data: SipramukaData;
  firebaseUser: FirebaseUser | null;
  authChecking: boolean;
  memberProfile: MemberAccountProfile | null;
  profileLoading: boolean;
  themeMode: 'dark' | 'light';
  pwaInstall?: PWAInstallState;
  initialOpenDownloadModal?: boolean;
  onClearInitialDownloadModal?: () => void;
  initialIdentifier?: string;
  isPreviewMode?: boolean;
  embeddedInAdmin?: boolean;
  previewViewport?: 'desktop' | 'tablet' | 'mobile';
  initialTab?: MemberTabId;
  initialProfileKey?: string;
  initialProfileSubView?: MemberProfileSubView;
  memberAuthToken?: string | null;
  onMemberAuthenticated?: (session: {
    token: string;
    username: string;
    memberProfile: MemberAccountProfile;
  }) => void;
  onMemberLogout?: () => Promise<void> | void;
  onUpdateMemberAuthAccount?: (payload: {
    currentPassword: string;
    newUsername?: string;
    newPassword?: string;
  }) => Promise<{ ok: boolean; error?: string }>;
  onOpenPublicRegistrationForm?: () => void;
  authUser?: {
    username: string;
    email: string;
    accountType: AccountType;
    isEnvAdmin?: boolean;
  };
  onUpdateAuthAccount?: (payload: {
    currentPassword: string;
    newUsername?: string;
    newEmail?: string;
    newPassword?: string;
  }) => Promise<{ ok: boolean; error?: string }>;
  onToggleTheme: (mode: 'dark' | 'light') => void;
  onProfileSaved: (profile: MemberAccountProfile) => void;
  onRegisterMemberAnggota: (
    payload: Omit<Anggota, 'id'>
  ) => Promise<{ ok: boolean; anggota?: Anggota; error?: string }>;
  onUpdateAnggota: (id: number, updates: Partial<Anggota>) => void;
  onAddPesertaAgenda: (
    payload: Omit<PesertaAgenda, 'id' | 'kodeTiket' | 'checkin' | 'waktuCheckin'> & {
      kodeTiket?: string;
    }
  ) => void;
  onAddBerita?: (payload: Omit<BeritaItem, 'id'>) => void;
  onAddPartisipanKarier?: (payload: Omit<PartisipanKarier, 'id'>) => void;
  onUpdatePartisipanKarier?: (id: number, updates: Partial<PartisipanKarier>) => void;
  onMarkPesertaIzin?: (payload: {
    acara: string;
    nama: string;
    nta: string;
    sangga?: string;
    keteranganIzin: string;
  }) => void;
  onUpdateIuranAnggota?: (id: number, updates: Partial<IuranAnggota>) => void;
  onAddPeminjamanInventaris?: (payload: Omit<PeminjamanInventaris, 'id'>) => void;
  onCheckInByCode?: (code: string) => CheckInResult;
  onPreviewQrScan?: (code: string) => void;
  onExitToAdminLogin: () => void;
  onNotify: (msg: string, type: 'success' | 'error' | 'info') => void;
}

const inputClass =
  'w-full px-3.5 py-2.5 rounded-lg border border-white/15 bg-[#2C2C2E] text-white placeholder:text-[#8E8E93] text-sm focus:outline-none focus:border-white/30 transition-colors';

const KATEGORI_FILTERS: Array<'Semua' | BeritaKategori> = [
  'Semua',
  'Kegiatan',
  'Pengumuman',
  'Prestasi',
  'Bakti Sosial',
];

function getInitials(name?: string | null): string {
  const cleaned = String(name ?? '').replace(/^(Kak|Dr\.|H\.|Hj\.)\s+/gi, '').trim();
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'AG';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

function formatEditorialMastheadDate(): string {
  const now = new Date();
  const bulan = [
    'Januari',
    'Februari',
    'Maret',
    'April',
    'Mei',
    'Juni',
    'Juli',
    'Agustus',
    'September',
    'Oktober',
    'November',
    'Desember',
  ];
  return `${now.getDate()} ${bulan[now.getMonth()]}`;
}

function formatIndonesianDateLong(isoDate?: unknown): string {
  if (!isoDate) return '-';
  let rawStr = '';
  if (typeof isoDate === 'string') {
    rawStr = isoDate.trim();
  } else if (isoDate instanceof Date) {
    rawStr = Number.isNaN(isoDate.getTime()) ? '' : isoDate.toISOString().slice(0, 10);
  } else if (typeof isoDate === 'object' && isoDate !== null) {
    const ts = isoDate as { toDate?: () => Date; seconds?: number };
    if (typeof ts.toDate === 'function') {
      try {
        rawStr = ts.toDate().toISOString().slice(0, 10);
      } catch {
        rawStr = '';
      }
    } else if (typeof ts.seconds === 'number') {
      rawStr = new Date(ts.seconds * 1000).toISOString().slice(0, 10);
    }
  } else {
    rawStr = String(isoDate);
  }
  if (!rawStr) return '-';
  const parts = rawStr.split('T')[0].split('-');
  if (parts.length !== 3) return rawStr;
  const bulan = [
    'Januari',
    'Februari',
    'Maret',
    'April',
    'Mei',
    'Juni',
    'Juli',
    'Agustus',
    'September',
    'Oktober',
    'November',
    'Desember',
  ];
  const idx = Number(parts[1]) - 1;
  if (idx < 0 || idx > 11) return rawStr;
  return `${Number(parts[2])} ${bulan[idx]} ${parts[0]}`;
}

const GoogleLogoIcon: React.FC<{ className?: string }> = ({ className = 'w-5 h-5' }) => (
  <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
    <path
      fill="#4285F4"
      d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
    />
    <path
      fill="#34A853"
      d="M12 24c3.3 0 6.08-1.09 8.105-2.96l-3.88-3.05c-1.09.73-2.48 1.16-4.225 1.16-3.25 0-6.01-2.19-6.99-5.14H1.01v3.14C3.05 21.2 7.21 24 12 24Z"
    />
    <path
      fill="#FBBC05"
      d="M5.01 14.01c-.25-.73-.39-1.51-.39-2.31s.14-1.58.39-2.31V6.25H1.01A11.98 11.98 0 0 0 0 11.7c0 1.94.46 3.77 1.01 5.45l4-3.14Z"
    />
    <path
      fill="#EA4335"
      d="M12 4.75c1.8 0 3.41.62 4.68 1.83l3.51-3.51C18.07 1.19 15.3 0 12 0 7.21 0 3.05 2.8 1.01 6.25l4 3.14c.98-2.95 3.74-5.14 6.99-5.14Z"
    />
  </svg>
);

const MemberAvatar: React.FC<{
  photoURL?: string;
  name: string;
  sizeClass?: string;
  textClass?: string;
}> = ({ photoURL, name, sizeClass = 'w-9 h-9', textClass = 'text-xs' }) => {
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [photoURL]);

  if (photoURL && !imgFailed) {
    return (
      <img
        src={photoURL}
        alt={name}
        referrerPolicy="no-referrer"
        onError={() => setImgFailed(true)}
        className={`${sizeClass} rounded-full object-cover border border-white/15 shrink-0`}
      />
    );
  }

  return (
    <div
      className={`${sizeClass} rounded-full bg-gradient-to-br from-[#800020] to-[#4C0519] border border-white/20 flex items-center justify-center font-bold text-white shrink-0 ${textClass}`}
    >
      {getInitials(name)}
    </div>
  );
};


export const MemberAppView: React.FC<MemberAppViewProps> = ({
  data,
  firebaseUser,
  authChecking,
  memberProfile,
  profileLoading,
  themeMode,
  pwaInstall,
  initialOpenDownloadModal = false,
  onClearInitialDownloadModal,
  initialIdentifier = '',
  isPreviewMode = false,
  embeddedInAdmin = false,
  previewViewport = 'desktop',
  initialTab = 'beranda',
  initialProfileKey = '',
  initialProfileSubView = 'menu',
  memberAuthToken,
  onMemberAuthenticated,
  onMemberLogout,
  onUpdateMemberAuthAccount,
  onOpenPublicRegistrationForm,
  authUser,
  onUpdateAuthAccount,
  onToggleTheme,
  onProfileSaved,
  onRegisterMemberAnggota,
  onUpdateAnggota,
  onAddPesertaAgenda,
  onAddBerita,
  onAddPartisipanKarier,
  onUpdatePartisipanKarier,
  onMarkPesertaIzin,
  onUpdateIuranAnggota,
  onAddPeminjamanInventaris,
  onCheckInByCode,
  onPreviewQrScan,
  onExitToAdminLogin,
  onNotify,
}) => {
  const [memberTheme, setMemberTheme] = useState<'light' | 'dark'>(() => {
    try {
      const saved = localStorage.getItem('sipram_member_theme');
      if (saved === 'dark' || saved === 'light') return saved;
    } catch {
      // ignore storage errors
    }
    return themeMode === 'dark' ? 'dark' : 'light';
  });
  const [loginThemeOverride, setLoginThemeOverride] = useState<'light' | 'dark' | null>(null);
  const isLight = memberTheme === 'light';
  const toggleMemberTheme = () => {
    setMemberTheme((prev) => {
      const next = prev === 'light' ? 'dark' : 'light';
      try {
        localStorage.setItem('sipram_member_theme', next);
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };
  const memberAppAktif = data.pengaturanAgenda.memberAppAktif !== false;
  const memberAgendaSelfRegister = data.pengaturanAgenda.memberAgendaSelfRegister !== false;
  const memberAppPengumuman = (data.pengaturanAgenda.memberAppPengumuman || '').trim();
  const memberAppName = (data.pengaturanAgenda.memberAppName || '').trim() || 'SIPRAM';
  const memberAppTagline =
    (data.pengaturanAgenda.memberAppTagline || '').trim() || 'Aplikasi Anggota Gerakan Pramuka';
  const memberAppLogoUrl = (data.pengaturanAgenda.memberAppLogoUrl || '').trim();
  const memberLoginTitle =
    (data.pengaturanAgenda.memberLoginTitle || '').trim() || 'Masuk Aplikasi Anggota';
  const memberLoginSubtitle =
    (data.pengaturanAgenda.memberLoginSubtitle || '').trim() ||
    'Masukkan username/email dan kata sandi akun anggota Anda.';
  const memberLoginBannerText = (data.pengaturanAgenda.memberLoginBannerText || '').trim();
  const rawMemberLoginFooter = (data.pengaturanAgenda.memberLoginFooter || '').trim();
  const memberLoginFooter =
    !rawMemberLoginFooter ||
    rawMemberLoginFooter === '© 2026 Anamsel Creative Studio. All rights reserved.' ||
    rawMemberLoginFooter === '©2027 Anamsel Creative Studio, All right reserved'
      ? '©2026 SIPRAM DKR Selaawi, All Right Reserved'
      : rawMemberLoginFooter;
  const configuredLoginTheme = data.pengaturanAgenda.memberLoginTheme;
  const memberLoginTheme: 'dark' | 'light' =
    loginThemeOverride ??
    (configuredLoginTheme === 'light'
      ? 'light'
      : configuredLoginTheme === 'dark'
        ? 'dark'
        : isLight
          ? 'light'
          : 'dark');
  const memberAllowCredentialLogin = data.pengaturanAgenda.memberAllowCredentialLogin !== false;
  const memberAllowGoogleLogin = data.pengaturanAgenda.memberAllowGoogleLogin !== false;
  const memberShowRegisterButton = data.pengaturanAgenda.memberShowRegisterButton !== false;
  const memberShowDownloadButton = data.pengaturanAgenda.memberShowDownloadButton !== false;
  const memberMaintenanceMessage =
    (data.pengaturanAgenda.memberMaintenanceMessage || '').trim() ||
    `Akses aplikasi anggota sementara dinonaktifkan oleh pengurus ${data.pengaturanAgenda.namaGugusDepan}. Silakan coba lagi nanti atau hubungi admin.`;
  const [activeTab, setActiveTab] = useState<MemberTabId>(initialTab);
  const [googleAuthLoading, setGoogleAuthLoading] = useState(false);
  const [credIdentifier, setCredIdentifier] = useState(initialIdentifier);
  const [credPassword, setCredPassword] = useState('');
  const [showCredPassword, setShowCredPassword] = useState(false);
  const [credAuthLoading, setCredAuthLoading] = useState(false);
  const [authError, setAuthError] = useState('');
  const [isDownloadModalOpen, setIsDownloadModalOpen] = useState(initialOpenDownloadModal);
  const [downloadInitialPlatform, setDownloadInitialPlatform] = useState<InstallPlatform | null>(null);
  const [isAboutModalOpen, setIsAboutModalOpen] = useState(false);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    if (initialIdentifier) {
      setCredIdentifier(initialIdentifier);
    }
  }, [initialIdentifier]);

  useEffect(() => {
    if (initialOpenDownloadModal) {
      setIsDownloadModalOpen(true);
    }
  }, [initialOpenDownloadModal]);

  // Onboarding / Profile edit form state
  const [nama, setNama] = useState('');
  const [noTelepon, setNoTelepon] = useState('');
  const [gender, setGender] = useState<GenderCode>('Pa');
  const [golongan, setGolongan] = useState<'Siaga' | 'Penggalang' | 'Penegak' | 'Pandega'>(
    'Penegak'
  );
  const [tingkatan, setTingkatan] = useState<'Calon' | 'Bantara' | 'Laksana' | 'Garuda' | '-'>(
    'Calon'
  );
  const [ambalan, setAmbalan] = useState('');
  const [pangkalan, setPangkalan] = useState('');
  const [nta, setNta] = useState('');
  const [alamatLengkap, setAlamatLengkap] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);
  const [isEditingProfile, setIsEditingProfile] = useState(false);

  // Beranda (News) state
  const [newsSearch, setNewsSearch] = useState('');
  const [newsCategory, setNewsCategory] = useState<'Semua' | BeritaKategori>('Semua');
  const [selectedArticle, setSelectedArticle] = useState<BeritaItem | null>(null);
  const [articleReturnTab, setArticleReturnTab] = useState<'beranda' | 'notifikasi'>('beranda');

  // Agenda state
  const [agendaSearch, setAgendaSearch] = useState('');
  const [agendaStatusFilter, setAgendaStatusFilter] = useState<'Semua' | Agenda['status']>('Semua');
  const [agendaLevelFilter, setAgendaLevelFilter] = useState<'Semua' | 'Kwartir' | 'Ambalan'>('Semua');
  const [agendaSelectedDate, setAgendaSelectedDate] = useState<string | null>(null);
  const [showAgendaCalendar, setShowAgendaCalendar] = useState(true);
  const [agendaReminderIds, setAgendaReminderIds] = useState<number[]>(() =>
    loadAgendaReminders()
  );
  const [highlightedAgendaId, setHighlightedAgendaId] = useState<number | null>(null);
  const agendaCardRefs = useRef<Record<number, HTMLElement | null>>({});
  const [selectedTicketModal, setSelectedTicketModal] = useState<{
    agenda: Agenda;
    peserta: PesertaAgenda;
  } | null>(null);

  // Notifikasi & Pengingat H-1 state
  const [seenAgendaIds, setSeenAgendaIds] = useState<number[]>(() => loadSeenAgendaIds());
  const [seenAnnouncement, setSeenAnnouncement] = useState<string>(() => loadSeenAnnouncement());
  const [notifPrefs, setNotifPrefs] = useState<MemberNotificationPrefs>(() =>
    loadNotificationPrefs()
  );
  const [browserNotifPerm, setBrowserNotifPerm] = useState<NotificationPermission | 'unsupported'>(
    () => getBrowserNotificationPermission()
  );
  const [memberPengajuanList, setMemberPengajuanList] = useState<PengajuanAnggotaItem[]>([]);

  // Pengajuan Izin Agenda Modal state
  const [izinModalAgenda, setIzinModalAgenda] = useState<Agenda | null>(null);
  const [izinKategori, setIzinKategori] = useState('Sakit');
  const [izinAlasan, setIzinAlasan] = useState('');
  const [submittingIzin, setSubmittingIzin] = useState(false);

  // Leaderboard search/sort state
  const [leaderboardSearch, setLeaderboardSearch] = useState('');
  const [leaderboardSort, setLeaderboardSort] = useState<'total' | 'app' | 'streak' | 'checkin'>(
    'total'
  );

  // Profil / KTA / Pengaturan & Live Preview Accounts state
  const [memberAccounts, setMemberAccounts] = useState<MemberAccountProfile[]>([]);
  const [accountsLoading, setAccountsLoading] = useState(false);
  const [selectedPreviewKey, setSelectedPreviewKey] = useState<string>(initialProfileKey);
  const [profileSubView, setProfileSubView] =
    useState<MemberProfileSubView>(initialProfileSubView);
  const [settingsScreen, setSettingsScreen] = useState<
    'root' | 'account-hub' | 'personal-info' | 'security'
  >('root');
  const [accountSearch, setAccountSearch] = useState('');
  const [copiedNta, setCopiedNta] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [downloadingKta, setDownloadingKta] = useState(false);
  const [uploadingProfilePhoto, setUploadingProfilePhoto] = useState(false);
  const [settingsUsername, setSettingsUsername] = useState(authUser?.username ?? '');
  const [settingsMemberName, setSettingsMemberName] = useState(memberProfile?.nama ?? '');
  const [settingsCurrentPassword, setSettingsCurrentPassword] = useState('');
  const [settingsNewPassword, setSettingsNewPassword] = useState('');
  const [settingsConfirmPassword, setSettingsConfirmPassword] = useState('');
  const [showSettingsPasswords, setShowSettingsPasswords] = useState(false);
  const [savingAuthSettings, setSavingAuthSettings] = useState(false);
  const [isQrScannerOpen, setIsQrScannerOpen] = useState(false);
  const [isKtaQrModalOpen, setIsKtaQrModalOpen] = useState(false);
  const [downloadingCertId, setDownloadingCertId] = useState<number | null>(null);
  const [offlineVaultSavedAt, setOfflineVaultSavedAt] = useState<string | null>(null);
  const [isOfflineDevice, setIsOfflineDevice] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? !navigator.onLine : false
  );
  const [selectedPublicMember, setSelectedPublicMember] =
    useState<PublicMemberProfileTarget | null>(null);

  // Biometric (Fingerprint / Face ID) state
  const [biometricCap, setBiometricCap] = useState<BiometricCapability | null>(null);
  const [biometricPref, setBiometricPref] = useState<BiometricPreference | null>(() =>
    loadBiometricPreference()
  );
  const [biometricBusy, setBiometricBusy] = useState(false);
  const [biometricLocked, setBiometricLocked] = useState(false);
  const lastHiddenAtRef = useRef<number | null>(null);

  useEffect(() => {
    let active = true;
    void getBiometricCapability().then((cap) => {
      if (active) setBiometricCap(cap);
    });
    return () => {
      active = false;
    };
  }, []);

  // Auto-lock when returning to app from background if enabled
  useEffect(() => {
    if (isPreviewMode || !biometricPref?.enabled || !biometricPref.autoLockEnabled) return;
    if (!memberProfile && !firebaseUser) return;

    const handleVisibility = () => {
      if (document.visibilityState === 'hidden') {
        lastHiddenAtRef.current = Date.now();
      } else if (document.visibilityState === 'visible') {
        const hiddenAt = lastHiddenAtRef.current;
        if (!hiddenAt) return;
        const elapsedMs = Date.now() - hiddenAt;
        const thresholdMs = (biometricPref.autoLockMinutes ?? 5) * 60 * 1000;
        if (elapsedMs >= thresholdMs) {
          setBiometricLocked(true);
        }
        lastHiddenAtRef.current = null;
      }
    };

    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, [isPreviewMode, biometricPref, memberProfile, firebaseUser]);
  const ktaCardRef = useRef<HTMLDivElement | null>(null);
  const profileTopRef = useRef<HTMLDivElement | null>(null);
  const mainScrollRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    document.documentElement.setAttribute('data-member-active-theme', memberTheme);
    return () => {
      document.documentElement.removeAttribute('data-member-active-theme');
    };
  }, [memberTheme]);

  useEffect(() => {
    const handleOnline = () => setIsOfflineDevice(false);
    const handleOffline = () => setIsOfflineDevice(true);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  useEffect(() => {
    if (initialProfileKey) {
      setSelectedPreviewKey(initialProfileKey);
    }
  }, [initialProfileKey]);

  useEffect(() => {
    setProfileSubView(initialProfileSubView);
  }, [initialProfileSubView]);

  useEffect(() => {
    if (profileSubView !== 'pengaturan') {
      setSettingsScreen('root');
    }
  }, [profileSubView]);

  useEffect(() => {
    setSettingsUsername(authUser?.username ?? memberProfile?.username ?? '');
  }, [authUser?.username, memberProfile?.username]);

  useEffect(() => {
    if (memberProfile?.nama) {
      setSettingsMemberName(memberProfile.nama);
    }
  }, [memberProfile?.nama]);

  const dailyVisitTriggeredRef = useRef<string>('');

  // Real-time subscription to registered member accounts (for preview & live leaderboard)
  useEffect(() => {
    if (!isPreviewMode && !memberProfile) {
      setMemberAccounts([]);
      setAccountsLoading(false);
      return;
    }
    setAccountsLoading(true);
    const unsub = onSnapshot(
      query(collection(db, FIRESTORE_COLLECTIONS.memberAccounts), limit(200)),
      (snap) => {
        const rows = snap.docs
          .map((d) => d.data() as MemberAccountProfile)
          .filter((row): row is MemberAccountProfile => Boolean(row && typeof row === 'object'));
        rows.sort((a, b) =>
          String(b.registeredAt || '').localeCompare(String(a.registeredAt || ''))
        );
        setMemberAccounts(rows);
        setAccountsLoading(false);
      },
      () => {
        setAccountsLoading(false);
      }
    );
    return () => unsub();
  }, [isPreviewMode, Boolean(memberProfile)]);

  // Subscribe to member's live izin/surat/aspirasi status updates
  const activeMemberUidForSub = memberProfile?.uid || '';
  useEffect(() => {
    if (isPreviewMode || !activeMemberUidForSub || activeMemberUidForSub.startsWith('preview-')) {
      setMemberPengajuanList([]);
      return;
    }
    const q = query(
      collection(db, FIRESTORE_COLLECTIONS.pengajuanAnggota),
      where('uid', '==', activeMemberUidForSub),
      limit(25)
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const rows = snap.docs
          .map((d) => ({ ...(d.data() as PengajuanAnggotaItem), id: d.id }))
          .sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
        setMemberPengajuanList(rows);
      },
      () => {
        // Ignore transient offline errors
      }
    );
    return () => unsub();
  }, [isPreviewMode, activeMemberUidForSub]);

  // Daily visit activity points (+10/day + streak bonus)
  useEffect(() => {
    if (isPreviewMode || !memberProfile || memberProfile.uid.startsWith('preview-')) {
      return;
    }
    const todayStr = getLocalTodayDateStr();
    if (memberProfile.lastActiveDate === todayStr) {
      return;
    }
    const guardKey = `${memberProfile.uid}:${todayStr}`;
    if (dailyVisitTriggeredRef.current === guardKey) {
      return;
    }
    dailyVisitTriggeredRef.current = guardKey;

    let cancelled = false;
    void recordDailyMemberVisit(memberProfile)
      .then(({ updated, awardedPoints, nextStreak }) => {
        if (cancelled) return;
        if (awardedPoints > 0) {
          onProfileSaved(updated);
          onNotify(
            `+${awardedPoints} Poin Aktivitas harian${nextStreak >= 3 ? ` (Streak ${nextStreak} hari!)` : ''}!`,
            'success'
          );
        }
      })
      .catch(() => {
        // Silent retry on next session if offline
      });

    return () => {
      cancelled = true;
    };
  }, [isPreviewMode, memberProfile?.uid, memberProfile?.lastActiveDate]);

  const organisasiOptions = useMemo(() => {
    const names = (data.organisasi || [])
      .map((o) => String(o?.nama || '').trim())
      .filter((val, idx, arr) => Boolean(val) && arr.indexOf(val) === idx);
    return names.length > 0
      ? names
      : ['Ambalan Pangeran Diponegoro', 'Ambalan Cut Nyak Dien', 'Dewan Kerja Ranting'];
  }, [data.organisasi]);

  const matchedAnggotaByUser = useMemo(() => {
    const emailLower = String(firebaseUser?.email || memberProfile?.email || '').trim().toLowerCase();
    const ntaUpper = String(memberProfile?.nta || '').trim().toUpperCase();
    return (
      (data.anggota || []).find(
        (a) =>
          Boolean(a) &&
          ((memberProfile?.anggotaId && a.id === memberProfile.anggotaId) ||
            (ntaUpper && String(a.nta || '').trim().toUpperCase() === ntaUpper) ||
            (emailLower && String(a.email || '').trim().toLowerCase() === emailLower))
      ) || null
    );
  }, [data.anggota, firebaseUser?.email, memberProfile]);

  const isGuestPreview = isPreviewMode && !memberProfile;

  // Profile picker identical to KelolaAplikasiView so edits in Kelola Aplikasi reflect live
  const profilePickerOptions = useMemo(() => {
    const options: Array<{ key: string; label: string; sublabel: string }> = [];
    for (const acc of memberAccounts) {
      options.push({
        key: `acc:${acc.uid}`,
        label: acc.nama,
        sublabel:
          acc.authProvider === 'credentials'
            ? acc.username
              ? `@${acc.username} · Akun Anggota`
              : `${acc.nta || 'Anggota'} · Akun Terdaftar`
            : acc.nta
              ? `${acc.nta} · Akun Google`
              : `Akun Google · ${acc.email}`,
      });
    }
    const linkedAnggotaIds = new Set(
      memberAccounts.map((acc) => acc.anggotaId).filter((id): id is number => typeof id === 'number')
    );
    const linkedNtas = new Set(
      memberAccounts.map((acc) => (acc.nta || '').trim().toLowerCase()).filter(Boolean)
    );
    for (const ang of data.anggota || []) {
      if (!ang) continue;
      const angNtaLower = String(ang.nta || '').trim().toLowerCase();
      if (
        linkedAnggotaIds.has(ang.id) ||
        (angNtaLower && linkedNtas.has(angNtaLower))
      ) {
        continue;
      }
      options.push({
        key: `ang:${ang.id}`,
        label: ang.nama || 'Anggota',
        sublabel: `${ang.nta || 'Tanpa NTA'} · ${ang.ambalan || '-'}`,
      });
    }
    return options;
  }, [memberAccounts, data.anggota]);

  const filteredProfilePickerOptions = useMemo(() => {
    const q = accountSearch.trim().toLowerCase();
    if (!q) return profilePickerOptions;
    return profilePickerOptions.filter(
      (opt) =>
        String(opt.label || '').toLowerCase().includes(q) ||
        String(opt.sublabel || '').toLowerCase().includes(q)
    );
  }, [profilePickerOptions, accountSearch]);

  const resolvedPreviewSelection = useMemo(() => {
    if (!isGuestPreview) {
      return {
        activeKey: '',
        account: null as MemberAccountProfile | null,
        anggotaRecord: null as Anggota | null,
      };
    }

    const activePool =
      filteredProfilePickerOptions.length > 0 ? filteredProfilePickerOptions : profilePickerOptions;
    let activeKey = selectedPreviewKey;
    if (!activeKey || !activePool.some((opt) => opt.key === activeKey)) {
      activeKey = activePool[0]?.key || '';
    }

    let account: MemberAccountProfile | null = null;
    let anggotaRecord: Anggota | null = null;

    if (activeKey.startsWith('acc:')) {
      const uid = activeKey.slice(4);
      account = memberAccounts.find((a) => a.uid === uid) ?? null;
      if (account) {
        const accNtaLower = String(account.nta || '').trim().toLowerCase();
        const accEmailLower = String(account.email || '').trim().toLowerCase();
        const accNamaLower = String(account.nama || '').trim().toLowerCase();
        anggotaRecord =
          (account.anggotaId !== undefined
            ? (data.anggota || []).find((a) => a.id === account!.anggotaId)
            : undefined) ||
          (accNtaLower
            ? (data.anggota || []).find(
                (a) => String(a.nta || '').trim().toLowerCase() === accNtaLower
              )
            : undefined) ||
          (accEmailLower
            ? (data.anggota || []).find(
                (a) => String(a.email || '').trim().toLowerCase() === accEmailLower
              )
            : undefined) ||
          (accNamaLower
            ? (data.anggota || []).find(
                (a) => String(a.nama || '').trim().toLowerCase() === accNamaLower
              )
            : undefined) ||
          null;
      }
    } else if (activeKey.startsWith('ang:')) {
      const id = Number(activeKey.slice(4));
      anggotaRecord = (data.anggota || []).find((a) => a.id === id) ?? null;
      if (anggotaRecord) {
        const angNtaLower = String(anggotaRecord.nta || '').trim().toLowerCase();
        account =
          memberAccounts.find(
            (acc) =>
              acc.anggotaId === anggotaRecord!.id ||
              (Boolean(angNtaLower) &&
                String(acc.nta || '').trim().toLowerCase() === angNtaLower)
          ) ?? null;
      }
    }

    return {
      activeKey,
      account,
      anggotaRecord,
    };
  }, [
    isGuestPreview,
    filteredProfilePickerOptions,
    profilePickerOptions,
    selectedPreviewKey,
    memberAccounts,
    data.anggota,
  ]);

  const effectiveProfile: MemberAccountProfile | null = useMemo(() => {
    if (memberProfile) return memberProfile;
    if (!isPreviewMode) return null;

    const previewAccount = resolvedPreviewSelection.account;
    const previewAnggota = resolvedPreviewSelection.anggotaRecord;

    if (previewAccount) {
      return {
        ...previewAccount,
        photoURL: previewAccount.photoURL || previewAnggota?.foto,
        noTelepon: previewAccount.noTelepon || previewAnggota?.noTelepon,
        alamatLengkap: previewAccount.alamatLengkap || previewAnggota?.alamatLengkap,
        ambalan:
          previewAccount.ambalan ||
          previewAnggota?.ambalan ||
          data.pengaturanAgenda.namaGugusDepan,
        pangkalan:
          previewAccount.pangkalan ||
          previewAnggota?.pangkalan ||
          data.pengaturanAgenda.namaGugusDepan,
        authProvider: 'google',
      };
    }

    if (previewAnggota) {
      return {
        uid: `preview-ang-${previewAnggota.id}`,
        email: previewAnggota.email || 'anggota@pramuka.id',
        nama: previewAnggota.nama,
        photoURL: previewAnggota.foto,
        noTelepon: previewAnggota.noTelepon,
        gender: previewAnggota.gender,
        golongan: previewAnggota.golongan,
        tingkatan: previewAnggota.tingkatan,
        ambalan: previewAnggota.ambalan || data.pengaturanAgenda.namaGugusDepan,
        pangkalan: previewAnggota.pangkalan || data.pengaturanAgenda.namaGugusDepan,
        nta: previewAnggota.nta,
        alamatLengkap: previewAnggota.alamatLengkap,
        anggotaId: previewAnggota.id,
        registeredAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        authProvider: 'google',
      };
    }

    return {
      uid: 'preview-anggota',
      email: 'pratinjau.anggota@sipram.id',
      nama: 'Contoh Anggota Pramuka',
      noTelepon: '-',
      gender: 'Pa',
      golongan: 'Penegak',
      tingkatan: 'Bantara',
      ambalan: organisasiOptions[0],
      pangkalan: data.pengaturanAgenda.namaGugusDepan,
      nta: '09.01.000.000001',
      alamatLengkap: 'Pratinjau tampilan anggota (tanpa login)',
      registeredAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      authProvider: 'google',
    };
  }, [
    memberProfile,
    isPreviewMode,
    resolvedPreviewSelection.account,
    resolvedPreviewSelection.anggotaRecord,
    organisasiOptions,
    data.pengaturanAgenda.namaGugusDepan,
  ]);

  const effectiveMatchedAnggota = matchedAnggotaByUser ?? resolvedPreviewSelection.anggotaRecord;

  const memberAgendaViewer = useMemo<AgendaViewerContext>(() => {
    if (memberProfile) {
      if (memberProfile.accountRole === 'ambalan') {
        return {
          role: 'organization',
          orgNames: [memberProfile.ambalan],
          isMember: true,
        };
      }
      const isVerifiedMember = matchedAnggotaByUser
        ? matchedAnggotaByUser.verifikasiStatus !== 'Menunggu'
        : Boolean(
            (memberProfile.nta && memberProfile.nta !== '-' && memberProfile.nta.trim() !== '') ||
              memberProfile.authProvider === 'credentials' ||
              memberProfile.anggotaId
          );
      return {
        role: 'member',
        orgNames: [
          matchedAnggotaByUser?.ambalan || memberProfile.ambalan,
          matchedAnggotaByUser?.ambacana,
        ],
        isMember: isVerifiedMember,
      };
    }

    if (isGuestPreview) {
      const previewAnggota = resolvedPreviewSelection.anggotaRecord;
      const previewAcc = resolvedPreviewSelection.account;
      if (previewAnggota || previewAcc) {
        if (previewAcc?.accountRole === 'ambalan') {
          return {
            role: 'organization',
            orgNames: [previewAcc.ambalan],
            isMember: true,
          };
        }
        const isPreviewVerifiedMember = previewAnggota
          ? previewAnggota.verifikasiStatus !== 'Menunggu'
          : Boolean(
              previewAcc &&
                ((previewAcc.nta && previewAcc.nta !== '-' && previewAcc.nta.trim() !== '') ||
                  previewAcc.authProvider === 'credentials' ||
                  previewAcc.anggotaId)
            );
        return {
          role: 'member',
          orgNames: [previewAnggota?.ambalan || previewAcc?.ambalan, previewAnggota?.ambacana],
          isMember: isPreviewVerifiedMember,
        };
      }
    }

    return {
      role: 'public',
      orgNames: [],
      isMember: false,
    };
  }, [memberProfile, matchedAnggotaByUser, isGuestPreview, resolvedPreviewSelection]);

  const visibleAgendas = useMemo(
    () => (data.agenda || []).filter((ev) => Boolean(ev) && canViewAgenda(ev, memberAgendaViewer)),
    [data.agenda, memberAgendaViewer]
  );

  // Auto H-1 / Hari-H local push notification dispatch when enabled (scoped to visible agendas)
  useEffect(() => {
    if (
      isPreviewMode ||
      !memberProfile ||
      !notifPrefs.pushEnabled ||
      !notifPrefs.agendaH1 ||
      browserNotifPerm !== 'granted'
    ) {
      return;
    }
    const registeredAgendaNames = new Set(
      (data.pesertaAgenda || [])
        .filter((p) => {
          const sameNta =
            memberProfile.nta &&
            String(p?.nta || '').trim().toUpperCase() ===
              String(memberProfile.nta).trim().toUpperCase();
          const sameName =
            memberProfile.nama &&
            String(p?.nama || '').trim().toLowerCase() ===
              String(memberProfile.nama).trim().toLowerCase();
          return sameNta || sameName;
        })
        .map((p) => String(p?.acara || '').trim().toLowerCase())
    );

    for (const ev of visibleAgendas) {
      if (!ev || ev.status === 'Selesai') continue;
      const cd = getDaysUntilAgenda(ev.tanggal);
      if (!cd || (cd.days !== 0 && cd.days !== 1)) continue;
      const isInterested =
        agendaReminderIds.includes(ev.id) ||
        registeredAgendaNames.has(String(ev.nama || '').trim().toLowerCase());
      if (!isInterested) continue;

      const dedupeKey = `agenda-${ev.id}-${cd.days}`;
      if (hasSentPushKeyToday(dedupeKey)) continue;
      markPushKeySentToday(dedupeKey);
      const whenLabel = cd.days === 0 ? 'Hari Ini' : 'Besok (H-1)';
      void triggerLocalPushNotification(
        `Pengingat Agenda ${whenLabel}`,
        `${ev.nama} · ${ev.waktu || ''} di ${ev.lokasi}`,
        `sipram-agenda-${ev.id}`
      );
    }
  }, [
    isPreviewMode,
    memberProfile,
    notifPrefs.pushEnabled,
    notifPrefs.agendaH1,
    browserNotifPerm,
    visibleAgendas,
    data.pesertaAgenda,
    agendaReminderIds,
  ]);

  // Pre-fill onboarding / edit form when Google user or saved profile loads
  useEffect(() => {
    if (memberProfile) {
      setNama(memberProfile.nama || firebaseUser?.displayName || '');
      setNoTelepon(memberProfile.noTelepon || matchedAnggotaByUser?.noTelepon || '');
      setGender(memberProfile.gender || matchedAnggotaByUser?.gender || 'Pa');
      setGolongan(memberProfile.golongan || matchedAnggotaByUser?.golongan || 'Penegak');
      setTingkatan(memberProfile.tingkatan || matchedAnggotaByUser?.tingkatan || 'Calon');
      setAmbalan(memberProfile.ambalan || matchedAnggotaByUser?.ambalan || organisasiOptions[0]);
      setPangkalan(
        memberProfile.pangkalan ||
          matchedAnggotaByUser?.pangkalan ||
          data.pengaturanAgenda.namaGugusDepan
      );
      setNta(memberProfile.nta || matchedAnggotaByUser?.nta || '');
      setAlamatLengkap(memberProfile.alamatLengkap || matchedAnggotaByUser?.alamatLengkap || '');
    } else if (firebaseUser) {
      setNama(matchedAnggotaByUser?.nama || firebaseUser.displayName || '');
      setNoTelepon(matchedAnggotaByUser?.noTelepon || '');
      setGender(matchedAnggotaByUser?.gender || 'Pa');
      setGolongan(matchedAnggotaByUser?.golongan || 'Penegak');
      setTingkatan(matchedAnggotaByUser?.tingkatan || 'Calon');
      setAmbalan(matchedAnggotaByUser?.ambalan || organisasiOptions[0]);
      setPangkalan(matchedAnggotaByUser?.pangkalan || data.pengaturanAgenda.namaGugusDepan);
      setNta(matchedAnggotaByUser?.nta || '');
      setAlamatLengkap(matchedAnggotaByUser?.alamatLengkap || '');
    }
  }, [
    memberProfile,
    firebaseUser,
    matchedAnggotaByUser,
    organisasiOptions,
    data.pengaturanAgenda.namaGugusDepan,
  ]);

  const newsItems = useMemo(() => {
    const rawBerita = Array.isArray(data.berita) ? data.berita.filter(Boolean) : [];
    const source = rawBerita.length > 0 ? rawBerita : INITIAL_SEED_DATA.berita;
    return [...source].sort((a, b) => {
      if (Boolean(a?.unggulan) !== Boolean(b?.unggulan)) {
        return a?.unggulan ? -1 : 1;
      }
      return (
        String(b?.tanggal || '').localeCompare(String(a?.tanggal || '')) ||
        Number(b?.id ?? 0) - Number(a?.id ?? 0)
      );
    });
  }, [data.berita]);

  const filteredNews = useMemo(() => {
    const q = newsSearch.trim().toLowerCase();
    return newsItems.filter((item) => {
      if (!item) return false;
      const catMatch = newsCategory === 'Semua' || item.kategori === newsCategory;
      const textMatch =
        !q ||
        String(item.judul || '').toLowerCase().includes(q) ||
        String(item.ringkasan || '').toLowerCase().includes(q) ||
        String(item.penulis || '').toLowerCase().includes(q);
      return catMatch && textMatch;
    });
  }, [newsItems, newsCategory, newsSearch]);

  const pengumumanFeed = useMemo(
    () => newsItems.filter((item) => item && item.kategori === 'Pengumuman'),
    [newsItems]
  );

  const filteredAgendas = useMemo(() => {
    const q = agendaSearch.trim().toLowerCase();
    return visibleAgendas.filter((ev) => {
      if (!ev) return false;
      const statusOk = agendaStatusFilter === 'Semua' || ev.status === agendaStatusFilter;
      const levelOk =
        agendaLevelFilter === 'Semua' || resolveAgendaLevel(ev) === agendaLevelFilter;
      let dateOk = true;
      if (agendaSelectedDate) {
        const d = new Date(ev.tanggal);
        const key = Number.isNaN(d.getTime())
          ? ''
          : `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
              d.getDate()
            ).padStart(2, '0')}`;
        dateOk = key === agendaSelectedDate;
      }
      const textOk =
        !q ||
        String(ev.nama || '').toLowerCase().includes(q) ||
        String(ev.lokasi || '').toLowerCase().includes(q) ||
        String(ev.kode || '').toLowerCase().includes(q);
      return statusOk && levelOk && dateOk && textOk;
    });
  }, [visibleAgendas, agendaSearch, agendaStatusFilter, agendaLevelFilter, agendaSelectedDate]);

  const openAgendaItems = useMemo(
    () =>
      visibleAgendas
        .filter((ev) => ev.status !== 'Selesai')
        .sort((a, b) => Number(b.id ?? 0) - Number(a.id ?? 0)),
    [visibleAgendas]
  );

  const unreadAgendaCount = useMemo(
    () => openAgendaItems.filter((ev) => !seenAgendaIds.includes(ev.id)).length,
    [openAgendaItems, seenAgendaIds]
  );

  const leaderboardEntries = useMemo(
    () => buildMemberLeaderboard(memberAccounts, data),
    [memberAccounts, data]
  );

  const ambalanLeaderboard = useMemo(
    () => buildAmbalanLeaderboard(memberAccounts, data),
    [memberAccounts, data]
  );

  const filteredLeaderboard = useMemo(() => {
    const q = leaderboardSearch.trim().toLowerCase();
    const list = leaderboardEntries.filter((entry) => {
      const textMatch =
        !q ||
        String(entry.account?.nama || '').toLowerCase().includes(q) ||
        String(entry.account?.nta || '').toLowerCase().includes(q) ||
        String(entry.account?.ambalan || '').toLowerCase().includes(q) ||
        String(entry.account?.email || '').toLowerCase().includes(q);
      return textMatch;
    });
    if (leaderboardSort === 'total') return list;
    return [...list].sort((a, b) => {
      if (leaderboardSort === 'app') {
        return b.appPoints - a.appPoints || b.totalPoints - a.totalPoints;
      }
      if (leaderboardSort === 'streak') {
        return b.streak - a.streak || b.totalPoints - a.totalPoints;
      }
      return b.checkInPoints - a.checkInPoints || b.totalPoints - a.totalPoints;
    });
  }, [leaderboardEntries, leaderboardSearch, leaderboardSort]);

  const activeActivityEntryMemo = useMemo(() => {
    if (!effectiveProfile) return null;
    const matched = leaderboardEntries.find((entry) => entry.uid === effectiveProfile.uid);
    if (matched) return matched;
    return {
      ...computeMemberLeaderboardEntry(effectiveProfile, data),
      rank: leaderboardEntries.length > 0 ? leaderboardEntries.length + 1 : 1,
    };
  }, [leaderboardEntries, effectiveProfile, data]);

  const pesertaAgendaCountMap = useMemo(() => {
    const map = new Map<string, number>();
    for (const p of data.pesertaAgenda || []) {
      if (!p) continue;
      const ntaKey = String(p.nta || '').trim().toLowerCase();
      const nameKey = String(p.nama || '').trim().toLowerCase();
      if (ntaKey && ntaKey !== '-' && ntaKey !== 'calon-anggota') {
        map.set(`nta:${ntaKey}`, (map.get(`nta:${ntaKey}`) ?? 0) + 1);
      }
      if (nameKey) {
        map.set(`name:${nameKey}`, (map.get(`name:${nameKey}`) ?? 0) + 1);
      }
    }
    return map;
  }, [data.pesertaAgenda]);

  const directoryMembers = useMemo<PublicMemberProfileTarget[]>(() => {
    const result: PublicMemberProfileTarget[] = [];
    const seenAnggotaIds = new Set<number>();
    const seenNtas = new Set<string>();
    const seenNames = new Set<string>();
    const pengurusList = Array.isArray(data.pengurus) ? data.pengurus : [];
    const karierList = Array.isArray(data.partisipanKarier) ? data.partisipanKarier : [];
    const diklatList = Array.isArray(data.diklat) ? data.diklat : [];
    const anggotaList = Array.isArray(data.anggota) ? data.anggota : [];
    const lbByUid = new Map(leaderboardEntries.map((e) => [e.uid, e]));
    const fallbackAmb = data.pengaturanAgenda.namaGugusDepan;
    const selfUid = effectiveProfile?.uid;
    const selfNta = effectiveProfile?.nta;

    for (const acc of memberAccounts) {
      if (!acc || acc.accountRole === 'ambalan') continue;
      const normNta = String(acc.nta || '').trim().toLowerCase();
      const normName = String(acc.nama || '').trim().toLowerCase();
      const hasValidNta = Boolean(normNta && normNta !== '-' && normNta !== 'calon-anggota');
      const matchedAnggota = anggotaList.find(
        (a) =>
          Boolean(a) &&
          ((acc.anggotaId && a.id === acc.anggotaId) ||
            (hasValidNta && String(a.nta || '').trim().toLowerCase() === normNta) ||
            (normName && String(a.nama || '').trim().toLowerCase() === normName))
      );
      if (matchedAnggota) seenAnggotaIds.add(matchedAnggota.id);
      if (hasValidNta) seenNtas.add(normNta);
      if (normName) seenNames.add(normName);

      result.push(
        buildPublicMemberTarget({
          key: `acc:${acc.uid}`,
          account: acc,
          anggota: matchedAnggota,
          pengurusList,
          karierList,
          diklatList,
          pesertaAgendaCountMap,
          leaderboardEntry: lbByUid.get(acc.uid),
          fallbackAmbalan: fallbackAmb,
          selfUid,
          selfNta,
        })
      );
    }

    for (const ang of anggotaList) {
      if (!ang || seenAnggotaIds.has(ang.id)) continue;
      const normNta = String(ang.nta || '').trim().toLowerCase();
      const normName = String(ang.nama || '').trim().toLowerCase();
      const hasValidNta = Boolean(normNta && normNta !== '-' && normNta !== 'calon-anggota');
      if (hasValidNta && seenNtas.has(normNta)) continue;
      if (!hasValidNta && normName && seenNames.has(normName)) continue;
      if (hasValidNta) seenNtas.add(normNta);
      if (normName) seenNames.add(normName);

      result.push(
        buildPublicMemberTarget({
          key: `ang:${ang.id}`,
          anggota: ang,
          pengurusList,
          karierList,
          diklatList,
          pesertaAgendaCountMap,
          fallbackAmbalan: fallbackAmb,
          selfUid,
          selfNta,
        })
      );
    }

    return result.sort((a, b) => {
      const ptsA = a.leaderboardEntry?.totalPoints ?? 0;
      const ptsB = b.leaderboardEntry?.totalPoints ?? 0;
      if (Boolean(a.hasAppAccount) !== Boolean(b.hasAppAccount)) {
        return a.hasAppAccount ? -1 : 1;
      }
      if (ptsB !== ptsA) return ptsB - ptsA;
      return a.nama.localeCompare(b.nama, 'id-ID');
    });
  }, [
    memberAccounts,
    data.anggota,
    data.pengurus,
    data.partisipanKarier,
    data.diklat,
    data.pengaturanAgenda.namaGugusDepan,
    leaderboardEntries,
    pesertaAgendaCountMap,
    effectiveProfile?.uid,
    effectiveProfile?.nta,
  ]);

  // Keep offline vault synced unconditionally above all early return gates (Rules of Hooks)
  useEffect(() => {
    if (isGuestPreview || !effectiveProfile) return;

    const vaultDisplayNta =
      effectiveProfile.nta || effectiveMatchedAnggota?.nta || 'CALON-ANGGOTA';
    const vaultDisplayAnggota: Anggota = effectiveMatchedAnggota
      ? {
          ...effectiveMatchedAnggota,
          foto:
            effectiveMatchedAnggota.foto ||
            effectiveProfile.photoURL ||
            firebaseUser?.photoURL ||
            undefined,
          email: effectiveMatchedAnggota.email || effectiveProfile.email,
          noTelepon: effectiveMatchedAnggota.noTelepon || effectiveProfile.noTelepon,
          alamatLengkap: effectiveMatchedAnggota.alamatLengkap || effectiveProfile.alamatLengkap,
          nama: effectiveProfile.nama || effectiveMatchedAnggota.nama || 'Anggota Pramuka',
          nta: effectiveProfile.nta || effectiveMatchedAnggota.nta || '-',
          gender: effectiveProfile.gender || effectiveMatchedAnggota.gender,
          golongan: effectiveProfile.golongan || effectiveMatchedAnggota.golongan,
          tingkatan: effectiveProfile.tingkatan || effectiveMatchedAnggota.tingkatan,
          ambalan: effectiveProfile.ambalan || effectiveMatchedAnggota.ambalan,
          pangkalan: effectiveProfile.pangkalan || effectiveMatchedAnggota.pangkalan,
        }
      : {
          id: effectiveProfile.anggotaId ?? -1,
          nta: effectiveProfile.nta || '-',
          nama: effectiveProfile.nama || 'Anggota Pramuka',
          gender: effectiveProfile.gender || 'Pa',
          golongan: effectiveProfile.golongan || 'Penegak',
          tingkatan: effectiveProfile.tingkatan || 'Calon',
          ambalan: effectiveProfile.ambalan || data.pengaturanAgenda.namaGugusDepan,
          pangkalan: effectiveProfile.pangkalan || data.pengaturanAgenda.namaGugusDepan,
          status: 'Aktif',
          noTelepon: effectiveProfile.noTelepon,
          email: effectiveProfile.email,
          alamatLengkap: effectiveProfile.alamatLengkap,
          foto: effectiveProfile.photoURL || firebaseUser?.photoURL || undefined,
        };

    const normVaultNta = String(vaultDisplayAnggota.nta || '').trim().toLowerCase();
    const normVaultName = String(vaultDisplayAnggota.nama || '').trim().toLowerCase();
    const hasVaultNta = Boolean(
      normVaultNta && normVaultNta !== '-' && normVaultNta !== 'calon-anggota'
    );
    const vaultAgendaHistory = hasVaultNta
      ? (data.pesertaAgenda || []).filter(
          (a) => String(a.nta || '').trim().toLowerCase() === normVaultNta
        )
      : (data.pesertaAgenda || []).filter(
          (a) => String(a.nama || '').trim().toLowerCase() === normVaultName
        );

    const myTickets: Array<{ agenda: Agenda; peserta: PesertaAgenda }> = [];
    for (const p of vaultAgendaHistory) {
      const pAcara = String(p.acara || '').trim().toLowerCase();
      const ev = visibleAgendas.find(
        (a) => String(a.nama || '').trim().toLowerCase() === pAcara
      );
      if (ev) myTickets.push({ agenda: ev, peserta: p });
    }
    const existing = loadMemberOfflineVault(effectiveProfile.uid);
    if (existing?.savedAt) {
      setOfflineVaultSavedAt(existing.savedAt);
    }
    const nowIso = new Date().toISOString();
    const ok = saveMemberOfflineVault({
      savedAt: nowIso,
      uid: effectiveProfile.uid,
      gugusDepan: data.pengaturanAgenda.namaGugusDepan,
      templateKartu: data.pengaturanAgenda.templateKartu,
      anggota: {
        id: vaultDisplayAnggota.id,
        nta: vaultDisplayNta,
        nama: vaultDisplayAnggota.nama,
        gender: vaultDisplayAnggota.gender,
        golongan: vaultDisplayAnggota.golongan,
        tingkatan: vaultDisplayAnggota.tingkatan,
        ambalan: vaultDisplayAnggota.ambalan,
        pangkalan: vaultDisplayAnggota.pangkalan,
        status: vaultDisplayAnggota.status,
        foto: vaultDisplayAnggota.foto,
        ktaFotoAdjust: vaultDisplayAnggota.ktaFotoAdjust,
      },
      tickets: myTickets,
    });
    if (ok) setOfflineVaultSavedAt(nowIso);
  }, [
    isGuestPreview,
    effectiveProfile,
    effectiveMatchedAnggota,
    firebaseUser?.photoURL,
    data.pengaturanAgenda.namaGugusDepan,
    data.pengaturanAgenda.templateKartu,
    data.pesertaAgenda,
    visibleAgendas,
  ]);

  // Sync ?berita=<id> URL param when reading a dedicated news page outside embedded admin preview
  useEffect(() => {
    if (embeddedInAdmin || isPreviewMode || typeof window === 'undefined') return;

    const applyArticleFromLocation = () => {
      const params = new URLSearchParams(window.location.search);
      const beritaParam = params.get('berita');
      if (!beritaParam) {
        setSelectedArticle(null);
        return;
      }
      const targetId = Number(beritaParam);
      if (!Number.isFinite(targetId)) return;
      const found = newsItems.find((item) => item.id === targetId);
      if (found) {
        setSelectedArticle(found);
      }
    };

    applyArticleFromLocation();
    window.addEventListener('popstate', applyArticleFromLocation);
    return () => {
      window.removeEventListener('popstate', applyArticleFromLocation);
    };
  }, [embeddedInAdmin, isPreviewMode, newsItems]);

  const hasUnreadAnnouncement = Boolean(
    memberAppPengumuman && memberAppPengumuman !== seenAnnouncement
  );

  const totalUnreadNotifCount = unreadAgendaCount + (hasUnreadAnnouncement ? 1 : 0);

  const handleFocusAgenda = (agendaId: number) => {
    if (!seenAgendaIds.includes(agendaId)) {
      const next = Array.from(new Set([...seenAgendaIds, agendaId]));
      setSeenAgendaIds(next);
      saveSeenAgendaIds(next);
    }
    setAgendaSearch('');
    setAgendaStatusFilter('Semua');
    setSelectedArticle(null);
    setActiveTab('agenda');
    setHighlightedAgendaId(agendaId);
    window.setTimeout(() => {
      agendaCardRefs.current[agendaId]?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 120);
    window.setTimeout(() => {
      setHighlightedAgendaId((curr) => (curr === agendaId ? null : curr));
    }, 3400);
  };

  const handleMarkAllNotifRead = () => {
    const nextIds = Array.from(new Set([...seenAgendaIds, ...openAgendaItems.map((ev) => ev.id)]));
    setSeenAgendaIds(nextIds);
    saveSeenAgendaIds(nextIds);
    if (memberAppPengumuman) {
      setSeenAnnouncement(memberAppPengumuman);
      saveSeenAnnouncement(memberAppPengumuman);
    }
    onNotify('Semua notifikasi ditandai sudah dibaca.', 'success');
  };

  const handleGoogleSignIn = async () => {
    setAuthError('');
    setGoogleAuthLoading(true);
    try {
      try {
        localStorage.setItem('sipramuka_portal_mode', 'member');
      } catch {
        // Ignore storage errors
      }
      const result = await signInWithPopup(auth, googleProvider);
      if (result.user) {
        onNotify(
          `Terhubung dengan akun Google ${result.user.email || result.user.displayName || ''}.`,
          'success'
        );
      }
    } catch (err) {
      const mapped = mapFirebaseAuthError(err);
      setAuthError(mapped);
      onNotify(mapped, 'error');
    } finally {
      setGoogleAuthLoading(false);
    }
  };

  const handleMemberCredentialSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    const cleanId = credIdentifier.trim().toLowerCase();
    if (!cleanId || !credPassword) {
      setAuthError('Username/email dan kata sandi wajib diisi.');
      return;
    }

    setCredAuthLoading(true);
    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 15_000);
    try {
      const res = await fetch('/api/auth/member-login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier: cleanId, password: credPassword }),
        signal: controller.signal,
      });
      const json = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        token?: string;
        username?: string;
        memberProfile?: MemberAccountProfile;
        error?: string;
      };

      if (!res.ok || !json.token || !json.memberProfile) {
        const msg = json.error || 'Username/email atau password default anggota tidak sesuai.';
        setAuthError(msg);
        onNotify(msg, 'error');
        return;
      }

      setCredPassword('');
      onMemberAuthenticated?.({
        token: json.token,
        username: json.username || json.memberProfile.username || cleanId,
        memberProfile: json.memberProfile,
      });
      onNotify(`Selamat datang kembali, ${json.memberProfile.nama}!`, 'success');
    } catch (err) {
      const isTimeout = err instanceof DOMException && err.name === 'AbortError';
      const msg = isTimeout
        ? 'Waktu verifikasi habis. Periksa koneksi internet Anda lalu coba kembali.'
        : 'Koneksi ke server terputus. Coba beberapa saat lagi.';
      setAuthError(msg);
      onNotify(msg, 'error');
    } finally {
      window.clearTimeout(timeoutId);
      setCredAuthLoading(false);
    }
  };

  const handleMemberSignOut = async () => {
    try {
      setBiometricLocked(false);
      if (firebaseUser) {
        console.warn('MemberApp: signOut triggered - technical reason: manual_member_logout');
        await signOut(auth);
      }
      await onMemberLogout?.();
      setIsEditingProfile(false);
      setActiveTab('beranda');
      onNotify('Anda telah keluar dari akun anggota.', 'info');
    } catch {
      onNotify('Gagal keluar dari sesi akun.', 'error');
    }
  };

  const handleBiometricQuickSignIn = async () => {
    setAuthError('');
    setBiometricBusy(true);
    try {
      const res = await verifyBiometricServerLogin(biometricPref);
      if (!res.ok || !res.token || !res.user) {
        const msg = res.message || 'Masuk dengan Sidik Jari / Face ID belum berhasil.';
        setAuthError(msg);
        onNotify(msg, 'error');
        return;
      }
      const nextPref = loadBiometricPreference();
      if (nextPref) setBiometricPref(nextPref);
      onMemberAuthenticated?.({
        token: res.token,
        username: res.user.username || biometricPref?.username || '',
        memberProfile: res.user as unknown as MemberAccountProfile,
      });
      onNotify(
        `Selamat datang kembali, ${(res.user.nama as string) || (res.user.namaLengkap as string) || biometricPref?.displayName || 'Anggota'}!`,
        'success'
      );
    } finally {
      setBiometricBusy(false);
    }
  };

  const handleEnrollBiometric = async () => {
    if (!effectiveProfile) return;
    setBiometricBusy(true);
    try {
      const common = {
        uid: effectiveProfile.uid,
        username: effectiveProfile.username || effectiveProfile.email || effectiveProfile.nama,
        identifier: effectiveProfile.username || effectiveProfile.email || effectiveProfile.nta || '',
        displayName: effectiveProfile.nama,
        autoLockEnabled: true,
        autoLockMinutes: biometricPref?.autoLockMinutes ?? 5,
      };
      const result = memberAuthToken
        ? await enrollBiometricServer({
            memberAuthToken,
            ...common,
          })
        : await enrollBiometricDeviceLock(common);

      if (!result.ok || !result.preference) {
        onNotify(result.message, 'error');
        return;
      }
      setBiometricPref(result.preference);
      onNotify(result.message, 'success');
    } finally {
      setBiometricBusy(false);
    }
  };

  const handleTestBiometric = async () => {
    setBiometricBusy(true);
    try {
      const result = await verifyLocalDeviceBiometric(biometricPref);
      if (!result.ok) {
        onNotify(result.message, 'error');
        return;
      }
      const nextPref = loadBiometricPreference();
      if (nextPref) setBiometricPref(nextPref);
      onNotify(result.message, 'success');
    } finally {
      setBiometricBusy(false);
    }
  };

  const handleDisableBiometric = async () => {
    setBiometricBusy(true);
    try {
      await revokeBiometricCredential(memberAuthToken ?? undefined);
      setBiometricPref(null);
      setBiometricLocked(false);
      onNotify('Akses Sidik Jari / Face ID dinonaktifkan di perangkat ini.', 'info');
    } finally {
      setBiometricBusy(false);
    }
  };

  const handleToggleAutoLock = (enabled: boolean) => {
    const next = updateBiometricPreference({ autoLockEnabled: enabled });
    if (next) {
      setBiometricPref(next);
      onNotify(
        enabled
          ? 'Kunci otomatis biometrik diaktifkan.'
          : 'Kunci otomatis biometrik dinonaktifkan.',
        'info'
      );
    }
  };

  const handleChangeAutoLockMinutes = (minutes: number) => {
    const next = updateBiometricPreference({ autoLockMinutes: minutes });
    if (next) setBiometricPref(next);
  };

  const handleUnlockBiometric = async () => {
    setBiometricBusy(true);
    try {
      const result = await verifyLocalDeviceBiometric(biometricPref);
      if (!result.ok) {
        onNotify(result.message, 'error');
        return;
      }
      const nextPref = loadBiometricPreference();
      if (nextPref) setBiometricPref(nextPref);
      setBiometricLocked(false);
    } finally {
      setBiometricBusy(false);
    }
  };

  const handleSaveOnboardingOrProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser && !memberProfile) return;

    const cleanNama = nama.trim();
    if (!cleanNama) {
      onNotify('Nama lengkap wajib diisi.', 'error');
      return;
    }

    setSavingProfile(true);
    try {
      const nowIso = new Date().toISOString();
      let resolvedAnggotaId = memberProfile?.anggotaId ?? matchedAnggotaByUser?.id;
      let resolvedNta = nta.trim() || matchedAnggotaByUser?.nta || '';

      if (resolvedAnggotaId) {
        onUpdateAnggota(resolvedAnggotaId, {
          nama: cleanNama,
          gender,
          golongan,
          tingkatan,
          ambalan: ambalan.trim() || organisasiOptions[0],
          pangkalan: pangkalan.trim() || data.pengaturanAgenda.namaGugusDepan,
          noTelepon: noTelepon.trim() || undefined,
          alamatLengkap: alamatLengkap.trim() || undefined,
          email: firebaseUser?.email || memberProfile?.email || undefined,
          ...(resolvedNta ? { nta: resolvedNta } : {}),
        });
      } else {
        const created = await onRegisterMemberAnggota({
          nta: resolvedNta,
          nama: cleanNama,
          gender,
          golongan,
          tingkatan,
          ambalan: ambalan.trim() || organisasiOptions[0],
          pangkalan: pangkalan.trim() || data.pengaturanAgenda.namaGugusDepan,
          status: 'Aktif',
          noTelepon: noTelepon.trim() || undefined,
          alamatLengkap: alamatLengkap.trim() || undefined,
          email: firebaseUser?.email || memberProfile?.email || '',
          foto: firebaseUser?.photoURL || memberProfile?.photoURL || undefined,
        });
        if (!created.ok || !created.anggota) {
          onNotify(created.error || 'Gagal menyimpan pendaftaran anggota.', 'error');
          setSavingProfile(false);
          return;
        }
        resolvedAnggotaId = created.anggota.id;
        resolvedNta = created.anggota.nta;
      }

      const baseNextProfile: MemberAccountProfile = {
        ...(memberProfile ?? {}),
        uid: firebaseUser?.uid || memberProfile!.uid,
        ...(memberProfile?.username ? { username: memberProfile.username } : {}),
        email: firebaseUser?.email || memberProfile?.email || '',
        nama: cleanNama,
        photoURL: memberProfile?.photoURL ?? firebaseUser?.photoURL ?? undefined,
        nta: resolvedNta || undefined,
        anggotaId: resolvedAnggotaId,
        gender,
        golongan,
        tingkatan,
        ambalan: ambalan.trim() || organisasiOptions[0],
        pangkalan: pangkalan.trim() || data.pengaturanAgenda.namaGugusDepan,
        noTelepon: noTelepon.trim() || undefined,
        alamatLengkap: alamatLengkap.trim() || undefined,
        registeredAt: memberProfile?.registeredAt || nowIso,
        updatedAt: nowIso,
        authProvider:
          memberProfile?.authProvider || (firebaseUser ? 'google' : 'credentials'),
      };

      let awardedCompleteBonus = 0;
      let nextProfile = baseNextProfile;
      if (isMemberProfileComplete(baseNextProfile) && !baseNextProfile.profileCompletedRewarded) {
        awardedCompleteBonus = ACTIVITY_POINT_RULES.COMPLETE_PROFILE;
        const completeEntry: MemberActivityLogEntry = {
          id: `complete_profile-${Date.now()}`,
          type: 'complete_profile',
          label: 'Melengkapi seluruh data profil anggota',
          points: awardedCompleteBonus,
          timestamp: nowIso,
        };
        nextProfile = {
          ...baseNextProfile,
          activityPoints: Math.max(0, Number(baseNextProfile.activityPoints ?? 0)) + awardedCompleteBonus,
          profileCompletedRewarded: true,
          lastActiveAt: nowIso,
          recentActivities: [completeEntry, ...(baseNextProfile.recentActivities || [])].slice(
            0,
            MAX_RECENT_ACTIVITIES
          ),
        };
      }

      await saveMemberAccount(nextProfile);
      onProfileSaved(nextProfile);
      setIsEditingProfile(false);
      onNotify(
        awardedCompleteBonus > 0
          ? `Profil lengkap! Anda mendapat +${awardedCompleteBonus} Poin Aktivitas.`
          : memberProfile
            ? 'Profil anggota berhasil diperbarui.'
            : 'Pendaftaran anggota dengan Google selesai! Selamat datang di SIPRAM.',
        'success'
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal menyimpan profil ke Cloud Firestore.';
      onNotify(msg, 'error');
    } finally {
      setSavingProfile(false);
    }
  };

  const offlineVaultSnapshot = useMemo(
    () => (isGuestPreview ? null : loadMemberOfflineVault(effectiveProfile?.uid)),
    [isGuestPreview, effectiveProfile?.uid, offlineVaultSavedAt]
  );

  const findMemberTicketForAgenda = (ev: Agenda): PesertaAgenda | undefined => {
    if (!effectiveProfile || isGuestPreview) return undefined;
    const memberNta = String(effectiveProfile.nta || '').trim().toUpperCase();
    const memberName = String(effectiveProfile.nama || '').trim().toLowerCase();
    const agendaNameLower = String(ev.nama || '').trim().toLowerCase();

    const liveTicket = (data.pesertaAgenda || []).find((p) => {
      if (!p) return false;
      const pAcara = String(p.acara || '').trim().toLowerCase();
      const sameEvent =
        pAcara === agendaNameLower ||
        agendaNameLower.includes(pAcara) ||
        pAcara.includes(agendaNameLower);
      if (!sameEvent) return false;
      const sameNta = Boolean(memberNta && String(p.nta || '').trim().toUpperCase() === memberNta);
      const sameName = Boolean(memberName && String(p.nama || '').trim().toLowerCase() === memberName);
      return sameNta || sameName;
    });
    if (liveTicket) return liveTicket;

    if (offlineVaultSnapshot?.tickets?.length) {
      const offlineHit = offlineVaultSnapshot.tickets.find((t) => {
        const pAcara = String(t.peserta?.acara || t.agenda?.nama || '').trim().toLowerCase();
        return (
          pAcara === agendaNameLower ||
          agendaNameLower.includes(pAcara) ||
          pAcara.includes(agendaNameLower)
        );
      });
      return offlineHit?.peserta;
    }
    return undefined;
  };

  const handleRegisterToAgenda = (ev: Agenda) => {
    if (isGuestPreview) {
      onNotify(
        'Mode pratinjau tanpa login — anggota yang masuk dapat langsung mendaftar ke agenda ini.',
        'info'
      );
      return;
    }
    if (!effectiveProfile) return;
    if (!canViewAgenda(ev, memberAgendaViewer)) {
      onNotify('Agenda ini bersifat internal dan tidak tersedia untuk akun Anda.', 'error');
      return;
    }
    const existing = findMemberTicketForAgenda(ev);
    if (existing) {
      setSelectedTicketModal({ agenda: ev, peserta: existing });
      return;
    }
    if (!memberAgendaSelfRegister) {
      onNotify('Pendaftaran mandiri kegiatan sedang ditutup oleh pengurus.', 'info');
      return;
    }
    if (ev.pendaftaranDitutup) {
      onNotify('Pendaftaran untuk kegiatan ini sedang ditutup oleh penyelenggara.', 'info');
      return;
    }
    if (ev.status === 'Selesai') {
      onNotify('Pendaftaran untuk kegiatan ini sudah selesai.', 'info');
      return;
    }
    if (ev.terdaftar >= ev.kuota) {
      onNotify('Kuota peserta untuk agenda ini sudah penuh.', 'error');
      return;
    }

    const memberNta =
      String(effectiveProfile.nta || '').trim() ||
      `MBR-${String(effectiveProfile.uid || 'MBR').slice(0, 6).toUpperCase()}`;
    onAddPesertaAgenda({
      nama: effectiveProfile.nama,
      nta: memberNta,
      acara: ev.nama,
      sangga: effectiveProfile.ambalan || data.pengaturanAgenda.namaGugusDepan,
    });

    if (!isGuestPreview && memberProfile && !memberProfile.uid.startsWith('preview-')) {
      const level = resolveAgendaLevel(ev);
      const isAmbalanLvl = level === 'Ambalan';
      const pts = isAmbalanLvl
        ? ACTIVITY_POINT_RULES.AGENDA_AMBALAN_JOIN
        : ACTIVITY_POINT_RULES.AGENDA_KWARTIR_JOIN;
      void recordMemberActivity(memberProfile, {
        type: isAmbalanLvl ? 'kegiatan_ambalan' : 'kegiatan_kwartir',
        category: isAmbalanLvl ? 'ambalan' : 'kwartir',
        label: `Daftar agenda Tk. ${level}: ${ev.nama}`,
        points: pts,
        refId: String(ev.id),
      })
        .then(({ updated, awardedPoints }) => {
          if (awardedPoints > 0) {
            onProfileSaved(updated);
            onNotify(`+${awardedPoints} Poin Tingkat ${level} untuk pendaftaran agenda!`, 'success');
          }
        })
        .catch(() => {
          // Non-blocking point sync
        });
    }
  };

  const handleSubmitAgendaIzin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!izinModalAgenda || !effectiveProfile) return;
    if (isGuestPreview) {
      onNotify('Mode pratinjau tidak dapat mengirim pengajuan izin.', 'info');
      return;
    }
    if (!izinAlasan.trim()) {
      onNotify('Tuliskan keterangan alasan izin Anda.', 'error');
      return;
    }
    setSubmittingIzin(true);
    const id = `izin-${izinModalAgenda.id}-${Date.now()}`;
    const noteText = `${izinKategori}: ${izinAlasan.trim()}`;
    const payload: PengajuanAnggotaItem = {
      id,
      uid: effectiveProfile.uid,
      nama: effectiveProfile.nama,
      nta: effectiveProfile.nta || '-',
      ambalan:
        effectiveProfile.ambalan ||
        izinModalAgenda.ambalanPenyelenggara ||
        data.pengaturanAgenda.namaGugusDepan,
      jenis: 'izin',
      kategori: izinKategori,
      judul: `Izin Tidak Hadir · ${izinModalAgenda.nama}`,
      agendaNama: izinModalAgenda.nama,
      tanggalMulai: izinModalAgenda.tanggal,
      isi: izinAlasan.trim(),
      status: 'Menunggu',
      createdAt: new Date().toISOString(),
    };
    try {
      await setDoc(doc(db, FIRESTORE_COLLECTIONS.pengajuanAnggota, id), payload);
      onMarkPesertaIzin?.({
        acara: izinModalAgenda.nama,
        nama: effectiveProfile.nama,
        nta: effectiveProfile.nta || '-',
        sangga: effectiveProfile.ambalan || data.pengaturanAgenda.namaGugusDepan,
        keteranganIzin: noteText,
      });
      setIzinModalAgenda(null);
      setIzinAlasan('');
      onNotify(`Izin untuk "${izinModalAgenda.nama}" terkirim ke pengurus.`, 'success');
    } catch {
      onNotify('Gagal mengirim izin. Periksa koneksi internet Anda.', 'error');
    } finally {
      setSubmittingIzin(false);
    }
  };

  const handlePublishAmbalanBerita = async (payload: Omit<BeritaItem, 'id'>) => {
    if (isGuestPreview) {
      onNotify('Mode pratinjau tidak dapat menerbitkan berita baru.', 'info');
      return;
    }
    if (!onAddBerita) {
      onNotify('Fitur publikasi berita belum tersedia saat ini.', 'error');
      return;
    }
    const cleanAmbalan = (
      activeProfile.ambalan ||
      payload.ambalan ||
      data.pengaturanAgenda.namaGugusDepan
    ).trim();
    const enrichedPayload: Omit<BeritaItem, 'id'> = {
      ...payload,
      sumber: 'Ambalan',
      ambalan: cleanAmbalan,
      pangkalan: activeProfile.pangkalan || payload.pangkalan,
      penulis: payload.penulis || cleanAmbalan,
      authorUid: memberProfile?.uid || activeProfile.uid,
    };
    onAddBerita(enrichedPayload);

    if (memberProfile && !memberProfile.uid.startsWith('preview-')) {
      try {
        const { updated, awardedPoints } = await recordAmbalanBeritaPublish(
          memberProfile,
          enrichedPayload.judul
        );
        onProfileSaved(updated);
        onNotify(
          `Berita Ambalan terbit! +${awardedPoints} Poin Ambalan ditambahkan untuk ${cleanAmbalan}.`,
          'success'
        );
      } catch {
        onNotify('Berita Ambalan berhasil diterbitkan!', 'success');
      }
    } else {
      onNotify('Berita Ambalan berhasil diterbitkan!', 'success');
    }
  };

  const syncArticleQueryParam = (articleId: number | null, pushHistory = false) => {
    if (embeddedInAdmin || isPreviewMode || typeof window === 'undefined') return;
    try {
      const url = new URL(window.location.href);
      if (articleId !== null) {
        url.searchParams.set('berita', String(articleId));
        if (pushHistory) {
          window.history.pushState({ beritaId: articleId }, '', url.toString());
        } else {
          window.history.replaceState({ beritaId: articleId }, '', url.toString());
        }
      } else if (url.searchParams.has('berita')) {
        url.searchParams.delete('berita');
        window.history.replaceState({}, '', url.toString());
      }
    } catch {
      // Ignore history restrictions
    }
  };

  const handleSelectMemberTab = (tab: MemberTabId) => {
    setSelectedArticle(null);
    syncArticleQueryParam(null);
    setActiveTab(tab);
    mainScrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleCloseArticlePage = () => {
    setSelectedArticle(null);
    syncArticleQueryParam(null);
    setActiveTab(articleReturnTab);
    mainScrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenArticle = (article: BeritaItem) => {
    if (!selectedArticle) {
      setArticleReturnTab(activeTab === 'notifikasi' ? 'notifikasi' : 'beranda');
    }
    setSelectedArticle(article);
    syncArticleQueryParam(article.id, !selectedArticle || selectedArticle.id !== article.id);
    window.requestAnimationFrame(() => {
      mainScrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
    });

    if (
      !isGuestPreview &&
      memberProfile &&
      !memberProfile.uid.startsWith('preview-') &&
      !(memberProfile.readBeritaIds || []).includes(article.id)
    ) {
      void recordMemberActivity(memberProfile, {
        type: 'read_berita',
        label: `Membaca berita: ${article.judul}`,
        points: ACTIVITY_POINT_RULES.READ_BERITA,
        beritaId: article.id,
        refId: String(article.id),
      })
        .then(({ updated, awardedPoints }) => {
          if (awardedPoints > 0) {
            onProfileSaved(updated);
            onNotify(`+${awardedPoints} Poin Aktivitas membaca berita!`, 'success');
          }
        })
        .catch(() => {
          // Non-blocking point sync
        });
    }
  };

  const handleShareArticle = async (article: BeritaItem) => {
    const rewardSharePoints = () => {
      if (
        !isGuestPreview &&
        memberProfile &&
        !memberProfile.uid.startsWith('preview-') &&
        !(memberProfile.sharedBeritaIds || []).includes(article.id)
      ) {
        void recordMemberActivity(memberProfile, {
          type: 'share_berita',
          label: `Membagikan berita: ${article.judul}`,
          points: ACTIVITY_POINT_RULES.SHARE_BERITA,
          beritaId: article.id,
          refId: String(article.id),
        })
          .then(({ updated, awardedPoints }) => {
            if (awardedPoints > 0) {
              onProfileSaved(updated);
              onNotify(`+${awardedPoints} Poin Aktivitas membagikan berita!`, 'success');
            }
          })
          .catch(() => {
            // Non-blocking point sync
          });
      }
    };

    const shareText = `${article.judul}\n${article.ringkasan}`;
    if (navigator.share) {
      try {
        await navigator.share({
          title: article.judul,
          text: article.ringkasan,
          url: window.location.href,
        });
        rewardSharePoints();
        return;
      } catch {
        // Fallback to clipboard
      }
    }
    try {
      await navigator.clipboard.writeText(`${shareText}\n${window.location.href}`);
      onNotify('Ringkasan berita disalin ke clipboard.', 'success');
      rewardSharePoints();
    } catch {
      onNotify('Tidak dapat menyalin tautan berita.', 'error');
    }
  };

  const handleCloseDownloadModal = () => {
    setIsDownloadModalOpen(false);
    setDownloadInitialPlatform(null);
    onClearInitialDownloadModal?.();
  };

  const memberAppDownloadModal = isDownloadModalOpen ? (
    <Suspense fallback={null}>
      <SipramyaAppDownloadModal
        isOpen={isDownloadModalOpen}
        onClose={handleCloseDownloadModal}
        pwaInstall={pwaInstall}
        initialPlatform={downloadInitialPlatform}
        installerUrls={{
          android: data.pengaturanAgenda.downloadUrlAndroidApk,
          windows: data.pengaturanAgenda.downloadUrlWindows,
          macos: data.pengaturanAgenda.downloadUrlMacos,
          ios: data.pengaturanAgenda.downloadUrlIos,
        }}
        onNotify={onNotify}
      />
    </Suspense>
  ) : null;

  // Loading auth / Firestore profile gate (bypassed during admin preview)
  if (!isPreviewMode && (authChecking || profileLoading)) {
    const isLightLoading = memberLoginTheme === 'light';
    return (
      <div
        role="status"
        aria-label={`Memuat ${memberAppName}`}
        className={`relative min-h-screen w-full flex items-center justify-center p-6 overflow-hidden ${
          isLightLoading ? 'member-login-canvas-light' : 'member-login-canvas-dark'
        }`}
      >
        <div
          className="pointer-events-none fixed inset-0 z-0 overflow-hidden backdrop-blur-2xl"
          aria-hidden="true"
        >
          <div className="glass-orb glass-orb-1" />
          <div className="glass-orb glass-orb-2" />
          <div className="glass-orb glass-orb-3" />
        </div>
        <div className="relative z-10 flex items-center justify-center">
          <ShinyAppLogo
            variant="plain"
            logoUrl={memberAppLogoUrl}
            alt={`Logo ${memberAppName}`}
            sizeClass="h-24 sm:h-28 w-auto"
          />
          <span className="sr-only">Memuat...</span>
        </div>
      </div>
    );
  }

  // Gate 0: Maintenance / Non-aktif from Kelola Aplikasi configuration (bypassed during admin preview)
  if (!isPreviewMode && !memberAppAktif) {
    return (
      <div
        className={`relative min-h-screen w-full flex flex-col justify-between p-4 sm:p-6 transition-colors ${
          isLight ? 'member-login-canvas-light' : 'member-login-canvas-dark'
        }`}
      >
        <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden" aria-hidden="true">
          <div className="glass-orb glass-orb-1" />
          <div className="glass-orb glass-orb-2" />
        </div>

        <div className="relative z-10 flex items-center justify-between max-w-5xl w-full mx-auto">
          <button
            type="button"
            onClick={onExitToAdminLogin}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-medium transition-colors cursor-pointer ${
              isLight
                ? 'bg-white/85 border-slate-200 text-slate-700 hover:bg-white hover:text-slate-900'
                : 'bg-[#1C1C1E] border-white/12 hover:border-white/25 text-[#E5E5EA] hover:text-white'
            }`}
          >
            <Shield className={`w-3.5 h-3.5 ${isLight ? 'text-[#9b0923]' : 'text-[#ff455f]'}`} />
            <span>{isPreviewMode ? 'Kembali ke Dashboard' : 'Portal Pengurus'}</span>
          </button>

          <button
            type="button"
            onClick={() => onToggleTheme(isLight ? 'dark' : 'light')}
            className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border text-xs font-medium transition-colors cursor-pointer ${
              isLight
                ? 'bg-white/85 border-slate-200 text-slate-700 hover:bg-white hover:text-slate-900'
                : 'bg-[#1C1C1E] border-white/12 hover:border-white/25 text-[#E5E5EA] hover:text-white'
            }`}
          >
            {isLight ? <Moon className="w-3.5 h-3.5" /> : <Sun className="w-3.5 h-3.5" />}
            <span>{isLight ? 'Mode Gelap' : 'Mode Terang'}</span>
          </button>
        </div>

        <div
          className={`relative z-10 max-w-md w-full mx-auto border rounded-[20px] p-6 sm:p-8 text-center space-y-4 ${
            isLight ? 'glass-login-card-light' : 'glass-login-card-dark'
          }`}
        >
          <div className="mx-auto flex items-center justify-center">
            {memberAppLogoUrl ? (
              <img
                src={memberAppLogoUrl}
                alt={memberAppName}
                className="h-14 w-14 rounded-xl object-contain"
              />
            ) : (
              <AlertCircle className={`w-6 h-6 ${isLight ? 'text-[#9b0923]' : 'text-[#ff455f]'}`} />
            )}
          </div>
          <div className="space-y-1.5">
            <h1 className={`text-lg font-bold ${isLight ? 'text-slate-900' : 'text-white'}`}>
              Aplikasi Anggota Sedang Dinonaktifkan
            </h1>
            <p className={`text-xs leading-relaxed ${isLight ? 'text-slate-600' : 'text-[#AEAEB2]'}`}>
              {memberMaintenanceMessage}
            </p>
          </div>
          {memberAppPengumuman && (
            <div
              className={`rounded-xl border px-4 py-3 text-xs text-left ${
                isLight
                  ? 'bg-slate-50 border-slate-200 text-slate-700'
                  : 'bg-[#2C2C2E] border-white/12 text-[#E5E5EA]'
              }`}
            >
              <div className={`font-semibold mb-1 ${isLight ? 'text-amber-700' : 'text-amber-300'}`}>
                Pesan Pengurus
              </div>
              <p>{memberAppPengumuman}</p>
            </div>
          )}
          <button
            type="button"
            onClick={onExitToAdminLogin}
            className="w-full py-2.5 px-4 rounded-xl bg-[#9b0923] hover:bg-[#b4102e] text-white text-xs font-semibold transition-colors cursor-pointer"
          >
            {isPreviewMode ? 'Kembali ke Kelola Aplikasi' : 'Masuk Portal Pengurus'}
          </button>
        </div>

        <footer
          className={`relative z-10 text-center text-[11px] pb-2 space-y-0.5 ${
            isLight ? 'text-slate-500' : 'text-[#8E8E93]'
          }`}
        >
          <div>{memberLoginFooter}</div>
          <div className="text-[10.5px] opacity-85">Developed by Anamsel Creative Studio</div>
        </footer>
        {memberAppDownloadModal}
      </div>
    );
  }

  // Gate 1: All login flows are handled by the unified LoginView in App.tsx
  if (!isPreviewMode && !memberProfile && (!firebaseUser || Boolean(authUser))) {
    const isLightLogin = memberLoginTheme === 'light';
    return (
      <div
        className={`relative min-h-screen w-full flex items-center justify-center p-6 ${
          isLightLogin ? 'member-login-canvas-light' : 'member-login-canvas-dark'
        }`}
      >
        <div
          className={`relative z-10 max-w-sm w-full rounded-[20px] border p-6 text-center space-y-4 ${
            isLightLogin ? 'glass-login-card-light' : 'glass-login-card-dark'
          }`}
        >
          <p className={`text-sm font-semibold ${isLightLogin ? 'text-slate-700' : 'text-white'}`}>
            Silakan masuk melalui halaman masuk terpadu{' '}
            <span className="font-sipram-brand">SIPRAM</span>.
          </p>
          <button
            type="button"
            onClick={onExitToAdminLogin}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#800020] to-[#4C0519] text-white text-sm font-semibold cursor-pointer"
          >
            <span>Buka Halaman Masuk</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    );
  }

  // Gate 2: Signed in with Google for the first time -> complete member profile (bypassed in admin preview)
  if (!isPreviewMode && !memberProfile && firebaseUser) {
    const onboardingInputClass = isLight
      ? 'w-full px-3.5 py-2.5 rounded-lg border border-slate-200 bg-slate-50 text-slate-900 placeholder:text-slate-400 text-sm focus:outline-none focus:border-[#9b0923] transition-colors'
      : inputClass;
    const onboardingLabelClass = `block text-xs font-medium mb-1.5 ${
      isLight ? 'text-slate-700' : 'text-[#E5E5EA]'
    }`;

    return (
      <div
        className={`relative min-h-screen w-full overflow-y-auto p-4 sm:p-6 transition-colors ${
          isLight ? 'member-login-canvas-light' : 'member-login-canvas-dark'
        }`}
      >
        <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden" aria-hidden="true">
          <div className="glass-orb glass-orb-1" />
          <div className="glass-orb glass-orb-2" />
        </div>

        <div className="relative z-10 max-w-2xl mx-auto my-4 space-y-5">
          <div className="flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={handleMemberSignOut}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-medium transition-colors cursor-pointer ${
                isLight
                  ? 'bg-white/85 border-slate-200 text-slate-700 hover:bg-white hover:text-slate-900'
                  : 'bg-[#1C1C1E] border-white/12 text-[#E5E5EA] hover:text-white'
              }`}
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Ganti Akun Google</span>
            </button>

            <button
              type="button"
              onClick={() => onToggleTheme(isLight ? 'dark' : 'light')}
              className={`inline-flex items-center gap-2 px-3 py-2 rounded-xl border text-xs font-medium transition-colors cursor-pointer ${
                isLight
                  ? 'bg-white/85 border-slate-200 text-slate-700 hover:bg-white hover:text-slate-900'
                  : 'bg-[#1C1C1E] border-white/12 text-[#E5E5EA] hover:text-white'
              }`}
            >
              {isLight ? <Moon className="w-3.5 h-3.5" /> : <Sun className="w-3.5 h-3.5" />}
              <span>{isLight ? 'Mode Gelap' : 'Mode Terang'}</span>
            </button>
          </div>

          <div
            className={`border rounded-[20px] p-6 sm:p-8 space-y-6 ${
              isLight ? 'glass-login-card-light' : 'glass-login-card-dark'
            }`}
          >
            <div
              className={`flex items-center gap-4 border-b pb-5 ${
                isLight ? 'border-slate-200' : 'border-white/10'
              }`}
            >
              <MemberAvatar
                photoURL={firebaseUser.photoURL || undefined}
                name={firebaseUser.displayName || firebaseUser.email || 'Anggota'}
                sizeClass="w-14 h-14"
                textClass="text-base"
              />
              <div className="min-w-0">
                <h1 className={`text-lg sm:text-xl font-bold ${isLight ? 'text-slate-900' : 'text-white'}`}>
                  Lengkapi Pendaftaran Anggota
                </h1>
                <p className={`text-xs truncate mt-0.5 ${isLight ? 'text-slate-500' : 'text-[#AEAEB2]'}`}>
                  Akun Google terverifikasi · {firebaseUser.email}
                </p>
              </div>
            </div>

            <form onSubmit={handleSaveOnboardingOrProfile} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className={onboardingLabelClass}>
                    Nama Lengkap <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={nama}
                    onChange={(e) => setNama(e.target.value)}
                    placeholder="Nama lengkap sesuai KTA"
                    className={onboardingInputClass}
                  />
                </div>

                <div>
                  <label className={onboardingLabelClass}>
                    No. HP / WhatsApp
                  </label>
                  <input
                    type="tel"
                    value={noTelepon}
                    onChange={(e) => setNoTelepon(e.target.value)}
                    placeholder="08xxxxxxxxxx"
                    className={onboardingInputClass}
                  />
                </div>

                <div>
                  <label className={onboardingLabelClass}>
                    Putra / Putri
                  </label>
                  <select
                    value={gender}
                    onChange={(e) => setGender(e.target.value as GenderCode)}
                    className={onboardingInputClass}
                  >
                    <option value="Pa">Putra (Pa)</option>
                    <option value="Pi">Putri (Pi)</option>
                  </select>
                </div>

                <div>
                  <label className={onboardingLabelClass}>
                    Golongan Kepramukaan
                  </label>
                  <select
                    value={golongan}
                    onChange={(e) =>
                      setGolongan(
                        e.target.value as 'Siaga' | 'Penggalang' | 'Penegak' | 'Pandega'
                      )
                    }
                    className={onboardingInputClass}
                  >
                    <option value="Siaga">Siaga</option>
                    <option value="Penggalang">Penggalang</option>
                    <option value="Penegak">Penegak</option>
                    <option value="Pandega">Pandega</option>
                  </select>
                </div>

                <div>
                  <label className={onboardingLabelClass}>
                    Tingkatan SKU
                  </label>
                  <select
                    value={tingkatan}
                    onChange={(e) =>
                      setTingkatan(
                        e.target.value as 'Calon' | 'Bantara' | 'Laksana' | 'Garuda' | '-'
                      )
                    }
                    className={onboardingInputClass}
                  >
                    <option value="Calon">Calon</option>
                    <option value="Bantara">Bantara</option>
                    <option value="Laksana">Laksana</option>
                    <option value="Garuda">Garuda</option>
                    <option value="-">Lainnya / Belum Ada</option>
                  </select>
                </div>

                <div>
                  <label className={onboardingLabelClass}>
                    Ambalan / Satuan
                  </label>
                  <select
                    value={ambalan}
                    onChange={(e) => setAmbalan(e.target.value)}
                    className={onboardingInputClass}
                  >
                    {organisasiOptions.map((orgName) => (
                      <option key={orgName} value={orgName}>
                        {orgName}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className={onboardingLabelClass}>
                    Pangkalan / Sekolah
                  </label>
                  <input
                    type="text"
                    value={pangkalan}
                    onChange={(e) => setPangkalan(e.target.value)}
                    placeholder="Contoh: SMA Negeri 1 Selaawi"
                    className={onboardingInputClass}
                  />
                </div>

                <div>
                  <label className={onboardingLabelClass}>
                    No. Tanda Anggota (NTA) — Opsional
                  </label>
                  <input
                    type="text"
                    value={nta}
                    onChange={(e) => setNta(e.target.value)}
                    placeholder="Kosongkan jika belum punya NTA"
                    className={onboardingInputClass}
                  />
                </div>
              </div>

              <div>
                <label className={onboardingLabelClass}>
                  Alamat Lengkap
                </label>
                <input
                  type="text"
                  value={alamatLengkap}
                  onChange={(e) => setAlamatLengkap(e.target.value)}
                  placeholder="Kp. / Jalan, Desa/Kelurahan, Kecamatan"
                  className={onboardingInputClass}
                />
              </div>

              <div className="pt-2">
                <button
                  type="submit"
                  disabled={savingProfile}
                  className="w-full min-h-[46px] inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#9b0923] hover:bg-[#b4102e] disabled:opacity-60 text-white font-semibold text-sm transition-all cursor-pointer"
                >
                  <UserCheck className="w-4 h-4" />
                  <span>
                    {savingProfile
                      ? 'Menyimpan Pendaftaran...'
                      : 'Selesaikan Pendaftaran & Masuk Aplikasi'}
                  </span>
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>
    );
  }

  // Main Authenticated (or Preview) Member App: Synchronized with KelolaAplikasiView
  if (!effectiveProfile) {
    return null;
  }

  // Biometric Auto-Lock Overlay when returning from background
  if (!isPreviewMode && biometricLocked && biometricPref?.enabled) {
    return (
      <div
        className={`relative min-h-screen w-full flex items-center justify-center p-6 overflow-hidden ${
          isLight ? 'member-login-canvas-light' : 'member-login-canvas-dark'
        }`}
      >
        <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden" aria-hidden="true">
          <div className="glass-orb glass-orb-1" />
          <div className="glass-orb glass-orb-2" />
        </div>
        <div
          className={`relative z-10 w-full max-w-sm rounded-[20px] border p-7 text-center space-y-5 ${
            isLight ? 'glass-login-card-light' : 'glass-login-card-dark'
          }`}
        >
          <div className="flex justify-center">
            <ShinyAppLogo
              variant="tile"
              logoUrl={memberAppLogoUrl}
              alt={memberAppName}
              sizeClass="w-20 h-20"
            />
          </div>
          <div className="space-y-1">
            <h2
              className={`text-lg font-extrabold ${isLight ? 'text-slate-900' : 'text-white'}`}
            >
              Aplikasi Terkunci
            </h2>
            <p className={`text-xs ${isLight ? 'text-slate-500' : 'text-[#AEAEB2]'}`}>
              Verifikasi {biometricCap?.label || 'Sidik Jari / Face ID'} untuk membuka akun{' '}
              <strong className={isLight ? 'text-slate-800' : 'text-white'}>
                {effectiveProfile.nama}
              </strong>
            </p>
          </div>
          <div className="space-y-2.5">
            <button
              type="button"
              disabled={biometricBusy}
              onClick={() => void handleUnlockBiometric()}
              className="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-[#800020] to-[#4C0519] hover:from-[#9B1234] hover:to-[#630922] disabled:opacity-60 text-white text-sm font-bold inline-flex items-center justify-center gap-2 shadow-md cursor-pointer"
            >
              <Fingerprint className="w-5 h-5" />
              <span>
                {biometricBusy
                  ? 'Memverifikasi...'
                  : `Buka dengan ${biometricCap?.shortLabel || 'Biometrik'}`}
              </span>
            </button>
            <button
              type="button"
              onClick={() => void handleMemberSignOut()}
              className={`w-full py-2.5 px-4 rounded-xl border text-xs font-semibold cursor-pointer ${
                isLight
                  ? 'border-slate-200 text-slate-600 hover:bg-slate-50'
                  : 'border-white/15 text-[#AEAEB2] hover:bg-white/5'
              }`}
            >
              Ganti Akun / Keluar
            </button>
          </div>
        </div>
      </div>
    );
  }
  const activeProfile = effectiveProfile;
  const displayNta = activeProfile.nta || effectiveMatchedAnggota?.nta || 'CALON-ANGGOTA';
  const ktaQrValue = buildKtaQrUrl(displayNta);
  const memberAppUrl =
    typeof window !== 'undefined' ? `${window.location.origin}/?app=anggota` : '/?app=anggota';

  const offlineAnggotaFallback = isOfflineDevice ? offlineVaultSnapshot?.anggota : undefined;
  const displayAnggota: Anggota = effectiveMatchedAnggota
    ? {
        ...effectiveMatchedAnggota,
        foto:
          effectiveMatchedAnggota.foto ||
          activeProfile.photoURL ||
          firebaseUser?.photoURL ||
          offlineAnggotaFallback?.foto ||
          undefined,
        email: effectiveMatchedAnggota.email || activeProfile.email,
        noTelepon: effectiveMatchedAnggota.noTelepon || activeProfile.noTelepon,
        alamatLengkap: effectiveMatchedAnggota.alamatLengkap || activeProfile.alamatLengkap,
        nama: activeProfile.nama || effectiveMatchedAnggota.nama || 'Anggota Pramuka',
        nta: activeProfile.nta || effectiveMatchedAnggota.nta || '-',
        gender: effectiveProfile.gender || effectiveMatchedAnggota.gender,
        golongan: effectiveProfile.golongan || effectiveMatchedAnggota.golongan,
        tingkatan: effectiveProfile.tingkatan || effectiveMatchedAnggota.tingkatan,
        ambalan: activeProfile.ambalan || effectiveMatchedAnggota.ambalan,
        pangkalan: activeProfile.pangkalan || effectiveMatchedAnggota.pangkalan,
      }
    : {
        id: activeProfile.anggotaId ?? offlineAnggotaFallback?.id ?? -1,
        nta: activeProfile.nta || offlineAnggotaFallback?.nta || '-',
        nama: activeProfile.nama || offlineAnggotaFallback?.nama || 'Anggota Pramuka',
        gender: activeProfile.gender || offlineAnggotaFallback?.gender || 'Pa',
        golongan: activeProfile.golongan || offlineAnggotaFallback?.golongan || 'Penegak',
        tingkatan: activeProfile.tingkatan || offlineAnggotaFallback?.tingkatan || 'Calon',
        ambalan:
          activeProfile.ambalan ||
          offlineAnggotaFallback?.ambalan ||
          data.pengaturanAgenda.namaGugusDepan,
        pangkalan:
          activeProfile.pangkalan ||
          offlineAnggotaFallback?.pangkalan ||
          data.pengaturanAgenda.namaGugusDepan,
        status: offlineAnggotaFallback?.status || 'Aktif',
        noTelepon: activeProfile.noTelepon,
        email: activeProfile.email,
        alamatLengkap: activeProfile.alamatLengkap,
        foto:
          activeProfile.photoURL ||
          firebaseUser?.photoURL ||
          offlineAnggotaFallback?.foto ||
          undefined,
        ktaFotoAdjust: offlineAnggotaFallback?.ktaFotoAdjust,
      };

  const normDisplayNta = String(displayAnggota.nta || '').trim().toLowerCase();
  const normDisplayName = String(displayAnggota.nama || '').trim().toLowerCase();
  const hasValidNta = Boolean(normDisplayNta && normDisplayNta !== '-' && normDisplayNta !== 'calon-anggota');

  const matchedPengurus = hasValidNta
    ? (data.pengurus || []).find(
        (p) => Boolean(p) && String(p.nta || '').trim().toLowerCase() === normDisplayNta
      )
    : undefined;
  const matchedKarier = (data.partisipanKarier || []).filter(
    (k) =>
      Boolean(k) &&
      (hasValidNta
        ? String(k.nta || '').trim().toLowerCase() === normDisplayNta
        : Boolean(normDisplayName && String(k.nama || '').trim().toLowerCase() === normDisplayName))
  );
  const matchedDiklat = (data.diklat || []).filter(
    (d) =>
      Boolean(d) &&
      (hasValidNta
        ? String(d.nta || '').trim().toLowerCase() === normDisplayNta
        : Boolean(
            normDisplayName &&
              String(d.namaPeserta || '').trim().toLowerCase() === normDisplayName
          ))
  );
  const matchedIuran = (data.iuranAnggota || []).filter(
    (ir) =>
      Boolean(ir) &&
      (hasValidNta
        ? String(ir.nta || '').trim().toLowerCase() === normDisplayNta
        : Boolean(
            normDisplayName &&
              String(ir.namaAnggota || '').trim().toLowerCase() === normDisplayName
          ))
  );
  const unpaidIuranCount = matchedIuran.filter((ir) => ir.status === 'Belum Lunas').length;

  const liveAgendaHistory = hasValidNta
    ? (data.pesertaAgenda || []).filter(
        (a) => Boolean(a) && String(a.nta || '').trim().toLowerCase() === normDisplayNta
      )
    : (data.pesertaAgenda || []).filter(
        (a) =>
          Boolean(a) &&
          Boolean(normDisplayName && String(a.nama || '').trim().toLowerCase() === normDisplayName)
      );
  const matchedAgendaHistory =
    liveAgendaHistory.length > 0
      ? liveAgendaHistory
      : (offlineVaultSnapshot?.tickets || []).map((t) => t.peserta);

  const displayAmbalanTrimmed = String(displayAnggota.ambalan || '').trim();
  const displayAmbalanLower = displayAmbalanTrimmed.toLowerCase();
  const matchedOrgObj = displayAmbalanTrimmed
    ? (data.organisasi || []).find((o) => {
        if (!o) return false;
        const orgLower = String(o.nama || '').toLowerCase();
        return Boolean(
          orgLower &&
            (orgLower.includes(displayAmbalanLower) || displayAmbalanLower.includes(orgLower))
        );
      })
    : undefined;
  const matchedOrgLogo = matchedOrgObj?.logo;

  const ktaOrganisasi = displayAmbalanTrimmed
    ? /^ambalan\b/i.test(displayAmbalanTrimmed)
      ? displayAmbalanTrimmed
      : `Ambalan ${displayAmbalanTrimmed}`
    : data.pengaturanAgenda.namaGugusDepan;
  const fullAddressDisplay =
    displayAnggota.alamatLengkap ||
    [
      displayAnggota.kelurahan,
      displayAnggota.kecamatan,
      displayAnggota.kabupaten,
      displayAnggota.provinsi,
    ]
      .filter(Boolean)
      .join(', ') ||
    '-';
  const profilePhotoSrc =
    activeProfile.photoURL || firebaseUser?.photoURL || displayAnggota.foto || undefined;

  const activeActivityEntry = activeActivityEntryMemo ?? {
    ...computeMemberLeaderboardEntry(activeProfile, data),
    rank: leaderboardEntries.length > 0 ? leaderboardEntries.length + 1 : 1,
  };

  const handleCopyProfileNta = async () => {
    if (!displayAnggota.nta || displayAnggota.nta === '-') return;
    try {
      await navigator.clipboard.writeText(displayAnggota.nta);
      setCopiedNta(true);
      onNotify('No. NTA disalin ke clipboard.', 'success');
      window.setTimeout(() => setCopiedNta(false), 1800);
    } catch {
      onNotify('Gagal menyalin No. NTA.', 'error');
    }
  };

  const handleCopyMemberAppUrl = async () => {
    try {
      await navigator.clipboard.writeText(memberAppUrl);
      setCopiedUrl(true);
      onNotify('Tautan Aplikasi Anggota disalin ke clipboard.', 'success');
      window.setTimeout(() => setCopiedUrl(false), 2000);
    } catch {
      onNotify('Gagal menyalin tautan.', 'error');
    }
  };

  const selectPreviewProfileAndScroll = (key: string) => {
    setSelectedPreviewKey(key);
    setCopiedNta(false);
    setActiveTab('profil');
    window.setTimeout(() => {
      profileTopRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 40);
  };

  const handleDownloadCertificate = async (agenda: Agenda, peserta: PesertaAgenda) => {
    setDownloadingCertId(agenda.id);
    try {
      const { downloadActivityCertificatePng } = await import('../../utils/certificateDownload');
      await downloadActivityCertificatePng({
        agenda,
        peserta,
        gugusDepan: data.pengaturanAgenda.namaGugusDepan,
        organisasiLogoUrl: matchedOrgLogo || memberAppLogoUrl || undefined,
      });
      onNotify(`E-Sertifikat ${agenda.nama} berhasil diunduh.`, 'success');
    } catch {
      onNotify('Gagal membuat file E-Sertifikat kegiatan.', 'error');
    } finally {
      setDownloadingCertId(null);
    }
  };

  const handleQrScannedInMemberApp = (rawCode: string) => {
    const parsed = parseQrCodePayload(rawCode);
    const cleaned = (parsed.code || rawCode).trim();
    if (!cleaned) {
      onNotify('Kode QR tidak terbaca.', 'error');
      return;
    }

    setIsQrScannerOpen(false);
    const upper = cleaned.toUpperCase();

    // Check if scanned code matches member's own agenda ticket
    const matchedOwnTicket = (data.pesertaAgenda || []).find(
      (p) => String(p?.kodeTiket || '').trim().toUpperCase() === upper
    );
    if (matchedOwnTicket && onCheckInByCode && !matchedOwnTicket.checkin && !isGuestPreview) {
      const res = onCheckInByCode(cleaned);
      if (res.success) return;
    }

    // Check if scanned code matches an Agenda code
    const matchedAgenda = (data.agenda || []).find(
      (ev) => String(ev?.kode || '').trim().toUpperCase() === upper || String(ev?.id) === upper
    );
    if (matchedAgenda) {
      if (!canViewAgenda(matchedAgenda, memberAgendaViewer)) {
        onNotify('Agenda ini bersifat internal dan tidak dapat diakses oleh akun Anda.', 'error');
        return;
      }
      handleSelectMemberTab('agenda');
      setHighlightedAgendaId(matchedAgenda.id);
      onNotify(`Membuka agenda: ${matchedAgenda.nama}`, 'info');
      return;
    }

    if (onPreviewQrScan) {
      onPreviewQrScan(cleaned);
      return;
    }

    onNotify(`Kode QR terdeteksi: ${cleaned}`, 'info');
  };

  const headerActionButtons = (
    <div className="flex items-center gap-2 shrink-0 no-print">
      {isOfflineDevice && (
        <span
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10.5px] font-bold bg-amber-500/15 text-amber-600"
          title="Perangkat sedang offline — KTA dan tiket tersimpan lokal tetap dapat dibuka"
        >
          <WifiOff className="w-3 h-3" />
          <span>Offline</span>
        </span>
      )}

      <button
        type="button"
        onClick={() => setIsKtaQrModalOpen(true)}
        className="mref-icon-btn inline-flex items-center gap-1.5 h-9 px-3 rounded-full text-xs font-bold cursor-pointer"
        title="Tampilkan Kode QR KTA"
        aria-label="Tampilkan Kode QR KTA"
      >
        <QrCode className="w-4 h-4 mref-accent" />
        <span className={previewViewport === 'mobile' ? 'hidden' : 'hidden @md:inline mref-ink'}>
          Kode QR
        </span>
      </button>

      <button
        type="button"
        onClick={() => {
          setActiveTab('profil');
          setProfileSubView('data-anggota');
        }}
        className="w-9 h-9 rounded-full overflow-hidden border border-[var(--mref-hairline)] bg-gradient-to-br from-[#800020] to-[#4C0519] flex items-center justify-center text-white text-xs font-bold cursor-pointer shadow-sm hover:opacity-90 transition-opacity shrink-0"
        title="Buka Profil & Data Diri"
        aria-label="Buka Profil & Data Diri"
      >
        {activeProfile?.photoURL ? (
          <img
            src={activeProfile.photoURL}
            alt={activeProfile.nama || 'Profil'}
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
        ) : (
          <span>{getInitials(activeProfile?.nama || authUser?.username || 'AG')}</span>
        )}
      </button>

      {isPreviewMode && !embeddedInAdmin && (
        <button
          type="button"
          onClick={onExitToAdminLogin}
          className="mref-pill inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold whitespace-nowrap cursor-pointer lg:hidden"
        >
          <ArrowLeft className="w-3.5 h-3.5 mref-accent shrink-0" />
          <span>Kembali</span>
        </button>
      )}
    </div>
  );

  const isAmbalanAccount = activeProfile.accountRole === 'ambalan';
  const memberRoleLabel = isAmbalanAccount
    ? 'Akun Ambalan'
    : matchedPengurus
      ? matchedPengurus.jabatan
      : 'Anggota Pramuka';
  const memberRankValue = leaderboardEntries.some((entry) => entry.uid === activeProfile.uid)
    ? activeActivityEntry.rank
    : '-';
  const memberKegiatanCount = Math.max(
    matchedAgendaHistory.length,
    activeActivityEntry.checkInCount
  );

  const upcomingAgendas = visibleAgendas.filter((a) => a && a.status !== 'Selesai').slice(0, 4);
  const agendaStatusTabs: Array<'Semua' | Agenda['status']> = [
    'Semua',
    'Pendaftaran Dibuka',
    'Akan Datang',
    'Berlangsung',
    'Selesai',
  ];

  const profileSubViewPanel = (
    <div className="space-y-4">
      {/* Sub-page Navigation Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => {
            setIsEditingProfile(false);
            setSettingsScreen('root');
            setProfileSubView('menu');
          }}
          className="mref-pill inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-bold cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5 mref-accent" />
          <span>Menu Profil</span>
        </button>
      </div>

      {/* SUB-HALAMAN 1: DATA DIRI / DATA ANGGOTA */}
      {profileSubView === 'data-anggota' && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 px-1 pb-0.5">
            <div className="flex items-center gap-3 min-w-0">
              <span className="w-9 h-9 rounded-xl mref-crimson-icon flex items-center justify-center shrink-0">
                <UserIcon className="w-4 h-4" />
              </span>
              <div className="min-w-0">
                <h3 className="text-[17px] font-bold tracking-tight mref-ink">
                  Data Diri Anggota
                </h3>
                <p className="text-xs mref-muted truncate">
                  Foto profil, informasi identitas, data pribadi, alamat, dan keaktifan anggota
                </p>
              </div>
            </div>
            {!isGuestPreview && !isEditingProfile && (
              <button
                type="button"
                onClick={() => setIsEditingProfile(true)}
                className="mref-crimson-btn inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold shrink-0 cursor-pointer"
              >
                <Pencil className="w-3.5 h-3.5" />
                <span>Ubah Data</span>
              </button>
            )}
          </div>

          <div className="space-y-5">
            {(() => {
              const groupedCardCls =
                'rounded-[20px] overflow-hidden border-0 bg-[var(--mref-surface)] [backdrop-filter:var(--mref-glass-blur)] [-webkit-backdrop-filter:var(--mref-glass-blur)] shadow-[var(--mref-shadow-card)] divide-y divide-[var(--mref-border-outer)]';
              const groupTitleCls =
                'px-3 mb-1.5 text-[11px] font-semibold uppercase tracking-wider mref-muted';
              const rowCls =
                'px-4 py-3 flex flex-col @md:flex-row @md:items-center justify-between gap-1 @md:gap-4';
              const labelCls = 'text-[13px] font-medium mref-muted @md:w-44 shrink-0';
              const editLabelCls = 'text-[13px] font-medium mref-ink @md:w-44 shrink-0';
              const inlineControlCls =
                'mref-input !border-0 !bg-transparent !shadow-none focus:!bg-transparent focus:!shadow-none !px-0 !py-1 flex-1 @md:text-right text-[13px] font-medium focus:outline-none';

              const fotoProfilGroup = (
                <div>
                  <div className={groupTitleCls}>Foto Profil</div>
                  <div className={groupedCardCls}>
                    <div className="px-4 py-3.5 flex flex-col @md:flex-row @md:items-center justify-between gap-3">
                      <div className="flex items-center gap-3.5 min-w-0">
                        {profilePhotoSrc ? (
                          <img
                            src={profilePhotoSrc}
                            alt={displayAnggota.nama}
                            referrerPolicy="no-referrer"
                            className="w-14 h-14 rounded-full object-cover object-top ring-2 ring-[var(--mref-ring-color)] shrink-0"
                          />
                        ) : (
                          <div className="w-14 h-14 rounded-full mref-avatar-crimson-bg flex items-center justify-center text-base font-extrabold shrink-0">
                            {getInitials(displayAnggota.nama)}
                          </div>
                        )}
                        <div className="min-w-0">
                          <div className="text-[13.5px] font-bold mref-ink truncate">
                            {displayAnggota.nama}
                          </div>
                          <p className="text-[11.5px] mref-muted mt-0.5">
                            Tampil di profil, papan peringkat &amp; KTA
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <label
                          className={`mref-crimson-btn inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold cursor-pointer ${
                            uploadingProfilePhoto ? 'opacity-60 pointer-events-none' : ''
                          }`}
                        >
                          <Upload className="w-3.5 h-3.5" />
                          <span>{uploadingProfilePhoto ? 'Memproses...' : 'Unggah Foto'}</span>
                          <input
                            type="file"
                            accept="image/*"
                            disabled={uploadingProfilePhoto}
                            onChange={async (e) => {
                              const file = e.target.files?.[0];
                              if (!file) return;
                              if (!file.type.startsWith('image/')) {
                                onNotify('Pilih file gambar (JPG/PNG/WebP).', 'error');
                                return;
                              }
                              if (isGuestPreview && !authUser) {
                                onNotify(
                                  'Masuk sebagai pengguna terdaftar untuk mengubah foto profil.',
                                  'info'
                                );
                                e.target.value = '';
                                return;
                              }
                              setUploadingProfilePhoto(true);
                              try {
                                const reader = new FileReader();
                                const rawDataUrl = await new Promise<string>((resolve, reject) => {
                                  reader.onload = () => resolve(String(reader.result || ''));
                                  reader.onerror = () => reject(new Error('Gagal membaca file'));
                                  reader.readAsDataURL(file);
                                });
                                const compressed = await compressImageDataUrlForFirestore(rawDataUrl);
                                if (effectiveMatchedAnggota) {
                                  onUpdateAnggota(effectiveMatchedAnggota.id, { foto: compressed });
                                }
                                const targetAcc = isGuestPreview
                                  ? resolvedPreviewSelection.account
                                  : memberProfile;
                                if (targetAcc) {
                                  const nextAcc: MemberAccountProfile = {
                                    ...targetAcc,
                                    photoURL: compressed,
                                    updatedAt: new Date().toISOString(),
                                  };
                                  await saveMemberAccount(nextAcc);
                                  if (!isGuestPreview) {
                                    onProfileSaved(nextAcc);
                                  }
                                }
                                onNotify('Foto profil berhasil diperbarui.', 'success');
                              } catch {
                                onNotify('Gagal memproses foto profil.', 'error');
                              } finally {
                                setUploadingProfilePhoto(false);
                                e.target.value = '';
                              }
                            }}
                            className="hidden"
                          />
                        </label>

                        {profilePhotoSrc && (!isGuestPreview || Boolean(authUser)) && (
                          <button
                            type="button"
                            disabled={uploadingProfilePhoto}
                            onClick={async () => {
                              setUploadingProfilePhoto(true);
                              try {
                                if (effectiveMatchedAnggota) {
                                  onUpdateAnggota(effectiveMatchedAnggota.id, { foto: '' });
                                }
                                const targetAcc = isGuestPreview
                                  ? resolvedPreviewSelection.account
                                  : memberProfile;
                                if (targetAcc) {
                                  const nextAcc: MemberAccountProfile = {
                                    ...targetAcc,
                                    photoURL: '',
                                    updatedAt: new Date().toISOString(),
                                  };
                                  await saveMemberAccount(nextAcc);
                                  if (!isGuestPreview) {
                                    onProfileSaved(nextAcc);
                                  }
                                }
                                onNotify('Foto profil dihapus.', 'info');
                              } catch {
                                onNotify('Gagal menghapus foto profil.', 'error');
                              } finally {
                                setUploadingProfilePhoto(false);
                              }
                            }}
                            className="mref-pill inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold mref-accent cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Hapus</span>
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              );

              return isEditingProfile && !isGuestPreview ? (
                <div className="space-y-5">
                  {fotoProfilGroup}
                  <form onSubmit={handleSaveOnboardingOrProfile} className="space-y-5">
                  <div>
                    <div className={groupTitleCls}>Data Pribadi &amp; Kontak</div>
                    <div className={groupedCardCls}>
                      <div className={rowCls}>
                        <label htmlFor="edit-member-nama" className={editLabelCls}>
                          Nama Lengkap
                        </label>
                        <input
                          id="edit-member-nama"
                          type="text"
                          required
                          value={nama}
                          onChange={(e) => setNama(e.target.value)}
                          placeholder="Nama lengkap"
                          className={inlineControlCls}
                        />
                      </div>
                      <div className={rowCls}>
                        <label htmlFor="edit-member-telp" className={editLabelCls}>
                          No. HP / WhatsApp
                        </label>
                        <input
                          id="edit-member-telp"
                          type="tel"
                          value={noTelepon}
                          onChange={(e) => setNoTelepon(e.target.value)}
                          placeholder="08xxxxxxxxxx"
                          className={`${inlineControlCls} tabular-nums`}
                        />
                      </div>
                      <div className={rowCls}>
                        <label htmlFor="edit-member-gender" className={editLabelCls}>
                          Jenis Kelamin
                        </label>
                        <select
                          id="edit-member-gender"
                          value={gender}
                          onChange={(e) => setGender(e.target.value as GenderCode)}
                          className={`${inlineControlCls} cursor-pointer`}
                        >
                          <option value="Pa">Putra (Pa)</option>
                          <option value="Pi">Putri (Pi)</option>
                        </select>
                      </div>
                      <div className={rowCls}>
                        <label htmlFor="edit-member-alamat" className={editLabelCls}>
                          Alamat Lengkap
                        </label>
                        <input
                          id="edit-member-alamat"
                          type="text"
                          value={alamatLengkap}
                          onChange={(e) => setAlamatLengkap(e.target.value)}
                          placeholder="Kp. / Jalan, Desa, Kecamatan"
                          className={inlineControlCls}
                        />
                      </div>
                    </div>
                  </div>

                  <div>
                    <div className={groupTitleCls}>Identitas Kepramukaan</div>
                    <div className={groupedCardCls}>
                      <div className={rowCls}>
                        <label htmlFor="edit-member-nta" className={editLabelCls}>
                          No. NTA
                        </label>
                        <input
                          id="edit-member-nta"
                          type="text"
                          value={nta}
                          onChange={(e) => setNta(e.target.value)}
                          placeholder="Nomor Tanda Anggota"
                          className={`${inlineControlCls} tabular-nums`}
                        />
                      </div>
                      <div className={rowCls}>
                        <label htmlFor="edit-member-golongan" className={editLabelCls}>
                          Golongan
                        </label>
                        <select
                          id="edit-member-golongan"
                          value={golongan}
                          onChange={(e) =>
                            setGolongan(
                              e.target.value as 'Siaga' | 'Penggalang' | 'Penegak' | 'Pandega'
                            )
                          }
                          className={`${inlineControlCls} cursor-pointer`}
                        >
                          <option value="Siaga">Siaga</option>
                          <option value="Penggalang">Penggalang</option>
                          <option value="Penegak">Penegak</option>
                          <option value="Pandega">Pandega</option>
                        </select>
                      </div>
                      <div className={rowCls}>
                        <label htmlFor="edit-member-tingkatan" className={editLabelCls}>
                          Tingkatan SKU
                        </label>
                        <select
                          id="edit-member-tingkatan"
                          value={tingkatan}
                          onChange={(e) =>
                            setTingkatan(
                              e.target.value as 'Calon' | 'Bantara' | 'Laksana' | 'Garuda' | '-'
                            )
                          }
                          className={`${inlineControlCls} cursor-pointer`}
                        >
                          <option value="Calon">Calon</option>
                          <option value="Bantara">Bantara</option>
                          <option value="Laksana">Laksana</option>
                          <option value="Garuda">Garuda</option>
                          <option value="-">-</option>
                        </select>
                      </div>
                      <div className={rowCls}>
                        <label htmlFor="edit-member-ambalan" className={editLabelCls}>
                          Ambalan / Satuan
                        </label>
                        <select
                          id="edit-member-ambalan"
                          value={ambalan}
                          onChange={(e) => setAmbalan(e.target.value)}
                          className={`${inlineControlCls} cursor-pointer`}
                        >
                          {organisasiOptions.map((orgName) => (
                            <option key={orgName} value={orgName}>
                              {orgName}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className={rowCls}>
                        <label htmlFor="edit-member-pangkalan" className={editLabelCls}>
                          Pangkalan
                        </label>
                        <input
                          id="edit-member-pangkalan"
                          type="text"
                          value={pangkalan}
                          onChange={(e) => setPangkalan(e.target.value)}
                          placeholder="Nama pangkalan / sekolah"
                          className={inlineControlCls}
                        />
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap justify-end gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setIsEditingProfile(false)}
                      className="mref-pill px-4 py-2 rounded-full text-xs font-bold cursor-pointer"
                    >
                      Batal
                    </button>
                    <button
                      type="submit"
                      disabled={savingProfile}
                      className="mref-crimson-btn px-5 py-2 rounded-full text-xs font-bold disabled:opacity-60 cursor-pointer"
                    >
                      {savingProfile ? 'Menyimpan...' : 'Simpan Perubahan'}
                    </button>
                  </div>
                </form>
                </div>
              ) : (
                <div className="space-y-5">
                  {fotoProfilGroup}
                  <div>
                    <div className={groupTitleCls}>Identitas Kepramukaan</div>
                    <div className={groupedCardCls}>
                      <div className={rowCls}>
                        <span className={labelCls}>No. NTA</span>
                        <div className="flex items-center sm:justify-end gap-2 min-w-0">
                          <span className="text-[13px] font-bold mref-ink truncate tabular-nums">
                            {displayAnggota.nta || '-'}
                          </span>
                          {displayAnggota.nta && displayAnggota.nta !== '-' && (
                            <button
                              type="button"
                              onClick={handleCopyProfileNta}
                              title="Salin No. NTA"
                              aria-label="Salin No. NTA"
                              className="mref-icon-btn p-1.5 rounded-full shrink-0 cursor-pointer"
                            >
                              {copiedNta ? (
                                <Check className="w-3.5 h-3.5 text-emerald-500" />
                              ) : (
                                <Copy className="w-3.5 h-3.5" />
                              )}
                            </button>
                          )}
                        </div>
                      </div>
                      <div className={rowCls}>
                        <span className={labelCls}>Golongan</span>
                        <span className="text-[13px] font-semibold mref-ink sm:text-right">
                          {displayAnggota.golongan}
                        </span>
                      </div>
                      <div className={rowCls}>
                        <span className={labelCls}>Tingkatan SKU</span>
                        <span className="text-[13px] font-bold mref-accent sm:text-right">
                          {displayAnggota.tingkatan}
                        </span>
                      </div>
                      <div className={rowCls}>
                        <span className={labelCls}>Ambalan / Satuan</span>
                        <span className="text-[13px] font-semibold mref-ink sm:text-right break-words">
                          {displayAnggota.ambalan || '-'}
                        </span>
                      </div>
                      <div className={rowCls}>
                        <span className={labelCls}>Pangkalan</span>
                        <span className="text-[13px] font-semibold mref-ink sm:text-right break-words">
                          {displayAnggota.pangkalan || '-'}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div>
                    <div className={groupTitleCls}>Data Pribadi &amp; Kontak</div>
                    <div className={groupedCardCls}>
                      <div className={rowCls}>
                        <span className={labelCls}>Nama Lengkap</span>
                        <span className="text-[13px] font-semibold mref-ink sm:text-right break-words">
                          {displayAnggota.nama}
                        </span>
                      </div>
                      <div className={rowCls}>
                        <span className={labelCls}>Jenis Kelamin</span>
                        <span className="text-[13px] font-semibold mref-ink sm:text-right">
                          {displayAnggota.gender === 'Pa' ? 'Putra (Laki-laki)' : 'Putri (Perempuan)'}
                        </span>
                      </div>
                      <div className={rowCls}>
                        <span className={labelCls}>Tanggal Lahir</span>
                        <span className="text-[13px] font-semibold mref-ink sm:text-right tabular-nums">
                          {formatIndonesianDateLong(displayAnggota.tanggalLahir)}
                        </span>
                      </div>
                      <div className={rowCls}>
                        <span className={labelCls}>No. HP / WhatsApp</span>
                        <span className="text-[13px] font-semibold mref-ink sm:text-right tabular-nums">
                          {displayAnggota.noTelepon || '-'}
                        </span>
                      </div>
                      <div className={rowCls}>
                        <span className={labelCls}>Email</span>
                        <span className="text-[13px] font-semibold mref-ink sm:text-right break-all">
                          {displayAnggota.email || '-'}
                        </span>
                      </div>
                      <div className={rowCls}>
                        <span className={labelCls}>Alamat Lengkap</span>
                        <span className="text-[13px] font-semibold mref-ink sm:text-right leading-relaxed max-w-md">
                          {fullAddressDisplay}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div>
                    <div className={groupTitleCls}>Keaktifan &amp; Status</div>
                    <div className={groupedCardCls}>
                      <div className={rowCls}>
                        <span className={labelCls}>Status Anggota</span>
                        <div className="sm:text-right">
                          <div className="text-[13px] font-bold mref-ink">
                            {matchedPengurus
                              ? `Pengurus · ${matchedPengurus.jabatan}`
                              : 'Anggota Aktif'}
                          </div>
                          <div className="text-[11.5px] mref-muted tabular-nums">
                            {matchedKarier.length} SKU/TKK · {matchedAgendaHistory.length} kegiatan
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setActiveTab('leaderboard')}
                        className="w-full px-4 py-3 flex items-center justify-between gap-3 text-left transition-colors hover:bg-[#9b0923]/[0.05] active:bg-[#9b0923]/[0.08] cursor-pointer"
                      >
                        <span className="text-[13px] font-medium mref-ink">
                          Peringkat Keaktifan
                        </span>
                        <span className="inline-flex items-center gap-1.5 text-[13px] font-semibold mref-accent shrink-0">
                          <span>Lihat Peringkat</span>
                          <ChevronRight className="w-4 h-4 opacity-70" />
                        </span>
                      </button>
                    </div>
                  </div>
                </div>
              );
            })()}
          </div>
        </section>
      )}

      {/* SUB-HALAMAN 2: KTA DIGITAL */}
      {profileSubView === 'kta' && (
        <section className="mref-card rounded-[20px] overflow-hidden">
          <div className="px-5 sm:px-6 py-4 mref-divider flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-base sm:text-lg font-extrabold mref-ink">
                Kartu Tanda Anggota (KTA)
              </h3>
              <p className="text-xs mref-muted">KTA Digital resmi {displayAnggota.nama}</p>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {offlineVaultSavedAt && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10.5px] font-bold bg-emerald-500/15 text-emerald-600">
                  {isOfflineDevice ? (
                    <WifiOff className="w-3 h-3 shrink-0" />
                  ) : (
                    <Wifi className="w-3 h-3 shrink-0" />
                  )}
                  <span>Siap Offline</span>
                </span>
              )}
              <span className="mref-crimson-badge inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold">
                <IdCard className="w-3.5 h-3.5" />
                <span>KTA DIGITAL</span>
              </span>
            </div>
          </div>

          <div className="p-5 sm:p-6">
            <div className="max-w-md mx-auto space-y-4">
              <div className="rounded-[20px] mref-surface-muted p-3">
                <Suspense
                  fallback={
                    <div className="h-44 rounded-xl flex items-center justify-center">
                      <div className="w-6 h-6 rounded-full border-2 border-[#9b0923]/30 border-t-[#9b0923] animate-spin" />
                    </div>
                  }
                >
                  <KartuAnggotaVirtual
                    cardRef={ktaCardRef}
                    nama={displayAnggota.nama}
                    nta={displayNta}
                    organisasi={ktaOrganisasi}
                    gugusDepan={data.pengaturanAgenda.namaGugusDepan}
                    foto={displayAnggota.foto}
                    fotoAdjust={displayAnggota.ktaFotoAdjust}
                    isEditingPhoto={false}
                    orgLogo={matchedOrgLogo}
                    qrValue={ktaQrValue}
                  />
                </Suspense>
              </div>

              <div className="grid grid-cols-2 gap-2.5 no-print">
                <button
                  type="button"
                  disabled={downloadingKta}
                  onClick={async () => {
                    setDownloadingKta(true);
                    try {
                      const { downloadKartuAnggotaPng } = await import('../../utils/ktaDownload');
                      await downloadKartuAnggotaPng({
                        cardElement: ktaCardRef.current,
                        nama: displayAnggota.nama,
                        nta: displayNta,
                        organisasi: ktaOrganisasi,
                        gugusDepan: data.pengaturanAgenda.namaGugusDepan,
                        foto: displayAnggota.foto,
                        fotoAdjust: displayAnggota.ktaFotoAdjust,
                        orgLogo: matchedOrgLogo,
                      });
                      onNotify(`KTA ${displayAnggota.nama} berhasil diunduh.`, 'success');
                    } catch {
                      onNotify('Gagal mengunduh gambar KTA.', 'error');
                    } finally {
                      setDownloadingKta(false);
                    }
                  }}
                  className="mref-crimson-btn inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-full text-xs font-bold disabled:opacity-60 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5 shrink-0" />
                  <span>{downloadingKta ? 'Proses...' : 'Unduh PNG'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => window.print()}
                  className="mref-pill inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-full text-xs font-bold cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5 shrink-0" />
                  <span>Cetak</span>
                </button>
              </div>

              {onPreviewQrScan && displayNta && displayNta !== '-' && (
                <button
                  type="button"
                  onClick={() => onPreviewQrScan(displayNta)}
                  className="mref-pill w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-full text-xs font-bold cursor-pointer no-print"
                >
                  <QrCode className="w-4 h-4 shrink-0 mref-accent" />
                  <span>Pratinjau Hasil Scan QR</span>
                </button>
              )}

              {!isGuestPreview && (
                <div className="rounded-[20px] mref-surface-muted p-3.5 flex items-center justify-between gap-2 text-xs no-print">
                  <div className="min-w-0">
                    <div className="font-bold mref-ink">Mode Offline Perkemahan</div>
                    <div className="text-[11px] mref-muted truncate">
                      {offlineVaultSavedAt
                        ? 'KTA & tiket kegiatan tersimpan lokal di perangkat'
                        : 'Simpan KTA agar tetap dapat diakses tanpa sinyal'}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const ok = saveMemberOfflineVault({
                        savedAt: new Date().toISOString(),
                        uid: activeProfile.uid,
                        gugusDepan: data.pengaturanAgenda.namaGugusDepan,
                        templateKartu: data.pengaturanAgenda.templateKartu,
                        anggota: {
                          id: displayAnggota.id,
                          nta: displayNta,
                          nama: displayAnggota.nama,
                          gender: displayAnggota.gender,
                          golongan: displayAnggota.golongan,
                          tingkatan: displayAnggota.tingkatan,
                          ambalan: displayAnggota.ambalan,
                          pangkalan: displayAnggota.pangkalan,
                          status: displayAnggota.status,
                          foto: displayAnggota.foto,
                          ktaFotoAdjust: displayAnggota.ktaFotoAdjust,
                        },
                        tickets: matchedAgendaHistory
                          .map((p) => {
                            const pAcara = String(p?.acara || '').trim().toLowerCase();
                            const ev = visibleAgendas.find(
                              (a) => String(a?.nama || '').trim().toLowerCase() === pAcara
                            );
                            return ev ? { agenda: ev, peserta: p } : null;
                          })
                          .filter((x): x is { agenda: Agenda; peserta: PesertaAgenda } => Boolean(x)),
                      });
                      if (ok) {
                        setOfflineVaultSavedAt(new Date().toISOString());
                        onNotify('KTA & tiket tersimpan untuk mode offline perkemahan.', 'success');
                      }
                    }}
                    className="mref-pill px-3 py-1.5 rounded-full text-[11px] font-bold shrink-0 cursor-pointer"
                  >
                    Perbarui Offline
                  </button>
                </div>
              )}
            </div>
          </div>
        </section>
      )}

      {/* SUB-HALAMAN: SKU, TKK & DIKLAT */}
      {profileSubView === 'karier' && (
        <Suspense
          fallback={
            <div className="min-h-[200px] flex items-center justify-center">
              <div className="w-6 h-6 rounded-full border-2 border-[#9b0923]/30 border-t-[#9b0923] animate-spin" />
            </div>
          }
        >
          <MemberKarierSubView
            memberName={displayAnggota.nama}
            memberNta={displayNta}
            memberGolongan={displayAnggota.golongan}
            memberTingkatan={displayAnggota.tingkatan}
            memberAmbalan={displayAnggota.ambalan || data.pengaturanAgenda.namaGugusDepan}
            karierList={matchedKarier}
            diklatList={matchedDiklat}
            isGuestPreview={isGuestPreview}
            onAddKarierRequest={onAddPartisipanKarier}
            onUpdateKarierProgress={onUpdatePartisipanKarier}
            onNotify={onNotify}
          />
        </Suspense>
      )}

      {/* SUB-HALAMAN: IURAN & KAS ANGGOTA */}
      {profileSubView === 'iuran' && (
        <Suspense
          fallback={
            <div className="min-h-[200px] flex items-center justify-center">
              <div className="w-6 h-6 rounded-full border-2 border-[#9b0923]/30 border-t-[#9b0923] animate-spin" />
            </div>
          }
        >
          <MemberIuranSubView
            iuranList={matchedIuran}
            matchedOrg={matchedOrgObj}
            isGuestPreview={isGuestPreview}
            onUpdateIuran={onUpdateIuranAnggota}
            onNotify={onNotify}
          />
        </Suspense>
      )}

      {/* SUB-HALAMAN: INVENTARIS SANGGAR */}
      {profileSubView === 'inventaris' && (
        <Suspense
          fallback={
            <div className="min-h-[200px] flex items-center justify-center">
              <div className="w-6 h-6 rounded-full border-2 border-[#9b0923]/30 border-t-[#9b0923] animate-spin" />
            </div>
          }
        >
          <MemberInventarisSubView
            inventaris={data.inventaris}
            peminjamanList={data.peminjamanInventaris}
            memberName={displayAnggota.nama}
            memberNta={displayNta}
            memberAmbalan={displayAnggota.ambalan || data.pengaturanAgenda.namaGugusDepan}
            memberPhone={displayAnggota.noTelepon}
            isGuestPreview={isGuestPreview}
            onRequestBorrow={onAddPeminjamanInventaris}
            onNotify={onNotify}
          />
        </Suspense>
      )}

      {/* SUB-HALAMAN: DIREKTORI ANGGOTA */}
      {profileSubView === 'direktori' && (
        <Suspense
          fallback={
            <div className="min-h-[200px] flex items-center justify-center">
              <div className="w-6 h-6 rounded-full border-2 border-[#9b0923]/30 border-t-[#9b0923] animate-spin" />
            </div>
          }
        >
          <MemberDirectorySubView
            members={directoryMembers}
            loading={accountsLoading}
            onSelectMember={(member) => setSelectedPublicMember(member)}
          />
        </Suspense>
      )}

      {/* SUB-HALAMAN: PENCAPAIAN & MISI */}
      {profileSubView === 'pencapaian' && (
        <Suspense
          fallback={
            <div className="min-h-[200px] flex items-center justify-center">
              <div className="w-6 h-6 rounded-full border-2 border-[#9b0923]/30 border-t-[#9b0923] animate-spin" />
            </div>
          }
        >
          <MemberAchievementsSubView
            entry={activeActivityEntry}
            profile={activeProfile}
            karierCount={matchedKarier.length}
            diklatCount={matchedDiklat.length}
            rank={memberRankValue}
            onOpenBerita={() => {
              setActiveTab('beranda');
            }}
            onOpenAgenda={() => {
              setActiveTab('agenda');
            }}
            onOpenKarier={() => setProfileSubView('karier')}
            onOpenDataDiri={() => {
              setIsEditingProfile(false);
              setProfileSubView('data-anggota');
            }}
            onOpenLeaderboard={() => setActiveTab('leaderboard')}
          />
        </Suspense>
      )}

      {/* SUB-HALAMAN: IZIN, SURAT & ASPIRASI */}
      {profileSubView === 'aspirasi' && (
        <Suspense
          fallback={
            <div className="min-h-[200px] flex items-center justify-center">
              <div className="w-6 h-6 rounded-full border-2 border-[#9b0923]/30 border-t-[#9b0923] animate-spin" />
            </div>
          }
        >
          <MemberAspirasiSubView
            profile={activeProfile}
            agendas={visibleAgendas}
            isGuestPreview={isGuestPreview}
            onNotify={onNotify}
          />
        </Suspense>
      )}

      {/* SUB-HALAMAN 3: PENGATURAN AKUN (AppleOS Grouped Inset Settings + Akun Hub) */}
      {profileSubView === 'pengaturan' && (() => {
        const groupedCardCls =
          'rounded-[20px] overflow-hidden border-0 bg-[var(--mref-surface)] [backdrop-filter:var(--mref-glass-blur)] [-webkit-backdrop-filter:var(--mref-glass-blur)] shadow-[var(--mref-shadow-card)] divide-y divide-[var(--mref-border-outer)]';
        const groupTitleCls =
          'px-3 mb-1.5 text-[11px] font-semibold uppercase tracking-wider mref-muted';
        const footnoteCls = 'px-3 mt-1.5 text-[11px] mref-muted leading-relaxed';
        const rowCls = 'px-4 py-3 flex items-center justify-between gap-3';
        const formRowCls =
          'px-4 py-2.5 flex flex-col @md:flex-row @md:items-center justify-between gap-1 @md:gap-4';
        const formLabelCls = 'text-[13px] font-medium mref-ink @md:w-44 shrink-0';
        const inlineInputCls =
          'mref-input !border-0 !bg-transparent !shadow-none focus:!bg-transparent focus:!shadow-none !px-0 !py-1 flex-1 @md:text-right text-[13px] font-medium focus:outline-none';

        if (settingsScreen === 'account-hub') {
          return (
            <section className="space-y-5">
              <div className="flex items-center justify-between gap-3 px-1">
                <button
                  type="button"
                  onClick={() => setSettingsScreen('root')}
                  className="inline-flex items-center gap-1.5 text-[13px] font-semibold mref-accent hover:opacity-80 cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>Pengaturan Akun</span>
                </button>
              </div>

              <div className="px-4 py-3 flex flex-col items-center text-center">
                {profilePhotoSrc ? (
                  <img
                    src={profilePhotoSrc}
                    alt={displayAnggota.nama}
                    referrerPolicy="no-referrer"
                    className="w-20 h-20 rounded-full object-cover object-top ring-4 ring-[var(--mref-ring-color)] shadow-md"
                  />
                ) : (
                  <div className="w-20 h-20 rounded-full mref-avatar-crimson-bg flex items-center justify-center text-2xl font-extrabold shadow-md">
                    {getInitials(displayAnggota.nama)}
                  </div>
                )}
                <h3 className="text-[19px] font-bold tracking-tight mref-ink mt-3">
                  {displayAnggota.nama}
                </h3>
                <p className="text-xs mref-muted mt-0.5 truncate max-w-full">
                  {displayAnggota.email ||
                    (displayNta && displayNta !== '-' ? `NTA ${displayNta}` : memberRoleLabel)}
                </p>
              </div>

              <div>
                <div className={groupTitleCls}>Kelola Akun</div>
                <div className={groupedCardCls}>
                  <button
                    type="button"
                    onClick={() => setSettingsScreen('personal-info')}
                    className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left transition-colors hover:bg-[#9b0923]/[0.05] active:bg-[#9b0923]/[0.08] cursor-pointer"
                  >
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <div className="w-7 h-7 flex items-center justify-center shrink-0 mref-ink">
                        <UserIcon className="w-[19px] h-[19px]" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="text-[13.5px] font-semibold mref-ink leading-snug">
                          Informasi Pribadi
                        </div>
                        <p className="text-[11.5px] mref-muted truncate mt-0.5">
                          Edit foto profil, nama, kontak &amp; data anggota
                        </p>
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 mref-muted shrink-0" />
                  </button>

                  <button
                    type="button"
                    onClick={() => setSettingsScreen('security')}
                    className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left transition-colors hover:bg-[#9b0923]/[0.05] active:bg-[#9b0923]/[0.08] cursor-pointer"
                  >
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <div className="w-7 h-7 flex items-center justify-center shrink-0 mref-ink">
                        <ShieldCheck className="w-[19px] h-[19px]" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="text-[13.5px] font-semibold mref-ink leading-snug">
                          Keamanan
                        </div>
                        <p className="text-[11.5px] mref-muted truncate mt-0.5">
                          Face ID, Touch ID &amp; kata sandi aplikasi
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {biometricPref?.enabled && (
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/15 ${
                            isLight ? 'text-emerald-700' : 'text-emerald-300'
                          }`}
                        >
                          Biometrik Aktif
                        </span>
                      )}
                      <ChevronRight className="w-4 h-4 mref-muted" />
                    </div>
                  </button>
                </div>
              </div>
            </section>
          );
        }

        if (settingsScreen === 'personal-info') {
          return (
            <section className="space-y-5">
              <div className="flex items-center justify-between gap-3 px-1">
                <button
                  type="button"
                  onClick={() => setSettingsScreen('account-hub')}
                  className="inline-flex items-center gap-1.5 text-[13px] font-semibold mref-accent hover:opacity-80 cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>Akun Anggota</span>
                </button>
              </div>

              <div className="flex items-center gap-3 px-1 pb-0.5">
                <span className="w-9 h-9 rounded-xl mref-crimson-icon flex items-center justify-center shrink-0">
                  <UserIcon className="w-4 h-4" />
                </span>
                <div className="min-w-0">
                  <h3 className="text-[17px] font-bold tracking-tight mref-ink">
                    Informasi Pribadi
                  </h3>
                  <p className="text-xs mref-muted truncate">
                    Perbarui foto profil, kontak, dan identitas keanggotaan
                  </p>
                </div>
              </div>

              <div className="space-y-5">
                <div>
                  <div className={groupTitleCls}>Foto Profil</div>
                  <div className={groupedCardCls}>
                    <div className="px-4 py-3.5 flex flex-col @md:flex-row @md:items-center justify-between gap-3">
                      <div className="flex items-center gap-3.5 min-w-0">
                        {profilePhotoSrc ? (
                          <img
                            src={profilePhotoSrc}
                            alt={displayAnggota.nama}
                            referrerPolicy="no-referrer"
                            className="w-14 h-14 rounded-full object-cover object-top ring-2 ring-[var(--mref-ring-color)] shrink-0"
                          />
                        ) : (
                          <div className="w-14 h-14 rounded-full mref-avatar-crimson-bg flex items-center justify-center text-base font-extrabold shrink-0">
                            {getInitials(displayAnggota.nama)}
                          </div>
                        )}
                        <div className="min-w-0">
                          <div className="text-[13.5px] font-bold mref-ink truncate">
                            {displayAnggota.nama}
                          </div>
                          <p className="text-[11.5px] mref-muted mt-0.5">
                            Tampil di profil, papan peringkat &amp; KTA
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <label
                          className={`mref-crimson-btn inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold cursor-pointer ${
                            uploadingProfilePhoto ? 'opacity-60 pointer-events-none' : ''
                          }`}
                        >
                          <Upload className="w-3.5 h-3.5" />
                          <span>{uploadingProfilePhoto ? 'Memproses...' : 'Unggah Foto'}</span>
                          <input
                            type="file"
                            accept="image/*"
                            disabled={uploadingProfilePhoto}
                            onChange={async (e) => {
                              const file = e.target.files?.[0];
                              if (!file) return;
                              if (!file.type.startsWith('image/')) {
                                onNotify('Pilih file gambar (JPG/PNG/WebP).', 'error');
                                return;
                              }
                              if (isGuestPreview && !authUser) {
                                onNotify(
                                  'Masuk sebagai pengguna terdaftar untuk mengubah foto profil.',
                                  'info'
                                );
                                e.target.value = '';
                                return;
                              }
                              setUploadingProfilePhoto(true);
                              try {
                                const reader = new FileReader();
                                const rawDataUrl = await new Promise<string>((resolve, reject) => {
                                  reader.onload = () => resolve(String(reader.result || ''));
                                  reader.onerror = () => reject(new Error('Gagal membaca file'));
                                  reader.readAsDataURL(file);
                                });
                                const compressed = await compressImageDataUrlForFirestore(rawDataUrl);
                                if (effectiveMatchedAnggota) {
                                  onUpdateAnggota(effectiveMatchedAnggota.id, { foto: compressed });
                                }
                                const targetAcc = isGuestPreview
                                  ? resolvedPreviewSelection.account
                                  : memberProfile;
                                if (targetAcc) {
                                  const nextAcc: MemberAccountProfile = {
                                    ...targetAcc,
                                    photoURL: compressed,
                                    updatedAt: new Date().toISOString(),
                                  };
                                  await saveMemberAccount(nextAcc);
                                  if (!isGuestPreview) {
                                    onProfileSaved(nextAcc);
                                  }
                                }
                                onNotify('Foto profil berhasil diperbarui.', 'success');
                              } catch {
                                onNotify('Gagal memproses foto profil.', 'error');
                              } finally {
                                setUploadingProfilePhoto(false);
                                e.target.value = '';
                              }
                            }}
                            className="hidden"
                          />
                        </label>

                        {profilePhotoSrc && (!isGuestPreview || Boolean(authUser)) && (
                          <button
                            type="button"
                            disabled={uploadingProfilePhoto}
                            onClick={async () => {
                              setUploadingProfilePhoto(true);
                              try {
                                if (effectiveMatchedAnggota) {
                                  onUpdateAnggota(effectiveMatchedAnggota.id, { foto: '' });
                                }
                                const targetAcc = isGuestPreview
                                  ? resolvedPreviewSelection.account
                                  : memberProfile;
                                if (targetAcc) {
                                  const nextAcc: MemberAccountProfile = {
                                    ...targetAcc,
                                    photoURL: '',
                                    updatedAt: new Date().toISOString(),
                                  };
                                  await saveMemberAccount(nextAcc);
                                  if (!isGuestPreview) {
                                    onProfileSaved(nextAcc);
                                  }
                                }
                                onNotify('Foto profil dihapus.', 'info');
                              } catch {
                                onNotify('Gagal menghapus foto profil.', 'error');
                              } finally {
                                setUploadingProfilePhoto(false);
                              }
                            }}
                            className="mref-pill inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold mref-accent cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Hapus</span>
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </div>

                {!isGuestPreview ? (
                  <form onSubmit={handleSaveOnboardingOrProfile} className="space-y-5">
                    <div>
                      <div className={groupTitleCls}>Data Pribadi &amp; Kontak</div>
                      <div className={groupedCardCls}>
                        <div className={formRowCls}>
                          <label htmlFor="pi-member-nama" className={formLabelCls}>
                            Nama Lengkap
                          </label>
                          <input
                            id="pi-member-nama"
                            type="text"
                            required
                            value={nama}
                            onChange={(e) => setNama(e.target.value)}
                            placeholder="Nama lengkap"
                            className={inlineInputCls}
                          />
                        </div>
                        <div className={formRowCls}>
                          <label htmlFor="pi-member-telp" className={formLabelCls}>
                            No. HP / WhatsApp
                          </label>
                          <input
                            id="pi-member-telp"
                            type="tel"
                            value={noTelepon}
                            onChange={(e) => setNoTelepon(e.target.value)}
                            placeholder="08xxxxxxxxxx"
                            className={`${inlineInputCls} tabular-nums`}
                          />
                        </div>
                        <div className={formRowCls}>
                          <label htmlFor="pi-member-gender" className={formLabelCls}>
                            Jenis Kelamin
                          </label>
                          <select
                            id="pi-member-gender"
                            value={gender}
                            onChange={(e) => setGender(e.target.value as GenderCode)}
                            className={`${inlineInputCls} cursor-pointer`}
                          >
                            <option value="Pa">Putra (Pa)</option>
                            <option value="Pi">Putri (Pi)</option>
                          </select>
                        </div>
                        <div className={formRowCls}>
                          <label htmlFor="pi-member-alamat" className={formLabelCls}>
                            Alamat Lengkap
                          </label>
                          <input
                            id="pi-member-alamat"
                            type="text"
                            value={alamatLengkap}
                            onChange={(e) => setAlamatLengkap(e.target.value)}
                            placeholder="Kp. / Jalan, Desa, Kecamatan"
                            className={inlineInputCls}
                          />
                        </div>
                      </div>
                    </div>

                    <div>
                      <div className={groupTitleCls}>Identitas Kepramukaan</div>
                      <div className={groupedCardCls}>
                        <div className={formRowCls}>
                          <label htmlFor="pi-member-nta" className={formLabelCls}>
                            No. NTA
                          </label>
                          <input
                            id="pi-member-nta"
                            type="text"
                            value={nta}
                            onChange={(e) => setNta(e.target.value)}
                            placeholder="Nomor Tanda Anggota"
                            className={`${inlineInputCls} tabular-nums`}
                          />
                        </div>
                        <div className={formRowCls}>
                          <label htmlFor="pi-member-golongan" className={formLabelCls}>
                            Golongan
                          </label>
                          <select
                            id="pi-member-golongan"
                            value={golongan}
                            onChange={(e) =>
                              setGolongan(
                                e.target.value as 'Siaga' | 'Penggalang' | 'Penegak' | 'Pandega'
                              )
                            }
                            className={`${inlineInputCls} cursor-pointer`}
                          >
                            <option value="Siaga">Siaga</option>
                            <option value="Penggalang">Penggalang</option>
                            <option value="Penegak">Penegak</option>
                            <option value="Pandega">Pandega</option>
                          </select>
                        </div>
                        <div className={formRowCls}>
                          <label htmlFor="pi-member-tingkatan" className={formLabelCls}>
                            Tingkatan SKU
                          </label>
                          <select
                            id="pi-member-tingkatan"
                            value={tingkatan}
                            onChange={(e) =>
                              setTingkatan(
                                e.target.value as
                                  | 'Calon'
                                  | 'Bantara'
                                  | 'Laksana'
                                  | 'Garuda'
                                  | '-'
                              )
                            }
                            className={`${inlineInputCls} cursor-pointer`}
                          >
                            <option value="Calon">Calon</option>
                            <option value="Bantara">Bantara</option>
                            <option value="Laksana">Laksana</option>
                            <option value="Garuda">Garuda</option>
                            <option value="-">-</option>
                          </select>
                        </div>
                        <div className={formRowCls}>
                          <label htmlFor="pi-member-ambalan" className={formLabelCls}>
                            Ambalan / Satuan
                          </label>
                          <select
                            id="pi-member-ambalan"
                            value={ambalan}
                            onChange={(e) => setAmbalan(e.target.value)}
                            className={`${inlineInputCls} cursor-pointer`}
                          >
                            {organisasiOptions.map((orgName) => (
                              <option key={orgName} value={orgName}>
                                {orgName}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div className={formRowCls}>
                          <label htmlFor="pi-member-pangkalan" className={formLabelCls}>
                            Pangkalan
                          </label>
                          <input
                            id="pi-member-pangkalan"
                            type="text"
                            value={pangkalan}
                            onChange={(e) => setPangkalan(e.target.value)}
                            placeholder="Nama pangkalan / sekolah"
                            className={inlineInputCls}
                          />
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap justify-end gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => setSettingsScreen('account-hub')}
                        className="mref-pill px-4 py-2 rounded-full text-xs font-bold cursor-pointer"
                      >
                        Kembali
                      </button>
                      <button
                        type="submit"
                        disabled={savingProfile}
                        className="mref-crimson-btn px-5 py-2 rounded-full text-xs font-bold disabled:opacity-60 cursor-pointer"
                      >
                        {savingProfile ? 'Menyimpan...' : 'Simpan Perubahan'}
                      </button>
                    </div>
                  </form>
                ) : (
                  <div>
                    <div className={groupTitleCls}>Informasi Terdaftar</div>
                    <div className={groupedCardCls}>
                      <div className={rowCls}>
                        <span className="text-[13px] font-medium mref-muted">Nama Lengkap</span>
                        <span className="text-[13px] font-semibold mref-ink text-right">
                          {displayAnggota.nama}
                        </span>
                      </div>
                      <div className={rowCls}>
                        <span className="text-[13px] font-medium mref-muted">No. NTA</span>
                        <span className="text-[13px] font-semibold mref-ink tabular-nums text-right">
                          {displayAnggota.nta || '-'}
                        </span>
                      </div>
                      <div className={rowCls}>
                        <span className="text-[13px] font-medium mref-muted">No. HP / WhatsApp</span>
                        <span className="text-[13px] font-semibold mref-ink tabular-nums text-right">
                          {displayAnggota.noTelepon || '-'}
                        </span>
                      </div>
                      <div className={rowCls}>
                        <span className="text-[13px] font-medium mref-muted">Alamat Lengkap</span>
                        <span className="text-[13px] font-semibold mref-ink text-right max-w-xs break-words">
                          {fullAddressDisplay}
                        </span>
                      </div>
                    </div>
                    <p className={footnoteCls}>
                      Masuk dengan akun anggota untuk mengedit data pribadi secara langsung.
                    </p>
                  </div>
                )}
              </div>
            </section>
          );
        }

        if (settingsScreen === 'security') {
          return (
            <section className="space-y-5">
              <div className="flex items-center justify-between gap-3 px-1">
                <button
                  type="button"
                  onClick={() => setSettingsScreen('account-hub')}
                  className="inline-flex items-center gap-1.5 text-[13px] font-semibold mref-accent hover:opacity-80 cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>Akun Anggota</span>
                </button>
              </div>

              <div className="flex items-center gap-3 px-1 pb-0.5">
                <span className="w-9 h-9 rounded-xl mref-crimson-icon flex items-center justify-center shrink-0">
                  <ShieldCheck className="w-4 h-4" />
                </span>
                <div className="min-w-0">
                  <h3 className="text-[17px] font-bold tracking-tight mref-ink">Keamanan</h3>
                  <p className="text-xs mref-muted truncate">
                    Ubah Face ID, Touch ID, kunci otomatis &amp; kata sandi aplikasi
                  </p>
                </div>
              </div>

              <div className="space-y-5">
                {/* GROUP 1: FACE ID & TOUCH ID */}
                <div>
                  <div className={groupTitleCls}>Face ID &amp; Touch ID</div>
                  <div className={groupedCardCls}>
                    <div className={`${rowCls} flex-wrap`}>
                      <div className="flex items-center gap-3 min-w-0 flex-1">
                        <div className="w-7 h-7 flex items-center justify-center shrink-0 mref-ink">
                          {biometricCap?.shortLabel === 'Face ID' ? (
                            <ScanFace className="w-[19px] h-[19px]" />
                          ) : (
                            <Fingerprint className="w-[19px] h-[19px]" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-[13.5px] font-semibold mref-ink leading-snug">
                              {biometricCap?.label || 'Face ID / Touch ID'}
                            </span>
                            {biometricPref?.enabled ? (
                              <span
                                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/15 ${
                                  isLight ? 'text-emerald-700' : 'text-emerald-300'
                                }`}
                              >
                                <ShieldCheck className="w-3 h-3" />
                                Aktif
                              </span>
                            ) : (
                              <span className="text-[11px] font-medium mref-muted">
                                · Belum Aktif
                              </span>
                            )}
                          </div>
                          <p className="text-[11.5px] mref-muted mt-0.5 leading-snug">
                            Masuk dan buka aplikasi cepat tanpa kata sandi
                          </p>
                        </div>
                      </div>

                      {!biometricPref?.enabled && (
                        <button
                          type="button"
                          disabled={biometricBusy || isGuestPreview}
                          onClick={() => void handleEnrollBiometric()}
                          className="mref-crimson-btn inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold cursor-pointer disabled:opacity-60 shrink-0"
                        >
                          <Fingerprint className="w-3.5 h-3.5" />
                          <span>{biometricBusy ? 'Menyiapkan...' : 'Aktifkan'}</span>
                        </button>
                      )}
                    </div>

                    {biometricCap && biometricCap.unavailableReason && (
                      <div className="px-4 py-3 flex items-start gap-2.5 text-xs bg-amber-500/[0.07]">
                        <Smartphone className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                        <p
                          className={`${
                            isLight ? 'text-amber-900' : 'text-amber-200'
                          } leading-relaxed`}
                        >
                          {biometricCap.unavailableReason}
                        </p>
                      </div>
                    )}

                    {biometricPref?.enabled && (
                      <>
                        <div className={rowCls}>
                          <span className="text-[13px] font-medium mref-muted">
                            Perangkat Terdaftar
                          </span>
                          <span className="text-[13px] font-semibold mref-ink text-right">
                            {biometricPref.deviceLabel}
                          </span>
                        </div>
                        <div className={rowCls}>
                          <span className="text-[13px] font-medium mref-muted">
                            Mode Autentikasi
                          </span>
                          <span className="text-[13px] font-semibold mref-accent text-right">
                            {biometricPref.mode === 'webauthn'
                              ? 'Masuk Cepat (Server Verified)'
                              : 'Kunci Layar Perangkat'}
                          </span>
                        </div>
                        <div className={rowCls}>
                          <span className="text-[13px] font-medium mref-muted">Akun Tertaut</span>
                          <span className="text-[13px] font-semibold mref-ink truncate text-right">
                            {biometricPref.displayName}
                          </span>
                        </div>
                        {biometricPref.enrolledAt && (
                          <div className={rowCls}>
                            <span className="text-[13px] font-medium mref-muted">
                              Diaktifkan Pada
                            </span>
                            <span className="text-[13px] font-semibold mref-ink tabular-nums text-right">
                              {formatIndonesianDateLong(biometricPref.enrolledAt)}
                            </span>
                          </div>
                        )}

                        <div className="px-4 py-3 space-y-2.5">
                          <div className="flex items-center justify-between gap-3">
                            <div className="min-w-0">
                              <div className="text-[13px] font-medium mref-ink">
                                Kunci Otomatis Aplikasi
                              </div>
                              <p className="text-[11px] mref-muted mt-0.5">
                                Minta verifikasi {biometricCap?.shortLabel || 'biometrik'} saat
                                dibuka kembali
                              </p>
                            </div>
                            <button
                              type="button"
                              role="switch"
                              aria-checked={biometricPref.autoLockEnabled}
                              aria-label="Kunci Otomatis Aplikasi"
                              onClick={() => handleToggleAutoLock(!biometricPref.autoLockEnabled)}
                              className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
                                biometricPref.autoLockEnabled
                                  ? 'bg-[#9b0923]'
                                  : isLight
                                    ? 'bg-slate-300'
                                    : 'bg-white/20'
                              }`}
                            >
                              <span
                                className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
                                  biometricPref.autoLockEnabled ? 'translate-x-6' : 'translate-x-1'
                                }`}
                              />
                            </button>
                          </div>

                          {biometricPref.autoLockEnabled && (
                            <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                              <span className="text-[11px] font-medium mref-muted mr-1">
                                Kunci setelah:
                              </span>
                              {[
                                { val: 0, label: 'Langsung' },
                                { val: 1, label: '1 menit' },
                                { val: 5, label: '5 menit' },
                                { val: 15, label: '15 menit' },
                              ].map((opt) => (
                                <button
                                  key={opt.val}
                                  type="button"
                                  onClick={() => handleChangeAutoLockMinutes(opt.val)}
                                  className={`px-2.5 py-1 rounded-full text-[11px] font-bold cursor-pointer transition-colors ${
                                    biometricPref.autoLockMinutes === opt.val
                                      ? 'mref-pill-active'
                                      : 'mref-pill'
                                  }`}
                                >
                                  {opt.label}
                                </button>
                              ))}
                            </div>
                          )}
                        </div>

                        <div className="px-4 py-2.5 flex flex-wrap items-center justify-end gap-2">
                          <button
                            type="button"
                            disabled={biometricBusy}
                            onClick={() => void handleTestBiometric()}
                            className="mref-pill inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold cursor-pointer disabled:opacity-60"
                          >
                            <Fingerprint className="w-3.5 h-3.5 mref-accent" />
                            <span>{biometricBusy ? 'Memverifikasi...' : 'Uji Verifikasi'}</span>
                          </button>
                          {!isGuestPreview && (
                            <button
                              type="button"
                              disabled={biometricBusy}
                              onClick={() => void handleEnrollBiometric()}
                              className="mref-pill inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold cursor-pointer disabled:opacity-60"
                            >
                              <ScanFace className="w-3.5 h-3.5 mref-accent" />
                              <span>Daftarkan Ulang</span>
                            </button>
                          )}
                          <button
                            type="button"
                            disabled={biometricBusy}
                            onClick={() => void handleDisableBiometric()}
                            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-rose-500/12 hover:bg-rose-500/20 text-rose-500 text-xs font-bold cursor-pointer disabled:opacity-60"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Nonaktifkan</span>
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                  <p className={footnoteCls}>
                    Data Face ID atau Touch ID disimpan aman oleh sistem perangkat Anda dan tidak
                    pernah dikirim ke server.
                  </p>
                </div>

                {/* GROUP 2: KATA SANDI APLIKASI */}
                <div>
                  <div className={groupTitleCls}>Kata Sandi Aplikasi</div>
                  {isGuestPreview ? (
                    authUser?.isEnvAdmin ? (
                      <div className={groupedCardCls}>
                        <div className="px-4 py-3.5 flex items-start gap-3 text-xs mref-ink-secondary leading-relaxed">
                          <KeyRound className="w-4 h-4 mref-accent shrink-0 mt-0.5" />
                          <span>
                            Anda masuk menggunakan kredensial Environment Variables (
                            <code className="font-mono">ADMIN_USERNAME</code> /{' '}
                            <code className="font-mono">ADMIN_PASSCODE</code>). Gunakan akun
                            database reguler untuk mengubah username dan kata sandi langsung.
                          </span>
                        </div>
                      </div>
                    ) : (
                      <form
                        onSubmit={async (e) => {
                          e.preventDefault();
                          if (!onUpdateAuthAccount || !authUser) {
                            onNotify(
                              'Masuk dengan akun dashboard untuk mengubah kredensial login.',
                              'info'
                            );
                            return;
                          }
                          if (!settingsCurrentPassword) {
                            onNotify('Masukkan kata sandi saat ini untuk konfirmasi.', 'error');
                            return;
                          }
                          if (settingsNewPassword && settingsNewPassword.length < 6) {
                            onNotify('Kata sandi baru minimal 6 karakter.', 'error');
                            return;
                          }
                          if (settingsNewPassword && settingsNewPassword !== settingsConfirmPassword) {
                            onNotify('Konfirmasi kata sandi baru belum cocok.', 'error');
                            return;
                          }
                          const isAdminUtama = authUser.accountType === 'admin_utama';
                          const trimmedUser = settingsUsername.trim();
                          if ((!isAdminUtama || trimmedUser === authUser.username) && !settingsNewPassword) {
                            onNotify('Ubah username atau isi kata sandi baru terlebih dahulu.', 'info');
                            return;
                          }
                          setSavingAuthSettings(true);
                          const res = await onUpdateAuthAccount({
                            currentPassword: settingsCurrentPassword,
                            newUsername: isAdminUtama && trimmedUser ? trimmedUser : undefined,
                            newPassword: settingsNewPassword || undefined,
                          });
                          setSavingAuthSettings(false);
                          if (res.ok) {
                            setSettingsCurrentPassword('');
                            setSettingsNewPassword('');
                            setSettingsConfirmPassword('');
                            onNotify('Username dan kata sandi login berhasil diperbarui.', 'success');
                          } else {
                            onNotify(res.error || 'Gagal memperbarui kredensial login.', 'error');
                          }
                        }}
                        className="space-y-3"
                      >
                        <div className={groupedCardCls}>
                          <div className={formRowCls}>
                            <label htmlFor="sec-admin-username" className={formLabelCls}>
                              Username Login
                            </label>
                            <input
                              id="sec-admin-username"
                              type="text"
                              value={settingsUsername}
                              disabled={authUser?.accountType !== 'admin_utama'}
                              onChange={(e) => setSettingsUsername(e.target.value)}
                              className={`${inlineInputCls} disabled:opacity-60`}
                            />
                          </div>
                          <div className={formRowCls}>
                            <label htmlFor="sec-admin-current" className={formLabelCls}>
                              Kata Sandi Saat Ini
                            </label>
                            <div className="flex items-center gap-2 flex-1">
                              <input
                                id="sec-admin-current"
                                type={showSettingsPasswords ? 'text' : 'password'}
                                required
                                value={settingsCurrentPassword}
                                onChange={(e) => setSettingsCurrentPassword(e.target.value)}
                                placeholder="Masukkan kata sandi saat ini"
                                className={inlineInputCls}
                              />
                              <button
                                type="button"
                                onClick={() => setShowSettingsPasswords((v) => !v)}
                                aria-label="Tampilkan kata sandi"
                                className="mref-muted hover:mref-ink shrink-0 cursor-pointer"
                              >
                                {showSettingsPasswords ? (
                                  <EyeOff className="w-4 h-4" />
                                ) : (
                                  <Eye className="w-4 h-4" />
                                )}
                              </button>
                            </div>
                          </div>
                          <div className={formRowCls}>
                            <label htmlFor="sec-admin-new" className={formLabelCls}>
                              Kata Sandi Baru
                            </label>
                            <input
                              id="sec-admin-new"
                              type={showSettingsPasswords ? 'text' : 'password'}
                              value={settingsNewPassword}
                              onChange={(e) => setSettingsNewPassword(e.target.value)}
                              placeholder="Minimal 6 karakter"
                              className={inlineInputCls}
                            />
                          </div>
                          <div className={formRowCls}>
                            <label htmlFor="sec-admin-confirm" className={formLabelCls}>
                              Konfirmasi Kata Sandi
                            </label>
                            <input
                              id="sec-admin-confirm"
                              type={showSettingsPasswords ? 'text' : 'password'}
                              value={settingsConfirmPassword}
                              onChange={(e) => setSettingsConfirmPassword(e.target.value)}
                              placeholder="Ulangi kata sandi baru"
                              className={inlineInputCls}
                            />
                          </div>
                        </div>
                        <div className="flex justify-end">
                          <button
                            type="submit"
                            disabled={savingAuthSettings}
                            className="mref-crimson-btn px-5 py-2 rounded-full text-xs font-bold disabled:opacity-60 cursor-pointer"
                          >
                            {savingAuthSettings ? 'Menyimpan...' : 'Simpan Pengaturan'}
                          </button>
                        </div>
                      </form>
                    )
                  ) : memberProfile?.authProvider === 'credentials' || Boolean(memberAuthToken) ? (
                    <form
                      onSubmit={async (e) => {
                        e.preventDefault();
                        if (!onUpdateMemberAuthAccount || !memberAuthToken) {
                          onNotify(
                            'Masuk ulang menggunakan username & kata sandi untuk memperbarui kredensial.',
                            'info'
                          );
                          return;
                        }
                        if (!settingsCurrentPassword) {
                          onNotify('Masukkan kata sandi saat ini untuk konfirmasi.', 'error');
                          return;
                        }
                        const trimmedUser = settingsUsername.trim().toLowerCase();
                        if (trimmedUser && !/^[a-z0-9._-]{4,32}$/.test(trimmedUser)) {
                          onNotify('Username harus 4-32 karakter valid.', 'error');
                          return;
                        }
                        if (settingsNewPassword && settingsNewPassword.length < 6) {
                          onNotify('Kata sandi baru minimal 6 karakter.', 'error');
                          return;
                        }
                        if (settingsNewPassword && settingsNewPassword !== settingsConfirmPassword) {
                          onNotify('Konfirmasi kata sandi baru belum cocok.', 'error');
                          return;
                        }
                        const currentUsername = (memberProfile?.username || '').toLowerCase();
                        if (trimmedUser === currentUsername && !settingsNewPassword) {
                          onNotify('Ubah username atau isi kata sandi baru terlebih dahulu.', 'info');
                          return;
                        }
                        setSavingAuthSettings(true);
                        const res = await onUpdateMemberAuthAccount({
                          currentPassword: settingsCurrentPassword,
                          newUsername:
                            trimmedUser && trimmedUser !== currentUsername ? trimmedUser : undefined,
                          newPassword: settingsNewPassword || undefined,
                        });
                        setSavingAuthSettings(false);
                        if (res.ok) {
                          setSettingsCurrentPassword('');
                          setSettingsNewPassword('');
                          setSettingsConfirmPassword('');
                          onNotify('Username dan kata sandi anggota berhasil diperbarui.', 'success');
                        } else {
                          onNotify(res.error || 'Gagal memperbarui kredensial anggota.', 'error');
                        }
                      }}
                      className="space-y-3"
                    >
                      <div className={groupedCardCls}>
                        <div className={formRowCls}>
                          <label htmlFor="sec-member-username" className={formLabelCls}>
                            Username Anggota
                          </label>
                          <input
                            id="sec-member-username"
                            type="text"
                            value={settingsUsername}
                            onChange={(e) => setSettingsUsername(e.target.value)}
                            placeholder={memberProfile?.username || 'username.anggota'}
                            className={inlineInputCls}
                          />
                        </div>
                        <div className={formRowCls}>
                          <label htmlFor="sec-member-current" className={formLabelCls}>
                            Kata Sandi Saat Ini
                          </label>
                          <div className="flex items-center gap-2 flex-1">
                            <input
                              id="sec-member-current"
                              type={showSettingsPasswords ? 'text' : 'password'}
                              required
                              value={settingsCurrentPassword}
                              onChange={(e) => setSettingsCurrentPassword(e.target.value)}
                              placeholder="Masukkan kata sandi saat ini"
                              className={inlineInputCls}
                            />
                            <button
                              type="button"
                              onClick={() => setShowSettingsPasswords((v) => !v)}
                              aria-label="Tampilkan kata sandi"
                              className="mref-muted hover:mref-ink shrink-0 cursor-pointer"
                            >
                              {showSettingsPasswords ? (
                                <EyeOff className="w-4 h-4" />
                              ) : (
                                <Eye className="w-4 h-4" />
                              )}
                            </button>
                          </div>
                        </div>
                        <div className={formRowCls}>
                          <label htmlFor="sec-member-new" className={formLabelCls}>
                            Kata Sandi Baru
                          </label>
                          <input
                            id="sec-member-new"
                            type={showSettingsPasswords ? 'text' : 'password'}
                            value={settingsNewPassword}
                            onChange={(e) => setSettingsNewPassword(e.target.value)}
                            placeholder="Minimal 6 karakter"
                            className={inlineInputCls}
                          />
                        </div>
                        <div className={formRowCls}>
                          <label htmlFor="sec-member-confirm" className={formLabelCls}>
                            Konfirmasi Kata Sandi
                          </label>
                          <input
                            id="sec-member-confirm"
                            type={showSettingsPasswords ? 'text' : 'password'}
                            value={settingsConfirmPassword}
                            onChange={(e) => setSettingsConfirmPassword(e.target.value)}
                            placeholder="Ulangi kata sandi baru"
                            className={inlineInputCls}
                          />
                        </div>
                      </div>
                      <div className="flex justify-end">
                        <button
                          type="submit"
                          disabled={savingAuthSettings}
                          className="mref-crimson-btn px-5 py-2 rounded-full text-xs font-bold disabled:opacity-60 cursor-pointer"
                        >
                          {savingAuthSettings ? 'Menyimpan...' : 'Simpan Kredensial'}
                        </button>
                      </div>
                    </form>
                  ) : (
                    <form
                      onSubmit={async (e) => {
                        e.preventDefault();
                        if (!memberProfile) return;
                        const nextName = settingsMemberName.trim();
                        if (!nextName) {
                          onNotify('Nama profil wajib diisi.', 'error');
                          return;
                        }
                        setSavingAuthSettings(true);
                        try {
                          const updatedProfile: MemberAccountProfile = {
                            ...memberProfile,
                            nama: nextName,
                            updatedAt: new Date().toISOString(),
                          };
                          await saveMemberAccount(updatedProfile);
                          onProfileSaved(updatedProfile);
                          if (effectiveMatchedAnggota) {
                            onUpdateAnggota(effectiveMatchedAnggota.id, { nama: nextName });
                          }
                          onNotify('Nama profil berhasil diperbarui.', 'success');
                        } catch {
                          onNotify('Gagal memperbarui nama profil.', 'error');
                        } finally {
                          setSavingAuthSettings(false);
                        }
                      }}
                      className="space-y-3"
                    >
                      <div className={groupedCardCls}>
                        <div className={formRowCls}>
                          <label htmlFor="sec-google-name" className={formLabelCls}>
                            Nama Tampilan Profil
                          </label>
                          <input
                            id="sec-google-name"
                            type="text"
                            required
                            value={settingsMemberName}
                            onChange={(e) => setSettingsMemberName(e.target.value)}
                            className={inlineInputCls}
                          />
                        </div>
                        <div className="px-4 py-3 text-xs mref-muted leading-relaxed">
                          Akun masuk menggunakan Google (
                          <strong className="mref-ink">
                            {firebaseUser?.email || memberProfile?.email}
                          </strong>
                          ). Kata sandi dikelola melalui keamanan Google Anda.
                        </div>
                      </div>
                      <div className="flex justify-end">
                        <button
                          type="submit"
                          disabled={savingAuthSettings}
                          className="mref-crimson-btn px-5 py-2 rounded-full text-xs font-bold disabled:opacity-60 cursor-pointer"
                        >
                          {savingAuthSettings ? 'Menyimpan...' : 'Simpan Pengaturan'}
                        </button>
                      </div>
                    </form>
                  )}
                </div>
              </div>
            </section>
          );
        }

        return (
          <section className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 px-1 pb-0.5">
              <div className="flex items-center gap-3 min-w-0">
                <span className="w-9 h-9 rounded-xl mref-crimson-icon flex items-center justify-center shrink-0">
                  <Settings className="w-4 h-4" />
                </span>
                <div className="min-w-0">
                  <h3 className="text-[17px] font-bold tracking-tight mref-ink">
                    Pengaturan Akun
                  </h3>
                  <p className="text-xs mref-muted truncate">
                    Akun, tampilan aplikasi &amp; pengingat notifikasi
                  </p>
                </div>
              </div>
            </div>

            <div className="space-y-5">
              {/* GROUP 0: AKUN PROFIL (AppleOS Account Banner Card) */}
              <div>
                <div className={groupedCardCls}>
                  <button
                    type="button"
                    onClick={() => setSettingsScreen('account-hub')}
                    className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left transition-colors hover:bg-[#9b0923]/[0.05] active:bg-[#9b0923]/[0.08] cursor-pointer"
                  >
                    <div className="flex items-center gap-3.5 min-w-0 flex-1">
                      {profilePhotoSrc ? (
                        <img
                          src={profilePhotoSrc}
                          alt={displayAnggota.nama}
                          referrerPolicy="no-referrer"
                          className="w-14 h-14 rounded-full object-cover object-top ring-2 ring-[var(--mref-ring-color)] shrink-0"
                        />
                      ) : (
                        <div className="w-14 h-14 rounded-full mref-avatar-crimson-bg flex items-center justify-center text-base font-extrabold shrink-0">
                          {getInitials(displayAnggota.nama)}
                        </div>
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="text-[15px] font-bold mref-ink truncate">
                          {displayAnggota.nama}
                        </div>
                        <p className="text-[12px] mref-muted truncate mt-0.5">
                          Informasi Pribadi &amp; Keamanan
                        </p>
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 mref-muted shrink-0" />
                  </button>
                </div>
              </div>

              {/* GROUP 1: TAMPILAN */}
              <div>
                <div className={groupTitleCls}>Tampilan</div>
                <div className={groupedCardCls}>
                  <div className={`${rowCls} flex-wrap`}>
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-7 h-7 flex items-center justify-center shrink-0 mref-ink">
                        {isLight ? (
                          <Sun className="w-[19px] h-[19px]" />
                        ) : (
                          <Moon className="w-[19px] h-[19px]" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="text-[13.5px] font-semibold mref-ink leading-snug">
                          Tema Aplikasi
                        </div>
                        <p className="text-[11.5px] mref-muted truncate">
                          Mode {isLight ? 'terang' : 'gelap'} aktif saat ini
                        </p>
                      </div>
                    </div>

                    <div className="inline-flex rounded-full p-1 mref-surface-muted shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          if (!isLight) toggleMemberTheme();
                        }}
                        className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold transition-all cursor-pointer ${
                          isLight ? 'mref-crimson-btn shadow-sm' : 'mref-muted hover:mref-ink'
                        }`}
                      >
                        <Sun className="w-3.5 h-3.5" />
                        <span>Terang</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (isLight) toggleMemberTheme();
                        }}
                        className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold transition-all cursor-pointer ${
                          !isLight ? 'mref-crimson-btn shadow-sm' : 'mref-muted hover:mref-ink'
                        }`}
                      >
                        <Moon className="w-3.5 h-3.5" />
                        <span>Gelap</span>
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              {/* GROUP 2: NOTIFIKASI & PENGINGAT */}
              <div>
                <div className={groupTitleCls}>Notifikasi &amp; Pengingat</div>
                <div className={groupedCardCls}>
                  <div className={`${rowCls} flex-wrap`}>
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <div className="w-7 h-7 flex items-center justify-center shrink-0 mref-ink">
                        {notifPrefs.pushEnabled && browserNotifPerm === 'granted' ? (
                          <BellRing className="w-[19px] h-[19px]" />
                        ) : (
                          <BellOff className="w-[19px] h-[19px]" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="text-[13.5px] font-semibold mref-ink leading-snug">
                          Push Notifikasi Browser
                        </div>
                        <p className="text-[11.5px] mref-muted leading-snug">
                          {browserNotifPerm === 'unsupported'
                            ? 'Perangkat belum mendukung notifikasi push'
                            : browserNotifPerm === 'denied'
                              ? 'Izin notifikasi diblokir browser'
                              : notifPrefs.pushEnabled && browserNotifPerm === 'granted'
                                ? 'Aktif · Pengingat jadwal H-1 & Hari-H'
                                : 'Aktifkan notifikasi kegiatan H-1'}
                        </p>
                      </div>
                    </div>

                    {browserNotifPerm !== 'unsupported' && browserNotifPerm !== 'denied' && (
                      <button
                        type="button"
                        role="switch"
                        aria-checked={notifPrefs.pushEnabled && browserNotifPerm === 'granted'}
                        aria-label="Toggle Push Notifikasi Browser"
                        onClick={async () => {
                          if (!notifPrefs.pushEnabled || browserNotifPerm !== 'granted') {
                            const perm = await requestBrowserNotificationPermission();
                            setBrowserNotifPerm(perm);
                            if (perm === 'granted') {
                              const next = { ...notifPrefs, pushEnabled: true };
                              setNotifPrefs(next);
                              saveNotificationPrefs(next);
                              await triggerLocalPushNotification(
                                `${memberAppName} · Pengingat Aktif`,
                                'Anda akan menerima pengingat kegiatan H-1 dan pembaruan pengurus.',
                                'sipram-test-enable'
                              );
                              onNotify('Notifikasi push & pengingat H-1 diaktifkan.', 'success');
                            } else {
                              onNotify('Izin notifikasi belum diberikan di browser.', 'info');
                            }
                          } else {
                            const next = { ...notifPrefs, pushEnabled: false };
                            setNotifPrefs(next);
                            saveNotificationPrefs(next);
                            onNotify('Notifikasi push perangkat dijeda.', 'info');
                          }
                        }}
                        className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
                          notifPrefs.pushEnabled && browserNotifPerm === 'granted'
                            ? 'bg-[#9b0923]'
                            : isLight
                              ? 'bg-slate-300'
                              : 'bg-white/20'
                        }`}
                      >
                        <span
                          className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
                            notifPrefs.pushEnabled && browserNotifPerm === 'granted'
                              ? 'translate-x-6'
                              : 'translate-x-1'
                          }`}
                        />
                      </button>
                    )}
                  </div>

                  {[
                    {
                      key: 'agendaH1' as const,
                      label: 'Pengingat Agenda H-1',
                      desc: 'Tampilkan pengingat kegiatan sehari sebelumnya',
                    },
                    {
                      key: 'iuranAndInventaris' as const,
                      label: 'Iuran & Inventaris',
                      desc: 'Pengingat tagihan kas & jatuh tempo pinjaman',
                    },
                    {
                      key: 'aspirasiReply' as const,
                      label: 'Balasan Izin & Aspirasi',
                      desc: 'Notifikasi tanggapan pengurus atas pengajuan',
                    },
                  ].map((pref) => {
                    const active = notifPrefs[pref.key];
                    return (
                      <div key={pref.key} className={rowCls}>
                        <div className="min-w-0">
                          <div className="text-[13px] font-medium mref-ink leading-snug">
                            {pref.label}
                          </div>
                          <p className="text-[11px] mref-muted truncate mt-0.5">{pref.desc}</p>
                        </div>
                        <button
                          type="button"
                          role="switch"
                          aria-checked={active}
                          aria-label={pref.label}
                          onClick={() => {
                            const next = { ...notifPrefs, [pref.key]: !active };
                            setNotifPrefs(next);
                            saveNotificationPrefs(next);
                          }}
                          className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
                            active
                              ? 'bg-[#9b0923]'
                              : isLight
                                ? 'bg-slate-300'
                                : 'bg-white/20'
                          }`}
                        >
                          <span
                            className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
                              active ? 'translate-x-6' : 'translate-x-1'
                            }`}
                          />
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </section>
        );
      })()}
    </div>
  );

  const embeddedWidthClass =
    previewViewport === 'mobile'
      ? 'max-w-[390px] mx-auto rounded-[36px] shadow-2xl ring-[6px] ring-slate-900/15 dark:ring-white/10'
      : previewViewport === 'tablet'
        ? 'max-w-[768px] mx-auto rounded-[28px] shadow-xl ring-1 ring-black/10 dark:ring-white/10'
        : 'w-full rounded-[20px] shadow-sm';

  return (
    <MotionConfig reducedMotion="user">
    <div
      data-member-theme={memberTheme}
      className={
        embeddedInAdmin
          ? `member-ref-shell relative h-[78dvh] min-h-[640px] lg:h-[calc(100dvh-215px)] lg:min-h-[680px] lg:max-h-[880px] ${embeddedWidthClass} flex overflow-hidden border mref-hairline transition-all duration-300 print:h-auto print:overflow-visible`
          : 'member-ref-shell relative h-[100dvh] w-full flex overflow-hidden print:h-auto print:overflow-visible'
      }
    >
      {/* Ambient Liquid Glass Refraction Layer */}
      <div className="pointer-events-none absolute inset-0 z-0 overflow-hidden" aria-hidden="true">
        <div className="mref-glass-orb mref-glass-orb-1" />
        <div className="mref-glass-orb mref-glass-orb-2" />
        <div className="mref-glass-orb mref-glass-orb-3" />
      </div>

      {/* Desktop Left Sidebar Rail */}
      <MemberDesktopSidebar
        activeTab={activeTab}
        onSelectTab={handleSelectMemberTab}
        unreadCount={totalUnreadNotifCount}
        isPreviewMode={isPreviewMode}
        isLight={isLight}
        onToggleTheme={toggleMemberTheme}
        onOpenDownload={() => setIsDownloadModalOpen(true)}
        onCopyAppUrl={() => void handleCopyMemberAppUrl()}
        copiedUrl={copiedUrl}
        onExitToAdmin={onExitToAdminLogin}
        totalPoints={activeActivityEntry.totalPoints}
        rankLabel={memberRankValue === '-' ? '-' : `#${memberRankValue}`}
        tierLabel={activeActivityEntry.tier.label}
        memberName={displayAnggota.nama}
        memberSubtitle={data.pengaturanAgenda.namaGugusDepan}
        photoURL={profilePhotoSrc}
        appName={memberAppName}
        logoUrl={memberAppLogoUrl}
        showDownloadButton={memberShowDownloadButton}
        previewViewport={previewViewport}
      />

      {/* Main Content Area */}
      <main
        ref={mainScrollRef}
        className="mref-canvas relative z-10 flex-1 min-w-0 h-full overflow-y-auto overflow-x-hidden overscroll-y-contain [container-type:inline-size]"
      >
        <div
          className={`w-full max-w-[1220px] mx-auto px-4 @md:px-6 ${
            previewViewport === 'desktop'
              ? 'lg:px-8 pb-[calc(7rem+env(safe-area-inset-bottom,0px))] lg:pb-10'
              : 'pb-[calc(7rem+env(safe-area-inset-bottom,0px))]'
          } pt-[max(1rem,env(safe-area-inset-top,0px))] @md:pt-[max(1.5rem,env(safe-area-inset-top,0px))] space-y-5`}
        >
          {/* Preview Maintenance Notice */}
          {isPreviewMode && !memberAppAktif && (
            <div className="mref-card rounded-[20px] p-4 flex items-start gap-3 border-rose-500/40">
              <AlertCircle className="w-5 h-5 text-rose-500 shrink-0 mt-0.5" />
              <div className="min-w-0">
                <div className="text-xs font-extrabold text-rose-500">
                  Aplikasi Anggota Dalam Mode Pemeliharaan
                </div>
                <p className="text-xs mref-muted mt-0.5 leading-relaxed">
                  Pengaturan &ldquo;Aktifkan Aplikasi Anggota&rdquo; sedang dimatikan di Kelola
                  Aplikasi.
                </p>
              </div>
            </div>
          )}

          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={selectedArticle ? `article-${selectedArticle.id}` : activeTab}
              initial={{ opacity: 0, y: 10, scale: 0.992 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -6, scale: 0.994 }}
              transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
              className="space-y-5"
            >
          {/* HALAMAN DETAIL BERITA */}
          {selectedArticle ? (
            <Suspense
              fallback={
                <div className="min-h-[260px] flex items-center justify-center">
                  <div className="w-6 h-6 rounded-full border-2 border-[#9b0923]/30 border-t-[#9b0923] animate-spin" />
                </div>
              }
            >
              <MemberBeritaDetailPage
                article={selectedArticle}
                relatedArticles={newsItems
                  .filter((item) => item.id !== selectedArticle.id)
                  .slice(0, 4)}
                gugusDepanName={data.pengaturanAgenda.namaGugusDepan}
                backLabel={
                  articleReturnTab === 'notifikasi' ? 'Kembali ke Notifikasi' : 'Kembali ke Berita'
                }
                onBack={handleCloseArticlePage}
                onSelectArticle={handleOpenArticle}
                onShareArticle={(art) => void handleShareArticle(art)}
                headerRight={headerActionButtons}
                previewViewport={previewViewport}
                footerProps={{
                  appName: memberAppName,
                  appLogoUrl: memberAppLogoUrl,
                  contactEmail: data.pengaturanAgenda.emailAdmin,
                  onSelectCategory: (cat) => {
                    setNewsCategory(cat);
                    handleCloseArticlePage();
                    setActiveTab('beranda');
                  },
                  onOpenHome: () => {
                    handleCloseArticlePage();
                    setActiveTab('beranda');
                  },
                  onOpenAgendaTab: () => {
                    handleCloseArticlePage();
                    handleSelectMemberTab('agenda');
                  },
                  onOpenLeaderboardTab: () => {
                    handleCloseArticlePage();
                    handleSelectMemberTab('leaderboard');
                  },
                  onOpenAchievements: () => {
                    handleCloseArticlePage();
                    setProfileSubView('pencapaian');
                    setActiveTab('profil');
                  },
                  onOpenDirectory: () => {
                    handleCloseArticlePage();
                    setProfileSubView('direktori');
                    setActiveTab('profil');
                  },
                  onOpenAspirasi: () => {
                    handleCloseArticlePage();
                    setProfileSubView('aspirasi');
                    setActiveTab('profil');
                  },
                  onOpenDownloadApp: (platform) => {
                    setDownloadInitialPlatform(platform);
                    setIsDownloadModalOpen(true);
                  },
                  onOpenAbout: () => setIsAboutModalOpen(true),
                  onNotify,
                }}
              />
            </Suspense>
          ) : (
            <>
          {/* 1. BERITA */}
          {activeTab === 'beranda' && (
            <MemberBeritaView
              newsItems={newsItems}
              filteredNews={filteredNews}
              selectedCategory={newsCategory}
              onSelectCategory={setNewsCategory}
              search={newsSearch}
              onChangeSearch={setNewsSearch}
              announcementText={memberAppPengumuman}
              upcomingAgendas={upcomingAgendas}
              gugusDepanName={data.pengaturanAgenda.namaGugusDepan}
              isAmbalanAccount={isAmbalanAccount}
              ambalanName={activeProfile.ambalan}
              pangkalanName={activeProfile.pangkalan}
              memberName={activeProfile.nama}
              dailyStreak={activeActivityEntry.streak}
              readBeritaCount={activeActivityEntry.beritaReadCount}
              userTotalPoints={activeActivityEntry.totalPoints}
              onPublishAmbalanBerita={handlePublishAmbalanBerita}
              onOpenArticle={handleOpenArticle}
              onShareArticle={(art) => void handleShareArticle(art)}
              onFocusAgenda={handleFocusAgenda}
              onOpenAgendaTab={() => handleSelectMemberTab('agenda')}
              onOpenLeaderboardTab={() => handleSelectMemberTab('leaderboard')}
              onOpenAchievements={() => {
                setProfileSubView('pencapaian');
                setActiveTab('profil');
              }}
              onOpenDirectory={() => {
                setProfileSubView('direktori');
                setActiveTab('profil');
              }}
              onOpenAspirasi={() => {
                setProfileSubView('aspirasi');
                setActiveTab('profil');
              }}
              onOpenDownloadApp={(platform) => {
                setDownloadInitialPlatform(platform);
                setIsDownloadModalOpen(true);
              }}
              onOpenAbout={() => setIsAboutModalOpen(true)}
              appName={memberAppName}
              appLogoUrl={memberAppLogoUrl}
              contactEmail={data.pengaturanAgenda.emailAdmin}
              onNotify={onNotify}
              headerRight={headerActionButtons}
              previewViewport={previewViewport}
            />
          )}

          {/* 2. AGENDA */}
          {activeTab === 'agenda' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <MemberBrandHeading appName={memberAppName} appLogoUrl={memberAppLogoUrl} />
                  <p className="text-xs mref-muted mt-0.5 hidden @md:block tabular-nums">
                    {filteredAgendas.length} dari {visibleAgendas.length} kegiatan Pramuka · Ikuti kegiatan untuk poin Tk. Kwartir &amp; Tk. Ambalan
                  </p>
                </div>
                {headerActionButtons}
              </div>

              {/* Unified Search + Level Select + Status Select + Calendar Toggle Row */}
              <div className="flex flex-col @3xl:flex-row @3xl:items-center gap-2">
                <div className="relative flex-1 min-w-0">
                  <Search className="w-4 h-4 mref-muted absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={agendaSearch}
                    onChange={(e) => setAgendaSearch(e.target.value)}
                    placeholder="Cari nama agenda atau lokasi..."
                    className="mref-input w-full pl-10 pr-4 py-2.5 rounded-full text-xs font-medium"
                  />
                </div>
                <div className="grid grid-cols-2 @md:flex @md:flex-nowrap items-center gap-2 shrink-0">
                  <select
                    aria-label="Filter tingkat agenda"
                    value={agendaLevelFilter}
                    onChange={(e) =>
                      setAgendaLevelFilter(e.target.value as 'Semua' | 'Kwartir' | 'Ambalan')
                    }
                    className="mref-input w-full @md:w-36 rounded-full px-3.5 py-2.5 text-xs font-bold cursor-pointer min-w-0"
                  >
                    <option value="Semua">Semua Tingkat</option>
                    <option value="Kwartir">Tk. Kwartir</option>
                    <option value="Ambalan">Tk. Ambalan</option>
                  </select>
                  <select
                    aria-label="Filter status agenda"
                    value={agendaStatusFilter}
                    onChange={(e) =>
                      setAgendaStatusFilter(e.target.value as 'Semua' | Agenda['status'])
                    }
                    className="mref-input w-full @md:w-40 rounded-full px-3.5 py-2.5 text-xs font-bold cursor-pointer min-w-0"
                  >
                    {agendaStatusTabs.map((st) => (
                      <option key={st} value={st}>
                        {st === 'Semua' ? 'Semua Status' : st}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => setShowAgendaCalendar((v) => !v)}
                    title={showAgendaCalendar ? 'Tutup Kalender' : 'Kalender & Pengingat'}
                    className={`col-span-2 @md:col-span-1 inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-full text-xs font-bold whitespace-nowrap cursor-pointer shrink-0 ${
                      showAgendaCalendar ? 'mref-pill-active' : 'mref-pill'
                    }`}
                  >
                    <CalendarDays className="w-3.5 h-3.5" />
                    <span>{showAgendaCalendar ? 'Tutup' : 'Kalender'}</span>
                  </button>
                </div>
              </div>

              {showAgendaCalendar && (
                <MemberAgendaCalendarPanel
                  agendas={visibleAgendas}
                  registeredAgendaIds={
                    new Set(
                      visibleAgendas
                        .filter((ev) => Boolean(findMemberTicketForAgenda(ev)))
                        .map((ev) => ev.id)
                    )
                  }
                  reminderIds={agendaReminderIds}
                  selectedDate={agendaSelectedDate}
                  onSelectDate={setAgendaSelectedDate}
                  onToggleReminder={(ev) => {
                    const exists = agendaReminderIds.includes(ev.id);
                    const next = exists
                      ? agendaReminderIds.filter((id) => id !== ev.id)
                      : [...agendaReminderIds, ev.id];
                    setAgendaReminderIds(next);
                    saveAgendaReminders(next);
                    onNotify(
                      exists
                        ? `Pengingat untuk "${ev.nama}" dihapus.`
                        : `Pengingat untuk "${ev.nama}" diaktifkan.`,
                      exists ? 'info' : 'success'
                    );
                  }}
                  onFocusAgenda={(id) => {
                    setHighlightedAgendaId(id);
                    window.setTimeout(() => {
                      agendaCardRefs.current[id]?.scrollIntoView({
                        behavior: 'smooth',
                        block: 'center',
                      });
                    }, 80);
                    window.setTimeout(() => {
                      setHighlightedAgendaId((curr) => (curr === id ? null : curr));
                    }, 2800);
                  }}
                />
              )}

              {filteredAgendas.length === 0 ? (
                <div className="mref-card rounded-[20px] p-10 text-center space-y-2">
                  <CalendarDays className="w-8 h-8 mx-auto mref-muted opacity-70" />
                  <div className="text-sm font-extrabold mref-ink">Tidak ada agenda ditemukan</div>
                  <p className="text-xs mref-muted max-w-sm mx-auto">
                    Agenda kegiatan baru dari Kwartir Ranting dan Dewan Kerja Ranting akan tampil otomatis di sini.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 @2xl:grid-cols-2 gap-4">
                  {filteredAgendas.map((ev) => {
                    const pct =
                      ev.kuota > 0 ? Math.min(100, Math.round((ev.terdaftar / ev.kuota) * 100)) : 0;
                    const ticket = findMemberTicketForAgenda(ev);
                    const isHighlighted = highlightedAgendaId === ev.id;
                    const level = resolveAgendaLevel(ev);
                    const joinPts =
                      level === 'Ambalan'
                        ? ACTIVITY_POINT_RULES.AGENDA_AMBALAN_JOIN
                        : ACTIVITY_POINT_RULES.AGENDA_KWARTIR_JOIN;
                    const checkinPts =
                      level === 'Ambalan'
                        ? ACTIVITY_POINT_RULES.AGENDA_AMBALAN_CHECKIN
                        : ACTIVITY_POINT_RULES.AGENDA_KWARTIR_CHECKIN;
                    const visMeta = getAgendaVisibilityMeta(ev);
                    return (
                      <article
                        key={ev.id}
                        ref={(el) => {
                          agendaCardRefs.current[ev.id] = el;
                        }}
                        className={`mref-card-interactive rounded-[20px] p-5 flex flex-col justify-between gap-4 scroll-mt-24 ${
                          isHighlighted ? 'ring-2 ring-[#940822]' : ''
                        }`}
                      >
                        <div className="space-y-3">
                          <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0 space-y-1.5">
                              <div className="flex flex-wrap items-center gap-1.5 text-[10.5px] font-bold">
                                <span
                                  className={`px-2 py-0.5 rounded-full ${
                                    level === 'Ambalan'
                                      ? 'bg-amber-500/15 text-amber-700'
                                      : 'mref-cat-chip'
                                  }`}
                                >
                                  Tk. {level}
                                </span>
                                <span className="mref-crimson-badge inline-flex items-center gap-1 px-2 py-0.5 rounded-full tabular-nums">
                                  <Star className="w-2.5 h-2.5 mref-star-gold shrink-0" />
                                  <span>+{joinPts}/{checkinPts} Poin</span>
                                </span>
                                {visMeta.visibility !== 'semua' && (
                                  <span
                                    title={visMeta.label}
                                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full ${
                                      visMeta.visibility === 'anggota'
                                        ? 'bg-sky-500/12 text-sky-700'
                                        : 'bg-rose-500/15 text-rose-700'
                                    }`}
                                  >
                                    {visMeta.visibility === 'anggota' ? (
                                      <Users className="w-2.5 h-2.5 shrink-0" />
                                    ) : (
                                      <Lock className="w-2.5 h-2.5 shrink-0" />
                                    )}
                                    <span className="truncate max-w-[150px]">{visMeta.shortLabel}</span>
                                  </span>
                                )}
                                <span
                                  className={
                                    ev.status === 'Pendaftaran Dibuka'
                                      ? 'text-emerald-600'
                                      : ev.status === 'Selesai'
                                        ? 'mref-muted'
                                        : 'mref-accent'
                                  }
                                >
                                  {ev.status}
                                </span>
                              </div>
                              <h3 className="text-base font-extrabold mref-ink leading-snug">
                                {ev.nama}
                              </h3>
                              {ev.ambalanPenyelenggara && (
                                <div className="text-[11px] font-semibold mref-muted">
                                  Penyelenggara: {ev.ambalanPenyelenggara}
                                </div>
                              )}
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                onClick={() => {
                                  const exists = agendaReminderIds.includes(ev.id);
                                  const next = exists
                                    ? agendaReminderIds.filter((id) => id !== ev.id)
                                    : [...agendaReminderIds, ev.id];
                                  setAgendaReminderIds(next);
                                  saveAgendaReminders(next);
                                  onNotify(
                                    exists
                                      ? `Pengingat untuk "${ev.nama}" dihapus.`
                                      : `Pengingat untuk "${ev.nama}" diaktifkan.`,
                                    exists ? 'info' : 'success'
                                  );
                                }}
                                title={
                                  agendaReminderIds.includes(ev.id)
                                    ? 'Hapus pengingat agenda'
                                    : 'Ingatkan saya'
                                }
                                aria-label={
                                  agendaReminderIds.includes(ev.id)
                                    ? 'Hapus pengingat agenda'
                                    : 'Ingatkan saya'
                                }
                                className={`w-9 h-9 rounded-xl inline-flex items-center justify-center cursor-pointer transition-colors ${
                                  agendaReminderIds.includes(ev.id)
                                    ? 'bg-amber-500/20 text-amber-600'
                                    : 'mref-surface-muted mref-muted hover:mref-accent'
                                }`}
                              >
                                {agendaReminderIds.includes(ev.id) ? (
                                  <BellRing className="w-4 h-4" />
                                ) : (
                                  <Bell className="w-4 h-4" />
                                )}
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  downloadAgendaIcsFile(ev);
                                  onNotify('File kalender (.ics) diunduh.', 'success');
                                }}
                                title="Tambahkan ke kalender perangkat (.ics)"
                                aria-label="Tambahkan ke kalender perangkat"
                                className="w-9 h-9 rounded-xl mref-crimson-icon inline-flex items-center justify-center cursor-pointer"
                              >
                                <CalendarPlus className="w-4 h-4" />
                              </button>
                            </div>
                          </div>

                          {(() => {
                            const cd = getDaysUntilAgenda(ev.tanggal);
                            if (!cd || cd.days < 0) return null;
                            return (
                              <span
                                className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10.5px] font-bold w-fit ${
                                  cd.urgent
                                    ? 'bg-amber-500/15 text-amber-600'
                                    : 'mref-surface-muted mref-muted'
                                }`}
                              >
                                {cd.label}
                              </span>
                            );
                          })()}

                          <div className="space-y-1 text-xs mref-muted">
                            <div className="tabular-nums">
                              {formatIndonesianDateLong(ev.tanggal)}
                              {ev.waktu ? ` · ${String(ev.waktu)}` : ''}
                            </div>
                            <div className="truncate">{ev.lokasi}</div>
                          </div>

                          {ev.catatan && (
                            <p className="text-xs mref-ink-secondary leading-relaxed rounded-[20px] mref-surface-muted p-3">
                              {ev.catatan}
                            </p>
                          )}

                          {ev.status === 'Selesai' && ev.notulensiSingkat && (
                            <div className="text-xs leading-relaxed rounded-[20px] border border-emerald-500/20 bg-emerald-500/10 p-3">
                              <div className="text-[10.5px] font-extrabold text-emerald-600 mb-0.5">
                                Notulensi Kegiatan
                              </div>
                              <p className="mref-ink-secondary">{ev.notulensiSingkat}</p>
                            </div>
                          )}

                          <div className="space-y-1">
                            <div className="flex items-center justify-between text-[11px] mref-muted tabular-nums">
                              <span>Kuota Peserta</span>
                              <span className="font-bold mref-ink">
                                {ev.terdaftar ?? 0}/{ev.kuota ?? 0} ({pct}%)
                              </span>
                            </div>
                            <div className="w-full h-2 rounded-full mref-surface-muted overflow-hidden">
                              <div
                                style={{
                                  width: `${pct}%`,
                                  background: 'var(--mref-accent-gradient)',
                                }}
                                className="h-full rounded-full transition-all duration-300"
                              />
                            </div>
                          </div>
                        </div>

                        {(() => {
                          const izinMatch = memberPengajuanList.find(
                            (p) =>
                              p.jenis === 'izin' &&
                              String(p.agendaNama || '').trim().toLowerCase() ===
                                String(ev.nama || '').trim().toLowerCase()
                          );
                          const isIzinMarked =
                            ticket?.statusKehadiran === 'Izin' || Boolean(izinMatch);

                          return (
                            <div className="pt-3 border-t mref-hairline flex flex-wrap items-center justify-between gap-2.5">
                              {ticket ? (
                                <>
                                  <span
                                    className={`inline-flex items-center gap-1.5 text-xs font-bold ${
                                      ticket.statusKehadiran === 'Izin'
                                        ? 'text-amber-600'
                                        : 'text-emerald-600'
                                    }`}
                                  >
                                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                                    <span>
                                      {ticket.checkin
                                        ? `Hadir (${formatIndonesianDateLong(ticket.waktuCheckin)})`
                                        : ticket.statusKehadiran === 'Izin'
                                          ? `Izin (${ticket.keteranganIzin || 'Tercatat'})`
                                          : `Tiket ${ticket.kodeTiket}`}
                                    </span>
                                  </span>
                                  <div className="flex flex-wrap items-center gap-1.5">
                                    {!ticket.checkin &&
                                      ev.status !== 'Selesai' &&
                                      !isIzinMarked && (
                                        <button
                                          type="button"
                                          onClick={() => {
                                            setIzinKategori('Sakit');
                                            setIzinAlasan('');
                                            setIzinModalAgenda(ev);
                                          }}
                                          className="mref-pill inline-flex items-center gap-1 px-3 py-2 rounded-full text-xs font-bold cursor-pointer"
                                        >
                                          <ClipboardCheck className="w-3.5 h-3.5 mref-accent" />
                                          <span>Ajukan Izin</span>
                                        </button>
                                      )}
                                    {ticket.checkin && (
                                      <button
                                        type="button"
                                        disabled={downloadingCertId === ev.id}
                                        onClick={() => void handleDownloadCertificate(ev, ticket)}
                                        className="mref-pill inline-flex items-center gap-1.5 px-3 py-2 rounded-full text-xs font-bold cursor-pointer disabled:opacity-60"
                                      >
                                        <FileBadge2 className="w-3.5 h-3.5 mref-accent" />
                                        <span>
                                          {downloadingCertId === ev.id
                                            ? 'Membuat...'
                                            : 'E-Sertifikat'}
                                        </span>
                                      </button>
                                    )}
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setSelectedTicketModal({ agenda: ev, peserta: ticket })
                                      }
                                      className="mref-crimson-btn inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-bold cursor-pointer"
                                    >
                                      <QrCode className="w-3.5 h-3.5" />
                                      <span>Tiket QR</span>
                                    </button>
                                  </div>
                                </>
                              ) : isIzinMarked && izinMatch ? (
                                <>
                                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-600">
                                    <ClipboardCheck className="w-4 h-4 shrink-0" />
                                    <span>
                                      Izin ({izinMatch.kategori} · {izinMatch.status})
                                    </span>
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setActiveTab('profil');
                                      setProfileSubView('aspirasi');
                                    }}
                                    className="mref-pill px-3.5 py-1.5 rounded-full text-xs font-bold cursor-pointer"
                                  >
                                    Lihat Status
                                  </button>
                                </>
                              ) : ev.status === 'Selesai' ? (
                                <span className="text-xs font-medium mref-muted">
                                  Kegiatan telah selesai
                                </span>
                              ) : ev.pendaftaranDitutup || !memberAgendaSelfRegister ? (
                                <>
                                  <span className="text-xs font-medium mref-muted">
                                    {ev.pendaftaranDitutup
                                      ? 'Pendaftaran ditutup penyelenggara'
                                      : 'Pendaftaran mandiri ditutup'}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setIzinKategori('Sakit');
                                      setIzinAlasan('');
                                      setIzinModalAgenda(ev);
                                    }}
                                    className="mref-pill inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-bold cursor-pointer"
                                  >
                                    <ClipboardCheck className="w-3.5 h-3.5 mref-accent" />
                                    <span>Ajukan Izin</span>
                                  </button>
                                </>
                              ) : (
                                <>
                                  <span className="text-xs font-medium mref-muted">
                                    {ev.terdaftar >= ev.kuota
                                      ? 'Kuota penuh'
                                      : 'Terbuka untuk anggota'}
                                  </span>
                                  <div className="flex flex-wrap items-center gap-1.5">
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setIzinKategori('Sakit');
                                        setIzinAlasan('');
                                        setIzinModalAgenda(ev);
                                      }}
                                      className="mref-pill inline-flex items-center gap-1.5 px-3 py-2 rounded-full text-xs font-bold cursor-pointer"
                                    >
                                      <ClipboardCheck className="w-3.5 h-3.5 mref-accent" />
                                      <span>Izin</span>
                                    </button>
                                    <button
                                      type="button"
                                      disabled={ev.terdaftar >= ev.kuota}
                                      onClick={() => handleRegisterToAgenda(ev)}
                                      className="mref-crimson-btn inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-bold disabled:opacity-50 cursor-pointer"
                                    >
                                      <Ticket className="w-3.5 h-3.5" />
                                      <span>Daftar Kegiatan</span>
                                    </button>
                                  </div>
                                </>
                              )}
                            </div>
                          );
                        })()}
                      </article>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* 3. NOTIFIKASI */}
          {activeTab === 'notifikasi' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2.5">
                <div className="min-w-0">
                  <MemberBrandHeading appName={memberAppName} appLogoUrl={memberAppLogoUrl} />
                  <p className="text-xs mref-muted mt-0.5 tabular-nums truncate">
                    {openAgendaItems.length + pengumumanFeed.length} pemberitahuan
                    {totalUnreadNotifCount > 0 ? ` · ${totalUnreadNotifCount} belum dibaca` : ''}
                  </p>
                </div>
                <div className="flex items-center gap-1.5 @md:gap-2 shrink-0">
                  {totalUnreadNotifCount > 0 && (
                    <button
                      type="button"
                      onClick={handleMarkAllNotifRead}
                      className="mref-crimson-btn px-3 @md:px-3.5 py-2 rounded-full text-[11px] @md:text-xs font-bold whitespace-nowrap cursor-pointer"
                    >
                      Tandai Dibaca
                    </button>
                  )}
                  {headerActionButtons}
                </div>
              </div>

              <div className="grid grid-cols-1 @4xl:grid-cols-2 gap-5 items-start">
                {/* Pengumuman & Agenda */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between px-1">
                    <h2 className="text-xs font-extrabold mref-muted">Pengumuman &amp; Status</h2>
                    {hasUnreadAnnouncement && (
                      <span className="text-[11px] font-bold mref-accent">Baru</span>
                    )}
                  </div>

                  {notifPrefs.agendaH1 &&
                    openAgendaItems
                      .filter((ev) => {
                        const cd = getDaysUntilAgenda(ev.tanggal);
                        return Boolean(cd && (cd.days === 0 || cd.days === 1));
                      })
                      .map((ev) => {
                        const cd = getDaysUntilAgenda(ev.tanggal);
                        return (
                          <button
                            key={`h1-${ev.id}`}
                            type="button"
                            onClick={() => handleFocusAgenda(ev.id)}
                            className="w-full text-left mref-card-interactive rounded-[20px] p-4 flex items-start gap-3.5 cursor-pointer border border-amber-500/30"
                          >
                            <div className="w-11 h-11 rounded-xl bg-amber-500/15 text-amber-600 flex items-center justify-center shrink-0">
                              <BellRing className="w-5 h-5" />
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-sm font-extrabold mref-ink truncate">
                                  Pengingat {cd?.days === 0 ? 'Hari Ini' : 'Besok (H-1)'}: {ev.nama}
                                </span>
                                <span className="text-[10.5px] font-extrabold text-amber-600 shrink-0">
                                  {cd?.label}
                                </span>
                              </div>
                              <p className="text-xs mref-muted mt-1 truncate">
                                {formatIndonesianDateLong(ev.tanggal)} · {ev.waktu || ''} · {ev.lokasi}
                              </p>
                            </div>
                            <ChevronRight className="w-4 h-4 mref-accent shrink-0 self-center" />
                          </button>
                        );
                      })}

                  {notifPrefs.aspirasiReply &&
                    memberPengajuanList
                      .filter((item) => item.status !== 'Menunggu' || Boolean(item.tanggapan))
                      .slice(0, 3)
                      .map((item) => (
                        <button
                          key={`req-${item.id}`}
                          type="button"
                          onClick={() => {
                            setActiveTab('profil');
                            setProfileSubView('aspirasi');
                          }}
                          className="w-full text-left mref-card-interactive rounded-[20px] p-4 flex items-start gap-3.5 cursor-pointer"
                        >
                          <div className="w-11 h-11 rounded-xl mref-crimson-icon flex items-center justify-center shrink-0">
                            <ClipboardCheck className="w-5 h-5" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-sm font-extrabold mref-ink truncate">
                                {item.judul}
                              </span>
                              <span className="text-[10.5px] font-bold mref-accent shrink-0">
                                {item.status}
                              </span>
                            </div>
                            <p className="text-xs mref-ink-secondary line-clamp-2 mt-1">
                              {item.tanggapan || 'Pengajuan Anda sedang ditindaklanjuti pengurus.'}
                            </p>
                          </div>
                          <ChevronRight className="w-4 h-4 mref-accent shrink-0 self-center" />
                        </button>
                      ))}

                  {notifPrefs.iuranAndInventaris &&
                    (data.peminjamanInventaris || [])
                      .filter((p) => {
                        const sameNta =
                          hasValidNta &&
                          String(p.ntaPeminjam || '').trim().toLowerCase() === normDisplayNta;
                        const sameName =
                          normDisplayName &&
                          String(p.namaPeminjam || '').trim().toLowerCase() === normDisplayName;
                        return (sameNta || sameName) && p.status !== 'Dikembalikan';
                      })
                      .slice(0, 2)
                      .map((pinjam) => (
                        <button
                          key={`pinjam-${pinjam.id}`}
                          type="button"
                          onClick={() => {
                            setActiveTab('profil');
                            setProfileSubView('inventaris');
                          }}
                          className="w-full text-left mref-card-interactive rounded-[20px] p-4 flex items-start gap-3.5 cursor-pointer"
                        >
                          <div className="w-11 h-11 rounded-xl bg-amber-500/15 text-amber-600 flex items-center justify-center shrink-0">
                            <AlertCircle className="w-5 h-5" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-sm font-extrabold mref-ink truncate">
                                Pengingat Inventaris: {pinjam.namaBarang}
                              </span>
                              <span className="text-[10.5px] font-bold text-amber-600 shrink-0">
                                {pinjam.status}
                              </span>
                            </div>
                            <p className="text-xs mref-muted mt-1">
                              Jatuh tempo kembali: {formatIndonesianDateLong(pinjam.tanggalRencanaKembali)}
                            </p>
                          </div>
                          <ChevronRight className="w-4 h-4 mref-accent shrink-0 self-center" />
                        </button>
                      ))}

                  {notifPrefs.iuranAndInventaris && unpaidIuranCount > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setActiveTab('profil');
                        setProfileSubView('iuran');
                      }}
                      className="w-full text-left mref-card-interactive rounded-[20px] p-4 flex items-start gap-3.5 cursor-pointer"
                    >
                      <div className="w-11 h-11 rounded-xl mref-crimson-icon flex items-center justify-center shrink-0">
                        <Wallet className="w-5 h-5" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-extrabold mref-ink">
                            Pengingat Iuran Anggota
                          </span>
                          <span className="text-[11px] font-bold mref-accent shrink-0 tabular-nums">
                            {unpaidIuranCount} tagihan
                          </span>
                        </div>
                        <p className="text-xs mref-ink-secondary leading-relaxed mt-1">
                          Terdapat {unpaidIuranCount} tagihan iuran berstatus Belum Lunas. Klik untuk cek rincian atau konfirmasi pembayaran.
                        </p>
                      </div>
                      <ChevronRight className="w-4 h-4 mref-accent shrink-0 self-center" />
                    </button>
                  )}

                  {memberAppPengumuman ? (
                    <button
                      type="button"
                      onClick={() => {
                        setSeenAnnouncement(memberAppPengumuman);
                        saveSeenAnnouncement(memberAppPengumuman);
                      }}
                      className="w-full text-left mref-card-interactive rounded-[20px] p-4 flex items-start gap-3.5 cursor-pointer"
                    >
                      <div className="w-11 h-11 rounded-xl mref-crimson-icon flex items-center justify-center shrink-0">
                        <Megaphone className="w-5 h-5" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-extrabold mref-ink">
                            Pengumuman Pengurus
                          </span>
                          <span className="text-[11px] mref-muted shrink-0">
                            {hasUnreadAnnouncement ? 'Baru' : 'Disematkan'}
                          </span>
                        </div>
                        <p className="text-xs mref-ink-secondary leading-relaxed mt-1">
                          {memberAppPengumuman}
                        </p>
                      </div>
                    </button>
                  ) : (
                    <div className="mref-card rounded-[20px] p-4 flex items-center gap-3.5">
                      <div className="w-11 h-11 rounded-xl mref-surface-muted flex items-center justify-center mref-muted shrink-0">
                        <Bell className="w-5 h-5" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-sm font-extrabold mref-ink">Belum Ada Banner</div>
                        <p className="text-xs mref-muted">
                          Belum ada pengumuman disematkan oleh pengurus.
                        </p>
                      </div>
                    </div>
                  )}

                  {pengumumanFeed.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleOpenArticle(item)}
                      className="w-full text-left mref-card-interactive rounded-[20px] p-4 flex items-start gap-3.5 cursor-pointer"
                    >
                      <div className="w-11 h-11 rounded-xl mref-crimson-icon flex items-center justify-center shrink-0">
                        <Bell className="w-5 h-5" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-extrabold mref-ink truncate">
                            {item.judul}
                          </span>
                          <span className="text-[11px] mref-muted shrink-0 tabular-nums">
                            {formatIndonesianDateLong(item.tanggal)}
                          </span>
                        </div>
                        <p className="text-xs mref-muted line-clamp-2 mt-1 leading-relaxed">
                          {item.ringkasan}
                        </p>
                      </div>
                      <ChevronRight className="w-4 h-4 mref-accent shrink-0 self-center" />
                    </button>
                  ))}
                </div>

                {/* Agenda Kegiatan Aktif */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between px-1">
                    <h2 className="text-xs font-extrabold mref-muted">Agenda Kegiatan Aktif</h2>
                    {unreadAgendaCount > 0 && (
                      <span className="text-[11px] font-bold mref-accent tabular-nums">
                        {unreadAgendaCount} baru
                      </span>
                    )}
                  </div>

                  {openAgendaItems.length === 0 ? (
                    <div className="mref-card rounded-[20px] p-4 flex items-center gap-3.5">
                      <div className="w-11 h-11 rounded-xl mref-surface-muted flex items-center justify-center mref-muted shrink-0">
                        <CalendarDays className="w-5 h-5" />
                      </div>
                      <div>
                        <div className="text-sm font-extrabold mref-ink">Tidak Ada Agenda Baru</div>
                        <p className="text-xs mref-muted">Belum ada agenda kegiatan aktif saat ini.</p>
                      </div>
                    </div>
                  ) : (
                    openAgendaItems.map((ev) => {
                      const isUnread = !seenAgendaIds.includes(ev.id);
                      return (
                        <button
                          key={ev.id}
                          type="button"
                          onClick={() => handleFocusAgenda(ev.id)}
                          className="w-full text-left mref-card-interactive rounded-[20px] p-4 flex items-start gap-3.5 cursor-pointer"
                        >
                          <div className="w-11 h-11 rounded-xl mref-crimson-icon flex items-center justify-center shrink-0">
                            <CalendarDays className="w-5 h-5" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-sm font-extrabold mref-ink truncate">
                                {ev.nama}
                              </span>
                              <span
                                className={`text-[11px] shrink-0 tabular-nums ${
                                  isUnread ? 'font-bold mref-accent' : 'mref-muted'
                                }`}
                              >
                                {isUnread ? 'Baru' : formatIndonesianDateLong(ev.tanggal)}
                              </span>
                            </div>
                            <p className="text-xs mref-muted mt-0.5 truncate">
                              {formatIndonesianDateLong(ev.tanggal)}
                              {ev.waktu ? ` · ${String(ev.waktu)}` : ''} · {ev.lokasi}
                            </p>
                            <div className="text-[11px] font-semibold mref-ink-secondary mt-1 tabular-nums">
                              {ev.status} · {ev.terdaftar ?? 0}/{ev.kuota ?? 0} peserta
                            </div>
                          </div>
                          <ChevronRight className="w-4 h-4 mref-accent shrink-0 self-center" />
                        </button>
                      );
                    })
                  )}
                </div>
              </div>
            </div>
          )}

          {/* 4. LEADERBOARD */}
          {activeTab === 'leaderboard' && (
            <Suspense
              fallback={
                <div className="min-h-[240px] flex items-center justify-center">
                  <div className="w-6 h-6 rounded-full border-2 border-[#9b0923]/30 border-t-[#9b0923] animate-spin" />
                </div>
              }
            >
              <MemberLeaderboardView
                leaderboardEntries={leaderboardEntries}
                filteredLeaderboard={filteredLeaderboard}
                ambalanLeaderboard={ambalanLeaderboard}
                accountsLoading={accountsLoading}
                search={leaderboardSearch}
                onChangeSearch={setLeaderboardSearch}
                sortMode={leaderboardSort}
                onChangeSort={setLeaderboardSort}
                fallbackAmbalan={data.pengaturanAgenda.namaGugusDepan}
                highlightUid={activeProfile.uid}
                activeEntry={activeActivityEntry}
                karierCount={matchedKarier.length}
                diklatCount={matchedDiklat.length}
                onSelectEntry={(entry) => {
                  const found = directoryMembers.find(
                    (m) => m.key === `acc:${entry.uid}` || m.account?.uid === entry.uid
                  );
                  if (found) {
                    setSelectedPublicMember({
                      ...found,
                      leaderboardEntry: entry,
                      rank: entry.rank,
                    });
                    return;
                  }
                  const target = buildPublicMemberTarget({
                    key: `acc:${entry.uid}`,
                    account: entry.account,
                    anggota: entry.anggotaRecord ?? undefined,
                    pengurusList: Array.isArray(data.pengurus) ? data.pengurus : [],
                    karierList: Array.isArray(data.partisipanKarier) ? data.partisipanKarier : [],
                    diklatList: Array.isArray(data.diklat) ? data.diklat : [],
                    pesertaAgendaCountMap,
                    leaderboardEntry: entry,
                    rank: entry.rank,
                    fallbackAmbalan: data.pengaturanAgenda.namaGugusDepan,
                    selfUid: activeProfile.uid,
                    selfNta: activeProfile.nta,
                  });
                  setSelectedPublicMember(target);
                }}
                onOpenDirectory={() => {
                  setProfileSubView('direktori');
                  setActiveTab('profil');
                }}
                headerRight={headerActionButtons}
                appName={memberAppName}
                appLogoUrl={memberAppLogoUrl}
                previewViewport={previewViewport}
              />
            </Suspense>
          )}

          {/* 5. PROFIL */}
          {activeTab === 'profil' && (
            <div ref={profileTopRef} className="scroll-mt-4">
              <Suspense
                fallback={
                  <div className="min-h-[240px] flex items-center justify-center">
                    <div className="w-6 h-6 rounded-full border-2 border-[#9b0923]/30 border-t-[#9b0923] animate-spin" />
                  </div>
                }
              >
                <MemberProfileView
                appName={memberAppName}
                appLogoUrl={memberAppLogoUrl}
                name={displayAnggota.nama}
                roleBadgeLabel={memberRoleLabel}
                subtitle={data.pengaturanAgenda.namaGugusDepan}
                photoURL={profilePhotoSrc}
                totalPoints={activeActivityEntry.totalPoints}
                rank={memberRankValue}
                kegiatanCount={memberKegiatanCount}
                isGuestPreview={isGuestPreview}
                subView={profileSubView}
                subViewContent={profileSubViewPanel}
                previewViewport={previewViewport}
                unpaidIuranCount={unpaidIuranCount}
                karierCount={matchedKarier.length + matchedDiklat.length}
                totalMembersCount={directoryMembers.length}
                unlockedBadgesCount={
                  [
                    activeActivityEntry.totalPoints >= 300,
                    activeActivityEntry.checkInCount >= 2,
                    activeActivityEntry.streak >= 5,
                    (activeProfile.beritaPublishedCount ?? 0) >= 1 ||
                      activeActivityEntry.beritaReadCount >= 5,
                    matchedKarier.length + matchedDiklat.length >= 1,
                    (activeProfile.activityBreakdown?.beritaShareCount ?? 0) >= 3,
                    activeActivityEntry.kwartirLevelPoints >= 100,
                    isMemberProfileComplete(activeProfile),
                  ].filter(Boolean).length
                }
                profileCompletionPct={Math.round(
                  ([
                    Boolean(activeProfile.nama?.trim()),
                    Boolean(activeProfile.nta && activeProfile.nta !== '-'),
                    Boolean(activeProfile.golongan),
                    Boolean(activeProfile.ambalan?.trim()),
                    Boolean(activeProfile.noTelepon?.trim()),
                    Boolean(activeProfile.alamatLengkap?.trim()),
                    Boolean(profilePhotoSrc),
                  ].filter(Boolean).length /
                    7) *
                    100
                )}
                offlineSavedLabel={offlineVaultSavedAt ? 'Tersimpan' : undefined}
                previewPickerSlot={
                  isGuestPreview && profilePickerOptions.length > 1 ? (
                    <div className="w-full space-y-1.5 text-left">
                      <label className="text-[11px] font-bold mref-muted px-1">
                        Pratinjau Profil Anggota
                      </label>
                      <select
                        value={resolvedPreviewSelection.activeKey}
                        onChange={(e) => {
                          setSelectedPreviewKey(e.target.value);
                          setCopiedNta(false);
                        }}
                        aria-label="Pilih profil anggota yang ditampilkan"
                        className="mref-input w-full px-3.5 py-2 rounded-[20px] text-xs font-bold"
                      >
                        {(filteredProfilePickerOptions.length > 0
                          ? filteredProfilePickerOptions
                          : profilePickerOptions
                        ).map((opt) => (
                          <option key={opt.key} value={opt.key}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  ) : undefined
                }
                onEditAvatar={() => {
                  setProfileSubView('pengaturan');
                }}
                onOpenDataDiri={() => {
                  setIsEditingProfile(false);
                  setProfileSubView('data-anggota');
                }}
                onOpenKta={() => setProfileSubView('kta')}
                onOpenDirektori={() => setProfileSubView('direktori')}
                onOpenPencapaian={() => setProfileSubView('pencapaian')}
                onOpenKarier={() => setProfileSubView('karier')}
                onOpenIuran={() => setProfileSubView('iuran')}
                onOpenInventaris={() => setProfileSubView('inventaris')}
                onOpenAspirasi={() => setProfileSubView('aspirasi')}
                onOpenLeaderboard={() => setActiveTab('leaderboard')}
                onOpenRiwayatKegiatan={() => setActiveTab('agenda')}
                onOpenPengaturan={() => setProfileSubView('pengaturan')}
                onOpenTentang={() => setIsAboutModalOpen(true)}
                onSignOutOrBack={() => {
                  if (isGuestPreview) {
                    onExitToAdminLogin();
                  } else {
                    void handleMemberSignOut();
                  }
                }}
              />
              </Suspense>
            </div>
          )}
            </>
          )}
            </motion.div>
          </AnimatePresence>
        </div>
      </main>

      {/* Mobile & Tablet Labeled Floating Bottom Dock */}
      <MemberBottomDock
        activeTab={activeTab}
        onSelectTab={handleSelectMemberTab}
        unreadCount={totalUnreadNotifCount}
        embeddedInAdmin={embeddedInAdmin}
        previewViewport={previewViewport}
      />

      {/* Tentang Aplikasi Modal */}
      <Modal
        isOpen={isAboutModalOpen}
        onClose={() => setIsAboutModalOpen(false)}
        title={`Tentang ${memberAppName}`}
        subtitle={memberAppTagline}
        maxWidthClass="max-w-md"
      >
        <div className="space-y-4 text-center">
          <div className="w-16 h-16 mx-auto rounded-[20px] bg-white border border-slate-200/80 shadow-md flex items-center justify-center p-2 overflow-hidden">
            {memberAppLogoUrl ? (
              <img
                src={memberAppLogoUrl}
                alt={memberAppName}
                className="w-full h-full object-contain rounded-lg"
              />
            ) : (
              <RamyaLogo alt={memberAppName} className="w-full h-full object-contain" />
            )}
          </div>
          <div className="space-y-1">
            <h3 className="text-lg font-extrabold text-white">
              <span className="font-sipram-brand">{memberAppName}</span> Digital
            </h3>
            <p className="text-xs text-[#AEAEB2] leading-relaxed">
              Sistem Informasi Manajemen Organisasi Gerakan Pramuka untuk{' '}
              {data.pengaturanAgenda.namaGugusDepan}.
            </p>
          </div>
          <div className="rounded-xl bg-[#2C2C2E] border border-white/12 p-3.5 text-left text-xs space-y-1.5">
            <div className="flex justify-between gap-2">
              <span className="text-[#8E8E93]">Organisasi</span>
              <span className="font-semibold text-white text-right truncate">
                {data.pengaturanAgenda.namaGugusDepan}
              </span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-[#8E8E93]">Total Berita</span>
              <span className="font-semibold text-white tabular-nums">{newsItems.length}</span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-[#8E8E93]">Total Agenda</span>
              <span className="font-semibold text-white tabular-nums">{visibleAgendas.length}</span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-[#8E8E93]">Semboyan</span>
              <span className="font-semibold text-[#ff455f]">Satyaku Kudarmakan</span>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => {
                setIsAboutModalOpen(false);
                setIsDownloadModalOpen(true);
              }}
              className="py-2.5 px-3 rounded-xl bg-[#2C2C2E] border border-white/12 text-white text-xs font-semibold cursor-pointer"
            >
              Unduh Aplikasi
            </button>
            <button
              type="button"
              onClick={() => setIsAboutModalOpen(false)}
              className="py-2.5 px-3 rounded-xl bg-[#9b0923] hover:bg-[#b4102e] text-white text-xs font-semibold cursor-pointer"
            >
              Tutup
            </button>
          </div>
        </div>
      </Modal>

      {/* Event Ticket QR Modal */}
      <Modal
        isOpen={Boolean(selectedTicketModal)}
        onClose={() => setSelectedTicketModal(null)}
        title="Tiket & QR Cek-In Kegiatan"
        subtitle={selectedTicketModal?.agenda.nama}
        maxWidthClass="max-w-md"
      >
        {selectedTicketModal && (
          <div className="space-y-4 text-center">
            <div className="bg-white rounded-[20px] p-5 inline-flex flex-col items-center space-y-2 border border-slate-200">
              <QRCodeSVG
                value={selectedTicketModal.peserta.kodeTiket}
                size={196}
                level="M"
                includeMargin={false}
              />
              <div className="text-sm font-mono font-bold text-slate-900 tabular-nums">
                {selectedTicketModal.peserta.kodeTiket}
              </div>
            </div>

            <div className="bg-[#2C2C2E] border border-white/12 rounded-xl p-4 text-left space-y-2 text-xs">
              <div className="flex justify-between gap-2">
                <span className="text-[#8E8E93]">Peserta</span>
                <span className="font-semibold text-white">{selectedTicketModal.peserta.nama}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#8E8E93]">NTA</span>
                <span className="font-mono text-white tabular-nums">
                  {selectedTicketModal.peserta.nta}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#8E8E93]">Akses Tiket</span>
                <span className="font-semibold text-emerald-400">
                  {offlineVaultSavedAt ? 'Tersimpan Offline · Siap Dipindai' : 'Tiket Aktif'}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#8E8E93]">Status Cek-In</span>
                <span
                  className={`font-semibold ${
                    selectedTicketModal.peserta.checkin
                      ? 'text-emerald-400'
                      : selectedTicketModal.peserta.statusKehadiran === 'Izin'
                        ? 'text-amber-300'
                        : 'text-amber-300'
                  }`}
                >
                  {selectedTicketModal.peserta.checkin
                    ? `Hadir (${formatIndonesianDateLong(selectedTicketModal.peserta.waktuCheckin)})`
                    : selectedTicketModal.peserta.statusKehadiran === 'Izin'
                      ? `Izin (${selectedTicketModal.peserta.keteranganIzin || 'Tercatat'})`
                      : 'Belum Cek-In'}
                </span>
              </div>

              {(selectedTicketModal.agenda.sesiDaftar || []).length > 0 && (
                <div className="pt-2 border-t border-white/10 space-y-1.5">
                  <div className="text-[11px] font-semibold text-[#8E8E93]">
                    Progres Presensi Multi-Sesi
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {(selectedTicketModal.agenda.sesiDaftar || []).map((sesi) => {
                      const jam = selectedTicketModal.peserta.sesiCheckin?.[sesi];
                      return (
                        <span
                          key={sesi}
                          className={`px-2 py-0.5 rounded-full text-[10.5px] font-semibold tabular-nums ${
                            jam
                              ? 'bg-emerald-500/20 text-emerald-300'
                              : 'bg-white/10 text-[#AEAEB2]'
                          }`}
                        >
                          {jam ? `✓ ${sesi} (${jam})` : `○ ${sesi}`}
                        </span>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={async () => {
                const url = buildVerificationQrUrl(selectedTicketModal.peserta.kodeTiket);
                try {
                  await navigator.clipboard.writeText(url);
                  onNotify('Tautan verifikasi keaslian tiket/sertifikat disalin.', 'success');
                } catch {
                  onNotify(url, 'info');
                }
              }}
              className="w-full py-2 rounded-xl bg-white/10 hover:bg-white/15 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <QrCode className="w-3.5 h-3.5 text-rose-300" />
              <span>Salin Link Verifikasi Keaslian QR</span>
            </button>

            {selectedTicketModal.peserta.checkin && (
              <button
                type="button"
                disabled={downloadingCertId === selectedTicketModal.agenda.id}
                onClick={() =>
                  void handleDownloadCertificate(
                    selectedTicketModal.agenda,
                    selectedTicketModal.peserta
                  )
                }
                className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 disabled:opacity-60 cursor-pointer"
              >
                <FileBadge2 className="w-4 h-4" />
                <span>
                  {downloadingCertId === selectedTicketModal.agenda.id
                    ? 'Membuat E-Sertifikat...'
                    : 'Unduh E-Sertifikat Kegiatan (PNG)'}
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setSelectedTicketModal(null)}
              className="w-full py-2.5 rounded-xl bg-[#9b0923] hover:bg-[#b4102e] text-white text-xs font-semibold cursor-pointer"
            >
              Tutup
            </button>
          </div>
        )}
      </Modal>

      {/* Modal Izin Tidak Hadir Agenda */}
      <MemberIosModal
        isOpen={Boolean(izinModalAgenda)}
        onClose={() => setIzinModalAgenda(null)}
        eyebrow={izinModalAgenda?.ambalanPenyelenggara || data.pengaturanAgenda.namaGugusDepan}
        title="Ajukan Izin Tidak Hadir"
        icon={<ClipboardCheck className="w-5 h-5" />}
        asForm
        onSubmit={handleSubmitAgendaIzin}
        footer={
          <>
            <button
              type="button"
              onClick={() => setIzinModalAgenda(null)}
              className="mref-pill px-4 py-2 rounded-full text-xs font-bold cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={submittingIzin}
              className="mref-crimson-btn inline-flex items-center gap-1.5 px-5 py-2 rounded-full text-xs font-bold cursor-pointer disabled:opacity-60"
            >
              <Send className="w-3.5 h-3.5" />
              <span>{submittingIzin ? 'Mengirim...' : 'Kirim Izin'}</span>
            </button>
          </>
        }
      >
        {izinModalAgenda && (
          <div className="space-y-3.5">
            <div className="ios-inset-card rounded-[20px] p-3.5 space-y-1 text-xs">
              <div className="font-extrabold mref-ink">{izinModalAgenda.nama}</div>
              <div className="mref-muted">
                {formatIndonesianDateLong(izinModalAgenda.tanggal)} · {izinModalAgenda.lokasi}
              </div>
            </div>
            <div>
              <label className="block text-xs font-bold mref-ink-secondary mb-1.5">
                Kategori Alasan
              </label>
              <select
                value={izinKategori}
                onChange={(e) => setIzinKategori(e.target.value)}
                className="mref-input w-full px-3.5 py-2.5 rounded-[20px] text-sm"
              >
                <option value="Sakit">Sakit</option>
                <option value="Keperluan Keluarga">Keperluan Keluarga</option>
                <option value="Tugas Sekolah/Kampus">Tugas Sekolah/Kampus</option>
                <option value="Lainnya">Lainnya</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold mref-ink-secondary mb-1.5">
                Keterangan Lengkap *
              </label>
              <textarea
                rows={3}
                required
                value={izinAlasan}
                onChange={(e) => setIzinAlasan(e.target.value)}
                placeholder="Tuliskan alasan izin tidak dapat menghadiri kegiatan ini..."
                className="mref-input w-full px-4 py-2.5 rounded-[20px] text-sm resize-none"
              />
            </div>
          </div>
        )}
      </MemberIosModal>

      {isQrScannerOpen && (
        <Suspense fallback={null}>
          <MemberQrScannerModal
            isOpen={isQrScannerOpen}
            onClose={() => setIsQrScannerOpen(false)}
            onDetectedCode={handleQrScannedInMemberApp}
            onNotify={onNotify}
          />
        </Suspense>
      )}

      {/* Modal Kode QR KTA (exact same QR code as inside KTA Digital) */}
      <MemberIosModal
        isOpen={isKtaQrModalOpen}
        onClose={() => setIsKtaQrModalOpen(false)}
        eyebrow="KTA Digital"
        title="Kode QR Anggota"
        icon={<QrCode className="w-5 h-5" />}
        maxWidthClass="sm:max-w-sm"
        footer={
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => {
                setIsKtaQrModalOpen(false);
                setIsEditingProfile(false);
                setProfileSubView('kta');
                setActiveTab('profil');
              }}
              className="w-full py-2.5 px-3 rounded-full bg-[#9b0923] hover:bg-[#800020] text-white text-xs font-semibold transition-colors cursor-pointer"
            >
              Buka KTA Lengkap
            </button>
            <button
              type="button"
              onClick={() => setIsKtaQrModalOpen(false)}
              className="w-full py-2.5 px-3 rounded-full mref-pill text-xs font-semibold cursor-pointer"
            >
              Tutup
            </button>
          </div>
        }
      >
        <div className="px-5 py-4 space-y-4 text-center">
          <div className="inline-flex flex-col items-center gap-2.5 p-5 rounded-[20px] bg-white shadow-[0_8px_24px_-12px_rgba(15,23,42,0.20)]">
            <QRCodeSVG
              value={ktaQrValue}
              size={200}
              level="M"
              bgColor="#ffffff"
              fgColor="#111827"
              includeMargin={false}
            />
            {displayNta && displayNta !== '-' && (
              <div className="text-[12px] font-mono font-bold text-slate-900 tabular-nums tracking-wide">
                {displayNta}
              </div>
            )}
          </div>

          <div className="space-y-1">
            <div className="text-[15px] font-bold mref-ink leading-snug">
              {displayAnggota.nama}
            </div>
            <p className="text-[12px] mref-muted leading-snug">
              {ktaOrganisasi} · {data.pengaturanAgenda.namaGugusDepan}
            </p>
            <p className="text-[11px] mref-muted pt-1 leading-relaxed">
              Tunjukkan kode QR ini untuk verifikasi keanggotaan atau presensi kegiatan. Sama persis dengan kode QR pada KTA Digital Anda.
            </p>
          </div>
        </div>
      </MemberIosModal>

      {selectedPublicMember && (
        <Suspense fallback={null}>
          <MemberPublicProfileModal
            member={selectedPublicMember}
            onClose={() => setSelectedPublicMember(null)}
            onCopyNta={(ntaVal) => {
              if (typeof navigator !== 'undefined' && navigator.clipboard) {
                void navigator.clipboard.writeText(ntaVal);
              }
              onNotify(`NTA ${ntaVal} disalin.`, 'success');
            }}
          />
        </Suspense>
      )}

      {memberAppDownloadModal}
    </div>
    </MotionConfig>
  );
};
