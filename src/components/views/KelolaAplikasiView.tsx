import React, { useEffect, useMemo, useRef, useState } from 'react';
import { collection, limit, onSnapshot, query } from 'firebase/firestore';
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  Gift,
  KeyRound,
  Loader2,
  Monitor,
  Newspaper,
  Pencil,
  Plus,
  QrCode,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  Tablet,
  Trash2,
  Upload,
  UserCheck,
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { INITIAL_SEED_DATA } from '../../data/seedData';
import { PWAInstallState } from '../../hooks/usePWAInstall';
import { db, FIRESTORE_COLLECTIONS } from '../../lib/firebase';
import {
  AccountType,
  Agenda,
  Anggota,
  BeritaItem,
  BeritaKategori,
  CheckInResult,
  GenderCode,
  MemberAccountProfile,
  MemberActivityCategory,
  PartisipanKarier,
  PeminjamanInventaris,
  PengaturanAgenda,
  PesertaAgenda,
  RencanaKegiatan,
  SipramukaData,
  SubmenuId,
  UserPermissions,
} from '../../types/sipramuka';
import {
  awardAdminMemberBonus,
  buildMemberLeaderboard,
  MemberLeaderboardEntry,
} from '../../utils/activityPoints';
import { todayISODate } from '../../utils/exportUtils';
import { compressImageDataUrlForFirestore } from '../../utils/firestoreSync';
import { deleteMemberAccount, saveMemberAccount } from '../../utils/memberAuthSync';
import { KelolaPengaturanSection } from '../kelola/KelolaPengaturanSection';
import { KelolaUserSection } from '../kelola/KelolaUserSection';
import { KelolaWebsiteSection } from '../kelola/KelolaWebsiteSection';
import { Modal } from '../Modal';
import { MemberAppView, MemberTabId } from './MemberAppView';
import { OrgAppView } from './OrgAppView';

export type ProfileSubView = 'menu' | 'data-anggota' | 'kta' | 'pengaturan';

interface KelolaAplikasiViewProps {
  activeSubmenu: SubmenuId;
  data: SipramukaData;
  focusedAgendaId?: number | null;
  onClearFocusedAgenda?: () => void;
  permissions: UserPermissions;
  themeMode?: 'dark' | 'light';
  pwaInstall?: PWAInstallState;
  authToken?: string;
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
  onToggleTheme?: (mode: 'dark' | 'light') => void;
  onSelectSubmenu: (submenuId: SubmenuId) => void;
  onAddBerita: (payload: Omit<BeritaItem, 'id'>) => void;
  onUpdateBerita: (id: number, updates: Partial<BeritaItem>) => void;
  onDeleteBerita: (id: number) => void;
  onAddAgenda?: (payload: Omit<Agenda, 'id'>) => void;
  onUpdateAgenda: (id: number, updates: Partial<Agenda>) => void;
  onDeleteAgenda?: (id: number) => void;
  onAddAnggota?: (payload: Omit<Anggota, 'id'>) => void;
  onUpdateAnggota: (id: number, updates: Partial<Anggota>) => void;
  onAddPartisipanKarier?: (payload: Omit<PartisipanKarier, 'id'>) => void;
  onUpdatePartisipanKarier?: (id: number, updates: Partial<PartisipanKarier>) => void;
  onUpdatePeminjamanInventaris?: (id: number, updates: Partial<PeminjamanInventaris>) => void;
  onAddRencanaKegiatan?: (payload: Omit<RencanaKegiatan, 'id'>) => void;
  onUpdateRencanaKegiatan?: (id: number, updates: Partial<RencanaKegiatan>) => void;
  onDeleteRencanaKegiatan?: (id: number) => void;
  onAddPesertaAgenda?: (
    payload: Omit<PesertaAgenda, 'id' | 'kodeTiket' | 'checkin' | 'waktuCheckin'> & {
      kodeTiket?: string;
    }
  ) => void;
  onMarkPesertaIzin?: (payload: {
    acara: string;
    nama: string;
    nta: string;
    sangga?: string;
    keteranganIzin: string;
  }) => void;
  onUpdatePengaturan: (updates: Partial<PengaturanAgenda>) => void;
  onCheckInByCode?: (kodeOrNta: string, targetAgendaName?: string) => CheckInResult;
  onUndoCheckIn?: (pesertaId: number) => void;
  onPreviewQrScan?: (code: string) => void;
  onOpenMemberApp: (context?: {
    tab?: 'beranda' | 'agenda' | 'notifikasi' | 'leaderboard' | 'profil';
    profileKey?: string;
    profileSubView?: ProfileSubView;
  }) => void;
  onOpenOrgApp?: () => void;
  onNotify: (msg: string, type: 'success' | 'error' | 'info') => void;
}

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

const modalInputClass =
  'w-full px-3.5 py-2.5 rounded-xl border border-[#4E2231] bg-[#16070C] text-[#FAF2F5] placeholder:text-[#9C7683] text-sm focus:outline-none focus:border-[#800020] transition-colors';

function mapSubmenuToMemberTab(submenu: SubmenuId): MemberTabId {
  if (submenu === 'agenda-aplikasi') return 'agenda';
  if (submenu === 'notifikasi-aplikasi') return 'notifikasi';
  if (submenu === 'leaderboard-aplikasi') return 'leaderboard';
  if (submenu === 'profil-aplikasi') return 'profil';
  return 'beranda';
}

export const KelolaAplikasiView: React.FC<KelolaAplikasiViewProps> = ({
  activeSubmenu,
  data,
  permissions,
  themeMode = 'dark',
  pwaInstall,
  authToken,
  authUser,
  onUpdateAuthAccount,
  onToggleTheme,
  onSelectSubmenu,
  onAddBerita,
  onUpdateBerita,
  onDeleteBerita,
  onAddAgenda,
  onUpdateAgenda,
  onDeleteAgenda,
  onAddAnggota,
  onUpdateAnggota,
  onAddPartisipanKarier,
  onUpdatePartisipanKarier,
  onUpdatePeminjamanInventaris,
  onAddRencanaKegiatan,
  onUpdateRencanaKegiatan,
  onDeleteRencanaKegiatan,
  onAddPesertaAgenda,
  onMarkPesertaIzin,
  onUpdatePengaturan,
  onCheckInByCode,
  onUndoCheckIn,
  onPreviewQrScan,
  onOpenMemberApp,
  onOpenOrgApp,
  onNotify,
}) => {
  const activeTab:
    | 'aplikasi-anggota'
    | 'aplikasi-organisasi'
    | 'website-aplikasi'
    | 'kelola-user'
    | 'pengaturan-aplikasi' =
    activeSubmenu === 'aplikasi-organisasi'
      ? 'aplikasi-organisasi'
      : activeSubmenu === 'website-aplikasi'
        ? 'website-aplikasi'
        : activeSubmenu === 'kelola-user'
          ? 'kelola-user'
          : activeSubmenu === 'pengaturan-aplikasi'
            ? 'pengaturan-aplikasi'
            : 'aplikasi-anggota';

  const embeddedInitialTab = mapSubmenuToMemberTab(activeSubmenu);
  const [previewViewport, setPreviewViewport] = useState<'desktop' | 'tablet' | 'mobile'>(
    'desktop'
  );

  // === Real-time Member Accounts (bounded query) ===
  const [memberAccounts, setMemberAccounts] = useState<MemberAccountProfile[]>([]);
  const [accountsLoading, setAccountsLoading] = useState(true);

  useEffect(() => {
    setAccountsLoading(true);
    const accountsQuery = query(
      collection(db, FIRESTORE_COLLECTIONS.memberAccounts),
      limit(500)
    );
    const unsub = onSnapshot(
      accountsQuery,
      (snap) => {
        const rows = snap.docs.map((d) => d.data() as MemberAccountProfile);
        rows.sort((a, b) => (b.registeredAt || '').localeCompare(a.registeredAt || ''));
        setMemberAccounts(rows);
        setAccountsLoading(false);
      },
      (err) => {
        setAccountsLoading(false);
        console.warn('Gagal memuat akun anggota:', err);
      }
    );
    return () => unsub();
  }, []);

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

  const orgAccounts = useMemo(
    () => memberAccounts.filter((acc) => acc.accountRole === 'ambalan'),
    [memberAccounts]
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
  const orgAppUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/?app=organisasi`
      : '/?app=organisasi';

  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const handleCopyLink = async (url: string, key: string, successMessage: string) => {
    try {
      await navigator.clipboard.writeText(url);
      setCopiedKey(key);
      onNotify(successMessage, 'success');
      window.setTimeout(() => setCopiedKey((curr) => (curr === key ? null : curr)), 2000);
    } catch {
      onNotify('Gagal menyalin tautan ke clipboard.', 'error');
    }
  };

  // === QR Invite Modal ===
  const [isQrModalOpen, setIsQrModalOpen] = useState(false);
  const qrContainerRef = useRef<HTMLDivElement | null>(null);

  const handleDownloadAppQr = () => {
    const svg = qrContainerRef.current?.querySelector('svg');
    if (!svg) return;
    const svgData = new XMLSerializer().serializeToString(svg);
    const svgBlob = new Blob([svgData], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(svgBlob);
    const img = new Image();
    const appTitle = data.pengaturanAgenda.memberAppName || 'SIPRAM';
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
      ctx.font = 'bold 26px "One UI Sans", "One UI Sans App VF", "OneUI Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`Aplikasi Anggota ${appTitle}`, canvas.width / 2, 608);
      ctx.fillStyle = '#6B7280';
      ctx.font = '18px "One UI Sans", "One UI Sans App VF", "OneUI Sans", sans-serif';
      ctx.fillText(
        data.pengaturanAgenda.namaGugusDepan || 'Pindai untuk membuka Aplikasi Anggota',
        canvas.width / 2,
        646
      );
      const link = document.createElement('a');
      link.href = canvas.toDataURL('image/png');
      link.download = `QR-Aplikasi-Anggota-${appTitle.replace(/\s+/g, '-')}.png`;
      link.click();
      URL.revokeObjectURL(url);
      onNotify('QR Code Aplikasi Anggota berhasil diunduh.', 'success');
    };
    img.src = url;
  };

  // === Edit Member Account & Role Modal ===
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
  const [editAccountRole, setEditAccountRole] = useState<'anggota' | 'ambalan'>('anggota');
  const [savingAccountEdit, setSavingAccountEdit] = useState(false);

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
    setEditAccountRole(acc.accountRole === 'ambalan' ? 'ambalan' : 'anggota');
  };

  const handleSaveAccountEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingAccount) return;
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
        accountRole: editAccountRole,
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
      setMemberAccounts((prev) =>
        prev.map((acc) => (acc.uid === updatedProfile.uid ? updatedProfile : acc))
      );
      onNotify(`Akun ${updatedProfile.nama} berhasil diperbarui.`, 'success');
      setEditingAccount(null);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Gagal memperbarui akun.', 'error');
    } finally {
      setSavingAccountEdit(false);
    }
  };

  // === Delete Account Helper & Modal ===
  const [confirmDeleteAccount, setConfirmDeleteAccount] = useState<MemberAccountProfile | null>(
    null
  );

  const handleDeleteMemberByUid = async (uid: string) => {
    if (authToken) {
      const res = await fetch('/api/auth/admin-delete-member', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ uid }),
      });
      const json = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (!res.ok || !json.ok) {
        throw new Error(json.error || 'Gagal menghapus akun dari server.');
      }
    } else {
      await deleteMemberAccount(uid);
    }
    setMemberAccounts((prev) => prev.filter((acc) => acc.uid !== uid));
  };

  const handleDeleteAccount = async () => {
    if (!confirmDeleteAccount) return;
    try {
      await handleDeleteMemberByUid(confirmDeleteAccount.uid);
      onNotify(
        `Akun ${confirmDeleteAccount.email} dihapus permanen dan siap dibuat ulang jika diperlukan.`,
        'info'
      );
      setConfirmDeleteAccount(null);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Gagal menghapus akun.', 'error');
    }
  };

  // === Reset Password Default & Resend Welcome Email ===
  const [resendingUid, setResendingUid] = useState<string | null>(null);
  const [provisionedCredsModal, setProvisionedCredsModal] = useState<{
    nama: string;
    email: string;
    username: string;
    password: string;
    loginUrl: string;
    emailSent: boolean;
    emailError?: string;
    titleOverride?: string;
  } | null>(null);

  const handleResendCredentials = async (acc: MemberAccountProfile) => {
    if (!authToken) {
      onNotify('Sesi admin diperlukan untuk mengirim ulang akun.', 'error');
      return;
    }
    setResendingUid(acc.uid);
    try {
      const res = await fetch('/api/auth/admin-provision-member', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          uid: acc.uid,
          anggotaId: acc.anggotaId,
          nta: acc.nta,
          nama: acc.nama,
          email: acc.email,
          gender: acc.gender,
          golongan: acc.golongan,
          tingkatan: acc.tingkatan,
          ambalan: acc.ambalan,
          pangkalan: acc.pangkalan,
          noTelepon: acc.noTelepon,
          alamatLengkap: acc.alamatLengkap,
          accountRole: acc.accountRole === 'ambalan' ? 'ambalan' : 'anggota',
          appOrigin: typeof window !== 'undefined' ? window.location.origin : '',
          resetIfExists: true,
        }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        account?: MemberAccountProfile;
        credentials?: { username: string; password: string; loginUrl: string };
        emailSent?: boolean;
        emailError?: string;
        error?: string;
      };
      if (!res.ok || !json.ok || !json.credentials) {
        onNotify(json.error || 'Gagal membuat ulang akun default.', 'error');
        return;
      }
      if (json.account) {
        setMemberAccounts((prev) => {
          const exists = prev.some((item) => item.uid === json.account!.uid);
          return exists
            ? prev.map((item) => (item.uid === json.account!.uid ? json.account! : item))
            : [json.account!, ...prev];
        });
      }
      setProvisionedCredsModal({
        nama: acc.nama,
        email: acc.email,
        username: json.credentials.username,
        password: json.credentials.password,
        loginUrl: json.credentials.loginUrl,
        emailSent: Boolean(json.emailSent),
        emailError: json.emailError,
      });
      if (json.emailSent) {
        onNotify(
          `Password default baru & username terkirim ke ${acc.email}.`,
          'success'
        );
      } else {
        onNotify(
          `Password default baru dibuat untuk ${acc.nama}, tetapi email belum terkirim otomatis.`,
          'info'
        );
      }
    } catch {
      onNotify('Koneksi ke server akun anggota gagal.', 'error');
    } finally {
      setResendingUid(null);
    }
  };

  // === Admin Create / Re-create Member Account Modal ===
  const [isCreateMemberOpen, setIsCreateMemberOpen] = useState(false);
  const [selectedExistingAnggotaId, setSelectedExistingAnggotaId] = useState<string>('');
  const [createMemberNama, setCreateMemberNama] = useState('');
  const [createMemberEmail, setCreateMemberEmail] = useState('');
  const [createMemberUsername, setCreateMemberUsername] = useState('');
  const [createMemberPassword, setCreateMemberPassword] = useState('');
  const [showCreateMemberPassword, setShowCreateMemberPassword] = useState(false);
  const [createMemberNta, setCreateMemberNta] = useState('');
  const [createMemberPhone, setCreateMemberPhone] = useState('');
  const [createMemberGender, setCreateMemberGender] = useState<GenderCode>('Pa');
  const [createMemberGolongan, setCreateMemberGolongan] = useState<
    'Siaga' | 'Penggalang' | 'Penegak' | 'Pandega'
  >('Penegak');
  const [createMemberTingkatan, setCreateMemberTingkatan] = useState<
    'Calon' | 'Bantara' | 'Laksana' | 'Garuda' | '-'
  >('Calon');
  const [createMemberAmbalan, setCreateMemberAmbalan] = useState('');
  const [createMemberPangkalan, setCreateMemberPangkalan] = useState('');
  const [createMemberResetIfExists, setCreateMemberResetIfExists] = useState(true);
  const [createMemberSendEmail, setCreateMemberSendEmail] = useState(true);
  const [savingCreateMember, setSavingCreateMember] = useState(false);

  const generateRandomPasswordString = () => {
    const upper = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
    const lower = 'abcdefghjkmnpqrstuvwxyz';
    const digits = '23456789';
    const all = upper + lower + digits;
    const randomIndex = (max: number) => {
      if (typeof window !== 'undefined' && window.crypto?.getRandomValues) {
        const arr = new Uint32Array(1);
        window.crypto.getRandomValues(arr);
        return arr[0] % max;
      }
      return Math.floor(Math.random() * max);
    };
    const chars: string[] = [
      upper[randomIndex(upper.length)],
      upper[randomIndex(upper.length)],
      lower[randomIndex(lower.length)],
      lower[randomIndex(lower.length)],
      digits[randomIndex(digits.length)],
      digits[randomIndex(digits.length)],
    ];
    while (chars.length < 10) {
      chars.push(all[randomIndex(all.length)]);
    }
    for (let i = chars.length - 1; i > 0; i -= 1) {
      const j = randomIndex(i + 1);
      const tmp = chars[i];
      chars[i] = chars[j];
      chars[j] = tmp;
    }
    return chars.join('');
  };

  const generateRandomUsernameFromName = (name: string) => {
    const base =
      name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '.')
        .replace(/^\.+|\.+$/g, '')
        .slice(0, 18) || 'anggota';
    const num = Math.floor(100 + Math.random() * 900);
    return `${base}.${num}`;
  };

  const openCreateMemberModal = () => {
    setSelectedExistingAnggotaId('');
    setCreateMemberNama('');
    setCreateMemberEmail('');
    setCreateMemberUsername('');
    setCreateMemberPassword('');
    setShowCreateMemberPassword(false);
    setCreateMemberNta('');
    setCreateMemberPhone('');
    setCreateMemberGender('Pa');
    setCreateMemberGolongan('Penegak');
    setCreateMemberTingkatan('Calon');
    setCreateMemberAmbalan(organisasiOptions[0] || '');
    setCreateMemberPangkalan(data.pengaturanAgenda.namaGugusDepan || '');
    setCreateMemberResetIfExists(true);
    setCreateMemberSendEmail(true);
    setIsCreateMemberOpen(true);
  };

  const handleSelectExistingAnggotaForAccount = (idStr: string) => {
    setSelectedExistingAnggotaId(idStr);
    const idNum = Number(idStr);
    const found = data.anggota.find((a) => a.id === idNum);
    if (!found) return;
    setCreateMemberNama(found.nama || '');
    setCreateMemberEmail(found.email || '');
    setCreateMemberNta(found.nta || '');
    setCreateMemberPhone(found.noTelepon || '');
    setCreateMemberGender(found.gender === 'Pi' ? 'Pi' : 'Pa');
    setCreateMemberGolongan(found.golongan || 'Penegak');
    setCreateMemberTingkatan(found.tingkatan || 'Calon');
    setCreateMemberAmbalan(found.ambalan || organisasiOptions[0] || '');
    setCreateMemberPangkalan(found.pangkalan || data.pengaturanAgenda.namaGugusDepan || '');
  };

  const handleSubmitCreateMember = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authToken) {
      onNotify('Sesi admin diperlukan untuk membuat akun anggota.', 'error');
      return;
    }
    const cleanNama = createMemberNama.trim();
    const cleanEmail = createMemberEmail.trim().toLowerCase();
    const cleanUsername = createMemberUsername.trim();
    const cleanPassword = createMemberPassword;

    if (cleanNama.length < 2) {
      onNotify('Nama lengkap anggota minimal 2 karakter.', 'error');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(cleanEmail) || cleanEmail.endsWith('.local')) {
      onNotify('Masukkan alamat email anggota yang valid.', 'error');
      return;
    }
    if (cleanUsername && !/^[a-zA-Z0-9._-]{3,40}$/.test(cleanUsername)) {
      onNotify(
        'Username harus 3–40 karakter (huruf, angka, titik, garis bawah, atau tanda hubung).',
        'error'
      );
      return;
    }
    if (cleanPassword && (cleanPassword.length < 6 || cleanPassword.length > 128)) {
      onNotify('Kata sandi harus terdiri dari 6–128 karakter.', 'error');
      return;
    }

    setSavingCreateMember(true);
    try {
      const selectedAnggotaId = selectedExistingAnggotaId
        ? Number(selectedExistingAnggotaId)
        : undefined;
      const res = await fetch('/api/auth/admin-provision-member', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          ...(selectedAnggotaId && Number.isFinite(selectedAnggotaId)
            ? { anggotaId: selectedAnggotaId }
            : {}),
          nama: cleanNama,
          email: cleanEmail,
          ...(cleanUsername ? { username: cleanUsername } : {}),
          ...(cleanPassword ? { password: cleanPassword } : {}),
          nta: createMemberNta.trim() || '-',
          noTelepon: createMemberPhone.trim(),
          gender: createMemberGender,
          golongan: createMemberGolongan,
          tingkatan: createMemberTingkatan,
          ambalan: createMemberAmbalan.trim() || organisasiOptions[0] || 'DKR Selaawi',
          pangkalan: createMemberPangkalan.trim(),
          accountRole: 'anggota',
          resetIfExists: createMemberResetIfExists,
          sendEmail: createMemberSendEmail,
          appOrigin: typeof window !== 'undefined' ? window.location.origin : '',
        }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        account?: MemberAccountProfile;
        credentials?: { username: string; password: string; loginUrl: string };
        emailSent?: boolean;
        emailError?: string;
        error?: string;
      };
      if (!res.ok || !json.ok || !json.credentials) {
        onNotify(json.error || 'Gagal membuat akun anggota.', 'error');
        return;
      }
      if (json.account) {
        setMemberAccounts((prev) => {
          const exists = prev.some((item) => item.uid === json.account!.uid);
          return exists
            ? prev.map((item) => (item.uid === json.account!.uid ? json.account! : item))
            : [json.account!, ...prev];
        });
      }
      setIsCreateMemberOpen(false);
      setProvisionedCredsModal({
        nama: cleanNama,
        email: cleanEmail,
        username: json.credentials.username,
        password: json.credentials.password,
        loginUrl: json.credentials.loginUrl,
        emailSent: Boolean(json.emailSent),
        emailError: json.emailError,
        titleOverride: 'Akun Anggota Berhasil Dibuat',
      });
      onNotify(
        json.emailSent
          ? `Akun ${cleanNama} berhasil dibuat & dikirim ke ${cleanEmail}.`
          : `Akun ${cleanNama} berhasil dibuat. Salin kredensial untuk dibagikan.`,
        'success'
      );
    } catch {
      onNotify('Gagal terhubung ke server saat membuat akun anggota.', 'error');
    } finally {
      setSavingCreateMember(false);
    }
  };

  // === Admin Change Credentials Modal (Username, Email & Password — Anggota & Organisasi) ===
  const [passwordTargetAccount, setPasswordTargetAccount] = useState<MemberAccountProfile | null>(
    null
  );
  const [newUsernameInput, setNewUsernameInput] = useState('');
  const [newEmailInput, setNewEmailInput] = useState('');
  const [newPasswordInput, setNewPasswordInput] = useState('');
  const [confirmPasswordInput, setConfirmPasswordInput] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [sendPasswordEmail, setSendPasswordEmail] = useState(false);
  const [savingPasswordChange, setSavingPasswordChange] = useState(false);

  const openChangePasswordModal = (acc: MemberAccountProfile) => {
    setPasswordTargetAccount(acc);
    setNewUsernameInput(acc.username || '');
    setNewEmailInput(acc.email || '');
    setNewPasswordInput('');
    setConfirmPasswordInput('');
    setShowNewPassword(false);
    setSendPasswordEmail(Boolean(acc.email && !acc.email.endsWith('.local')));
  };

  const handleGenerateQuickPassword = () => {
    const generated = generateRandomPasswordString();
    setNewPasswordInput(generated);
    setConfirmPasswordInput(generated);
    setShowNewPassword(true);
  };

  const handleGenerateQuickUsername = () => {
    if (!passwordTargetAccount) return;
    const baseName =
      passwordTargetAccount.accountRole === 'ambalan'
        ? passwordTargetAccount.ambalan || passwordTargetAccount.nama
        : passwordTargetAccount.nama;
    setNewUsernameInput(generateRandomUsernameFromName(baseName));
  };

  const handleSubmitPasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!passwordTargetAccount) return;
    if (!authToken) {
      onNotify('Sesi admin diperlukan untuk mengubah kredensial akun.', 'error');
      return;
    }

    const cleanUsername = newUsernameInput.trim();
    const cleanEmail = newEmailInput.trim().toLowerCase();
    const isGoogleOnly = passwordTargetAccount.authProvider === 'google';

    if (cleanUsername && !/^[a-zA-Z0-9._-]{3,40}$/.test(cleanUsername)) {
      onNotify(
        'Username harus 3–40 karakter (huruf, angka, titik, garis bawah, atau tanda hubung).',
        'error'
      );
      return;
    }
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(cleanEmail) || cleanEmail.endsWith('.local')) {
      onNotify('Format alamat email akun tidak valid.', 'error');
      return;
    }
    if (isGoogleOnly && !newPasswordInput) {
      onNotify(
        'Akun ini belum memiliki kata sandi sistem. Masukkan kata sandi baru (minimal 6 karakter).',
        'error'
      );
      return;
    }
    if (newPasswordInput && (newPasswordInput.length < 6 || newPasswordInput.length > 128)) {
      onNotify('Kata sandi baru harus terdiri dari 6–128 karakter.', 'error');
      return;
    }
    if ((newPasswordInput || confirmPasswordInput) && newPasswordInput !== confirmPasswordInput) {
      onNotify('Konfirmasi kata sandi baru tidak cocok.', 'error');
      return;
    }

    setSavingPasswordChange(true);
    try {
      const res = await fetch('/api/auth/admin-update-member-credentials', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          uid: passwordTargetAccount.uid,
          email: passwordTargetAccount.email,
          newEmail:
            cleanEmail !== (passwordTargetAccount.email || '').trim().toLowerCase()
              ? cleanEmail
              : undefined,
          newUsername: cleanUsername || undefined,
          ...(newPasswordInput ? { newPassword: newPasswordInput } : {}),
          sendEmail: Boolean(newPasswordInput && sendPasswordEmail),
          appOrigin: typeof window !== 'undefined' ? window.location.origin : '',
        }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        uid?: string;
        username?: string;
        email?: string;
        accountRole?: 'anggota' | 'ambalan';
        passwordUpdated?: boolean;
        emailSent?: boolean;
        emailError?: string;
        error?: string;
      };

      if (!res.ok || !json.ok) {
        onNotify(json.error || 'Gagal memperbarui kredensial akun.', 'error');
        return;
      }

      const resolvedUsername = json.username || cleanUsername || passwordTargetAccount.username;
      const resolvedEmail = json.email || cleanEmail || passwordTargetAccount.email;
      const targetName =
        passwordTargetAccount.accountRole === 'ambalan'
          ? passwordTargetAccount.ambalan || passwordTargetAccount.nama
          : passwordTargetAccount.nama;

      setMemberAccounts((prev) =>
        prev.map((acc) =>
          acc.uid === passwordTargetAccount.uid
            ? {
                ...acc,
                ...(resolvedUsername ? { username: resolvedUsername } : {}),
                ...(resolvedEmail ? { email: resolvedEmail } : {}),
                ...(newPasswordInput ? { authProvider: 'credentials' } : {}),
                updatedAt: new Date().toISOString(),
              }
            : acc
        )
      );

      if (
        passwordTargetAccount.accountRole !== 'ambalan' &&
        passwordTargetAccount.anggotaId &&
        resolvedEmail &&
        resolvedEmail !== passwordTargetAccount.email
      ) {
        onUpdateAnggota(passwordTargetAccount.anggotaId, { email: resolvedEmail });
      }

      const loginUrl =
        passwordTargetAccount.accountRole === 'ambalan' ? orgAppUrl : memberAppUrl;

      if (newPasswordInput) {
        setProvisionedCredsModal({
          nama: targetName,
          email: resolvedEmail,
          username: resolvedUsername || '-',
          password: newPasswordInput,
          loginUrl,
          emailSent: Boolean(json.emailSent),
          emailError: json.emailError,
          titleOverride: 'Kredensial Login Akun Diperbarui',
        });
      }

      onNotify(
        newPasswordInput
          ? json.emailSent
            ? `Username, email & kata sandi ${targetName} diperbarui dan dikirim ke ${resolvedEmail}.`
            : `Username, email & kata sandi baru untuk ${targetName} berhasil disimpan.`
          : `Username & email untuk ${targetName} berhasil diperbarui.`,
        'success'
      );
      setPasswordTargetAccount(null);
    } catch {
      onNotify('Gagal terhubung ke server saat memperbarui kredensial akun.', 'error');
    } finally {
      setSavingPasswordChange(false);
    }
  };

  // === Bonus Points Modal ===
  const [bonusTargetEntry, setBonusTargetEntry] = useState<MemberLeaderboardEntry | null>(null);
  const [bonusPointsInput, setBonusPointsInput] = useState('25');
  const [bonusReasonInput, setBonusReasonInput] = useState('');
  const [bonusCategory, setBonusCategory] = useState<MemberActivityCategory>('kwartir');
  const [savingBonusPoints, setSavingBonusPoints] = useState(false);

  const openBonusModal = (entry: MemberLeaderboardEntry) => {
    setBonusTargetEntry(entry);
    setBonusPointsInput('25');
    setBonusReasonInput('');
    setBonusCategory(entry.account.accountRole === 'ambalan' ? 'ambalan_unit' : 'kwartir');
  };

  const handleSubmitBonusPoints = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bonusTargetEntry) return;
    if (!permissions.canEdit) {
      onNotify('Akun Anda tidak memiliki izin mengelola poin aktivitas.', 'error');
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
        authUser?.username || data.pengaturanAgenda.namaAdmin,
        bonusCategory
      );
      setMemberAccounts((prev) => prev.map((acc) => (acc.uid === updated.uid ? updated : acc)));
      onNotify(
        `${cleanDelta > 0 ? '+' : ''}${cleanDelta} poin disimpan untuk ${bonusTargetEntry.account.nama}.`,
        'success'
      );
      setBonusTargetEntry(null);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Gagal menyimpan poin aktivitas.', 'error');
    } finally {
      setSavingBonusPoints(false);
    }
  };

  // === Kelola Berita Modal (Admin CRUD preserved without breaking 100% Member View parity) ===
  const [isBeritaManagerOpen, setIsBeritaManagerOpen] = useState(false);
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
  const [beritaSumber, setBeritaSumber] = useState<'Kwartir' | 'Ambalan'>('Kwartir');
  const [beritaAmbalan, setBeritaAmbalan] = useState('');
  const [uploadingCover, setUploadingCover] = useState(false);
  const [confirmDeleteBerita, setConfirmDeleteBerita] = useState<BeritaItem | null>(null);

  const isUsingFallbackBerita = data.berita.length === 0;
  const allBeritaList = useMemo(() => {
    const source = data.berita.length > 0 ? data.berita : INITIAL_SEED_DATA.berita;
    return [...source].sort((a, b) => {
      if (Boolean(a.unggulan) !== Boolean(b.unggulan)) return a.unggulan ? -1 : 1;
      return b.tanggal.localeCompare(a.tanggal) || b.id - a.id;
    });
  }, [data.berita]);

  const openCreateBerita = () => {
    setEditingBeritaId(null);
    setJudul('');
    setKategori('Kegiatan');
    setRingkasan('');
    setIsi('');
    setTanggal(todayISODate());
    setPenulis(data.pengaturanAgenda.namaAdmin || 'Tim Media DKR');
    setGambar(DEFAULT_COVER_OPTIONS[0].url);
    setUnggulan(false);
    setBeritaSumber('Kwartir');
    setBeritaAmbalan(organisasiOptions[0] || '');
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
    setBeritaSumber(item.sumber === 'Ambalan' ? 'Ambalan' : 'Kwartir');
    setBeritaAmbalan(item.ambalan || organisasiOptions[0] || '');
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
      penulis:
        penulis.trim() ||
        (beritaSumber === 'Ambalan' ? beritaAmbalan || 'Ambalan' : 'Tim Media DKR'),
      gambar: gambar.trim() || DEFAULT_COVER_OPTIONS[0].url,
      unggulan,
      sumber: beritaSumber,
      ...(beritaSumber === 'Ambalan'
        ? { ambalan: beritaAmbalan.trim() || organisasiOptions[0] }
        : { ambalan: undefined }),
    };

    if (editingBeritaId !== null && !isUsingFallbackBerita) {
      onUpdateBerita(editingBeritaId, payload);
    } else {
      onAddBerita(payload);
    }
    setIsBeritaFormOpen(false);
    setEditingBeritaId(null);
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

  return (
    <div className="space-y-4">
      {/* =========================================================
          SUBMENU 1: APLIKASI ANGGOTA (100% IDENTIK DENGAN MEMBER VIEW)
         ========================================================= */}
      {activeTab === 'aplikasi-anggota' && (
        <div className="space-y-3.5">
          {/* Compact Professional Admin Toolbar */}
          <div className="news-card rounded-[20px] px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2 className="text-sm sm:text-base font-extrabold news-ink truncate">
                  Aplikasi Anggota (
                  <span className="font-sipram-brand">
                    {data.pengaturanAgenda.memberAppName || 'SIPRAM'}
                  </span>
                  )
                </h2>
                <span
                  className={`px-2 py-0.5 rounded-md text-[10px] font-bold shrink-0 ${
                    data.pengaturanAgenda.memberAppAktif !== false
                      ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300'
                      : 'bg-amber-500/15 text-amber-600 dark:text-amber-300'
                  }`}
                >
                  {data.pengaturanAgenda.memberAppAktif !== false ? 'Aktif' : 'Pemeliharaan'}
                </span>
              </div>
              <p className="text-[11px] news-muted truncate">
                Tampilan langsung 100% sama dengan yang dilihat anggota di perangkat mereka.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setIsBeritaManagerOpen(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border news-hairline hover:border-[#800020]/50 text-xs font-semibold news-ink transition-colors cursor-pointer"
              >
                <Newspaper className="w-3.5 h-3.5 news-accent" />
                <span>Kelola Berita ({data.berita.length})</span>
              </button>

              <div
                role="group"
                aria-label="Pilih ukuran pratinjau"
                className="inline-flex items-center p-0.5 rounded-xl border news-hairline bg-slate-500/5"
              >
                {(
                  [
                    { id: 'desktop', label: 'Desktop', icon: Monitor },
                    { id: 'tablet', label: 'Tablet', icon: Tablet },
                    { id: 'mobile', label: 'Mobile', icon: Smartphone },
                  ] as const
                ).map((mode) => {
                  const Icon = mode.icon;
                  const active = previewViewport === mode.id;
                  return (
                    <button
                      key={mode.id}
                      type="button"
                      onClick={() => setPreviewViewport(mode.id)}
                      title={`Pratinjau ${mode.label}`}
                      aria-pressed={active}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                        active
                          ? 'bg-gradient-to-r from-[#800020] to-[#4C0519] text-white shadow-sm'
                          : 'news-ink-secondary hover:news-ink'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5 shrink-0" />
                      <span className="hidden md:inline">{mode.label}</span>
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => onOpenMemberApp({ tab: embeddedInitialTab })}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-gradient-to-r from-[#800020] to-[#4C0519] hover:from-[#9B1234] hover:to-[#630922] text-white text-xs font-bold shadow-sm transition-all cursor-pointer"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>Layar Penuh</span>
              </button>
            </div>
          </div>

          {/* Embedded EXACT MemberAppView */}
          <MemberAppView
            data={data}
            firebaseUser={null}
            authChecking={false}
            memberProfile={null}
            profileLoading={false}
            themeMode={themeMode}
            pwaInstall={pwaInstall}
            isPreviewMode={true}
            embeddedInAdmin={true}
            previewViewport={previewViewport}
            initialTab={embeddedInitialTab}
            authUser={authUser}
            onUpdateAuthAccount={onUpdateAuthAccount}
            onToggleTheme={onToggleTheme || (() => {})}
            onProfileSaved={() => {}}
            onRegisterMemberAnggota={async () => ({
              ok: false,
              error: 'Gunakan formulir pendaftaran anggota untuk menambah data baru.',
            })}
            onUpdateAnggota={onUpdateAnggota}
            onAddPesertaAgenda={onAddPesertaAgenda || (() => {})}
            onAddBerita={onAddBerita}
            onAddPartisipanKarier={onAddPartisipanKarier}
            onUpdatePartisipanKarier={onUpdatePartisipanKarier}
            onMarkPesertaIzin={onMarkPesertaIzin}
            onPreviewQrScan={onPreviewQrScan}
            onExitToAdminLogin={() => onSelectSubmenu('pengaturan-aplikasi')}
            onNotify={onNotify}
          />
        </div>
      )}

      {/* =========================================================
          SUBMENU 2: APLIKASI ORGANISASI
         ========================================================= */}
      {activeTab === 'aplikasi-organisasi' && (
        <div className="space-y-3.5">
          <div className="news-card rounded-[20px] px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2 className="text-sm sm:text-base font-extrabold news-ink truncate">
                  Aplikasi Organisasi (
                  <span className="font-sipram-brand">
                    {data.pengaturanAgenda.orgAppName || data.pengaturanAgenda.memberAppName || 'SIPRAM'}
                  </span>
                  )
                </h2>
                <span className="px-2 py-0.5 rounded-md text-[10px] font-bold shrink-0 bg-emerald-500/15 text-emerald-600 dark:text-emerald-300">
                  Aktif
                </span>
              </div>
              <p className="text-[11px] news-muted truncate">
                Portal khusus Ambalan/Organisasi dengan navigasi Beranda, Agenda, Tambah Berita, Anggota, dan Profil.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() =>
                  void handleCopyLink(
                    orgAppUrl,
                    'org-app',
                    'Tautan Aplikasi Organisasi berhasil disalin.'
                  )
                }
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border news-hairline hover:border-[#800020]/50 text-xs font-semibold news-ink transition-colors cursor-pointer"
              >
                {copiedKey === 'org-app' ? (
                  <Check className="w-3.5 h-3.5 text-emerald-500" />
                ) : (
                  <Copy className="w-3.5 h-3.5 news-accent" />
                )}
                <span>{copiedKey === 'org-app' ? 'Disalin' : 'Salin Tautan'}</span>
              </button>

              <div
                role="group"
                aria-label="Pilih ukuran pratinjau aplikasi organisasi"
                className="inline-flex items-center p-0.5 rounded-xl border news-hairline bg-slate-500/5"
              >
                {(
                  [
                    { id: 'desktop', label: 'Desktop', icon: Monitor },
                    { id: 'tablet', label: 'Tablet', icon: Tablet },
                    { id: 'mobile', label: 'Mobile', icon: Smartphone },
                  ] as const
                ).map((mode) => {
                  const Icon = mode.icon;
                  const active = previewViewport === mode.id;
                  return (
                    <button
                      key={mode.id}
                      type="button"
                      onClick={() => setPreviewViewport(mode.id)}
                      title={`Pratinjau ${mode.label}`}
                      aria-pressed={active}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                        active
                          ? 'bg-gradient-to-r from-[#800020] to-[#4C0519] text-white shadow-sm'
                          : 'news-ink-secondary hover:news-ink'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5 shrink-0" />
                      <span className="hidden md:inline">{mode.label}</span>
                    </button>
                  );
                })}
              </div>

              {onOpenOrgApp && (
                <button
                  type="button"
                  onClick={onOpenOrgApp}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-gradient-to-r from-[#800020] to-[#4C0519] hover:from-[#9B1234] hover:to-[#630922] text-white text-xs font-bold shadow-sm transition-all cursor-pointer"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Layar Penuh</span>
                </button>
              )}
            </div>
          </div>

          <OrgAppView
            data={data}
            memberAccounts={memberAccounts}
            themeMode={themeMode}
            isPreviewMode={true}
            embeddedInAdmin={true}
            previewViewport={previewViewport}
            onToggleTheme={onToggleTheme}
            onAddBerita={onAddBerita}
            onUpdateBerita={onUpdateBerita}
            onDeleteBerita={onDeleteBerita}
            onAddAgenda={onAddAgenda}
            onUpdateAgenda={onUpdateAgenda}
            onDeleteAgenda={onDeleteAgenda}
            onAddAnggota={onAddAnggota}
            onUpdateAnggota={onUpdateAnggota}
            onUpdatePartisipanKarier={onUpdatePartisipanKarier}
            onUpdatePeminjamanInventaris={onUpdatePeminjamanInventaris}
            onAddRencanaKegiatan={onAddRencanaKegiatan}
            onUpdateRencanaKegiatan={onUpdateRencanaKegiatan}
            onDeleteRencanaKegiatan={onDeleteRencanaKegiatan}
            onCheckInByCode={onCheckInByCode}
            onUndoCheckIn={onUndoCheckIn}
            onExitToLogin={() => onSelectSubmenu('pengaturan-aplikasi')}
            onNotify={onNotify}
          />
        </div>
      )}

      {/* =========================================================
          SUBMENU 3: WEBSITE RESMI
         ========================================================= */}
      {activeTab === 'website-aplikasi' && (
        <KelolaWebsiteSection
          data={data}
          themeMode={themeMode}
          onOpenBeritaManager={() => setIsBeritaManagerOpen(true)}
          onOpenMemberApp={(tab) => onOpenMemberApp({ tab: tab || 'beranda' })}
          onNotify={onNotify}
        />
      )}

      {/* =========================================================
          SUBMENU 4: KELOLA USER
         ========================================================= */}
      {activeTab === 'kelola-user' && (
        <KelolaUserSection
          memberAccounts={memberAccounts}
          organisasiList={data.organisasi}
          leaderboardByUid={leaderboardByUid}
          accountsLoading={accountsLoading}
          permissions={permissions}
          hasFullAdminAccess={true}
          authToken={authToken}
          themeMode={themeMode}
          orgAppUrl={orgAppUrl}
          resendingUid={resendingUid}
          onCreateMemberAccount={openCreateMemberModal}
          onEditAccount={openEditAccount}
          onChangePassword={openChangePasswordModal}
          onResendCredentials={(acc) => void handleResendCredentials(acc)}
          onOpenBonus={openBonusModal}
          onDeleteAccount={setConfirmDeleteAccount}
          onDeleteOrgAccount={handleDeleteMemberByUid}
          onNotify={onNotify}
        />
      )}

      {/* =========================================================
          SUBMENU 3: PENGATURAN
         ========================================================= */}
      {activeTab === 'pengaturan-aplikasi' && (
        <KelolaPengaturanSection
          pengaturan={data.pengaturanAgenda}
          themeMode={themeMode}
          permissions={permissions}
          authToken={authToken}
          adminEmail={authUser?.email}
          pwaInstall={pwaInstall}
          memberAppUrl={memberAppUrl}
          orgAppUrl={orgAppUrl}
          organisasiList={data.organisasi}
          orgAccounts={orgAccounts}
          accountsLoading={accountsLoading}
          onDeleteOrgAccount={handleDeleteMemberByUid}
          onOpenQrModal={() => setIsQrModalOpen(true)}
          onSavePengaturan={onUpdatePengaturan}
          onNotify={onNotify}
        />
      )}

      {/* =========================================================
          MODAL: KELOLA BERITA (CRUD)
         ========================================================= */}
      <Modal
        isOpen={isBeritaManagerOpen}
        onClose={() => setIsBeritaManagerOpen(false)}
        title="Kelola Berita Aplikasi Anggota"
        subtitle="Tambah, edit, atau hapus berita Kwartir maupun kiriman Ambalan"
        maxWidthClass="max-w-3xl"
      >
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-[#B894A1]">
              {isUsingFallbackBerita
                ? 'Saat ini menampilkan 4 berita bawaan. Klik "Muat Template" untuk menyimpannya ke database.'
                : `${data.berita.length} berita aktif tayang di Aplikasi Anggota.`}
            </p>
            <div className="flex items-center gap-2">
              {isUsingFallbackBerita && permissions.canCreate && (
                <button
                  type="button"
                  onClick={handlePublishSeedNewsToCloud}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#16070C] border border-[#4E2231] text-xs font-semibold text-white cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5 text-rose-300" />
                  <span>Muat Template</span>
                </button>
              )}
              {permissions.canCreate && (
                <button
                  type="button"
                  onClick={openCreateBerita}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-[#800020] to-[#4C0519] text-white text-xs font-bold cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Tambah Berita</span>
                </button>
              )}
            </div>
          </div>

          <div className="max-h-[55vh] overflow-y-auto divide-y divide-[#331520] rounded-xl border border-[#3D1A26] bg-[#16070C]">
            {allBeritaList.map((item) => (
              <div key={item.id} className="p-3.5 flex items-start justify-between gap-3">
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="px-2 py-0.5 rounded-md bg-[#800020]/30 text-rose-200 text-[10px] font-bold">
                      {item.kategori}
                    </span>
                    <span className="px-2 py-0.5 rounded-md bg-white/5 text-[#DFC7CF] text-[10px] font-semibold">
                      {item.sumber === 'Ambalan'
                        ? `Ambalan${item.ambalan ? `: ${item.ambalan}` : ''}`
                        : 'Kwartir'}
                    </span>
                    {item.unggulan && (
                      <span className="px-2 py-0.5 rounded-md bg-amber-500/20 text-amber-300 text-[10px] font-bold">
                        Unggulan
                      </span>
                    )}
                  </div>
                  <div className="text-sm font-bold text-white line-clamp-1">{item.judul}</div>
                  <div className="text-[11px] text-[#9C7683]">
                    {item.tanggal} · {item.penulis}
                  </div>
                </div>

                {!isUsingFallbackBerita && (
                  <div className="flex items-center gap-1.5 shrink-0">
                    {permissions.canEdit && (
                      <button
                        type="button"
                        onClick={() => openEditBerita(item)}
                        className="p-2 rounded-lg border border-[#4E2231] hover:border-rose-400 text-[#FAF2F5] cursor-pointer"
                        title="Edit Berita"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                    )}
                    {permissions.canDelete && (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteBerita(item)}
                        className="p-2 rounded-lg border border-[#4E2231] hover:border-rose-500 text-rose-300 cursor-pointer"
                        title="Hapus Berita"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </Modal>

      {/* =========================================================
          MODAL: TAMBAH / EDIT BERITA
         ========================================================= */}
      <Modal
        isOpen={isBeritaFormOpen}
        onClose={() => setIsBeritaFormOpen(false)}
        title={editingBeritaId !== null ? 'Edit Berita' : 'Tambah Berita Baru'}
        subtitle="Berita langsung tampil pada halaman Beranda Aplikasi Anggota"
        maxWidthClass="max-w-2xl"
      >
        <form onSubmit={handleSubmitBerita} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div className="space-y-1.5 sm:col-span-2">
              <label className="block text-xs font-medium text-[#E5CDD5]">Judul Berita</label>
              <input
                type="text"
                required
                value={judul}
                onChange={(e) => setJudul(e.target.value)}
                placeholder="Contoh: Pembukaan Jambore Ranting Selaawi 2026"
                className={modalInputClass}
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-[#E5CDD5]">Kategori</label>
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

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-[#E5CDD5]">Tanggal</label>
              <input
                type="date"
                value={tanggal}
                onChange={(e) => setTanggal(e.target.value)}
                className={modalInputClass}
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-[#E5CDD5]">Sumber Berita</label>
              <select
                value={beritaSumber}
                onChange={(e) => setBeritaSumber(e.target.value as 'Kwartir' | 'Ambalan')}
                className={modalInputClass}
              >
                <option value="Kwartir">Kwartir / DKR</option>
                <option value="Ambalan">Ambalan / Pangkalan</option>
              </select>
            </div>

            {beritaSumber === 'Ambalan' ? (
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-[#E5CDD5]">Nama Ambalan</label>
                <select
                  value={beritaAmbalan}
                  onChange={(e) => setBeritaAmbalan(e.target.value)}
                  className={modalInputClass}
                >
                  {organisasiOptions.map((name) => (
                    <option key={name} value={name}>
                      {name}
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-[#E5CDD5]">Penulis</label>
                <input
                  type="text"
                  value={penulis}
                  onChange={(e) => setPenulis(e.target.value)}
                  placeholder="Tim Media DKR"
                  className={modalInputClass}
                />
              </div>
            )}
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-[#E5CDD5]">Ringkasan Singkat</label>
            <textarea
              rows={2}
              required
              value={ringkasan}
              onChange={(e) => setRingkasan(e.target.value)}
              placeholder="Ringkasan yang muncul di kartu berita..."
              className={modalInputClass}
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-[#E5CDD5]">Isi Berita Lengkap</label>
            <textarea
              rows={5}
              required
              value={isi}
              onChange={(e) => setIsi(e.target.value)}
              placeholder="Tulis isi lengkap berita..."
              className={modalInputClass}
            />
          </div>

          <div className="space-y-2">
            <label className="block text-xs font-medium text-[#E5CDD5]">Foto Sampul</label>
            <div className="flex flex-wrap items-center gap-2">
              {DEFAULT_COVER_OPTIONS.map((opt) => (
                <button
                  key={opt.url}
                  type="button"
                  onClick={() => setGambar(opt.url)}
                  className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold cursor-pointer ${
                    gambar === opt.url
                      ? 'border-rose-400 bg-[#800020]/30 text-white'
                      : 'border-[#4E2231] bg-[#16070C] text-[#DFC7CF]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
              <label className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg border border-[#4E2231] bg-[#16070C] text-[11px] font-semibold text-rose-200 cursor-pointer">
                <Upload className="w-3 h-3" />
                <span>{uploadingCover ? 'Mengunggah...' : 'Upload Foto'}</span>
                <input
                  type="file"
                  accept="image/*"
                  disabled={uploadingCover}
                  onChange={(e) => void handleCoverUpload(e)}
                  className="hidden"
                />
              </label>
            </div>
          </div>

          <label className="inline-flex items-center gap-2 text-xs text-[#E5CDD5] cursor-pointer">
            <input
              type="checkbox"
              checked={unggulan}
              onChange={(e) => setUnggulan(e.target.checked)}
              className="rounded border-[#4E2231] accent-[#800020]"
            />
            <span>Tampilkan sebagai Berita Utama / Unggulan</span>
          </label>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setIsBeritaFormOpen(false)}
              className="px-4 py-2 rounded-xl border border-[#4E2231] text-xs font-semibold text-[#DFC7CF] cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-xl bg-gradient-to-r from-[#800020] to-[#4C0519] text-white text-xs font-bold cursor-pointer"
            >
              {editingBeritaId !== null ? 'Simpan Perubahan' : 'Publikasikan Berita'}
            </button>
          </div>
        </form>
      </Modal>

      {/* =========================================================
          MODAL: KONFIRMASI HAPUS BERITA
         ========================================================= */}
      <Modal
        isOpen={Boolean(confirmDeleteBerita)}
        onClose={() => setConfirmDeleteBerita(null)}
        title="Hapus Berita?"
        maxWidthClass="max-w-sm"
      >
        <div className="space-y-4">
          <p className="text-xs text-[#DFC7CF] leading-relaxed">
            Hapus berita <strong className="text-white">{confirmDeleteBerita?.judul}</strong> dari
            Aplikasi Anggota?
          </p>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setConfirmDeleteBerita(null)}
              className="px-4 py-2 rounded-xl border border-[#4E2231] text-xs font-semibold text-[#DFC7CF] cursor-pointer"
            >
              Batal
            </button>
            <button
              type="button"
              onClick={() => {
                if (confirmDeleteBerita) {
                  onDeleteBerita(confirmDeleteBerita.id);
                  setConfirmDeleteBerita(null);
                }
              }}
              className="px-4 py-2 rounded-xl bg-rose-700 hover:bg-rose-600 text-white text-xs font-bold cursor-pointer"
            >
              Ya, Hapus
            </button>
          </div>
        </div>
      </Modal>

      {/* =========================================================
          MODAL: EDIT AKUN & PERAN ANGGOTA
         ========================================================= */}
      <Modal
        isOpen={Boolean(editingAccount)}
        onClose={() => setEditingAccount(null)}
        title="Edit Akun & Peran Anggota"
        subtitle={editingAccount?.email}
        maxWidthClass="max-w-lg"
      >
        <form onSubmit={handleSaveAccountEdit} className="space-y-4">
          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-[#E5CDD5]">Jenis Akun</label>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setEditAccountRole('anggota')}
                className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl border text-xs font-bold cursor-pointer transition-colors ${
                  editAccountRole === 'anggota'
                    ? 'bg-sky-500/20 border-sky-400 text-sky-100'
                    : 'bg-[#16070C] border-[#4E2231] text-[#B894A1]'
                }`}
              >
                <UserCheck className="w-4 h-4" />
                <span>Akun Anggota</span>
              </button>
              <button
                type="button"
                onClick={() => setEditAccountRole('ambalan')}
                className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl border text-xs font-bold cursor-pointer transition-colors ${
                  editAccountRole === 'ambalan'
                    ? 'bg-amber-500/20 border-amber-400 text-amber-100'
                    : 'bg-[#16070C] border-[#4E2231] text-[#B894A1]'
                }`}
              >
                <ShieldCheck className="w-4 h-4" />
                <span>Akun Ambalan</span>
              </button>
            </div>
            <p className="text-[11px] text-[#9C7683]">
              Akun Ambalan dapat menulis berita kegiatan pangkalan dan menambah +25 Poin Ambalan.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div className="space-y-1.5 sm:col-span-2">
              <label className="block text-xs font-medium text-[#E5CDD5]">Nama Lengkap</label>
              <input
                type="text"
                required
                value={editNama}
                onChange={(e) => setEditNama(e.target.value)}
                className={modalInputClass}
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-[#E5CDD5]">NTA</label>
              <input
                type="text"
                value={editNta}
                onChange={(e) => setEditNta(e.target.value)}
                placeholder="09.01.xxx"
                className={modalInputClass}
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-[#E5CDD5]">No. WhatsApp / HP</label>
              <input
                type="text"
                value={editTelepon}
                onChange={(e) => setEditTelepon(e.target.value)}
                className={modalInputClass}
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-[#E5CDD5]">Jenis Kelamin</label>
              <select
                value={editGender}
                onChange={(e) => setEditGender(e.target.value as GenderCode)}
                className={modalInputClass}
              >
                <option value="Pa">Putra (Laki-laki)</option>
                <option value="Pi">Putri (Perempuan)</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-[#E5CDD5]">Golongan</label>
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

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-[#E5CDD5]">Tingkatan</label>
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

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-[#E5CDD5]">Ambalan</label>
              <input
                type="text"
                value={editAmbalan}
                onChange={(e) => setEditAmbalan(e.target.value)}
                list="kelola-ambalan-options"
                className={modalInputClass}
              />
              <datalist id="kelola-ambalan-options">
                {organisasiOptions.map((name) => (
                  <option key={name} value={name} />
                ))}
              </datalist>
            </div>

            <div className="space-y-1.5 sm:col-span-2">
              <label className="block text-xs font-medium text-[#E5CDD5]">Pangkalan / Gugus Depan</label>
              <input
                type="text"
                value={editPangkalan}
                onChange={(e) => setEditPangkalan(e.target.value)}
                className={modalInputClass}
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
            {editingAccount ? (
              <button
                type="button"
                onClick={() => {
                  const target = editingAccount;
                  setEditingAccount(null);
                  openChangePasswordModal(target);
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#800020]/50 bg-[#800020]/15 text-xs font-bold text-rose-200 hover:bg-[#800020]/25 cursor-pointer"
              >
                <KeyRound className="w-3.5 h-3.5" />
                <span>Atur Username, Email &amp; Sandi</span>
              </button>
            ) : (
              <span />
            )}

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setEditingAccount(null)}
                className="px-4 py-2 rounded-xl border border-[#4E2231] text-xs font-semibold text-[#DFC7CF] cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={savingAccountEdit}
                className="px-5 py-2 rounded-xl bg-gradient-to-r from-[#800020] to-[#4C0519] text-white text-xs font-bold disabled:opacity-60 cursor-pointer"
              >
                {savingAccountEdit ? 'Menyimpan...' : 'Simpan Perubahan'}
              </button>
            </div>
          </div>
        </form>
      </Modal>

      {/* =========================================================
          MODAL: KELOLA POIN BONUS
         ========================================================= */}
      <Modal
        isOpen={Boolean(bonusTargetEntry)}
        onClose={() => setBonusTargetEntry(null)}
        title="Kelola Poin Aktivitas"
        subtitle={bonusTargetEntry?.account.nama}
        maxWidthClass="max-w-md"
      >
        <form onSubmit={handleSubmitBonusPoints} className="space-y-4">
          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-[#E5CDD5]">Kategori Poin</label>
            <select
              value={bonusCategory}
              onChange={(e) => setBonusCategory(e.target.value as MemberActivityCategory)}
              className={modalInputClass}
            >
              <option value="kwartir">Individu · Tingkat Kwartir</option>
              <option value="ambalan">Individu · Tingkat Ambalan</option>
              <option value="ambalan_unit">Unit · Poin Ambalan (Pangkalan)</option>
              <option value="umum">Bonus Umum</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-[#E5CDD5]">
              Jumlah Poin (gunakan minus untuk mengurangi)
            </label>
            <input
              type="number"
              required
              value={bonusPointsInput}
              onChange={(e) => setBonusPointsInput(e.target.value)}
              className={modalInputClass}
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-[#E5CDD5]">Keterangan / Alasan</label>
            <input
              type="text"
              value={bonusReasonInput}
              onChange={(e) => setBonusReasonInput(e.target.value)}
              placeholder="Contoh: Juara 1 Lomba Pionering"
              className={modalInputClass}
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setBonusTargetEntry(null)}
              className="px-4 py-2 rounded-xl border border-[#4E2231] text-xs font-semibold text-[#DFC7CF] cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={savingBonusPoints}
              className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-gradient-to-r from-[#800020] to-[#4C0519] text-white text-xs font-bold disabled:opacity-60 cursor-pointer"
            >
              <Gift className="w-3.5 h-3.5" />
              <span>{savingBonusPoints ? 'Menyimpan...' : 'Simpan Poin'}</span>
            </button>
          </div>
        </form>
      </Modal>

      {/* =========================================================
          MODAL: KONFIRMASI HAPUS AKUN
         ========================================================= */}
      <Modal
        isOpen={Boolean(confirmDeleteAccount)}
        onClose={() => setConfirmDeleteAccount(null)}
        title="Hapus Akun Anggota?"
        maxWidthClass="max-w-sm"
      >
        <div className="space-y-4">
          <p className="text-xs text-[#DFC7CF] leading-relaxed">
            Hapus akun <strong className="text-white">{confirmDeleteAccount?.nama}</strong> (
            {confirmDeleteAccount?.email}) dari Aplikasi Anggota? Data keanggotaan utama tidak ikut
            terhapus.
          </p>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setConfirmDeleteAccount(null)}
              className="px-4 py-2 rounded-xl border border-[#4E2231] text-xs font-semibold text-[#DFC7CF] cursor-pointer"
            >
              Batal
            </button>
            <button
              type="button"
              onClick={() => void handleDeleteAccount()}
              className="px-4 py-2 rounded-xl bg-rose-700 hover:bg-rose-600 text-white text-xs font-bold cursor-pointer"
            >
              Ya, Hapus
            </button>
          </div>
        </div>
      </Modal>

      {/* =========================================================
          MODAL: QR CODE UNDANGAN APLIKASI
         ========================================================= */}
      <Modal
        isOpen={isQrModalOpen}
        onClose={() => setIsQrModalOpen(false)}
        title="QR Undangan Aplikasi Anggota"
        subtitle="Pindai untuk membuka Aplikasi Anggota di perangkat ponsel"
        maxWidthClass="max-w-sm"
      >
        <div className="space-y-4 text-center">
          <div
            ref={qrContainerRef}
            className="mx-auto w-fit p-4 rounded-[20px] bg-white shadow-inner"
          >
            <QRCodeSVG value={memberAppUrl} size={200} level="M" includeMargin={false} />
          </div>
          <div className="text-[11px] text-[#B894A1] break-all px-2">{memberAppUrl}</div>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() =>
                void handleCopyLink(memberAppUrl, 'qr-copy', 'Tautan Aplikasi Anggota disalin.')
              }
              className="inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl border border-[#4E2231] bg-[#16070C] text-xs font-semibold text-white cursor-pointer"
            >
              {copiedKey === 'qr-copy' ? (
                <Check className="w-3.5 h-3.5 text-emerald-400" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
              <span>{copiedKey === 'qr-copy' ? 'Tersalin' : 'Salin Link'}</span>
            </button>
            <button
              type="button"
              onClick={handleDownloadAppQr}
              className="inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-gradient-to-r from-[#800020] to-[#4C0519] text-white text-xs font-bold cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Unduh PNG</span>
            </button>
          </div>
        </div>
      </Modal>

      {/* =========================================================
          MODAL: KREDENSIAL BARU & STATUS KIRIM EMAIL ANGGOTA
         ========================================================= */}
      <Modal
        isOpen={Boolean(provisionedCredsModal)}
        onClose={() => setProvisionedCredsModal(null)}
        title={
          provisionedCredsModal?.titleOverride
            ? provisionedCredsModal.titleOverride
            : provisionedCredsModal?.emailSent
              ? 'Akun Berhasil Dikirim ke Email'
              : 'Akun Default Anggota Diperbarui'
        }
        subtitle={provisionedCredsModal?.nama}
        maxWidthClass="max-w-md"
      >
        {provisionedCredsModal && (
          <div className="space-y-4">
            <div
              className={`rounded-xl border p-3.5 text-xs leading-relaxed ${
                provisionedCredsModal.emailSent
                  ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-200'
                  : 'border-amber-500/35 bg-amber-500/10 text-amber-200'
              }`}
            >
              {provisionedCredsModal.emailSent ? (
                <>
                  Username &amp; kata sandi telah dikirim ke{' '}
                  <strong className="text-white">{provisionedCredsModal.email}</strong>.
                </>
              ) : (
                <>
                  <strong>Info Pengiriman:</strong>{' '}
                  {provisionedCredsModal.emailError || 'Pengiriman email otomatis tidak aktif atau dinonaktifkan.'}{' '}
                  Salin kredensial di bawah untuk dibagikan ke pengguna.
                </>
              )}
            </div>

            <div className="rounded-xl border border-[#4E2231] bg-[#16070C] p-3.5 space-y-2 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#B894A1]">Email</span>
                <span className="font-mono font-semibold text-[#E5CDD5]">
                  {provisionedCredsModal.email}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#B894A1]">Username</span>
                <span className="font-mono font-bold text-white">
                  {provisionedCredsModal.username}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#B894A1]">Kata Sandi</span>
                <span className="font-mono font-bold text-rose-300">
                  {provisionedCredsModal.password}
                </span>
              </div>
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() =>
                  void handleCopyLink(
                    `Akun SIPRAM ${provisionedCredsModal.nama}\nEmail: ${provisionedCredsModal.email}\nUsername: ${provisionedCredsModal.username}\nKata Sandi: ${provisionedCredsModal.password}\nMasuk Aplikasi: ${provisionedCredsModal.loginUrl}`,
                    'provisioned-creds',
                    'Username, email & kata sandi disalin ke clipboard.'
                  )
                }
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-[#4E2231] bg-[#220A12] text-xs font-semibold text-white cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>Salin Akun</span>
              </button>
              <button
                type="button"
                onClick={() => setProvisionedCredsModal(null)}
                className="px-4 py-2 rounded-xl bg-gradient-to-r from-[#800020] to-[#4C0519] text-white text-xs font-bold cursor-pointer"
              >
                Selesai
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* =========================================================
          MODAL: BUAT / BUAT ULANG AKUN ANGGOTA
         ========================================================= */}
      <Modal
        isOpen={isCreateMemberOpen}
        onClose={() => setIsCreateMemberOpen(false)}
        title="Buat / Buat Ulang Akun Anggota"
        subtitle="Admin dapat membuat akun baru atau membuat ulang akun anggota yang lupa login"
        maxWidthClass="max-w-lg"
      >
        <form onSubmit={(e) => void handleSubmitCreateMember(e)} className="space-y-4">
          {data.anggota.length > 0 && (
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-[#E5CDD5]">
                Ambil Data dari Anggota Terdaftar (Opsional)
              </label>
              <select
                value={selectedExistingAnggotaId}
                onChange={(e) => handleSelectExistingAnggotaForAccount(e.target.value)}
                className={modalInputClass}
              >
                <option value="">-- Isi manual atau pilih anggota --</option>
                {data.anggota.map((ag) => (
                  <option key={ag.id} value={String(ag.id)}>
                    {ag.nama} ({ag.nta || '-'} · {ag.ambalan || '-'})
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div className="space-y-1.5 sm:col-span-2">
              <label className="block text-xs font-medium text-[#E5CDD5]">
                Nama Lengkap <span className="text-rose-400">*</span>
              </label>
              <input
                type="text"
                required
                value={createMemberNama}
                onChange={(e) => setCreateMemberNama(e.target.value)}
                placeholder="Nama lengkap anggota"
                className={modalInputClass}
              />
            </div>

            <div className="space-y-1.5 sm:col-span-2">
              <label className="block text-xs font-medium text-[#E5CDD5]">
                Email Akun <span className="text-rose-400">*</span>
              </label>
              <input
                type="email"
                required
                value={createMemberEmail}
                onChange={(e) => setCreateMemberEmail(e.target.value)}
                placeholder="email.anggota@gmail.com"
                className={modalInputClass}
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label className="block text-xs font-medium text-[#E5CDD5]">
                  Username (Opsional)
                </label>
                <button
                  type="button"
                  onClick={() =>
                    setCreateMemberUsername(
                      generateRandomUsernameFromName(createMemberNama || 'anggota')
                    )
                  }
                  className="text-[11px] font-semibold text-rose-300 hover:text-rose-200 cursor-pointer"
                >
                  Acak
                </button>
              </div>
              <input
                type="text"
                value={createMemberUsername}
                onChange={(e) => setCreateMemberUsername(e.target.value)}
                placeholder="Otomatis jika dikosongkan"
                className={modalInputClass}
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label className="block text-xs font-medium text-[#E5CDD5]">
                  Kata Sandi (Opsional)
                </label>
                <button
                  type="button"
                  onClick={() => {
                    setCreateMemberPassword(generateRandomPasswordString());
                    setShowCreateMemberPassword(true);
                  }}
                  className="text-[11px] font-semibold text-rose-300 hover:text-rose-200 cursor-pointer"
                >
                  Sandi Acak
                </button>
              </div>
              <div className="relative">
                <input
                  type={showCreateMemberPassword ? 'text' : 'password'}
                  value={createMemberPassword}
                  onChange={(e) => setCreateMemberPassword(e.target.value)}
                  placeholder="Otomatis jika dikosongkan"
                  className={`${modalInputClass} pr-10`}
                />
                <button
                  type="button"
                  onClick={() => setShowCreateMemberPassword((v) => !v)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#9C7683] hover:text-white cursor-pointer"
                  aria-label={showCreateMemberPassword ? 'Sembunyikan kata sandi' : 'Lihat kata sandi'}
                >
                  {showCreateMemberPassword ? (
                    <EyeOff className="w-4 h-4" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-[#E5CDD5]">NTA</label>
              <input
                type="text"
                value={createMemberNta}
                onChange={(e) => setCreateMemberNta(e.target.value)}
                placeholder="09.01.xxx"
                className={modalInputClass}
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-[#E5CDD5]">No. WhatsApp / HP</label>
              <input
                type="text"
                value={createMemberPhone}
                onChange={(e) => setCreateMemberPhone(e.target.value)}
                placeholder="08xxxxxxxxxx"
                className={modalInputClass}
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-[#E5CDD5]">Jenis Kelamin</label>
              <select
                value={createMemberGender}
                onChange={(e) => setCreateMemberGender(e.target.value as GenderCode)}
                className={modalInputClass}
              >
                <option value="Pa">Putra (Laki-laki)</option>
                <option value="Pi">Putri (Perempuan)</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-[#E5CDD5]">Golongan</label>
              <select
                value={createMemberGolongan}
                onChange={(e) =>
                  setCreateMemberGolongan(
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

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-[#E5CDD5]">Tingkatan</label>
              <select
                value={createMemberTingkatan}
                onChange={(e) =>
                  setCreateMemberTingkatan(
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

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-[#E5CDD5]">Ambalan</label>
              <input
                type="text"
                value={createMemberAmbalan}
                onChange={(e) => setCreateMemberAmbalan(e.target.value)}
                list="kelola-create-ambalan-options"
                className={modalInputClass}
              />
              <datalist id="kelola-create-ambalan-options">
                {organisasiOptions.map((name) => (
                  <option key={name} value={name} />
                ))}
              </datalist>
            </div>

            <div className="space-y-1.5 sm:col-span-2">
              <label className="block text-xs font-medium text-[#E5CDD5]">
                Pangkalan / Gugus Depan
              </label>
              <input
                type="text"
                value={createMemberPangkalan}
                onChange={(e) => setCreateMemberPangkalan(e.target.value)}
                className={modalInputClass}
              />
            </div>
          </div>

          <div className="space-y-2">
            <label className="flex items-start gap-2 text-xs text-[#DFC7CF] cursor-pointer">
              <input
                type="checkbox"
                checked={createMemberResetIfExists}
                onChange={(e) => setCreateMemberResetIfExists(e.target.checked)}
                className="mt-0.5 rounded border-[#4E2231] accent-[#800020]"
              />
              <span>
                Buat ulang kredensial apabila email tersebut sudah pernah terdaftar sebelumnya
              </span>
            </label>
            <label className="flex items-start gap-2 text-xs text-[#DFC7CF] cursor-pointer">
              <input
                type="checkbox"
                checked={createMemberSendEmail}
                onChange={(e) => setCreateMemberSendEmail(e.target.checked)}
                className="mt-0.5 rounded border-[#4E2231] accent-[#800020]"
              />
              <span>Kirim detail username &amp; kata sandi ke email anggota</span>
            </label>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setIsCreateMemberOpen(false)}
              className="px-4 py-2 rounded-full border border-[#4E2231] text-xs font-semibold text-[#DFC7CF] cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={savingCreateMember}
              className="inline-flex items-center gap-1.5 px-5 py-2 rounded-full bg-gradient-to-r from-[#800020] to-[#4C0519] hover:from-[#9B1234] hover:to-[#630922] text-white text-xs font-bold disabled:opacity-60 cursor-pointer"
            >
              {savingCreateMember ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Plus className="w-3.5 h-3.5" />
              )}
              <span>{savingCreateMember ? 'Membuat Akun...' : 'Buat Akun Anggota'}</span>
            </button>
          </div>
        </form>
      </Modal>

      {/* =========================================================
          MODAL: ATUR USERNAME, EMAIL & KATA SANDI (ANGGOTA & ORGANISASI)
         ========================================================= */}
      <Modal
        isOpen={Boolean(passwordTargetAccount)}
        onClose={() => setPasswordTargetAccount(null)}
        title="Atur Username, Email & Kata Sandi"
        subtitle={
          passwordTargetAccount
            ? `${
                passwordTargetAccount.accountRole === 'ambalan'
                  ? 'Akun Aplikasi Organisasi'
                  : 'Akun Aplikasi Anggota'
              } · ${
                passwordTargetAccount.accountRole === 'ambalan'
                  ? passwordTargetAccount.ambalan || passwordTargetAccount.nama
                  : passwordTargetAccount.nama
              }`
            : undefined
        }
        maxWidthClass="max-w-md"
      >
        {passwordTargetAccount && (
          <form onSubmit={(e) => void handleSubmitPasswordChange(e)} className="space-y-4">
            <div className="rounded-xl border border-[#4E2231] bg-[#16070C] p-3.5 space-y-1 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#B894A1]">Nama / Satuan</span>
                <span className="font-semibold text-white text-right truncate max-w-[220px]">
                  {passwordTargetAccount.accountRole === 'ambalan'
                    ? passwordTargetAccount.ambalan || passwordTargetAccount.nama
                    : passwordTargetAccount.nama}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#B894A1]">Kategori</span>
                <span className="font-semibold text-rose-300">
                  {passwordTargetAccount.accountRole === 'ambalan'
                    ? 'Aplikasi Organisasi'
                    : 'Aplikasi Anggota'}
                </span>
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label className="block text-xs font-medium text-[#E5CDD5]">
                  Username Login
                </label>
                <button
                  type="button"
                  onClick={handleGenerateQuickUsername}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-rose-300 hover:text-rose-200 cursor-pointer"
                >
                  <RefreshCw className="w-3 h-3" />
                  <span>Buat Username Acak</span>
                </button>
              </div>
              <input
                type="text"
                value={newUsernameInput}
                onChange={(e) => setNewUsernameInput(e.target.value)}
                placeholder="Isi username login (min. 3 karakter)"
                className={modalInputClass}
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-[#E5CDD5]">
                Email Akun <span className="text-rose-400">*</span>
              </label>
              <input
                type="email"
                required
                value={newEmailInput}
                onChange={(e) => setNewEmailInput(e.target.value)}
                placeholder="email@domain.com"
                className={modalInputClass}
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label className="block text-xs font-medium text-[#E5CDD5]">
                  Kata Sandi Baru{' '}
                  {passwordTargetAccount.authProvider === 'google' ? (
                    <span className="text-rose-400">*</span>
                  ) : (
                    <span className="text-[#9C7683] font-normal">(Opsional)</span>
                  )}
                </label>
                <button
                  type="button"
                  onClick={handleGenerateQuickPassword}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-rose-300 hover:text-rose-200 cursor-pointer"
                >
                  <RefreshCw className="w-3 h-3" />
                  <span>Buat Sandi Acak</span>
                </button>
              </div>
              <div className="relative">
                <input
                  type={showNewPassword ? 'text' : 'password'}
                  required={passwordTargetAccount.authProvider === 'google'}
                  minLength={newPasswordInput ? 6 : undefined}
                  maxLength={128}
                  value={newPasswordInput}
                  onChange={(e) => setNewPasswordInput(e.target.value)}
                  placeholder={
                    passwordTargetAccount.authProvider === 'google'
                      ? 'Minimal 6 karakter'
                      : 'Kosongkan jika tidak ingin mengubah kata sandi'
                  }
                  className={`${modalInputClass} pr-10`}
                />
                <button
                  type="button"
                  onClick={() => setShowNewPassword((v) => !v)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#9C7683] hover:text-white cursor-pointer"
                  aria-label={showNewPassword ? 'Sembunyikan kata sandi' : 'Lihat kata sandi'}
                >
                  {showNewPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {(newPasswordInput || passwordTargetAccount.authProvider === 'google') && (
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-[#E5CDD5]">
                  Konfirmasi Kata Sandi Baru <span className="text-rose-400">*</span>
                </label>
                <input
                  type={showNewPassword ? 'text' : 'password'}
                  required={Boolean(newPasswordInput || passwordTargetAccount.authProvider === 'google')}
                  minLength={6}
                  maxLength={128}
                  value={confirmPasswordInput}
                  onChange={(e) => setConfirmPasswordInput(e.target.value)}
                  placeholder="Ulangi kata sandi baru"
                  className={modalInputClass}
                />
              </div>
            )}

            {newEmailInput && !newEmailInput.trim().toLowerCase().endsWith('.local') && newPasswordInput && (
              <label className="inline-flex items-start gap-2 text-xs text-[#DFC7CF] cursor-pointer">
                <input
                  type="checkbox"
                  checked={sendPasswordEmail}
                  onChange={(e) => setSendPasswordEmail(e.target.checked)}
                  className="mt-0.5 rounded border-[#4E2231] accent-[#800020]"
                />
                <span>
                  Kirim detail username &amp; kata sandi baru ke email{' '}
                  <strong className="text-white">{newEmailInput.trim().toLowerCase()}</strong>
                </span>
              </label>
            )}

            {passwordTargetAccount.authProvider === 'google' && (
              <p className="text-[11px] text-amber-200/90 bg-amber-500/10 border border-amber-500/30 rounded-xl px-3 py-2 leading-relaxed">
                Akun ini sebelumnya masuk via Google. Menetapkan kata sandi akan mengaktifkan login
                menggunakan username/email &amp; kata sandi baru.
              </p>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setPasswordTargetAccount(null)}
                className="px-4 py-2 rounded-full border border-[#4E2231] text-xs font-semibold text-[#DFC7CF] cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={savingPasswordChange}
                className="inline-flex items-center gap-1.5 px-5 py-2 rounded-full bg-gradient-to-r from-[#800020] to-[#4C0519] hover:from-[#9B1234] hover:to-[#630922] text-white text-xs font-bold disabled:opacity-60 cursor-pointer"
              >
                {savingPasswordChange ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <KeyRound className="w-3.5 h-3.5" />
                )}
                <span>{savingPasswordChange ? 'Menyimpan...' : 'Simpan Kredensial'}</span>
              </button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
};
