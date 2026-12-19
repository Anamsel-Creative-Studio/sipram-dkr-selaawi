import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { motion } from 'framer-motion';
import { collection, onSnapshot } from 'firebase/firestore';
import {
  Activity,
  ArrowLeft,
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
  ExternalLink,
  Eye,
  EyeOff,
  Flame,
  Gift,
  History,
  IdCard,
  KeyRound,
  MapPin,
  Medal,
  Megaphone,
  Move,
  Newspaper,
  Pencil,
  Plus,
  Printer,
  QrCode,
  Search,
  Settings,
  Smartphone,
  Star,
  Trash2,
  Trophy,
  Upload,
  User,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { INITIAL_SEED_DATA } from '../../data/seedData';
import { db, FIRESTORE_COLLECTIONS } from '../../lib/firebase';
import {
  AccountType,
  Agenda,
  Anggota,
  BeritaItem,
  BeritaKategori,
  GenderCode,
  KtaFotoAdjust,
  MemberAccountProfile,
  PengaturanAgenda,
  SipramukaData,
  SubmenuId,
  UserPermissions,
} from '../../types/sipramuka';
import {
  ACTIVITY_POINT_RULES,
  awardAdminMemberBonus,
  buildMemberLeaderboard,
  MemberLeaderboardEntry,
} from '../../utils/activityPoints';
import { todayISODate } from '../../utils/exportUtils';
import { compressImageDataUrlForFirestore } from '../../utils/firestoreSync';
import { downloadKartuAnggotaPng } from '../../utils/ktaDownload';
import { buildKtaQrUrl } from '../../utils/ktaQrUtils';
import { deleteMemberAccount, saveMemberAccount } from '../../utils/memberAuthSync';
import { KartuAnggotaVirtual } from '../KartuAnggotaVirtual';
import { KtaPhotoEditorPanel } from '../KtaPhotoEditorPanel';
import { Modal } from '../Modal';
import { RamyaLogo } from '../RamyaLogo';

export type ProfileSubView = 'menu' | 'data-anggota' | 'kta' | 'pengaturan';

interface KelolaAplikasiViewProps {
  activeSubmenu: SubmenuId;
  data: SipramukaData;
  focusedAgendaId?: number | null;
  onClearFocusedAgenda?: () => void;
  permissions: UserPermissions;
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
  onSelectSubmenu: (submenuId: SubmenuId) => void;
  onAddBerita: (payload: Omit<BeritaItem, 'id'>) => void;
  onUpdateBerita: (id: number, updates: Partial<BeritaItem>) => void;
  onDeleteBerita: (id: number) => void;
  onUpdateAgenda: (id: number, updates: Partial<Agenda>) => void;
  onUpdateAnggota: (id: number, updates: Partial<Anggota>) => void;
  onUpdatePengaturan: (updates: Partial<PengaturanAgenda>) => void;
  onPreviewQrScan?: (code: string) => void;
  onOpenMemberApp: (context?: {
    tab?: 'beranda' | 'agenda' | 'notifikasi' | 'profil';
    profileKey?: string;
    profileSubView?: ProfileSubView;
  }) => void;
  onNotify: (msg: string, type: 'success' | 'error' | 'info') => void;
}

type AppSubmenuTab =
  | 'berita-aplikasi'
  | 'agenda-aplikasi'
  | 'tambah-berita'
  | 'notifikasi-aplikasi'
  | 'leaderboard-aplikasi'
  | 'profil-aplikasi';

const modalInputClass =
  'w-full px-3.5 py-2.5 rounded-xl border border-[#4E2231] bg-[#16070C] text-[#FAF2F5] placeholder:text-[#9C7683] text-sm focus:outline-none focus:border-[#800020] transition-colors';

const DEFAULT_COVER_OPTIONS = [
  {
    label: 'Perkemahan & Tenda',
    url: '/src/assets/images/berita_perkemahan_pramuka_1797616443205.jpg',
  },
  {
    label: 'Musyawarah & Rapat DKR',
    url: '/src/assets/images/berita_musyawarah_dkr_1797616444402.jpg',
  },
  {
    label: 'Bakti Sosial & Lingkungan',
    url: '/src/assets/images/berita_bakti_sosial_1797616444746.jpg',
  },
];

const KATEGORI_LIST: Array<'Semua' | BeritaKategori> = [
  'Semua',
  'Kegiatan',
  'Pengumuman',
  'Prestasi',
  'Bakti Sosial',
];

const AGENDA_STATUS_OPTIONS: Agenda['status'][] = [
  'Pendaftaran Dibuka',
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

const BULAN_ID = [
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

function formatGenderLabel(gender: GenderCode): string {
  return gender === 'Pa' ? 'Laki-laki' : 'Perempuan';
}

function formatIndonesianDate(value?: string): string {
  if (!value) return '-';
  const trimmed = value.trim();
  if (!trimmed) return '-';
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (match) {
    const year = match[1];
    const monthIdx = Number(match[2]) - 1;
    const day = Number(match[3]);
    if (monthIdx >= 0 && monthIdx < 12 && day >= 1 && day <= 31) {
      return `${day} ${BULAN_ID[monthIdx]} ${year}`;
    }
  }
  return trimmed;
}


const EditorialImage: React.FC<{
  src?: string;
  alt: string;
  className?: string;
  fallbackLabel?: string;
}> = ({ src, alt, className = 'w-full h-full object-cover', fallbackLabel }) => {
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
    <div className="w-full h-full flex flex-col items-center justify-center gap-1.5 bg-gradient-to-br from-[#800020]/25 via-[#4C0519]/20 to-transparent news-muted p-4 text-center">
      <Newspaper className="w-7 h-7 opacity-60" />
      {fallbackLabel && (
        <span className="text-[11px] font-medium line-clamp-1 opacity-75">{fallbackLabel}</span>
      )}
    </div>
  );
};

const MemberAvatarCell: React.FC<{ photoURL?: string; name: string; size?: 'sm' | 'md' }> = ({
  photoURL,
  name,
  size = 'md',
}) => {
  const [failed, setFailed] = useState(false);
  const dimClass = size === 'sm' ? 'w-8 h-8 text-[10px]' : 'w-11 h-11 text-xs';

  useEffect(() => {
    setFailed(false);
  }, [photoURL]);

  if (photoURL && !failed) {
    return (
      <img
        src={photoURL}
        alt={name}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className={`${dimClass} rounded-xl object-cover border news-hairline shrink-0`}
      />
    );
  }

  return (
    <div
      className={`${dimClass} rounded-xl news-accent-bg flex items-center justify-center font-bold shrink-0 shadow-sm`}
    >
      {getInitials(name)}
    </div>
  );
};

const SwitchToggle: React.FC<{
  checked: boolean;
  disabled?: boolean;
  onChange: (next: boolean) => void;
  ariaLabel: string;
}> = ({ checked, disabled, onChange, ariaLabel }) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    aria-label={ariaLabel}
    disabled={disabled}
    onClick={() => onChange(!checked)}
    className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 disabled:opacity-50 ${
      checked ? 'news-accent-bg' : 'bg-slate-400/35'
    }`}
  >
    <span
      className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-sm transition-transform duration-200 ${
        checked ? 'translate-x-6' : 'translate-x-1'
      }`}
    />
  </button>
);

export const KelolaAplikasiView: React.FC<KelolaAplikasiViewProps> = ({
  activeSubmenu,
  data,
  focusedAgendaId = null,
  onClearFocusedAgenda,
  permissions,
  authUser,
  onUpdateAuthAccount,
  onSelectSubmenu,
  onAddBerita,
  onUpdateBerita,
  onDeleteBerita,
  onUpdateAgenda,
  onUpdateAnggota,
  onUpdatePengaturan,
  onPreviewQrScan,
  onOpenMemberApp,
  onNotify,
}) => {
  const resolvedTab: AppSubmenuTab =
    activeSubmenu === 'agenda-aplikasi' ||
    activeSubmenu === 'tambah-berita' ||
    activeSubmenu === 'notifikasi-aplikasi' ||
    activeSubmenu === 'leaderboard-aplikasi' ||
    activeSubmenu === 'profil-aplikasi'
      ? activeSubmenu
      : 'berita-aplikasi';

  // === Berita State ===
  const [beritaSearch, setBeritaSearch] = useState('');
  const [beritaCategory, setBeritaCategory] = useState<'Semua' | BeritaKategori>('Semua');
  const [isBeritaFormOpen, setIsBeritaFormOpen] = useState(false);
  const [editingBeritaId, setEditingBeritaId] = useState<number | null>(null);
  const [judul, setJudul] = useState('');
  const [kategori, setKategori] = useState<BeritaKategori>('Kegiatan');
  const [ringkasan, setRingkasan] = useState('');
  const [isi, setIsi] = useState('');
  const [tanggal, setTanggal] = useState(todayISODate());
  const [penulis, setPenulis] = useState(data.pengaturanAgenda.namaAdmin || 'Tim Media DKR');
  const [gambar, setGambar] = useState(DEFAULT_COVER_OPTIONS[0].url);
  const [unggulan, setUnggulan] = useState(false);
  const [uploadingCover, setUploadingCover] = useState(false);
  const [confirmDeleteBerita, setConfirmDeleteBerita] = useState<BeritaItem | null>(null);

  // === Tambah Berita Form State (Dedicated Submenu) ===
  const [formJudul, setFormJudul] = useState('');
  const [formKategori, setFormKategori] = useState<BeritaKategori>('Kegiatan');
  const [formRingkasan, setFormRingkasan] = useState('');
  const [formIsi, setFormIsi] = useState('');
  const [formTanggal, setFormTanggal] = useState(todayISODate());
  const [formPenulis, setFormPenulis] = useState(data.pengaturanAgenda.namaAdmin || 'Tim Media DKR');
  const [formGambar, setFormGambar] = useState(DEFAULT_COVER_OPTIONS[0].url);
  const [formUnggulan, setFormUnggulan] = useState(false);
  const [formUploading, setFormUploading] = useState(false);

  // === Agenda State ===
  const [agendaSearch, setAgendaSearch] = useState('');
  const [agendaStatusFilter, setAgendaStatusFilter] = useState<'Semua' | Agenda['status']>('Semua');
  const [highlightedAgendaId, setHighlightedAgendaId] = useState<number | null>(null);
  const agendaCardRefs = useRef<Record<number, HTMLElement | null>>({});

  useEffect(() => {
    if (resolvedTab !== 'agenda-aplikasi' || !focusedAgendaId) return;
    setAgendaSearch('');
    setAgendaStatusFilter('Semua');
    setHighlightedAgendaId(focusedAgendaId);
    const scrollTimer = window.setTimeout(() => {
      const target = agendaCardRefs.current[focusedAgendaId];
      if (target) {
        target.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }, 120);
    const clearTimer = window.setTimeout(() => {
      setHighlightedAgendaId((curr) => (curr === focusedAgendaId ? null : curr));
      onClearFocusedAgenda?.();
    }, 3600);
    return () => {
      window.clearTimeout(scrollTimer);
      window.clearTimeout(clearTimer);
    };
  }, [resolvedTab, focusedAgendaId, onClearFocusedAgenda]);

  // === Notifikasi & Konfigurasi State ===
  const [appAktif, setAppAktif] = useState<boolean>(
    data.pengaturanAgenda.memberAppAktif !== false
  );
  const [agendaSelfReg, setAgendaSelfReg] = useState<boolean>(
    data.pengaturanAgenda.memberAgendaSelfRegister !== false
  );
  const [pengumumanText, setPengumumanText] = useState<string>(
    data.pengaturanAgenda.memberAppPengumuman ?? ''
  );

  // === Akun Google & Profil State ===
  const [memberAccounts, setMemberAccounts] = useState<MemberAccountProfile[]>([]);
  const [accountsLoading, setAccountsLoading] = useState(true);
  const [accountSearch, setAccountSearch] = useState('');
  const [editingAccount, setEditingAccount] = useState<MemberAccountProfile | null>(null);
  const [editNama, setEditNama] = useState('');
  const [editNta, setEditNta] = useState('');
  const [editGender, setEditGender] = useState<GenderCode>('Pa');
  const [editGolongan, setEditGolongan] = useState<'Siaga' | 'Penggalang' | 'Penegak' | 'Pandega'>(
    'Penegak'
  );
  const [editTingkatan, setEditTingkatan] = useState<
    'Calon' | 'Bantara' | 'Laksana' | 'Garuda' | '-'
  >('Calon');
  const [editAmbalan, setEditAmbalan] = useState('');
  const [editPangkalan, setEditPangkalan] = useState('');
  const [editTelepon, setEditTelepon] = useState('');
  const [savingAccountEdit, setSavingAccountEdit] = useState(false);
  const [confirmDeleteAccount, setConfirmDeleteAccount] = useState<MemberAccountProfile | null>(
    null
  );
  const [copiedUrl, setCopiedUrl] = useState(false);
  const qrContainerRef = useRef<HTMLDivElement | null>(null);

  // === Leaderboard & Poin Aktivitas State ===
  const [leaderboardSearch, setLeaderboardSearch] = useState('');
  const [leaderboardGolongan, setLeaderboardGolongan] = useState<
    'Semua' | 'Siaga' | 'Penggalang' | 'Penegak' | 'Pandega'
  >('Semua');
  const [leaderboardSort, setLeaderboardSort] = useState<
    'total' | 'app' | 'streak' | 'checkin'
  >('total');
  const [detailLeaderboardUid, setDetailLeaderboardUid] = useState<string | null>(null);
  const [bonusTargetEntry, setBonusTargetEntry] = useState<MemberLeaderboardEntry | null>(null);
  const [bonusPointsInput, setBonusPointsInput] = useState('25');
  const [bonusReasonInput, setBonusReasonInput] = useState('');
  const [savingBonusPoints, setSavingBonusPoints] = useState(false);

  // === Editorial UI State (Collapsible Rail Sections) ===
  const [railFavoritesOpen, setRailFavoritesOpen] = useState(true);
  const [railSectionsOpen, setRailSectionsOpen] = useState(true);

  // === Selected Profile View State (Menu: Profil Saya / KTA / Pengaturan) ===
  const [selectedProfileKey, setSelectedProfileKey] = useState<string>('');
  const [profileSubView, setProfileSubView] = useState<ProfileSubView>('menu');
  const [isEditingKtaPhoto, setIsEditingKtaPhoto] = useState(false);
  const [copiedNta, setCopiedNta] = useState(false);
  const [downloadingKta, setDownloadingKta] = useState(false);
  const [uploadingProfilePhoto, setUploadingProfilePhoto] = useState(false);
  const [settingsUsername, setSettingsUsername] = useState(authUser?.username ?? '');
  const [settingsCurrentPassword, setSettingsCurrentPassword] = useState('');
  const [settingsNewPassword, setSettingsNewPassword] = useState('');
  const [settingsConfirmPassword, setSettingsConfirmPassword] = useState('');
  const [showSettingsPasswords, setShowSettingsPasswords] = useState(false);
  const [savingAuthSettings, setSavingAuthSettings] = useState(false);
  const ktaCardRef = useRef<HTMLDivElement | null>(null);
  const profileTopRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setSettingsUsername(authUser?.username ?? '');
  }, [authUser?.username]);

  useEffect(() => {
    if (resolvedTab !== 'profil-aplikasi' || profileSubView === 'menu') return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !document.querySelector('.modal-portal-overlay')) {
        setIsEditingKtaPhoto(false);
        setProfileSubView('menu');
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [resolvedTab, profileSubView]);

  useEffect(() => {
    setAppAktif(data.pengaturanAgenda.memberAppAktif !== false);
    setAgendaSelfReg(data.pengaturanAgenda.memberAgendaSelfRegister !== false);
    setPengumumanText(data.pengaturanAgenda.memberAppPengumuman ?? '');
  }, [
    data.pengaturanAgenda.memberAppAktif,
    data.pengaturanAgenda.memberAgendaSelfRegister,
    data.pengaturanAgenda.memberAppPengumuman,
  ]);

  // Real-time subscription to registered Google member accounts
  useEffect(() => {
    setAccountsLoading(true);
    const unsub = onSnapshot(
      collection(db, FIRESTORE_COLLECTIONS.memberAccounts),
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
  }, []);

  const isUsingFallbackBerita = data.berita.length === 0;
  const allBeritaSource = useMemo(() => {
    const source = data.berita.length > 0 ? data.berita : INITIAL_SEED_DATA.berita;
    return [...source].sort((a, b) => {
      if (Boolean(a.unggulan) !== Boolean(b.unggulan)) {
        return a.unggulan ? -1 : 1;
      }
      return b.tanggal.localeCompare(a.tanggal) || b.id - a.id;
    });
  }, [data.berita]);

  const effectiveBerita = useMemo(() => {
    const q = beritaSearch.trim().toLowerCase();
    return allBeritaSource.filter((item) => {
      const catOk = beritaCategory === 'Semua' || item.kategori === beritaCategory;
      const textOk =
        !q ||
        item.judul.toLowerCase().includes(q) ||
        item.ringkasan.toLowerCase().includes(q) ||
        item.penulis.toLowerCase().includes(q);
      return catOk && textOk;
    });
  }, [allBeritaSource, beritaCategory, beritaSearch]);

  const heroBerita = effectiveBerita[0] ?? null;
  const secondaryBerita = effectiveBerita.slice(1);

  const kategoriCounts = useMemo(() => {
    const counts: Record<BeritaKategori, number> = {
      Kegiatan: 0,
      Pengumuman: 0,
      Prestasi: 0,
      'Bakti Sosial': 0,
    };
    for (const item of allBeritaSource) {
      counts[item.kategori] = (counts[item.kategori] || 0) + 1;
    }
    return counts;
  }, [allBeritaSource]);

  const pengumumanFeed = useMemo(
    () => allBeritaSource.filter((item) => item.kategori === 'Pengumuman'),
    [allBeritaSource]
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

  const filteredAccounts = useMemo(() => {
    const q = accountSearch.trim().toLowerCase();
    if (!q) return memberAccounts;
    return memberAccounts.filter(
      (acc) =>
        acc.nama.toLowerCase().includes(q) ||
        acc.email.toLowerCase().includes(q) ||
        (acc.nta || '').toLowerCase().includes(q) ||
        acc.ambalan.toLowerCase().includes(q) ||
        (acc.pangkalan || '').toLowerCase().includes(q)
    );
  }, [memberAccounts, accountSearch]);

  const leaderboardEntries = useMemo(
    () => buildMemberLeaderboard(memberAccounts, data),
    [memberAccounts, data]
  );

  const leaderboardByUid = useMemo(() => {
    const map = new Map<string, MemberLeaderboardEntry>();
    for (const entry of leaderboardEntries) {
      map.set(entry.uid, entry);
    }
    return map;
  }, [leaderboardEntries]);

  const filteredLeaderboard = useMemo(() => {
    const q = leaderboardSearch.trim().toLowerCase();
    const list = leaderboardEntries.filter((entry) => {
      const golOk =
        leaderboardGolongan === 'Semua' || entry.account.golongan === leaderboardGolongan;
      const textOk =
        !q ||
        entry.account.nama.toLowerCase().includes(q) ||
        (entry.account.nta || '').toLowerCase().includes(q) ||
        entry.account.ambalan.toLowerCase().includes(q) ||
        (entry.account.pangkalan || '').toLowerCase().includes(q) ||
        entry.account.email.toLowerCase().includes(q);
      return golOk && textOk;
    });

    if (leaderboardSort === 'total') return list;

    return [...list].sort((a, b) => {
      if (leaderboardSort === 'app') {
        return b.appPoints - a.appPoints || b.totalPoints - a.totalPoints;
      }
      if (leaderboardSort === 'streak') {
        return b.streak - a.streak || b.totalPoints - a.totalPoints;
      }
      return b.checkInCount - a.checkInCount || b.totalPoints - a.totalPoints;
    });
  }, [leaderboardEntries, leaderboardSearch, leaderboardGolongan, leaderboardSort]);

  const leaderboardSummary = useMemo(() => {
    const count = leaderboardEntries.length;
    const sumPoints = leaderboardEntries.reduce((acc, item) => acc + item.totalPoints, 0);
    const avgPoints = count > 0 ? Math.round(sumPoints / count) : 0;
    const topEntry = leaderboardEntries[0] ?? null;
    return { count, sumPoints, avgPoints, topEntry };
  }, [leaderboardEntries]);

  const selectedDetailEntry = useMemo(
    () => (detailLeaderboardUid ? leaderboardByUid.get(detailLeaderboardUid) ?? null : null),
    [detailLeaderboardUid, leaderboardByUid]
  );

  const organisasiOptions = useMemo(() => {
    const names = data.organisasi
      .map((o) => o.nama.trim())
      .filter((val, idx, arr) => Boolean(val) && arr.indexOf(val) === idx);
    return names.length > 0
      ? names
      : ['Ambalan Pangeran Diponegoro', 'Ambalan Cut Nyak Dien', 'Dewan Kerja Ranting'];
  }, [data.organisasi]);

  const memberAppUrl =
    typeof window !== 'undefined' ? `${window.location.origin}/?app=anggota` : '/?app=anggota';

  const profilePickerOptions = useMemo(() => {
    const options: Array<{ key: string; label: string; sublabel: string }> = [];
    for (const acc of memberAccounts) {
      options.push({
        key: `acc:${acc.uid}`,
        label: acc.nama,
        sublabel: acc.nta ? `${acc.nta} · Akun Google` : `Akun Google · ${acc.email}`,
      });
    }
    const linkedAnggotaIds = new Set(
      memberAccounts.map((acc) => acc.anggotaId).filter((id): id is number => typeof id === 'number')
    );
    const linkedNtas = new Set(
      memberAccounts
        .map((acc) => (acc.nta || '').trim().toLowerCase())
        .filter(Boolean)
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

  const resolvedProfileSelection = useMemo(() => {
    let activeKey = selectedProfileKey;
    if (!activeKey || !profilePickerOptions.some((opt) => opt.key === activeKey)) {
      activeKey = profilePickerOptions[0]?.key || '';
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

    const displayAnggota: Anggota | null = anggotaRecord
      ? {
          ...anggotaRecord,
          foto: anggotaRecord.foto || account?.photoURL,
          email: anggotaRecord.email || account?.email,
          noTelepon: anggotaRecord.noTelepon || account?.noTelepon,
          alamatLengkap: anggotaRecord.alamatLengkap || account?.alamatLengkap,
        }
      : account
        ? {
            id: account.anggotaId ?? -1,
            nta: account.nta || '-',
            nama: account.nama,
            gender: account.gender || 'Pa',
            golongan: account.golongan || 'Penegak',
            tingkatan: account.tingkatan || 'Calon',
            ambalan: account.ambalan || data.pengaturanAgenda.namaGugusDepan,
            pangkalan: account.pangkalan,
            status: 'Aktif',
            noTelepon: account.noTelepon,
            email: account.email,
            alamatLengkap: account.alamatLengkap,
            foto: account.photoURL,
          }
        : null;

    return {
      activeKey,
      account,
      anggotaRecord,
      displayAnggota,
    };
  }, [selectedProfileKey, profilePickerOptions, memberAccounts, data.anggota, data.pengaturanAgenda.namaGugusDepan]);

  const handleUpdateSelectedKtaPhotoAdjust = (next: KtaFotoAdjust) => {
    const rec = resolvedProfileSelection.anggotaRecord;
    if (!rec) return;
    onUpdateAnggota(rec.id, { ktaFotoAdjust: next });
  };

  const selectProfileAndScroll = (key: string) => {
    setSelectedProfileKey(key);
    setIsEditingKtaPhoto(false);
    setCopiedNta(false);
    onSelectSubmenu('profil-aplikasi');
    window.setTimeout(() => {
      profileTopRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 40);
  };

  const openCreateBerita = (presetKategori: BeritaKategori = 'Kegiatan') => {
    setEditingBeritaId(null);
    setJudul('');
    setKategori(presetKategori);
    setRingkasan('');
    setIsi('');
    setTanggal(todayISODate());
    setPenulis(data.pengaturanAgenda.namaAdmin || 'Tim Media DKR');
    setGambar(DEFAULT_COVER_OPTIONS[0].url);
    setUnggulan(false);
    setIsBeritaFormOpen(true);
  };

  const openEditBerita = (item: BeritaItem) => {
    setEditingBeritaId(item.id);
    setJudul(item.judul);
    setKategori(item.kategori);
    setRingkasan(item.ringkasan);
    setIsi(item.isi);
    setTanggal(item.tanggal);
    setPenulis(item.penulis);
    setGambar(item.gambar || DEFAULT_COVER_OPTIONS[0].url);
    setUnggulan(Boolean(item.unggulan));
    setIsBeritaFormOpen(true);
  };

  const handleCoverUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      onNotify('Pilih file gambar (JPG/PNG/WebP).', 'error');
      return;
    }
    setUploadingCover(true);
    try {
      const reader = new FileReader();
      const rawDataUrl = await new Promise<string>((resolve, reject) => {
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('Gagal membaca file'));
        reader.readAsDataURL(file);
      });
      const compressed = await compressImageDataUrlForFirestore(rawDataUrl);
      setGambar(compressed);
      onNotify('Foto sampul berita siap digunakan.', 'success');
    } catch {
      onNotify('Gagal memproses gambar sampul.', 'error');
    } finally {
      setUploadingCover(false);
      e.target.value = '';
    }
  };

  const handleSubmitBerita = (e: React.FormEvent) => {
    e.preventDefault();
    if (!judul.trim() || !ringkasan.trim() || !isi.trim()) {
      onNotify('Judul, ringkasan, dan isi berita wajib diisi.', 'error');
      return;
    }

    const payload: Omit<BeritaItem, 'id'> = {
      judul: judul.trim(),
      kategori,
      ringkasan: ringkasan.trim(),
      isi: isi.trim(),
      tanggal: tanggal || todayISODate(),
      penulis: penulis.trim() || 'Tim Media DKR',
      gambar: gambar.trim() || DEFAULT_COVER_OPTIONS[0].url,
      unggulan,
    };

    if (editingBeritaId !== null && !isUsingFallbackBerita) {
      onUpdateBerita(editingBeritaId, payload);
    } else {
      onAddBerita(payload);
    }
    setIsBeritaFormOpen(false);
    setEditingBeritaId(null);
  };

  const handleFormCoverUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      onNotify('Pilih file gambar (JPG/PNG/WebP).', 'error');
      return;
    }
    setFormUploading(true);
    try {
      const reader = new FileReader();
      const rawDataUrl = await new Promise<string>((resolve, reject) => {
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('Gagal membaca file'));
        reader.readAsDataURL(file);
      });
      const compressed = await compressImageDataUrlForFirestore(rawDataUrl);
      setFormGambar(compressed);
      onNotify('Foto sampul berita berhasil diunggah.', 'success');
    } catch {
      onNotify('Gagal memproses gambar sampul.', 'error');
    } finally {
      setFormUploading(false);
      e.target.value = '';
    }
  };

  const handleStandaloneSubmitBerita = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formJudul.trim() || !formRingkasan.trim() || !formIsi.trim()) {
      onNotify('Judul, ringkasan, dan isi berita wajib diisi.', 'error');
      return;
    }
    if (!permissions.canCreate) {
      onNotify('Akun Anda tidak memiliki izin untuk menambah berita.', 'error');
      return;
    }

    onAddBerita({
      judul: formJudul.trim(),
      kategori: formKategori,
      ringkasan: formRingkasan.trim(),
      isi: formIsi.trim(),
      tanggal: formTanggal || todayISODate(),
      penulis: formPenulis.trim() || 'Tim Media DKR',
      gambar: formGambar.trim() || DEFAULT_COVER_OPTIONS[0].url,
      unggulan: formUnggulan,
    });

    onNotify('Berita baru berhasil dipublikasikan ke Aplikasi Anggota!', 'success');
    setFormJudul('');
    setFormRingkasan('');
    setFormIsi('');
    setFormUnggulan(false);
    onSelectSubmenu('berita-aplikasi');
  };

  const handlePublishSeedNewsToCloud = () => {
    if (!permissions.canCreate) {
      onNotify('Akun Anda tidak memiliki izin menambah berita.', 'error');
      return;
    }
    INITIAL_SEED_DATA.berita.forEach((b) => {
      onAddBerita({
        judul: b.judul,
        kategori: b.kategori,
        ringkasan: b.ringkasan,
        isi: b.isi,
        tanggal: b.tanggal,
        penulis: b.penulis,
        gambar: b.gambar,
        unggulan: b.unggulan,
      });
    });
  };

  const openEditAccount = (acc: MemberAccountProfile) => {
    setEditingAccount(acc);
    setEditNama(acc.nama);
    setEditNta(acc.nta || '');
    setEditGender(acc.gender || 'Pa');
    setEditGolongan(acc.golongan || 'Penegak');
    setEditTingkatan(acc.tingkatan || 'Calon');
    setEditAmbalan(acc.ambalan || organisasiOptions[0]);
    setEditPangkalan(acc.pangkalan || data.pengaturanAgenda.namaGugusDepan);
    setEditTelepon(acc.noTelepon || '');
  };

  const handleSaveAccountEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingAccount) return;
    if (!permissions.canEdit) {
      onNotify('Akun Anda tidak memiliki izin mengubah profil anggota.', 'error');
      return;
    }

    setSavingAccountEdit(true);
    try {
      const updatedProfile: MemberAccountProfile = {
        ...editingAccount,
        nama: editNama.trim() || editingAccount.nama,
        nta: editNta.trim() || undefined,
        gender: editGender,
        golongan: editGolongan,
        tingkatan: editTingkatan,
        ambalan: editAmbalan.trim() || editingAccount.ambalan,
        pangkalan: editPangkalan.trim() || undefined,
        noTelepon: editTelepon.trim() || undefined,
        updatedAt: new Date().toISOString(),
      };

      await saveMemberAccount(updatedProfile);
      if (editingAccount.anggotaId) {
        onUpdateAnggota(editingAccount.anggotaId, {
          nama: updatedProfile.nama,
          ...(updatedProfile.nta ? { nta: updatedProfile.nta } : {}),
          gender: updatedProfile.gender,
          golongan: updatedProfile.golongan,
          tingkatan: updatedProfile.tingkatan,
          ambalan: updatedProfile.ambalan,
          pangkalan: updatedProfile.pangkalan,
          noTelepon: updatedProfile.noTelepon,
        });
      }
      onNotify(`Data akun anggota ${updatedProfile.nama} diperbarui.`, 'success');
      setEditingAccount(null);
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'Gagal memperbarui akun anggota.',
        'error'
      );
    } finally {
      setSavingAccountEdit(false);
    }
  };

  const handleDeleteAccount = async () => {
    if (!confirmDeleteAccount) return;
    try {
      await deleteMemberAccount(confirmDeleteAccount.uid);
      onNotify(`Akun Google ${confirmDeleteAccount.email} dihapus dari Aplikasi Anggota.`, 'info');
      setConfirmDeleteAccount(null);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Gagal menghapus akun anggota.', 'error');
    }
  };

  const handleCopyUrl = async () => {
    try {
      await navigator.clipboard.writeText(memberAppUrl);
      setCopiedUrl(true);
      onNotify('Tautan Aplikasi Anggota disalin ke clipboard.', 'success');
      window.setTimeout(() => setCopiedUrl(false), 2000);
    } catch {
      onNotify('Gagal menyalin tautan.', 'error');
    }
  };

  const handleDownloadAppQr = () => {
    const svg = qrContainerRef.current?.querySelector('svg');
    if (!svg) return;
    const svgData = new XMLSerializer().serializeToString(svg);
    const svgBlob = new Blob([svgData], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(svgBlob);
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = 640;
      canvas.height = 740;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        URL.revokeObjectURL(url);
        return;
      }
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 70, 50, 500, 500);
      ctx.fillStyle = '#111827';
      ctx.font = 'bold 26px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('Aplikasi Anggota SIPRAM', canvas.width / 2, 608);
      ctx.fillStyle = '#6B7280';
      ctx.font = '18px system-ui, sans-serif';
      ctx.fillText(
        data.pengaturanAgenda.namaGugusDepan || 'Pindai untuk Daftar dengan Google',
        canvas.width / 2,
        646
      );
      const pngUrl = canvas.toDataURL('image/png');
      const link = document.createElement('a');
      link.href = pngUrl;
      link.download = 'QR-Aplikasi-Anggota-SIPRAM.png';
      link.click();
      URL.revokeObjectURL(url);
      onNotify('QR Code Aplikasi Anggota berhasil diunduh.', 'success');
    };
    img.src = url;
  };

  const handleSaveNotifikasi = (e: React.FormEvent) => {
    e.preventDefault();
    if (!permissions.canEdit) {
      onNotify('Akun Anda tidak memiliki izin mengubah notifikasi aplikasi.', 'error');
      return;
    }
    onUpdatePengaturan({
      memberAppAktif: appAktif,
      memberAppPengumuman: pengumumanText.trim(),
    });
  };

  const handleToggleSelfRegister = (nextValue: boolean) => {
    if (!permissions.canEdit) {
      onNotify('Akun Anda tidak memiliki izin mengubah pengaturan agenda aplikasi.', 'error');
      return;
    }
    setAgendaSelfReg(nextValue);
    onUpdatePengaturan({ memberAgendaSelfRegister: nextValue });
  };

  const handleToggleAppAktif = (nextValue: boolean) => {
    if (!permissions.canEdit) {
      onNotify('Akun Anda tidak memiliki izin mengubah status aplikasi.', 'error');
      return;
    }
    setAppAktif(nextValue);
    onUpdatePengaturan({ memberAppAktif: nextValue });
  };

  const openBonusModal = (entry: MemberLeaderboardEntry) => {
    setBonusTargetEntry(entry);
    setBonusPointsInput('25');
    setBonusReasonInput('');
  };

  const handleSubmitBonusPoints = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bonusTargetEntry) return;
    if (!permissions.canEdit) {
      onNotify('Akun Anda tidak memiliki izin mengelola poin aktivitas anggota.', 'error');
      return;
    }
    const parsed = Number(bonusPointsInput);
    if (!Number.isFinite(parsed) || Math.round(parsed) === 0) {
      onNotify('Masukkan jumlah poin selain 0 (misal 10, 25, atau -10).', 'error');
      return;
    }
    const cleanDelta = Math.round(parsed);
    setSavingBonusPoints(true);
    try {
      const updated = await awardAdminMemberBonus(
        bonusTargetEntry.account,
        cleanDelta,
        bonusReasonInput || 'Apresiasi keaktifan anggota',
        authUser?.username || data.pengaturanAgenda.namaAdmin
      );
      setMemberAccounts((prev) =>
        prev.map((acc) => (acc.uid === updated.uid ? updated : acc))
      );
      onNotify(
        `${cleanDelta > 0 ? '+' : ''}${cleanDelta} poin aktivitas disimpan untuk ${bonusTargetEntry.account.nama}.`,
        'success'
      );
      setBonusTargetEntry(null);
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'Gagal menyimpan poin aktivitas ke Firestore.',
        'error'
      );
    } finally {
      setSavingBonusPoints(false);
    }
  };

  const navItems: Array<{
    id: AppSubmenuTab;
    label: string;
    shortLabel: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: 'berita-aplikasi', label: 'Berita', shortLabel: 'Berita', icon: Newspaper },
    { id: 'agenda-aplikasi', label: 'Agenda', shortLabel: 'Agenda', icon: CalendarDays },
    { id: 'tambah-berita', label: 'Tambah Berita', shortLabel: 'Tambah', icon: Plus },
    { id: 'notifikasi-aplikasi', label: 'Notifikasi', shortLabel: 'Notif', icon: Bell },
    { id: 'leaderboard-aplikasi', label: 'Leaderboard', shortLabel: 'Peringkat', icon: Trophy },
    { id: 'profil-aplikasi', label: 'Profil & Akun', shortLabel: 'Profil', icon: User },
  ];

  const activeSearchValue =
    resolvedTab === 'agenda-aplikasi'
      ? agendaSearch
      : resolvedTab === 'leaderboard-aplikasi'
        ? leaderboardSearch
        : resolvedTab === 'profil-aplikasi'
          ? accountSearch
          : beritaSearch;

  const activeSearchPlaceholder =
    resolvedTab === 'agenda-aplikasi'
      ? 'Cari nama agenda atau lokasi...'
      : resolvedTab === 'leaderboard-aplikasi'
        ? 'Cari nama anggota, NTA, atau ambalan...'
        : resolvedTab === 'profil-aplikasi'
          ? 'Cari nama, email Google, NTA...'
          : 'Cari judul berita atau penulis...';

  const handleActiveSearchChange = (value: string) => {
    if (resolvedTab === 'agenda-aplikasi') {
      setAgendaSearch(value);
    } else if (resolvedTab === 'leaderboard-aplikasi') {
      setLeaderboardSearch(value);
    } else if (resolvedTab === 'profil-aplikasi') {
      setAccountSearch(value);
    } else {
      setBeritaSearch(value);
      if (resolvedTab !== 'berita-aplikasi') {
        onSelectSubmenu('berita-aplikasi');
      }
    }
  };

  const handleOpenPreview = () => {
    const mappedTab: 'beranda' | 'agenda' | 'notifikasi' | 'profil' =
      resolvedTab === 'agenda-aplikasi'
        ? 'agenda'
        : resolvedTab === 'notifikasi-aplikasi'
          ? 'notifikasi'
          : resolvedTab === 'profil-aplikasi' || resolvedTab === 'leaderboard-aplikasi'
            ? 'profil'
            : 'beranda';
    onOpenMemberApp({
      tab: mappedTab,
      profileKey: resolvedProfileSelection.activeKey || selectedProfileKey || undefined,
      profileSubView:
        resolvedTab === 'leaderboard-aplikasi'
          ? 'menu'
          : resolvedTab === 'profil-aplikasi'
            ? profileSubView
            : 'menu',
    });
  };

  const mastheadMeta: Record<AppSubmenuTab, { actionLabel: string; onAction: () => void }> = {
    'berita-aplikasi': {
      actionLabel: 'Pratinjau',
      onAction: handleOpenPreview,
    },
    'agenda-aplikasi': {
      actionLabel: 'Pratinjau',
      onAction: handleOpenPreview,
    },
    'tambah-berita': {
      actionLabel: 'Daftar Berita',
      onAction: () => onSelectSubmenu('berita-aplikasi'),
    },
    'notifikasi-aplikasi': {
      actionLabel: 'Pratinjau',
      onAction: handleOpenPreview,
    },
    'leaderboard-aplikasi': {
      actionLabel: 'Pratinjau',
      onAction: handleOpenPreview,
    },
    'profil-aplikasi': {
      actionLabel: 'Pratinjau',
      onAction: handleOpenPreview,
    },
  };

  const currentMasthead = mastheadMeta[resolvedTab];

  return (
    <div className="news-editorial relative pb-24 lg:pb-6 space-y-5">
      {/* Desktop: Submenu Horizontal di Atas Tampilan Kelola Aplikasi (Ikon + Nama) */}
      <div className="hidden lg:block no-print">
        <nav
          role="tablist"
          aria-orientation="horizontal"
          aria-label="Navigasi Kelola Aplikasi"
          className="news-card rounded-xl p-1.5 inline-flex flex-wrap items-center gap-1"
        >
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = resolvedTab === item.id;
            return (
              <motion.button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={active}
                aria-current={active ? 'page' : undefined}
                whileTap={{ scale: 0.96 }}
                transition={{ type: 'spring', stiffness: 460, damping: 32, mass: 0.78 }}
                onClick={() => onSelectSubmenu(item.id)}
                className={`relative inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-[13px] font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  active
                    ? 'news-nav-btn-active text-white'
                    : 'news-ink-secondary hover:news-ink hover:bg-slate-500/10'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="kelola-top-pill"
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
                <span className="relative z-10">{item.label}</span>
              </motion.button>
            );
          })}
        </nav>
      </div>

      {/* Main Responsive Grid: Single-column Mobile, Fluid Tablet, Asymmetric Editorial Desktop */}
      <div className="kelola-mobile-zoom grid grid-cols-1 lg:grid-cols-12 gap-6 xl:gap-8 items-start">
        {/* PRIMARY EDITORIAL COLUMN */}
        <div className="lg:col-span-8 min-w-0 space-y-5">
          {/* Top Action Bar (Mobile brand header only) */}
          <header className="flex lg:hidden items-center justify-between gap-4 px-1">
            <div className="flex items-center gap-2.5 min-w-0">
              <RamyaLogo
                alt="Logo Ramya Ratgata Selaawi"
                className="h-9 w-auto object-contain shrink-0"
              />
              <div className="min-w-0 leading-tight">
                <div className="text-sm font-extrabold tracking-tight news-ink truncate">
                  SIPRAM
                </div>
                <div className="text-[11px] font-medium news-muted truncate">
                  Kelola Aplikasi
                </div>
              </div>
            </div>
          </header>

          {/* Desktop/Tablet Inline Search Bar (Hidden on Mobile; tablet uses floating bottom dock) */}
          <div className="hidden md:flex items-center justify-between gap-3">
            {(resolvedTab === 'berita-aplikasi' ||
              resolvedTab === 'agenda-aplikasi' ||
              resolvedTab === 'leaderboard-aplikasi' ||
              resolvedTab === 'profil-aplikasi') && (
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

            {resolvedTab === 'berita-aplikasi' && permissions.canCreate && (
              <button
                type="button"
                onClick={() => onSelectSubmenu('tambah-berita')}
                className="news-btn-accent hidden lg:inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full text-xs font-bold whitespace-nowrap shrink-0 shadow-sm transition-transform active:scale-[0.98]"
              >
                <Plus className="w-4 h-4" />
                <span>Tambah Berita</span>
              </button>
            )}
          </div>

          {/* =========================================================
              1. BERITA (APPLE NEWS+ "TODAY" EDITORIAL FEED)
             ========================================================= */}
          {resolvedTab === 'berita-aplikasi' && (
            <div className="space-y-6">
              {/* Interactive Category Filter Pills */}
              <div className="flex items-center gap-2 overflow-x-auto news-no-scrollbar pb-1 -mx-1 px-1">
                {KATEGORI_LIST.map((cat) => {
                  const active = beritaCategory === cat;
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setBeritaCategory(cat)}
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

              {/* Section Header: Accent Heading + Quiet Metadata */}
              <div className="flex flex-wrap items-end justify-between gap-3 px-1">
                <div>
                  <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight news-accent">
                    Berita Utama
                  </h2>
                  <p className="text-xs news-muted mt-0.5 tabular-nums">
                    {isUsingFallbackBerita
                      ? 'Menampilkan 4 berita bawaan · Sinkronkan ke Cloud Firestore untuk mulai mengelola'
                      : `${data.berita.length} berita aktif tayang di Beranda Aplikasi Anggota`}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  {isUsingFallbackBerita && permissions.canCreate && (
                    <button
                      type="button"
                      onClick={handlePublishSeedNewsToCloud}
                      className="news-pill-filter inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-bold whitespace-nowrap"
                    >
                      <Upload className="w-3.5 h-3.5 news-accent" />
                      <span>Muat Template</span>
                    </button>
                  )}
                  {permissions.canCreate && (
                    <button
                      type="button"
                      onClick={() => onSelectSubmenu('tambah-berita')}
                      className="lg:hidden news-btn-accent inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-bold whitespace-nowrap"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Tulis</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Empty State */}
              {!heroBerita ? (
                <div className="news-card rounded-3xl p-10 text-center space-y-2.5">
                  <Newspaper className="w-9 h-9 mx-auto news-muted opacity-70" />
                  <div className="text-sm font-bold news-ink">Tidak ada berita yang sesuai</div>
                  <p className="text-xs news-muted max-w-sm mx-auto">
                    Ubah kata kunci pencarian, pilih kategori lain, atau publikasikan postingan baru.
                  </p>
                </div>
              ) : (
                <div className="space-y-5">
                  {/* HERO FEATURED STORY CARD (Matches Top Stories Big Card) */}
                  <article className="news-card news-card-interactive rounded-3xl overflow-hidden flex flex-col">
                    <div className="relative aspect-[16/10] sm:aspect-[16/9] lg:aspect-[21/10] overflow-hidden bg-slate-900/10">
                      <EditorialImage
                        src={heroBerita.gambar}
                        alt={heroBerita.judul}
                        fallbackLabel={heroBerita.judul}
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
                        {!isUsingFallbackBerita && permissions.canEdit ? (
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateBerita(heroBerita.id, { unggulan: !heroBerita.unggulan })
                            }
                            className={`inline-flex items-center gap-1.5 text-xs font-bold transition-colors ${
                              heroBerita.unggulan
                                ? 'news-accent'
                                : 'news-muted hover:news-ink'
                            }`}
                          >
                            <Star
                              className={`w-3.5 h-3.5 ${heroBerita.unggulan ? 'fill-current' : ''}`}
                            />
                            <span>
                              {heroBerita.unggulan ? 'Berita Utama Aktif' : 'Jadikan Utama'}
                            </span>
                          </button>
                        ) : (
                          <span className="text-xs news-muted font-medium">
                            {isUsingFallbackBerita ? 'Template Bawaan' : 'Publikasi Aktif'}
                          </span>
                        )}

                        <div className="flex items-center gap-1.5">
                          {permissions.canEdit && (
                            <button
                              type="button"
                              onClick={() => openEditBerita(heroBerita)}
                              className="news-pill-filter inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold"
                              title="Edit berita"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                              <span>Edit</span>
                            </button>
                          )}
                          {!isUsingFallbackBerita && permissions.canDelete && (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteBerita(heroBerita)}
                              className="news-pill-filter inline-flex items-center justify-center w-8 h-8 rounded-full text-rose-500 hover:bg-rose-500/10"
                              title="Hapus berita"
                              aria-label="Hapus berita"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  </article>

                  {/* SECONDARY COMPACT HORIZONTAL STORY CARDS (Matches Reference Bottom Story Rows) */}
                  {secondaryBerita.length > 0 && (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {secondaryBerita.map((item) => (
                        <article
                          key={item.id}
                          className="news-card news-card-interactive rounded-3xl p-4 sm:p-5 flex flex-col justify-between gap-4"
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
                              <EditorialImage src={item.gambar} alt={item.judul} />
                            </div>
                          </div>

                          <div className="pt-3 border-t news-hairline flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2 text-[11px] news-muted tabular-nums min-w-0">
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

                            <div className="flex items-center gap-1 shrink-0">
                              {!isUsingFallbackBerita && permissions.canEdit && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    onUpdateBerita(item.id, { unggulan: !item.unggulan })
                                  }
                                  className={`p-2 rounded-full transition-colors ${
                                    item.unggulan
                                      ? 'news-accent'
                                      : 'news-muted hover:news-ink'
                                  }`}
                                  title={item.unggulan ? 'Hapus dari Utama' : 'Jadikan Utama'}
                                  aria-label={item.unggulan ? 'Hapus dari Utama' : 'Jadikan Utama'}
                                >
                                  <Star
                                    className={`w-3.5 h-3.5 ${item.unggulan ? 'fill-current' : ''}`}
                                  />
                                </button>
                              )}
                              {permissions.canEdit && (
                                <button
                                  type="button"
                                  onClick={() => openEditBerita(item)}
                                  className="p-2 rounded-full news-muted hover:news-ink transition-colors"
                                  title="Edit berita"
                                  aria-label="Edit berita"
                                >
                                  <Pencil className="w-3.5 h-3.5" />
                                </button>
                              )}
                              {!isUsingFallbackBerita && permissions.canDelete && (
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteBerita(item)}
                                  className="p-2 rounded-full text-rose-500 hover:bg-rose-500/10 transition-colors"
                                  title="Hapus berita"
                                  aria-label="Hapus berita"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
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
              2. AGENDA (APPLE NEWS+ "DISCOVER" LAYOUT)
             ========================================================= */}
          {resolvedTab === 'agenda-aplikasi' && (
            <div className="space-y-5">
              {/* Segmented Status Filter Pills */}
              <div className="flex items-center gap-2 overflow-x-auto news-no-scrollbar pb-1 -mx-1 px-1">
                {(['Semua', ...AGENDA_STATUS_OPTIONS] as const).map((st) => {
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

              {/* Editorial Lead & Self-Registration Toggle */}
              <div className="news-card rounded-3xl p-5 flex items-center justify-between gap-4">
                <div className="space-y-0.5 min-w-0">
                  <div className="text-sm sm:text-base font-extrabold news-ink">
                    Pendaftaran Kegiatan Mandiri
                  </div>
                  <p className="text-xs news-muted leading-relaxed">
                    Anggota dapat menekan &ldquo;Daftar Kegiatan&rdquo; di Aplikasi Anggota untuk
                    langsung memperoleh tiket QR.
                  </p>
                </div>
                <SwitchToggle
                  checked={agendaSelfReg}
                  disabled={!permissions.canEdit}
                  onChange={handleToggleSelfRegister}
                  ariaLabel="Izinkan Pendaftaran Kegiatan Mandiri"
                />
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
                    Agenda kegiatan yang dibuat dari menu Agenda akan otomatis muncul di sini.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {filteredAgendas.map((ev) => {
                    const pct =
                      ev.kuota > 0 ? Math.min(100, Math.round((ev.terdaftar / ev.kuota) * 100)) : 0;
                    const isHighlighted = highlightedAgendaId === ev.id;
                    return (
                      <article
                        key={ev.id}
                        ref={(el) => {
                          agendaCardRefs.current[ev.id] = el;
                        }}
                        className={`news-card news-card-interactive rounded-3xl p-5 flex flex-col justify-between gap-4 scroll-mt-24 transition-shadow duration-300 ${
                          isHighlighted ? 'ring-2 ring-rose-500 shadow-lg shadow-rose-500/20' : ''
                        }`}
                      >
                        <div className="space-y-3">
                          <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0 space-y-0.5">
                              {ev.kode && (
                                <div className="text-[11px] font-bold news-accent tabular-nums">
                                  {ev.kode}
                                </div>
                              )}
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

                        <div className="pt-3 border-t news-hairline flex items-center justify-between gap-3">
                          <span className="text-xs font-medium news-muted">Status Aplikasi</span>
                          <select
                            value={ev.status}
                            disabled={!permissions.canEdit}
                            onChange={(e) =>
                              onUpdateAgenda(ev.id, { status: e.target.value as Agenda['status'] })
                            }
                            aria-label={`Ubah status ${ev.nama}`}
                            className="news-input px-3 py-1.5 rounded-full text-xs font-bold"
                          >
                            {AGENDA_STATUS_OPTIONS.map((opt) => (
                              <option key={opt} value={opt}>
                                {opt}
                              </option>
                            ))}
                          </select>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* =========================================================
              3. TAMBAH BERITA (DEDICATED COMPOSER + LIVE PREVIEW)
             ========================================================= */}
          {resolvedTab === 'tambah-berita' && (
            <div className="space-y-5">
              <div className="news-card rounded-3xl p-5 sm:p-6 space-y-5">
                <div className="flex items-center justify-between gap-3 border-b news-hairline pb-4">
                  <div>
                    <h2 className="text-lg font-extrabold news-ink">
                      Publikasikan Berita &amp; Informasi
                    </h2>
                    <p className="text-xs news-muted mt-0.5">
                      Artikel akan langsung tayang di Beranda Aplikasi Anggota.
                    </p>
                  </div>
                </div>

                <form onSubmit={handleStandaloneSubmitBerita} className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="sm:col-span-2">
                      <label className="block text-xs font-bold news-ink-secondary mb-1.5">
                        Judul Berita <span className="news-accent">*</span>
                      </label>
                      <input
                        type="text"
                        required
                        value={formJudul}
                        onChange={(e) => setFormJudul(e.target.value)}
                        placeholder="Contoh: Perkemahan Wirakarya Cabang & Seleksi Peserta Teladan"
                        className="news-input w-full px-4 py-2.5 rounded-2xl text-sm font-medium"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold news-ink-secondary mb-1.5">
                        Kategori
                      </label>
                      <select
                        value={formKategori}
                        onChange={(e) => setFormKategori(e.target.value as BeritaKategori)}
                        className="news-input w-full px-4 py-2.5 rounded-2xl text-sm font-medium"
                      >
                        <option value="Kegiatan">Kegiatan</option>
                        <option value="Pengumuman">Pengumuman</option>
                        <option value="Prestasi">Prestasi</option>
                        <option value="Bakti Sosial">Bakti Sosial</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-bold news-ink-secondary mb-1.5">
                        Tanggal Terbit
                      </label>
                      <input
                        type="date"
                        value={formTanggal}
                        onChange={(e) => setFormTanggal(e.target.value)}
                        className="news-input w-full px-4 py-2.5 rounded-2xl text-sm font-medium tabular-nums"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold news-ink-secondary mb-1.5">
                        Penulis
                      </label>
                      <input
                        type="text"
                        value={formPenulis}
                        onChange={(e) => setFormPenulis(e.target.value)}
                        className="news-input w-full px-4 py-2.5 rounded-2xl text-sm font-medium"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold news-ink-secondary mb-1.5">
                        Sampul Preset / Unggah Foto
                      </label>
                      <div className="flex items-center gap-2">
                        <select
                          value={
                            DEFAULT_COVER_OPTIONS.some((o) => o.url === formGambar)
                              ? formGambar
                              : '__custom__'
                          }
                          onChange={(e) => {
                            if (e.target.value !== '__custom__') setFormGambar(e.target.value);
                          }}
                          className="news-input flex-1 px-3.5 py-2.5 rounded-2xl text-sm font-medium"
                        >
                          {DEFAULT_COVER_OPTIONS.map((opt) => (
                            <option key={opt.url} value={opt.url}>
                              {opt.label}
                            </option>
                          ))}
                          {!DEFAULT_COVER_OPTIONS.some((o) => o.url === formGambar) && (
                            <option value="__custom__">Foto Unggahan Kustom</option>
                          )}
                        </select>
                        <label className="news-pill-filter px-4 py-2.5 rounded-2xl text-xs font-bold cursor-pointer shrink-0">
                          {formUploading ? '...' : 'Upload'}
                          <input
                            type="file"
                            accept="image/*"
                            onChange={handleFormCoverUpload}
                            className="hidden"
                          />
                        </label>
                      </div>
                    </div>

                    <div className="sm:col-span-2">
                      <label className="block text-xs font-bold news-ink-secondary mb-1.5">
                        Ringkasan Singkat <span className="news-accent">*</span>
                      </label>
                      <textarea
                        rows={2}
                        required
                        value={formRingkasan}
                        onChange={(e) => setFormRingkasan(e.target.value)}
                        placeholder="Ringkasan 1-2 kalimat untuk kartu pratinjau di Beranda..."
                        className="news-input w-full px-4 py-2.5 rounded-2xl text-sm"
                      />
                    </div>

                    <div className="sm:col-span-2">
                      <label className="block text-xs font-bold news-ink-secondary mb-1.5">
                        Isi Berita Lengkap <span className="news-accent">*</span>
                      </label>
                      <textarea
                        rows={6}
                        required
                        value={formIsi}
                        onChange={(e) => setFormIsi(e.target.value)}
                        placeholder="Tulis artikel berita secara lengkap. Gunakan baris kosong untuk paragraf baru."
                        className="news-input w-full px-4 py-2.5 rounded-2xl text-sm"
                      />
                    </div>

                    <div className="sm:col-span-2 flex items-center justify-between gap-4 pt-1">
                      <div>
                        <div className="text-xs font-bold news-ink">Jadikan Berita Utama</div>
                        <div className="text-[11px] news-muted">
                          Tampil sebagai kartu hero di paling atas Beranda Anggota.
                        </div>
                      </div>
                      <SwitchToggle
                        checked={formUnggulan}
                        onChange={setFormUnggulan}
                        ariaLabel="Tampilkan sebagai Berita Utama"
                      />
                    </div>
                  </div>

                  <div className="flex justify-end gap-2.5 pt-4 border-t news-hairline">
                    <button
                      type="button"
                      onClick={() => onSelectSubmenu('berita-aplikasi')}
                      className="news-pill-filter px-5 py-2.5 rounded-full text-xs font-bold"
                    >
                      Batal
                    </button>
                    <button
                      type="submit"
                      disabled={!permissions.canCreate}
                      className="news-btn-accent px-6 py-2.5 rounded-full text-xs font-bold disabled:opacity-50"
                    >
                      Publikasikan Berita
                    </button>
                  </div>
                </form>
              </div>

              {/* Live Editorial Preview Card */}
              <div className="space-y-2.5">
                <div className="px-1 text-xs font-bold news-muted">Pratinjau Kartu Beranda</div>
                <article className="news-card rounded-3xl overflow-hidden max-w-xl">
                  <div className="aspect-[16/9] bg-slate-900/10 overflow-hidden">
                    <EditorialImage
                      src={formGambar}
                      alt={formJudul || 'Pratinjau sampul berita'}
                    />
                  </div>
                  <div className="p-5 space-y-2">
                    <div className="flex items-center gap-2 text-xs">
                      <span className="font-extrabold news-ink">
                        {formPenulis.trim() || 'Tim Media DKR'}
                      </span>
                      <span className="news-muted" aria-hidden="true">
                        ·
                      </span>
                      <span className="font-bold news-accent">{formKategori}</span>
                      <span className="news-muted" aria-hidden="true">
                        ·
                      </span>
                      <span className="news-muted tabular-nums">{formTanggal}</span>
                    </div>
                    <h3 className="text-lg font-extrabold news-ink leading-snug">
                      {formJudul.trim() || 'Judul berita akan tampil di sini'}
                    </h3>
                    <p className="text-xs news-ink-secondary line-clamp-2">
                      {formRingkasan.trim() ||
                        'Ringkasan singkat artikel Anda akan muncul di bawah judul utama.'}
                    </p>
                  </div>
                </article>
              </div>
            </div>
          )}

          {/* =========================================================
              4. NOTIFIKASI (PENGUMUMAN & STATUS APLIKASI)
             ========================================================= */}
          {resolvedTab === 'notifikasi-aplikasi' && (
            <div className="space-y-4 max-w-[560px]">
              {/* iOS 27 Notification Center Top Row */}
              <div className="flex items-center justify-between gap-3 px-1">
                <div className="min-w-0">
                  <h2 className="text-[22px] leading-tight font-bold tracking-[-0.02em] news-ink">
                    Notifikasi
                  </h2>
                  <p className="text-[12px] news-muted tabular-nums mt-0.5">
                    {pengumumanFeed.length} siaran pengumuman
                  </p>
                </div>
                {permissions.canCreate && (
                  <button
                    type="button"
                    onClick={() => openCreateBerita('Pengumuman')}
                    className="ios27-circle-btn"
                    title="Buat pengumuman baru"
                    aria-label="Buat pengumuman baru"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                )}
              </div>

              {/* Status Aplikasi Anggota — Single Compact iOS 27 Banner */}
              <div className="ios27-notif-card px-3.5 py-3 flex items-center gap-3">
                <div
                  className={
                    appAktif ? 'ios27-notif-icon-status-on' : 'ios27-notif-icon-status-off'
                  }
                  aria-hidden="true"
                >
                  <Smartphone className="w-[19px] h-[19px]" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-[13.5px] font-semibold tracking-[-0.01em] news-ink truncate">
                      Aplikasi Anggota
                    </span>
                    <span className="text-[11px] font-medium news-muted shrink-0">
                      {appAktif ? 'Aktif' : 'Nonaktif'}
                    </span>
                  </div>
                  <p className="text-[12.5px] news-ink-secondary leading-[1.35] line-clamp-2 mt-0.5">
                    {appAktif
                      ? 'Dapat diakses normal oleh seluruh anggota terdaftar.'
                      : 'Layar pemeliharaan ditampilkan saat aplikasi dibuka.'}
                  </p>
                </div>
                <div className="shrink-0 pl-1">
                  <SwitchToggle
                    checked={appAktif}
                    disabled={!permissions.canEdit}
                    onChange={handleToggleAppAktif}
                    ariaLabel="Aktifkan Aplikasi Anggota"
                  />
                </div>
              </div>

              {/* Banner Notifikasi Beranda — Live iOS 27 Banner Preview + Inline Composer */}
              <div className="space-y-2.5 pt-1">
                <div className="flex items-center justify-between gap-2 px-1.5">
                  <span className="text-[12px] font-semibold news-muted">
                    Banner Beranda Anggota
                  </span>
                  {pengumumanText.trim() && (
                    <span className="text-[11px] font-medium news-accent">Pratinjau Aktif</span>
                  )}
                </div>

                {pengumumanText.trim() && (
                  <div className="ios27-notif-card px-3.5 py-3 flex items-start gap-3">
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
                        <span className="text-[11px] news-muted shrink-0">sekarang</span>
                      </div>
                      <p className="text-[13px] news-ink-secondary leading-[1.35] mt-0.5 break-words">
                        {pengumumanText.trim()}
                      </p>
                    </div>
                  </div>
                )}

                <form
                  onSubmit={handleSaveNotifikasi}
                  className="ios27-notif-card px-3.5 py-3 space-y-2.5"
                >
                  <div className="flex items-center gap-2.5">
                    <div className="ios27-notif-icon-broadcast !w-7 !h-7 !rounded-[8px]" aria-hidden="true">
                      <Megaphone className="w-3.5 h-3.5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-[13px] font-semibold news-ink leading-tight">
                        Pesan Banner
                      </div>
                      <div className="text-[11px] news-muted leading-tight mt-0.5">
                        Disematkan di bagian atas Beranda Anggota
                      </div>
                    </div>
                  </div>

                  <textarea
                    rows={3}
                    value={pengumumanText}
                    onChange={(e) => setPengumumanText(e.target.value)}
                    placeholder="Tulis pesan singkat untuk seluruh anggota..."
                    className="news-input w-full px-3 py-2.5 rounded-[14px] text-[13px] leading-[1.4] resize-none"
                  />

                  <div className="flex items-center justify-between gap-2 pt-0.5">
                    {pengumumanText.trim() && permissions.canEdit ? (
                      <button
                        type="button"
                        onClick={() => {
                          setPengumumanText('');
                          onUpdatePengaturan({ memberAppPengumuman: '' });
                        }}
                        className="px-3 py-1.5 rounded-full text-[12px] font-semibold text-rose-400 hover:bg-rose-500/10 transition-colors"
                      >
                        Hapus Banner
                      </button>
                    ) : (
                      <span />
                    )}

                    {permissions.canEdit && (
                      <button
                        type="submit"
                        className="news-btn-accent px-4 py-1.5 rounded-full text-[12px] font-semibold"
                      >
                        Simpan
                      </button>
                    )}
                  </div>
                </form>
              </div>

              {/* Siaran Pengumuman — Stacked Individual iOS 27 Notification Banners */}
              <div className="space-y-2.5 pt-2">
                <div className="flex items-center justify-between gap-2 px-1.5">
                  <span className="text-[12px] font-semibold news-muted">
                    Siaran Pengumuman
                  </span>
                  {permissions.canCreate && pengumumanFeed.length > 0 && (
                    <button
                      type="button"
                      onClick={() => openCreateBerita('Pengumuman')}
                      className="text-[12px] font-semibold news-accent hover:opacity-80 transition-opacity"
                    >
                      + Buat
                    </button>
                  )}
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
                        <div
                          key={item.id}
                          onClick={permissions.canEdit ? () => openEditBerita(item) : undefined}
                          className={`ios27-notif-card px-3.5 py-3 flex items-start gap-3 ${
                            permissions.canEdit ? 'ios27-notif-card-interactive cursor-pointer' : ''
                          }`}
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
                          {permissions.canEdit && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                openEditBerita(item);
                              }}
                              className="ios27-circle-btn !w-7 !h-7 self-center"
                              title="Edit pengumuman"
                              aria-label="Edit pengumuman"
                            >
                              <Pencil className="w-3 h-3" />
                            </button>
                          )}
                        </div>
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
              4B. LEADERBOARD KEAKTIFAN ANGGOTA (POIN AKTIVITAS)
             ========================================================= */}
          {resolvedTab === 'leaderboard-aplikasi' && (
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
                    Peringkat {leaderboardSummary.count} akun aplikasi anggota berdasarkan poin aktivitas dan keikutsertaan
                  </p>
                </div>
              </div>

              {/* KPI Strip (Single Card with Hairline Dividers) */}
              <section className="news-card rounded-3xl grid grid-cols-2 sm:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x news-hairline overflow-hidden">
                <div className="p-4 sm:p-5">
                  <div className="text-[11px] font-semibold news-muted">Akun Anggota</div>
                  <div className="text-xl sm:text-2xl font-extrabold news-ink mt-1 tabular-nums">
                    {leaderboardSummary.count}
                  </div>
                </div>
                <div className="p-4 sm:p-5">
                  <div className="text-[11px] font-semibold news-muted">Total Poin</div>
                  <div className="text-xl sm:text-2xl font-extrabold news-accent mt-1 tabular-nums">
                    {leaderboardSummary.sumPoints.toLocaleString('id-ID')}
                  </div>
                </div>
                <div className="p-4 sm:p-5">
                  <div className="text-[11px] font-semibold news-muted">Rata-rata Poin</div>
                  <div className="text-xl sm:text-2xl font-extrabold text-emerald-500 mt-1 tabular-nums">
                    {leaderboardSummary.avgPoints.toLocaleString('id-ID')}
                  </div>
                </div>
                <div className="p-4 sm:p-5 min-w-0">
                  <div className="text-[11px] font-semibold news-muted">Peringkat 1</div>
                  <div className="text-sm sm:text-base font-extrabold text-amber-400 mt-1 truncate">
                    {leaderboardSummary.topEntry ? leaderboardSummary.topEntry.account.nama : '-'}
                  </div>
                  {leaderboardSummary.topEntry && (
                    <div className="text-[11px] news-muted tabular-nums">
                      {leaderboardSummary.topEntry.totalPoints.toLocaleString('id-ID')} poin
                    </div>
                  )}
                </div>
              </section>

              {/* Top 3 Podium Cards */}
              {!accountsLoading && leaderboardEntries.length > 0 && (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {leaderboardEntries.slice(0, 3).map((entry) => {
                    const rankTone =
                      entry.rank === 1
                        ? 'text-amber-400'
                        : entry.rank === 2
                          ? 'text-emerald-500'
                          : 'news-accent';
                    return (
                      <article
                        key={entry.uid}
                        onClick={() => setDetailLeaderboardUid(entry.uid)}
                        className="news-card news-card-interactive rounded-3xl p-5 flex flex-col justify-between gap-4 cursor-pointer"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-center gap-3 min-w-0">
                            <MemberAvatarCell
                              photoURL={entry.account.photoURL}
                              name={entry.account.nama}
                            />
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5 text-xs font-extrabold">
                                <Medal className={`w-4 h-4 shrink-0 ${rankTone}`} />
                                <span className={`${rankTone} tabular-nums`}>
                                  Peringkat #{entry.rank}
                                </span>
                              </div>
                              <h3 className="text-sm sm:text-base font-extrabold news-ink truncate mt-0.5">
                                {entry.account.nama}
                              </h3>
                              <p className="text-[11px] news-muted truncate">
                                {entry.account.ambalan} · {entry.account.golongan}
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
                            <div>App {entry.appPoints} · Hadir {entry.checkInPoints}</div>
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

              {/* Filters & Sort Controls */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2 overflow-x-auto news-no-scrollbar pb-1">
                  {(['Semua', 'Penegak', 'Pandega', 'Penggalang', 'Siaga'] as const).map((gol) => {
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
                  })}
                </div>

                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold news-muted">Urutkan:</span>
                  <select
                    value={leaderboardSort}
                    onChange={(e) =>
                      setLeaderboardSort(e.target.value as 'total' | 'app' | 'streak' | 'checkin')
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

              {/* Main Ranking Table / List */}
              <section className="news-card rounded-3xl overflow-hidden">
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
                          className="px-4 sm:px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-slate-500/5 transition-colors"
                        >
                          <div className="flex items-center gap-3.5 min-w-0 flex-1">
                            <div
                              className={`w-8 text-center text-sm sm:text-base font-extrabold tabular-nums shrink-0 ${rankColor}`}
                            >
                              #{entry.rank}
                            </div>

                            <MemberAvatarCell
                              photoURL={entry.account.photoURL}
                              name={entry.account.nama}
                            />

                            <div className="min-w-0 flex-1 space-y-1">
                              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                                <button
                                  type="button"
                                  onClick={() => setDetailLeaderboardUid(entry.uid)}
                                  className="text-sm font-extrabold news-ink hover:news-accent transition-colors text-left truncate cursor-pointer"
                                >
                                  {entry.account.nama}
                                </button>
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
                                  entry.account.nta || 'Tanpa NTA',
                                  entry.account.ambalan,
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

                          <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0 pl-11 sm:pl-0">
                            <div className="text-left sm:text-right tabular-nums">
                              <div className="text-base sm:text-lg font-extrabold news-ink">
                                {entry.totalPoints.toLocaleString('id-ID')}
                              </div>
                              <div className="text-[11px] news-muted">poin</div>
                            </div>

                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => setDetailLeaderboardUid(entry.uid)}
                                className="news-pill-filter inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-bold cursor-pointer"
                                title="Lihat rincian poin dan riwayat aktivitas"
                              >
                                <History className="w-3.5 h-3.5" />
                                <span>Detail</span>
                              </button>

                              {permissions.canEdit && (
                                <button
                                  type="button"
                                  onClick={() => openBonusModal(entry)}
                                  className="news-btn-accent inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-bold cursor-pointer"
                                  title="Tambah atau sesuaikan poin aktivitas anggota"
                                >
                                  <Gift className="w-3.5 h-3.5" />
                                  <span>Poin</span>
                                </button>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>

              {/* Panduan Aturan Poin Aktivitas */}
              <section className="news-card rounded-3xl p-5 sm:p-6 space-y-3">
                <div className="flex items-center gap-2">
                  <Activity className="w-4 h-4 news-accent shrink-0" />
                  <h3 className="text-sm font-extrabold news-ink">
                    Sistem Perolehan Poin Aktivitas Anggota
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
                      Melengkapi profil, SKU/Diklat &amp; apresiasi
                    </div>
                  </div>
                </div>
              </section>
            </div>
          )}

          {/* =========================================================
              5. PROFIL (APPLE NEWS+ "FOLLOWING", QR & GOOGLE ACCOUNTS)
             ========================================================= */}
          {resolvedTab === 'profil-aplikasi' &&
            (() => {
              const { activeKey, account: activeAcc, anggotaRecord, displayAnggota } =
                resolvedProfileSelection;
              const matchedPengurus =
                displayAnggota && displayAnggota.nta && displayAnggota.nta !== '-'
                  ? data.pengurus.find(
                      (p) => p.nta.trim().toLowerCase() === displayAnggota.nta.trim().toLowerCase()
                    )
                  : undefined;
              const matchedKarier =
                displayAnggota && displayAnggota.nta && displayAnggota.nta !== '-'
                  ? data.partisipanKarier.filter(
                      (k) => k.nta.trim().toLowerCase() === displayAnggota.nta.trim().toLowerCase()
                    )
                  : [];
              const matchedAgenda =
                displayAnggota && displayAnggota.nta && displayAnggota.nta !== '-'
                  ? data.pesertaAgenda.filter(
                      (a) => a.nta.trim().toLowerCase() === displayAnggota.nta.trim().toLowerCase()
                    )
                  : [];
              const matchedOrgLogo = displayAnggota?.ambalan?.trim()
                ? data.organisasi.find(
                    (o) =>
                      o.nama.toLowerCase().includes(displayAnggota.ambalan.trim().toLowerCase()) ||
                      displayAnggota.ambalan.trim().toLowerCase().includes(o.nama.toLowerCase())
                  )?.logo
                : undefined;
              const ktaOrganisasi = displayAnggota?.ambalan?.trim()
                ? /^ambalan\b/i.test(displayAnggota.ambalan.trim())
                  ? displayAnggota.ambalan.trim()
                  : `Ambalan ${displayAnggota.ambalan.trim()}`
                : data.pengaturanAgenda.namaGugusDepan;
              const fullAddressDisplay =
                displayAnggota?.alamatLengkap ||
                [
                  displayAnggota?.kelurahan,
                  displayAnggota?.kecamatan,
                  displayAnggota?.kabupaten,
                  displayAnggota?.provinsi,
                ]
                  .filter(Boolean)
                  .join(', ') ||
                '-';
              const profilePhotoSrc = activeAcc?.photoURL || displayAnggota?.foto;
              const profileBannerSrc =
                allBeritaSource[0]?.gambar || DEFAULT_COVER_OPTIONS[0].url;
              const canEditSelectedKta = Boolean(permissions.canEdit && anggotaRecord);
              const handleCopyProfileNta = async () => {
                if (!displayAnggota?.nta || displayAnggota.nta === '-') return;
                try {
                  await navigator.clipboard.writeText(displayAnggota.nta);
                  setCopiedNta(true);
                  onNotify('No. NTA disalin ke clipboard.', 'success');
                  window.setTimeout(() => setCopiedNta(false), 1800);
                } catch {
                  onNotify('Gagal menyalin No. NTA.', 'error');
                }
              };

              return (
                <div ref={profileTopRef} className="space-y-5 scroll-mt-4">
                  {/* 1. SOCIAL-MEDIA STYLE PROFILE BANNER & AVATAR */}
                  <section className="news-card rounded-3xl overflow-hidden">
                    <div className="relative h-40 sm:h-52 lg:h-56 w-full overflow-hidden">
                      <div className="news-banner-fade-mask absolute inset-0 bg-gradient-to-br from-[#4C0519] via-[#800020] to-[#1A070D]">
                        <EditorialImage
                          src={profileBannerSrc}
                          alt="Banner Profil Aplikasi Anggota"
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div
                        aria-hidden="true"
                        className="news-banner-bottom-gradient pointer-events-none absolute inset-0"
                      />
                      {profilePickerOptions.length > 1 && (
                        <div className="absolute top-3 right-3 sm:top-4 sm:right-4 z-10 max-w-[230px]">
                          <select
                            value={activeKey}
                            onChange={(e) => {
                              setSelectedProfileKey(e.target.value);
                              setIsEditingKtaPhoto(false);
                              setCopiedNta(false);
                            }}
                            aria-label="Pilih profil anggota yang ditampilkan"
                            className="w-full px-3 py-1.5 rounded-full text-xs font-bold bg-black/55 backdrop-blur-md text-white border border-white/25 focus:outline-none"
                          >
                            {profilePickerOptions.map((opt) => (
                              <option key={opt.key} value={opt.key} className="text-slate-900 bg-white">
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
                              alt={displayAnggota?.nama || 'Profil Anggota'}
                              referrerPolicy="no-referrer"
                              className="w-24 h-24 sm:w-28 sm:h-28 rounded-full object-cover object-top border-4 border-[var(--news-surface-strong)] bg-slate-900/20 shadow-lg shrink-0"
                            />
                          ) : (
                            <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-full news-accent-bg border-4 border-[var(--news-surface-strong)] flex items-center justify-center text-2xl sm:text-3xl font-extrabold shadow-lg shrink-0">
                              {getInitials(displayAnggota?.nama || data.pengaturanAgenda.namaGugusDepan)}
                            </div>
                          )}

                          <div className="min-w-0 pb-0.5 space-y-1">
                            <div className="flex items-center gap-2 min-w-0">
                              <h2 className="text-lg sm:text-2xl font-extrabold uppercase tracking-tight news-ink leading-tight truncate">
                                {displayAnggota?.nama || 'SIPRAM Anggota'}
                              </h2>
                              {(!displayAnggota || displayAnggota.status === 'Aktif') && (
                                <CheckCircle2
                                  className="w-5 h-5 text-emerald-500 shrink-0"
                                  aria-label="Anggota Aktif Terverifikasi"
                                />
                              )}
                            </div>
                            <p className="text-xs sm:text-sm news-muted truncate">
                              {displayAnggota
                                ? `${displayAnggota.email || displayAnggota.noTelepon || ktaOrganisasi} · ${displayAnggota.status}`
                                : data.pengaturanAgenda.namaGugusDepan}
                            </p>
                            {displayAnggota?.nta && displayAnggota.nta !== '-' && (
                              <div className="text-xs font-bold news-accent tabular-nums">
                                NTA {displayAnggota.nta} · {displayAnggota.golongan}{' '}
                                {displayAnggota.tingkatan}
                              </div>
                            )}
                          </div>
                        </div>

                        {activeAcc && permissions.canEdit && (
                          <div className="flex flex-wrap items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() => openEditAccount(activeAcc)}
                              className="news-pill-filter inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-bold whitespace-nowrap"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                              <span>Edit Profil</span>
                            </button>
                          </div>
                        )}
                      </div>

                      <div className="grid grid-cols-4 gap-3 pt-5 mt-5 border-t news-hairline text-center tabular-nums">
                        <div>
                          <div className="text-lg sm:text-xl font-extrabold news-ink">
                            {allBeritaSource.length}
                          </div>
                          <div className="text-[11px] font-semibold news-muted">Berita</div>
                        </div>
                        <div>
                          <div className="text-lg sm:text-xl font-extrabold news-ink">
                            {data.agenda.length}
                          </div>
                          <div className="text-[11px] font-semibold news-muted">Agenda</div>
                        </div>
                        <div>
                          <div className="text-lg sm:text-xl font-extrabold news-accent">
                            {(activeAcc ? leaderboardByUid.get(activeAcc.uid)?.totalPoints ?? 0 : 0).toLocaleString('id-ID')}
                          </div>
                          <div className="text-[11px] font-semibold news-muted">Poin</div>
                        </div>
                        <div>
                          <div className="text-lg sm:text-xl font-extrabold text-amber-400">
                            {activeAcc && leaderboardByUid.get(activeAcc.uid)
                              ? `#${leaderboardByUid.get(activeAcc.uid)!.rank}`
                              : memberAccounts.length}
                          </div>
                          <div className="text-[11px] font-semibold news-muted">
                            {activeAcc ? 'Peringkat' : 'Akun Google'}
                          </div>
                        </div>
                      </div>
                    </div>
                  </section>

                  {/* 2. MENU PROFIL (PROFIL SAYA / KTA / PENGATURAN) */}
                  <section className="news-card rounded-3xl overflow-hidden">
                    <div className="news-divide">
                      <button
                        type="button"
                        onClick={() => {
                          setIsEditingKtaPhoto(false);
                          setProfileSubView('data-anggota');
                        }}
                        className="w-full px-5 sm:px-6 py-4 flex items-center justify-between gap-4 text-left hover:bg-slate-500/5 transition-colors"
                      >
                        <div className="flex items-center gap-3.5 min-w-0">
                          <div className="w-10 h-10 rounded-2xl news-accent-soft flex items-center justify-center shrink-0">
                            <User className="w-5 h-5 news-accent" />
                          </div>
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
                        onClick={() => {
                          setIsEditingKtaPhoto(false);
                          setProfileSubView('kta');
                        }}
                        className="w-full px-5 sm:px-6 py-4 flex items-center justify-between gap-4 text-left hover:bg-slate-500/5 transition-colors"
                      >
                        <div className="flex items-center gap-3.5 min-w-0">
                          <div className="w-10 h-10 rounded-2xl news-accent-soft flex items-center justify-center shrink-0">
                            <IdCard className="w-5 h-5 news-accent" />
                          </div>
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
                        onClick={() => {
                          setIsEditingKtaPhoto(false);
                          setProfileSubView('pengaturan');
                        }}
                        className="w-full px-5 sm:px-6 py-4 flex items-center justify-between gap-4 text-left hover:bg-slate-500/5 transition-colors"
                      >
                        <div className="flex items-center gap-3.5 min-w-0">
                          <div className="w-10 h-10 rounded-2xl news-accent-soft flex items-center justify-center shrink-0">
                            <Settings className="w-5 h-5 news-accent" />
                          </div>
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

                  {/* FULL-SCREEN HALAMAN TURUNAN (PROFIL SAYA / KTA / PENGATURAN) */}
                  {profileSubView !== 'menu' &&
                    typeof document !== 'undefined' &&
                    createPortal(
                      <div
                        role="dialog"
                        aria-modal="true"
                        aria-label={
                          profileSubView === 'data-anggota'
                            ? 'Profil Saya'
                            : profileSubView === 'kta'
                              ? 'Kartu Tanda Anggota'
                              : 'Pengaturan'
                        }
                        className="fullscreen-subview-portal fixed inset-0 z-[45] app-glass-canvas news-editorial flex flex-col overflow-hidden animate-os-sheet print:static print:inset-auto print:h-auto print:overflow-visible"
                      >
                        <div
                          aria-hidden="true"
                          className="pointer-events-none fixed inset-0 z-0 overflow-hidden no-print"
                        >
                          <div className="glass-orb glass-orb-1" />
                          <div className="glass-orb glass-orb-2" />
                        </div>

                        <header className="relative z-20 shrink-0 h-14 sm:h-16 px-4 sm:px-6 border-b news-hairline bg-[var(--news-surface-strong)] backdrop-blur-2xl flex items-center justify-between gap-3 no-print">
                          <button
                            type="button"
                            onClick={() => {
                              setIsEditingKtaPhoto(false);
                              setProfileSubView('menu');
                            }}
                            className="news-pill-filter inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-bold shrink-0"
                          >
                            <ArrowLeft className="w-3.5 h-3.5 news-accent" />
                            <span>Kembali</span>
                          </button>

                          <h2 className="hidden md:block text-sm sm:text-base font-extrabold news-ink truncate">
                            {profileSubView === 'data-anggota'
                              ? 'Profil Saya · Data Anggota'
                              : profileSubView === 'kta'
                                ? 'Kartu Tanda Anggota (KTA)'
                                : 'Pengaturan Akun & Profil'}
                          </h2>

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
                                  setIsEditingKtaPhoto(false);
                                  setProfileSubView(item.id);
                                }}
                                className={`px-3 sm:px-3.5 py-1.5 rounded-full text-xs font-bold whitespace-nowrap ${
                                  profileSubView === item.id
                                    ? 'news-pill-filter-active'
                                    : 'news-pill-filter'
                                }`}
                              >
                                {item.label}
                              </button>
                            ))}
                          </div>
                        </header>

                        <div className="relative z-10 flex-1 overflow-y-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-8 print:p-0 print:overflow-visible">
                          <div className="max-w-4xl mx-auto space-y-5">

                      {/* SUB-HALAMAN 1: PROFIL SAYA -> DATA ANGGOTA */}
                      {profileSubView === 'data-anggota' &&
                        (displayAnggota ? (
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
                              {activeAcc ? (
                                <span className="text-xs font-bold news-accent">
                                  Akun Google Terhubung
                                </span>
                              ) : (
                                <span className="text-xs font-medium news-muted">
                                  Data dari Kelola Anggota
                                </span>
                              )}
                            </div>

                            <div className="p-5 sm:p-6 space-y-5">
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
                                      {formatGenderLabel(displayAnggota.gender)}
                                    </div>
                                  </div>

                                  <div className="rounded-2xl border news-hairline px-3.5 py-2.5">
                                    <div className="text-[11px] news-muted">Tanggal Lahir</div>
                                    <div className="text-sm font-bold news-ink mt-0.5 tabular-nums">
                                      {formatIndonesianDate(displayAnggota.tanggalLahir)}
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
                                    <div className="text-[11px] news-muted">Status Keanggotaan</div>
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
                                    <div className="w-10 h-10 rounded-xl news-accent-soft flex items-center justify-center shrink-0">
                                      <Award className="w-5 h-5 news-accent" />
                                    </div>
                                    <div className="min-w-0 space-y-0.5">
                                      <div className="flex flex-wrap items-center gap-2 text-xs font-extrabold news-ink">
                                        <span>
                                          {matchedPengurus
                                            ? `Pengurus · ${matchedPengurus.jabatan}`
                                            : 'Anggota Terdaftar'}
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
                                          `${matchedAgenda.length} agenda kegiatan`,
                                        ].join(' · ')}
                                      </p>
                                    </div>
                                  </div>

                                  <div className="flex flex-wrap items-center gap-2 shrink-0 no-print">
                                    {activeAcc && permissions.canEdit && leaderboardByUid.get(activeAcc.uid) && (
                                      <button
                                        type="button"
                                        onClick={() => openBonusModal(leaderboardByUid.get(activeAcc.uid)!)}
                                        className="news-btn-accent inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-bold shrink-0"
                                      >
                                        <Gift className="w-3.5 h-3.5" />
                                        <span>Beri Poin</span>
                                      </button>
                                    )}
                                    {activeAcc && permissions.canEdit && (
                                      <button
                                        type="button"
                                        onClick={() => openEditAccount(activeAcc)}
                                        className="news-pill-filter inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-bold shrink-0"
                                      >
                                        <Pencil className="w-3.5 h-3.5" />
                                        <span>Edit Anggota</span>
                                      </button>
                                    )}
                                  </div>
                                </div>
                              </div>
                            </div>
                          </section>
                        ) : (
                          <section className="news-card rounded-3xl p-8 text-center space-y-2">
                            <User className="w-9 h-9 mx-auto news-muted opacity-70" />
                            <div className="text-sm font-bold news-ink">
                              Belum ada data anggota
                            </div>
                            <p className="text-xs news-muted max-w-md mx-auto">
                              Tambahkan anggota di menu Kelola Anggota atau tunggu anggota mendaftar
                              melalui Aplikasi Anggota.
                            </p>
                          </section>
                        ))}

                      {/* SUB-HALAMAN 2: KTA (KARTU TANDA ANGGOTA DIGITAL) */}
                      {profileSubView === 'kta' &&
                        (displayAnggota ? (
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
                                    nta={displayAnggota.nta}
                                    organisasi={ktaOrganisasi}
                                    gugusDepan={data.pengaturanAgenda.namaGugusDepan}
                                    foto={displayAnggota.foto}
                                    fotoAdjust={displayAnggota.ktaFotoAdjust}
                                    isEditingPhoto={isEditingKtaPhoto}
                                    onChangeFotoAdjust={handleUpdateSelectedKtaPhotoAdjust}
                                    orgLogo={matchedOrgLogo}
                                    qrValue={buildKtaQrUrl(displayAnggota.nta)}
                                  />

                                  {isEditingKtaPhoto &&
                                    displayAnggota.foto &&
                                    canEditSelectedKta && (
                                      <KtaPhotoEditorPanel
                                        value={
                                          displayAnggota.ktaFotoAdjust ?? { x: 0, y: 0, scale: 1 }
                                        }
                                        onChange={handleUpdateSelectedKtaPhotoAdjust}
                                        onDone={() => {
                                          setIsEditingKtaPhoto(false);
                                          onNotify('Posisi foto KTA disimpan.', 'success');
                                        }}
                                      />
                                    )}
                                </div>

                                <div
                                  className={`grid ${canEditSelectedKta ? 'grid-cols-3' : 'grid-cols-2'} gap-2 no-print`}
                                >
                                  {canEditSelectedKta && (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        if (!displayAnggota.foto) {
                                          onNotify(
                                            'Unggah foto profil terlebih dahulu untuk mengatur posisi foto KTA.',
                                            'info'
                                          );
                                          return;
                                        }
                                        setIsEditingKtaPhoto((prev) => !prev);
                                      }}
                                      className={`inline-flex items-center justify-center gap-1 px-2.5 py-2.5 rounded-full text-xs font-bold transition-colors ${
                                        isEditingKtaPhoto ? 'news-btn-accent' : 'news-pill-filter'
                                      }`}
                                    >
                                      <Move className="w-3.5 h-3.5 shrink-0" />
                                      <span className="truncate">
                                        {isEditingKtaPhoto ? 'Selesai' : 'Edit Foto'}
                                      </span>
                                    </button>
                                  )}

                                  <button
                                    type="button"
                                    disabled={downloadingKta}
                                    onClick={async () => {
                                      setDownloadingKta(true);
                                      try {
                                        await downloadKartuAnggotaPng({
                                          cardElement: ktaCardRef.current,
                                          nama: displayAnggota.nama,
                                          nta: displayAnggota.nta,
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

                                {onPreviewQrScan &&
                                  displayAnggota.nta &&
                                  displayAnggota.nta !== '-' && (
                                    <button
                                      type="button"
                                      onClick={() => onPreviewQrScan(displayAnggota.nta)}
                                      className="news-pill-filter w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-full text-xs font-bold no-print"
                                    >
                                      <QrCode className="w-4 h-4 shrink-0 news-accent" />
                                      <span>Pratinjau Pop-up Hasil Scan QR</span>
                                    </button>
                                  )}
                              </div>
                            </div>
                          </section>
                        ) : (
                          <section className="news-card rounded-3xl p-8 text-center space-y-2">
                            <IdCard className="w-9 h-9 mx-auto news-muted opacity-70" />
                            <div className="text-sm font-bold news-ink">KTA belum tersedia</div>
                            <p className="text-xs news-muted max-w-md mx-auto">
                              Pilih atau tambahkan data anggota terlebih dahulu untuk menampilkan KTA
                              Digital.
                            </p>
                          </section>
                        ))}

                      {/* SUB-HALAMAN 3: PENGATURAN (USERNAME, FOTO PROFIL & KATA SANDI LOGIN) */}
                      {profileSubView === 'pengaturan' && (
                        <div className="space-y-4">
                          {/* Kartu 1: Ubah Foto Profil */}
                          <section className="news-card rounded-3xl p-5 sm:p-6 space-y-4">
                            <div className="flex flex-wrap items-center justify-between gap-3">
                              <div>
                                <h3 className="text-base font-extrabold news-ink">Foto Profil</h3>
                                <p className="text-xs news-muted mt-0.5">
                                  Foto profil ini juga tampil di kartu profil dan KTA Digital.
                                </p>
                              </div>
                            </div>

                            <div className="flex flex-col sm:flex-row sm:items-center gap-4">
                              {profilePhotoSrc ? (
                                <img
                                  src={profilePhotoSrc}
                                  alt={displayAnggota?.nama || 'Foto Profil'}
                                  referrerPolicy="no-referrer"
                                  className="w-20 h-20 rounded-full object-cover object-top border-2 news-hairline shrink-0"
                                />
                              ) : (
                                <div className="w-20 h-20 rounded-full news-accent-bg flex items-center justify-center text-xl font-extrabold shrink-0">
                                  {getInitials(
                                    displayAnggota?.nama ||
                                      authUser?.username ||
                                      data.pengaturanAgenda.namaGugusDepan
                                  )}
                                </div>
                              )}

                              <div className="flex-1 min-w-0 space-y-2.5">
                                <div className="text-xs font-bold news-ink truncate">
                                  {displayAnggota?.nama || authUser?.username || 'Profil Aktif'}
                                </div>
                                <div className="flex flex-wrap items-center gap-2">
                                  <label
                                    className={`news-btn-accent inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-bold cursor-pointer ${
                                      uploadingProfilePhoto || (!anggotaRecord && !activeAcc)
                                        ? 'opacity-60 pointer-events-none'
                                        : ''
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
                                      disabled={
                                        uploadingProfilePhoto || (!anggotaRecord && !activeAcc)
                                      }
                                      onChange={async (e) => {
                                        const file = e.target.files?.[0];
                                        if (!file) return;
                                        if (!file.type.startsWith('image/')) {
                                          onNotify('Pilih file gambar (JPG/PNG/WebP).', 'error');
                                          return;
                                        }
                                        if (!permissions.canEdit) {
                                          onNotify(
                                            'Akun Anda tidak memiliki izin mengubah foto profil.',
                                            'error'
                                          );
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
                                          if (anggotaRecord) {
                                            onUpdateAnggota(anggotaRecord.id, { foto: compressed });
                                          }
                                          if (activeAcc) {
                                            await saveMemberAccount({
                                              ...activeAcc,
                                              photoURL: compressed,
                                              updatedAt: new Date().toISOString(),
                                            });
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

                                  {profilePhotoSrc && permissions.canEdit && (anggotaRecord || activeAcc) && (
                                    <button
                                      type="button"
                                      disabled={uploadingProfilePhoto}
                                      onClick={async () => {
                                        setUploadingProfilePhoto(true);
                                        try {
                                          if (anggotaRecord) {
                                            onUpdateAnggota(anggotaRecord.id, { foto: '' });
                                          }
                                          if (activeAcc) {
                                            await saveMemberAccount({
                                              ...activeAcc,
                                              photoURL: '',
                                              updatedAt: new Date().toISOString(),
                                            });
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

                          {/* Kartu 2: Ubah Username & Kata Sandi Login */}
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
                                    Perbarui username dan kata sandi masuk dashboard SIPRAM.
                                  </p>
                                </div>
                              </div>
                              {authUser && (
                                <span className="text-xs font-bold news-accent">
                                  {authUser.username}
                                </span>
                              )}
                            </div>

                            {authUser?.isEnvAdmin ? (
                              <div className="rounded-2xl border news-hairline p-4 text-xs news-ink-secondary leading-relaxed">
                                Anda masuk menggunakan kredensial Environment Variables (
                                <code className="font-mono">ADMIN_USERNAME</code> /{' '}
                                <code className="font-mono">ADMIN_PASSCODE</code>). Gunakan akun
                                database reguler untuk mengubah username dan kata sandi langsung dari
                                pengaturan ini.
                              </div>
                            ) : (
                              <form
                                onSubmit={async (e) => {
                                  e.preventDefault();
                                  if (!onUpdateAuthAccount || !authUser) {
                                    onNotify('Sesi akun login tidak tersedia.', 'error');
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
                                    {authUser && authUser.accountType !== 'admin_utama' && (
                                      <p className="text-[11px] news-muted mt-1">
                                        Username dikelola oleh Admin Utama.
                                      </p>
                                    )}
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
                            )}
                          </section>
                        </div>
                      )}
                          </div>
                        </div>
                      </div>,
                      document.body
                    )}
                </div>
              );
            })()}
        </div>

        {/* =========================================================
            DESKTOP STICKY LEFT RAIL
           ========================================================= */}
        <aside className="hidden lg:block lg:col-span-4 lg:order-first sticky top-4 space-y-5">
          <div className="news-card rounded-xl p-4 space-y-5">
            {/* Brand Header */}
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
                  Kelola Aplikasi
                </div>
              </div>
            </div>

            {/* Salin Tautan Aplikasi */}
            <div className="space-y-1">
              <button
                type="button"
                onClick={handleCopyUrl}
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
            </div>

            {/* Collapsible Favorites: Recent Google Member Accounts */}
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
                        const entry = leaderboardByUid.get(acc.uid);
                        return (
                          <button
                            key={acc.uid}
                            type="button"
                            onClick={() => selectProfileAndScroll(`acc:${acc.uid}`)}
                            className="w-full flex items-center gap-3 px-2 py-1.5 rounded-lg hover:bg-slate-500/10 transition-colors text-left"
                          >
                            <MemberAvatarCell photoURL={acc.photoURL} name={acc.nama} size="sm" />
                            <div className="min-w-0 flex-1">
                              <div className="text-xs font-bold news-ink truncate">{acc.nama}</div>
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
                        onClick={() => onSelectSubmenu('leaderboard-aplikasi')}
                        className="w-full pt-1.5 text-left px-2 text-xs font-bold news-accent hover:opacity-80 transition-opacity cursor-pointer"
                      >
                        Lihat Leaderboard →
                      </button>
                    </>
                  )}
                </div>
              )}
            </div>

            {/* Collapsible Sections: Live Category Counts (Click to Filter) */}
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
                  {(['Kegiatan', 'Pengumuman', 'Prestasi', 'Bakti Sosial'] as BeritaKategori[]).map(
                    (cat) => {
                      const active =
                        resolvedTab === 'berita-aplikasi' && beritaCategory === cat;
                      return (
                        <button
                          key={cat}
                          type="button"
                          onClick={() => {
                            setBeritaCategory(cat);
                            onSelectSubmenu('berita-aplikasi');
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
                    }
                  )}
                </div>
              )}
            </div>
          </div>
        </aside>
      </div>

      {/* =========================================================
          MOBILE & TABLET: FLOATING LIQUID GLASS DOCK
          (Matches iOS 26 Apple News+ Bottom Dock in Reference)
         ========================================================= */}
      <div className="lg:hidden fixed bottom-4 inset-x-3 sm:inset-x-6 z-30 flex items-center justify-center pointer-events-none">
        <nav
          aria-label="Navigasi Bawah Kelola Aplikasi"
          className="kelola-mobile-dock-zoom pointer-events-auto news-floating-dock rounded-full p-1.5 grid grid-cols-6 items-center flex-1 max-w-[440px]"
        >
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = resolvedTab === item.id;
            return (
              <motion.button
                key={item.id}
                type="button"
                whileTap={{ scale: 0.86 }}
                transition={{ type: 'spring', stiffness: 460, damping: 32, mass: 0.78 }}
                onClick={() => onSelectSubmenu(item.id)}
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
                    layoutId="kelola-dock-pill"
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
              </motion.button>
            );
          })}
        </nav>
      </div>

      {/* Modal Create/Edit Berita */}
      <Modal
        isOpen={isBeritaFormOpen}
        onClose={() => setIsBeritaFormOpen(false)}
        title={
          editingBeritaId !== null && !isUsingFallbackBerita
            ? 'Edit Berita Anggota'
            : 'Publikasikan Berita Baru'
        }
        subtitle="Berita akan langsung muncul di menu Beranda Aplikasi Anggota"
        maxWidthClass="max-w-2xl"
      >
        <form onSubmit={handleSubmitBerita} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-[#E5CDD5] mb-1">
                Judul Berita <span className="text-rose-400">*</span>
              </label>
              <input
                type="text"
                required
                value={judul}
                onChange={(e) => setJudul(e.target.value)}
                placeholder="Contoh: Jadwal Latihan Gabungan & Lomba Tingkat II"
                className={modalInputClass}
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#E5CDD5] mb-1">Kategori</label>
              <select
                value={kategori}
                onChange={(e) => setKategori(e.target.value as BeritaKategori)}
                className={modalInputClass}
              >
                <option value="Kegiatan">Kegiatan</option>
                <option value="Pengumuman">Pengumuman</option>
                <option value="Prestasi">Prestasi</option>
                <option value="Bakti Sosial">Bakti Sosial</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#E5CDD5] mb-1">
                Tanggal Terbit
              </label>
              <input
                type="date"
                value={tanggal}
                onChange={(e) => setTanggal(e.target.value)}
                className={modalInputClass}
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#E5CDD5] mb-1">Penulis</label>
              <input
                type="text"
                value={penulis}
                onChange={(e) => setPenulis(e.target.value)}
                className={modalInputClass}
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#E5CDD5] mb-1">
                Sampul Preset / Upload Foto
              </label>
              <div className="flex items-center gap-2">
                <select
                  value={
                    DEFAULT_COVER_OPTIONS.some((o) => o.url === gambar) ? gambar : '__custom__'
                  }
                  onChange={(e) => {
                    if (e.target.value !== '__custom__') setGambar(e.target.value);
                  }}
                  className={modalInputClass}
                >
                  {DEFAULT_COVER_OPTIONS.map((opt) => (
                    <option key={opt.url} value={opt.url}>
                      {opt.label}
                    </option>
                  ))}
                  {!DEFAULT_COVER_OPTIONS.some((o) => o.url === gambar) && (
                    <option value="__custom__">Foto Unggahan Kustom</option>
                  )}
                </select>
                <label className="px-3 py-2.5 rounded-xl bg-[#2A1019] border border-[#4E2231] text-xs font-semibold text-white hover:bg-[#361320] cursor-pointer shrink-0">
                  {uploadingCover ? '...' : 'Upload'}
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleCoverUpload}
                    className="hidden"
                  />
                </label>
              </div>
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-[#E5CDD5] mb-1">
                Ringkasan Singkat <span className="text-rose-400">*</span>
              </label>
              <textarea
                rows={2}
                required
                value={ringkasan}
                onChange={(e) => setRingkasan(e.target.value)}
                placeholder="Ringkasan 1-2 kalimat untuk kartu pratinjau..."
                className={modalInputClass}
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-[#E5CDD5] mb-1">
                Isi Berita Lengkap <span className="text-rose-400">*</span>
              </label>
              <textarea
                rows={5}
                required
                value={isi}
                onChange={(e) => setIsi(e.target.value)}
                placeholder="Tulis artikel lengkap. Gunakan baris kosong untuk paragraf baru."
                className={modalInputClass}
              />
            </div>

            <label className="sm:col-span-2 inline-flex items-center gap-2 text-xs text-[#E5CDD5] cursor-pointer">
              <input
                type="checkbox"
                checked={unggulan}
                onChange={(e) => setUnggulan(e.target.checked)}
              />
              <span>Tampilkan sebagai Berita Utama di paling atas Beranda Anggota</span>
            </label>
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-[#331520]">
            <button
              type="button"
              onClick={() => setIsBeritaFormOpen(false)}
              className="px-4 py-2 rounded-xl bg-[#16070C] border border-[#4E2231] text-xs font-semibold text-[#DFC7CF]"
            >
              Batal
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-xl bg-gradient-to-r from-[#800020] to-[#4C0519] text-white text-xs font-semibold"
            >
              {editingBeritaId !== null && !isUsingFallbackBerita
                ? 'Simpan Perubahan'
                : 'Publikasikan'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal Confirm Delete Berita */}
      <Modal
        isOpen={Boolean(confirmDeleteBerita)}
        onClose={() => setConfirmDeleteBerita(null)}
        title="Hapus Berita"
        maxWidthClass="max-w-md"
      >
        {confirmDeleteBerita && (
          <div className="space-y-4">
            <p className="text-sm text-[#DFC7CF]">
              Hapus berita <strong className="text-white">{confirmDeleteBerita.judul}</strong>?
              Berita tidak akan tampil lagi di Aplikasi Anggota.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmDeleteBerita(null)}
                className="px-4 py-2 rounded-xl bg-[#16070C] border border-[#4E2231] text-xs font-semibold text-[#DFC7CF]"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={() => {
                  onDeleteBerita(confirmDeleteBerita.id);
                  setConfirmDeleteBerita(null);
                }}
                className="px-4 py-2 rounded-xl bg-rose-700 hover:bg-rose-600 text-white text-xs font-semibold"
              >
                Hapus Berita
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* Edit Member Account Modal */}
      <Modal
        isOpen={Boolean(editingAccount)}
        onClose={() => setEditingAccount(null)}
        title="Edit Profil Akun Anggota"
        subtitle={editingAccount?.email}
        maxWidthClass="max-w-xl"
      >
        {editingAccount && (
          <form onSubmit={handleSaveAccountEdit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-xs font-medium text-[#E5CDD5] mb-1">
                  Nama Lengkap
                </label>
                <input
                  type="text"
                  required
                  value={editNama}
                  onChange={(e) => setEditNama(e.target.value)}
                  className={modalInputClass}
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#E5CDD5] mb-1">No. NTA</label>
                <input
                  type="text"
                  value={editNta}
                  onChange={(e) => setEditNta(e.target.value)}
                  placeholder="Nomor Tanda Anggota"
                  className={modalInputClass}
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#E5CDD5] mb-1">Gender</label>
                <select
                  value={editGender}
                  onChange={(e) => setEditGender(e.target.value as GenderCode)}
                  className={modalInputClass}
                >
                  <option value="Pa">Putra (Pa)</option>
                  <option value="Pi">Putri (Pi)</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#E5CDD5] mb-1">
                  No. HP / WhatsApp
                </label>
                <input
                  type="tel"
                  value={editTelepon}
                  onChange={(e) => setEditTelepon(e.target.value)}
                  className={modalInputClass}
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#E5CDD5] mb-1">Golongan</label>
                <select
                  value={editGolongan}
                  onChange={(e) =>
                    setEditGolongan(
                      e.target.value as 'Siaga' | 'Penggalang' | 'Penegak' | 'Pandega'
                    )
                  }
                  className={modalInputClass}
                >
                  <option value="Siaga">Siaga</option>
                  <option value="Penggalang">Penggalang</option>
                  <option value="Penegak">Penegak</option>
                  <option value="Pandega">Pandega</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#E5CDD5] mb-1">Tingkatan</label>
                <select
                  value={editTingkatan}
                  onChange={(e) =>
                    setEditTingkatan(
                      e.target.value as 'Calon' | 'Bantara' | 'Laksana' | 'Garuda' | '-'
                    )
                  }
                  className={modalInputClass}
                >
                  <option value="Calon">Calon</option>
                  <option value="Bantara">Bantara</option>
                  <option value="Laksana">Laksana</option>
                  <option value="Garuda">Garuda</option>
                  <option value="-">-</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#E5CDD5] mb-1">
                  Ambalan / Satuan
                </label>
                <select
                  value={editAmbalan}
                  onChange={(e) => setEditAmbalan(e.target.value)}
                  className={modalInputClass}
                >
                  {organisasiOptions.map((orgName) => (
                    <option key={orgName} value={orgName}>
                      {orgName}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#E5CDD5] mb-1">Pangkalan</label>
                <input
                  type="text"
                  value={editPangkalan}
                  onChange={(e) => setEditPangkalan(e.target.value)}
                  className={modalInputClass}
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-[#331520]">
              <button
                type="button"
                onClick={() => setEditingAccount(null)}
                className="px-4 py-2 rounded-xl bg-[#16070C] border border-[#4E2231] text-xs font-semibold text-[#DFC7CF]"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={savingAccountEdit}
                className="px-5 py-2 rounded-xl bg-gradient-to-r from-[#800020] to-[#4C0519] text-white text-xs font-semibold disabled:opacity-60"
              >
                {savingAccountEdit ? 'Menyimpan...' : 'Simpan Perubahan'}
              </button>
            </div>
          </form>
        )}
      </Modal>

      {/* Confirm Delete Member Account Modal */}
      <Modal
        isOpen={Boolean(confirmDeleteAccount)}
        onClose={() => setConfirmDeleteAccount(null)}
        title="Hapus Akun Anggota"
        maxWidthClass="max-w-md"
      >
        {confirmDeleteAccount && (
          <div className="space-y-4">
            <p className="text-sm text-[#DFC7CF]">
              Cabut pendaftaran akun Google{' '}
              <strong className="text-white">{confirmDeleteAccount.email}</strong> (
              {confirmDeleteAccount.nama})? Anggota harus melengkapi pendaftaran ulang saat membuka
              aplikasi lagi.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmDeleteAccount(null)}
                className="px-4 py-2 rounded-xl bg-[#16070C] border border-[#4E2231] text-xs font-semibold text-[#DFC7CF]"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleDeleteAccount}
                className="px-4 py-2 rounded-xl bg-rose-700 hover:bg-rose-600 text-white text-xs font-semibold"
              >
                Hapus Akun
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* Modal Detail Poin Aktivitas Anggota */}
      <Modal
        isOpen={Boolean(selectedDetailEntry)}
        onClose={() => setDetailLeaderboardUid(null)}
        title={selectedDetailEntry?.account.nama || 'Rincian Poin Aktivitas'}
        subtitle={
          selectedDetailEntry
            ? `Peringkat #${selectedDetailEntry.rank} · ${selectedDetailEntry.tier.label} · ${selectedDetailEntry.account.ambalan}`
            : undefined
        }
        maxWidthClass="max-w-xl"
      >
        {selectedDetailEntry && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-center tabular-nums">
              <div className="rounded-xl bg-[#16070C] border border-[#3D1A26] p-3">
                <div className="text-lg font-extrabold text-amber-400">
                  {selectedDetailEntry.totalPoints}
                </div>
                <div className="text-[11px] text-[#B894A1]">Total Poin</div>
              </div>
              <div className="rounded-xl bg-[#16070C] border border-[#3D1A26] p-3">
                <div className="text-lg font-extrabold text-white">
                  {selectedDetailEntry.appPoints}
                </div>
                <div className="text-[11px] text-[#B894A1]">Poin Aplikasi</div>
              </div>
              <div className="rounded-xl bg-[#16070C] border border-[#3D1A26] p-3">
                <div className="text-lg font-extrabold text-emerald-400">
                  {selectedDetailEntry.checkInPoints}
                </div>
                <div className="text-[11px] text-[#B894A1]">
                  Cek-In ({selectedDetailEntry.checkInCount}x)
                </div>
              </div>
              <div className="rounded-xl bg-[#16070C] border border-[#3D1A26] p-3">
                <div className="text-lg font-extrabold text-rose-300">
                  {selectedDetailEntry.karierPoints}
                </div>
                <div className="text-[11px] text-[#B894A1]">Karier &amp; Diklat</div>
              </div>
            </div>

            <div className="rounded-xl bg-[#16070C] border border-[#3D1A26] p-3.5 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs tabular-nums">
              <div>
                <div className="text-[#9C7683]">Harian</div>
                <div className="font-bold text-white mt-0.5">
                  {selectedDetailEntry.dailyVisits} hari ({selectedDetailEntry.streak} streak)
                </div>
              </div>
              <div>
                <div className="text-[#9C7683]">Berita Dibaca</div>
                <div className="font-bold text-white mt-0.5">
                  {selectedDetailEntry.beritaReadCount} artikel
                </div>
              </div>
              <div>
                <div className="text-[#9C7683]">Berita Dibagikan</div>
                <div className="font-bold text-white mt-0.5">
                  {selectedDetailEntry.beritaShareCount} kali
                </div>
              </div>
              <div>
                <div className="text-[#9C7683]">Bonus Pengurus</div>
                <div className="font-bold text-amber-300 mt-0.5">
                  {selectedDetailEntry.bonusPoints >= 0 ? '+' : ''}
                  {selectedDetailEntry.bonusPoints} poin
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <div className="text-xs font-bold text-[#E5CDD5]">Riwayat Aktivitas Terbaru</div>
              {selectedDetailEntry.recentActivities.length === 0 ? (
                <div className="rounded-xl bg-[#16070C] border border-[#3D1A26] p-4 text-center text-xs text-[#9C7683]">
                  Belum ada aktivitas tercatat di aplikasi anggota.
                </div>
              ) : (
                <div className="max-h-60 overflow-y-auto divide-y divide-[#331520] rounded-xl bg-[#16070C] border border-[#3D1A26]">
                  {selectedDetailEntry.recentActivities.map((act) => (
                    <div
                      key={act.id}
                      className="px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="font-semibold text-white truncate">{act.label}</div>
                        <div className="text-[11px] text-[#9C7683] tabular-nums">
                          {formatIndonesianDate(act.timestamp.slice(0, 10))}
                        </div>
                      </div>
                      <span
                        className={`font-extrabold tabular-nums shrink-0 ${
                          act.points >= 0 ? 'text-emerald-400' : 'text-rose-400'
                        }`}
                      >
                        {act.points >= 0 ? `+${act.points}` : act.points}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="flex flex-wrap justify-between gap-2 pt-2 border-t border-[#331520]">
              {permissions.canEdit ? (
                <button
                  type="button"
                  onClick={() => {
                    const target = selectedDetailEntry;
                    setDetailLeaderboardUid(null);
                    openBonusModal(target);
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-[#800020] to-[#4C0519] text-white text-xs font-semibold"
                >
                  <Gift className="w-3.5 h-3.5" />
                  <span>Beri / Sesuaikan Poin</span>
                </button>
              ) : (
                <span />
              )}
              <button
                type="button"
                onClick={() => setDetailLeaderboardUid(null)}
                className="px-4 py-2 rounded-xl bg-[#16070C] border border-[#4E2231] text-xs font-semibold text-[#DFC7CF]"
              >
                Tutup
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* Modal Beri / Sesuaikan Poin Aktivitas Anggota */}
      <Modal
        isOpen={Boolean(bonusTargetEntry)}
        onClose={() => setBonusTargetEntry(null)}
        title="Kelola Poin Aktivitas Anggota"
        subtitle={
          bonusTargetEntry
            ? `${bonusTargetEntry.account.nama} · Total saat ini ${bonusTargetEntry.totalPoints} poin`
            : undefined
        }
        maxWidthClass="max-w-md"
      >
        {bonusTargetEntry && (
          <form onSubmit={handleSubmitBonusPoints} className="space-y-4">
            <div className="space-y-1.5">
              <div className="text-xs font-medium text-[#E5CDD5]">Pilihan Cepat</div>
              <div className="grid grid-cols-4 gap-2">
                {[10, 25, 50, -10].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setBonusPointsInput(String(preset))}
                    className={`py-2 rounded-xl border text-xs font-bold tabular-nums transition-colors ${
                      Number(bonusPointsInput) === preset
                        ? 'bg-[#800020] border-[#9B1234] text-white'
                        : 'bg-[#16070C] border-[#4E2231] text-[#DFC7CF] hover:text-white'
                    }`}
                  >
                    {preset > 0 ? `+${preset}` : preset}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#E5CDD5] mb-1">
                Jumlah Poin (+/-) <span className="text-rose-400">*</span>
              </label>
              <input
                type="number"
                required
                step="1"
                value={bonusPointsInput}
                onChange={(e) => setBonusPointsInput(e.target.value)}
                className={modalInputClass}
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#E5CDD5] mb-1">
                Keterangan / Alasan
              </label>
              <input
                type="text"
                value={bonusReasonInput}
                onChange={(e) => setBonusReasonInput(e.target.value)}
                placeholder="Contoh: Aktif latihan rutin / Petugas upacara"
                className={modalInputClass}
              />
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-[#331520]">
              <button
                type="button"
                onClick={() => setBonusTargetEntry(null)}
                className="px-4 py-2 rounded-xl bg-[#16070C] border border-[#4E2231] text-xs font-semibold text-[#DFC7CF]"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={savingBonusPoints}
                className="px-5 py-2 rounded-xl bg-gradient-to-r from-[#800020] to-[#4C0519] text-white text-xs font-semibold disabled:opacity-60"
              >
                {savingBonusPoints ? 'Menyimpan...' : 'Simpan Poin'}
              </button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
};
