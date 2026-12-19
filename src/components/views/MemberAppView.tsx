import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { User as FirebaseUser, signInWithPopup, signOut } from 'firebase/auth';
import { collection, limit, onSnapshot, query } from 'firebase/firestore';
import {
  Activity,
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Award,
  Bell,
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
  Copy,
  Download,
  Eye,
  EyeOff,
  Flame,
  History,
  IdCard,
  KeyRound,
  Lock,
  LogOut,
  MapPin,
  Medal,
  Megaphone,
  Moon,
  Newspaper,
  Pencil,
  Printer,
  QrCode,
  Search,
  Settings,
  Share2,
  Shield,
  Star,
  Sun,
  Ticket,
  Trash2,
  Trophy,
  Upload,
  UserCheck,
  UserPlus,
  User as UserIcon,
  X,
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
  GenderCode,
  MemberAccountProfile,
  MemberActivityLogEntry,
  PesertaAgenda,
  SipramukaData,
} from '../../types/sipramuka';
import {
  ACTIVITY_POINT_RULES,
  buildMemberLeaderboard,
  computeMemberLeaderboardEntry,
  getActivityTier,
  getLocalTodayDateStr,
  isMemberProfileComplete,
  MAX_RECENT_ACTIVITIES,
  recordDailyMemberVisit,
  recordMemberActivity,
} from '../../utils/activityPoints';
import { compressImageDataUrlForFirestore } from '../../utils/firestoreSync';
import { downloadKartuAnggotaPng } from '../../utils/ktaDownload';
import { buildKtaQrUrl } from '../../utils/ktaQrUtils';
import { mapFirebaseAuthError, saveMemberAccount } from '../../utils/memberAuthSync';
import {
  loadSeenAgendaIds,
  loadSeenAnnouncement,
  saveSeenAgendaIds,
  saveSeenAnnouncement,
} from '../../utils/memberNotifications';
import { KartuAnggotaVirtual } from '../KartuAnggotaVirtual';
import { Modal } from '../Modal';
import { RamyaLogo } from '../RamyaLogo';
import { SipramyaAppDownloadModal } from '../SipramyaAppDownloadModal';

export type MemberTabId = 'beranda' | 'agenda' | 'notifikasi' | 'leaderboard' | 'profil';
export type MemberProfileSubView = 'menu' | 'data-anggota' | 'kta' | 'pengaturan';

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
  onPreviewQrScan?: (code: string) => void;
  onExitToAdminLogin: () => void;
  onNotify: (msg: string, type: 'success' | 'error' | 'info') => void;
}

const inputClass =
  'w-full px-3.5 py-2.5 rounded-lg border border-[#4E2231] bg-[#16070C] text-[#FAF2F5] placeholder:text-[#9C7683] text-sm focus:outline-none focus:border-[#800020] transition-colors';

const KATEGORI_FILTERS: Array<'Semua' | BeritaKategori> = [
  'Semua',
  'Kegiatan',
  'Pengumuman',
  'Prestasi',
  'Bakti Sosial',
];

const AGENDA_STATUS_FILTERS: Array<'Semua' | Agenda['status']> = [
  'Semua',
  'Akan Datang',
  'Berlangsung',
  'Selesai',
];

function getInitials(name: string): string {
  const cleaned = name.replace(/^(Kak|Dr\.|H\.|Hj\.)\s+/gi, '').trim();
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'AG';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

function formatBeritaDate(isoDate: string): string {
  if (!isoDate) return '-';
  const parsed = new Date(isoDate);
  if (Number.isNaN(parsed.getTime())) return isoDate;
  try {
    return new Intl.DateTimeFormat('id-ID', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    }).format(parsed);
  } catch {
    return isoDate;
  }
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

function formatIndonesianDateLong(isoDate?: string): string {
  if (!isoDate) return '-';
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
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
  if (idx < 0 || idx > 11) return isoDate;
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
        className={`${sizeClass} rounded-full object-cover border border-[#4E2231] shrink-0`}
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

const NewsCoverImage: React.FC<{
  src?: string;
  alt: string;
  className?: string;
}> = ({ src, alt, className = 'w-full h-44 object-cover' }) => {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (src && !failed) {
    return (
      <img
        src={src}
        alt={alt}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className={className}
      />
    );
  }

  return (
    <div
      className={`${className} bg-gradient-to-br from-[#800020] via-[#4C0519] to-[#1F0B12] flex flex-col items-center justify-center p-4 text-center`}
    >
      <Newspaper className="w-8 h-8 text-rose-200/80 mb-1.5" />
      <span className="text-[11px] font-medium text-rose-100/80">SIPRAM Info</span>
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
  onPreviewQrScan,
  onExitToAdminLogin,
  onNotify,
}) => {
  const isLight = themeMode === 'light';
  const memberAppAktif = data.pengaturanAgenda.memberAppAktif !== false;
  const memberAgendaSelfRegister = data.pengaturanAgenda.memberAgendaSelfRegister !== false;
  const memberAppPengumuman = (data.pengaturanAgenda.memberAppPengumuman || '').trim();
  const [activeTab, setActiveTab] = useState<MemberTabId>(initialTab);
  const [googleAuthLoading, setGoogleAuthLoading] = useState(false);
  const [credIdentifier, setCredIdentifier] = useState(initialIdentifier);
  const [credPassword, setCredPassword] = useState('');
  const [showCredPassword, setShowCredPassword] = useState(false);
  const [credAuthLoading, setCredAuthLoading] = useState(false);
  const [authError, setAuthError] = useState('');
  const [isDownloadModalOpen, setIsDownloadModalOpen] = useState(initialOpenDownloadModal);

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

  // Agenda state
  const [agendaSearch, setAgendaSearch] = useState('');
  const [agendaStatusFilter, setAgendaStatusFilter] = useState<'Semua' | Agenda['status']>('Semua');
  const [highlightedAgendaId, setHighlightedAgendaId] = useState<number | null>(null);
  const agendaCardRefs = useRef<Record<number, HTMLElement | null>>({});
  const [selectedTicketModal, setSelectedTicketModal] = useState<{
    agenda: Agenda;
    peserta: PesertaAgenda;
  } | null>(null);

  // Notifikasi state
  const [seenAgendaIds, setSeenAgendaIds] = useState<number[]>(() => loadSeenAgendaIds());
  const [seenAnnouncement, setSeenAnnouncement] = useState<string>(() => loadSeenAnnouncement());

  // Leaderboard filter/search/sort state
  const [leaderboardSearch, setLeaderboardSearch] = useState('');
  const [leaderboardGolongan, setLeaderboardGolongan] = useState<
    'Semua' | 'Siaga' | 'Penggalang' | 'Penegak' | 'Pandega'
  >('Semua');
  const [leaderboardSort, setLeaderboardSort] = useState<'total' | 'app' | 'streak' | 'checkin'>(
    'total'
  );

  // Profil / KTA / Pengaturan & Live Preview Accounts state
  const [memberAccounts, setMemberAccounts] = useState<MemberAccountProfile[]>([]);
  const [accountsLoading, setAccountsLoading] = useState(false);
  const [selectedPreviewKey, setSelectedPreviewKey] = useState<string>(initialProfileKey);
  const [profileSubView, setProfileSubView] =
    useState<MemberProfileSubView>(initialProfileSubView);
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
  const ktaCardRef = useRef<HTMLDivElement | null>(null);
  const profileTopRef = useRef<HTMLDivElement | null>(null);

  // Rail collapsible sections (matching KelolaAplikasiView)
  const [railFavoritesOpen, setRailFavoritesOpen] = useState(true);
  const [railSectionsOpen, setRailSectionsOpen] = useState(true);

  useEffect(() => {
    if (initialProfileKey) {
      setSelectedPreviewKey(initialProfileKey);
    }
  }, [initialProfileKey]);

  useEffect(() => {
    setProfileSubView(initialProfileSubView);
  }, [initialProfileSubView]);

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
        const rows = snap.docs.map((d) => d.data() as MemberAccountProfile);
        rows.sort((a, b) => (b.registeredAt || '').localeCompare(a.registeredAt || ''));
        setMemberAccounts(rows);
        setAccountsLoading(false);
      },
      () => {
        setAccountsLoading(false);
      }
    );
    return () => unsub();
  }, [isPreviewMode, Boolean(memberProfile)]);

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
    const names = data.organisasi
      .map((o) => o.nama.trim())
      .filter((val, idx, arr) => Boolean(val) && arr.indexOf(val) === idx);
    return names.length > 0
      ? names
      : ['Ambalan Pangeran Diponegoro', 'Ambalan Cut Nyak Dien', 'Dewan Kerja Ranting'];
  }, [data.organisasi]);

  const matchedAnggotaByUser = useMemo(() => {
    const emailLower = (firebaseUser?.email || memberProfile?.email || '').trim().toLowerCase();
    const ntaUpper = (memberProfile?.nta || '').trim().toUpperCase();
    return (
      data.anggota.find(
        (a) =>
          (memberProfile?.anggotaId && a.id === memberProfile.anggotaId) ||
          (ntaUpper && a.nta.trim().toUpperCase() === ntaUpper) ||
          (emailLower && (a.email || '').trim().toLowerCase() === emailLower)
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
    for (const ang of data.anggota) {
      if (
        linkedAnggotaIds.has(ang.id) ||
        (ang.nta && linkedNtas.has(ang.nta.trim().toLowerCase()))
      ) {
        continue;
      }
      options.push({
        key: `ang:${ang.id}`,
        label: ang.nama,
        sublabel: `${ang.nta || 'Tanpa NTA'} · ${ang.ambalan}`,
      });
    }
    return options;
  }, [memberAccounts, data.anggota]);

  const filteredProfilePickerOptions = useMemo(() => {
    const q = accountSearch.trim().toLowerCase();
    if (!q) return profilePickerOptions;
    return profilePickerOptions.filter(
      (opt) => opt.label.toLowerCase().includes(q) || opt.sublabel.toLowerCase().includes(q)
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
        anggotaRecord =
          (account.anggotaId !== undefined
            ? data.anggota.find((a) => a.id === account!.anggotaId)
            : undefined) ||
          (account.nta
            ? data.anggota.find(
                (a) => a.nta.trim().toLowerCase() === account!.nta!.trim().toLowerCase()
              )
            : undefined) ||
          data.anggota.find(
            (a) =>
              Boolean(a.email) &&
              a.email!.trim().toLowerCase() === account!.email.trim().toLowerCase()
          ) ||
          data.anggota.find(
            (a) => a.nama.trim().toLowerCase() === account!.nama.trim().toLowerCase()
          ) ||
          null;
      }
    } else if (activeKey.startsWith('ang:')) {
      const id = Number(activeKey.slice(4));
      anggotaRecord = data.anggota.find((a) => a.id === id) ?? null;
      if (anggotaRecord) {
        account =
          memberAccounts.find(
            (acc) =>
              acc.anggotaId === anggotaRecord!.id ||
              (Boolean(acc.nta) &&
                acc.nta!.trim().toLowerCase() === anggotaRecord!.nta.trim().toLowerCase())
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
    const source = data.berita && data.berita.length > 0 ? data.berita : INITIAL_SEED_DATA.berita;
    return [...source].sort((a, b) => {
      if (Boolean(a.unggulan) !== Boolean(b.unggulan)) {
        return a.unggulan ? -1 : 1;
      }
      return b.tanggal.localeCompare(a.tanggal) || b.id - a.id;
    });
  }, [data.berita]);

  const filteredNews = useMemo(() => {
    const q = newsSearch.trim().toLowerCase();
    return newsItems.filter((item) => {
      const catMatch = newsCategory === 'Semua' || item.kategori === newsCategory;
      const textMatch =
        !q ||
        item.judul.toLowerCase().includes(q) ||
        item.ringkasan.toLowerCase().includes(q) ||
        item.penulis.toLowerCase().includes(q);
      return catMatch && textMatch;
    });
  }, [newsItems, newsCategory, newsSearch]);

  const heroBerita = filteredNews[0] ?? null;
  const secondaryBerita = filteredNews.slice(1);

  const pengumumanFeed = useMemo(
    () => newsItems.filter((item) => item.kategori === 'Pengumuman'),
    [newsItems]
  );

  const filteredAgendas = useMemo(() => {
    const q = agendaSearch.trim().toLowerCase();
    return data.agenda.filter((ev) => {
      const statusOk = agendaStatusFilter === 'Semua' || ev.status === agendaStatusFilter;
      const textOk =
        !q ||
        ev.nama.toLowerCase().includes(q) ||
        ev.lokasi.toLowerCase().includes(q) ||
        (ev.kode ?? '').toLowerCase().includes(q);
      return statusOk && textOk;
    });
  }, [data.agenda, agendaSearch, agendaStatusFilter]);

  const openAgendaItems = useMemo(
    () =>
      [...data.agenda]
        .filter((ev) => ev.status !== 'Selesai')
        .sort((a, b) => b.id - a.id),
    [data.agenda]
  );

  const unreadAgendaCount = useMemo(
    () => openAgendaItems.filter((ev) => !seenAgendaIds.includes(ev.id)).length,
    [openAgendaItems, seenAgendaIds]
  );

  const leaderboardEntries = useMemo(
    () => buildMemberLeaderboard(memberAccounts, data),
    [memberAccounts, data]
  );

  const filteredLeaderboard = useMemo(() => {
    const q = leaderboardSearch.trim().toLowerCase();
    const list = leaderboardEntries.filter((entry) => {
      const golMatch =
        leaderboardGolongan === 'Semua' || entry.account.golongan === leaderboardGolongan;
      const textMatch =
        !q ||
        entry.account.nama.toLowerCase().includes(q) ||
        (entry.account.nta || '').toLowerCase().includes(q) ||
        (entry.account.ambalan || '').toLowerCase().includes(q) ||
        (entry.account.email || '').toLowerCase().includes(q);
      return golMatch && textMatch;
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
  }, [leaderboardEntries, leaderboardSearch, leaderboardGolongan, leaderboardSort]);

  const leaderboardSummary = useMemo(() => {
    const count = leaderboardEntries.length;
    const sumPoints = leaderboardEntries.reduce((acc, e) => acc + e.totalPoints, 0);
    const avgPoints = count > 0 ? Math.round(sumPoints / count) : 0;
    const topEntry = leaderboardEntries[0] ?? null;
    return { count, sumPoints, avgPoints, topEntry };
  }, [leaderboardEntries]);

  const activeActivityEntryMemo = useMemo(() => {
    if (!effectiveProfile) return null;
    const matched = leaderboardEntries.find((entry) => entry.uid === effectiveProfile.uid);
    if (matched) return matched;
    return {
      ...computeMemberLeaderboardEntry(effectiveProfile, data),
      rank: leaderboardEntries.length > 0 ? leaderboardEntries.length + 1 : 1,
    };
  }, [leaderboardEntries, effectiveProfile, data]);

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
    const cleanId = credIdentifier.trim();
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
        photoURL: firebaseUser?.photoURL || memberProfile?.photoURL || undefined,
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

  const findMemberTicketForAgenda = (ev: Agenda): PesertaAgenda | undefined => {
    if (!effectiveProfile || isGuestPreview) return undefined;
    const memberNta = (effectiveProfile.nta || '').trim().toUpperCase();
    const memberName = effectiveProfile.nama.trim().toLowerCase();
    const agendaNameLower = ev.nama.trim().toLowerCase();

    return data.pesertaAgenda.find((p) => {
      const pAcara = p.acara.trim().toLowerCase();
      const sameEvent =
        pAcara === agendaNameLower ||
        agendaNameLower.includes(pAcara) ||
        pAcara.includes(agendaNameLower);
      if (!sameEvent) return false;
      const sameNta = Boolean(memberNta && p.nta.trim().toUpperCase() === memberNta);
      const sameName = p.nama.trim().toLowerCase() === memberName;
      return sameNta || sameName;
    });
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
    const existing = findMemberTicketForAgenda(ev);
    if (existing) {
      setSelectedTicketModal({ agenda: ev, peserta: existing });
      return;
    }
    if (!memberAgendaSelfRegister) {
      onNotify('Pendaftaran mandiri kegiatan sedang ditutup oleh pengurus.', 'info');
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
      effectiveProfile.nta?.trim() || `MBR-${effectiveProfile.uid.slice(0, 6).toUpperCase()}`;
    onAddPesertaAgenda({
      nama: effectiveProfile.nama,
      nta: memberNta,
      acara: ev.nama,
      sangga: effectiveProfile.ambalan || data.pengaturanAgenda.namaGugusDepan,
    });

    if (!isGuestPreview && memberProfile && !memberProfile.uid.startsWith('preview-')) {
      void recordMemberActivity(memberProfile, {
        type: 'register_agenda',
        label: `Daftar agenda: ${ev.nama}`,
        points: ACTIVITY_POINT_RULES.REGISTER_AGENDA,
        refId: String(ev.id),
      })
        .then(({ updated, awardedPoints }) => {
          if (awardedPoints > 0) {
            onProfileSaved(updated);
            onNotify(`+${awardedPoints} Poin Aktivitas untuk pendaftaran agenda!`, 'success');
          }
        })
        .catch(() => {
          // Non-blocking point sync
        });
    }
  };

  const handleOpenArticle = (article: BeritaItem) => {
    setSelectedArticle(article);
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
    onClearInitialDownloadModal?.();
  };

  const memberAppDownloadModal = (
    <SipramyaAppDownloadModal
      isOpen={isDownloadModalOpen}
      onClose={handleCloseDownloadModal}
      pwaInstall={pwaInstall}
      onNotify={onNotify}
    />
  );

  // Loading auth / Firestore profile gate (bypassed during admin preview)
  if (!isPreviewMode && (authChecking || profileLoading)) {
    return (
      <div className="relative min-h-screen w-full app-glass-canvas text-[#F8EEF1] flex items-center justify-center p-6">
        <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden" aria-hidden="true">
          <div className="glass-orb glass-orb-1" />
          <div className="glass-orb glass-orb-2" />
        </div>
        <div className="relative z-10 bg-[#1F0B12] border border-[#3D1A26] rounded-2xl px-8 py-7 text-center space-y-3 max-w-sm w-full">
          <div className="w-9 h-9 mx-auto rounded-full border-2 border-rose-500/30 border-t-rose-400 animate-spin" />
          <h2 className="text-sm font-semibold text-white">Memuat...</h2>
          <p className="text-xs text-[#B894A1]">Mohon tunggu sebentar...</p>
        </div>
      </div>
    );
  }

  // Gate 0: Maintenance / Non-aktif from Kelola Aplikasi configuration (bypassed during admin preview)
  if (!isPreviewMode && !memberAppAktif) {
    return (
      <div className="relative min-h-screen w-full app-glass-canvas text-[#F8EEF1] flex flex-col justify-between p-4 sm:p-6">
        <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden" aria-hidden="true">
          <div className="glass-orb glass-orb-1" />
          <div className="glass-orb glass-orb-2" />
        </div>

        <div className="relative z-10 flex items-center justify-between max-w-5xl w-full mx-auto">
          <button
            type="button"
            onClick={onExitToAdminLogin}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#1F0B12] border border-[#3D1A26] hover:border-[#5E283B] text-xs font-medium text-[#DFC7CF] hover:text-white transition-colors"
          >
            <Shield className="w-3.5 h-3.5 text-rose-300" />
            <span>{isPreviewMode ? 'Kembali ke Dashboard' : 'Portal Pengurus'}</span>
          </button>

          <button
            type="button"
            onClick={() => onToggleTheme(isLight ? 'dark' : 'light')}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#1F0B12] border border-[#3D1A26] hover:border-[#5E283B] text-xs font-medium text-[#DFC7CF] hover:text-white transition-colors"
          >
            {isLight ? <Moon className="w-3.5 h-3.5" /> : <Sun className="w-3.5 h-3.5" />}
            <span>{isLight ? 'Mode Gelap' : 'Mode Terang'}</span>
          </button>
        </div>

        <div className="relative z-10 max-w-md w-full mx-auto bg-[#1F0B12] border border-[#3D1A26] rounded-2xl p-6 sm:p-8 text-center space-y-4">
          <div className="mx-auto flex items-center justify-center">
            <AlertCircle className="w-6 h-6 text-rose-300" />
          </div>
          <div className="space-y-1.5">
            <h1 className="text-lg font-bold text-white">Aplikasi Anggota Sedang Dinonaktifkan</h1>
            <p className="text-xs text-[#B894A1] leading-relaxed">
              Akses aplikasi anggota sementara dinonaktifkan oleh pengurus{' '}
              {data.pengaturanAgenda.namaGugusDepan}. Silakan coba lagi nanti atau hubungi admin.
            </p>
          </div>
          {memberAppPengumuman && (
            <div className="rounded-xl bg-[#16070C] border border-[#4E2231] px-4 py-3 text-xs text-[#DFC7CF] text-left">
              <div className="font-semibold text-amber-300 mb-1">Pesan Pengurus</div>
              <p>{memberAppPengumuman}</p>
            </div>
          )}
          <button
            type="button"
            onClick={onExitToAdminLogin}
            className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-[#800020] to-[#4C0519] text-white text-xs font-semibold"
          >
            {isPreviewMode ? 'Kembali ke Kelola Aplikasi' : 'Masuk Portal Pengurus'}
          </button>
        </div>

        <footer className="relative z-10 text-center text-[11px] text-[#9C7683] pb-2">
          © 2026 SIPRAM · Aplikasi Anggota Pramuka
        </footer>
        {memberAppDownloadModal}
      </div>
    );
  }

  // Gate 1: Sign in with member credentials (username/password) or Google (bypassed in admin preview)
  if (!isPreviewMode && !memberProfile && (!firebaseUser || Boolean(authUser))) {
    return (
      <div className="relative min-h-screen w-full overflow-y-auto app-glass-canvas text-[#F8EEF1] flex flex-col justify-between p-4 sm:p-6">
        <div
          className="pointer-events-none fixed inset-0 z-0 overflow-hidden no-print"
          aria-hidden="true"
        >
          <div className="glass-orb glass-orb-1" />
          <div className="glass-orb glass-orb-2" />
          <div className="glass-orb glass-orb-3" />
        </div>

        <div className="relative z-10 flex items-center justify-between max-w-6xl w-full mx-auto">
          <button
            type="button"
            onClick={onExitToAdminLogin}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#1F0B12] border border-[#3D1A26] hover:border-[#5E283B] text-xs font-medium text-[#DFC7CF] hover:text-white transition-colors"
          >
            <Shield className="w-3.5 h-3.5 text-rose-300" />
            <span>{isPreviewMode || authUser ? 'Kembali ke Dashboard' : 'Portal Pengurus'}</span>
          </button>

          <button
            type="button"
            onClick={() => onToggleTheme(isLight ? 'dark' : 'light')}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#1F0B12] border border-[#3D1A26] hover:border-[#5E283B] text-xs font-medium text-[#DFC7CF] hover:text-white transition-colors"
          >
            {isLight ? <Moon className="w-3.5 h-3.5" /> : <Sun className="w-3.5 h-3.5" />}
            <span>{isLight ? 'Mode Gelap' : 'Mode Terang'}</span>
          </button>
        </div>

        <div className="relative z-10 w-full max-w-md mx-auto my-8">
          <div className="bg-[#1F0B12] rounded-2xl border border-[#3D1A26] p-6 sm:p-8 space-y-6">
            <div className="flex flex-col items-center text-center space-y-3">
              <div className="h-16 flex items-center justify-center">
                <RamyaLogo
                  alt="Logo Ramya Ratgata Selaawi"
                  className="h-16 w-auto object-contain"
                />
              </div>
              <div>
                <h1 className="text-2xl font-extrabold tracking-tight text-white">SIPRAM</h1>
                <p className="text-xs text-[#B894A1] mt-1">
                  Aplikasi Anggota Gerakan Pramuka
                </p>
                <p className="text-[11px] font-medium text-rose-300 mt-0.5">
                  {data.pengaturanAgenda.namaGugusDepan}
                </p>
              </div>
            </div>

            <div className="border-t border-[#331520] pt-5 space-y-4">
              {authError && (
                <div
                  role="alert"
                  className="rounded-lg border border-rose-700/50 bg-[#2E0A12] px-3.5 py-2.5 flex items-start gap-2.5 text-xs text-rose-200"
                >
                  <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                  <span>{authError}</span>
                </div>
              )}

              {initialIdentifier && !authError && (
                <div
                  role="status"
                  className="rounded-lg border border-emerald-600/40 bg-emerald-950/35 px-3.5 py-2.5 flex items-start gap-2.5 text-xs text-emerald-200"
                >
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                  <span>
                    Username Anda sudah diisi otomatis. Masukkan{' '}
                    <strong className="text-white">Password Default</strong> dari kartu atau email
                    pendaftaran Anda.
                  </span>
                </div>
              )}

              <form onSubmit={handleMemberCredentialSignIn} className="space-y-4">
                <div className="space-y-1">
                  <h2 className="text-base font-semibold text-white">Masuk Aplikasi Anggota</h2>
                  <p className="text-xs text-[#B894A1]">
                    Masukkan username/email dan kata sandi akun anggota Anda.
                  </p>
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="member-login-identifier"
                    className="block text-xs font-medium text-[#E5CDD5]"
                  >
                    Username atau Email
                  </label>
                  <div className="relative">
                    <UserIcon className="w-4 h-4 text-[#9C7683] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="member-login-identifier"
                      type="text"
                      autoComplete="username"
                      value={credIdentifier}
                      onChange={(e) => setCredIdentifier(e.target.value)}
                      placeholder="username atau email@domain.com"
                      className="w-full pl-10 pr-3.5 py-2.5 rounded-lg border border-[#4E2231] bg-[#16070C] text-[#FAF2F5] placeholder:text-[#9C7683] text-sm focus:outline-none focus:border-[#800020] transition-colors"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="member-login-password"
                    className="block text-xs font-medium text-[#E5CDD5]"
                  >
                    Kata Sandi
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-[#9C7683] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="member-login-password"
                      type={showCredPassword ? 'text' : 'password'}
                      autoComplete="current-password"
                      value={credPassword}
                      onChange={(e) => setCredPassword(e.target.value)}
                      placeholder="Masukkan kata sandi"
                      className="w-full pl-10 pr-10 py-2.5 rounded-lg border border-[#4E2231] bg-[#16070C] text-[#FAF2F5] placeholder:text-[#9C7683] text-sm focus:outline-none focus:border-[#800020] transition-colors"
                    />
                    <button
                      type="button"
                      onClick={() => setShowCredPassword((v) => !v)}
                      aria-label={
                        showCredPassword ? 'Sembunyikan kata sandi' : 'Lihat kata sandi'
                      }
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-[#9C7683] hover:text-white transition-colors"
                    >
                      {showCredPassword ? (
                        <EyeOff className="w-4 h-4" />
                      ) : (
                        <Eye className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={credAuthLoading || googleAuthLoading}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-gradient-to-r from-[#800020] to-[#4C0519] hover:from-[#9B1234] hover:to-[#630922] disabled:opacity-60 text-white text-sm font-semibold transition-all cursor-pointer"
                >
                  <span>
                    {credAuthLoading ? 'Memverifikasi...' : 'Masuk ke Aplikasi Anggota'}
                  </span>
                  {!credAuthLoading && <ArrowRight className="w-4 h-4" />}
                </button>

                <div className="flex items-center justify-end gap-3 text-[11px] text-[#B894A1] pt-1">
                  <span className="inline-flex items-center gap-1 text-[#9C7683] text-right">
                    <Shield className="w-3 h-3 shrink-0 text-rose-300" />
                    <span>Autentikasi Akun Anggota &amp; Google</span>
                  </span>
                </div>
              </form>

              <div className="relative flex items-center py-0.5">
                <div className="flex-1 border-t border-[#331520]" />
                <span className="px-3 text-[11px] font-medium text-[#9C7683]">atau</span>
                <div className="flex-1 border-t border-[#331520]" />
              </div>

              <button
                type="button"
                disabled={googleAuthLoading || credAuthLoading}
                onClick={handleGoogleSignIn}
                className="w-full inline-flex items-center justify-center gap-3 px-4 py-2.5 rounded-lg bg-white hover:bg-slate-100 disabled:opacity-60 text-slate-900 font-semibold text-sm shadow-sm border border-slate-200 transition-colors cursor-pointer"
              >
                <GoogleLogoIcon className="w-4 h-4 shrink-0" />
                <span>
                  {googleAuthLoading ? 'Menghubungkan ke Google...' : 'Masuk dengan Google'}
                </span>
              </button>
            </div>

            <div className="border-t border-[#331520] pt-4 space-y-2.5">
              {onOpenPublicRegistrationForm && (
                <button
                  type="button"
                  onClick={onOpenPublicRegistrationForm}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#800020]/50 to-[#4C0519]/50 border border-[#800020]/40 hover:border-rose-400 text-xs font-semibold text-white transition-all shadow-sm cursor-pointer"
                >
                  <UserPlus className="w-4 h-4 text-rose-300 shrink-0" />
                  <span>Daftar Anggota Baru (Formulir Terbuka Tanpa Login)</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => setIsDownloadModalOpen(true)}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#16070C] border border-[#4E2231] hover:border-[#5E283B] text-xs font-semibold text-[#FAF2F5] transition-colors cursor-pointer"
              >
                <Download className="w-4 h-4 text-rose-300 shrink-0" />
                <span>Unduh Aplikasi SIPRAM</span>
              </button>
            </div>
          </div>
        </div>

        <footer className="relative z-10 text-center text-[11px] text-[#9C7683] pb-2">
          © 2026 Anamsel Creative Studio. All rights reserved.
        </footer>
        {memberAppDownloadModal}
      </div>
    );
  }

  // Gate 2: Signed in with Google for the first time -> complete member profile (bypassed in admin preview)
  if (!isPreviewMode && !memberProfile && firebaseUser) {
    return (
      <div className="relative min-h-screen w-full overflow-y-auto app-glass-canvas text-[#F8EEF1] p-4 sm:p-6">
        <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden" aria-hidden="true">
          <div className="glass-orb glass-orb-1" />
          <div className="glass-orb glass-orb-2" />
        </div>

        <div className="relative z-10 max-w-2xl mx-auto my-4 space-y-5">
          <div className="flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={handleMemberSignOut}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#1F0B12] border border-[#3D1A26] text-xs font-medium text-[#DFC7CF] hover:text-white transition-colors"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Ganti Akun Google</span>
            </button>

            <button
              type="button"
              onClick={() => onToggleTheme(isLight ? 'dark' : 'light')}
              className="inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-[#1F0B12] border border-[#3D1A26] text-xs font-medium text-[#DFC7CF] hover:text-white transition-colors"
            >
              {isLight ? <Moon className="w-3.5 h-3.5" /> : <Sun className="w-3.5 h-3.5" />}
              <span>{isLight ? 'Mode Gelap' : 'Mode Terang'}</span>
            </button>
          </div>

          <div className="bg-[#1F0B12] border border-[#3D1A26] rounded-2xl p-6 sm:p-8 space-y-6">
            <div className="flex items-center gap-4 border-b border-[#331520] pb-5">
              <MemberAvatar
                photoURL={firebaseUser.photoURL || undefined}
                name={firebaseUser.displayName || firebaseUser.email || 'Anggota'}
                sizeClass="w-14 h-14"
                textClass="text-base"
              />
              <div className="min-w-0">
                <h1 className="text-lg sm:text-xl font-bold text-white">
                  Lengkapi Pendaftaran Anggota
                </h1>
                <p className="text-xs text-[#B894A1] truncate mt-0.5">
                  Akun Google terverifikasi · {firebaseUser.email}
                </p>
              </div>
            </div>

            <form onSubmit={handleSaveOnboardingOrProfile} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#E5CDD5] mb-1.5">
                    Nama Lengkap <span className="text-rose-400">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={nama}
                    onChange={(e) => setNama(e.target.value)}
                    placeholder="Nama lengkap sesuai KTA"
                    className={inputClass}
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#E5CDD5] mb-1.5">
                    No. HP / WhatsApp
                  </label>
                  <input
                    type="tel"
                    value={noTelepon}
                    onChange={(e) => setNoTelepon(e.target.value)}
                    placeholder="08xxxxxxxxxx"
                    className={inputClass}
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#E5CDD5] mb-1.5">
                    Putra / Putri
                  </label>
                  <select
                    value={gender}
                    onChange={(e) => setGender(e.target.value as GenderCode)}
                    className={inputClass}
                  >
                    <option value="Pa">Putra (Pa)</option>
                    <option value="Pi">Putri (Pi)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#E5CDD5] mb-1.5">
                    Golongan Kepramukaan
                  </label>
                  <select
                    value={golongan}
                    onChange={(e) =>
                      setGolongan(
                        e.target.value as 'Siaga' | 'Penggalang' | 'Penegak' | 'Pandega'
                      )
                    }
                    className={inputClass}
                  >
                    <option value="Siaga">Siaga</option>
                    <option value="Penggalang">Penggalang</option>
                    <option value="Penegak">Penegak</option>
                    <option value="Pandega">Pandega</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#E5CDD5] mb-1.5">
                    Tingkatan SKU
                  </label>
                  <select
                    value={tingkatan}
                    onChange={(e) =>
                      setTingkatan(
                        e.target.value as 'Calon' | 'Bantara' | 'Laksana' | 'Garuda' | '-'
                      )
                    }
                    className={inputClass}
                  >
                    <option value="Calon">Calon</option>
                    <option value="Bantara">Bantara</option>
                    <option value="Laksana">Laksana</option>
                    <option value="Garuda">Garuda</option>
                    <option value="-">Lainnya / Belum Ada</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#E5CDD5] mb-1.5">
                    Ambalan / Satuan
                  </label>
                  <select
                    value={ambalan}
                    onChange={(e) => setAmbalan(e.target.value)}
                    className={inputClass}
                  >
                    {organisasiOptions.map((orgName) => (
                      <option key={orgName} value={orgName}>
                        {orgName}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#E5CDD5] mb-1.5">
                    Pangkalan / Sekolah
                  </label>
                  <input
                    type="text"
                    value={pangkalan}
                    onChange={(e) => setPangkalan(e.target.value)}
                    placeholder="Contoh: SMA Negeri 1 Selaawi"
                    className={inputClass}
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#E5CDD5] mb-1.5">
                    No. Tanda Anggota (NTA) — Opsional
                  </label>
                  <input
                    type="text"
                    value={nta}
                    onChange={(e) => setNta(e.target.value)}
                    placeholder="Kosongkan jika belum punya NTA"
                    className={inputClass}
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#E5CDD5] mb-1.5">
                  Alamat Lengkap
                </label>
                <input
                  type="text"
                  value={alamatLengkap}
                  onChange={(e) => setAlamatLengkap(e.target.value)}
                  placeholder="Kp. / Jalan, Desa/Kelurahan, Kecamatan"
                  className={inputClass}
                />
              </div>

              <div className="pt-2">
                <button
                  type="submit"
                  disabled={savingProfile}
                  className="w-full min-h-[46px] inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-gradient-to-r from-[#800020] to-[#4C0519] hover:from-[#9B1234] hover:to-[#630922] disabled:opacity-60 text-white font-semibold text-sm transition-all"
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
  const activeProfile = effectiveProfile!;
  const displayNta = activeProfile.nta || effectiveMatchedAnggota?.nta || 'CALON-ANGGOTA';
  const ktaQrValue = buildKtaQrUrl(displayNta);
  const memberAppUrl =
    typeof window !== 'undefined' ? `${window.location.origin}/?app=anggota` : '/?app=anggota';

  const kategoriCounts: Record<BeritaKategori, number> = {
    Kegiatan: 0,
    Pengumuman: 0,
    Prestasi: 0,
    'Bakti Sosial': 0,
  };
  for (const item of newsItems) {
    kategoriCounts[item.kategori] = (kategoriCounts[item.kategori] || 0) + 1;
  }

  const displayAnggota: Anggota = effectiveMatchedAnggota
    ? {
        ...effectiveMatchedAnggota,
        foto:
          effectiveMatchedAnggota.foto ||
          activeProfile.photoURL ||
          firebaseUser?.photoURL ||
          undefined,
        email: effectiveMatchedAnggota.email || activeProfile.email,
        noTelepon: effectiveMatchedAnggota.noTelepon || activeProfile.noTelepon,
        alamatLengkap: effectiveMatchedAnggota.alamatLengkap || activeProfile.alamatLengkap,
        nama: activeProfile.nama || effectiveMatchedAnggota.nama,
        nta: activeProfile.nta || effectiveMatchedAnggota.nta,
        gender: activeProfile.gender || effectiveMatchedAnggota.gender,
        golongan: activeProfile.golongan || effectiveMatchedAnggota.golongan,
        tingkatan: activeProfile.tingkatan || effectiveMatchedAnggota.tingkatan,
        ambalan: activeProfile.ambalan || effectiveMatchedAnggota.ambalan,
        pangkalan: activeProfile.pangkalan || effectiveMatchedAnggota.pangkalan,
      }
    : {
        id: activeProfile.anggotaId ?? -1,
        nta: activeProfile.nta || '-',
        nama: activeProfile.nama,
        gender: activeProfile.gender || 'Pa',
        golongan: activeProfile.golongan || 'Penegak',
        tingkatan: activeProfile.tingkatan || 'Calon',
        ambalan: activeProfile.ambalan || data.pengaturanAgenda.namaGugusDepan,
        pangkalan: activeProfile.pangkalan || data.pengaturanAgenda.namaGugusDepan,
        status: 'Aktif',
        noTelepon: activeProfile.noTelepon,
        email: activeProfile.email,
        alamatLengkap: activeProfile.alamatLengkap,
        foto: activeProfile.photoURL || firebaseUser?.photoURL || undefined,
      };

  const matchedPengurus =
    displayAnggota.nta && displayAnggota.nta !== '-'
      ? data.pengurus.find(
          (p) => p.nta.trim().toLowerCase() === displayAnggota.nta.trim().toLowerCase()
        )
      : undefined;
  const matchedKarier =
    displayAnggota.nta && displayAnggota.nta !== '-'
      ? data.partisipanKarier.filter(
          (k) => k.nta.trim().toLowerCase() === displayAnggota.nta.trim().toLowerCase()
        )
      : [];
  const matchedAgendaHistory =
    displayAnggota.nta && displayAnggota.nta !== '-'
      ? data.pesertaAgenda.filter(
          (a) => a.nta.trim().toLowerCase() === displayAnggota.nta.trim().toLowerCase()
        )
      : [];
  const matchedOrgLogo = displayAnggota.ambalan?.trim()
    ? data.organisasi.find(
        (o) =>
          o.nama.toLowerCase().includes(displayAnggota.ambalan.trim().toLowerCase()) ||
          displayAnggota.ambalan.trim().toLowerCase().includes(o.nama.toLowerCase())
      )?.logo
    : undefined;
  const ktaOrganisasi = displayAnggota.ambalan?.trim()
    ? /^ambalan\b/i.test(displayAnggota.ambalan.trim())
      ? displayAnggota.ambalan.trim()
      : `Ambalan ${displayAnggota.ambalan.trim()}`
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
  const profileBannerSrc =
    newsItems[0]?.gambar || '/src/assets/images/berita_perkemahan_pramuka_1797616443205.jpg';

  const activeActivityEntry = activeActivityEntryMemo ?? {
    ...computeMemberLeaderboardEntry(activeProfile, data),
    rank: leaderboardEntries.length > 0 ? leaderboardEntries.length + 1 : 1,
  };

  const activeTierToneClass =
    activeActivityEntry.tier.tone === 'amber'
      ? 'text-amber-500'
      : activeActivityEntry.tier.tone === 'emerald'
        ? 'text-emerald-500'
        : activeActivityEntry.tier.tone === 'burgundy'
          ? 'news-accent'
          : 'news-muted';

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

  const navItems: Array<{
    id: MemberTabId;
    label: string;
    shortLabel: string;
    railLabel: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: 'beranda', label: 'Berita', shortLabel: 'Berita', railLabel: 'Berita', icon: Newspaper },
    { id: 'agenda', label: 'Agenda', shortLabel: 'Agenda', railLabel: 'Agenda', icon: CalendarDays },
    { id: 'notifikasi', label: 'Notifikasi', shortLabel: 'Notif', railLabel: 'Notifikasi', icon: Bell },
    { id: 'leaderboard', label: 'Leaderboard', shortLabel: 'Peringkat', railLabel: 'Leaderboard', icon: Trophy },
    { id: 'profil', label: 'Profil & Akun', shortLabel: 'Profil', railLabel: 'Profil & Akun', icon: UserIcon },
  ];

  const activeSearchValue =
    activeTab === 'agenda'
      ? agendaSearch
      : activeTab === 'leaderboard'
        ? leaderboardSearch
        : activeTab === 'profil' && isGuestPreview
          ? accountSearch
          : newsSearch;

  const activeSearchPlaceholder =
    activeTab === 'agenda'
      ? 'Cari nama agenda atau lokasi...'
      : activeTab === 'leaderboard'
        ? 'Cari nama anggota, NTA, atau ambalan...'
        : activeTab === 'profil' && isGuestPreview
          ? 'Cari nama, email Google, NTA...'
          : 'Cari judul berita atau penulis...';

  const handleActiveSearchChange = (value: string) => {
    if (activeTab === 'agenda') {
      setAgendaSearch(value);
    } else if (activeTab === 'leaderboard') {
      setLeaderboardSearch(value);
    } else if (activeTab === 'profil' && isGuestPreview) {
      setAccountSearch(value);
    } else {
      setNewsSearch(value);
      if (activeTab !== 'beranda') {
        setActiveTab('beranda');
      }
    }
  };

  const upcomingAgendas = data.agenda.filter((a) => a.status !== 'Selesai').slice(0, 3);

  return (
    <div className="news-editorial relative h-[100dvh] w-full app-glass-canvas flex flex-col overflow-hidden print:h-auto print:overflow-visible">
      <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden no-print" aria-hidden="true">
        <div className="glass-orb glass-orb-1" />
        <div className="glass-orb glass-orb-2" />
      </div>

      {/* Main Content matching KelolaAplikasiView (.news-editorial + mobile zoom-out) */}
      <main className="relative z-10 flex-1 w-full overflow-y-auto overscroll-y-contain">
        <div className="w-full max-w-[1280px] mx-auto px-4 sm:px-6 pt-4 sm:pt-6 pb-28 lg:pb-10 space-y-5">
          {/* Desktop: Submenu Horizontal di Atas Tampilan Aplikasi Anggota (Ikon + Nama) */}
          <div className="hidden lg:block no-print">
            <nav
              role="tablist"
              aria-orientation="horizontal"
              aria-label="Menu Anggota"
              className="news-card rounded-xl p-1.5 inline-flex flex-wrap items-center gap-1"
            >
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <motion.button
                    key={item.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    aria-current={active ? 'page' : undefined}
                    whileTap={{ scale: 0.96 }}
                    transition={{ type: 'spring', stiffness: 460, damping: 32, mass: 0.78 }}
                    onClick={() => setActiveTab(item.id)}
                    className={`relative inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-[13px] font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                      active
                        ? 'news-nav-btn-active text-white'
                        : 'news-ink-secondary hover:news-ink hover:bg-slate-500/10'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="member-top-pill"
                        transition={{ type: 'spring', stiffness: 460, damping: 32, mass: 0.78 }}
                        className="pointer-events-none absolute inset-0 rounded-lg news-nav-active"
                        aria-hidden="true"
                      />
                    )}
                    <motion.span
                      animate={{ scale: active ? 1.08 : 1 }}
                      transition={{ type: 'spring', stiffness: 460, damping: 32, mass: 0.78 }}
                      className="relative z-10 flex items-center shrink-0"
                    >
                      <Icon className={`w-4 h-4 ${active ? 'text-white' : 'news-muted'}`} />
                    </motion.span>
                    <span className="relative z-10">{item.railLabel}</span>
                  </motion.button>
                );
              })}
            </nav>
          </div>

          <div className="kelola-mobile-zoom grid grid-cols-1 lg:grid-cols-12 gap-6 xl:gap-8 items-start">
            {/* PRIMARY EDITORIAL COLUMN */}
            <div className="lg:col-span-8 min-w-0 space-y-5">
              {/* Top Action Bar (Identical layout to KelolaAplikasiView) */}
              <header className="flex items-center justify-between lg:justify-end gap-3 px-1">
                <div className="flex lg:hidden items-center gap-2.5 min-w-0">
                  <RamyaLogo
                    alt="Logo Ramya Ratgata Selaawi"
                    className="h-9 w-auto object-contain shrink-0"
                  />
                  <div className="min-w-0 leading-tight">
                    <div className="text-sm font-extrabold tracking-tight news-ink truncate">
                      SIPRAM
                    </div>
                    <div className="text-[11px] font-medium news-muted truncate">
                      {isPreviewMode ? 'Pratinjau Aplikasi' : 'Aplikasi Anggota'}
                    </div>
                  </div>
                </div>

                {isPreviewMode && (
                  <span className="hidden lg:inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-bold news-accent-soft news-accent border news-hairline whitespace-nowrap mr-auto">
                    Pratinjau Tanpa Login
                  </span>
                )}

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setIsDownloadModalOpen(true)}
                    className="news-pill-filter inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-bold whitespace-nowrap min-h-[40px]"
                    title="Unduh SIPRAM"
                  >
                    <Download className="w-3.5 h-3.5 news-accent shrink-0" />
                    <span className="hidden sm:inline">Unduh SIPRAM</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onToggleTheme(isLight ? 'dark' : 'light')}
                    className="news-pill-filter inline-flex items-center justify-center w-10 h-10 rounded-full shrink-0"
                    aria-label={isLight ? 'Aktifkan Mode Gelap' : 'Aktifkan Mode Terang'}
                    title={isLight ? 'Mode Gelap' : 'Mode Terang'}
                  >
                    {isLight ? (
                      <Moon className="w-4 h-4 news-ink" />
                    ) : (
                      <Sun className="w-4 h-4 news-ink" />
                    )}
                  </button>

                  {isPreviewMode && (
                    <button
                      type="button"
                      onClick={onExitToAdminLogin}
                      className="news-pill-filter inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-bold whitespace-nowrap min-h-[40px]"
                    >
                      <ArrowLeft className="w-3.5 h-3.5 news-accent shrink-0" />
                      <span>Kembali</span>
                    </button>
                  )}
                </div>
              </header>

              {/* Live Maintenance Notice during Preview when memberAppAktif is toggled OFF in Kelola Aplikasi */}
              {isPreviewMode && !memberAppAktif && (
                <div className="rounded-3xl p-4 flex items-start gap-3 border border-rose-500/40 bg-rose-500/10">
                  <AlertCircle className="w-5 h-5 text-rose-500 shrink-0 mt-0.5" />
                  <div className="min-w-0">
                    <div className="text-xs font-extrabold text-rose-500">
                      Aplikasi Anggota Dalam Mode Pemeliharaan
                    </div>
                    <p className="text-xs news-ink-secondary mt-0.5 leading-relaxed">
                      Pengaturan &ldquo;Aktifkan Aplikasi Anggota&rdquo; sedang dimatikan di Kelola
                      Aplikasi. Anggota yang membuka tautan langsung akan melihat layar pemeliharaan.
                    </p>
                  </div>
                </div>
              )}

              {/* Desktop / Tablet Inline Search Bar (Hidden on Mobile; tablet uses floating bottom dock) */}
              <div className="hidden md:flex items-center justify-between gap-3">

                {(activeTab === 'beranda' ||
                  activeTab === 'agenda' ||
                  activeTab === 'leaderboard' ||
                  (activeTab === 'profil' && isGuestPreview)) && (
                  <div className="relative flex-1 lg:max-w-sm">
                    <Search className="w-4 h-4 news-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={activeSearchValue}
                      onChange={(e) => handleActiveSearchChange(e.target.value)}
                      placeholder={activeSearchPlaceholder}
                      className="news-input w-full pl-10 pr-9 py-2.5 rounded-full text-xs font-medium"
                    />
                    {activeSearchValue && (
                      <button
                        type="button"
                        onClick={() => handleActiveSearchChange('')}
                        aria-label="Hapus pencarian"
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-full news-muted hover:news-ink"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                )}
              </div>

              {/* =========================================================
                  1. BERITA (IDENTICAL TO KELOLA APLIKASI)
                 ========================================================= */}
              {activeTab === 'beranda' && (
                <div className="space-y-6">
                  {/* Category Filter Pills */}
                  <div className="flex items-center gap-2 overflow-x-auto news-no-scrollbar pb-1 -mx-1 px-1">
                    {KATEGORI_FILTERS.map((cat) => {
                      const active = newsCategory === cat;
                      return (
                        <button
                          key={cat}
                          type="button"
                          onClick={() => setNewsCategory(cat)}
                          className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-bold whitespace-nowrap shrink-0 min-h-[38px] ${
                            active ? 'news-pill-filter-active' : 'news-pill-filter'
                          }`}
                        >
                          <span>{cat}</span>
                          {cat !== 'Semua' && (
                            <span className="opacity-65 tabular-nums text-[11px]">
                              {kategoriCounts[cat]}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>

                  {/* Mobile Search Input */}
                  <div className="md:hidden relative">
                    <Search className="w-4 h-4 news-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={newsSearch}
                      onChange={(e) => setNewsSearch(e.target.value)}
                      placeholder="Cari judul berita atau penulis..."
                      className="news-input w-full pl-10 pr-9 py-2.5 rounded-full text-xs font-medium"
                    />
                    {newsSearch && (
                      <button
                        type="button"
                        onClick={() => setNewsSearch('')}
                        aria-label="Hapus pencarian"
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-full news-muted hover:news-ink"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  {/* Live Pinned Pengumuman Banner */}
                  {memberAppPengumuman && (
                    <div className="rounded-3xl p-4 sm:p-5 flex items-start gap-3 news-accent-soft border news-hairline">
                      <Megaphone className="w-5 h-5 news-accent shrink-0 mt-0.5" />
                      <div className="min-w-0">
                        <div className="text-xs font-extrabold news-accent">Pengumuman Pengurus</div>
                        <p className="text-xs sm:text-sm news-ink mt-1 leading-relaxed">
                          {memberAppPengumuman}
                        </p>
                      </div>
                    </div>
                  )}

                  {/* Section Header */}
                  <div className="flex flex-wrap items-end justify-between gap-3 px-1">
                    <div>
                      <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight news-accent">
                        Berita Utama
                      </h2>
                      <p className="text-xs news-muted mt-0.5 tabular-nums">
                        {filteredNews.length} berita aktif tayang untuk anggota{' '}
                        {data.pengaturanAgenda.namaGugusDepan}
                      </p>
                    </div>
                  </div>

                  {/* News Cards */}
                  {!heroBerita ? (
                    <div className="news-card rounded-3xl p-10 text-center space-y-2.5">
                      <Newspaper className="w-9 h-9 mx-auto news-muted opacity-70" />
                      <div className="text-sm font-bold news-ink">Tidak ada berita yang sesuai</div>
                      <p className="text-xs news-muted max-w-sm mx-auto">
                        Ubah kata kunci pencarian atau pilih kategori Semua untuk melihat kabar terbaru.
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-5">
                      {/* HERO FEATURED STORY CARD */}
                      <article
                        onClick={() => handleOpenArticle(heroBerita)}
                        className="group cursor-pointer news-card news-card-interactive rounded-3xl overflow-hidden flex flex-col"
                      >
                        <div className="relative aspect-[16/10] sm:aspect-[16/9] lg:aspect-[21/10] overflow-hidden bg-slate-900/10">
                          <NewsCoverImage
                            src={heroBerita.gambar}
                            alt={heroBerita.judul}
                            className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-300"
                          />
                        </div>

                        <div className="p-5 sm:p-6 space-y-3">
                          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                            <div className="flex items-center gap-2 min-w-0">
                              <span className="font-extrabold news-ink tracking-tight truncate">
                                {heroBerita.penulis}
                              </span>
                              <span className="news-muted" aria-hidden="true">
                                ·
                              </span>
                              <span className="news-accent font-bold whitespace-nowrap">
                                {heroBerita.kategori}
                              </span>
                              <span className="news-muted" aria-hidden="true">
                                ·
                              </span>
                              <span className="news-muted tabular-nums whitespace-nowrap">
                                {heroBerita.tanggal}
                              </span>
                            </div>
                            {heroBerita.unggulan && (
                              <span className="inline-flex items-center gap-1 text-[11px] font-bold news-accent whitespace-nowrap">
                                <Star className="w-3.5 h-3.5 fill-current" />
                                <span>Utama</span>
                              </span>
                            )}
                          </div>

                          <h3 className="text-xl sm:text-2xl lg:text-[26px] font-extrabold tracking-tight news-ink leading-snug [text-wrap:balance]">
                            {heroBerita.judul}
                          </h3>

                          <p className="text-sm news-ink-secondary leading-relaxed line-clamp-2 max-w-3xl">
                            {heroBerita.ringkasan}
                          </p>

                          <div className="pt-3 border-t news-hairline flex flex-wrap items-center justify-between gap-3">
                            <span className="text-xs font-bold news-accent">Baca selengkapnya →</span>

                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                void handleShareArticle(heroBerita);
                              }}
                              className="news-pill-filter inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold"
                            >
                              <Share2 className="w-3.5 h-3.5" />
                              <span>Bagikan</span>
                            </button>
                          </div>
                        </div>
                      </article>

                      {/* SECONDARY COMPACT HORIZONTAL STORY CARDS */}
                      {secondaryBerita.length > 0 && (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          {secondaryBerita.map((item) => (
                            <article
                              key={item.id}
                              onClick={() => handleOpenArticle(item)}
                              className="group cursor-pointer news-card news-card-interactive rounded-3xl p-4 sm:p-5 flex flex-col justify-between gap-4"
                            >
                              <div className="flex items-start justify-between gap-3.5">
                                <div className="min-w-0 flex-1 space-y-1.5">
                                  <div className="flex items-center gap-1.5 text-[11px] font-semibold">
                                    <span className="news-ink font-bold truncate">{item.penulis}</span>
                                    <span className="news-muted" aria-hidden="true">
                                      ·
                                    </span>
                                    <span className="news-accent shrink-0">{item.kategori}</span>
                                  </div>
                                  <h3 className="text-[15px] sm:text-base font-extrabold news-ink leading-snug line-clamp-3">
                                    {item.judul}
                                  </h3>
                                  <p className="text-xs news-muted line-clamp-2 leading-relaxed">
                                    {item.ringkasan}
                                  </p>
                                </div>

                                <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-2xl overflow-hidden shrink-0 bg-slate-900/10">
                                  <NewsCoverImage
                                    src={item.gambar}
                                    alt={item.judul}
                                    className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                                  />
                                </div>
                              </div>

                              <div className="pt-3 border-t news-hairline flex items-center justify-between gap-2 text-[11px]">
                                <div className="flex items-center gap-2 news-muted tabular-nums min-w-0">
                                  <span>{item.tanggal}</span>
                                  {item.unggulan && (
                                    <>
                                      <span aria-hidden="true">·</span>
                                      <span className="inline-flex items-center gap-1 font-bold news-accent">
                                        <Star className="w-3 h-3 fill-current" />
                                        <span>Utama</span>
                                      </span>
                                    </>
                                  )}
                                </div>
                                <span className="font-bold news-accent shrink-0">Baca →</span>
                              </div>
                            </article>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* =========================================================
                  2. AGENDA (IDENTICAL TO KELOLA APLIKASI)
                 ========================================================= */}
              {activeTab === 'agenda' && (
                <div className="space-y-5">
                  <div className="flex items-center gap-2 overflow-x-auto news-no-scrollbar pb-1 -mx-1 px-1">
                    {AGENDA_STATUS_FILTERS.map((st) => {
                      const active = agendaStatusFilter === st;
                      return (
                        <button
                          key={st}
                          type="button"
                          onClick={() => setAgendaStatusFilter(st)}
                          className={`px-4 py-2 rounded-full text-xs font-bold whitespace-nowrap shrink-0 min-h-[38px] ${
                            active ? 'news-pill-filter-active' : 'news-pill-filter'
                          }`}
                        >
                          {st}
                        </button>
                      );
                    })}
                  </div>

                  {/* Mobile Search Input */}
                  <div className="md:hidden relative">
                    <Search className="w-4 h-4 news-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={agendaSearch}
                      onChange={(e) => setAgendaSearch(e.target.value)}
                      placeholder="Cari nama agenda atau lokasi..."
                      className="news-input w-full pl-10 pr-9 py-2.5 rounded-full text-xs font-medium"
                    />
                    {agendaSearch && (
                      <button
                        type="button"
                        onClick={() => setAgendaSearch('')}
                        aria-label="Hapus pencarian"
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-full news-muted hover:news-ink"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  <div className="flex items-baseline justify-between px-1">
                    <div>
                      <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight news-ink">
                        Untuk Anggota
                      </h2>
                      <p className="text-xs news-muted mt-0.5 tabular-nums">
                        {filteredAgendas.length} kegiatan ditampilkan dari {data.agenda.length} agenda
                        terdaftar
                      </p>
                    </div>
                  </div>

                  {filteredAgendas.length === 0 ? (
                    <div className="news-card rounded-3xl p-10 text-center space-y-2.5">
                      <CalendarDays className="w-9 h-9 mx-auto news-muted opacity-70" />
                      <div className="text-sm font-bold news-ink">
                        Tidak ada agenda pada filter ini
                      </div>
                      <p className="text-xs news-muted max-w-sm mx-auto">
                        Agenda kegiatan baru dari pembina dan dewan kerja akan tampil otomatis di sini.
                      </p>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {filteredAgendas.map((ev) => {
                        const pct =
                          ev.kuota > 0
                            ? Math.min(100, Math.round((ev.terdaftar / ev.kuota) * 100))
                            : 0;
                        const ticket = findMemberTicketForAgenda(ev);
                        const isHighlighted = highlightedAgendaId === ev.id;
                        const statusTone =
                          ev.status === 'Pendaftaran Dibuka'
                            ? 'text-emerald-500'
                            : ev.status === 'Selesai'
                              ? 'news-muted'
                              : 'news-accent';

                        return (
                          <article
                            key={ev.id}
                            ref={(el) => {
                              agendaCardRefs.current[ev.id] = el;
                            }}
                            className={`news-card news-card-interactive rounded-3xl p-5 flex flex-col justify-between gap-4 scroll-mt-24 transition-shadow duration-300 ${
                              isHighlighted
                                ? 'ring-2 ring-rose-500 shadow-lg shadow-rose-500/20'
                                : ''
                            }`}
                          >
                            <div className="space-y-3">
                              <div className="flex items-start justify-between gap-3">
                                <div className="min-w-0 space-y-0.5">
                                  <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-bold">
                                    <span className={statusTone}>{ev.status}</span>
                                    {ev.kode && (
                                      <>
                                        <span className="news-muted" aria-hidden="true">
                                          ·
                                        </span>
                                        <span className="news-accent tabular-nums">{ev.kode}</span>
                                      </>
                                    )}
                                  </div>
                                  <h3 className="text-base font-extrabold news-ink leading-snug">
                                    {ev.nama}
                                  </h3>
                                </div>
                                <span className="text-xs font-extrabold news-ink tabular-nums shrink-0">
                                  {ev.terdaftar}/{ev.kuota}
                                </span>
                              </div>

                              <div className="space-y-1.5 text-xs news-ink-secondary">
                                <div className="flex items-center gap-2">
                                  <CalendarDays className="w-3.5 h-3.5 news-accent shrink-0" />
                                  <span className="tabular-nums">{ev.tanggal}</span>
                                  {ev.waktu && (
                                    <>
                                      <span className="news-muted" aria-hidden="true">
                                        ·
                                      </span>
                                      <Clock className="w-3.5 h-3.5 news-muted shrink-0" />
                                      <span className="tabular-nums">{ev.waktu}</span>
                                    </>
                                  )}
                                </div>
                                <div className="flex items-center gap-2">
                                  <MapPin className="w-3.5 h-3.5 news-muted shrink-0" />
                                  <span className="truncate">{ev.lokasi}</span>
                                </div>
                              </div>

                              {ev.catatan && (
                                <p className="text-xs news-muted leading-relaxed rounded-2xl border news-hairline p-3">
                                  {ev.catatan}
                                </p>
                              )}

                              <div className="space-y-1">
                                <div className="flex items-center justify-between text-[11px] news-muted tabular-nums">
                                  <span>Keterisian Kuota</span>
                                  <span className="font-bold news-ink">{pct}%</span>
                                </div>
                                <div className="w-full h-1.5 rounded-full bg-slate-500/20 overflow-hidden">
                                  <div
                                    style={{ width: `${pct}%` }}
                                    className="h-full rounded-full news-accent-bg transition-all duration-300"
                                  />
                                </div>
                              </div>
                            </div>

                            <div className="pt-3 border-t news-hairline flex flex-wrap items-center justify-between gap-2.5">
                              {ticket ? (
                                <>
                                  <div className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-500">
                                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                                    <span>
                                      {ticket.checkin
                                        ? `Sudah Cek-In (${ticket.waktuCheckin})`
                                        : `Tiket ${ticket.kodeTiket}`}
                                    </span>
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setSelectedTicketModal({ agenda: ev, peserta: ticket })
                                    }
                                    className="news-pill-filter inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-bold"
                                  >
                                    <QrCode className="w-3.5 h-3.5 news-accent" />
                                    <span>Lihat Tiket QR</span>
                                  </button>
                                </>
                              ) : ev.status === 'Selesai' ? (
                                <span className="text-xs font-medium news-muted">
                                  Kegiatan telah selesai
                                </span>
                              ) : !memberAgendaSelfRegister ? (
                                <span className="text-xs font-medium news-muted">
                                  Pendaftaran mandiri ditutup pengurus
                                </span>
                              ) : (
                                <>
                                  <span className="text-xs font-medium news-muted">
                                    {ev.terdaftar >= ev.kuota
                                      ? 'Kuota penuh'
                                      : 'Terbuka untuk anggota'}
                                  </span>
                                  <button
                                    type="button"
                                    disabled={ev.terdaftar >= ev.kuota}
                                    onClick={() => handleRegisterToAgenda(ev)}
                                    className="news-btn-accent inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-bold disabled:opacity-50"
                                  >
                                    <Ticket className="w-3.5 h-3.5" />
                                    <span>Daftar Kegiatan</span>
                                  </button>
                                </>
                              )}
                            </div>
                          </article>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* =========================================================
                  3. NOTIFIKASI (MIRRORS KELOLA APLIKASI NOTIFIKASI & LIVE STATUS)
                 ========================================================= */}
              {activeTab === 'notifikasi' && (
                <div className="space-y-4 max-w-[560px]">
                  {/* iOS 27 Notification Center Top Row */}
                  <div className="flex items-center justify-between gap-3 px-1">
                    <div className="min-w-0">
                      <h2 className="text-[22px] leading-tight font-bold tracking-[-0.02em] news-ink">
                        Notifikasi
                      </h2>
                      <p className="text-[12px] news-muted tabular-nums mt-0.5">
                        {openAgendaItems.length + pengumumanFeed.length} pemberitahuan
                        {totalUnreadNotifCount > 0 ? ` · ${totalUnreadNotifCount} belum dibaca` : ''}
                      </p>
                    </div>
                    {totalUnreadNotifCount > 0 && (
                      <button
                        type="button"
                        onClick={handleMarkAllNotifRead}
                        className="px-3 py-1.5 rounded-full text-[12px] font-semibold news-pill-filter whitespace-nowrap shrink-0"
                      >
                        Tandai Dibaca
                      </button>
                    )}
                  </div>

                  {/* Status Aplikasi Anggota — Single Compact iOS 27 Banner */}
                  <div className="ios27-notif-card px-3.5 py-3 flex items-center gap-3">
                    <div
                      className={
                        memberAppAktif ? 'ios27-notif-icon-status-on' : 'ios27-notif-icon-status-off'
                      }
                      aria-hidden="true"
                    >
                      <Bell className="w-[18px] h-[18px]" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="text-[13.5px] font-semibold tracking-[-0.01em] news-ink truncate">
                          Aplikasi Anggota
                        </span>
                        <span
                          className={`text-[11px] font-semibold shrink-0 ${
                            memberAppAktif ? 'text-emerald-400' : 'text-rose-400'
                          }`}
                        >
                          {memberAppAktif ? 'Aktif' : 'Nonaktif'}
                        </span>
                      </div>
                      <p className="text-[12.5px] news-ink-secondary leading-[1.35] line-clamp-2 mt-0.5">
                        {memberAppAktif
                          ? 'Dapat diakses normal oleh seluruh anggota terdaftar.'
                          : 'Sedang dinonaktifkan (mode pemeliharaan) oleh pengurus.'}
                      </p>
                    </div>
                  </div>

                  {/* Pengumuman Pengurus — Live iOS 27 Banner */}
                  <div className="space-y-2.5 pt-1">
                    <div className="flex items-center justify-between gap-2 px-1.5">
                      <span className="text-[12px] font-semibold news-muted">
                        Pengumuman Pengurus
                      </span>
                      {hasUnreadAnnouncement && (
                        <span className="text-[11px] font-semibold news-accent">Baru</span>
                      )}
                    </div>

                    {memberAppPengumuman ? (
                      <div
                        onClick={() => {
                          setSeenAnnouncement(memberAppPengumuman);
                          saveSeenAnnouncement(memberAppPengumuman);
                        }}
                        className="ios27-notif-card ios27-notif-card-interactive cursor-pointer px-3.5 py-3 flex items-start gap-3"
                      >
                        <div className="ios27-notif-icon-logo" aria-hidden="true">
                          <RamyaLogo
                            alt="SIPRAM"
                            className="h-7 w-7 object-contain"
                          />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-baseline justify-between gap-2">
                            <span className="text-[13.5px] font-semibold tracking-[-0.01em] news-ink truncate">
                              SIPRAM
                            </span>
                            <span className="text-[11px] news-muted shrink-0">
                              {hasUnreadAnnouncement ? 'baru' : 'disematkan'}
                            </span>
                          </div>
                          <p className="text-[13px] news-ink-secondary leading-[1.35] mt-0.5 break-words">
                            {memberAppPengumuman}
                          </p>
                        </div>
                      </div>
                    ) : (
                      <div className="ios27-notif-card px-4 py-3.5 flex items-center gap-3">
                        <div className="ios27-notif-icon-status-off" aria-hidden="true">
                          <Megaphone className="w-[18px] h-[18px]" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="text-[13.5px] font-semibold news-ink">
                            Belum Ada Banner
                          </div>
                          <p className="text-[12.5px] news-muted mt-0.5">
                            Belum ada banner pengumuman aktif dari pengurus.
                          </p>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Agenda Kegiatan Aktif — Stacked iOS 27 Notification Banners */}
                  <div className="space-y-2.5 pt-2">
                    <div className="flex items-center justify-between gap-2 px-1.5">
                      <span className="text-[12px] font-semibold news-muted">
                        Agenda Kegiatan
                      </span>
                      {unreadAgendaCount > 0 && (
                        <span className="text-[11px] font-semibold news-accent tabular-nums">
                          {unreadAgendaCount} baru
                        </span>
                      )}
                    </div>

                    {openAgendaItems.length === 0 ? (
                      <div className="ios27-notif-card px-4 py-4 flex items-center gap-3">
                        <div className="ios27-notif-icon-status-off" aria-hidden="true">
                          <CalendarDays className="w-[18px] h-[18px]" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="text-[13.5px] font-semibold news-ink">
                            Tidak Ada Agenda Baru
                          </div>
                          <p className="text-[12.5px] news-muted mt-0.5">
                            Belum ada agenda kegiatan aktif saat ini.
                          </p>
                        </div>
                      </div>
                    ) : (
                      <div>
                        <div className="space-y-2.5">
                          {openAgendaItems.map((ev) => {
                            const isUnread = !seenAgendaIds.includes(ev.id);
                            return (
                              <button
                                key={ev.id}
                                type="button"
                                onClick={() => handleFocusAgenda(ev.id)}
                                className="w-full text-left ios27-notif-card ios27-notif-card-interactive px-3.5 py-3 flex items-start gap-3"
                              >
                                <div className="ios27-notif-icon-broadcast" aria-hidden="true">
                                  <CalendarDays className="w-[18px] h-[18px]" />
                                </div>
                                <div className="min-w-0 flex-1">
                                  <div className="flex items-baseline justify-between gap-2">
                                    <span className="text-[13.5px] font-semibold tracking-[-0.01em] news-ink truncate">
                                      {ev.nama}
                                    </span>
                                    <span className="text-[11px] news-muted shrink-0 tabular-nums">
                                      {isUnread ? 'baru' : ev.tanggal}
                                    </span>
                                  </div>
                                  <p className="text-[12.5px] news-ink-secondary leading-[1.35] line-clamp-2 mt-0.5">
                                    {ev.tanggal}
                                    {ev.waktu ? ` · ${ev.waktu}` : ''} · {ev.lokasi}
                                  </p>
                                  <div className="text-[11px] font-medium news-muted mt-1 tabular-nums">
                                    {ev.status} · {ev.terdaftar}/{ev.kuota} peserta
                                  </div>
                                </div>
                                <ChevronRight className="w-4 h-4 news-muted shrink-0 self-center" />
                              </button>
                            );
                          })}
                        </div>
                        {openAgendaItems.length > 1 && (
                          <div className="ios27-notif-stack-hint" aria-hidden="true" />
                        )}
                      </div>
                    )}
                  </div>

                  {/* Siaran Pengumuman — Stacked Individual iOS 27 Notification Banners */}
                  <div className="space-y-2.5 pt-2">
                    <div className="flex items-center justify-between gap-2 px-1.5">
                      <span className="text-[12px] font-semibold news-muted">
                        Siaran Pengumuman
                      </span>
                      <span className="text-[11px] news-muted tabular-nums">
                        {pengumumanFeed.length} pesan
                      </span>
                    </div>

                    {pengumumanFeed.length === 0 ? (
                      <div className="ios27-notif-card px-4 py-4 flex items-center gap-3">
                        <div className="ios27-notif-icon-status-off" aria-hidden="true">
                          <Bell className="w-[18px] h-[18px]" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="text-[13.5px] font-semibold news-ink">
                            Tidak Ada Pengumuman
                          </div>
                          <p className="text-[12.5px] news-muted mt-0.5">
                            Belum ada postingan berkategori Pengumuman.
                          </p>
                        </div>
                      </div>
                    ) : (
                      <div>
                        <div className="space-y-2.5">
                          {pengumumanFeed.map((item) => (
                            <button
                              key={item.id}
                              type="button"
                              onClick={() => handleOpenArticle(item)}
                              className="w-full text-left ios27-notif-card ios27-notif-card-interactive px-3.5 py-3 flex items-start gap-3"
                            >
                              <div className="ios27-notif-icon-broadcast" aria-hidden="true">
                                <Bell className="w-[18px] h-[18px]" />
                              </div>
                              <div className="min-w-0 flex-1">
                                <div className="flex items-baseline justify-between gap-2">
                                  <span className="text-[13.5px] font-semibold tracking-[-0.01em] news-ink truncate">
                                    {item.judul}
                                  </span>
                                  <span className="text-[11px] news-muted shrink-0 tabular-nums">
                                    {item.tanggal}
                                  </span>
                                </div>
                                <p className="text-[12.5px] news-ink-secondary leading-[1.35] line-clamp-2 mt-0.5">
                                  {item.ringkasan}
                                </p>
                                <div className="text-[11px] news-muted mt-1 truncate">
                                  {item.penulis}
                                </div>
                              </div>
                              <ChevronRight className="w-4 h-4 news-muted shrink-0 self-center" />
                            </button>
                          ))}
                        </div>
                        {pengumumanFeed.length > 1 && (
                          <div className="ios27-notif-stack-hint" aria-hidden="true" />
                        )}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* =========================================================
                  4. LEADERBOARD KEAKTIFAN & POIN AKTIVITAS ANGGOTA
                 ========================================================= */}
              {activeTab === 'leaderboard' && (
                <div className="space-y-6">
                  {/* Mobile Search Input */}
                  <div className="md:hidden relative">
                    <Search className="w-4 h-4 news-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={leaderboardSearch}
                      onChange={(e) => setLeaderboardSearch(e.target.value)}
                      placeholder="Cari nama anggota, NTA, atau ambalan..."
                      className="news-input w-full pl-10 pr-9 py-2.5 rounded-full text-xs font-medium"
                    />
                    {leaderboardSearch && (
                      <button
                        type="button"
                        onClick={() => setLeaderboardSearch('')}
                        aria-label="Hapus pencarian"
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-full news-muted hover:news-ink"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  {/* Section Header */}
                  <div className="flex flex-wrap items-end justify-between gap-3 px-1">
                    <div>
                      <div className="flex items-center gap-2">
                        <Trophy className="w-5 h-5 text-amber-400 shrink-0" />
                        <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight news-ink">
                          Leaderboard Keaktifan
                        </h2>
                      </div>
                      <p className="text-xs news-muted mt-0.5 tabular-nums">
                        Peringkat {leaderboardSummary.count} akun anggota berdasarkan poin keaktifan aplikasi &amp; kegiatan
                      </p>
                    </div>
                  </div>

                  {/* Ringkasan Poin Saya & Statistik Leaderboard (Single Card Hairline Grid) */}
                  <section className="news-card rounded-3xl p-5 sm:p-6 space-y-5">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <Trophy className="w-4 h-4 text-amber-500 shrink-0" />
                          <h3 className="text-base sm:text-lg font-extrabold news-ink">
                            Poin Aktivitas Saya
                          </h3>
                        </div>
                        <p className="text-xs news-muted mt-0.5">
                          Keaktifan dihitung dari penggunaan aplikasi dan partisipasi kegiatan
                        </p>
                      </div>
                      <div className="text-right tabular-nums">
                        <div className="text-2xl sm:text-3xl font-extrabold news-accent leading-none">
                          {activeActivityEntry.totalPoints.toLocaleString('id-ID')}
                        </div>
                        <div className="text-[11px] font-bold news-muted mt-1">
                          Tingkat{' '}
                          <span className={activeTierToneClass}>
                            {activeActivityEntry.tier.label}
                          </span>
                        </div>
                      </div>
                    </div>

                    {activeActivityEntry.tier.nextTierLabel &&
                    activeActivityEntry.tier.nextTierPoints ? (
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between text-xs tabular-nums">
                          <span className="news-muted font-medium">
                            Menuju tingkat{' '}
                            <span className="font-bold news-ink">
                              {activeActivityEntry.tier.nextTierLabel}
                            </span>
                          </span>
                          <span className="font-bold news-ink">
                            {activeActivityEntry.totalPoints} /{' '}
                            {activeActivityEntry.tier.nextTierPoints} poin
                          </span>
                        </div>
                        <div className="w-full h-2 rounded-full bg-slate-500/20 overflow-hidden">
                          <div
                            style={{
                              width: `${Math.min(
                                100,
                                Math.round(
                                  ((activeActivityEntry.totalPoints -
                                    activeActivityEntry.tier.minPoints) /
                                    Math.max(
                                      1,
                                      activeActivityEntry.tier.nextTierPoints -
                                        activeActivityEntry.tier.minPoints
                                    )) *
                                    100
                                )
                              )}%`,
                            }}
                            className="h-full rounded-full news-accent-bg transition-all duration-300"
                          />
                        </div>
                      </div>
                    ) : (
                      <div className="text-xs font-bold text-amber-500 flex items-center gap-1.5">
                        <Medal className="w-4 h-4 shrink-0" />
                        <span>Anda berada di tingkat keaktifan tertinggi (Pelopor)!</span>
                      </div>
                    )}

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 tabular-nums">
                      <div className="rounded-2xl border news-hairline px-3.5 py-2.5">
                        <div className="text-[11px] news-muted">Peringkat</div>
                        <div className="text-base font-extrabold text-amber-500 mt-0.5">
                          {leaderboardEntries.some((entry) => entry.uid === activeProfile.uid)
                            ? `#${activeActivityEntry.rank}`
                            : '-'}
                          <span className="text-[11px] font-medium news-muted">
                            {leaderboardEntries.length > 0
                              ? ` / ${leaderboardEntries.length}`
                              : ''}
                          </span>
                        </div>
                      </div>
                      <div className="rounded-2xl border news-hairline px-3.5 py-2.5">
                        <div className="text-[11px] news-muted">Streak Harian</div>
                        <div className="text-base font-extrabold news-ink mt-0.5 inline-flex items-center gap-1">
                          <Flame className="w-4 h-4 text-amber-500 shrink-0" />
                          <span>{activeActivityEntry.streak} hari</span>
                        </div>
                      </div>
                      <div className="rounded-2xl border news-hairline px-3.5 py-2.5">
                        <div className="text-[11px] news-muted">Poin Aplikasi</div>
                        <div className="text-base font-extrabold news-accent mt-0.5">
                          {activeActivityEntry.appPoints}
                        </div>
                      </div>
                      <div className="rounded-2xl border news-hairline px-3.5 py-2.5">
                        <div className="text-[11px] news-muted">Kegiatan &amp; SKU</div>
                        <div className="text-base font-extrabold text-emerald-500 mt-0.5">
                          {activeActivityEntry.checkInPoints + activeActivityEntry.karierPoints}
                        </div>
                      </div>
                    </div>
                  </section>

                  {/* Top 3 Podium Cards */}
                  {!accountsLoading && leaderboardEntries.length > 0 && (
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      {leaderboardEntries.slice(0, 3).map((entry) => {
                        const isMe = entry.uid === activeProfile.uid;
                        const rankTone =
                          entry.rank === 1
                            ? 'text-amber-400'
                            : entry.rank === 2
                              ? 'text-emerald-500'
                              : 'news-accent';
                        return (
                          <article
                            key={entry.uid}
                            className={`news-card rounded-3xl p-5 flex flex-col justify-between gap-4 ${
                              isMe ? 'ring-1 ring-[#800020]/50' : ''
                            }`}
                          >
                            <div className="flex items-start justify-between gap-3">
                              <div className="flex items-center gap-3 min-w-0">
                                <MemberAvatar
                                  photoURL={entry.account.photoURL || entry.anggotaRecord?.foto}
                                  name={entry.account.nama}
                                  sizeClass="w-11 h-11"
                                  textClass="text-xs"
                                />
                                <div className="min-w-0">
                                  <div className="flex items-center gap-1.5 text-xs font-extrabold">
                                    <Medal className={`w-4 h-4 shrink-0 ${rankTone}`} />
                                    <span className={`${rankTone} tabular-nums`}>
                                      Peringkat #{entry.rank}
                                    </span>
                                  </div>
                                  <h3 className="text-sm sm:text-base font-extrabold news-ink truncate mt-0.5">
                                    {entry.account.nama}{' '}
                                    {isMe && (
                                      <span className="text-xs font-extrabold news-accent">
                                        (Anda)
                                      </span>
                                    )}
                                  </h3>
                                  <p className="text-[11px] news-muted truncate">
                                    {entry.account.ambalan || data.pengaturanAgenda.namaGugusDepan} ·{' '}
                                    {entry.account.golongan || 'Penegak'}
                                  </p>
                                </div>
                              </div>
                            </div>

                            <div className="pt-3 border-t news-hairline flex items-end justify-between gap-2">
                              <div>
                                <div className={`text-2xl font-extrabold tabular-nums ${rankTone}`}>
                                  {entry.totalPoints.toLocaleString('id-ID')}
                                </div>
                                <div className="text-[11px] font-semibold news-muted">
                                  Poin · {entry.tier.label}
                                </div>
                              </div>
                              <div className="text-right text-[11px] news-muted tabular-nums space-y-0.5">
                                <div>
                                  App {entry.appPoints} · Hadir {entry.checkInPoints}
                                </div>
                                {entry.streak > 0 && (
                                  <div className="inline-flex items-center gap-1 font-bold text-amber-400">
                                    <Flame className="w-3.5 h-3.5" />
                                    <span>{entry.streak} hari streak</span>
                                  </div>
                                )}
                              </div>
                            </div>
                          </article>
                        );
                      })}
                    </div>
                  )}

                  {/* Filters & Sort Controls (Identical to KelolaAplikasiView) */}
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2 overflow-x-auto news-no-scrollbar pb-1">
                      {(['Semua', 'Penegak', 'Pandega', 'Penggalang', 'Siaga'] as const).map(
                        (gol) => {
                          const active = leaderboardGolongan === gol;
                          return (
                            <button
                              key={gol}
                              type="button"
                              onClick={() => setLeaderboardGolongan(gol)}
                              className={`px-3.5 py-1.5 rounded-full text-xs font-bold whitespace-nowrap shrink-0 ${
                                active ? 'news-pill-filter-active' : 'news-pill-filter'
                              }`}
                            >
                              {gol}
                            </button>
                          );
                        }
                      )}
                    </div>

                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold news-muted">Urutkan:</span>
                      <select
                        value={leaderboardSort}
                        onChange={(e) =>
                          setLeaderboardSort(
                            e.target.value as 'total' | 'app' | 'streak' | 'checkin'
                          )
                        }
                        aria-label="Urutkan leaderboard"
                        className="news-input px-3 py-1.5 rounded-full text-xs font-semibold"
                      >
                        <option value="total">Total Poin</option>
                        <option value="app">Poin Aplikasi</option>
                        <option value="streak">Streak Harian</option>
                        <option value="checkin">Kehadiran Agenda</option>
                      </select>
                    </div>
                  </div>

                  {/* Main Ranking List */}
                  <section className="news-card rounded-3xl overflow-hidden">
                    <div className="px-5 sm:px-6 py-4 border-b news-hairline flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Medal className="w-4 h-4 text-amber-500 shrink-0" />
                        <h3 className="text-sm sm:text-base font-extrabold news-ink">
                          Leaderboard Keaktifan Anggota
                        </h3>
                      </div>
                      <span className="text-xs news-muted tabular-nums">
                        {filteredLeaderboard.length} akun
                      </span>
                    </div>

                    {accountsLoading ? (
                      <div className="p-10 text-center space-y-2">
                        <div className="w-7 h-7 mx-auto rounded-full border-2 border-rose-500/30 border-t-rose-500 animate-spin" />
                        <div className="text-xs news-muted">Memuat peringkat poin anggota...</div>
                      </div>
                    ) : filteredLeaderboard.length === 0 ? (
                      <div className="p-10 text-center space-y-2">
                        <Trophy className="w-8 h-8 mx-auto news-muted opacity-70" />
                        <div className="text-sm font-bold news-ink">
                          {leaderboardEntries.length === 0
                            ? 'Belum ada akun aplikasi anggota'
                            : 'Tidak ada anggota yang sesuai filter'}
                        </div>
                        <p className="text-xs news-muted max-w-md mx-auto">
                          {leaderboardEntries.length === 0
                            ? 'Anggota yang masuk ke Aplikasi Anggota otomatis tercatat di sini dan mulai mengumpulkan poin keaktifan.'
                            : 'Ubah kata kunci pencarian atau filter golongan untuk melihat anggota lain.'}
                        </p>
                      </div>
                    ) : (
                      <div className="news-divide">
                        {filteredLeaderboard.map((entry) => {
                          const isMe = entry.uid === activeProfile.uid;
                          const topMax = Math.max(1, leaderboardEntries[0]?.totalPoints ?? 1);
                          const progressPct = Math.min(
                            100,
                            Math.round((entry.totalPoints / topMax) * 100)
                          );
                          const rankColor =
                            entry.rank === 1
                              ? 'text-amber-400'
                              : entry.rank === 2
                                ? 'text-emerald-500'
                                : entry.rank === 3
                                  ? 'news-accent'
                                  : 'news-muted';
                          const tierColor =
                            entry.tier.tone === 'amber'
                              ? 'text-amber-400'
                              : entry.tier.tone === 'emerald'
                                ? 'text-emerald-500'
                                : entry.tier.tone === 'burgundy'
                                  ? 'news-accent'
                                  : 'news-muted';

                          return (
                            <div
                              key={entry.uid}
                              className={`px-4 sm:px-6 py-4 flex items-center justify-between gap-4 transition-colors ${
                                isMe ? 'news-accent-soft' : 'hover:bg-slate-500/5'
                              }`}
                            >
                              <div className="flex items-center gap-3.5 min-w-0 flex-1">
                                <div
                                  className={`w-8 text-center text-sm sm:text-base font-extrabold tabular-nums shrink-0 ${rankColor}`}
                                >
                                  #{entry.rank}
                                </div>

                                <MemberAvatar
                                  photoURL={entry.account.photoURL || entry.anggotaRecord?.foto}
                                  name={entry.account.nama}
                                  sizeClass="w-9 h-9"
                                  textClass="text-xs"
                                />

                                <div className="min-w-0 flex-1 space-y-1">
                                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                                    <span className="text-sm font-extrabold news-ink truncate">
                                      {entry.account.nama}
                                    </span>
                                    {isMe && (
                                      <span className="text-[11px] font-extrabold news-accent shrink-0">
                                        (Anda)
                                      </span>
                                    )}
                                    <span className={`text-[11px] font-bold ${tierColor}`}>
                                      {entry.tier.label}
                                    </span>
                                    {entry.streak > 0 && (
                                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-400 tabular-nums">
                                        <Flame className="w-3 h-3" />
                                        <span>{entry.streak}h</span>
                                      </span>
                                    )}
                                  </div>

                                  <div className="text-[11px] news-muted truncate tabular-nums">
                                    {[
                                      entry.account.golongan || 'Penegak',
                                      entry.account.ambalan || data.pengaturanAgenda.namaGugusDepan,
                                      `App ${entry.appPoints}`,
                                      entry.checkInCount > 0 ? `Hadir ${entry.checkInPoints}` : null,
                                      entry.karierPoints > 0 ? `Karier ${entry.karierPoints}` : null,
                                    ]
                                      .filter(Boolean)
                                      .join(' · ')}
                                  </div>

                                  <div className="w-full max-w-xs h-1.5 rounded-full bg-slate-500/20 overflow-hidden">
                                    <div
                                      style={{ width: `${progressPct}%` }}
                                      className="h-full rounded-full news-accent-bg transition-all duration-300"
                                    />
                                  </div>
                                </div>
                              </div>

                              <div className="text-right shrink-0 tabular-nums">
                                <div className="text-base sm:text-lg font-extrabold news-ink">
                                  {entry.totalPoints.toLocaleString('id-ID')}
                                </div>
                                <div className="text-[11px] news-muted">poin</div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </section>

                  {/* Riwayat Aktivitas Terbaru */}
                  <section className="news-card rounded-3xl overflow-hidden">
                    <div className="px-5 sm:px-6 py-4 border-b news-hairline flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <History className="w-4 h-4 news-accent shrink-0" />
                        <h3 className="text-sm sm:text-base font-extrabold news-ink">
                          Riwayat Aktivitas Saya
                        </h3>
                      </div>
                      <span className="text-xs news-muted tabular-nums">
                        {activeActivityEntry.recentActivities.length} catatan
                      </span>
                    </div>

                    {activeActivityEntry.recentActivities.length === 0 ? (
                      <div className="p-6 text-center space-y-1.5">
                        <Activity className="w-6 h-6 mx-auto news-muted" />
                        <div className="text-xs font-bold news-ink">
                          Belum ada catatan poin aplikasi
                        </div>
                        <p className="text-xs news-muted max-w-sm mx-auto">
                          Baca berita, bagikan informasi, atau daftar agenda untuk mulai mengumpulkan poin aktivitas.
                        </p>
                      </div>
                    ) : (
                      <div className="news-divide">
                        {activeActivityEntry.recentActivities.slice(0, 8).map((log) => (
                          <div
                            key={log.id}
                            className="px-5 sm:px-6 py-3 flex items-center justify-between gap-3"
                          >
                            <div className="min-w-0">
                              <div className="text-xs sm:text-sm font-semibold news-ink truncate">
                                {log.label}
                              </div>
                              <div className="text-[11px] news-muted mt-0.5 tabular-nums">
                                {formatBeritaDate(log.timestamp)}
                              </div>
                            </div>
                            <span
                              className={`text-xs sm:text-sm font-extrabold tabular-nums shrink-0 ${
                                log.points >= 0 ? 'text-emerald-500' : 'news-accent'
                              }`}
                            >
                              {log.points >= 0 ? `+${log.points}` : log.points} poin
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </section>

                  {/* Panduan Aturan Poin Aktivitas */}
                  <section className="news-card rounded-3xl p-5 sm:p-6 space-y-3">
                    <div className="flex items-center gap-2">
                      <Activity className="w-4 h-4 news-accent shrink-0" />
                      <h3 className="text-sm font-extrabold news-ink">
                        Cara Mendapatkan Poin Aktivitas
                      </h3>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                      <div className="py-2 border-b sm:border-b-0 sm:border-r news-hairline sm:pr-3">
                        <div className="font-bold text-amber-400 tabular-nums">
                          +{ACTIVITY_POINT_RULES.DAILY_LOGIN} / hari (+{ACTIVITY_POINT_RULES.STREAK_BONUS} streak)
                        </div>
                        <div className="news-muted mt-0.5">
                          Membuka Aplikasi Anggota setiap hari
                        </div>
                      </div>
                      <div className="py-2 border-b sm:border-b-0 lg:border-r news-hairline sm:pr-3">
                        <div className="font-bold news-accent tabular-nums">
                          +{ACTIVITY_POINT_RULES.READ_BERITA} &amp; +{ACTIVITY_POINT_RULES.SHARE_BERITA} poin
                        </div>
                        <div className="news-muted mt-0.5">
                          Membaca &amp; membagikan berita organisasi
                        </div>
                      </div>
                      <div className="py-2 border-b sm:border-b-0 sm:border-r news-hairline sm:pr-3">
                        <div className="font-bold text-emerald-500 tabular-nums">
                          +{ACTIVITY_POINT_RULES.REGISTER_AGENDA} &amp; +{ACTIVITY_POINT_RULES.CHECKIN_AGENDA} poin
                        </div>
                        <div className="news-muted mt-0.5">
                          Mendaftar agenda &amp; hadir Cek-In QR
                        </div>
                      </div>
                      <div className="py-2">
                        <div className="font-bold news-ink tabular-nums">
                          +{ACTIVITY_POINT_RULES.COMPLETE_PROFILE} &amp; Bonus Pengurus
                        </div>
                        <div className="news-muted mt-0.5">
                          Kelengkapan profil, program SKU/TKK &amp; apresiasi
                        </div>
                      </div>
                    </div>
                  </section>
                </div>
              )}

              {/* =========================================================
                  5. PROFIL (SOCIAL BANNER + MEMBER PICKER + DETAIL ANGGOTA & KTA)
                 ========================================================= */}
              {activeTab === 'profil' && (
                <div ref={profileTopRef} className="space-y-5 scroll-mt-4">
                  {/* Mobile Search for Profil Switcher in Preview */}
                  {isGuestPreview && profilePickerOptions.length > 1 && (
                    <div className="md:hidden relative">
                      <Search className="w-4 h-4 news-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="text"
                        value={accountSearch}
                        onChange={(e) => setAccountSearch(e.target.value)}
                        placeholder="Cari nama, email Google, NTA..."
                        className="news-input w-full pl-10 pr-9 py-2.5 rounded-full text-xs font-medium"
                      />
                      {accountSearch && (
                        <button
                          type="button"
                          onClick={() => setAccountSearch('')}
                          aria-label="Hapus pencarian"
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-full news-muted hover:news-ink"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  )}

                  {/* 1. SOCIAL-MEDIA STYLE PROFILE BANNER & AVATAR */}
                  <section className="news-card rounded-3xl overflow-hidden">
                    <div className="relative h-40 sm:h-52 lg:h-56 w-full overflow-hidden">
                      <div className="news-banner-fade-mask absolute inset-0 bg-gradient-to-br from-[#4C0519] via-[#800020] to-[#1A070D]">
                        <NewsCoverImage
                          src={profileBannerSrc}
                          alt="Banner Profil Anggota"
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div
                        aria-hidden="true"
                        className="news-banner-bottom-gradient pointer-events-none absolute inset-0"
                      />
                      {isGuestPreview && profilePickerOptions.length > 1 && (
                        <div className="absolute top-3 right-3 sm:top-4 sm:right-4 z-10 max-w-[230px]">
                          <select
                            value={resolvedPreviewSelection.activeKey}
                            onChange={(e) => {
                              setSelectedPreviewKey(e.target.value);
                              setCopiedNta(false);
                            }}
                            aria-label="Pilih profil anggota yang ditampilkan"
                            className="w-full px-3 py-1.5 rounded-full text-xs font-bold bg-black/55 backdrop-blur-md text-white border border-white/25 focus:outline-none"
                          >
                            {(filteredProfilePickerOptions.length > 0
                              ? filteredProfilePickerOptions
                              : profilePickerOptions
                            ).map((opt) => (
                              <option
                                key={opt.key}
                                value={opt.key}
                                className="text-slate-900 bg-white"
                              >
                                {opt.label}
                              </option>
                            ))}
                          </select>
                        </div>
                      )}
                    </div>

                    <div className="px-5 sm:px-6 pb-6">
                      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 -mt-12 sm:-mt-14 relative z-10">
                        <div className="flex flex-col sm:flex-row sm:items-end gap-4 min-w-0">
                          {profilePhotoSrc ? (
                            <img
                              src={profilePhotoSrc}
                              alt={displayAnggota.nama}
                              referrerPolicy="no-referrer"
                              className="w-24 h-24 sm:w-28 sm:h-28 rounded-full object-cover object-top border-4 border-[var(--news-surface-strong)] bg-slate-900/20 shadow-lg shrink-0"
                            />
                          ) : (
                            <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-full news-accent-bg border-4 border-[var(--news-surface-strong)] flex items-center justify-center text-2xl sm:text-3xl font-extrabold shadow-lg shrink-0">
                              {getInitials(displayAnggota.nama)}
                            </div>
                          )}

                          <div className="min-w-0 pb-0.5 space-y-1">
                            <div className="flex items-center gap-2 min-w-0">
                              <h2 className="text-lg sm:text-2xl font-extrabold uppercase tracking-tight news-ink leading-tight truncate">
                                {displayAnggota.nama}
                              </h2>
                              {displayAnggota.status === 'Aktif' && (
                                <CheckCircle2
                                  className="w-5 h-5 text-emerald-500 shrink-0"
                                  aria-label="Anggota Aktif Terverifikasi"
                                />
                              )}
                            </div>
                            <p className="text-xs sm:text-sm news-muted truncate">
                              {displayAnggota.email || displayAnggota.noTelepon || ktaOrganisasi} ·{' '}
                              {displayAnggota.status}
                            </p>
                            {displayAnggota.nta && displayAnggota.nta !== '-' && (
                              <div className="text-xs font-bold news-accent tabular-nums">
                                NTA {displayAnggota.nta} · {displayAnggota.golongan}{' '}
                                {displayAnggota.tingkatan}
                              </div>
                            )}
                          </div>
                        </div>

                        {!isGuestPreview && (
                          <div className="flex flex-wrap items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() => setIsEditingProfile((prev) => !prev)}
                              className="news-pill-filter inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-bold whitespace-nowrap"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                              <span>{isEditingProfile ? 'Batal Edit' : 'Edit Profil'}</span>
                            </button>
                            <button
                              type="button"
                              onClick={handleMemberSignOut}
                              className="news-pill-filter inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-bold text-rose-500 whitespace-nowrap"
                            >
                              <LogOut className="w-3.5 h-3.5" />
                              <span>Keluar</span>
                            </button>
                          </div>
                        )}
                      </div>

                      <div className="grid grid-cols-4 gap-2 sm:gap-4 pt-5 mt-5 border-t news-hairline text-center tabular-nums">
                        <button
                          type="button"
                          onClick={() => setActiveTab('leaderboard')}
                          className="rounded-xl py-1 hover:bg-slate-500/5 transition-colors"
                        >
                          <div className="text-lg sm:text-xl font-extrabold news-accent">
                            {activeActivityEntry.totalPoints}
                          </div>
                          <div className="text-[11px] font-semibold news-muted">Poin</div>
                        </button>
                        <button
                          type="button"
                          onClick={() => setActiveTab('leaderboard')}
                          className="rounded-xl py-1 hover:bg-slate-500/5 transition-colors"
                        >
                          <div className="text-lg sm:text-xl font-extrabold text-amber-500">
                            {leaderboardEntries.some((entry) => entry.uid === activeProfile.uid)
                              ? `#${activeActivityEntry.rank}`
                              : '-'}
                          </div>
                          <div className="text-[11px] font-semibold news-muted">Peringkat</div>
                        </button>
                        <div className="py-1">
                          <div className="text-lg sm:text-xl font-extrabold news-ink">
                            {data.agenda.length}
                          </div>
                          <div className="text-[11px] font-semibold news-muted">Agenda</div>
                        </div>
                        <div className="py-1">
                          <div className="text-lg sm:text-xl font-extrabold news-ink">
                            {newsItems.length}
                          </div>
                          <div className="text-[11px] font-semibold news-muted">Berita</div>
                        </div>
                      </div>
                    </div>
                  </section>

                  {/* 2. MENU PROFIL & HALAMAN TURUNAN (PROFIL SAYA / KTA / PENGATURAN) */}
                  {profileSubView === 'menu' ? (
                    <section className="news-card rounded-3xl overflow-hidden">
                      <div className="news-divide">
                        <button
                          type="button"
                          onClick={() => setProfileSubView('data-anggota')}
                          className="w-full px-5 sm:px-6 py-4 flex items-center justify-between gap-4 text-left hover:bg-slate-500/5 transition-colors"
                        >
                          <div className="flex items-center gap-3.5 min-w-0">
                            <UserIcon className="w-5 h-5 news-accent shrink-0" />
                            <div className="min-w-0">
                              <div className="text-sm sm:text-base font-extrabold news-ink">
                                Profil Saya
                              </div>
                              <p className="text-xs news-muted truncate">
                                Lihat dan kelola halaman data anggota
                              </p>
                            </div>
                          </div>
                          <ChevronRight className="w-4 h-4 news-muted shrink-0" />
                        </button>

                        <button
                          type="button"
                          onClick={() => setProfileSubView('kta')}
                          className="w-full px-5 sm:px-6 py-4 flex items-center justify-between gap-4 text-left hover:bg-slate-500/5 transition-colors"
                        >
                          <div className="flex items-center gap-3.5 min-w-0">
                            <IdCard className="w-5 h-5 news-accent shrink-0" />
                            <div className="min-w-0">
                              <div className="text-sm sm:text-base font-extrabold news-ink">
                                KTA
                              </div>
                              <p className="text-xs news-muted truncate">
                                Tampilkan Kartu Tanda Anggota Digital &amp; QR
                              </p>
                            </div>
                          </div>
                          <ChevronRight className="w-4 h-4 news-muted shrink-0" />
                        </button>

                        <button
                          type="button"
                          onClick={() => setProfileSubView('pengaturan')}
                          className="w-full px-5 sm:px-6 py-4 flex items-center justify-between gap-4 text-left hover:bg-slate-500/5 transition-colors"
                        >
                          <div className="flex items-center gap-3.5 min-w-0">
                            <Settings className="w-5 h-5 news-accent shrink-0" />
                            <div className="min-w-0">
                              <div className="text-sm sm:text-base font-extrabold news-ink">
                                Pengaturan
                              </div>
                              <p className="text-xs news-muted truncate">
                                Ubah username, foto profil, dan kata sandi login
                              </p>
                            </div>
                          </div>
                          <ChevronRight className="w-4 h-4 news-muted shrink-0" />
                        </button>
                      </div>
                    </section>
                  ) : (
                    <div className="space-y-4">
                      {/* Sub-page Navigation Strip */}
                      <div className="flex flex-wrap items-center justify-between gap-2 px-1">
                        <button
                          type="button"
                          onClick={() => {
                            setIsEditingProfile(false);
                            setProfileSubView('menu');
                          }}
                          className="news-pill-filter inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-bold"
                        >
                          <ArrowLeft className="w-3.5 h-3.5 news-accent" />
                          <span>Menu Profil</span>
                        </button>

                        <div className="flex items-center gap-1.5 overflow-x-auto news-no-scrollbar">
                          {(
                            [
                              { id: 'data-anggota', label: 'Profil Saya' },
                              { id: 'kta', label: 'KTA' },
                              { id: 'pengaturan', label: 'Pengaturan' },
                            ] as const
                          ).map((item) => (
                            <button
                              key={item.id}
                              type="button"
                              onClick={() => {
                                setIsEditingProfile(false);
                                setProfileSubView(item.id);
                              }}
                              className={`px-3.5 py-1.5 rounded-full text-xs font-bold whitespace-nowrap ${
                                profileSubView === item.id
                                  ? 'news-pill-filter-active'
                                  : 'news-pill-filter'
                              }`}
                            >
                              {item.label}
                            </button>
                          ))}
                        </div>
                      </div>

                      {/* SUB-HALAMAN 1: PROFIL SAYA -> DATA ANGGOTA */}
                      {profileSubView === 'data-anggota' && (
                        <section className="news-card rounded-3xl overflow-hidden">
                          <div className="px-5 sm:px-6 py-4 border-b news-hairline flex flex-wrap items-center justify-between gap-2">
                            <div>
                              <h3 className="text-base sm:text-lg font-extrabold news-ink">
                                Data Anggota
                              </h3>
                              <p className="text-xs news-muted">
                                Informasi identitas, data pribadi, alamat, dan keaktifan anggota
                              </p>
                            </div>
                            <span
                              className={`text-xs ${
                                resolvedPreviewSelection.account || !isGuestPreview
                                  ? 'font-bold news-accent'
                                  : 'font-medium news-muted'
                              }`}
                            >
                              {(isGuestPreview ? resolvedPreviewSelection.account : memberProfile)
                                ? (isGuestPreview
                                    ? resolvedPreviewSelection.account?.authProvider
                                    : memberProfile?.authProvider) === 'credentials'
                                  ? 'Akun Anggota Terdaftar'
                                  : 'Akun Google Terhubung'
                                : 'Data dari Kelola Anggota'}
                            </span>
                          </div>

                          <div className="p-5 sm:p-6 space-y-5">
                            {isEditingProfile && !isGuestPreview ? (
                              <form onSubmit={handleSaveOnboardingOrProfile} className="space-y-4">
                                <h4 className="text-base font-extrabold news-ink">
                                  Perbarui Data Anggota
                                </h4>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                                  <div>
                                    <label className="block text-xs font-bold news-ink-secondary mb-1.5">
                                      Nama Lengkap
                                    </label>
                                    <input
                                      type="text"
                                      required
                                      value={nama}
                                      onChange={(e) => setNama(e.target.value)}
                                      className="news-input w-full px-3.5 py-2.5 rounded-2xl text-sm"
                                    />
                                  </div>
                                  <div>
                                    <label className="block text-xs font-bold news-ink-secondary mb-1.5">
                                      No. HP / WhatsApp
                                    </label>
                                    <input
                                      type="tel"
                                      value={noTelepon}
                                      onChange={(e) => setNoTelepon(e.target.value)}
                                      className="news-input w-full px-3.5 py-2.5 rounded-2xl text-sm"
                                    />
                                  </div>
                                  <div>
                                    <label className="block text-xs font-bold news-ink-secondary mb-1.5">
                                      Gender
                                    </label>
                                    <select
                                      value={gender}
                                      onChange={(e) => setGender(e.target.value as GenderCode)}
                                      className="news-input w-full px-3.5 py-2.5 rounded-2xl text-sm"
                                    >
                                      <option value="Pa">Putra (Pa)</option>
                                      <option value="Pi">Putri (Pi)</option>
                                    </select>
                                  </div>
                                  <div>
                                    <label className="block text-xs font-bold news-ink-secondary mb-1.5">
                                      Golongan
                                    </label>
                                    <select
                                      value={golongan}
                                      onChange={(e) =>
                                        setGolongan(
                                          e.target.value as
                                            | 'Siaga'
                                            | 'Penggalang'
                                            | 'Penegak'
                                            | 'Pandega'
                                        )
                                      }
                                      className="news-input w-full px-3.5 py-2.5 rounded-2xl text-sm"
                                    >
                                      <option value="Siaga">Siaga</option>
                                      <option value="Penggalang">Penggalang</option>
                                      <option value="Penegak">Penegak</option>
                                      <option value="Pandega">Pandega</option>
                                    </select>
                                  </div>
                                  <div>
                                    <label className="block text-xs font-bold news-ink-secondary mb-1.5">
                                      Tingkatan
                                    </label>
                                    <select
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
                                      className="news-input w-full px-3.5 py-2.5 rounded-2xl text-sm"
                                    >
                                      <option value="Calon">Calon</option>
                                      <option value="Bantara">Bantara</option>
                                      <option value="Laksana">Laksana</option>
                                      <option value="Garuda">Garuda</option>
                                      <option value="-">-</option>
                                    </select>
                                  </div>
                                  <div>
                                    <label className="block text-xs font-bold news-ink-secondary mb-1.5">
                                      Ambalan / Satuan
                                    </label>
                                    <select
                                      value={ambalan}
                                      onChange={(e) => setAmbalan(e.target.value)}
                                      className="news-input w-full px-3.5 py-2.5 rounded-2xl text-sm"
                                    >
                                      {organisasiOptions.map((orgName) => (
                                        <option key={orgName} value={orgName}>
                                          {orgName}
                                        </option>
                                      ))}
                                    </select>
                                  </div>
                                  <div>
                                    <label className="block text-xs font-bold news-ink-secondary mb-1.5">
                                      Pangkalan
                                    </label>
                                    <input
                                      type="text"
                                      value={pangkalan}
                                      onChange={(e) => setPangkalan(e.target.value)}
                                      className="news-input w-full px-3.5 py-2.5 rounded-2xl text-sm"
                                    />
                                  </div>
                                  <div>
                                    <label className="block text-xs font-bold news-ink-secondary mb-1.5">
                                      No. NTA
                                    </label>
                                    <input
                                      type="text"
                                      value={nta}
                                      onChange={(e) => setNta(e.target.value)}
                                      className="news-input w-full px-3.5 py-2.5 rounded-2xl text-sm"
                                    />
                                  </div>
                                </div>

                                <div>
                                  <label className="block text-xs font-bold news-ink-secondary mb-1.5">
                                    Alamat Lengkap
                                  </label>
                                  <input
                                    type="text"
                                    value={alamatLengkap}
                                    onChange={(e) => setAlamatLengkap(e.target.value)}
                                    className="news-input w-full px-3.5 py-2.5 rounded-2xl text-sm"
                                  />
                                </div>

                                <div className="flex flex-wrap justify-end gap-2 pt-3 border-t news-hairline">
                                  <button
                                    type="button"
                                    onClick={() => setIsEditingProfile(false)}
                                    className="news-pill-filter px-4 py-2 rounded-full text-xs font-bold"
                                  >
                                    Batal
                                  </button>
                                  <button
                                    type="submit"
                                    disabled={savingProfile}
                                    className="news-btn-accent px-5 py-2 rounded-full text-xs font-bold disabled:opacity-60"
                                  >
                                    {savingProfile ? 'Menyimpan...' : 'Simpan Perubahan'}
                                  </button>
                                </div>
                              </form>
                            ) : (
                              <>
                                {/* IDENTITAS */}
                                <div>
                                  <h4 className="text-[11px] font-extrabold tracking-wider news-muted mb-2.5">
                                    IDENTITAS
                                  </h4>
                                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                                    <div className="rounded-2xl border news-hairline px-3.5 py-2.5 flex items-center justify-between gap-2">
                                      <div className="min-w-0">
                                        <div className="text-[11px] news-muted">No. NTA</div>
                                        <div className="text-sm font-bold news-ink mt-0.5 truncate tabular-nums">
                                          {displayAnggota.nta || '-'}
                                        </div>
                                      </div>
                                      {displayAnggota.nta && displayAnggota.nta !== '-' && (
                                        <button
                                          type="button"
                                          onClick={handleCopyProfileNta}
                                          title="Salin No. NTA"
                                          aria-label="Salin No. NTA"
                                          className="news-pill-filter p-1.5 rounded-full shrink-0 no-print"
                                        >
                                          {copiedNta ? (
                                            <Check className="w-3.5 h-3.5 text-emerald-500" />
                                          ) : (
                                            <Copy className="w-3.5 h-3.5" />
                                          )}
                                        </button>
                                      )}
                                    </div>

                                    <div className="rounded-2xl border news-hairline px-3.5 py-2.5">
                                      <div className="text-[11px] news-muted">Golongan</div>
                                      <div className="text-sm font-bold news-ink mt-0.5">
                                        {displayAnggota.golongan}
                                      </div>
                                    </div>

                                    <div className="rounded-2xl border news-hairline px-3.5 py-2.5">
                                      <div className="text-[11px] news-muted">Tingkatan SKU</div>
                                      <div className="text-sm font-bold news-accent mt-0.5">
                                        {displayAnggota.tingkatan}
                                      </div>
                                    </div>
                                  </div>
                                </div>

                                {/* DATA PRIBADI */}
                                <div>
                                  <h4 className="text-[11px] font-extrabold tracking-wider news-muted mb-2.5">
                                    DATA PRIBADI
                                  </h4>
                                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5">
                                    <div className="rounded-2xl border news-hairline px-3.5 py-2.5">
                                      <div className="text-[11px] news-muted">Telepon</div>
                                      <div className="text-sm font-bold news-ink mt-0.5 tabular-nums">
                                        {displayAnggota.noTelepon || '-'}
                                      </div>
                                    </div>

                                    <div className="rounded-2xl border news-hairline px-3.5 py-2.5">
                                      <div className="text-[11px] news-muted">Jenis Kelamin</div>
                                      <div className="text-sm font-bold news-ink mt-0.5">
                                        {displayAnggota.gender === 'Pa'
                                          ? 'Laki-laki'
                                          : 'Perempuan'}
                                      </div>
                                    </div>

                                    <div className="rounded-2xl border news-hairline px-3.5 py-2.5">
                                      <div className="text-[11px] news-muted">Tanggal Lahir</div>
                                      <div className="text-sm font-bold news-ink mt-0.5 tabular-nums">
                                        {formatIndonesianDateLong(displayAnggota.tanggalLahir)}
                                      </div>
                                    </div>

                                    <div className="rounded-2xl border news-hairline px-3.5 py-2.5">
                                      <div className="text-[11px] news-muted">Tempat Lahir</div>
                                      <div className="text-sm font-bold news-ink mt-0.5">
                                        {displayAnggota.kotaKelahiran || '-'}
                                      </div>
                                    </div>

                                    <div className="rounded-2xl border news-hairline px-3.5 py-2.5">
                                      <div className="text-[11px] news-muted">Ambalan / Satuan</div>
                                      <div className="text-sm font-bold news-ink mt-0.5 truncate">
                                        {displayAnggota.ambalan || '-'}
                                      </div>
                                    </div>

                                    <div className="rounded-2xl border news-hairline px-3.5 py-2.5">
                                      <div className="text-[11px] news-muted">Pangkalan</div>
                                      <div className="text-sm font-bold news-ink mt-0.5 truncate">
                                        {displayAnggota.pangkalan || '-'}
                                      </div>
                                    </div>

                                    <div className="rounded-2xl border news-hairline px-3.5 py-2.5">
                                      <div className="text-[11px] news-muted">Ambacana</div>
                                      <div className="text-sm font-bold news-ink mt-0.5 truncate">
                                        {displayAnggota.ambacana || '-'}
                                      </div>
                                    </div>

                                    <div className="rounded-2xl border news-hairline px-3.5 py-2.5">
                                      <div className="text-[11px] news-muted">
                                        Status Keanggotaan
                                      </div>
                                      <div className="text-sm font-bold news-ink mt-0.5">
                                        {displayAnggota.status}
                                      </div>
                                    </div>
                                  </div>
                                </div>

                                {/* ALAMAT */}
                                <div>
                                  <h4 className="text-[11px] font-extrabold tracking-wider news-muted mb-2.5">
                                    ALAMAT
                                  </h4>
                                  <div className="space-y-2.5">
                                    <div className="rounded-2xl border news-hairline px-3.5 py-2.5">
                                      <div className="text-[11px] news-muted">Alamat Lengkap</div>
                                      <div className="text-sm font-bold news-ink mt-0.5 leading-relaxed">
                                        {fullAddressDisplay}
                                      </div>
                                    </div>

                                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                                      <div className="rounded-2xl border news-hairline px-3.5 py-2.5">
                                        <div className="text-[11px] news-muted">Provinsi</div>
                                        <div className="text-sm font-bold news-ink mt-0.5">
                                          {displayAnggota.provinsi || '-'}
                                        </div>
                                      </div>

                                      <div className="rounded-2xl border news-hairline px-3.5 py-2.5">
                                        <div className="text-[11px] news-muted">Kab/Kota</div>
                                        <div className="text-sm font-bold news-ink mt-0.5">
                                          {displayAnggota.kabupaten || '-'}
                                        </div>
                                      </div>

                                      <div className="rounded-2xl border news-hairline px-3.5 py-2.5">
                                        <div className="text-[11px] news-muted">Kecamatan</div>
                                        <div className="text-sm font-bold news-ink mt-0.5">
                                          {displayAnggota.kecamatan || '-'}
                                        </div>
                                      </div>

                                      <div className="rounded-2xl border news-hairline px-3.5 py-2.5">
                                        <div className="text-[11px] news-muted">Kelurahan</div>
                                        <div className="text-sm font-bold news-ink mt-0.5">
                                          {displayAnggota.kelurahan || '-'}
                                        </div>
                                      </div>
                                    </div>
                                  </div>
                                </div>

                                {/* KEAKTIFAN & KEPENGURUSAN */}
                                <div>
                                  <h4 className="text-[11px] font-extrabold tracking-wider news-muted mb-2.5">
                                    KEAKTIFAN &amp; KEPENGURUSAN
                                  </h4>
                                  <div className="rounded-2xl border news-hairline px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                    <div className="flex items-start sm:items-center gap-3 min-w-0">
                                      <Award className="w-5 h-5 news-accent shrink-0" />
                                      <div className="min-w-0 space-y-0.5">
                                        <div className="flex flex-wrap items-center gap-2 text-xs font-extrabold news-ink">
                                          <span>
                                            {matchedPengurus
                                              ? `Pengurus · ${matchedPengurus.jabatan}`
                                              : 'Anggota Terdaftar'}
                                          </span>
                                          <span className="news-muted" aria-hidden="true">
                                            ·
                                          </span>
                                          <span className={`tabular-nums ${activeTierToneClass}`}>
                                            {activeActivityEntry.totalPoints} Poin ({activeActivityEntry.tier.label})
                                          </span>
                                          {displayAnggota.rujukanNta && (
                                            <>
                                              <span className="news-muted" aria-hidden="true">
                                                ·
                                              </span>
                                              <span className="font-mono font-medium news-muted">
                                                Rujukan: {displayAnggota.rujukanNta}
                                              </span>
                                            </>
                                          )}
                                        </div>
                                        <p className="text-xs news-muted truncate tabular-nums">
                                          {[
                                            matchedPengurus
                                              ? `${matchedPengurus.unit} (${matchedPengurus.masaBakti})`
                                              : ktaOrganisasi,
                                            `${matchedKarier.length} program SKU/TKK`,
                                            `${matchedAgendaHistory.length} agenda kegiatan`,
                                          ].join(' · ')}
                                        </p>
                                      </div>
                                    </div>

                                    <div className="flex flex-wrap items-center gap-2 shrink-0 no-print">
                                      <button
                                        type="button"
                                        onClick={() => setActiveTab('leaderboard')}
                                        className="news-pill-filter inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-bold"
                                      >
                                        <Trophy className="w-3.5 h-3.5 text-amber-500" />
                                        <span>Leaderboard</span>
                                      </button>
                                      {!isGuestPreview && (
                                        <button
                                          type="button"
                                          onClick={() => setIsEditingProfile(true)}
                                          className="news-pill-filter inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-bold"
                                        >
                                          <Pencil className="w-3.5 h-3.5" />
                                          <span>Edit Anggota</span>
                                        </button>
                                      )}
                                    </div>
                                  </div>
                                </div>
                              </>
                            )}
                          </div>
                        </section>
                      )}

                      {/* SUB-HALAMAN 2: KTA (KARTU TANDA ANGGOTA DIGITAL) */}
                      {profileSubView === 'kta' && (
                        <section className="news-card rounded-3xl overflow-hidden">
                          <div className="px-5 sm:px-6 py-4 border-b news-hairline flex flex-wrap items-center justify-between gap-2">
                            <div>
                              <h3 className="text-base sm:text-lg font-extrabold news-ink">
                                Kartu Tanda Anggota (KTA)
                              </h3>
                              <p className="text-xs news-muted">
                                KTA Digital resmi {displayAnggota.nama}
                              </p>
                            </div>
                            <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold tracking-wider news-accent">
                              <IdCard className="w-3.5 h-3.5" />
                              <span>KTA DIGITAL</span>
                            </span>
                          </div>

                          <div className="p-5 sm:p-6">
                            <div className="max-w-md mx-auto space-y-4">
                              <div className="rounded-2xl border news-hairline bg-black/5 p-3">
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
                              </div>

                              <div className="grid grid-cols-2 gap-2 no-print">
                                <button
                                  type="button"
                                  disabled={downloadingKta}
                                  onClick={async () => {
                                    setDownloadingKta(true);
                                    try {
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
                                      onNotify(
                                        `KTA ${displayAnggota.nama} berhasil diunduh.`,
                                        'success'
                                      );
                                    } catch {
                                      onNotify('Gagal mengunduh gambar KTA.', 'error');
                                    } finally {
                                      setDownloadingKta(false);
                                    }
                                  }}
                                  className="news-pill-filter inline-flex items-center justify-center gap-1 px-2.5 py-2.5 rounded-full text-xs font-bold disabled:opacity-60"
                                >
                                  <Download className="w-3.5 h-3.5 shrink-0" />
                                  <span className="truncate">
                                    {downloadingKta ? 'Proses...' : 'Unduh'}
                                  </span>
                                </button>

                                <button
                                  type="button"
                                  onClick={() => window.print()}
                                  className="news-pill-filter inline-flex items-center justify-center gap-1 px-2.5 py-2.5 rounded-full text-xs font-bold"
                                >
                                  <Printer className="w-3.5 h-3.5 shrink-0" />
                                  <span className="truncate">Cetak</span>
                                </button>
                              </div>

                              {onPreviewQrScan && displayNta && displayNta !== '-' && (
                                <button
                                  type="button"
                                  onClick={() => onPreviewQrScan(displayNta)}
                                  className="news-pill-filter w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-full text-xs font-bold no-print"
                                >
                                  <QrCode className="w-4 h-4 shrink-0 news-accent" />
                                  <span>Pratinjau Pop-up Hasil Scan QR</span>
                                </button>
                              )}
                            </div>
                          </div>
                        </section>
                      )}

                      {/* SUB-HALAMAN 3: PENGATURAN (USERNAME, FOTO PROFIL & KATA SANDI LOGIN) */}
                      {profileSubView === 'pengaturan' && (
                        <div className="space-y-4">
                          {/* Kartu 1: Ubah Foto Profil */}
                          <section className="news-card rounded-3xl p-5 sm:p-6 space-y-4">
                            <div>
                              <h3 className="text-base font-extrabold news-ink">Foto Profil</h3>
                              <p className="text-xs news-muted mt-0.5">
                                Foto profil ini juga tampil di kartu profil dan KTA Digital.
                              </p>
                            </div>

                            <div className="flex flex-col sm:flex-row sm:items-center gap-4">
                              {profilePhotoSrc ? (
                                <img
                                  src={profilePhotoSrc}
                                  alt={displayAnggota.nama}
                                  referrerPolicy="no-referrer"
                                  className="w-20 h-20 rounded-full object-cover object-top border-2 news-hairline shrink-0"
                                />
                              ) : (
                                <div className="w-20 h-20 rounded-full news-accent-bg flex items-center justify-center text-xl font-extrabold shrink-0">
                                  {getInitials(displayAnggota.nama)}
                                </div>
                              )}

                              <div className="flex-1 min-w-0 space-y-2.5">
                                <div className="text-xs font-bold news-ink truncate">
                                  {displayAnggota.nama}
                                </div>
                                <div className="flex flex-wrap items-center gap-2">
                                  <label
                                    className={`news-btn-accent inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-bold cursor-pointer ${
                                      uploadingProfilePhoto ? 'opacity-60 pointer-events-none' : ''
                                    }`}
                                  >
                                    <Upload className="w-3.5 h-3.5" />
                                    <span>
                                      {uploadingProfilePhoto
                                        ? 'Memproses...'
                                        : 'Unggah Foto Profil'}
                                    </span>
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
                                          const rawDataUrl = await new Promise<string>(
                                            (resolve, reject) => {
                                              reader.onload = () =>
                                                resolve(String(reader.result || ''));
                                              reader.onerror = () =>
                                                reject(new Error('Gagal membaca file'));
                                              reader.readAsDataURL(file);
                                            }
                                          );
                                          const compressed =
                                            await compressImageDataUrlForFirestore(rawDataUrl);
                                          if (effectiveMatchedAnggota) {
                                            onUpdateAnggota(effectiveMatchedAnggota.id, {
                                              foto: compressed,
                                            });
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
                                            onUpdateAnggota(effectiveMatchedAnggota.id, {
                                              foto: '',
                                            });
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
                                      className="news-pill-filter inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-bold text-rose-500"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                      <span>Hapus Foto</span>
                                    </button>
                                  )}
                                </div>
                              </div>
                            </div>
                          </section>

                          {/* Kartu 2: Username & Kata Sandi Login */}
                          <section className="news-card rounded-3xl p-5 sm:p-6 space-y-4">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex items-center gap-2.5">
                                <div className="w-9 h-9 rounded-2xl news-accent-soft flex items-center justify-center shrink-0">
                                  <KeyRound className="w-4 h-4 news-accent" />
                                </div>
                                <div>
                                  <h3 className="text-base font-extrabold news-ink">
                                    Username &amp; Kata Sandi Login
                                  </h3>
                                  <p className="text-xs news-muted">
                                    {isGuestPreview ||
                                    memberProfile?.authProvider === 'credentials' ||
                                    Boolean(memberAuthToken)
                                      ? 'Perbarui username dan kata sandi masuk akun SIPRAM.'
                                      : 'Kelola nama tampilan profil & keamanan login Google Anda.'}
                                  </p>
                                </div>
                              </div>
                              {(authUser?.username ||
                                memberProfile?.username ||
                                memberProfile?.email) && (
                                <span className="text-xs font-bold news-accent truncate max-w-[180px]">
                                  {isGuestPreview
                                    ? authUser?.username
                                    : memberProfile?.username
                                      ? `@${memberProfile.username}`
                                      : memberProfile?.email || displayAnggota.nama}
                                </span>
                              )}
                            </div>

                            {isGuestPreview ? (
                              authUser?.isEnvAdmin ? (
                                <div className="rounded-2xl border news-hairline p-4 text-xs news-ink-secondary leading-relaxed">
                                  Anda masuk menggunakan kredensial Environment Variables (
                                  <code className="font-mono">ADMIN_USERNAME</code> /{' '}
                                  <code className="font-mono">ADMIN_PASSCODE</code>). Gunakan akun
                                  database reguler untuk mengubah username dan kata sandi langsung
                                  dari pengaturan ini.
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
                                      onNotify(
                                        'Masukkan kata sandi saat ini untuk konfirmasi.',
                                        'error'
                                      );
                                      return;
                                    }
                                    if (settingsNewPassword && settingsNewPassword.length < 6) {
                                      onNotify('Kata sandi baru minimal 6 karakter.', 'error');
                                      return;
                                    }
                                    if (
                                      settingsNewPassword &&
                                      settingsNewPassword !== settingsConfirmPassword
                                    ) {
                                      onNotify('Konfirmasi kata sandi baru belum cocok.', 'error');
                                      return;
                                    }
                                    const isAdminUtama = authUser.accountType === 'admin_utama';
                                    const trimmedUser = settingsUsername.trim();
                                    if (
                                      (!isAdminUtama || trimmedUser === authUser.username) &&
                                      !settingsNewPassword
                                    ) {
                                      onNotify(
                                        'Ubah username atau isi kata sandi baru terlebih dahulu.',
                                        'info'
                                      );
                                      return;
                                    }
                                    setSavingAuthSettings(true);
                                    const res = await onUpdateAuthAccount({
                                      currentPassword: settingsCurrentPassword,
                                      newUsername:
                                        isAdminUtama && trimmedUser ? trimmedUser : undefined,
                                      newPassword: settingsNewPassword || undefined,
                                    });
                                    setSavingAuthSettings(false);
                                    if (res.ok) {
                                      setSettingsCurrentPassword('');
                                      setSettingsNewPassword('');
                                      setSettingsConfirmPassword('');
                                      onNotify(
                                        'Username dan kata sandi login berhasil diperbarui.',
                                        'success'
                                      );
                                    } else {
                                      onNotify(
                                        res.error || 'Gagal memperbarui kredensial login.',
                                        'error'
                                      );
                                    }
                                  }}
                                  className="space-y-4"
                                >
                                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                                    <div>
                                      <label className="block text-xs font-bold news-ink-secondary mb-1.5">
                                        Username Login
                                      </label>
                                      <input
                                        type="text"
                                        value={settingsUsername}
                                        disabled={authUser?.accountType !== 'admin_utama'}
                                        onChange={(e) => setSettingsUsername(e.target.value)}
                                        placeholder={authUser?.username || 'Username'}
                                        className="news-input w-full px-3.5 py-2.5 rounded-2xl text-sm disabled:opacity-60"
                                      />
                                    </div>

                                    <div>
                                      <label className="block text-xs font-bold news-ink-secondary mb-1.5">
                                        Kata Sandi Saat Ini <span className="news-accent">*</span>
                                      </label>
                                      <div className="relative">
                                        <input
                                          type={showSettingsPasswords ? 'text' : 'password'}
                                          required
                                          value={settingsCurrentPassword}
                                          onChange={(e) =>
                                            setSettingsCurrentPassword(e.target.value)
                                          }
                                          placeholder="Masukkan kata sandi saat ini"
                                          className="news-input w-full pl-3.5 pr-10 py-2.5 rounded-2xl text-sm"
                                        />
                                        <button
                                          type="button"
                                          onClick={() => setShowSettingsPasswords((v) => !v)}
                                          aria-label={
                                            showSettingsPasswords
                                              ? 'Sembunyikan sandi'
                                              : 'Tampilkan sandi'
                                          }
                                          className="absolute right-3 top-1/2 -translate-y-1/2 news-muted hover:news-ink"
                                        >
                                          {showSettingsPasswords ? (
                                            <EyeOff className="w-4 h-4" />
                                          ) : (
                                            <Eye className="w-4 h-4" />
                                          )}
                                        </button>
                                      </div>
                                    </div>

                                    <div>
                                      <label className="block text-xs font-bold news-ink-secondary mb-1.5">
                                        Kata Sandi Baru
                                      </label>
                                      <input
                                        type={showSettingsPasswords ? 'text' : 'password'}
                                        value={settingsNewPassword}
                                        onChange={(e) => setSettingsNewPassword(e.target.value)}
                                        placeholder="Minimal 6 karakter (opsional)"
                                        className="news-input w-full px-3.5 py-2.5 rounded-2xl text-sm"
                                      />
                                    </div>

                                    <div>
                                      <label className="block text-xs font-bold news-ink-secondary mb-1.5">
                                        Konfirmasi Kata Sandi Baru
                                      </label>
                                      <input
                                        type={showSettingsPasswords ? 'text' : 'password'}
                                        value={settingsConfirmPassword}
                                        onChange={(e) => setSettingsConfirmPassword(e.target.value)}
                                        placeholder="Ulangi kata sandi baru"
                                        className="news-input w-full px-3.5 py-2.5 rounded-2xl text-sm"
                                      />
                                    </div>
                                  </div>

                                  <div className="flex justify-end pt-2 border-t news-hairline">
                                    <button
                                      type="submit"
                                      disabled={savingAuthSettings}
                                      className="news-btn-accent px-5 py-2.5 rounded-full text-xs font-bold disabled:opacity-60"
                                    >
                                      {savingAuthSettings
                                        ? 'Menyimpan...'
                                        : 'Simpan Pengaturan Akun'}
                                    </button>
                                  </div>
                                </form>
                              )
                            ) : memberProfile?.authProvider === 'credentials' ||
                              Boolean(memberAuthToken) ? (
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
                                    onNotify(
                                      'Masukkan kata sandi saat ini untuk konfirmasi.',
                                      'error'
                                    );
                                    return;
                                  }
                                  const trimmedUser = settingsUsername.trim().toLowerCase();
                                  if (trimmedUser && !/^[a-z0-9._-]{4,32}$/.test(trimmedUser)) {
                                    onNotify(
                                      'Username harus 4-32 karakter (huruf kecil, angka, titik, garis bawah, atau hubung).',
                                      'error'
                                    );
                                    return;
                                  }
                                  if (settingsNewPassword && settingsNewPassword.length < 6) {
                                    onNotify('Kata sandi baru minimal 6 karakter.', 'error');
                                    return;
                                  }
                                  if (
                                    settingsNewPassword &&
                                    settingsNewPassword !== settingsConfirmPassword
                                  ) {
                                    onNotify('Konfirmasi kata sandi baru belum cocok.', 'error');
                                    return;
                                  }
                                  const currentUsername = (
                                    memberProfile?.username || ''
                                  ).toLowerCase();
                                  if (trimmedUser === currentUsername && !settingsNewPassword) {
                                    onNotify(
                                      'Ubah username atau isi kata sandi baru terlebih dahulu.',
                                      'info'
                                    );
                                    return;
                                  }

                                  setSavingAuthSettings(true);
                                  const res = await onUpdateMemberAuthAccount({
                                    currentPassword: settingsCurrentPassword,
                                    newUsername:
                                      trimmedUser && trimmedUser !== currentUsername
                                        ? trimmedUser
                                        : undefined,
                                    newPassword: settingsNewPassword || undefined,
                                  });
                                  setSavingAuthSettings(false);
                                  if (res.ok) {
                                    setSettingsCurrentPassword('');
                                    setSettingsNewPassword('');
                                    setSettingsConfirmPassword('');
                                    onNotify(
                                      'Username dan kata sandi anggota berhasil diperbarui.',
                                      'success'
                                    );
                                  } else {
                                    onNotify(
                                      res.error || 'Gagal memperbarui kredensial anggota.',
                                      'error'
                                    );
                                  }
                                }}
                                className="space-y-4"
                              >
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                                  <div>
                                    <label className="block text-xs font-bold news-ink-secondary mb-1.5">
                                      Username Login Anggota
                                    </label>
                                    <input
                                      type="text"
                                      value={settingsUsername}
                                      onChange={(e) => setSettingsUsername(e.target.value)}
                                      placeholder={memberProfile?.username || 'username.anggota'}
                                      className="news-input w-full px-3.5 py-2.5 rounded-2xl text-sm"
                                    />
                                  </div>

                                  <div>
                                    <label className="block text-xs font-bold news-ink-secondary mb-1.5">
                                      Kata Sandi Saat Ini <span className="news-accent">*</span>
                                    </label>
                                    <div className="relative">
                                      <input
                                        type={showSettingsPasswords ? 'text' : 'password'}
                                        required
                                        value={settingsCurrentPassword}
                                        onChange={(e) =>
                                          setSettingsCurrentPassword(e.target.value)
                                        }
                                        placeholder="Masukkan kata sandi saat ini"
                                        className="news-input w-full pl-3.5 pr-10 py-2.5 rounded-2xl text-sm"
                                      />
                                      <button
                                        type="button"
                                        onClick={() => setShowSettingsPasswords((v) => !v)}
                                        aria-label={
                                          showSettingsPasswords
                                            ? 'Sembunyikan sandi'
                                            : 'Tampilkan sandi'
                                        }
                                        className="absolute right-3 top-1/2 -translate-y-1/2 news-muted hover:news-ink"
                                      >
                                        {showSettingsPasswords ? (
                                          <EyeOff className="w-4 h-4" />
                                        ) : (
                                          <Eye className="w-4 h-4" />
                                        )}
                                      </button>
                                    </div>
                                  </div>

                                  <div>
                                    <label className="block text-xs font-bold news-ink-secondary mb-1.5">
                                      Kata Sandi Baru
                                    </label>
                                    <input
                                      type={showSettingsPasswords ? 'text' : 'password'}
                                      value={settingsNewPassword}
                                      onChange={(e) => setSettingsNewPassword(e.target.value)}
                                      placeholder="Minimal 6 karakter (opsional)"
                                      className="news-input w-full px-3.5 py-2.5 rounded-2xl text-sm"
                                    />
                                  </div>

                                  <div>
                                    <label className="block text-xs font-bold news-ink-secondary mb-1.5">
                                      Konfirmasi Kata Sandi Baru
                                    </label>
                                    <input
                                      type={showSettingsPasswords ? 'text' : 'password'}
                                      value={settingsConfirmPassword}
                                      onChange={(e) => setSettingsConfirmPassword(e.target.value)}
                                      placeholder="Ulangi kata sandi baru"
                                      className="news-input w-full px-3.5 py-2.5 rounded-2xl text-sm"
                                    />
                                  </div>
                                </div>

                                <div className="flex justify-end pt-2 border-t news-hairline">
                                  <button
                                    type="submit"
                                    disabled={savingAuthSettings}
                                    className="news-btn-accent px-5 py-2.5 rounded-full text-xs font-bold disabled:opacity-60"
                                  >
                                    {savingAuthSettings
                                      ? 'Menyimpan...'
                                      : 'Simpan Kredensial Anggota'}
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
                                    onNotify('Nama / username profil wajib diisi.', 'error');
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
                                      onUpdateAnggota(effectiveMatchedAnggota.id, {
                                        nama: nextName,
                                      });
                                    }
                                    onNotify('Nama profil berhasil diperbarui.', 'success');
                                  } catch {
                                    onNotify('Gagal memperbarui nama profil.', 'error');
                                  } finally {
                                    setSavingAuthSettings(false);
                                  }
                                }}
                                className="space-y-4"
                              >
                                <div>
                                  <label className="block text-xs font-bold news-ink-secondary mb-1.5">
                                    Username / Nama Profil
                                  </label>
                                  <input
                                    type="text"
                                    required
                                    value={settingsMemberName}
                                    onChange={(e) => setSettingsMemberName(e.target.value)}
                                    className="news-input w-full px-3.5 py-2.5 rounded-2xl text-sm"
                                  />
                                </div>

                                <div className="rounded-2xl border news-hairline p-3.5 text-xs news-muted leading-relaxed">
                                  Akun anggota masuk menggunakan autentikasi Google (
                                  <span className="font-semibold news-ink">
                                    {firebaseUser?.email || memberProfile?.email}
                                  </span>
                                  ). Pengaturan kata sandi login dikelola melalui keamanan akun
                                  Google Anda.
                                </div>

                                <div className="flex justify-end pt-2 border-t news-hairline">
                                  <button
                                    type="submit"
                                    disabled={savingAuthSettings}
                                    className="news-btn-accent px-5 py-2.5 rounded-full text-xs font-bold disabled:opacity-60"
                                  >
                                    {savingAuthSettings ? 'Menyimpan...' : 'Simpan Pengaturan'}
                                  </button>
                                </div>
                              </form>
                            )}
                          </section>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* =========================================================
                DESKTOP STICKY LEFT RAIL (IDENTICAL TO KELOLA APLIKASI)
               ========================================================= */}
            <aside className="hidden lg:block lg:col-span-4 lg:order-first sticky top-4 space-y-5">
              <div className="news-card rounded-xl p-4 space-y-5">
                {/* Brand Header (Identical to KelolaAplikasiView) */}
                <div className="flex items-center gap-3 pb-3 border-b news-hairline">
                  <RamyaLogo
                    alt="Logo Ramya Ratgata Selaawi"
                    className="h-10 w-auto object-contain shrink-0"
                  />
                  <div className="min-w-0 leading-tight">
                    <div className="text-sm font-extrabold tracking-tight news-ink truncate">
                      SIPRAM
                    </div>
                    <div className="text-[11px] font-medium news-muted truncate">
                      {isPreviewMode ? 'Pratinjau Aplikasi' : 'Aplikasi Anggota'}
                    </div>
                  </div>
                </div>

                <div className="space-y-1">
                  <button
                    type="button"
                    onClick={handleCopyMemberAppUrl}
                    className="w-full flex items-center gap-3 px-3 py-2 rounded-lg text-[13px] font-semibold news-ink-secondary hover:news-ink hover:bg-slate-500/10 transition-colors cursor-pointer"
                  >
                    {copiedUrl ? (
                      <Check className="w-4 h-4 text-emerald-500 shrink-0" />
                    ) : (
                      <Copy className="w-4 h-4 news-muted shrink-0" />
                    )}
                    <span className="truncate">
                      {copiedUrl ? 'Tautan Tersalin' : 'Salin Tautan Aplikasi'}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setIsDownloadModalOpen(true)}
                    className="w-full flex items-center gap-3 px-3 py-2 rounded-lg text-[13px] font-semibold news-ink-secondary hover:news-ink hover:bg-slate-500/10 transition-colors cursor-pointer"
                  >
                    <Download className="w-4 h-4 news-accent shrink-0" />
                    <span className="truncate">Unduh Aplikasi SIPRAM</span>
                  </button>
                </div>

                {/* Collapsible Akun Terbaru in Preview Mode or Ringkasan Poin Saya (Identical to KelolaAplikasiView) */}
                {isGuestPreview ? (
                  <div className="pt-4 border-t news-hairline space-y-2.5">
                    <button
                      type="button"
                      onClick={() => setRailFavoritesOpen((prev) => !prev)}
                      className="w-full flex items-center justify-between text-xs font-extrabold news-muted hover:news-ink transition-colors"
                    >
                      <span>Akun Terbaru</span>
                      <ChevronDown
                        className={`w-4 h-4 transition-transform duration-200 ${
                          railFavoritesOpen ? 'rotate-0' : '-rotate-90'
                        }`}
                      />
                    </button>

                    {railFavoritesOpen && (
                      <div className="space-y-2">
                        {accountsLoading ? (
                          <div className="text-xs news-muted py-1">Memuat akun...</div>
                        ) : memberAccounts.length === 0 ? (
                          <div className="text-xs news-muted py-1">
                            Belum ada akun Google terdaftar.
                          </div>
                        ) : (
                          <>
                            {memberAccounts.slice(0, 4).map((acc) => {
                              const entry = leaderboardEntries.find((item) => item.uid === acc.uid);
                              return (
                                <button
                                  key={acc.uid}
                                  type="button"
                                  onClick={() => selectPreviewProfileAndScroll(`acc:${acc.uid}`)}
                                  className="w-full flex items-center gap-3 px-2 py-1.5 rounded-lg hover:bg-slate-500/10 transition-colors text-left"
                                >
                                  <MemberAvatar
                                    photoURL={acc.photoURL}
                                    name={acc.nama}
                                    sizeClass="w-8 h-8"
                                    textClass="text-[10px]"
                                  />
                                  <div className="min-w-0 flex-1">
                                    <div className="text-xs font-bold news-ink truncate">
                                      {acc.nama}
                                    </div>
                                    <div className="text-[11px] news-muted truncate">
                                      {acc.ambalan || acc.email}
                                    </div>
                                  </div>
                                  {entry && (
                                    <span className="text-[11px] font-extrabold news-accent tabular-nums shrink-0">
                                      {entry.totalPoints} pts
                                    </span>
                                  )}
                                </button>
                              );
                            })}
                            <button
                              type="button"
                              onClick={() => setActiveTab('leaderboard')}
                              className="w-full pt-1.5 text-left px-2 text-xs font-bold news-accent hover:opacity-80 transition-opacity cursor-pointer"
                            >
                              Lihat Leaderboard →
                            </button>
                          </>
                        )}
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="pt-4 border-t news-hairline space-y-2">
                    <div className="flex items-center justify-between text-xs font-extrabold news-muted">
                      <span>Keaktifan Saya</span>
                      <span className={`tabular-nums ${activeTierToneClass}`}>
                        {activeActivityEntry.tier.label}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveTab('leaderboard')}
                      className="w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg hover:bg-slate-500/10 transition-colors text-left cursor-pointer"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <Trophy className="w-4 h-4 text-amber-400 shrink-0" />
                        <span className="text-xs font-bold news-ink truncate tabular-nums">
                          {activeActivityEntry.totalPoints.toLocaleString('id-ID')} poin
                        </span>
                      </div>
                      <span className="text-[11px] font-extrabold news-accent shrink-0 tabular-nums">
                        {leaderboardEntries.some((entry) => entry.uid === activeProfile.uid)
                          ? `#${activeActivityEntry.rank}`
                          : 'Leaderboard →'}
                      </span>
                    </button>
                  </div>
                )}

                {/* Collapsible Kategori Berita (Identical to KelolaAplikasiView) */}
                <div className="pt-4 border-t news-hairline space-y-2.5">
                  <button
                    type="button"
                    onClick={() => setRailSectionsOpen((prev) => !prev)}
                    className="w-full flex items-center justify-between text-xs font-extrabold news-muted hover:news-ink transition-colors"
                  >
                    <span>Kategori Berita</span>
                    <ChevronDown
                      className={`w-4 h-4 transition-transform duration-200 ${
                        railSectionsOpen ? 'rotate-0' : '-rotate-90'
                      }`}
                    />
                  </button>

                  {railSectionsOpen && (
                    <div className="space-y-1">
                      {(
                        ['Kegiatan', 'Pengumuman', 'Prestasi', 'Bakti Sosial'] as BeritaKategori[]
                      ).map((cat) => {
                        const active = activeTab === 'beranda' && newsCategory === cat;
                        return (
                          <button
                            key={cat}
                            type="button"
                            onClick={() => {
                              setNewsCategory(cat);
                              setActiveTab('beranda');
                            }}
                            className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-semibold transition-colors ${
                              active
                                ? 'news-nav-active'
                                : 'news-ink-secondary hover:news-ink hover:bg-slate-500/10 border border-transparent'
                            }`}
                          >
                            <span>{cat}</span>
                            <span className={`tabular-nums ${active ? 'text-white/90' : 'news-muted'}`}>
                              {kategoriCounts[cat]}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Agenda Mendatang Shortcuts */}
                <div className="pt-4 border-t news-hairline space-y-2.5">
                  <div className="px-1 text-xs font-extrabold news-muted">Agenda Mendatang</div>
                  {upcomingAgendas.length === 0 ? (
                    <div className="text-xs news-muted px-1">Belum ada agenda mendatang.</div>
                  ) : (
                    <div className="space-y-1.5">
                      {upcomingAgendas.map((ev) => (
                        <button
                          key={ev.id}
                          type="button"
                          onClick={() => handleFocusAgenda(ev.id)}
                          className="w-full flex items-center gap-3 px-2 py-2 rounded-lg hover:bg-slate-500/10 transition-colors text-left"
                        >
                          <div className="w-8 h-8 rounded-lg news-accent-soft flex items-center justify-center shrink-0">
                            <CalendarDays className="w-4 h-4 news-accent" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="text-xs font-bold news-ink truncate">{ev.nama}</div>
                            <div className="text-[11px] news-muted truncate tabular-nums">
                              {ev.tanggal} · {ev.terdaftar}/{ev.kuota}
                            </div>
                          </div>
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* Footer Portal Switch */}
                <div className="pt-4 border-t news-hairline">
                  <button
                    type="button"
                    onClick={onExitToAdminLogin}
                    className="news-pill-filter w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-xs font-bold"
                  >
                    <Shield className="w-3.5 h-3.5 news-accent shrink-0" />
                    <span>
                      {isPreviewMode ? 'Kembali ke Dashboard' : 'Masuk Portal Pengurus'}
                    </span>
                  </button>
                </div>
              </div>
            </aside>
          </div>
        </div>
      </main>

      {/* =========================================================
          MOBILE & TABLET: FLOATING LIQUID GLASS DOCK (FROZEN / FIXED)
          Placed outside scrolling <main> so it never shifts on scroll
         ========================================================= */}
      <div className="lg:hidden fixed bottom-4 inset-x-3 sm:inset-x-6 z-40 flex items-center justify-center pointer-events-none no-print">
        <nav
          role="tablist"
          aria-label="Navigasi Bawah Aplikasi Anggota"
          className="kelola-mobile-dock-zoom pointer-events-auto news-floating-dock rounded-full p-1.5 grid grid-cols-5 items-center flex-1 max-w-[440px]"
        >
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <motion.button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                whileTap={{ scale: 0.86 }}
                transition={{ type: 'spring', stiffness: 460, damping: 32, mass: 0.78 }}
                onClick={() => setActiveTab(item.id)}
                aria-label={item.label}
                title={item.label}
                aria-current={isActive ? 'page' : undefined}
                className={`relative min-h-[46px] rounded-full flex items-center justify-center cursor-pointer transition-colors ${
                  isActive
                    ? 'news-nav-btn-active text-white'
                    : 'news-ink-secondary hover:news-ink'
                }`}
              >
                {isActive && (
                  <motion.span
                    layoutId="member-dock-pill"
                    transition={{ type: 'spring', stiffness: 460, damping: 32, mass: 0.78 }}
                    className="pointer-events-none absolute inset-0 rounded-full news-dock-pill-bg"
                    aria-hidden="true"
                  />
                )}
                <motion.span
                  animate={{
                    scale: isActive ? 1.15 : 1,
                    y: isActive ? -0.5 : 0,
                  }}
                  transition={{ type: 'spring', stiffness: 460, damping: 32, mass: 0.78 }}
                  className="relative z-10 flex items-center justify-center"
                >
                  <Icon className="w-[18px] h-[18px]" />
                </motion.span>
                {item.id === 'notifikasi' && totalUnreadNotifCount > 0 && (
                  <span
                    aria-hidden="true"
                    className="absolute top-2 right-3.5 z-10 w-2 h-2 rounded-full bg-rose-500"
                  />
                )}
              </motion.button>
            );
          })}
        </nav>
      </div>


      {/* Article Reader Modal */}
      <Modal
        isOpen={Boolean(selectedArticle)}
        onClose={() => setSelectedArticle(null)}
        title={selectedArticle?.kategori || 'Berita Pramuka'}
        subtitle={
          selectedArticle
            ? `${formatBeritaDate(selectedArticle.tanggal)} · ${selectedArticle.penulis}`
            : undefined
        }
        maxWidthClass="max-w-2xl"
      >
        {selectedArticle && (
          <div className="space-y-4">
            <div className="rounded-xl overflow-hidden border border-[#3D1A26]">
              <NewsCoverImage
                src={selectedArticle.gambar}
                alt={selectedArticle.judul}
                className="w-full h-56 sm:h-64 object-cover"
              />
            </div>

            <h2 className="text-lg sm:text-xl font-bold text-white leading-snug">
              {selectedArticle.judul}
            </h2>

            <div className="space-y-3 text-sm text-[#E5CDD5] leading-relaxed">
              {selectedArticle.isi.split('\n\n').map((para, idx) => (
                <p key={idx}>{para}</p>
              ))}
            </div>

            <div className="pt-4 border-t border-[#331520] flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => void handleShareArticle(selectedArticle)}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#16070C] border border-[#4E2231] text-xs font-semibold text-white hover:bg-[#2A1019]"
              >
                <Share2 className="w-3.5 h-3.5 text-rose-300" />
                <span>Bagikan Berita</span>
              </button>
              <button
                type="button"
                onClick={() => setSelectedArticle(null)}
                className="px-4 py-2 rounded-xl bg-gradient-to-r from-[#800020] to-[#4C0519] text-white text-xs font-semibold"
              >
                Tutup
              </button>
            </div>
          </div>
        )}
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
            <div className="bg-white rounded-2xl p-5 inline-flex flex-col items-center space-y-2 border border-slate-200">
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

            <div className="bg-[#16070C] border border-[#331520] rounded-xl p-4 text-left space-y-2 text-xs">
              <div className="flex justify-between gap-2">
                <span className="text-[#9C7683]">Peserta</span>
                <span className="font-semibold text-white">{selectedTicketModal.peserta.nama}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#9C7683]">NTA</span>
                <span className="font-mono text-white tabular-nums">
                  {selectedTicketModal.peserta.nta}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#9C7683]">Status Cek-In</span>
                <span
                  className={`font-semibold ${
                    selectedTicketModal.peserta.checkin ? 'text-emerald-400' : 'text-amber-300'
                  }`}
                >
                  {selectedTicketModal.peserta.checkin
                    ? `Hadir (${selectedTicketModal.peserta.waktuCheckin})`
                    : 'Belum Cek-In'}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setSelectedTicketModal(null)}
              className="w-full py-2.5 rounded-xl bg-gradient-to-r from-[#800020] to-[#4C0519] text-white text-xs font-semibold"
            >
              Tutup
            </button>
          </div>
        )}
      </Modal>
      {memberAppDownloadModal}
    </div>
  );
};
