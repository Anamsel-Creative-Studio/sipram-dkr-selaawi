import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, MotionConfig } from 'motion/react';
import {
  AlertTriangle,
  ArrowLeft,
  Award,
  Bell,
  BellOff,
  BellRing,
  Box,
  Building2,
  CalendarDays,
  CalendarPlus,
  Check,
  CheckCircle2,
  ChevronRight,
  ClipboardList,
  Clock,
  Copy,
  Download,
  Eye,
  EyeOff,
  FileText,
  Fingerprint,
  Globe,
  Home,
  ImagePlus,
  Inbox,
  KeyRound,
  Lock,
  LogOut,
  MapPin,
  Megaphone,
  Moon,
  Newspaper,
  Package,
  Pencil,
  PlusSquare,
  Printer,
  QrCode,
  ScanFace,
  Search,
  Settings,
  Shield,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Star,
  Sun,
  Trash2,
  Trophy,
  Undo2,
  Upload,
  UserCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { INITIAL_SEED_DATA } from '../../data/seedData';
import {
  Agenda,
  Anggota,
  BeritaItem,
  BeritaKategori,
  CheckInResult,
  MemberAccountProfile,
  Organisasi,
  PartisipanKarier,
  PeminjamanInventaris,
  RencanaKegiatan,
  SipramukaData,
  VisibilitasAgenda,
} from '../../types/sipramuka';
import {
  ACTIVITY_POINT_RULES,
  buildAmbalanLeaderboard,
  buildMemberLeaderboard,
  resolveBeritaSumber,
} from '../../utils/activityPoints';
import {
  AgendaViewerContext,
  canViewAgenda,
  getAgendaVisibilityMeta,
  resolveAgendaVisibility,
} from '../../utils/agendaVisibility';
import {
  BiometricCapability,
  BiometricPreference,
  enrollBiometricDeviceLock,
  enrollBiometricServer,
  getBiometricCapability,
  loadBiometricPreference,
  revokeBiometricCredential,
  updateBiometricPreference,
  verifyLocalDeviceBiometric,
} from '../../utils/biometricAuth';
import { downloadCSV, todayISODate } from '../../utils/exportUtils';
import { compressImageDataUrlForFirestore } from '../../utils/firestoreSync';
import { checkInventoryConflict } from '../../utils/inventoryAvailability';
import { saveMemberAccount } from '../../utils/memberAuthSync';
import {
  getBrowserNotificationPermission,
  loadNotificationPrefs,
  MemberNotificationPrefs,
  requestBrowserNotificationPermission,
  saveNotificationPrefs,
  triggerLocalPushNotification,
} from '../../utils/memberNotifications';
import {
  downloadAgendaIcsFile,
  getDaysUntilAgenda,
  loadAgendaReminders,
  MemberAgendaCalendarPanel,
  saveAgendaReminders,
} from '../member/MemberAgendaCalendarPanel';
import { MemberBeritaDetailPage } from '../member/MemberBeritaDetailPage';
import { MemberBeritaView } from '../member/MemberBeritaView';
import { MemberBrandHeading } from '../member/MemberBrandHeading';
import { MemberIosModal } from '../member/MemberIosModal';
import { OrgAspirasiSkuView, OrgInventarisUnitView } from '../member/MemberOrgToolsPanel';
import {
  MemberPublicProfileModal,
  PublicMemberProfileTarget,
} from '../member/MemberPublicProfileModal';
import { MemberQrScannerModal } from '../member/MemberQrScannerModal';
import { OfficialReportModal } from '../OfficialReportModal';
import { OrgRencanaKegiatanPanel } from '../org/OrgRencanaKegiatanPanel';
import { RamyaLogo } from '../RamyaLogo';

export type OrgTabId = 'beranda' | 'agenda' | 'tambah-berita' | 'anggota' | 'profil';
type OrgProfileSubView =
  | 'menu'
  | 'anggota'
  | 'berita'
  | 'aspirasi'
  | 'inventaris'
  | 'rencana-kegiatan'
  | 'pengaturan';

interface OrgNavEntry {
  id: OrgTabId;
  label: string;
  dockLabel: string;
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
}

const ORG_NAV_ENTRIES: OrgNavEntry[] = [
  { id: 'beranda', label: 'Beranda', dockLabel: 'Beranda', icon: Home },
  { id: 'agenda', label: 'Agenda', dockLabel: 'Agenda', icon: CalendarDays },
  { id: 'tambah-berita', label: 'Tambah Berita', dockLabel: 'Berita', icon: PlusSquare },
  { id: 'anggota', label: 'Anggota', dockLabel: 'Anggota', icon: Users },
  { id: 'profil', label: 'Profil', dockLabel: 'Profil', icon: Building2 },
];

const BERITA_CATEGORIES: BeritaKategori[] = [
  'Kegiatan',
  'Pengumuman',
  'Prestasi',
  'Bakti Sosial',
];

const AGENDA_STATUS_TABS: Array<'Semua' | Agenda['status']> = [
  'Semua',
  'Pendaftaran Dibuka',
  'Akan Datang',
  'Berlangsung',
  'Selesai',
];

const DEFAULT_COVER_OPTIONS = [
  {
    label: 'Perkemahan & Tenda',
    url: '/src/assets/images/berita_perkemahan_pramuka_1797616443205.jpg',
  },
  {
    label: 'Musyawarah & Rapat',
    url: '/src/assets/images/berita_musyawarah_dkr_1797616444402.jpg',
  },
  {
    label: 'Bakti Sosial',
    url: '/src/assets/images/berita_bakti_sosial_1797616444746.jpg',
  },
];

const DOCK_SPRING = {
  type: 'spring' as const,
  stiffness: 440,
  damping: 32,
  mass: 0.8,
};

function getShortInitials(name?: string | null): string {
  const cleaned = String(name ?? '')
    .replace(/^(Ambalan|Racana|Saka|Sako|DKR|Unit|Kak)\s+/gi, '')
    .trim();
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'OR';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

function formatIndonesianDateLong(isoDate?: unknown): string {
  if (!isoDate) return '-';
  const str = typeof isoDate === 'string' ? isoDate.trim() : String(isoDate);
  if (!str) return '-';
  const parsed = new Date(str);
  if (Number.isNaN(parsed.getTime())) return str;
  try {
    return new Intl.DateTimeFormat('id-ID', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    }).format(parsed);
  } catch {
    return str;
  }
}

export interface OrgAppViewProps {
  data: SipramukaData;
  activeOrgProfile?: MemberAccountProfile | null;
  memberAccounts?: MemberAccountProfile[];
  themeMode: 'dark' | 'light';
  isPreviewMode?: boolean;
  embeddedInAdmin?: boolean;
  previewViewport?: 'desktop' | 'tablet' | 'mobile';
  initialTab?: OrgTabId;
  onToggleTheme?: (mode: 'dark' | 'light') => void;
  onAddBerita: (payload: Omit<BeritaItem, 'id'>) => void;
  onUpdateBerita?: (id: number, updates: Partial<BeritaItem>) => void;
  onDeleteBerita?: (id: number) => void;
  onAddAgenda?: (payload: Omit<Agenda, 'id'>) => void;
  onUpdateAgenda?: (id: number, updates: Partial<Agenda>) => void;
  onDeleteAgenda?: (id: number) => void;
  onAddAnggota?: (payload: Omit<Anggota, 'id'>) => void;
  onUpdateAnggota?: (id: number, updates: Partial<Anggota>) => void;
  onUpdateOrganisasi?: (id: number, updates: Partial<Organisasi>) => void;
  onUpdatePartisipanKarier?: (id: number, updates: Partial<PartisipanKarier>) => void;
  onAddPeminjamanInventaris?: (payload: Omit<PeminjamanInventaris, 'id'>) => void;
  onUpdatePeminjamanInventaris?: (id: number, updates: Partial<PeminjamanInventaris>) => void;
  onAddRencanaKegiatan?: (payload: Omit<RencanaKegiatan, 'id'>) => void;
  onUpdateRencanaKegiatan?: (id: number, updates: Partial<RencanaKegiatan>) => void;
  onDeleteRencanaKegiatan?: (id: number) => void;
  onAddTamuAgenda?: (payload: {
    nama: string;
    nta?: string;
    acara: string;
    kategoriPeserta: 'Pembina' | 'Tamu';
    jabatanTamu?: string;
    instansiTamu?: string;
    sessionName?: string;
  }) => unknown;
  onCheckInByCode?: (
    kodeOrNta: string,
    targetAgendaName?: string,
    sessionName?: string
  ) => CheckInResult;
  onUndoCheckIn?: (pesertaId: number) => void;
  memberAuthToken?: string | null;
  onUpdateMemberAuthAccount?: (payload: {
    currentPassword: string;
    newUsername?: string;
    newPassword?: string;
  }) => Promise<{ ok: boolean; error?: string }>;
  onProfileSaved?: (profile: MemberAccountProfile) => void;
  onExitToLogin?: () => void;
  onLogout?: () => Promise<void> | void;
  onNotify: (msg: string, type: 'success' | 'error' | 'info') => void;
}

export const OrgAppView: React.FC<OrgAppViewProps> = ({
  data,
  activeOrgProfile = null,
  memberAccounts = [],
  themeMode,
  isPreviewMode = false,
  embeddedInAdmin = false,
  previewViewport = 'desktop',
  initialTab = 'beranda',
  onToggleTheme,
  onAddBerita,
  onUpdateBerita,
  onDeleteBerita,
  onAddAgenda,
  onUpdateAgenda,
  onDeleteAgenda,
  onAddAnggota,
  onUpdateAnggota,
  onUpdateOrganisasi,
  onUpdatePartisipanKarier,
  onAddPeminjamanInventaris,
  onUpdatePeminjamanInventaris,
  onAddRencanaKegiatan,
  onUpdateRencanaKegiatan,
  onDeleteRencanaKegiatan,
  onAddTamuAgenda,
  onCheckInByCode,
  onUndoCheckIn,
  memberAuthToken = null,
  onUpdateMemberAuthAccount,
  onProfileSaved,
  onExitToLogin,
  onLogout,
  onNotify,
}) => {
  const isLight = themeMode === 'light';
  const orgTheme = isLight ? 'light' : 'dark';
  const mainScrollRef = useRef<HTMLElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const agendaCardRefs = useRef<Record<number, HTMLElement | null>>({});

  const [activeTab, setActiveTab] = useState<OrgTabId>(initialTab);
  const [profileSubView, setProfileSubView] = useState<OrgProfileSubView>('menu');
  const [orgSettingsScreen, setOrgSettingsScreen] = useState<
    'root' | 'account-hub' | 'org-info' | 'security'
  >('root');
  const [selectedPreviewOrgName, setSelectedPreviewOrgName] = useState<string>('');
  const [copiedUrl, setCopiedUrl] = useState(false);

  // Settings notifications, biometric, org info & security state
  const [notifPrefs, setNotifPrefs] = useState<MemberNotificationPrefs>(() =>
    loadNotificationPrefs()
  );
  const [browserNotifPerm, setBrowserNotifPerm] = useState<NotificationPermission | 'unsupported'>(
    () => getBrowserNotificationPermission()
  );
  const [biometricCap, setBiometricCap] = useState<BiometricCapability | null>(null);
  const [biometricPref, setBiometricPref] = useState<BiometricPreference | null>(() =>
    loadBiometricPreference()
  );
  const [biometricBusy, setBiometricBusy] = useState(false);

  const [uploadingOrgLogo, setUploadingOrgLogo] = useState(false);
  const [savingOrgInfo, setSavingOrgInfo] = useState(false);
  const [orgEditPangkalan, setOrgEditPangkalan] = useState('');
  const [orgEditPembina, setOrgEditPembina] = useState('');
  const [orgEditKetua, setOrgEditKetua] = useState('');
  const [orgEditTelepon, setOrgEditTelepon] = useState('');
  const [orgEditEmail, setOrgEditEmail] = useState('');
  const [orgEditAlamat, setOrgEditAlamat] = useState('');

  const [secOrgUsername, setSecOrgUsername] = useState(activeOrgProfile?.username ?? '');
  const [secOrgCurrentPassword, setSecOrgCurrentPassword] = useState('');
  const [secOrgNewPassword, setSecOrgNewPassword] = useState('');
  const [secOrgConfirmPassword, setSecOrgConfirmPassword] = useState('');
  const [showSecOrgPasswords, setShowSecOrgPasswords] = useState(false);
  const [savingSecOrg, setSavingSecOrg] = useState(false);

  // Beranda (MemberBeritaView parity) state
  const [newsCategory, setNewsCategory] = useState<'Semua' | BeritaKategori>('Semua');
  const [newsSearch, setNewsSearch] = useState('');
  const [selectedArticle, setSelectedArticle] = useState<BeritaItem | null>(null);
  const [articleReturnTab, setArticleReturnTab] = useState<'beranda'>('beranda');

  // Agenda state (MemberAppView parity)
  const [agendaStatusFilter, setAgendaStatusFilter] = useState<'Semua' | Agenda['status']>('Semua');
  const [agendaSearch, setAgendaSearch] = useState('');
  const [showAgendaCalendar, setShowAgendaCalendar] = useState(false);
  const [agendaSelectedDate, setAgendaSelectedDate] = useState<string | null>(null);
  const [agendaReminderIds, setAgendaReminderIds] = useState<number[]>(() =>
    loadAgendaReminders()
  );
  const [highlightedAgendaId, setHighlightedAgendaId] = useState<number | null>(null);
  const [selectedAgendaDetail, setSelectedAgendaDetail] = useState<Agenda | null>(null);
  const [scanTargetAgenda, setScanTargetAgenda] = useState<Agenda | null>(null);
  const [scanSessionName, setScanSessionName] = useState<string>('');
  const [lastScanResult, setLastScanResult] = useState<CheckInResult | null>(null);
  const [tamuAgendaModalOpen, setTamuAgendaModalOpen] = useState(false);
  const [tamuKategori, setTamuKategori] = useState<'Pembina' | 'Tamu'>('Pembina');
  const [tamuNama, setTamuNama] = useState('');
  const [tamuNta, setTamuNta] = useState('');
  const [tamuJabatan, setTamuJabatan] = useState('');
  const [tamuInstansi, setTamuInstansi] = useState('');
  const [tamuSesi, setTamuSesi] = useState('');
  const [reportModalOpen, setReportModalOpen] = useState(false);

  // Tambah Berita composer state
  const [editingBeritaId, setEditingBeritaId] = useState<number | null>(null);
  const [judul, setJudul] = useState('');
  const [kategori, setKategori] = useState<BeritaKategori>('Kegiatan');
  const [ringkasan, setRingkasan] = useState('');
  const [isi, setIsi] = useState('');
  const [tanggal, setTanggal] = useState(() => todayISODate());
  const [penulis, setPenulis] = useState('');
  const [gambar, setGambar] = useState(DEFAULT_COVER_OPTIONS[0].url);
  const [unggulan, setUnggulan] = useState(false);
  const [uploadingCover, setUploadingCover] = useState(false);

  // Member directory filters (Anggota tab)
  const [memberSearch, setMemberSearch] = useState('');
  const [memberGenderFilter, setMemberGenderFilter] = useState<'Semua' | 'Pa' | 'Pi'>('Semua');
  const [memberStatusFilter, setMemberStatusFilter] = useState<'Semua' | Anggota['status']>(
    'Semua'
  );
  const [memberTingkatanFilter, setMemberTingkatanFilter] = useState<string>('Semua');
  const [viewingPublicMember, setViewingPublicMember] =
    useState<PublicMemberProfileTarget | null>(null);

  // Quick-add & Edit Agenda modal states
  const [isAddAgendaOpen, setIsAddAgendaOpen] = useState(false);
  const [editingAgendaId, setEditingAgendaId] = useState<number | null>(null);
  const [agNama, setAgNama] = useState('');
  const [agTanggal, setAgTanggal] = useState(() => todayISODate());
  const [agWaktu, setAgWaktu] = useState('08:00 WIB');
  const [agLokasi, setAgLokasi] = useState('');
  const [agKuota, setAgKuota] = useState('50');
  const [agStatus, setAgStatus] = useState<Agenda['status']>('Pendaftaran Dibuka');
  const [agCatatan, setAgCatatan] = useState('');
  const [agTutupKuota, setAgTutupKuota] = useState(false);
  const [agNotulensi, setAgNotulensi] = useState('');
  const [agSesiText, setAgSesiText] = useState('');
  const [agVisibilitas, setAgVisibilitas] = useState<VisibilitasAgenda>('organisasi');
  const [agInvBookings, setAgInvBookings] = useState<
    Array<{ inventarisId: number; qty: number }>
  >([]);
  const [agInvPickerId, setAgInvPickerId] = useState('');
  const [agInvPickerQty, setAgInvPickerQty] = useState('1');
  const [confirmDeleteAgendaModal, setConfirmDeleteAgendaModal] = useState<Agenda | null>(null);

  // Member Verification & Tingkatan modal states
  const [managingMember, setManagingMember] = useState<Anggota | null>(null);
  const [editMemberStatus, setEditMemberStatus] = useState<Anggota['status']>('Aktif');
  const [editMemberVerif, setEditMemberVerif] = useState<'Menunggu' | 'Terverifikasi'>(
    'Terverifikasi'
  );
  const [editMemberTingkatan, setEditMemberTingkatan] = useState<Anggota['tingkatan']>('Calon');

  const [isAddAnggotaOpen, setIsAddAnggotaOpen] = useState(false);
  const [anNama, setAnNama] = useState('');
  const [anNta, setAnNta] = useState('');
  const [anGender, setAnGender] = useState<'Pa' | 'Pi'>('Pa');
  const [anGolongan, setAnGolongan] = useState<Anggota['golongan']>('Penegak');
  const [anTingkatan, setAnTingkatan] = useState<Anggota['tingkatan']>('Calon');
  const [anTelepon, setAnTelepon] = useState('');
  const [anStatus, setAnStatus] = useState<Anggota['status']>('Aktif');

  useEffect(() => {
    setActiveTab(initialTab);
    setSelectedArticle(null);
  }, [initialTab]);

  useEffect(() => {
    document.documentElement.setAttribute('data-member-active-theme', orgTheme);
    return () => {
      document.documentElement.removeAttribute('data-member-active-theme');
    };
  }, [orgTheme]);

  // Organizations available (for admin preview picker)
  const organisasiList = useMemo(
    () => (Array.isArray(data.organisasi) ? data.organisasi.filter(Boolean) : []),
    [data.organisasi]
  );

  const activeOrgName = useMemo(() => {
    if (activeOrgProfile?.ambalan?.trim()) return activeOrgProfile.ambalan.trim();
    if (selectedPreviewOrgName.trim()) return selectedPreviewOrgName.trim();
    return organisasiList[0]?.nama || data.pengaturanAgenda.namaGugusDepan || 'Ambalan SIPRAM';
  }, [
    activeOrgProfile?.ambalan,
    selectedPreviewOrgName,
    organisasiList,
    data.pengaturanAgenda.namaGugusDepan,
  ]);

  const activeOrgRecord = useMemo(() => {
    const key = activeOrgName.trim().toLowerCase();
    return organisasiList.find((o) => o.nama.trim().toLowerCase() === key) || null;
  }, [organisasiList, activeOrgName]);

  const activePangkalan = useMemo(
    () =>
      activeOrgProfile?.pangkalan ||
      (activeOrgRecord as unknown as { pangkalan?: string })?.pangkalan ||
      data.pengaturanAgenda.namaGugusDepan ||
      'Kwartir Ranting',
    [activeOrgProfile?.pangkalan, activeOrgRecord, data.pengaturanAgenda.namaGugusDepan]
  );

  useEffect(() => {
    if (!editingBeritaId && !penulis) {
      setPenulis(activeOrgProfile?.nama || activeOrgName);
    }
  }, [editingBeritaId, penulis, activeOrgProfile?.nama, activeOrgName]);

  useEffect(() => {
    if (profileSubView !== 'pengaturan') {
      setOrgSettingsScreen('root');
    }
  }, [profileSubView]);

  useEffect(() => {
    let cancelled = false;
    void getBiometricCapability().then((cap) => {
      if (!cancelled) setBiometricCap(cap);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    setOrgEditPangkalan(activeOrgRecord?.pangkalan || activeOrgProfile?.pangkalan || '');
    setOrgEditPembina(activeOrgRecord?.pembina || '');
    setOrgEditKetua(activeOrgRecord?.ketua || activeOrgProfile?.nama || '');
    setOrgEditTelepon(activeOrgRecord?.telepon || activeOrgProfile?.noTelepon || '');
    setOrgEditEmail(activeOrgRecord?.email || activeOrgProfile?.email || '');
    setOrgEditAlamat(activeOrgRecord?.alamat || activeOrgProfile?.alamatLengkap || '');
  }, [activeOrgRecord, activeOrgProfile]);

  useEffect(() => {
    setSecOrgUsername(activeOrgProfile?.username ?? '');
  }, [activeOrgProfile?.username]);

  const orgLogoSrc = activeOrgRecord?.logo || activeOrgProfile?.photoURL || '';

  const handleEnrollBiometric = async () => {
    const uid = activeOrgProfile?.uid || `org-${activeOrgName.toLowerCase().replace(/\s+/g, '-')}`;
    setBiometricBusy(true);
    try {
      const common = {
        uid,
        username: activeOrgProfile?.username || activeOrgProfile?.email || activeOrgName,
        identifier: activeOrgProfile?.username || activeOrgProfile?.email || activeOrgName,
        displayName: activeOrgName,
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
      onNotify('Akses Face ID / Touch ID dinonaktifkan di perangkat ini.', 'info');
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

  // News data (exact MemberAppView sorting + fallback)
  const newsItems = useMemo(() => {
    const raw = Array.isArray(data.berita) ? data.berita.filter(Boolean) : [];
    const source = raw.length > 0 ? raw : INITIAL_SEED_DATA.berita;
    return [...source].sort((a, b) => {
      if (Boolean(a?.unggulan) !== Boolean(b?.unggulan)) return a?.unggulan ? -1 : 1;
      return (
        String(b?.tanggal || '').localeCompare(String(a?.tanggal || '')) ||
        Number(b?.id ?? 0) - Number(a?.id ?? 0)
      );
    });
  }, [data.berita]);

  const isUsingFallbackBerita = data.berita.length === 0;

  const filteredNews = useMemo(() => {
    const q = newsSearch.trim().toLowerCase();
    return newsItems.filter((item) => {
      const catOk = newsCategory === 'Semua' || item.kategori === newsCategory;
      const textOk =
        !q ||
        item.judul.toLowerCase().includes(q) ||
        item.ringkasan.toLowerCase().includes(q) ||
        item.penulis.toLowerCase().includes(q) ||
        (item.ambalan || '').toLowerCase().includes(q);
      return catOk && textOk;
    });
  }, [newsItems, newsCategory, newsSearch]);

  const orgBeritaList = useMemo(() => {
    const targetKey = activeOrgName.trim().toLowerCase();
    return newsItems.filter((b) => {
      if (resolveBeritaSumber(b) !== 'Ambalan') return false;
      if (!b.ambalan) return false;
      return b.ambalan.trim().toLowerCase() === targetKey;
    });
  }, [newsItems, activeOrgName]);

  const pengumumanFeed = useMemo(
    () => newsItems.filter((b) => b.kategori === 'Pengumuman').slice(0, 6),
    [newsItems]
  );

  // Agendas (filtered by visibility: public, member-only, or specifically targeted to this org)
  const orgAgendaViewer = useMemo<AgendaViewerContext>(
    () => ({
      role: 'organization',
      orgNames: [activeOrgName],
      isMember: true,
    }),
    [activeOrgName]
  );

  const visibleAgendas = useMemo(() => {
    const list = Array.isArray(data.agenda) ? data.agenda.filter(Boolean) : [];
    return list.filter((ev) => canViewAgenda(ev, orgAgendaViewer));
  }, [data.agenda, orgAgendaViewer]);

  const sortedAgendas = useMemo(() => {
    return [...visibleAgendas].sort((a, b) =>
      String(b.tanggal || '').localeCompare(String(a.tanggal || ''))
    );
  }, [visibleAgendas]);

  const upcomingAgendas = useMemo(
    () => sortedAgendas.filter((a) => a.status !== 'Selesai').slice(0, 5),
    [sortedAgendas]
  );

  const openAgendaItems = useMemo(
    () => sortedAgendas.filter((a) => a.status === 'Pendaftaran Dibuka' || a.status === 'Berlangsung'),
    [sortedAgendas]
  );

  const filteredAgendas = useMemo(() => {
    const q = agendaSearch.trim().toLowerCase();
    return sortedAgendas.filter((ev) => {
      const statusOk = agendaStatusFilter === 'Semua' || ev.status === agendaStatusFilter;
      const dateOk = !agendaSelectedDate || String(ev.tanggal || '').slice(0, 10) === agendaSelectedDate;
      const textOk =
        !q ||
        ev.nama.toLowerCase().includes(q) ||
        ev.lokasi.toLowerCase().includes(q) ||
        (ev.ambalanPenyelenggara || '').toLowerCase().includes(q);
      return statusOk && dateOk && textOk;
    });
  }, [sortedAgendas, agendaStatusFilter, agendaSelectedDate, agendaSearch]);

  // Org members & leaderboard
  const orgMembers = useMemo(() => {
    const key = activeOrgName.trim().toLowerCase();
    return (Array.isArray(data.anggota) ? data.anggota : []).filter(
      (a) => (a.ambalan || '').trim().toLowerCase() === key
    );
  }, [data.anggota, activeOrgName]);

  const filteredOrgMembers = useMemo(() => {
    const q = memberSearch.trim().toLowerCase();
    return orgMembers.filter((m) => {
      const genderOk = memberGenderFilter === 'Semua' || m.gender === memberGenderFilter;
      const statusOk = memberStatusFilter === 'Semua' || m.status === memberStatusFilter;
      const tingkatOk =
        memberTingkatanFilter === 'Semua' || (m.tingkatan || 'Calon') === memberTingkatanFilter;
      const textOk =
        !q ||
        (m.nama || '').toLowerCase().includes(q) ||
        (m.nta || '').toLowerCase().includes(q) ||
        (m.tingkatan || '').toLowerCase().includes(q) ||
        (m.golongan || '').toLowerCase().includes(q);
      return genderOk && statusOk && tingkatOk && textOk;
    });
  }, [orgMembers, memberSearch, memberGenderFilter, memberStatusFilter, memberTingkatanFilter]);

  const orgMemberStats = useMemo(() => {
    const total = orgMembers.length;
    const putra = orgMembers.filter((m) => m.gender === 'Pa').length;
    const putri = orgMembers.filter((m) => m.gender === 'Pi').length;
    const aktif = orgMembers.filter((m) => m.status === 'Aktif').length;
    return { total, putra, putri, aktif };
  }, [orgMembers]);

  const ambalanRankEntry = useMemo(() => {
    const board = buildAmbalanLeaderboard(memberAccounts, data);
    const key = activeOrgName.trim().toLowerCase();
    return board.find((e) => e.nama.trim().toLowerCase() === key) || null;
  }, [memberAccounts, data, activeOrgName]);

  const memberLeaderboardByNta = useMemo(() => {
    const entries = buildMemberLeaderboard(memberAccounts, data);
    const map = new Map<string, (typeof entries)[number]>();
    entries.forEach((entry) => {
      const nta = String(entry.account?.nta || entry.anggotaRecord?.nta || '').trim().toLowerCase();
      if (nta) map.set(nta, entry);
    });
    return map;
  }, [memberAccounts, data]);

  const memberAppPengumuman = (data.pengaturanAgenda.memberAppPengumuman || '').trim();

  // Navigation helpers
  const scrollToTop = () => {
    mainScrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSelectOrgTab = (tab: OrgTabId) => {
    setSelectedArticle(null);
    setActiveTab(tab);
    if (tab === 'profil') setProfileSubView('menu');
    scrollToTop();
  };

  const handleOpenArticle = (article: BeritaItem) => {
    setArticleReturnTab('beranda');
    setSelectedArticle(article);
    scrollToTop();
  };

  const handleShareArticle = async (article: BeritaItem) => {
    const shareText = `${article.judul}\n${article.ringkasan || ''}`.trim();
    try {
      if (navigator.share) {
        await navigator.share({ title: article.judul, text: shareText });
      } else {
        await navigator.clipboard.writeText(shareText);
        onNotify('Tautan berita berhasil disalin untuk dibagikan.', 'success');
      }
    } catch {
      // ignore user cancel
    }
  };

  const handleFocusAgenda = (agendaId: number) => {
    setSelectedArticle(null);
    setActiveTab('agenda');
    setAgendaStatusFilter('Semua');
    setAgendaSelectedDate(null);
    setHighlightedAgendaId(agendaId);
    window.setTimeout(() => {
      agendaCardRefs.current[agendaId]?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 180);
    window.setTimeout(() => setHighlightedAgendaId(null), 2600);
  };

  const orgPortalUrl =
    typeof window !== 'undefined' ? `${window.location.origin}/?app=organisasi` : '/?app=organisasi';

  const handleCopyUrl = async () => {
    try {
      await navigator.clipboard.writeText(orgPortalUrl);
      setCopiedUrl(true);
      onNotify('Tautan Aplikasi Organisasi berhasil disalin.', 'success');
      window.setTimeout(() => setCopiedUrl(false), 2000);
    } catch {
      onNotify('Gagal menyalin tautan otomatis.', 'error');
    }
  };

  // Publish / Edit news helpers
  const handleUploadCover = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      onNotify('Pilih berkas gambar (JPG, PNG, atau WEBP).', 'error');
      return;
    }
    setUploadingCover(true);
    try {
      const reader = new FileReader();
      const rawUrl = await new Promise<string>((resolve, reject) => {
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('Gagal membaca gambar'));
        reader.readAsDataURL(file);
      });
      const compressed = await compressImageDataUrlForFirestore(rawUrl);
      setGambar(compressed);
      onNotify('Gambar sampul siap digunakan.', 'success');
    } catch {
      onNotify('Gagal memproses gambar sampul.', 'error');
    } finally {
      setUploadingCover(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const resetBeritaForm = () => {
    setEditingBeritaId(null);
    setJudul('');
    setKategori('Kegiatan');
    setRingkasan('');
    setIsi('');
    setTanggal(todayISODate());
    setPenulis(activeOrgProfile?.nama || activeOrgName);
    setGambar(DEFAULT_COVER_OPTIONS[0].url);
    setUnggulan(false);
  };

  const startEditBerita = (item: BeritaItem) => {
    setEditingBeritaId(item.id);
    setJudul(item.judul);
    setKategori(item.kategori);
    setRingkasan(item.ringkasan);
    setIsi(item.isi);
    setTanggal(item.tanggal || todayISODate());
    setPenulis(item.penulis || activeOrgName);
    setGambar(item.gambar || DEFAULT_COVER_OPTIONS[0].url);
    setUnggulan(Boolean(item.unggulan));
    handleSelectOrgTab('tambah-berita');
  };

  const handleSubmitBerita = (e: React.FormEvent) => {
    e.preventDefault();
    if (!judul.trim() || !ringkasan.trim() || !isi.trim()) {
      onNotify('Judul, ringkasan, dan isi berita wajib dilengkapi.', 'error');
      return;
    }
    const payload: Omit<BeritaItem, 'id'> = {
      judul: judul.trim(),
      kategori,
      ringkasan: ringkasan.trim(),
      isi: isi.trim(),
      tanggal: tanggal || todayISODate(),
      penulis: penulis.trim() || activeOrgName,
      gambar: gambar.trim() || DEFAULT_COVER_OPTIONS[0].url,
      unggulan,
      sumber: 'Ambalan',
      ambalan: activeOrgName,
      pangkalan: activePangkalan,
      ...(activeOrgProfile?.uid ? { authorUid: activeOrgProfile.uid } : {}),
    };

    if (editingBeritaId !== null && onUpdateBerita && !isUsingFallbackBerita) {
      onUpdateBerita(editingBeritaId, payload);
      onNotify('Berita organisasi berhasil diperbarui.', 'success');
    } else {
      onAddBerita(payload);
      onNotify('Berita organisasi diterbitkan ke Aplikasi Anggota!', 'success');
    }
    resetBeritaForm();
  };

  const openMemberModal = (m: Anggota) => {
    const ntaKey = String(m.nta || '').trim().toLowerCase();
    const lbEntry = ntaKey ? memberLeaderboardByNta.get(ntaKey) : undefined;
    const matchedKarier = (data.partisipanKarier || []).filter(
      (k) => String(k.nta || '').trim().toLowerCase() === ntaKey
    );
    const matchedDiklat = (data.diklat || []).filter(
      (d) => String(d.nta || '').trim().toLowerCase() === ntaKey
    );
    setViewingPublicMember({
      key: `org-member-${m.id}`,
      nama: m.nama,
      nta: m.nta || '-',
      photoURL: m.foto,
      gender: m.gender || 'Pa',
      golongan: m.golongan || 'Penegak',
      tingkatan: m.tingkatan || 'Calon',
      ambalan: m.ambalan || activeOrgName,
      pangkalan: m.pangkalan || activePangkalan,
      status: m.status || 'Aktif',
      roleLabel: m.tingkatan && m.tingkatan !== '-' ? `${m.golongan} ${m.tingkatan}` : m.golongan,
      hasAppAccount: Boolean(lbEntry),
      account: lbEntry?.account,
      anggota: m,
      leaderboardEntry: lbEntry,
      rank: lbEntry?.rank ?? '-',
      kegiatanCount: lbEntry?.checkInCount ?? 0,
      karierItems: matchedKarier,
      diklatItems: matchedDiklat,
    });
  };

  const appName =
    data.pengaturanAgenda.orgAppName || data.pengaturanAgenda.memberAppName || 'SIPRAM';
  const forceShowDock = previewViewport === 'tablet' || previewViewport === 'mobile';
  const isMobilePreview = previewViewport === 'mobile';

  const embeddedWidthClass =
    previewViewport === 'mobile'
      ? 'max-w-[390px] mx-auto rounded-[36px] shadow-2xl ring-[6px] ring-slate-900/15 dark:ring-white/10'
      : previewViewport === 'tablet'
        ? 'max-w-[768px] mx-auto rounded-[28px] shadow-xl ring-1 ring-black/10 dark:ring-white/10'
        : 'w-full rounded-[20px] shadow-sm';

  const openCreateAgendaModal = () => {
    setEditingAgendaId(null);
    setAgNama('');
    setAgTanggal(todayISODate());
    setAgWaktu('08:00 WIB');
    setAgLokasi('');
    setAgKuota('50');
    setAgStatus('Pendaftaran Dibuka');
    setAgCatatan('');
    setAgTutupKuota(false);
    setAgNotulensi('');
    setAgSesiText('');
    setAgVisibilitas('organisasi');
    setAgInvBookings([]);
    setAgInvPickerId('');
    setAgInvPickerQty('1');
    setIsAddAgendaOpen(true);
  };

  const openEditAgendaModal = (ev: Agenda) => {
    setEditingAgendaId(ev.id);
    setAgNama(ev.nama);
    setAgTanggal(ev.tanggal || todayISODate());
    setAgWaktu(ev.waktu || '08:00 WIB');
    setAgLokasi(ev.lokasi || '');
    setAgKuota(String(ev.kuota || 50));
    setAgStatus(ev.status);
    setAgCatatan(ev.catatan || '');
    setAgTutupKuota(Boolean(ev.pendaftaranDitutup));
    setAgNotulensi(ev.notulensiSingkat || '');
    setAgSesiText((ev.sesiDaftar || []).join(', '));
    setAgVisibilitas(resolveAgendaVisibility(ev));
    setAgInvBookings([]);
    setAgInvPickerId('');
    setAgInvPickerQty('1');
    setIsAddAgendaOpen(true);
  };

  const agPickerConflictCheck = useMemo(() => {
    const id = Number(agInvPickerId);
    const item = (data.inventaris || []).find((inv) => inv.id === id);
    if (!item || !agTanggal) return null;
    const reqQty = Math.max(1, Math.floor(Number(agInvPickerQty) || 1));
    return checkInventoryConflict(item, reqQty, data.peminjamanInventaris || [], agTanggal, agTanggal);
  }, [agInvPickerId, agInvPickerQty, data.inventaris, data.peminjamanInventaris, agTanggal]);

  const handleAddAgendaInvBooking = () => {
    const id = Number(agInvPickerId);
    const item = (data.inventaris || []).find((inv) => inv.id === id);
    if (!item) {
      onNotify('Pilih barang inventaris terlebih dahulu.', 'error');
      return;
    }
    const qty = Math.max(1, Math.floor(Number(agInvPickerQty) || 1));
    const existingQty = agInvBookings.find((b) => b.inventarisId === id)?.qty ?? 0;
    const nextQty = existingQty + qty;
    const check = checkInventoryConflict(
      item,
      nextQty,
      data.peminjamanInventaris || [],
      agTanggal || todayISODate(),
      agTanggal || todayISODate()
    );
    if (check.hasConflict) {
      onNotify(check.message || 'Stok inventaris tidak mencukupi pada tanggal agenda ini.', 'error');
      return;
    }
    setAgInvBookings((prev) => {
      if (prev.some((b) => b.inventarisId === id)) {
        return prev.map((b) => (b.inventarisId === id ? { ...b, qty: nextQty } : b));
      }
      return [...prev, { inventarisId: id, qty }];
    });
    setAgInvPickerId('');
    setAgInvPickerQty('1');
  };

  const handleSubmitQuickAgenda = (e: React.FormEvent) => {
    e.preventDefault();
    if (!agNama.trim() || !agLokasi.trim()) {
      onNotify('Nama agenda dan lokasi wajib diisi.', 'error');
      return;
    }
    const parsedSesiDaftar = agSesiText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const tanggalAgenda = agTanggal || todayISODate();
    for (const booking of agInvBookings) {
      const inv = (data.inventaris || []).find((i) => i.id === booking.inventarisId);
      if (!inv) continue;
      const check = checkInventoryConflict(
        inv,
        booking.qty,
        data.peminjamanInventaris || [],
        tanggalAgenda,
        tanggalAgenda
      );
      if (check.hasConflict) {
        onNotify(check.message || `Stok ${inv.nama} bentrok pada tanggal agenda ini.`, 'error');
        return;
      }
    }

    if (editingAgendaId !== null) {
      if (onUpdateAgenda) {
        onUpdateAgenda(editingAgendaId, {
          nama: agNama.trim(),
          tanggal: tanggalAgenda,
          waktu: agWaktu.trim() || '08:00 WIB',
          lokasi: agLokasi.trim(),
          kuota: Math.max(1, Number(agKuota) || 50),
          status: agStatus,
          visibilitas: agVisibilitas,
          organisasiTarget: agVisibilitas === 'organisasi' ? [activeOrgName] : [],
          catatan: agCatatan.trim() || undefined,
          pendaftaranDitutup: agTutupKuota,
          notulensiSingkat: agNotulensi.trim() || undefined,
          sesiDaftar: parsedSesiDaftar,
        });
        if (agInvBookings.length > 0 && onAddPeminjamanInventaris) {
          agInvBookings.forEach((b, idx) => {
            const inv = (data.inventaris || []).find((i) => i.id === b.inventarisId);
            if (!inv) return;
            onAddPeminjamanInventaris({
              kodePeminjaman: `PJM-${Date.now().toString().slice(-4)}${idx + 1}`,
              inventarisId: inv.id,
              kodeBarang: inv.kode,
              namaBarang: inv.nama,
              jumlahDipinjam: b.qty,
              namaPeminjam: activeOrgProfile?.nama || activeOrgName,
              organisasiPeminjam: activeOrgName,
              keperluan: `Agenda: ${agNama.trim()}`,
              tanggalPinjam: tanggalAgenda,
              tanggalRencanaKembali: tanggalAgenda,
              agendaId: editingAgendaId,
              agendaNama: agNama.trim(),
              status: 'Dipinjam',
            });
          });
        }
        onNotify('Perubahan agenda berhasil disimpan.', 'success');
      } else {
        onNotify('Fitur edit agenda belum terhubung di pratinjau ini.', 'info');
      }
      setIsAddAgendaOpen(false);
      setEditingAgendaId(null);
      setAgInvBookings([]);
      return;
    }
    const payload: Omit<Agenda, 'id'> = {
      nama: agNama.trim(),
      tanggal: tanggalAgenda,
      waktu: agWaktu.trim() || '08:00 WIB',
      lokasi: agLokasi.trim(),
      kuota: Math.max(1, Number(agKuota) || 50),
      terdaftar: 0,
      status: agStatus,
      tingkatKegiatan: 'Ambalan',
      ambalanPenyelenggara: activeOrgName,
      visibilitas: agVisibilitas,
      organisasiTarget: agVisibilitas === 'organisasi' ? [activeOrgName] : [],
      catatan: agCatatan.trim() || undefined,
      pendaftaranDitutup: agTutupKuota,
      notulensiSingkat: agNotulensi.trim() || undefined,
      sesiDaftar: parsedSesiDaftar,
    };
    if (onAddAgenda) {
      onAddAgenda(payload);
    } else {
      onNotify('Fitur tambah agenda belum terhubung di pratinjau ini.', 'info');
    }
    if (agInvBookings.length > 0 && onAddPeminjamanInventaris) {
      agInvBookings.forEach((b, idx) => {
        const inv = (data.inventaris || []).find((i) => i.id === b.inventarisId);
        if (!inv) return;
        onAddPeminjamanInventaris({
          kodePeminjaman: `PJM-${Date.now().toString().slice(-4)}${idx + 1}`,
          inventarisId: inv.id,
          kodeBarang: inv.kode,
          namaBarang: inv.nama,
          jumlahDipinjam: b.qty,
          namaPeminjam: activeOrgProfile?.nama || activeOrgName,
          organisasiPeminjam: activeOrgName,
          keperluan: `Agenda: ${agNama.trim()}`,
          tanggalPinjam: tanggalAgenda,
          tanggalRencanaKembali: tanggalAgenda,
          agendaNama: agNama.trim(),
          status: 'Dipinjam',
        });
      });
      onNotify(`${agInvBookings.length} perlengkapan sanggar direservasi untuk agenda.`, 'success');
    }
    setIsAddAgendaOpen(false);
    setEditingAgendaId(null);
    setAgNama('');
    setAgLokasi('');
    setAgCatatan('');
    setAgKuota('50');
    setAgTanggal(todayISODate());
    setAgTutupKuota(false);
    setAgNotulensi('');
    setAgSesiText('');
    setAgVisibilitas('organisasi');
    setAgInvBookings([]);
  };

  const openManageMemberModal = (m: Anggota) => {
    setManagingMember(m);
    setEditMemberStatus(m.status);
    setEditMemberVerif(m.verifikasiStatus || (m.tingkatan === 'Calon' ? 'Menunggu' : 'Terverifikasi'));
    setEditMemberTingkatan(m.tingkatan || 'Calon');
  };

  const handleSaveManageMember = (e: React.FormEvent) => {
    e.preventDefault();
    if (!managingMember) return;
    if (!onUpdateAnggota) {
      onNotify('Pembaruan data anggota belum terhubung di pratinjau ini.', 'info');
      return;
    }
    onUpdateAnggota(managingMember.id, {
      status: editMemberStatus,
      verifikasiStatus: editMemberVerif,
      tingkatan: editMemberTingkatan,
    });
    onNotify(`Status & tingkatan ${managingMember.nama} diperbarui.`, 'success');
    setManagingMember(null);
  };

  const handleSubmitQuickAnggota = (e: React.FormEvent) => {
    e.preventDefault();
    if (!anNama.trim()) {
      onNotify('Nama lengkap anggota wajib diisi.', 'error');
      return;
    }
    const payload: Omit<Anggota, 'id'> = {
      nama: anNama.trim(),
      nta: anNta.trim() || '-',
      gender: anGender,
      golongan: anGolongan,
      tingkatan: anTingkatan,
      ambalan: activeOrgName,
      pangkalan: activePangkalan,
      status: anStatus,
      verifikasiStatus: 'Terverifikasi',
      noTelepon: anTelepon.trim() || undefined,
    };
    if (onAddAnggota) {
      onAddAnggota(payload);
    } else {
      onNotify('Fitur tambah anggota belum terhubung di pratinjau ini.', 'info');
    }
    setIsAddAnggotaOpen(false);
    setAnNama('');
    setAnNta('');
    setAnTelepon('');
    setAnGender('Pa');
    setAnGolongan('Penegak');
    setAnTingkatan('Calon');
    setAnStatus('Aktif');
  };

  const contextualAction = (() => {
    if (activeTab === 'agenda') {
      return {
        label: 'Tambah Agenda',
        icon: CalendarPlus,
        onClick: openCreateAgendaModal,
      };
    }
    if (activeTab === 'anggota') {
      return {
        label: 'Tambah Anggota',
        icon: UserPlus,
        onClick: () => setIsAddAnggotaOpen(true),
      };
    }
    if (activeTab === 'tambah-berita') {
      return {
        label: 'Berita Baru',
        icon: PlusSquare,
        onClick: () => {
          resetBeritaForm();
          scrollToTop();
          onNotify('Formulir siap untuk menulis berita baru.', 'info');
        },
      };
    }
    if (activeTab === 'profil') {
      if (profileSubView === 'pengaturan') {
        return {
          label: copiedUrl ? 'Tersalin' : 'Salin Tautan',
          icon: copiedUrl ? Check : Copy,
          onClick: () => void handleCopyUrl(),
        };
      }
      if (profileSubView === 'anggota') {
        return {
          label: 'Tambah Anggota',
          icon: UserPlus,
          onClick: () => setIsAddAnggotaOpen(true),
        };
      }
      if (profileSubView === 'berita') {
        return {
          label: 'Tambah Berita',
          icon: PlusSquare,
          onClick: () => handleSelectOrgTab('tambah-berita'),
        };
      }
      if (profileSubView === 'rencana-kegiatan') {
        return {
          label: 'Menu Profil',
          icon: ArrowLeft,
          onClick: () => setProfileSubView('menu'),
        };
      }
      return {
        label: 'Pengaturan',
        icon: Settings,
        onClick: () => setProfileSubView('pengaturan'),
      };
    }
    return {
      label: 'Tambah Berita',
      icon: PlusSquare,
      onClick: () => handleSelectOrgTab('tambah-berita'),
    };
  })();

  const ContextualActionIcon = contextualAction.icon;

  const headerActionButtons = (
    <div className="flex items-center gap-2 shrink-0 no-print">
      {isPreviewMode && organisasiList.length > 0 && previewViewport !== 'mobile' && (
        <select
          aria-label="Pilih organisasi pratinjau"
          value={selectedPreviewOrgName || activeOrgName}
          onChange={(e) => setSelectedPreviewOrgName(e.target.value)}
          className="mref-input hidden @2xl:block text-xs rounded-full px-3 py-1.5 font-bold max-w-[180px] cursor-pointer"
        >
          {organisasiList.map((org) => (
            <option key={org.id} value={org.nama}>
              {org.nama}
            </option>
          ))}
        </select>
      )}
      {onToggleTheme && (
        <button
          type="button"
          onClick={() => onToggleTheme(isLight ? 'dark' : 'light')}
          title={isLight ? 'Mode Gelap' : 'Mode Terang'}
          aria-label={isLight ? 'Mode Gelap' : 'Mode Terang'}
          className="mref-icon-btn w-9 h-9 rounded-full inline-flex items-center justify-center cursor-pointer"
        >
          {isLight ? <Moon className="w-4 h-4 mref-accent" /> : <Sun className="w-4 h-4 mref-accent" />}
        </button>
      )}
      <button
        type="button"
        onClick={contextualAction.onClick}
        title={contextualAction.label}
        aria-label={contextualAction.label}
        className="mref-crimson-btn inline-flex items-center gap-1.5 h-9 px-3 @md:px-3.5 rounded-full text-xs font-bold cursor-pointer"
      >
        <ContextualActionIcon className="w-3.5 h-3.5 shrink-0" />
        <span className={previewViewport === 'mobile' ? 'hidden' : 'hidden @md:inline'}>
          {contextualAction.label}
        </span>
      </button>
    </div>
  );

  // Build Profile Menu Groups (AppleOS grouped inset layout matching MemberProfileView)
  const orgGroupCardClass =
    'rounded-[20px] overflow-hidden border-0 bg-[var(--mref-surface)] [backdrop-filter:var(--mref-glass-blur)] [-webkit-backdrop-filter:var(--mref-glass-blur)] shadow-[var(--mref-shadow-card)]';

  const profileMenuGroups: Array<{
    id: string;
    title: string;
    items: Array<{
      id: string;
      title: string;
      desc: string;
      icon: React.ComponentType<{ className?: string }>;
      iconBg: string;
      trailingText?: string;
      onClick: () => void;
    }>;
  }> = [
    {
      id: 'layanan',
      title: 'Layanan & Operasional',
      items: [
        {
          id: 'rencana-kegiatan',
          title: 'Rencana Kegiatan',
          desc: 'Program tahunan organisasi, partisipasi agenda & bukti pelaksanaan',
          icon: ClipboardList,
          iconBg: 'bg-gradient-to-b from-[#0A84FF] to-[#0066CC] shadow-[0_2px_8px_-2px_rgba(0,122,255,0.42)]',
          trailingText: String(
            (data.rencanaKegiatan || []).filter(
              (r) =>
                r &&
                String(r.organisasiNama || '').trim().toLowerCase() ===
                  activeOrgName.trim().toLowerCase()
            ).length
          ),
          onClick: () => setProfileSubView('rencana-kegiatan'),
        },
        {
          id: 'aspirasi',
          title: 'Kotak Masuk Izin, Aspirasi & Uji SKU',
          desc: 'Tanggapi izin kegiatan, surat, aspirasi & uji kecakapan anggota',
          icon: Inbox,
          iconBg: 'bg-gradient-to-b from-[#FF9F0A] to-[#E07C00] shadow-[0_2px_8px_-2px_rgba(255,149,0,0.42)]',
          onClick: () => setProfileSubView('aspirasi'),
        },
        {
          id: 'inventaris',
          title: 'Inventaris & Peminjaman Unit',
          desc: 'Pantau perlengkapan sanggar & pengembalian pinjaman anggota',
          icon: Box,
          iconBg: 'bg-gradient-to-b from-[#AC8E68] to-[#8C6D46] shadow-[0_2px_8px_-2px_rgba(140,109,70,0.42)]',
          onClick: () => setProfileSubView('inventaris'),
        },
      ],
    },
    {
      id: 'organisasi',
      title: 'Organisasi & Publikasi',
      items: [
        {
          id: 'anggota',
          title: 'Daftar Anggota Organisasi',
          desc: 'Lihat & kelola seluruh anggota terdaftar',
          icon: Users,
          iconBg: 'bg-gradient-to-b from-[#32ADE6] to-[#0A84C1] shadow-[0_2px_8px_-2px_rgba(50,173,230,0.42)]',
          trailingText: String(orgMembers.length),
          onClick: () => handleSelectOrgTab('anggota'),
        },
        {
          id: 'berita',
          title: 'Arsip Berita Ambalan',
          desc: 'Riwayat publikasi & berita organisasi',
          icon: Newspaper,
          iconBg: 'bg-gradient-to-b from-[#FF453A] to-[#D70015] shadow-[0_2px_8px_-2px_rgba(255,59,48,0.42)]',
          trailingText: String(orgBeritaList.length),
          onClick: () => setProfileSubView('berita'),
        },
        {
          id: 'laporan-resmi',
          title: 'Cetak Laporan Resmi (PDF)',
          desc: 'Unduh laporan periodik satuan, LPJ kegiatan & keuangan',
          icon: FileText,
          iconBg: 'bg-gradient-to-b from-[#BF5AF2] to-[#9A33D4] shadow-[0_2px_8px_-2px_rgba(175,82,222,0.42)]',
          onClick: () => setReportModalOpen(true),
        },
      ],
    },
    {
      id: 'aplikasi',
      title: 'Aplikasi & Akun',
      items: [
        {
          id: 'pengaturan',
          title: 'Pengaturan Tampilan & Portal',
          desc: 'Tema terang/gelap, salin tautan & akses akun',
          icon: Settings,
          iconBg: 'bg-gradient-to-b from-[#8E8E93] to-[#636366] shadow-[0_2px_8px_-2px_rgba(99,99,102,0.42)]',
          onClick: () => setProfileSubView('pengaturan'),
        },
      ],
    },
  ];

  const isOrgCreatedAgenda = (ev: Agenda) => {
    const owner = (ev.ambalanPenyelenggara || '').trim().toLowerCase();
    const activeKey = activeOrgName.trim().toLowerCase();
    return ev.tingkatKegiatan === 'Ambalan' && Boolean(owner) && owner === activeKey;
  };

  const getAgendaAttendanceCounts = (agendaName: string) => {
    const key = agendaName.trim().toLowerCase();
    const peserta = (data.pesertaAgenda || []).filter(
      (p) => (p.acara || '').trim().toLowerCase() === key
    );
    const hadir = peserta.filter((p) => p.checkin).length;
    const izin = peserta.filter((p) => !p.checkin && p.statusKehadiran === 'Izin').length;
    return {
      total: peserta.length,
      hadir,
      izin,
      belum: Math.max(0, peserta.length - hadir - izin),
    };
  };

  const handleExportAttendanceCsv = (ev: Agenda) => {
    const key = ev.nama.trim().toLowerCase();
    const peserta = (data.pesertaAgenda || []).filter(
      (p) => (p.acara || '').trim().toLowerCase() === key
    );
    if (peserta.length === 0) {
      onNotify('Belum ada peserta terdaftar untuk diekspor.', 'info');
      return;
    }
    const rows = peserta.map((p, idx) => ({
      No: idx + 1,
      Agenda: ev.nama,
      Tanggal: ev.tanggal,
      Nama: p.nama,
      NTA: p.nta || '-',
      Ambalan: p.sangga || activeOrgName,
      KodeTiket: p.kodeTiket,
      StatusKehadiran: p.checkin
        ? 'Hadir'
        : p.statusKehadiran === 'Izin'
          ? 'Izin'
          : 'Belum Hadir',
      WaktuCheckIn: p.waktuCheckin || '-',
      KeteranganIzin: p.keteranganIzin || '-',
    }));
    const safeName = ev.nama.replace(/[^a-zA-Z0-9_-]+/g, '_').slice(0, 32);
    downloadCSV(`Absensi_${safeName}`, rows);
    onNotify(`Rekap absensi ${ev.nama} (${rows.length} baris) diunduh.`, 'success');
  };

  const handleOpenAgendaScanner = (ev: Agenda) => {
    if (!onCheckInByCode) {
      onNotify('Fitur scan absensi belum terhubung pada tampilan pratinjau ini.', 'info');
      return;
    }
    setLastScanResult(null);
    setScanSessionName(ev.sesiDaftar?.[0] || '');
    setScanTargetAgenda(ev);
  };

  const handleDetectedAgendaAttendance = (rawCode: string) => {
    if (!scanTargetAgenda || !onCheckInByCode) return;
    const result = onCheckInByCode(
      rawCode,
      scanTargetAgenda.nama,
      scanSessionName || undefined
    );
    setLastScanResult(result);
    setSelectedAgendaDetail(scanTargetAgenda);
    setScanTargetAgenda(null);
  };

  const renderAgendaParticipants = (agendaName: string, allowUndo = false) => {
    const key = agendaName.trim().toLowerCase();
    const peserta = (data.pesertaAgenda || []).filter(
      (p) => (p.acara || '').trim().toLowerCase() === key
    );
    if (peserta.length === 0) {
      return (
        <p className="text-xs mref-muted py-4 text-center">
          Belum ada peserta terdaftar untuk agenda ini.
        </p>
      );
    }
    return (
      <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
        {peserta.map((p) => {
          const isIzin = !p.checkin && p.statusKehadiran === 'Izin';
          const sesiEntries = Object.entries(p.sesiCheckin || {});
          return (
            <div
              key={p.id}
              className="mref-surface-muted rounded-[20px] px-3.5 py-2.5 flex items-center justify-between gap-2"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className="text-xs font-extrabold mref-ink truncate">{p.nama}</span>
                  {p.kategoriPeserta && p.kategoriPeserta !== 'Anggota' && (
                    <span className="px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-600 text-[9.5px] font-bold shrink-0">
                      {p.kategoriPeserta}
                    </span>
                  )}
                </div>
                <div className="text-[11px] mref-muted truncate">
                  {p.nta || '-'} · {p.instansiTamu || p.sangga || activeOrgName}
                  {p.jabatanTamu ? ` · ${p.jabatanTamu}` : ''}
                  {p.checkin && p.waktuCheckin && p.waktuCheckin !== '-'
                    ? ` · ${p.waktuCheckin}`
                    : isIzin && p.keteranganIzin
                      ? ` · ${p.keteranganIzin}`
                      : ''}
                </div>
                {sesiEntries.length > 0 && (
                  <div className="flex flex-wrap gap-1 mt-1">
                    {sesiEntries.map(([sesi, jam]) => (
                      <span
                        key={sesi}
                        className="px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-600 text-[9.5px] font-bold tabular-nums"
                      >
                        {sesi}: {jam}
                      </span>
                    ))}
                  </div>
                )}
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <span
                  className={`px-2.5 py-0.5 rounded-full text-[10.5px] font-bold shrink-0 ${
                    p.checkin
                      ? 'bg-emerald-500/15 text-emerald-600'
                      : isIzin
                        ? 'bg-sky-500/15 text-sky-600'
                        : 'bg-amber-500/15 text-amber-600'
                  }`}
                >
                  {p.checkin ? 'Hadir' : isIzin ? 'Izin' : 'Terdaftar'}
                </span>
                {allowUndo && p.checkin && onUndoCheckIn && (
                  <button
                    type="button"
                    onClick={() => onUndoCheckIn(p.id)}
                    title="Batalkan kehadiran"
                    aria-label={`Batalkan kehadiran ${p.nama}`}
                    className="mref-icon-btn w-7 h-7 rounded-full inline-flex items-center justify-center cursor-pointer"
                  >
                    <Undo2 className="w-3 h-3 mref-muted" />
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    );
  };

  return (
    <MotionConfig reducedMotion="user">
      <div
        data-member-theme={orgTheme}
        className={
          embeddedInAdmin
            ? `member-ref-shell relative h-[78dvh] min-h-[640px] lg:h-[calc(100dvh-215px)] lg:min-h-[680px] lg:max-h-[880px] ${embeddedWidthClass} flex overflow-hidden border mref-hairline transition-all duration-300 print:h-auto print:overflow-visible`
            : 'member-ref-shell relative h-[100dvh] w-full flex overflow-hidden print:h-auto print:overflow-visible'
        }
      >
        {/* Ambient Liquid Glass Refraction Layer (exact MemberAppView match) */}
        <div className="pointer-events-none absolute inset-0 z-0 overflow-hidden" aria-hidden="true">
          <div className="mref-glass-orb mref-glass-orb-1" />
          <div className="mref-glass-orb mref-glass-orb-2" />
          <div className="mref-glass-orb mref-glass-orb-3" />
        </div>

        {/* Desktop Left Sidebar Rail (Exact MemberDesktopSidebar parity with 5 Org items) */}
        {!forceShowDock && (
          <aside className="hidden lg:flex lg:flex-col lg:w-[264px] xl:w-[280px] shrink-0 relative z-10 m-3 mr-0 h-[calc(100%-24px)] rounded-[20px] mref-sidebar px-4 py-5 justify-between no-print">
            <div className="space-y-6">
              {/* Brand Header */}
              <div className="flex items-center gap-3 px-2">
                <div className="w-10 h-10 rounded-[14px] bg-white border border-slate-200/90 flex items-center justify-center shrink-0 p-1 overflow-hidden shadow-sm">
                  {data.pengaturanAgenda.memberAppLogoUrl ? (
                    <img
                      src={data.pengaturanAgenda.memberAppLogoUrl}
                      alt={appName}
                      className="w-full h-full object-contain rounded-lg"
                    />
                  ) : (
                    <RamyaLogo alt={appName} className="w-full h-full object-contain" />
                  )}
                </div>
                <div className="min-w-0 leading-tight">
                  <div className="font-sipram-brand text-base font-extrabold tracking-tight mref-ink truncate">
                    {appName}
                  </div>
                  <div className="text-[11px] font-medium mref-muted truncate">
                    {isPreviewMode ? 'Pratinjau Organisasi' : 'Aplikasi Organisasi'}
                  </div>
                </div>
              </div>

              {/* Navigation Links (Exact 5 Items) */}
              <nav aria-label="Navigasi Utama Organisasi" className="space-y-1">
                {ORG_NAV_ENTRIES.map((item) => {
                  const Icon = item.icon;
                  const active = activeTab === item.id;
                  const showMemberCount = item.id === 'anggota' && orgMembers.length > 0;
                  return (
                    <motion.button
                      key={item.id}
                      type="button"
                      whileTap={{ scale: 0.97 }}
                      transition={DOCK_SPRING}
                      onClick={() => handleSelectOrgTab(item.id)}
                      aria-current={active ? 'page' : undefined}
                      className={`relative w-full flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-[18px] text-sm font-bold transition-colors cursor-pointer ${
                        active
                          ? 'mref-nav-active'
                          : isLight
                            ? 'mref-ink-secondary hover:bg-white/45'
                            : 'mref-ink-secondary hover:bg-white/10'
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId="org-sidebar-glass-pill"
                          transition={DOCK_SPRING}
                          className="pointer-events-none absolute inset-0 rounded-[18px] mref-crimson-btn"
                        />
                      )}
                      <span className="relative z-10 flex items-center gap-3 min-w-0">
                        <Icon
                          className="w-[18px] h-[18px] shrink-0"
                          strokeWidth={active ? 2.3 : 1.9}
                        />
                        <span className="truncate">{item.label}</span>
                      </span>
                      {showMemberCount && (
                        <span
                          className={`relative z-10 min-w-[20px] h-5 px-1.5 rounded-full text-[11px] font-extrabold inline-flex items-center justify-center tabular-nums shrink-0 ${
                            active ? 'bg-white/25' : 'mref-surface-muted mref-muted'
                          }`}
                        >
                          {orgMembers.length}
                        </span>
                      )}
                    </motion.button>
                  );
                })}
              </nav>

              {/* Quick Organization Summary Card (Matches Member Sidebar Card) */}
              <button
                type="button"
                onClick={() => handleSelectOrgTab('profil')}
                className="w-full text-left mref-card-interactive rounded-[20px] p-3.5 space-y-3 cursor-pointer"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-full mref-avatar-crimson-bg flex items-center justify-center text-xs font-extrabold shrink-0">
                    {getShortInitials(activeOrgName)}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-extrabold mref-ink truncate">{activeOrgName}</div>
                    <div className="text-[11px] mref-muted truncate">{activePangkalan}</div>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2 pt-2.5 border-t mref-hairline tabular-nums">
                  <div>
                    <div className="text-[10px] font-semibold mref-muted">Poin Unit</div>
                    <div className="text-sm font-extrabold mref-accent">
                      {(ambalanRankEntry?.totalPoints ?? 0).toLocaleString('id-ID')}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] font-semibold mref-muted">Peringkat</div>
                    <div className="text-sm font-extrabold mref-ink">
                      {ambalanRankEntry?.rank ? `#${ambalanRankEntry.rank}` : '-'}
                    </div>
                  </div>
                </div>
                <div className="text-[11px] font-semibold mref-muted flex items-center justify-between">
                  <span>Berita / Anggota</span>
                  <span className="mref-accent font-bold tabular-nums">
                    {orgBeritaList.length} / {orgMembers.length}
                  </span>
                </div>
              </button>
            </div>

            {/* Bottom Utility Actions */}
            <div className="space-y-2 pt-4 border-t mref-hairline">
              <button
                type="button"
                onClick={() => void handleCopyUrl()}
                className="mref-icon-btn w-full inline-flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-[16px] text-xs font-bold cursor-pointer"
              >
                {copiedUrl ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedUrl ? 'Tersalin' : 'Salin Link'}</span>
              </button>

              {(onLogout || onExitToLogin) && (
                <button
                  type="button"
                  onClick={() => {
                    if (onLogout && !isPreviewMode) {
                      void onLogout();
                    } else {
                      onExitToLogin?.();
                    }
                  }}
                  className="mref-icon-btn w-full inline-flex items-center justify-center gap-2 px-3 py-2 rounded-[16px] text-xs font-bold cursor-pointer"
                >
                  {isPreviewMode ? (
                    <>
                      <Shield className="w-3.5 h-3.5 mref-accent shrink-0" />
                      <span>Kembali ke Dashboard</span>
                    </>
                  ) : (
                    <>
                      <LogOut className="w-3.5 h-3.5 mref-accent shrink-0" />
                      <span>Keluar / Ganti Akun</span>
                    </>
                  )}
                </button>
              )}
            </div>
          </aside>
        )}

        {/* Main Content Canvas (Exact MemberAppView spacing & transitions) */}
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
            {isPreviewMode && organisasiList.length > 0 && (
              <div
                className={`${
                  previewViewport === 'mobile' ? 'flex' : 'flex @2xl:hidden'
                } items-center gap-2 no-print`}
              >
                <Building2 className="w-4 h-4 mref-accent shrink-0" />
                <select
                  aria-label="Pilih organisasi pratinjau"
                  value={selectedPreviewOrgName || activeOrgName}
                  onChange={(e) => setSelectedPreviewOrgName(e.target.value)}
                  className="mref-input w-full text-xs rounded-full px-3.5 py-2 font-bold cursor-pointer"
                >
                  {organisasiList.map((org) => (
                    <option key={org.id} value={org.nama}>
                      {org.nama}
                    </option>
                  ))}
                </select>
              </div>
            )}
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={selectedArticle ? `org-article-${selectedArticle.id}` : `org-${activeTab}`}
                initial={{ opacity: 0, y: 10, scale: 0.992 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -6, scale: 0.994 }}
                transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                className="space-y-5"
              >
                {/* HALAMAN DETAIL BERITA (Exact reuse of MemberBeritaDetailPage) */}
                {selectedArticle ? (
                  <MemberBeritaDetailPage
                    article={selectedArticle}
                    relatedArticles={newsItems
                      .filter((item) => item.id !== selectedArticle.id)
                      .slice(0, 4)}
                    gugusDepanName={activePangkalan}
                    backLabel="Kembali ke Beranda"
                    onBack={() => setSelectedArticle(null)}
                    onSelectArticle={handleOpenArticle}
                    onShareArticle={(art) => void handleShareArticle(art)}
                    headerRight={headerActionButtons}
                    previewViewport={previewViewport}
                    footerProps={{
                      appName,
                      appLogoUrl: (data.pengaturanAgenda.memberAppLogoUrl || '').trim(),
                      contactEmail: data.pengaturanAgenda.emailAdmin,
                      onSelectCategory: (cat) => {
                        setNewsCategory(cat);
                        setSelectedArticle(null);
                        setActiveTab('beranda');
                      },
                      onOpenHome: () => {
                        setSelectedArticle(null);
                        setActiveTab('beranda');
                      },
                      onOpenAgendaTab: () => {
                        setSelectedArticle(null);
                        handleSelectOrgTab('agenda');
                      },
                      onOpenDirectory: () => {
                        setSelectedArticle(null);
                        handleSelectOrgTab('anggota');
                      },
                      onNotify,
                    }}
                  />
                ) : (
                  <>
                    {/* 1. BERANDA (Exact reuse of MemberBeritaView) */}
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
                        gugusDepanName={activeOrgName}
                        isAmbalanAccount={true}
                        ambalanName={activeOrgName}
                        pangkalanName={activePangkalan}
                        memberName={activeOrgProfile?.nama || activeOrgName}
                        readBeritaCount={orgBeritaList.length}
                        userTotalPoints={ambalanRankEntry?.totalPoints ?? 0}
                        onPublishAmbalanBerita={async (payload) => {
                          onAddBerita({
                            ...payload,
                            sumber: 'Ambalan',
                            ambalan: activeOrgName,
                            pangkalan: activePangkalan,
                            ...(activeOrgProfile?.uid ? { authorUid: activeOrgProfile.uid } : {}),
                          });
                        }}
                        onOpenArticle={handleOpenArticle}
                        onShareArticle={(art) => void handleShareArticle(art)}
                        onFocusAgenda={handleFocusAgenda}
                        onOpenAgendaTab={() => handleSelectOrgTab('agenda')}
                        onOpenDirectory={() => handleSelectOrgTab('anggota')}
                        appName={appName}
                        appLogoUrl={(data.pengaturanAgenda.memberAppLogoUrl || '').trim()}
                        contactEmail={data.pengaturanAgenda.emailAdmin}
                        onNotify={onNotify}
                        headerRight={headerActionButtons}
                        previewViewport={previewViewport}
                      />
                    )}

                    {/* 2. AGENDA (Exact MemberAppView Agenda UI + Calendar Panel) */}
                    {activeTab === 'agenda' && (
                      <div className="space-y-5">
                        <div className="flex items-center justify-between gap-3">
                          <div className="min-w-0">
                            <MemberBrandHeading
                              appName={appName}
                              appLogoUrl={(data.pengaturanAgenda.memberAppLogoUrl || '').trim()}
                            />
                            <p className="text-xs mref-muted mt-0.5 hidden @md:block tabular-nums">
                              {filteredAgendas.length} dari {sortedAgendas.length} kegiatan Pramuka
                              · Pantau kuota &amp; kehadiran peserta {activeOrgName}
                            </p>
                          </div>
                          {headerActionButtons}
                        </div>

                        {/* Unified Search + Status Select + Calendar Toggle Row */}
                        <div className="flex flex-col @2xl:flex-row @2xl:items-center gap-2.5">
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
                          <div className="flex items-center gap-2 shrink-0">
                            <select
                              aria-label="Filter status agenda"
                              value={agendaStatusFilter}
                              onChange={(e) =>
                                setAgendaStatusFilter(e.target.value as 'Semua' | Agenda['status'])
                              }
                              className="mref-input flex-1 @2xl:flex-none rounded-full px-4 py-2.5 text-xs font-bold @2xl:w-44 cursor-pointer min-w-0"
                            >
                              {AGENDA_STATUS_TABS.map((st) => (
                                <option key={st} value={st}>
                                  {st === 'Semua' ? 'Semua Status' : st}
                                </option>
                              ))}
                            </select>
                            <button
                              type="button"
                              onClick={() => setShowAgendaCalendar((v) => !v)}
                              title={showAgendaCalendar ? 'Tutup Kalender' : 'Kalender & Pengingat'}
                              className={`inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-full text-xs font-bold whitespace-nowrap cursor-pointer shrink-0 ${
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
                            agendas={sortedAgendas}
                            registeredAgendaIds={new Set<number>()}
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
                            onFocusAgenda={handleFocusAgenda}
                          />
                        )}

                        {filteredAgendas.length === 0 ? (
                          <div className="mref-card rounded-[20px] p-10 text-center space-y-2">
                            <CalendarDays className="w-8 h-8 mx-auto mref-muted opacity-70" />
                            <div className="text-sm font-extrabold mref-ink">
                              Tidak ada agenda ditemukan
                            </div>
                            <p className="text-xs mref-muted max-w-sm mx-auto">
                              Agenda kegiatan dari Kwartir Ranting maupun Ambalan akan tampil
                              otomatis di sini.
                            </p>
                          </div>
                        ) : (
                          <div className="grid grid-cols-1 @2xl:grid-cols-2 gap-4">
                            {filteredAgendas.map((ev) => {
                              const pct =
                                ev.kuota > 0
                                  ? Math.min(100, Math.round((ev.terdaftar / ev.kuota) * 100))
                                  : 0;
                              const level = ev.tingkatKegiatan || 'Kwartir';
                              const isHighlighted = highlightedAgendaId === ev.id;
                              const joinPts =
                                level === 'Ambalan'
                                  ? ACTIVITY_POINT_RULES.AGENDA_AMBALAN_JOIN
                                  : ACTIVITY_POINT_RULES.AGENDA_KWARTIR_JOIN;
                              const checkinPts =
                                level === 'Ambalan'
                                  ? ACTIVITY_POINT_RULES.AGENDA_AMBALAN_CHECKIN
                                  : ACTIVITY_POINT_RULES.AGENDA_KWARTIR_CHECKIN;
                              const countdown = getDaysUntilAgenda(ev.tanggal);
                              const hasReminder = agendaReminderIds.includes(ev.id);
                              const canScanAttendance = isOrgCreatedAgenda(ev);
                              const attendanceCounts = canScanAttendance
                                ? getAgendaAttendanceCounts(ev.nama)
                                : null;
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
                                            <span>
                                              +{joinPts}/{checkinPts} Poin
                                            </span>
                                          </span>
                                          <span
                                            title={visMeta.label}
                                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full ${
                                              visMeta.visibility === 'semua'
                                                ? 'bg-emerald-500/12 text-emerald-700'
                                                : visMeta.visibility === 'anggota'
                                                  ? 'bg-sky-500/12 text-sky-700'
                                                  : 'bg-rose-500/15 text-rose-700'
                                            }`}
                                          >
                                            {visMeta.visibility === 'semua' ? (
                                              <Globe className="w-2.5 h-2.5 shrink-0" />
                                            ) : visMeta.visibility === 'anggota' ? (
                                              <Users className="w-2.5 h-2.5 shrink-0" />
                                            ) : (
                                              <Lock className="w-2.5 h-2.5 shrink-0" />
                                            )}
                                            <span className="truncate max-w-[160px]">
                                              {visMeta.shortLabel}
                                            </span>
                                          </span>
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
                                        title={hasReminder ? 'Hapus pengingat' : 'Ingatkan saya'}
                                        className={`w-9 h-9 rounded-xl inline-flex items-center justify-center shrink-0 cursor-pointer transition-colors ${
                                          hasReminder
                                            ? 'mref-crimson-btn'
                                            : 'mref-icon-btn mref-accent'
                                        }`}
                                      >
                                        {hasReminder ? (
                                          <BellRing className="w-4 h-4" />
                                        ) : (
                                          <Bell className="w-4 h-4" />
                                        )}
                                      </button>
                                    </div>

                                    <div className="space-y-1.5 text-xs mref-muted">
                                      <div className="flex flex-wrap items-center gap-2">
                                        <Clock className="w-3.5 h-3.5 mref-accent shrink-0" />
                                        <span>
                                          {formatIndonesianDateLong(ev.tanggal)}
                                          {ev.waktu ? ` · ${ev.waktu}` : ''}
                                        </span>
                                        {countdown && ev.status !== 'Selesai' && (
                                          <span
                                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                              countdown.urgent
                                                ? 'bg-rose-500/15 text-rose-500'
                                                : 'mref-surface-muted mref-muted'
                                            }`}
                                          >
                                            {countdown.label}
                                          </span>
                                        )}
                                      </div>
                                      <div className="flex items-center gap-2">
                                        <MapPin className="w-3.5 h-3.5 mref-accent shrink-0" />
                                        <span className="truncate">{ev.lokasi}</span>
                                      </div>
                                    </div>

                                    <div className="space-y-1.5">
                                      <div className="flex items-center justify-between text-[11px] font-bold">
                                        <span className="mref-muted">Kuota Peserta</span>
                                        <span className="mref-ink tabular-nums">
                                          {ev.terdaftar}/{ev.kuota} ({pct}%)
                                        </span>
                                      </div>
                                      <div className="w-full h-2 rounded-full mref-surface-muted overflow-hidden">
                                        <div
                                          style={{
                                            width: `${pct}%`,
                                            background: 'var(--mref-accent-gradient)',
                                          }}
                                          className="h-full rounded-full transition-all"
                                        />
                                      </div>
                                    </div>
                                  </div>

                                  <div className="space-y-2 pt-2 border-t mref-divider">
                                    {ev.pendaftaranDitutup && (
                                      <div className="flex items-center justify-between text-[11px] font-bold px-1">
                                        <span className="mref-muted">Status Pendaftaran</span>
                                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-500/15 text-rose-500">
                                          Kuota Ditutup
                                        </span>
                                      </div>
                                    )}
                                    {canScanAttendance && attendanceCounts && (
                                      <div className="flex items-center justify-between text-[11px] font-bold px-1">
                                        <span className="text-emerald-600 tabular-nums">
                                          Hadir: {attendanceCounts.hadir}
                                          {attendanceCounts.izin > 0 ? ` · Izin: ${attendanceCounts.izin}` : ''}
                                        </span>
                                        <span className="mref-muted tabular-nums">
                                          {attendanceCounts.belum} belum absen
                                        </span>
                                      </div>
                                    )}
                                    <div className="flex items-center gap-2">
                                      {canScanAttendance && (
                                        <button
                                          type="button"
                                          onClick={() => handleOpenAgendaScanner(ev)}
                                          className="mref-crimson-btn flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-full text-xs font-bold cursor-pointer"
                                        >
                                          <QrCode className="w-3.5 h-3.5" />
                                          <span>Scan Absensi</span>
                                        </button>
                                      )}
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setLastScanResult(null);
                                          setSelectedAgendaDetail(ev);
                                        }}
                                        className={`${
                                          canScanAttendance ? 'mref-pill px-3.5' : 'mref-crimson-btn flex-1 px-4'
                                        } inline-flex items-center justify-center gap-1.5 py-2.5 rounded-full text-xs font-bold cursor-pointer`}
                                      >
                                        <Eye className="w-3.5 h-3.5" />
                                        <span>{canScanAttendance ? 'Peserta' : 'Lihat Peserta & Detail'}</span>
                                      </button>
                                      {canScanAttendance && onUpdateAgenda && (
                                        <button
                                          type="button"
                                          onClick={() => openEditAgendaModal(ev)}
                                          title="Edit Agenda, Tutup Kuota & Notulensi"
                                          className="mref-icon-btn w-10 h-10 rounded-full inline-flex items-center justify-center shrink-0 cursor-pointer"
                                        >
                                          <Pencil className="w-4 h-4 mref-accent" />
                                        </button>
                                      )}
                                      <button
                                        type="button"
                                        onClick={() => {
                                          downloadAgendaIcsFile(ev);
                                          onNotify(`Jadwal "${ev.nama}" diunduh (.ics).`, 'success');
                                        }}
                                        title="Simpan ke Kalender (.ics)"
                                        className="mref-icon-btn w-10 h-10 rounded-full inline-flex items-center justify-center shrink-0 cursor-pointer"
                                      >
                                        <CalendarPlus className="w-4 h-4 mref-accent" />
                                      </button>
                                    </div>
                                  </div>
                                </article>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    )}

                    {/* 3. TAMBAH BERITA (Editorial Composer styled with mref-* design) */}
                    {activeTab === 'tambah-berita' && (
                      <div className="space-y-5">
                        <div className="flex items-center justify-between gap-3">
                          <div className="min-w-0">
                            <MemberBrandHeading
                              appName={appName}
                              appLogoUrl={(data.pengaturanAgenda.memberAppLogoUrl || '').trim()}
                            />
                            <p className="text-xs mref-muted mt-0.5 hidden @md:block">
                              Publikasikan kabar kegiatan {activeOrgName} langsung ke Beranda
                              Aplikasi Anggota · +{ACTIVITY_POINT_RULES.PUBLISH_BERITA_AMBALAN} Poin
                              Ambalan
                            </p>
                          </div>
                          {headerActionButtons}
                        </div>

                        <div className="grid grid-cols-1 @4xl:grid-cols-5 gap-5 items-start">
                          <form
                            onSubmit={handleSubmitBerita}
                            className="mref-card rounded-[20px] p-4 @md:p-6 @4xl:col-span-3 space-y-4"
                          >
                            <div className="flex items-center justify-between gap-2 pb-2 border-b mref-hairline">
                              <div className="flex items-center gap-2.5">
                                <div className="w-10 h-10 rounded-[20px] mref-crimson-icon flex items-center justify-center shrink-0">
                                  <PlusSquare className="w-5 h-5" />
                                </div>
                                <div>
                                  <div className="text-sm font-extrabold mref-ink">
                                    Studio Publikasi Ambalan
                                  </div>
                                  <div className="text-[11px] mref-muted">
                                    Atas nama {activeOrgName}
                                  </div>
                                </div>
                              </div>
                              {editingBeritaId !== null && (
                                <button
                                  type="button"
                                  onClick={resetBeritaForm}
                                  className="mref-pill px-3 py-1.5 rounded-full text-xs font-bold cursor-pointer"
                                >
                                  Batal Edit
                                </button>
                              )}
                            </div>

                            <div>
                              <label className="block text-xs font-bold mref-ink-secondary mb-1.5">
                                Judul Berita *
                              </label>
                              <input
                                type="text"
                                required
                                value={judul}
                                onChange={(e) => setJudul(e.target.value)}
                                placeholder="Contoh: Pelantikan Bantara Angkatan XV Berjalan Khidmat"
                                className="mref-input w-full px-4 py-2.5 rounded-[20px] text-sm"
                              />
                            </div>

                            <div className="grid grid-cols-1 @md:grid-cols-2 gap-3.5">
                              <div>
                                <label className="block text-xs font-bold mref-ink-secondary mb-1.5">
                                  Kategori
                                </label>
                                <select
                                  value={kategori}
                                  onChange={(e) => setKategori(e.target.value as BeritaKategori)}
                                  className="mref-input w-full px-4 py-2.5 rounded-[20px] text-sm"
                                >
                                  {BERITA_CATEGORIES.map((cat) => (
                                    <option key={cat} value={cat}>
                                      {cat}
                                    </option>
                                  ))}
                                </select>
                              </div>
                              <div>
                                <label className="block text-xs font-bold mref-ink-secondary mb-1.5">
                                  Tanggal Publikasi
                                </label>
                                <input
                                  type="date"
                                  value={tanggal}
                                  onChange={(e) => setTanggal(e.target.value)}
                                  className="mref-input w-full px-4 py-2.5 rounded-[20px] text-sm"
                                />
                              </div>
                            </div>

                            <div>
                              <label className="block text-xs font-bold mref-ink-secondary mb-1.5">
                                Ringkasan Singkat *
                              </label>
                              <textarea
                                rows={2}
                                required
                                value={ringkasan}
                                onChange={(e) => setRingkasan(e.target.value)}
                                placeholder="Tulis 1–2 kalimat menarik untuk tampil di kartu berita..."
                                className="mref-input w-full px-4 py-2.5 rounded-[20px] text-sm resize-none"
                              />
                            </div>

                            <div>
                              <label className="block text-xs font-bold mref-ink-secondary mb-1.5">
                                Isi Berita Lengkap *
                              </label>
                              <textarea
                                rows={5}
                                required
                                value={isi}
                                onChange={(e) => setIsi(e.target.value)}
                                placeholder="Ceritakan kronologi, lokasi, peserta, dan hasil kegiatan..."
                                className="mref-input w-full px-4 py-2.5 rounded-[20px] text-sm resize-y"
                              />
                            </div>

                            <div className="grid grid-cols-1 @md:grid-cols-2 gap-3.5 items-end">
                              <div>
                                <label className="block text-xs font-bold mref-ink-secondary mb-1.5">
                                  Penulis / Tim Humas
                                </label>
                                <input
                                  type="text"
                                  value={penulis}
                                  onChange={(e) => setPenulis(e.target.value)}
                                  placeholder={activeOrgName}
                                  className="mref-input w-full px-4 py-2.5 rounded-[20px] text-sm"
                                />
                              </div>
                              <label className="mref-surface-muted rounded-[20px] px-3.5 py-2.5 flex items-center gap-2 text-xs font-bold mref-ink cursor-pointer">
                                <input
                                  type="checkbox"
                                  checked={unggulan}
                                  onChange={(e) => setUnggulan(e.target.checked)}
                                  className="rounded accent-[#9b0923] w-4 h-4"
                                />
                                <Star className="w-3.5 h-3.5 mref-star-gold shrink-0" />
                                <span>Jadikan Berita Unggulan</span>
                              </label>
                            </div>

                            {/* Cover Selector */}
                            <div className="space-y-2.5">
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-xs font-bold mref-ink-secondary">
                                  Foto Sampul Berita
                                </span>
                                <input
                                  ref={fileInputRef}
                                  type="file"
                                  accept="image/*"
                                  onChange={(e) => void handleUploadCover(e)}
                                  className="hidden"
                                />
                                <button
                                  type="button"
                                  disabled={uploadingCover}
                                  onClick={() => fileInputRef.current?.click()}
                                  className="mref-pill inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-bold cursor-pointer"
                                >
                                  {uploadingCover ? (
                                    <Upload className="w-3.5 h-3.5 animate-pulse" />
                                  ) : (
                                    <ImagePlus className="w-3.5 h-3.5 mref-accent" />
                                  )}
                                  <span>{uploadingCover ? 'Memproses...' : 'Unggah Foto'}</span>
                                </button>
                              </div>
                              <div className="grid grid-cols-3 gap-2.5">
                                {DEFAULT_COVER_OPTIONS.map((opt) => {
                                  const selected = gambar === opt.url;
                                  return (
                                    <button
                                      key={opt.url}
                                      type="button"
                                      onClick={() => setGambar(opt.url)}
                                      className={`relative rounded-[20px] overflow-hidden h-20 cursor-pointer border-2 transition-all ${
                                        selected
                                          ? 'border-[#9b0923] ring-2 ring-[#9b0923]/25'
                                          : 'border-transparent opacity-80 hover:opacity-100'
                                      }`}
                                    >
                                      <img
                                        src={opt.url}
                                        alt={opt.label}
                                        className="w-full h-full object-cover"
                                      />
                                      <span className="absolute inset-x-0 bottom-0 px-2 py-1 text-[10px] font-bold text-white bg-gradient-to-t from-black/75 to-transparent truncate text-left">
                                        {opt.label}
                                      </span>
                                    </button>
                                  );
                                })}
                              </div>
                            </div>

                            <button
                              type="submit"
                              className="mref-crimson-btn w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-full text-sm font-extrabold cursor-pointer"
                            >
                              <Sparkles className="w-4 h-4" />
                              <span>
                                {editingBeritaId !== null
                                  ? 'Simpan Perubahan Berita'
                                  : 'Terbitkan Berita Sekarang'}
                              </span>
                            </button>
                          </form>

                          {/* Live Preview Card matching MemberBeritaView */}
                          <div className="@4xl:col-span-2 space-y-4">
                            <div className="space-y-2">
                              <h2 className="text-xs font-extrabold mref-muted px-1">
                                Pratinjau di Aplikasi Anggota
                              </h2>
                              <article className="mref-card rounded-[20px] overflow-hidden">
                                <div className="relative h-48 bg-slate-900">
                                  {gambar ? (
                                    <img
                                      src={gambar}
                                      alt="Pratinjau sampul"
                                      className="w-full h-full object-cover"
                                    />
                                  ) : null}
                                  <div className="absolute inset-0 bg-gradient-to-t from-black/65 via-black/15 to-transparent" />
                                  <span className="absolute top-3 left-3 mref-cat-chip px-2.5 py-1 rounded-full text-[10.5px] font-extrabold backdrop-blur-md">
                                    Ambalan · {kategori}
                                  </span>
                                  {unggulan && (
                                    <span className="absolute top-3 right-3 px-2.5 py-1 rounded-full bg-amber-600 text-white text-[10px] font-extrabold shadow-sm">
                                      Unggulan
                                    </span>
                                  )}
                                  <div className="absolute inset-x-4 bottom-3 text-white">
                                    <h3 className="text-base font-extrabold leading-snug line-clamp-2 drop-shadow">
                                      {judul.trim() || 'Judul Berita Organisasi Anda'}
                                    </h3>
                                  </div>
                                </div>
                                <div className="p-4 space-y-2.5">
                                  <p className="text-xs mref-muted line-clamp-3 leading-relaxed">
                                    {ringkasan.trim() ||
                                      'Ringkasan singkat berita akan tampil di sini seperti kartu berita di Aplikasi Anggota.'}
                                  </p>
                                  <div className="flex items-center justify-between pt-2.5 border-t mref-hairline text-[11px] mref-muted">
                                    <span className="font-bold mref-ink truncate">
                                      {penulis.trim() || activeOrgName}
                                    </span>
                                    <span className="shrink-0 tabular-nums">
                                      {formatIndonesianDateLong(tanggal)}
                                    </span>
                                  </div>
                                </div>
                              </article>
                            </div>

                          </div>
                        </div>

                        {/* Published News History */}
                        <div className="space-y-3 pt-1">
                          <h2 className="text-xs font-extrabold mref-muted px-1">
                            Riwayat Berita {activeOrgName} ({orgBeritaList.length})
                          </h2>
                          {orgBeritaList.length === 0 ? (
                            <div className="mref-card rounded-[20px] p-8 text-center space-y-1.5">
                              <Newspaper className="w-7 h-7 mx-auto mref-muted opacity-60" />
                              <p className="text-xs font-bold mref-ink">
                                Belum ada berita organisasi diterbitkan
                              </p>
                              <p className="text-[11px] mref-muted">
                                Gunakan formulir di atas untuk mempublikasikan berita pertama.
                              </p>
                            </div>
                          ) : (
                            <div className="grid grid-cols-1 @2xl:grid-cols-2 gap-3">
                              {orgBeritaList.map((item) => (
                                <div
                                  key={item.id}
                                  className="mref-card-interactive rounded-[20px] p-3.5 flex items-center justify-between gap-3"
                                >
                                  <button
                                    type="button"
                                    onClick={() => handleOpenArticle(item)}
                                    className="flex items-center gap-3 min-w-0 flex-1 text-left cursor-pointer"
                                  >
                                    <div className="w-16 h-14 rounded-xl overflow-hidden bg-slate-900 shrink-0">
                                      {item.gambar ? (
                                        <img
                                          src={item.gambar}
                                          alt={item.judul}
                                          className="w-full h-full object-cover"
                                        />
                                      ) : null}
                                    </div>
                                    <div className="min-w-0">
                                      <div className="text-xs @md:text-sm font-extrabold mref-ink truncate">
                                        {item.judul}
                                      </div>
                                      <div className="text-[11px] mref-muted truncate mt-0.5">
                                        {item.kategori} · {formatIndonesianDateLong(item.tanggal)}
                                      </div>
                                    </div>
                                  </button>
                                  <div className="flex items-center gap-1.5 shrink-0">
                                    {onUpdateBerita && (
                                      <button
                                        type="button"
                                        onClick={() => startEditBerita(item)}
                                        title="Edit berita"
                                        className="mref-icon-btn w-9 h-9 rounded-xl inline-flex items-center justify-center cursor-pointer"
                                      >
                                        <Pencil className="w-3.5 h-3.5 mref-accent" />
                                      </button>
                                    )}
                                    {onDeleteBerita && !isUsingFallbackBerita && (
                                      <button
                                        type="button"
                                        onClick={() => {
                                          onDeleteBerita(item.id);
                                          onNotify('Berita organisasi dihapus.', 'info');
                                        }}
                                        title="Hapus berita"
                                        className="w-9 h-9 rounded-xl border border-rose-500/30 bg-rose-500/10 text-rose-500 inline-flex items-center justify-center cursor-pointer"
                                      >
                                        <Trash2 className="w-3.5 h-3.5" />
                                      </button>
                                    )}
                                  </div>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>
                    )}

                    {/* 4. ANGGOTA (Directory & KPI summary in mref-* design) */}
                    {activeTab === 'anggota' && (
                      <div className="space-y-4">
                        <div className="flex items-center justify-between gap-3">
                          <div className="min-w-0">
                            <MemberBrandHeading
                              appName={appName}
                              appLogoUrl={(data.pengaturanAgenda.memberAppLogoUrl || '').trim()}
                            />
                            <p className="text-xs mref-muted mt-0.5 hidden @md:block tabular-nums">
                              {filteredOrgMembers.length} dari {orgMembers.length} anggota terdaftar
                              di {activeOrgName}
                            </p>
                          </div>
                          {headerActionButtons}
                        </div>

                        {/* Compact KPI Summary Strip */}
                        <div className="grid grid-cols-2 @md:grid-cols-4 gap-2.5">
                          {[
                            { label: 'Total', value: orgMemberStats.total },
                            { label: 'Aktif', value: orgMemberStats.aktif },
                            { label: 'Putra (Pa)', value: orgMemberStats.putra },
                            { label: 'Putri (Pi)', value: orgMemberStats.putri },
                          ].map((stat) => (
                            <div
                              key={stat.label}
                              className="mref-card rounded-[20px] px-3.5 py-2.5 text-center"
                            >
                              <div className="text-xl font-extrabold mref-ink tabular-nums leading-tight">
                                {stat.value}
                              </div>
                              <div className="text-[11px] font-semibold mref-muted">
                                {stat.label}
                              </div>
                            </div>
                          ))}
                        </div>

                        {/* Unified Search & Filter Toolbar */}
                        <div className="flex flex-col @4xl:flex-row @4xl:items-center gap-2">
                          <div className="relative flex-1 min-w-0">
                            <Search className="w-4 h-4 mref-muted absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
                            <input
                              type="text"
                              value={memberSearch}
                              onChange={(e) => setMemberSearch(e.target.value)}
                              placeholder="Cari nama anggota, NTA, atau golongan..."
                              className="mref-input w-full pl-10 pr-4 py-2.5 rounded-full text-xs font-medium"
                            />
                          </div>
                          <div className="grid grid-cols-1 @md:grid-cols-3 @4xl:flex items-center gap-2 shrink-0">
                            <select
                              aria-label="Filter putra putri"
                              value={memberGenderFilter}
                              onChange={(e) =>
                                setMemberGenderFilter(e.target.value as 'Semua' | 'Pa' | 'Pi')
                              }
                              className="mref-input w-full rounded-full px-3.5 py-2.5 text-xs font-bold @4xl:w-36 cursor-pointer min-w-0"
                            >
                              <option value="Semua">Semua Pa/Pi</option>
                              <option value="Pa">Putra (Pa)</option>
                              <option value="Pi">Putri (Pi)</option>
                            </select>
                            <select
                              aria-label="Filter status anggota"
                              value={memberStatusFilter}
                              onChange={(e) =>
                                setMemberStatusFilter(e.target.value as 'Semua' | Anggota['status'])
                              }
                              className="mref-input w-full rounded-full px-3.5 py-2.5 text-xs font-bold @4xl:w-36 cursor-pointer min-w-0"
                            >
                              <option value="Semua">Semua Status</option>
                              <option value="Aktif">Aktif</option>
                              <option value="Alumni">Alumni</option>
                              <option value="Cuti">Cuti</option>
                            </select>
                            <select
                              aria-label="Filter tingkatan"
                              value={memberTingkatanFilter}
                              onChange={(e) => setMemberTingkatanFilter(e.target.value)}
                              className="mref-input w-full rounded-full px-3.5 py-2.5 text-xs font-bold @4xl:w-40 cursor-pointer min-w-0"
                            >
                              <option value="Semua">Tingkatan</option>
                              <option value="Calon">Calon</option>
                              <option value="Bantara">Bantara</option>
                              <option value="Laksana">Laksana</option>
                              <option value="Garuda">Garuda</option>
                            </select>
                          </div>
                        </div>

                        {/* Member Cards Grid */}
                        {filteredOrgMembers.length === 0 ? (
                          <div className="mref-card rounded-[20px] p-10 text-center space-y-2">
                            <Users className="w-8 h-8 mx-auto mref-muted opacity-70" />
                            <div className="text-sm font-extrabold mref-ink">
                              Tidak ada anggota ditemukan
                            </div>
                            <p className="text-xs mref-muted max-w-sm mx-auto">
                              Coba ubah kata kunci pencarian atau filter status/golongan.
                            </p>
                          </div>
                        ) : (
                          <div className="grid grid-cols-1 @2xl:grid-cols-2 @4xl:grid-cols-3 gap-3.5">
                            {filteredOrgMembers.map((m) => {
                              const ntaKey = String(m.nta || '').trim().toLowerCase();
                              const lbEntry = ntaKey ? memberLeaderboardByNta.get(ntaKey) : undefined;
                              const needsVerification =
                                m.verifikasiStatus === 'Menunggu' || m.tingkatan === 'Calon';
                              return (
                                <article
                                  key={m.id}
                                  className="mref-card-interactive rounded-[20px] p-4 text-left flex flex-col justify-between gap-3"
                                >
                                  <button
                                    type="button"
                                    onClick={() => openMemberModal(m)}
                                    className="flex items-center gap-3.5 min-w-0 text-left cursor-pointer"
                                  >
                                    {m.foto ? (
                                      <img
                                        src={m.foto}
                                        alt={m.nama}
                                        className="w-12 h-12 rounded-full object-cover object-top shrink-0 border mref-hairline"
                                      />
                                    ) : (
                                      <div className="w-12 h-12 rounded-full mref-avatar-crimson-bg flex items-center justify-center text-sm font-extrabold shrink-0">
                                        {getShortInitials(m.nama)}
                                      </div>
                                    )}
                                    <div className="min-w-0 flex-1">
                                      <div className="text-sm font-extrabold mref-ink truncate">
                                        {m.nama}
                                      </div>
                                      <div className="text-[11px] mref-muted truncate tabular-nums">
                                        {m.nta || 'Belum ada NTA'}
                                      </div>
                                      <div className="flex flex-wrap items-center gap-1.5 mt-1">
                                        <span className="mref-cat-chip px-2 py-0.5 rounded-full text-[10px] font-bold">
                                          {m.golongan} {m.tingkatan !== '-' ? m.tingkatan : ''}
                                        </span>
                                        <span
                                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                            m.status === 'Aktif'
                                              ? 'bg-emerald-500/15 text-emerald-600'
                                              : 'bg-slate-500/15 mref-muted'
                                          }`}
                                        >
                                          {m.status}
                                        </span>
                                        {needsVerification && (
                                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/15 text-amber-600">
                                            Perlu Verifikasi
                                          </span>
                                        )}
                                      </div>
                                    </div>
                                  </button>

                                  <div className="flex items-center justify-between pt-2.5 border-t mref-hairline text-[11px] gap-2">
                                    <span className="font-semibold mref-muted truncate">
                                      {m.gender === 'Pi' ? 'Putri' : 'Putra'}
                                      {lbEntry ? ` · #${lbEntry.rank}` : ''}
                                      {lbEntry
                                        ? ` · ${lbEntry.totalPoints.toLocaleString('id-ID')} poin`
                                        : ''}
                                    </span>
                                    <div className="flex items-center gap-1.5 shrink-0">
                                      {onUpdateAnggota && (
                                        <button
                                          type="button"
                                          onClick={() => openManageMemberModal(m)}
                                          className="mref-pill inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10.5px] font-bold cursor-pointer"
                                        >
                                          <UserCheck className="w-3 h-3 mref-accent" />
                                          <span>Verifikasi / SKU</span>
                                        </button>
                                      )}
                                      <button
                                        type="button"
                                        onClick={() => openMemberModal(m)}
                                        className="inline-flex items-center gap-0.5 font-bold mref-accent cursor-pointer"
                                      >
                                        <span>Profil</span>
                                        <ChevronRight className="w-3.5 h-3.5" />
                                      </button>
                                    </div>
                                  </div>
                                </article>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    )}

                    {/* 5. PROFIL (AppleOS grouped layout matching MemberProfileView & Pengaturan) */}
                    {activeTab === 'profil' && (
                      <div className="space-y-4">
                        <div className="flex items-center justify-between gap-3">
                          <MemberBrandHeading
                            appName={appName}
                            appLogoUrl={(data.pengaturanAgenda.memberAppLogoUrl || '').trim()}
                          />
                          {headerActionButtons}
                        </div>

                        <div
                          className={`grid grid-cols-1 ${
                            previewViewport === 'mobile' ? '' : '@2xl:grid-cols-12 @2xl:gap-6'
                          } gap-5 items-start`}
                        >
                          {/* Left Identity Hero Column */}
                          <div
                            className={`${
                              previewViewport === 'mobile'
                                ? profileSubView !== 'menu'
                                  ? 'hidden'
                                  : ''
                                : `@2xl:col-span-5 @4xl:col-span-4 ${
                                    profileSubView !== 'menu' ? 'hidden @2xl:block' : ''
                                  } @2xl:sticky @2xl:top-6`
                            }`}
                          >
                            <div className="flex flex-col items-center text-center space-y-4">
                              <div className="flex flex-col items-center gap-3 pt-1">
                                {/* Borderless AppleOS Circular Hero Avatar */}
                                <div className="relative inline-flex items-center justify-center">
                                  <div className="w-28 h-28 @md:w-32 @md:h-32 rounded-full overflow-hidden shadow-[0_10px_28px_-10px_rgba(155,9,35,0.34)] ring-2 ring-[var(--mref-ring-color)]">
                                    {orgLogoSrc ? (
                                      <img
                                        src={orgLogoSrc}
                                        alt={activeOrgName}
                                        className="w-full h-full object-cover"
                                      />
                                    ) : (
                                      <div className="w-full h-full mref-avatar-crimson-bg flex items-center justify-center text-3xl @md:text-4xl font-extrabold tracking-tight">
                                        {getShortInitials(activeOrgName)}
                                      </div>
                                    )}
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setOrgSettingsScreen('org-info');
                                      setProfileSubView('pengaturan');
                                    }}
                                    aria-label="Pengaturan profil organisasi"
                                    title="Pengaturan profil organisasi"
                                    className="w-8 h-8 rounded-full bg-[#9b0923] hover:bg-[#800020] text-white flex items-center justify-center absolute bottom-0.5 right-0.5 ring-2 ring-white/95 shadow-[0_3px_10px_-2px_rgba(155,9,35,0.45)] transition-colors cursor-pointer"
                                  >
                                    <Pencil className="w-3.5 h-3.5" />
                                  </button>
                                </div>

                                <div className="space-y-1 max-w-full px-1">
                                  <h2 className="text-[20px] @md:text-[24px] font-bold tracking-tight mref-ink leading-tight break-words">
                                    {activeOrgName}
                                  </h2>
                                  <p className="text-[12.5px] font-semibold mref-accent leading-snug">
                                    {activeOrgRecord?.jenis || 'Organisasi / Ambalan'}
                                  </p>
                                  <p className="text-[12px] font-medium mref-muted leading-snug">
                                    {activePangkalan}
                                  </p>
                                </div>
                              </div>

                              {/* Borderless AppleOS 3-Column KPI Strip */}
                              <div className={`w-full ${orgGroupCardClass} px-1.5 @md:px-2 py-3.5 grid grid-cols-3 divide-x divide-[var(--mref-border-outer)] tabular-nums`}>
                                <button
                                  type="button"
                                  onClick={() => handleSelectOrgTab('tambah-berita')}
                                  className="flex flex-col items-center justify-center gap-0.5 px-1 @md:px-1.5 cursor-pointer hover:opacity-80 transition-opacity"
                                >
                                  <Newspaper className="w-4 h-4 mref-accent mb-0.5" strokeWidth={2.2} />
                                  <span className="text-[17px] @md:text-[21px] font-bold mref-ink leading-tight">
                                    {(ambalanRankEntry?.totalPoints ?? 0).toLocaleString('id-ID')}
                                  </span>
                                  <span className="text-[10.5px] @md:text-[11px] font-medium mref-muted">Poin</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setProfileSubView('berita')}
                                  className="flex flex-col items-center justify-center gap-0.5 px-1 @md:px-1.5 cursor-pointer hover:opacity-80 transition-opacity"
                                >
                                  <Trophy className="w-4 h-4 mref-accent mb-0.5" strokeWidth={2.2} />
                                  <span className="text-[17px] @md:text-[21px] font-bold mref-ink leading-tight">
                                    {ambalanRankEntry?.rank ? `#${ambalanRankEntry.rank}` : '-'}
                                  </span>
                                  <span className="text-[10.5px] @md:text-[11px] font-medium mref-muted">
                                    Peringkat
                                  </span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleSelectOrgTab('anggota')}
                                  className="flex flex-col items-center justify-center gap-0.5 px-1 @md:px-1.5 cursor-pointer hover:opacity-80 transition-opacity"
                                >
                                  <Users className="w-4 h-4 mref-accent mb-0.5" strokeWidth={2.2} />
                                  <span className="text-[17px] @md:text-[21px] font-bold mref-ink leading-tight">
                                    {orgMembers.length}
                                  </span>
                                  <span className="text-[10.5px] @md:text-[11px] font-medium mref-muted">
                                    Anggota
                                  </span>
                                </button>
                              </div>

                              {/* Desktop Motto Footer */}
                              <div className="w-full pt-1 space-y-1.5 hidden @4xl:block">
                                <div className="h-px bg-[var(--mref-border-outer)] mx-6" />
                                <p className="text-[11px] font-medium mref-muted tracking-tight">
                                  Satyaku Kudarmakan, Darmaku Kubaktikan
                                </p>
                              </div>
                            </div>
                          </div>

                          {/* Right Menu Stack or Subview */}
                          <div
                            className={`${
                              previewViewport === 'mobile' ? '' : '@2xl:col-span-7 @4xl:col-span-8'
                            } min-w-0`}
                          >
                            {profileSubView === 'menu' && (
                              <div className="space-y-5">
                                {profileMenuGroups.map((group) => (
                                  <div key={group.id}>
                                    <h3 className="px-3 mb-1.5 text-[11px] font-semibold uppercase tracking-wider mref-muted">
                                      {group.title}
                                    </h3>
                                    <div className={orgGroupCardClass}>
                                      {group.items.map((item, idx) => {
                                        const Icon = item.icon;
                                        return (
                                          <React.Fragment key={item.id}>
                                            {idx > 0 && (
                                              <div className="ml-[54px] h-px bg-[var(--mref-border-outer)]" />
                                            )}
                                            <button
                                              type="button"
                                              onClick={item.onClick}
                                              className="w-full text-left px-3.5 py-2.5 @md:py-3 flex items-center gap-3 transition-colors hover:bg-[#9b0923]/[0.05] active:bg-[#9b0923]/[0.08] cursor-pointer"
                                            >
                                              <div className="w-7 h-7 flex items-center justify-center shrink-0 mref-ink">
                                                <Icon className="w-[19px] h-[19px]" />
                                              </div>
                                              <div className="min-w-0 flex-1">
                                                <div className="text-[14px] font-semibold mref-ink leading-snug truncate">
                                                  {item.title}
                                                </div>
                                                <p className="text-[11.5px] mref-muted truncate mt-0.5 leading-snug">
                                                  {item.desc}
                                                </p>
                                              </div>
                                              <div className="flex items-center gap-2 shrink-0">
                                                {item.trailingText && (
                                                  <span className="text-[12.5px] font-medium mref-muted tabular-nums">
                                                    {item.trailingText}
                                                  </span>
                                                )}
                                                <ChevronRight
                                                  className="w-4 h-4 mref-muted opacity-55 shrink-0"
                                                  strokeWidth={2.2}
                                                />
                                              </div>
                                            </button>
                                          </React.Fragment>
                                        );
                                      })}
                                    </div>
                                  </div>
                                ))}

                                {(onLogout || onExitToLogin) && (
                                  <div>
                                    <div className={orgGroupCardClass}>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          if (onLogout && !isPreviewMode) {
                                            void onLogout();
                                          } else {
                                            onExitToLogin?.();
                                          }
                                        }}
                                        className="w-full text-left px-3.5 py-3 flex items-center gap-3 transition-colors hover:bg-[#9b0923]/[0.06] active:bg-[#9b0923]/[0.10] cursor-pointer"
                                      >
                                        <div className="w-7 h-7 flex items-center justify-center shrink-0 mref-ink">
                                          <LogOut className="w-[19px] h-[19px]" />
                                        </div>
                                        <div className="min-w-0 flex-1">
                                          <div className="text-[14px] font-semibold mref-accent leading-snug truncate">
                                            {isPreviewMode ? 'Kembali ke Dashboard' : 'Keluar / Ganti Akun'}
                                          </div>
                                          <p className="text-[11.5px] mref-muted truncate mt-0.5 leading-snug">
                                            Kembali ke halaman masuk satu pintu
                                          </p>
                                        </div>
                                        <ChevronRight
                                          className="w-4 h-4 mref-muted opacity-55 shrink-0"
                                          strokeWidth={2.2}
                                        />
                                      </button>
                                    </div>
                                  </div>
                                )}

                                {/* Mobile Motto Footer */}
                                <div className="pt-1 pb-2 space-y-1.5 text-center @4xl:hidden">
                                  <div className="h-px bg-[var(--mref-border-outer)] mx-10" />
                                  <p className="text-[11px] font-medium mref-muted tracking-tight">
                                    Satyaku Kudarmakan, Darmaku Kubaktikan
                                  </p>
                                </div>
                              </div>
                            )}

                            {/* Subview: Kotak Masuk Izin, Aspirasi & Uji SKU */}
                            {profileSubView === 'aspirasi' && (
                              <OrgAspirasiSkuView
                                activeOrgName={activeOrgName}
                                orgMembers={orgMembers}
                                karierList={data.partisipanKarier || []}
                                isPreviewMode={isPreviewMode}
                                pengujiName={activeOrgProfile?.nama || activeOrgName}
                                onBack={() => setProfileSubView('menu')}
                                onUpdatePartisipanKarier={onUpdatePartisipanKarier}
                                onUpdateAnggota={onUpdateAnggota}
                                onNotify={onNotify}
                              />
                            )}

                            {/* Subview: Rencana Kegiatan Organisasi & Partisipasi */}
                            {profileSubView === 'rencana-kegiatan' && (
                              <OrgRencanaKegiatanPanel
                                activeOrgName={activeOrgName}
                                rencanaList={data.rencanaKegiatan || []}
                                agendaList={visibleAgendas}
                                inventarisList={data.inventaris || []}
                                peminjamanList={data.peminjamanInventaris || []}
                                peminjamName={activeOrgProfile?.nama || activeOrgName}
                                isPreviewMode={isPreviewMode}
                                onBack={() => setProfileSubView('menu')}
                                onAddRencana={onAddRencanaKegiatan}
                                onUpdateRencana={onUpdateRencanaKegiatan}
                                onDeleteRencana={onDeleteRencanaKegiatan}
                                onAddPeminjamanInventaris={onAddPeminjamanInventaris}
                                onNotify={onNotify}
                              />
                            )}

                            {/* Subview: Inventaris & Peminjaman Unit */}
                            {profileSubView === 'inventaris' && (
                              <OrgInventarisUnitView
                                activeOrgName={activeOrgName}
                                orgMembers={orgMembers}
                                inventarisList={data.inventaris || []}
                                peminjamanList={data.peminjamanInventaris || []}
                                onBack={() => setProfileSubView('menu')}
                                onUpdatePeminjaman={onUpdatePeminjamanInventaris}
                                onNotify={onNotify}
                              />
                            )}

                            {/* Subview: Arsip Berita Ambalan */}
                            {profileSubView === 'berita' && (
                              <div className="space-y-4">
                                <div className="flex items-center justify-between gap-2">
                                  <button
                                    type="button"
                                    onClick={() => setProfileSubView('menu')}
                                    className="mref-pill inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs font-bold cursor-pointer"
                                  >
                                    <ArrowLeft className="w-4 h-4 mref-accent" />
                                    <span>Kembali ke Profil</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleSelectOrgTab('tambah-berita')}
                                    className="mref-crimson-btn inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-bold cursor-pointer"
                                  >
                                    <PlusSquare className="w-3.5 h-3.5" />
                                    <span>Tulis Baru</span>
                                  </button>
                                </div>
                                <div className="space-y-2.5">
                                  {orgBeritaList.map((item) => (
                                    <div
                                      key={item.id}
                                      className="mref-card rounded-[20px] p-3.5 flex items-center justify-between gap-3"
                                    >
                                      <button
                                        type="button"
                                        onClick={() => handleOpenArticle(item)}
                                        className="flex items-center gap-3 min-w-0 flex-1 text-left cursor-pointer"
                                      >
                                        <div className="w-14 h-12 rounded-xl overflow-hidden bg-slate-900 shrink-0">
                                          {item.gambar ? (
                                            <img
                                              src={item.gambar}
                                              alt={item.judul}
                                              className="w-full h-full object-cover"
                                            />
                                          ) : null}
                                        </div>
                                        <div className="min-w-0">
                                          <div className="text-xs sm:text-sm font-extrabold mref-ink truncate">
                                            {item.judul}
                                          </div>
                                          <div className="text-[11px] mref-muted truncate">
                                            {item.kategori} ·{' '}
                                            {formatIndonesianDateLong(item.tanggal)}
                                          </div>
                                        </div>
                                      </button>
                                      {onUpdateBerita && (
                                        <button
                                          type="button"
                                          onClick={() => startEditBerita(item)}
                                          className="mref-icon-btn w-9 h-9 rounded-xl inline-flex items-center justify-center shrink-0 cursor-pointer"
                                        >
                                          <Pencil className="w-3.5 h-3.5 mref-accent" />
                                        </button>
                                      )}
                                    </div>
                                  ))}
                                  {orgBeritaList.length === 0 && (
                                    <div className="mref-card rounded-[20px] p-8 text-center text-xs mref-muted">
                                      Belum ada berita organisasi yang diterbitkan.
                                    </div>
                                  )}
                                </div>
                              </div>
                            )}

                            {/* Subview: Pengaturan Aplikasi Organisasi (AppleOS Grouped Inset + Akun Hub) */}
                            {profileSubView === 'pengaturan' && (() => {
                              const groupedCardCls = `${orgGroupCardClass} divide-y divide-[var(--mref-border-outer)]`;
                              const groupTitleCls =
                                'px-3 mb-1.5 text-[11px] font-semibold uppercase tracking-wider mref-muted';
                              const footnoteCls = 'px-3 mt-1.5 text-[11px] mref-muted leading-relaxed';
                              const rowCls = 'px-4 py-3 flex items-center justify-between gap-3';
                              const formRowCls =
                                'px-4 py-2.5 flex flex-col @md:flex-row @md:items-center justify-between gap-1 @md:gap-4';
                              const formLabelCls = 'text-[13px] font-medium mref-ink @md:w-44 shrink-0';
                              const inlineInputCls =
                                'mref-input !border-0 !bg-transparent !shadow-none focus:!bg-transparent focus:!shadow-none !px-0 !py-1 flex-1 @md:text-right text-[13px] font-medium focus:outline-none';

                              if (orgSettingsScreen === 'account-hub') {
                                return (
                                  <section className="space-y-5">
                                    <div className="flex items-center justify-between gap-2 px-1">
                                      <button
                                        type="button"
                                        onClick={() => setOrgSettingsScreen('root')}
                                        className="inline-flex items-center gap-1.5 text-[13px] font-semibold mref-accent hover:opacity-80 cursor-pointer"
                                      >
                                        <ArrowLeft className="w-4 h-4" />
                                        <span>Pengaturan Akun</span>
                                      </button>
                                    </div>

                                    <div className="px-4 py-3 flex flex-col items-center text-center">
                                      {orgLogoSrc ? (
                                        <img
                                          src={orgLogoSrc}
                                          alt={activeOrgName}
                                          className="w-20 h-20 rounded-full object-cover ring-4 ring-[var(--mref-ring-color)] shadow-md"
                                        />
                                      ) : (
                                        <div className="w-20 h-20 rounded-full mref-avatar-crimson-bg flex items-center justify-center text-2xl font-extrabold shadow-md">
                                          {getShortInitials(activeOrgName)}
                                        </div>
                                      )}
                                      <h3 className="text-[19px] font-bold tracking-tight mref-ink mt-3">
                                        {activeOrgName}
                                      </h3>
                                      <p className="text-xs mref-muted mt-0.5 truncate max-w-full">
                                        {activeOrgRecord?.jenis || 'Organisasi / Ambalan'} ·{' '}
                                        {activePangkalan}
                                      </p>
                                    </div>

                                    <div>
                                      <div className={groupTitleCls}>Kelola Akun</div>
                                      <div className={groupedCardCls}>
                                        <button
                                          type="button"
                                          onClick={() => setOrgSettingsScreen('org-info')}
                                          className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left transition-colors hover:bg-[#9b0923]/[0.05] active:bg-[#9b0923]/[0.08] cursor-pointer"
                                        >
                                          <div className="flex items-center gap-3 min-w-0 flex-1">
                                            <div className="w-7 h-7 flex items-center justify-center shrink-0 mref-ink">
                                              <Building2 className="w-[19px] h-[19px]" />
                                            </div>
                                            <div className="min-w-0 flex-1">
                                              <div className="text-[13.5px] font-semibold mref-ink leading-snug">
                                                Informasi Organisasi
                                              </div>
                                              <p className="text-[11.5px] mref-muted truncate mt-0.5">
                                                Edit logo, pangkalan, pembina, ketua &amp; kontak
                                              </p>
                                            </div>
                                          </div>
                                          <ChevronRight className="w-4 h-4 mref-muted shrink-0" />
                                        </button>

                                        <button
                                          type="button"
                                          onClick={() => setOrgSettingsScreen('security')}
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
                                                Face ID, Touch ID &amp; kata sandi akun organisasi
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

                              if (orgSettingsScreen === 'org-info') {
                                return (
                                  <section className="space-y-5">
                                    <div className="flex items-center justify-between gap-2 px-1">
                                      <button
                                        type="button"
                                        onClick={() => setOrgSettingsScreen('account-hub')}
                                        className="inline-flex items-center gap-1.5 text-[13px] font-semibold mref-accent hover:opacity-80 cursor-pointer"
                                      >
                                        <ArrowLeft className="w-4 h-4" />
                                        <span>Akun Organisasi</span>
                                      </button>
                                    </div>

                                    <div className="flex items-center gap-3 px-1">
                                      <span className="w-9 h-9 rounded-xl mref-crimson-icon flex items-center justify-center shrink-0">
                                        <Building2 className="w-4 h-4" />
                                      </span>
                                      <div className="min-w-0">
                                        <h3 className="text-[17px] font-bold tracking-tight mref-ink">
                                          Informasi Organisasi
                                        </h3>
                                        <p className="text-xs mref-muted truncate">
                                          Edit logo unit, pangkalan, pembina, dan kontak resmi
                                        </p>
                                      </div>
                                    </div>

                                    <div className="space-y-5">
                                      <div>
                                        <div className={groupTitleCls}>Logo Organisasi</div>
                                        <div className={groupedCardCls}>
                                          <div className="px-4 py-3.5 flex flex-col @md:flex-row @md:items-center justify-between gap-3">
                                            <div className="flex items-center gap-3.5 min-w-0">
                                              {orgLogoSrc ? (
                                                <img
                                                  src={orgLogoSrc}
                                                  alt={activeOrgName}
                                                  className="w-14 h-14 rounded-full object-cover ring-2 ring-[var(--mref-ring-color)] shrink-0"
                                                />
                                              ) : (
                                                <div className="w-14 h-14 rounded-full mref-avatar-crimson-bg flex items-center justify-center text-base font-extrabold shrink-0">
                                                  {getShortInitials(activeOrgName)}
                                                </div>
                                              )}
                                              <div className="min-w-0">
                                                <div className="text-[13.5px] font-bold mref-ink truncate">
                                                  {activeOrgName}
                                                </div>
                                                <p className="text-[11.5px] mref-muted mt-0.5">
                                                  Tampil di portal organisasi &amp; kartu unit
                                                </p>
                                              </div>
                                            </div>

                                            <div className="flex flex-wrap items-center gap-2 shrink-0">
                                              <label
                                                className={`mref-crimson-btn inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold cursor-pointer ${
                                                  uploadingOrgLogo ? 'opacity-60 pointer-events-none' : ''
                                                }`}
                                              >
                                                <Upload className="w-3.5 h-3.5" />
                                                <span>
                                                  {uploadingOrgLogo ? 'Memproses...' : 'Unggah Logo'}
                                                </span>
                                                <input
                                                  type="file"
                                                  accept="image/*"
                                                  disabled={uploadingOrgLogo}
                                                  onChange={async (e) => {
                                                    const file = e.target.files?.[0];
                                                    if (!file) return;
                                                    if (!file.type.startsWith('image/')) {
                                                      onNotify('Pilih file gambar (JPG/PNG/WebP).', 'error');
                                                      return;
                                                    }
                                                    if (!onUpdateOrganisasi && !activeOrgProfile) {
                                                      onNotify(
                                                        'Masuk sebagai akun organisasi untuk mengganti logo.',
                                                        'info'
                                                      );
                                                      e.target.value = '';
                                                      return;
                                                    }
                                                    setUploadingOrgLogo(true);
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
                                                        await compressImageDataUrlForFirestore(
                                                          rawDataUrl
                                                        );
                                                      if (activeOrgRecord && onUpdateOrganisasi) {
                                                        onUpdateOrganisasi(activeOrgRecord.id, {
                                                          logo: compressed,
                                                        });
                                                      }
                                                      if (activeOrgProfile) {
                                                        const nextAcc: MemberAccountProfile = {
                                                          ...activeOrgProfile,
                                                          photoURL: compressed,
                                                          updatedAt: new Date().toISOString(),
                                                        };
                                                        await saveMemberAccount(nextAcc);
                                                        onProfileSaved?.(nextAcc);
                                                      }
                                                      onNotify(
                                                        'Logo organisasi berhasil diperbarui.',
                                                        'success'
                                                      );
                                                    } catch {
                                                      onNotify(
                                                        'Gagal memproses logo organisasi.',
                                                        'error'
                                                      );
                                                    } finally {
                                                      setUploadingOrgLogo(false);
                                                      e.target.value = '';
                                                    }
                                                  }}
                                                  className="hidden"
                                                />
                                              </label>

                                              {orgLogoSrc && (onUpdateOrganisasi || activeOrgProfile) && (
                                                <button
                                                  type="button"
                                                  disabled={uploadingOrgLogo}
                                                  onClick={async () => {
                                                    setUploadingOrgLogo(true);
                                                    try {
                                                      if (activeOrgRecord && onUpdateOrganisasi) {
                                                        onUpdateOrganisasi(activeOrgRecord.id, {
                                                          logo: '',
                                                        });
                                                      }
                                                      if (activeOrgProfile) {
                                                        const nextAcc: MemberAccountProfile = {
                                                          ...activeOrgProfile,
                                                          photoURL: '',
                                                          updatedAt: new Date().toISOString(),
                                                        };
                                                        await saveMemberAccount(nextAcc);
                                                        onProfileSaved?.(nextAcc);
                                                      }
                                                      onNotify('Logo organisasi dihapus.', 'info');
                                                    } catch {
                                                      onNotify(
                                                        'Gagal menghapus logo organisasi.',
                                                        'error'
                                                      );
                                                    } finally {
                                                      setUploadingOrgLogo(false);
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

                                      {!isPreviewMode && activeOrgRecord && onUpdateOrganisasi ? (
                                        <form
                                          onSubmit={async (e) => {
                                            e.preventDefault();
                                            setSavingOrgInfo(true);
                                            try {
                                              onUpdateOrganisasi(activeOrgRecord.id, {
                                                pangkalan: orgEditPangkalan.trim() || activePangkalan,
                                                pembina: orgEditPembina.trim(),
                                                ketua: orgEditKetua.trim(),
                                                telepon: orgEditTelepon.trim(),
                                                email: orgEditEmail.trim(),
                                                alamat: orgEditAlamat.trim(),
                                              });
                                              if (activeOrgProfile) {
                                                const nextAcc: MemberAccountProfile = {
                                                  ...activeOrgProfile,
                                                  pangkalan: orgEditPangkalan.trim() || activePangkalan,
                                                  noTelepon: orgEditTelepon.trim() || undefined,
                                                  alamatLengkap: orgEditAlamat.trim() || undefined,
                                                  updatedAt: new Date().toISOString(),
                                                };
                                                await saveMemberAccount(nextAcc);
                                                onProfileSaved?.(nextAcc);
                                              }
                                              onNotify(
                                                'Informasi organisasi berhasil diperbarui.',
                                                'success'
                                              );
                                            } catch {
                                              onNotify(
                                                'Gagal menyimpan informasi organisasi.',
                                                'error'
                                              );
                                            } finally {
                                              setSavingOrgInfo(false);
                                            }
                                          }}
                                          className="space-y-5"
                                        >
                                          <div>
                                            <div className={groupTitleCls}>Profil &amp; Pengurus</div>
                                            <div className={groupedCardCls}>
                                              <div className={formRowCls}>
                                                <label htmlFor="org-info-pangkalan" className={formLabelCls}>
                                                  Pangkalan
                                                </label>
                                                <input
                                                  id="org-info-pangkalan"
                                                  type="text"
                                                  value={orgEditPangkalan}
                                                  onChange={(e) => setOrgEditPangkalan(e.target.value)}
                                                  placeholder="Nama sekolah / gugus depan"
                                                  className={inlineInputCls}
                                                />
                                              </div>
                                              <div className={formRowCls}>
                                                <label htmlFor="org-info-pembina" className={formLabelCls}>
                                                  Pembina Satuan
                                                </label>
                                                <input
                                                  id="org-info-pembina"
                                                  type="text"
                                                  value={orgEditPembina}
                                                  onChange={(e) => setOrgEditPembina(e.target.value)}
                                                  placeholder="Nama pembina"
                                                  className={inlineInputCls}
                                                />
                                              </div>
                                              <div className={formRowCls}>
                                                <label htmlFor="org-info-ketua" className={formLabelCls}>
                                                  Ketua / Pradana
                                                </label>
                                                <input
                                                  id="org-info-ketua"
                                                  type="text"
                                                  value={orgEditKetua}
                                                  onChange={(e) => setOrgEditKetua(e.target.value)}
                                                  placeholder="Nama ketua / pradana"
                                                  className={inlineInputCls}
                                                />
                                              </div>
                                            </div>
                                          </div>

                                          <div>
                                            <div className={groupTitleCls}>Kontak &amp; Alamat</div>
                                            <div className={groupedCardCls}>
                                              <div className={formRowCls}>
                                                <label htmlFor="org-info-telp" className={formLabelCls}>
                                                  No. Telepon / WA
                                                </label>
                                                <input
                                                  id="org-info-telp"
                                                  type="tel"
                                                  value={orgEditTelepon}
                                                  onChange={(e) => setOrgEditTelepon(e.target.value)}
                                                  placeholder="08xxxxxxxxxx"
                                                  className={`${inlineInputCls} tabular-nums`}
                                                />
                                              </div>
                                              <div className={formRowCls}>
                                                <label htmlFor="org-info-email" className={formLabelCls}>
                                                  Email Organisasi
                                                </label>
                                                <input
                                                  id="org-info-email"
                                                  type="email"
                                                  value={orgEditEmail}
                                                  onChange={(e) => setOrgEditEmail(e.target.value)}
                                                  placeholder="organisasi@pramuka.id"
                                                  className={inlineInputCls}
                                                />
                                              </div>
                                              <div className={formRowCls}>
                                                <label htmlFor="org-info-alamat" className={formLabelCls}>
                                                  Alamat Sanggar
                                                </label>
                                                <input
                                                  id="org-info-alamat"
                                                  type="text"
                                                  value={orgEditAlamat}
                                                  onChange={(e) => setOrgEditAlamat(e.target.value)}
                                                  placeholder="Alamat lengkap sanggar / pangkalan"
                                                  className={inlineInputCls}
                                                />
                                              </div>
                                            </div>
                                          </div>

                                          <div className="flex flex-wrap justify-end gap-2 pt-1">
                                            <button
                                              type="button"
                                              onClick={() => setOrgSettingsScreen('account-hub')}
                                              className="mref-pill px-4 py-2 rounded-full text-xs font-bold cursor-pointer"
                                            >
                                              Kembali
                                            </button>
                                            <button
                                              type="submit"
                                              disabled={savingOrgInfo}
                                              className="mref-crimson-btn px-5 py-2 rounded-full text-xs font-bold disabled:opacity-60 cursor-pointer"
                                            >
                                              {savingOrgInfo ? 'Menyimpan...' : 'Simpan Perubahan'}
                                            </button>
                                          </div>
                                        </form>
                                      ) : (
                                        <div>
                                          <div className={groupTitleCls}>Profil Organisasi</div>
                                          <div className={groupedCardCls}>
                                            <div className={rowCls}>
                                              <span className="text-[13px] font-medium mref-muted">
                                                Nama Organisasi
                                              </span>
                                              <span className="text-[13px] font-semibold mref-ink text-right">
                                                {activeOrgName}
                                              </span>
                                            </div>
                                            <div className={rowCls}>
                                              <span className="text-[13px] font-medium mref-muted">
                                                Jenis
                                              </span>
                                              <span className="text-[13px] font-semibold mref-ink text-right">
                                                {activeOrgRecord?.jenis || 'Organisasi / Ambalan'}
                                              </span>
                                            </div>
                                            <div className={rowCls}>
                                              <span className="text-[13px] font-medium mref-muted">
                                                Pangkalan
                                              </span>
                                              <span className="text-[13px] font-semibold mref-ink text-right">
                                                {activePangkalan}
                                              </span>
                                            </div>
                                            <div className={rowCls}>
                                              <span className="text-[13px] font-medium mref-muted">
                                                Pembina
                                              </span>
                                              <span className="text-[13px] font-semibold mref-ink text-right">
                                                {activeOrgRecord?.pembina || '-'}
                                              </span>
                                            </div>
                                            <div className={rowCls}>
                                              <span className="text-[13px] font-medium mref-muted">
                                                Ketua / Pradana
                                              </span>
                                              <span className="text-[13px] font-semibold mref-ink text-right">
                                                {activeOrgRecord?.ketua || '-'}
                                              </span>
                                            </div>
                                          </div>
                                          <p className={footnoteCls}>
                                            Masuk langsung menggunakan akun organisasi untuk mengubah
                                            informasi unit.
                                          </p>
                                        </div>
                                      )}
                                    </div>
                                  </section>
                                );
                              }

                              if (orgSettingsScreen === 'security') {
                                return (
                                  <section className="space-y-5">
                                    <div className="flex items-center justify-between gap-2 px-1">
                                      <button
                                        type="button"
                                        onClick={() => setOrgSettingsScreen('account-hub')}
                                        className="inline-flex items-center gap-1.5 text-[13px] font-semibold mref-accent hover:opacity-80 cursor-pointer"
                                      >
                                        <ArrowLeft className="w-4 h-4" />
                                        <span>Akun Organisasi</span>
                                      </button>
                                    </div>

                                    <div className="flex items-center gap-3 px-1">
                                      <span className="w-9 h-9 rounded-xl mref-crimson-icon flex items-center justify-center shrink-0">
                                        <ShieldCheck className="w-4 h-4" />
                                      </span>
                                      <div className="min-w-0">
                                        <h3 className="text-[17px] font-bold tracking-tight mref-ink">
                                          Keamanan
                                        </h3>
                                        <p className="text-xs mref-muted truncate">
                                          Ubah Face ID, Touch ID, kunci otomatis &amp; kata sandi akun
                                        </p>
                                      </div>
                                    </div>

                                    <div className="space-y-5">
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
                                                        isLight
                                                          ? 'text-emerald-700'
                                                          : 'text-emerald-300'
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
                                                  Masuk dan buka portal organisasi cepat tanpa kata
                                                  sandi
                                                </p>
                                              </div>
                                            </div>

                                            {!biometricPref?.enabled && (
                                              <button
                                                type="button"
                                                disabled={biometricBusy || isPreviewMode}
                                                onClick={() => void handleEnrollBiometric()}
                                                className="mref-crimson-btn inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold cursor-pointer disabled:opacity-60 shrink-0"
                                              >
                                                <Fingerprint className="w-3.5 h-3.5" />
                                                <span>
                                                  {biometricBusy ? 'Menyiapkan...' : 'Aktifkan'}
                                                </span>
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
                                                  Akun Tertaut
                                                </span>
                                                <span className="text-[13px] font-semibold mref-ink truncate text-right">
                                                  {biometricPref.displayName}
                                                </span>
                                              </div>
                                              <div className="px-4 py-3 space-y-2.5">
                                                <div className="flex items-center justify-between gap-3">
                                                  <div className="min-w-0">
                                                    <div className="text-[13px] font-medium mref-ink">
                                                      Kunci Otomatis Aplikasi
                                                    </div>
                                                    <p className="text-[11px] mref-muted mt-0.5">
                                                      Minta verifikasi{' '}
                                                      {biometricCap?.shortLabel || 'biometrik'} saat
                                                      dibuka kembali
                                                    </p>
                                                  </div>
                                                  <button
                                                    type="button"
                                                    role="switch"
                                                    aria-checked={biometricPref.autoLockEnabled}
                                                    aria-label="Kunci Otomatis Aplikasi"
                                                    onClick={() =>
                                                      handleToggleAutoLock(
                                                        !biometricPref.autoLockEnabled
                                                      )
                                                    }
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
                                                        biometricPref.autoLockEnabled
                                                          ? 'translate-x-6'
                                                          : 'translate-x-1'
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
                                                        onClick={() =>
                                                          handleChangeAutoLockMinutes(opt.val)
                                                        }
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
                                                  <span>
                                                    {biometricBusy
                                                      ? 'Memverifikasi...'
                                                      : 'Uji Verifikasi'}
                                                  </span>
                                                </button>
                                                {!isPreviewMode && (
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
                                          Data Face ID atau Touch ID disimpan aman oleh sistem
                                          perangkat Anda dan tidak pernah dikirim ke server.
                                        </p>
                                      </div>

                                      <div>
                                        <div className={groupTitleCls}>Kata Sandi Aplikasi</div>
                                        {!isPreviewMode &&
                                        onUpdateMemberAuthAccount &&
                                        memberAuthToken ? (
                                          <form
                                            onSubmit={async (e) => {
                                              e.preventDefault();
                                              if (!secOrgCurrentPassword) {
                                                onNotify(
                                                  'Masukkan kata sandi saat ini untuk konfirmasi.',
                                                  'error'
                                                );
                                                return;
                                              }
                                              const trimmedUser = secOrgUsername
                                                .trim()
                                                .toLowerCase();
                                              if (
                                                trimmedUser &&
                                                !/^[a-z0-9._-]{4,32}$/.test(trimmedUser)
                                              ) {
                                                onNotify(
                                                  'Username harus 4-32 karakter valid.',
                                                  'error'
                                                );
                                                return;
                                              }
                                              if (
                                                secOrgNewPassword &&
                                                secOrgNewPassword.length < 6
                                              ) {
                                                onNotify(
                                                  'Kata sandi baru minimal 6 karakter.',
                                                  'error'
                                                );
                                                return;
                                              }
                                              if (
                                                secOrgNewPassword &&
                                                secOrgNewPassword !== secOrgConfirmPassword
                                              ) {
                                                onNotify(
                                                  'Konfirmasi kata sandi baru belum cocok.',
                                                  'error'
                                                );
                                                return;
                                              }
                                              const currentUsername = (
                                                activeOrgProfile?.username || ''
                                              ).toLowerCase();
                                              if (
                                                trimmedUser === currentUsername &&
                                                !secOrgNewPassword
                                              ) {
                                                onNotify(
                                                  'Ubah username atau isi kata sandi baru terlebih dahulu.',
                                                  'info'
                                                );
                                                return;
                                              }
                                              setSavingSecOrg(true);
                                              const res = await onUpdateMemberAuthAccount({
                                                currentPassword: secOrgCurrentPassword,
                                                newUsername:
                                                  trimmedUser && trimmedUser !== currentUsername
                                                    ? trimmedUser
                                                    : undefined,
                                                newPassword: secOrgNewPassword || undefined,
                                              });
                                              setSavingSecOrg(false);
                                              if (res.ok) {
                                                setSecOrgCurrentPassword('');
                                                setSecOrgNewPassword('');
                                                setSecOrgConfirmPassword('');
                                                onNotify(
                                                  'Username dan kata sandi organisasi berhasil diperbarui.',
                                                  'success'
                                                );
                                              } else {
                                                onNotify(
                                                  res.error ||
                                                    'Gagal memperbarui kredensial organisasi.',
                                                  'error'
                                                );
                                              }
                                            }}
                                            className="space-y-3"
                                          >
                                            <div className={groupedCardCls}>
                                              <div className={formRowCls}>
                                                <label
                                                  htmlFor="sec-org-username"
                                                  className={formLabelCls}
                                                >
                                                  Username Organisasi
                                                </label>
                                                <input
                                                  id="sec-org-username"
                                                  type="text"
                                                  value={secOrgUsername}
                                                  onChange={(e) =>
                                                    setSecOrgUsername(e.target.value)
                                                  }
                                                  placeholder={
                                                    activeOrgProfile?.username ||
                                                    'username.organisasi'
                                                  }
                                                  className={inlineInputCls}
                                                />
                                              </div>
                                              <div className={formRowCls}>
                                                <label
                                                  htmlFor="sec-org-current"
                                                  className={formLabelCls}
                                                >
                                                  Kata Sandi Saat Ini
                                                </label>
                                                <div className="flex items-center gap-2 flex-1">
                                                  <input
                                                    id="sec-org-current"
                                                    type={
                                                      showSecOrgPasswords ? 'text' : 'password'
                                                    }
                                                    required
                                                    value={secOrgCurrentPassword}
                                                    onChange={(e) =>
                                                      setSecOrgCurrentPassword(e.target.value)
                                                    }
                                                    placeholder="Masukkan kata sandi saat ini"
                                                    className={inlineInputCls}
                                                  />
                                                  <button
                                                    type="button"
                                                    onClick={() =>
                                                      setShowSecOrgPasswords((v) => !v)
                                                    }
                                                    aria-label="Tampilkan kata sandi"
                                                    className="mref-muted hover:mref-ink shrink-0 cursor-pointer"
                                                  >
                                                    {showSecOrgPasswords ? (
                                                      <EyeOff className="w-4 h-4" />
                                                    ) : (
                                                      <Eye className="w-4 h-4" />
                                                    )}
                                                  </button>
                                                </div>
                                              </div>
                                              <div className={formRowCls}>
                                                <label
                                                  htmlFor="sec-org-new"
                                                  className={formLabelCls}
                                                >
                                                  Kata Sandi Baru
                                                </label>
                                                <input
                                                  id="sec-org-new"
                                                  type={showSecOrgPasswords ? 'text' : 'password'}
                                                  value={secOrgNewPassword}
                                                  onChange={(e) =>
                                                    setSecOrgNewPassword(e.target.value)
                                                  }
                                                  placeholder="Minimal 6 karakter"
                                                  className={inlineInputCls}
                                                />
                                              </div>
                                              <div className={formRowCls}>
                                                <label
                                                  htmlFor="sec-org-confirm"
                                                  className={formLabelCls}
                                                >
                                                  Konfirmasi Kata Sandi
                                                </label>
                                                <input
                                                  id="sec-org-confirm"
                                                  type={showSecOrgPasswords ? 'text' : 'password'}
                                                  value={secOrgConfirmPassword}
                                                  onChange={(e) =>
                                                    setSecOrgConfirmPassword(e.target.value)
                                                  }
                                                  placeholder="Ulangi kata sandi baru"
                                                  className={inlineInputCls}
                                                />
                                              </div>
                                            </div>
                                            <div className="flex justify-end">
                                              <button
                                                type="submit"
                                                disabled={savingSecOrg}
                                                className="mref-crimson-btn px-5 py-2 rounded-full text-xs font-bold disabled:opacity-60 cursor-pointer"
                                              >
                                                {savingSecOrg
                                                  ? 'Menyimpan...'
                                                  : 'Simpan Kredensial'}
                                              </button>
                                            </div>
                                          </form>
                                        ) : (
                                          <div className={groupedCardCls}>
                                            <div className="px-4 py-3.5 flex items-start gap-3 text-xs mref-muted leading-relaxed">
                                              <KeyRound className="w-4 h-4 mref-accent shrink-0 mt-0.5" />
                                              <span>
                                                Masuk langsung menggunakan akun organisasi (username
                                                &amp; kata sandi) untuk mengubah kata sandi portal
                                                atau mengelola akun di menu Kelola Aplikasi &gt;
                                                Pengaturan.
                                              </span>
                                            </div>
                                          </div>
                                        )}
                                      </div>
                                    </div>
                                  </section>
                                );
                              }

                              return (
                                <section className="space-y-5">
                                  <div className="flex flex-wrap items-center justify-between gap-2">
                                    <button
                                      type="button"
                                      onClick={() => setProfileSubView('menu')}
                                      className="mref-pill inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs font-bold cursor-pointer"
                                    >
                                      <ArrowLeft className="w-4 h-4 mref-accent" />
                                      <span>Kembali ke Profil</span>
                                    </button>
                                  </div>

                                  <div className="flex items-center gap-3 px-1">
                                    <span className="w-9 h-9 rounded-xl mref-crimson-icon flex items-center justify-center shrink-0">
                                      <Settings className="w-4 h-4" />
                                    </span>
                                    <div className="min-w-0">
                                      <h3 className="text-[17px] font-bold tracking-tight mref-ink">
                                        Pengaturan Akun
                                      </h3>
                                      <p className="text-xs mref-muted truncate">
                                        Akun organisasi, tampilan aplikasi, notifikasi &amp; portal
                                      </p>
                                    </div>
                                  </div>

                                  {/* GROUP 0: AKUN ORGANISASI (AppleOS Account Banner Card) */}
                                  <div>
                                    <div className={groupedCardCls}>
                                      <button
                                        type="button"
                                        onClick={() => setOrgSettingsScreen('account-hub')}
                                        className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left transition-colors hover:bg-[#9b0923]/[0.05] active:bg-[#9b0923]/[0.08] cursor-pointer"
                                      >
                                        <div className="flex items-center gap-3.5 min-w-0 flex-1">
                                          {orgLogoSrc ? (
                                            <img
                                              src={orgLogoSrc}
                                              alt={activeOrgName}
                                              className="w-14 h-14 rounded-full object-cover ring-2 ring-[var(--mref-ring-color)] shrink-0"
                                            />
                                          ) : (
                                            <div className="w-14 h-14 rounded-full mref-avatar-crimson-bg flex items-center justify-center text-base font-extrabold shrink-0">
                                              {getShortInitials(activeOrgName)}
                                            </div>
                                          )}
                                          <div className="min-w-0 flex-1">
                                            <div className="text-[15px] font-bold mref-ink truncate">
                                              {activeOrgName}
                                            </div>
                                            <p className="text-[12px] mref-muted truncate mt-0.5">
                                              Informasi Organisasi &amp; Keamanan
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
                                            <p className="text-[11.5px] mref-muted">
                                              Mode {isLight ? 'terang' : 'gelap'} aktif saat ini
                                            </p>
                                          </div>
                                        </div>

                                        {onToggleTheme && (
                                          <div className="inline-flex rounded-full p-1 mref-surface-muted shrink-0">
                                            <button
                                              type="button"
                                              onClick={() => {
                                                if (!isLight) onToggleTheme('light');
                                              }}
                                              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold transition-all cursor-pointer ${
                                                isLight
                                                  ? 'mref-crimson-btn shadow-sm'
                                                  : 'mref-muted hover:mref-ink'
                                              }`}
                                            >
                                              <Sun className="w-3.5 h-3.5" />
                                              <span>Terang</span>
                                            </button>
                                            <button
                                              type="button"
                                              onClick={() => {
                                                if (isLight) onToggleTheme('dark');
                                              }}
                                              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold transition-all cursor-pointer ${
                                                !isLight
                                                  ? 'mref-crimson-btn shadow-sm'
                                                  : 'mref-muted hover:mref-ink'
                                              }`}
                                            >
                                              <Moon className="w-3.5 h-3.5" />
                                              <span>Gelap</span>
                                            </button>
                                          </div>
                                        )}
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
                                            {notifPrefs.pushEnabled &&
                                            browserNotifPerm === 'granted' ? (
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
                                                  : notifPrefs.pushEnabled &&
                                                      browserNotifPerm === 'granted'
                                                    ? 'Aktif · Pengingat jadwal H-1 & Hari-H'
                                                    : 'Aktifkan notifikasi kegiatan H-1'}
                                            </p>
                                          </div>
                                        </div>

                                        {browserNotifPerm !== 'unsupported' &&
                                          browserNotifPerm !== 'denied' && (
                                            <button
                                              type="button"
                                              role="switch"
                                              aria-checked={
                                                notifPrefs.pushEnabled &&
                                                browserNotifPerm === 'granted'
                                              }
                                              aria-label="Toggle Push Notifikasi Browser"
                                              onClick={async () => {
                                                if (
                                                  !notifPrefs.pushEnabled ||
                                                  browserNotifPerm !== 'granted'
                                                ) {
                                                  const perm =
                                                    await requestBrowserNotificationPermission();
                                                  setBrowserNotifPerm(perm);
                                                  if (perm === 'granted') {
                                                    const next = {
                                                      ...notifPrefs,
                                                      pushEnabled: true,
                                                    };
                                                    setNotifPrefs(next);
                                                    saveNotificationPrefs(next);
                                                    await triggerLocalPushNotification(
                                                      `${activeOrgName} · Pengingat Aktif`,
                                                      'Anda akan menerima pengingat kegiatan H-1 dan pembaruan anggota.',
                                                      'sipram-org-test-enable'
                                                    );
                                                    onNotify(
                                                      'Notifikasi push & pengingat H-1 diaktifkan.',
                                                      'success'
                                                    );
                                                  } else {
                                                    onNotify(
                                                      'Izin notifikasi belum diberikan di browser.',
                                                      'info'
                                                    );
                                                  }
                                                } else {
                                                  const next = {
                                                    ...notifPrefs,
                                                    pushEnabled: false,
                                                  };
                                                  setNotifPrefs(next);
                                                  saveNotificationPrefs(next);
                                                  onNotify(
                                                    'Notifikasi push perangkat dijeda.',
                                                    'info'
                                                  );
                                                }
                                              }}
                                              className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
                                                notifPrefs.pushEnabled &&
                                                browserNotifPerm === 'granted'
                                                  ? 'bg-[#9b0923]'
                                                  : isLight
                                                    ? 'bg-slate-300'
                                                    : 'bg-white/20'
                                              }`}
                                            >
                                              <span
                                                className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
                                                  notifPrefs.pushEnabled &&
                                                  browserNotifPerm === 'granted'
                                                    ? 'translate-x-6'
                                                    : 'translate-x-1'
                                                }`}
                                              />
                                            </button>
                                          )}
                                      </div>

                                      <div className={rowCls}>
                                        <div className="min-w-0">
                                          <div className="text-[13px] font-medium mref-ink leading-snug">
                                            Pengingat Agenda H-1
                                          </div>
                                          <p className="text-[11px] mref-muted truncate mt-0.5">
                                            Tampilkan pengingat kegiatan sehari sebelumnya
                                          </p>
                                        </div>
                                        <button
                                          type="button"
                                          role="switch"
                                          aria-checked={notifPrefs.agendaH1}
                                          aria-label="Pengingat Agenda H-1"
                                          onClick={() => {
                                            const next = {
                                              ...notifPrefs,
                                              agendaH1: !notifPrefs.agendaH1,
                                            };
                                            setNotifPrefs(next);
                                            saveNotificationPrefs(next);
                                          }}
                                          className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
                                            notifPrefs.agendaH1
                                              ? 'bg-[#9b0923]'
                                              : isLight
                                                ? 'bg-slate-300'
                                                : 'bg-white/20'
                                          }`}
                                        >
                                          <span
                                            className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
                                              notifPrefs.agendaH1 ? 'translate-x-6' : 'translate-x-1'
                                            }`}
                                          />
                                        </button>
                                      </div>
                                    </div>
                                  </div>

                                  {/* GROUP 3: PORTAL ORGANISASI */}
                                  <div>
                                    <div className={groupTitleCls}>Portal Organisasi</div>
                                    <div className={groupedCardCls}>
                                      <div className="px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                                        <div className="min-w-0 flex-1">
                                          <div className="text-[13px] font-medium mref-ink">
                                            Tautan Portal Organisasi
                                          </div>
                                          <div className="text-[11.5px] mref-muted truncate mt-0.5">
                                            {orgPortalUrl}
                                          </div>
                                        </div>
                                        <button
                                          type="button"
                                          onClick={() => void handleCopyUrl()}
                                          className="mref-pill inline-flex items-center justify-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold shrink-0 cursor-pointer"
                                        >
                                          {copiedUrl ? (
                                            <Check className="w-3.5 h-3.5 mref-accent" />
                                          ) : (
                                            <Copy className="w-3.5 h-3.5 mref-accent" />
                                          )}
                                          <span>{copiedUrl ? 'Tersalin' : 'Salin Tautan'}</span>
                                        </button>
                                      </div>
                                    </div>
                                  </div>
                                </section>
                              );
                            })()}
                          </div>
                        </div>
                      </div>
                    )}
                  </>
                )}
              </motion.div>
            </AnimatePresence>
          </div>
        </main>

        {/* Mobile & Tablet Floating Bottom Dock (Exact MemberBottomDock parity with 5 Org Items) */}
        <div
          className={`${forceShowDock ? 'flex' : 'lg:hidden flex'} flex-col items-center gap-2 ${
            embeddedInAdmin
              ? 'absolute bottom-2'
              : 'fixed bottom-2 sm:bottom-3 pb-[env(safe-area-inset-bottom,0px)]'
          } inset-x-3 md:inset-x-6 z-40 pointer-events-none no-print`}
        >
          <nav
            role="tablist"
            aria-label="Navigasi Aplikasi Organisasi"
            className="pointer-events-auto mref-dock w-full max-w-[460px] rounded-full px-2 py-1.5 grid grid-cols-5 items-center gap-1"
          >
            {ORG_NAV_ENTRIES.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <motion.button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  aria-current={active ? 'page' : undefined}
                  whileTap={{ scale: 0.92 }}
                  transition={DOCK_SPRING}
                  onClick={() => handleSelectOrgTab(item.id)}
                  className={`relative px-1 min-h-[50px] rounded-full flex flex-col items-center justify-center gap-0.5 cursor-pointer transition-colors ${
                    active ? 'mref-nav-active z-10' : 'mref-muted hover:mref-ink'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="org-dock-glass-pill"
                      transition={DOCK_SPRING}
                      className="pointer-events-none absolute inset-0 rounded-full mref-dock-active"
                    />
                  )}
                  <span className="relative z-10 flex items-center justify-center">
                    <Icon className="w-[20px] h-[20px]" strokeWidth={active ? 2.25 : 1.75} />
                  </span>
                  <span className="relative z-10 text-[10px] font-bold leading-none tracking-tight whitespace-nowrap truncate max-w-full">
                    {item.dockLabel}
                  </span>
                </motion.button>
              );
            })}
          </nav>
          <div
            aria-hidden="true"
            className={`mref-home-indicator ${isMobilePreview ? 'block' : 'md:hidden block'}`}
          />
        </div>

        {/* Agenda Detail & Participants Modal (Unified iOS Sheet Component) */}
        {(() => {
          const canScanSelected = selectedAgendaDetail
            ? isOrgCreatedAgenda(selectedAgendaDetail)
            : false;
          const stats = selectedAgendaDetail
            ? getAgendaAttendanceCounts(selectedAgendaDetail.nama)
            : { total: 0, hadir: 0, izin: 0, belum: 0 };
          const showLastScan =
            selectedAgendaDetail &&
            lastScanResult &&
            lastScanResult.success &&
            (lastScanResult.acara || '').trim().toLowerCase() ===
              selectedAgendaDetail.nama.trim().toLowerCase();

          return (
            <MemberIosModal
              isOpen={Boolean(selectedAgendaDetail)}
              onClose={() => {
                setSelectedAgendaDetail(null);
                setLastScanResult(null);
              }}
              eyebrow={canScanSelected ? 'Absensi Agenda Organisasi' : 'Detail Agenda'}
              title={selectedAgendaDetail?.nama}
              icon={<CalendarDays className="w-5 h-5" />}
            >
              {selectedAgendaDetail && (
                <>
                  <div className="ios-inset-card rounded-[20px] p-3.5 space-y-2.5 text-xs">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <div className="flex items-start gap-2 min-w-0">
                        <Clock className="w-3.5 h-3.5 mref-accent shrink-0 mt-0.5" />
                        <div className="min-w-0">
                          <div className="text-[10.5px] font-semibold mref-muted">Waktu</div>
                          <div className="font-bold mref-ink truncate">
                            {formatIndonesianDateLong(selectedAgendaDetail.tanggal)}
                            {selectedAgendaDetail.waktu ? ` · ${selectedAgendaDetail.waktu}` : ''}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-start gap-2 min-w-0">
                        <MapPin className="w-3.5 h-3.5 mref-accent shrink-0 mt-0.5" />
                        <div className="min-w-0">
                          <div className="text-[10.5px] font-semibold mref-muted">Lokasi</div>
                          <div className="font-bold mref-ink truncate">
                            {selectedAgendaDetail.lokasi}
                          </div>
                        </div>
                      </div>
                    </div>
                    <div className="pt-2 border-t mref-hairline flex flex-wrap items-center justify-between gap-2">
                      <span className="mref-muted font-semibold">
                        Status:{' '}
                        <strong className="mref-ink">{selectedAgendaDetail.status}</strong>
                        {selectedAgendaDetail.pendaftaranDitutup ? ' · Kuota Ditutup' : ''}
                      </span>
                      <span className="mref-crimson-badge px-2.5 py-0.5 rounded-full text-[10.5px] font-bold tabular-nums">
                        Kuota {selectedAgendaDetail.terdaftar}/{selectedAgendaDetail.kuota}
                      </span>
                    </div>
                    {selectedAgendaDetail.catatan && (
                      <p className="pt-1.5 border-t mref-hairline text-[11.5px] mref-muted leading-relaxed">
                        {selectedAgendaDetail.catatan}
                      </p>
                    )}
                    {selectedAgendaDetail.notulensiSingkat && (
                      <div className="pt-1.5 border-t mref-hairline text-[11.5px] leading-relaxed">
                        <span className="font-bold text-emerald-600 block">Notulensi:</span>
                        <span className="mref-ink-secondary">
                          {selectedAgendaDetail.notulensiSingkat}
                        </span>
                      </div>
                    )}
                  </div>

                  {canScanSelected && (
                    <div className="space-y-3">
                      <div className="grid grid-cols-4 gap-2">
                        <div className="ios-inset-card rounded-[20px] p-2 text-center">
                          <div className="text-base font-extrabold mref-ink tabular-nums">
                            {stats.total}
                          </div>
                          <div className="text-[10px] font-semibold mref-muted">Daftar</div>
                        </div>
                        <div className="ios-inset-card rounded-[20px] p-2 text-center">
                          <div className="text-base font-extrabold text-emerald-600 tabular-nums">
                            {stats.hadir}
                          </div>
                          <div className="text-[10px] font-semibold text-emerald-600">Hadir</div>
                        </div>
                        <div className="ios-inset-card rounded-[20px] p-2 text-center">
                          <div className="text-base font-extrabold text-sky-600 tabular-nums">
                            {stats.izin}
                          </div>
                          <div className="text-[10px] font-semibold text-sky-600">Izin</div>
                        </div>
                        <div className="ios-inset-card rounded-[20px] p-2 text-center">
                          <div className="text-base font-extrabold text-amber-600 tabular-nums">
                            {stats.belum}
                          </div>
                          <div className="text-[10px] font-semibold text-amber-600">Belum</div>
                        </div>
                      </div>

                      {showLastScan && (
                        <div className="rounded-[20px] border border-emerald-500/35 bg-emerald-500/12 p-3 flex items-center justify-between gap-2.5">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <CheckCircle2 className="w-5 h-5 text-emerald-500 shrink-0" />
                            <div className="min-w-0">
                              <div className="text-xs font-extrabold mref-ink truncate">
                                {lastScanResult.nama}
                              </div>
                              <div className="text-[11px] mref-muted truncate tabular-nums">
                                {lastScanResult.nta || '-'} · Hadir {lastScanResult.waktu}
                                {lastScanResult.sessionName
                                  ? ` · Sesi: ${lastScanResult.sessionName}`
                                  : ''}
                              </div>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleOpenAgendaScanner(selectedAgendaDetail)}
                            className="mref-crimson-btn px-3 py-1.5 rounded-full text-[11px] font-bold shrink-0 cursor-pointer"
                          >
                            Scan Lagi
                          </button>
                        </div>
                      )}

                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleOpenAgendaScanner(selectedAgendaDetail)}
                          className="mref-crimson-btn flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-full text-xs font-extrabold cursor-pointer"
                        >
                          <QrCode className="w-4 h-4" />
                          <span>Scan QR Absensi</span>
                        </button>
                        {onAddTamuAgenda && (
                          <button
                            type="button"
                            onClick={() => {
                              setTamuKategori('Pembina');
                              setTamuNama('');
                              setTamuNta('');
                              setTamuJabatan('');
                              setTamuInstansi('');
                              setTamuSesi(selectedAgendaDetail.sesiDaftar?.[0] || '');
                              setTamuAgendaModalOpen(true);
                            }}
                            className="mref-pill inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-full text-xs font-bold cursor-pointer"
                          >
                            <UserPlus className="w-3.5 h-3.5 text-amber-500" />
                            <span>Buku Tamu</span>
                          </button>
                        )}
                        {onUpdateAgenda && (
                          <button
                            type="button"
                            onClick={() => {
                              const target = selectedAgendaDetail;
                              setSelectedAgendaDetail(null);
                              openEditAgendaModal(target);
                            }}
                            className="mref-pill inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-full text-xs font-bold cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5 mref-accent" />
                            <span>Edit / Notulensi</span>
                          </button>
                        )}
                      </div>
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-2 no-print">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleExportAttendanceCsv(selectedAgendaDetail)}
                        className="mref-pill inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-bold cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5 mref-accent" />
                        <span>Unduh CSV</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => window.print()}
                        className="mref-pill inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-bold cursor-pointer"
                      >
                        <Printer className="w-3.5 h-3.5 mref-accent" />
                        <span>Cetak / PDF</span>
                      </button>
                    </div>
                    <span className="text-[11px] font-bold mref-accent tabular-nums">
                      {stats.total} peserta
                    </span>
                  </div>

                  <div className="space-y-2">
                    <h4 className="text-[11px] font-extrabold mref-muted uppercase tracking-wider px-0.5">
                      Daftar Kehadiran Peserta
                    </h4>
                    {renderAgendaParticipants(selectedAgendaDetail.nama, canScanSelected)}
                  </div>
                </>
              )}
            </MemberIosModal>
          );
        })()}

        {/* QR Attendance Scanner Modal for Org-Created Agendas */}
        <MemberQrScannerModal
          isOpen={Boolean(scanTargetAgenda)}
          onClose={() => setScanTargetAgenda(null)}
          onDetectedCode={handleDetectedAgendaAttendance}
          onNotify={onNotify}
          title={scanTargetAgenda ? `Scan Absensi · ${scanTargetAgenda.nama}` : 'Scan Absensi'}
          subtitle="Pindai QR KTA atau kode tiket anggota untuk mencatat kehadiran"
        />

        {scanTargetAgenda && (scanTargetAgenda.sesiDaftar || []).length > 0 && (
          <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-[120] w-[92vw] max-w-sm rounded-2xl bg-[#1A080E] border border-rose-400/40 px-4 py-3 shadow-2xl">
            <label className="block text-[10.5px] font-bold uppercase tracking-wider text-rose-200 mb-1">
              Sesi Check-In Aktif
            </label>
            <select
              value={scanSessionName}
              onChange={(e) => setScanSessionName(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-[#4E2231] bg-[#14060A] text-white text-xs font-semibold"
            >
              {(scanTargetAgenda.sesiDaftar || []).map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
        )}

        {/* Member Public Profile Modal (Direct Reuse from Member App) */}
        <MemberPublicProfileModal
          member={viewingPublicMember}
          onClose={() => setViewingPublicMember(null)}
          onCopyNta={(nta) => {
            navigator.clipboard?.writeText(nta).catch(() => undefined);
            onNotify(`NTA ${nta} disalin.`, 'success');
          }}
        />

        {/* Quick Modal: Tambah / Edit Agenda (Unified iOS Sheet Component) */}
        <MemberIosModal
          isOpen={isAddAgendaOpen}
          onClose={() => {
            setIsAddAgendaOpen(false);
            setEditingAgendaId(null);
          }}
          eyebrow={activeOrgName}
          title={editingAgendaId !== null ? 'Edit Agenda & Notulensi' : 'Tambah Agenda Baru'}
          icon={<CalendarPlus className="w-5 h-5" />}
          asForm
          onSubmit={handleSubmitQuickAgenda}
          footer={
            <>
              {editingAgendaId !== null && onDeleteAgenda && (
                <button
                  type="button"
                  onClick={() => {
                    const target = (data.agenda || []).find((a) => a.id === editingAgendaId) || null;
                    setIsAddAgendaOpen(false);
                    setConfirmDeleteAgendaModal(target);
                  }}
                  className="mr-auto inline-flex items-center gap-1 px-3.5 py-2 rounded-full border border-rose-500/30 bg-rose-500/10 text-rose-600 text-xs font-bold cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Hapus</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setIsAddAgendaOpen(false);
                  setEditingAgendaId(null);
                }}
                className="mref-pill px-4 py-2 rounded-full text-xs font-bold cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                className="mref-crimson-btn inline-flex items-center gap-1.5 px-5 py-2 rounded-full text-xs font-bold cursor-pointer"
              >
                <CalendarPlus className="w-3.5 h-3.5" />
                <span>{editingAgendaId !== null ? 'Simpan Perubahan' : 'Simpan Agenda'}</span>
              </button>
            </>
          }
        >
          <div className="space-y-3.5">
            <div>
              <label className="block text-xs font-bold mref-ink-secondary mb-1">
                Nama Agenda *
              </label>
              <input
                type="text"
                required
                value={agNama}
                onChange={(e) => setAgNama(e.target.value)}
                placeholder="Contoh: Latihan Gabungan Ambalan"
                className="mref-input w-full px-4 py-2.5 rounded-[20px] text-sm"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold mref-ink-secondary mb-1">
                  Tanggal *
                </label>
                <input
                  type="date"
                  required
                  value={agTanggal}
                  onChange={(e) => setAgTanggal(e.target.value)}
                  className="mref-input w-full px-3.5 py-2.5 rounded-[20px] text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold mref-ink-secondary mb-1">Waktu</label>
                <input
                  type="text"
                  value={agWaktu}
                  onChange={(e) => setAgWaktu(e.target.value)}
                  placeholder="08:00 WIB"
                  className="mref-input w-full px-3.5 py-2.5 rounded-[20px] text-sm"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-bold mref-ink-secondary mb-1">Lokasi *</label>
              <input
                type="text"
                required
                value={agLokasi}
                onChange={(e) => setAgLokasi(e.target.value)}
                placeholder="Lapangan / Sanggar Pramuka"
                className="mref-input w-full px-4 py-2.5 rounded-[20px] text-sm"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold mref-ink-secondary mb-1">
                  Kuota Peserta
                </label>
                <input
                  type="number"
                  min={1}
                  value={agKuota}
                  onChange={(e) => setAgKuota(e.target.value)}
                  className="mref-input w-full px-3.5 py-2.5 rounded-[20px] text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold mref-ink-secondary mb-1">Status</label>
                <select
                  value={agStatus}
                  onChange={(e) => setAgStatus(e.target.value as Agenda['status'])}
                  className="mref-input w-full px-3.5 py-2.5 rounded-[20px] text-sm"
                >
                  <option value="Pendaftaran Dibuka">Pendaftaran Dibuka</option>
                  <option value="Akan Datang">Akan Datang</option>
                  <option value="Berlangsung">Berlangsung</option>
                  <option value="Selesai">Selesai</option>
                </select>
              </div>
            </div>
            <div>
              <label className="block text-xs font-bold mref-ink-secondary mb-1">
                Visibilitas / Hak Akses Lihat
              </label>
              <select
                value={agVisibilitas}
                onChange={(e) => setAgVisibilitas(e.target.value as VisibilitasAgenda)}
                className="mref-input w-full px-3.5 py-2.5 rounded-[20px] text-xs font-semibold"
              >
                <option value="organisasi">
                  Internal Organisasi (Hanya anggota {activeOrgName} &amp; Admin)
                </option>
                <option value="anggota">
                  Khusus Anggota Terdaftar (Semua anggota Pramuka &amp; Admin)
                </option>
                <option value="semua">Publik / Semua Orang (Termasuk Website &amp; non-anggota)</option>
              </select>
            </div>
            <label className="ios-inset-card rounded-[20px] px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs font-bold mref-ink cursor-pointer">
              <span>Tutup Pendaftaran Mandiri Anggota</span>
              <input
                type="checkbox"
                checked={agTutupKuota}
                onChange={(e) => setAgTutupKuota(e.target.checked)}
                className="rounded accent-[#9b0923] w-4 h-4"
              />
            </label>
            <div>
              <label className="block text-xs font-bold mref-ink-secondary mb-1">
                Sesi Presensi Multi-Sesi (Opsional, pisahkan koma)
              </label>
              <input
                type="text"
                value={agSesiText}
                onChange={(e) => setAgSesiText(e.target.value)}
                placeholder="Registrasi Awal, Upacara Pembukaan, Api Unggun"
                className="mref-input w-full px-4 py-2.5 rounded-[20px] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold mref-ink-secondary mb-1">
                Catatan / Keterangan
              </label>
              <textarea
                rows={2}
                value={agCatatan}
                onChange={(e) => setAgCatatan(e.target.value)}
                placeholder="Informasi perlengkapan atau ketentuan peserta..."
                className="mref-input w-full px-4 py-2.5 rounded-[20px] text-sm resize-none"
              />
            </div>
            <div>
              <label className="block text-xs font-bold mref-ink-secondary mb-1">
                Notulensi / Ringkasan Hasil Kegiatan
              </label>
              <textarea
                rows={2}
                value={agNotulensi}
                onChange={(e) => setAgNotulensi(e.target.value)}
                placeholder="Ringkasan jalannya kegiatan setelah selesai (tampil ke anggota)..."
                className="mref-input w-full px-4 py-2.5 rounded-[20px] text-sm resize-none"
              />
            </div>

            {onAddPeminjamanInventaris && (data.inventaris || []).length > 0 && (
              <div className="ios-inset-card rounded-[20px] p-3.5 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-xs font-bold mref-ink">
                    <Package className="w-3.5 h-3.5 mref-accent" />
                    <span>Pinjam Inventaris Sanggar untuk Agenda</span>
                  </div>
                  <span className="text-[10.5px] mref-muted tabular-nums">
                    {agInvBookings.length} dipilih
                  </span>
                </div>
                <div className="flex flex-col sm:flex-row gap-2">
                  <select
                    aria-label="Pilih perlengkapan sanggar untuk agenda"
                    value={agInvPickerId}
                    onChange={(e) => setAgInvPickerId(e.target.value)}
                    className="mref-input flex-1 rounded-xl px-3 py-2 text-xs font-semibold"
                  >
                    <option value="">-- Pilih aset sanggar --</option>
                    {(data.inventaris || []).map((inv) => (
                      <option key={inv.id} value={inv.id}>
                        {inv.nama} ({inv.kode}) · Stok {inv.jumlah}
                      </option>
                    ))}
                  </select>
                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      min={1}
                      value={agInvPickerQty}
                      onChange={(e) => setAgInvPickerQty(e.target.value)}
                      className="mref-input w-16 rounded-xl px-2 py-2 text-xs font-bold text-center tabular-nums"
                    />
                    <button
                      type="button"
                      onClick={handleAddAgendaInvBooking}
                      className="mref-pill px-3 py-2 rounded-xl text-xs font-bold shrink-0 cursor-pointer"
                    >
                      + Tambah
                    </button>
                  </div>
                </div>
                {agPickerConflictCheck?.hasConflict && (
                  <div className="flex items-start gap-2 rounded-xl bg-amber-500/15 px-3 py-2 text-[11px] font-semibold text-amber-700 dark:text-amber-300">
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                    <span>{agPickerConflictCheck.message}</span>
                  </div>
                )}
                {agInvBookings.length > 0 && (
                  <div className="space-y-1">
                    {agInvBookings.map((b) => {
                      const inv = (data.inventaris || []).find((i) => i.id === b.inventarisId);
                      return (
                        <div
                          key={b.inventarisId}
                          className="flex items-center justify-between gap-2 rounded-xl bg-emerald-500/10 px-3 py-1.5 text-xs text-emerald-700 dark:text-emerald-300"
                        >
                          <span className="font-semibold truncate">
                            {inv?.nama || `Aset #${b.inventarisId}`} × {b.qty}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              setAgInvBookings((prev) =>
                                prev.filter((item) => item.inventarisId !== b.inventarisId)
                              )
                            }
                            className="text-[11px] font-bold px-2 py-0.5 rounded bg-black/10 dark:bg-white/10 cursor-pointer"
                          >
                            Hapus
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>
        </MemberIosModal>

        {/* Confirm Delete Agenda Modal */}
        <MemberIosModal
          isOpen={Boolean(confirmDeleteAgendaModal)}
          onClose={() => setConfirmDeleteAgendaModal(null)}
          eyebrow={activeOrgName}
          title="Hapus Agenda?"
          icon={<Trash2 className="w-5 h-5" />}
          footer={
            <>
              <button
                type="button"
                onClick={() => setConfirmDeleteAgendaModal(null)}
                className="mref-pill px-4 py-2 rounded-full text-xs font-bold cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={() => {
                  if (confirmDeleteAgendaModal && onDeleteAgenda) {
                    onDeleteAgenda(confirmDeleteAgendaModal.id);
                    onNotify(`Agenda "${confirmDeleteAgendaModal.nama}" dihapus.`, 'info');
                  }
                  setConfirmDeleteAgendaModal(null);
                  setEditingAgendaId(null);
                }}
                className="px-4 py-2 rounded-full bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold cursor-pointer"
              >
                Ya, Hapus Agenda
              </button>
            </>
          }
        >
          <p className="text-xs mref-ink-secondary leading-relaxed">
            Agenda <strong>{confirmDeleteAgendaModal?.nama}</strong> akan dihapus dari daftar
            kegiatan. Tindakan ini tidak dapat dibatalkan.
          </p>
        </MemberIosModal>

        {/* Modal Verifikasi & Kenaikan Tingkatan Anggota */}
        <MemberIosModal
          isOpen={Boolean(managingMember)}
          onClose={() => setManagingMember(null)}
          eyebrow={activeOrgName}
          title="Verifikasi & Tingkatan Anggota"
          icon={<UserCheck className="w-5 h-5" />}
          asForm
          onSubmit={handleSaveManageMember}
          footer={
            <>
              <button
                type="button"
                onClick={() => setManagingMember(null)}
                className="mref-pill px-4 py-2 rounded-full text-xs font-bold cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                className="mref-crimson-btn inline-flex items-center gap-1.5 px-5 py-2 rounded-full text-xs font-bold cursor-pointer"
              >
                <UserCheck className="w-3.5 h-3.5" />
                <span>Simpan Verifikasi</span>
              </button>
            </>
          }
        >
          {managingMember && (
            <div className="space-y-3.5">
              <div className="ios-inset-card rounded-[20px] p-3.5 space-y-1 text-xs">
                <div className="font-extrabold mref-ink">{managingMember.nama}</div>
                <div className="mref-muted tabular-nums">
                  NTA: {managingMember.nta || '-'} · {managingMember.golongan}
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold mref-ink-secondary mb-1">
                  Status Verifikasi Keanggotaan
                </label>
                <select
                  value={editMemberVerif}
                  onChange={(e) =>
                    setEditMemberVerif(e.target.value as 'Menunggu' | 'Terverifikasi')
                  }
                  className="mref-input w-full px-3.5 py-2.5 rounded-[20px] text-sm"
                >
                  <option value="Terverifikasi">Terverifikasi Resmi</option>
                  <option value="Menunggu">Menunggu Verifikasi</option>
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold mref-ink-secondary mb-1">
                    Tingkatan SKU
                  </label>
                  <select
                    value={editMemberTingkatan}
                    onChange={(e) =>
                      setEditMemberTingkatan(e.target.value as Anggota['tingkatan'])
                    }
                    className="mref-input w-full px-3.5 py-2.5 rounded-[20px] text-sm"
                  >
                    <option value="Calon">Calon</option>
                    <option value="Bantara">Bantara</option>
                    <option value="Laksana">Laksana</option>
                    <option value="Garuda">Garuda</option>
                    <option value="-">-</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold mref-ink-secondary mb-1">
                    Status Keaktifan
                  </label>
                  <select
                    value={editMemberStatus}
                    onChange={(e) => setEditMemberStatus(e.target.value as Anggota['status'])}
                    className="mref-input w-full px-3.5 py-2.5 rounded-[20px] text-sm"
                  >
                    <option value="Aktif">Aktif</option>
                    <option value="Alumni">Alumni</option>
                    <option value="Cuti">Cuti</option>
                  </select>
                </div>
              </div>
            </div>
          )}
        </MemberIosModal>

        {/* Quick Modal: Tambah Anggota (Unified iOS Sheet Component) */}
        <MemberIosModal
          isOpen={isAddAnggotaOpen}
          onClose={() => setIsAddAnggotaOpen(false)}
          eyebrow={activeOrgName}
          title="Tambah Anggota Baru"
          icon={<UserPlus className="w-5 h-5" />}
          asForm
          onSubmit={handleSubmitQuickAnggota}
          footer={
            <>
              <button
                type="button"
                onClick={() => setIsAddAnggotaOpen(false)}
                className="mref-pill px-4 py-2 rounded-full text-xs font-bold cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                className="mref-crimson-btn inline-flex items-center gap-1.5 px-5 py-2 rounded-full text-xs font-bold cursor-pointer"
              >
                <UserPlus className="w-3.5 h-3.5" />
                <span>Simpan Anggota</span>
              </button>
            </>
          }
        >
          <div className="space-y-3.5">
            <div>
              <label className="block text-xs font-bold mref-ink-secondary mb-1">
                Nama Lengkap *
              </label>
              <input
                type="text"
                required
                value={anNama}
                onChange={(e) => setAnNama(e.target.value)}
                placeholder="Nama lengkap sesuai KTA"
                className="mref-input w-full px-4 py-2.5 rounded-[20px] text-sm"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold mref-ink-secondary mb-1">NTA</label>
                <input
                  type="text"
                  value={anNta}
                  onChange={(e) => setAnNta(e.target.value)}
                  placeholder="09.01.xxx.xxxxxx"
                  className="mref-input w-full px-3.5 py-2.5 rounded-[20px] text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold mref-ink-secondary mb-1">
                  Putra / Putri
                </label>
                <select
                  value={anGender}
                  onChange={(e) => setAnGender(e.target.value as 'Pa' | 'Pi')}
                  className="mref-input w-full px-3.5 py-2.5 rounded-[20px] text-sm"
                >
                  <option value="Pa">Putra (Pa)</option>
                  <option value="Pi">Putri (Pi)</option>
                </select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold mref-ink-secondary mb-1">Golongan</label>
                <select
                  value={anGolongan}
                  onChange={(e) => setAnGolongan(e.target.value as Anggota['golongan'])}
                  className="mref-input w-full px-3.5 py-2.5 rounded-[20px] text-sm"
                >
                  <option value="Siaga">Siaga</option>
                  <option value="Penggalang">Penggalang</option>
                  <option value="Penegak">Penegak</option>
                  <option value="Pandega">Pandega</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold mref-ink-secondary mb-1">
                  Tingkatan SKU
                </label>
                <select
                  value={anTingkatan}
                  onChange={(e) => setAnTingkatan(e.target.value as Anggota['tingkatan'])}
                  className="mref-input w-full px-3.5 py-2.5 rounded-[20px] text-sm"
                >
                  <option value="Calon">Calon</option>
                  <option value="Bantara">Bantara</option>
                  <option value="Laksana">Laksana</option>
                  <option value="Garuda">Garuda</option>
                  <option value="-">-</option>
                </select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold mref-ink-secondary mb-1">
                  No. Telepon / WA
                </label>
                <input
                  type="tel"
                  value={anTelepon}
                  onChange={(e) => setAnTelepon(e.target.value)}
                  placeholder="08xxxxxxxxxx"
                  className="mref-input w-full px-3.5 py-2.5 rounded-[20px] text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold mref-ink-secondary mb-1">Status</label>
                <select
                  value={anStatus}
                  onChange={(e) => setAnStatus(e.target.value as Anggota['status'])}
                  className="mref-input w-full px-3.5 py-2.5 rounded-[20px] text-sm"
                >
                  <option value="Aktif">Aktif</option>
                  <option value="Alumni">Alumni</option>
                  <option value="Cuti">Cuti</option>
                </select>
              </div>
            </div>
          </div>
        </MemberIosModal>

        {/* Modal Buku Tamu Pembina / Tamu Undangan */}
        {onAddTamuAgenda && selectedAgendaDetail && (
          <MemberIosModal
            isOpen={tamuAgendaModalOpen}
            onClose={() => setTamuAgendaModalOpen(false)}
            eyebrow={selectedAgendaDetail.nama}
            title="Buku Tamu Pembina / Tamu"
            icon={<UserPlus className="w-5 h-5" />}
            asForm
            onSubmit={(e) => {
              e.preventDefault();
              if (!tamuNama.trim()) {
                onNotify('Nama tamu/pembina wajib diisi.', 'error');
                return;
              }
              onAddTamuAgenda({
                nama: tamuNama.trim(),
                nta: tamuNta.trim() || undefined,
                acara: selectedAgendaDetail.nama,
                kategoriPeserta: tamuKategori,
                jabatanTamu: tamuJabatan.trim() || undefined,
                instansiTamu: tamuInstansi.trim() || undefined,
                sessionName: tamuSesi.trim() || undefined,
              });
              setTamuAgendaModalOpen(false);
            }}
            footer={
              <>
                <button
                  type="button"
                  onClick={() => setTamuAgendaModalOpen(false)}
                  className="mref-pill px-4 py-2 rounded-full text-xs font-bold cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="mref-crimson-btn px-5 py-2 rounded-full text-xs font-bold cursor-pointer"
                >
                  Catat Hadir
                </button>
              </>
            }
          >
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold mref-ink-secondary mb-1">
                    Kategori
                  </label>
                  <select
                    value={tamuKategori}
                    onChange={(e) => setTamuKategori(e.target.value as 'Pembina' | 'Tamu')}
                    className="mref-input w-full px-3 py-2 rounded-[20px] text-xs font-bold"
                  >
                    <option value="Pembina">Pembina / Pelatih</option>
                    <option value="Tamu">Tamu Undangan</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold mref-ink-secondary mb-1">
                    NTA (Opsional)
                  </label>
                  <input
                    type="text"
                    value={tamuNta}
                    onChange={(e) => setTamuNta(e.target.value)}
                    placeholder="Opsional"
                    className="mref-input w-full px-3 py-2 rounded-[20px] text-xs"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold mref-ink-secondary mb-1">
                  Nama Pembina / Tamu *
                </label>
                <input
                  type="text"
                  required
                  value={tamuNama}
                  onChange={(e) => setTamuNama(e.target.value)}
                  placeholder="Nama lengkap"
                  className="mref-input w-full px-3.5 py-2 rounded-[20px] text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold mref-ink-secondary mb-1">
                    Jabatan
                  </label>
                  <input
                    type="text"
                    value={tamuJabatan}
                    onChange={(e) => setTamuJabatan(e.target.value)}
                    placeholder="Pembina / Kwarran"
                    className="mref-input w-full px-3 py-2 rounded-[20px] text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold mref-ink-secondary mb-1">
                    Asal Pangkalan / Instansi
                  </label>
                  <input
                    type="text"
                    value={tamuInstansi}
                    onChange={(e) => setTamuInstansi(e.target.value)}
                    placeholder="Pangkalan asal"
                    className="mref-input w-full px-3 py-2 rounded-[20px] text-xs"
                  />
                </div>
              </div>
              {(selectedAgendaDetail.sesiDaftar || []).length > 0 && (
                <div>
                  <label className="block text-xs font-bold mref-ink-secondary mb-1">
                    Sesi Kehadiran
                  </label>
                  <select
                    value={tamuSesi}
                    onChange={(e) => setTamuSesi(e.target.value)}
                    className="mref-input w-full px-3 py-2 rounded-[20px] text-xs font-bold"
                  >
                    {(selectedAgendaDetail.sesiDaftar || []).map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>
          </MemberIosModal>
        )}

        <OfficialReportModal
          isOpen={reportModalOpen}
          initialTemplate="periodik"
          orgFilter={activeOrgName}
          data={data}
          onClose={() => setReportModalOpen(false)}
          onNotify={onNotify}
        />
      </div>
    </MotionConfig>
  );
};
