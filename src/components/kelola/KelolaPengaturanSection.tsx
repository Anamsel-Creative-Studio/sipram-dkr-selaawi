import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Building2,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  ExternalLink,
  Loader2,
  Lock,
  Mail,
  Megaphone,
  QrCode,
  RefreshCw,
  RotateCcw,
  Save,
  Search,
  Send,
  Share2,
  SlidersHorizontal,
  Smartphone,
  Upload,
  UserPlus,
  X,
} from 'lucide-react';
import { PWAInstallState } from '../../hooks/usePWAInstall';
import {
  MemberAccountProfile,
  Organisasi,
  PengaturanAgenda,
  UserPermissions,
} from '../../types/sipramuka';
import { compressImageDataUrlForFirestore } from '../../utils/firestoreSync';
import { isDevOrPreviewOrigin, normalizeBaseOrigin } from '../../utils/publicRouteUtils';
import { RamyaLogo } from '../RamyaLogo';
import { SipramyaAppDownloadModal } from '../SipramyaAppDownloadModal';
import { KelolaAkunOrganisasiCard } from './KelolaAkunOrganisasiCard';

const PRODUCTION_MEMBER_APP_ORIGIN = 'https://sipram-dkrselaawi.vercel.app';
const DEFAULT_LOGIN_TITLE = 'Masuk Aplikasi Anggota';
const DEFAULT_LOGIN_SUBTITLE = 'Masukkan username/email dan kata sandi akun anggota Anda.';
const DEFAULT_LOGIN_FOOTER = '©2026 SIPRAM DKR Selaawi, All Right Reserved';

type SettingsCategoryId =
  | 'umum'
  | 'akun-organisasi'
  | 'tampilan'
  | 'akses'
  | 'unduhan'
  | 'email';

interface CategoryMeta {
  id: SettingsCategoryId;
  group: 'Aplikasi & Akses' | 'Tampilan & Operasional' | 'Distribusi & Layanan';
  label: string;
  subtitle: string;
  iconBg: string;
  icon: React.ComponentType<{ className?: string }>;
  keywords: string[];
}

interface KelolaPengaturanSectionProps {
  pengaturan: PengaturanAgenda;
  themeMode?: 'dark' | 'light';
  permissions: UserPermissions;
  authToken?: string;
  adminEmail?: string;
  pwaInstall?: PWAInstallState;
  memberAppUrl?: string;
  orgAppUrl?: string;
  organisasiList?: Organisasi[];
  orgAccounts?: MemberAccountProfile[];
  accountsLoading?: boolean;
  onDeleteOrgAccount?: (uid: string) => Promise<void>;
  onOpenQrModal?: () => void;
  onSavePengaturan: (updates: Partial<PengaturanAgenda>) => void;
  onNotify: (msg: string, type: 'success' | 'error' | 'info') => void;
}

const resolveLoginThemeSetting = (
  val?: 'dark' | 'light' | 'auto'
): 'auto' | 'dark' | 'light' => {
  if (val === 'light' || val === 'dark' || val === 'auto') return val;
  return 'auto';
};

const SettingsSwitch: React.FC<{
  label: string;
  checked: boolean;
  disabled?: boolean;
  isLight: boolean;
  onChange: (next: boolean) => void;
}> = ({ label, checked, disabled, isLight, onChange }) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    aria-label={label}
    disabled={disabled}
    onClick={() => onChange(!checked)}
    className={`relative inline-flex h-[26px] w-[46px] shrink-0 items-center rounded-full transition-colors duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#9b0923]/50 disabled:opacity-45 cursor-pointer ${
      checked
        ? 'bg-gradient-to-r from-[#9b0923] to-[#630922]'
        : isLight
          ? 'bg-slate-300/85'
          : 'bg-[#4E2231]/80'
    }`}
  >
    <span
      className={`inline-block h-[22px] w-[22px] transform rounded-full bg-white shadow-[0_1px_3px_rgba(0,0,0,0.22)] transition-transform duration-200 ${
        checked ? 'translate-x-[22px]' : 'translate-x-[2px]'
      }`}
    />
  </button>
);

const SettingsSectionHeader: React.FC<{ title: string; trailing?: React.ReactNode }> = ({
  title,
  trailing,
}) => (
  <div className="px-3 mb-1.5 flex items-center justify-between gap-2">
    <h4 className="text-[11px] font-semibold uppercase tracking-wider news-muted">{title}</h4>
    {trailing}
  </div>
);

const SettingsFootnote: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <p className="px-3 mt-1.5 text-[11px] news-muted leading-relaxed">{children}</p>
);

const ThemePreviewThumb: React.FC<{ mode: 'light' | 'dark' | 'auto' }> = ({ mode }) => {
  const renderHalf = (isDark: boolean, clip?: 'left' | 'right') => (
    <div
      className={`absolute inset-0 p-2 flex flex-col justify-between ${
        isDark ? 'bg-[#1a0a10]' : 'bg-[#f8f5f6]'
      }`}
      style={
        clip === 'left'
          ? { clipPath: 'inset(0 50% 0 0)' }
          : clip === 'right'
            ? { clipPath: 'inset(0 0 0 50%)' }
            : undefined
      }
    >
      <div className="flex items-center gap-1">
        <span className="w-1.5 h-1.5 rounded-full bg-[#9b0923]/75" />
        <span
          className={`w-1.5 h-1.5 rounded-full ${isDark ? 'bg-white/20' : 'bg-black/15'}`}
        />
      </div>
      <div className="space-y-1">
        <div
          className={`h-2 w-2/3 rounded-sm ${isDark ? 'bg-white/25' : 'bg-slate-900/20'}`}
        />
        <div className="h-2.5 w-full rounded bg-[#9b0923]/80" />
      </div>
    </div>
  );

  return (
    <div className="relative h-14 w-full rounded-[12px] overflow-hidden shadow-inner">
      {mode === 'auto' ? (
        <>
          {renderHalf(false, 'left')}
          {renderHalf(true, 'right')}
        </>
      ) : (
        renderHalf(mode === 'dark')
      )}
    </div>
  );
};

export const KelolaPengaturanSection: React.FC<KelolaPengaturanSectionProps> = ({
  pengaturan,
  themeMode = 'light',
  permissions,
  authToken,
  adminEmail,
  pwaInstall,
  memberAppUrl,
  orgAppUrl,
  organisasiList = [],
  orgAccounts = [],
  accountsLoading = false,
  onDeleteOrgAccount,
  onOpenQrModal,
  onSavePengaturan,
  onNotify,
}) => {
  const isLight = themeMode === 'light';

  const [activeCategory, setActiveCategory] = useState<SettingsCategoryId>('umum');
  const [mobileDetailOpen, setMobileDetailOpen] = useState(false);
  const [settingsSearch, setSettingsSearch] = useState('');
  const [showLogoUrlField, setShowLogoUrlField] = useState(false);

  // Settings form state
  const [appName, setAppName] = useState(pengaturan.memberAppName || 'SIPRAM');
  const [appTagline, setAppTagline] = useState(
    pengaturan.memberAppTagline || 'Aplikasi Anggota Gerakan Pramuka'
  );
  const [orgAppName, setOrgAppName] = useState(pengaturan.orgAppName || '');
  const [orgAppTagline, setOrgAppTagline] = useState(pengaturan.orgAppTagline || '');
  const [logoUrl, setLogoUrl] = useState(pengaturan.memberAppLogoUrl || '');
  const [loginTheme, setLoginTheme] = useState<'auto' | 'dark' | 'light'>(
    resolveLoginThemeSetting(pengaturan.memberLoginTheme)
  );
  const [loginTitle, setLoginTitle] = useState(pengaturan.memberLoginTitle || DEFAULT_LOGIN_TITLE);
  const [loginSubtitle, setLoginSubtitle] = useState(
    pengaturan.memberLoginSubtitle || DEFAULT_LOGIN_SUBTITLE
  );
  const [loginBannerText, setLoginBannerText] = useState(pengaturan.memberLoginBannerText || '');
  const [loginFooter, setLoginFooter] = useState(
    pengaturan.memberLoginFooter || DEFAULT_LOGIN_FOOTER
  );
  const [showRegisterBtn, setShowRegisterBtn] = useState(
    pengaturan.memberShowRegisterButton !== false
  );
  const [showDownloadBtn, setShowDownloadBtn] = useState(
    pengaturan.memberShowDownloadButton !== false
  );
  const [appAktif, setAppAktif] = useState(pengaturan.memberAppAktif !== false);
  const [maintenanceMsg, setMaintenanceMsg] = useState(pengaturan.memberMaintenanceMessage || '');
  const [agendaSelfReg, setAgendaSelfReg] = useState(
    pengaturan.memberAgendaSelfRegister !== false
  );
  const [appPengumuman, setAppPengumuman] = useState(pengaturan.memberAppPengumuman || '');
  const [publicFormBaseUrl, setPublicFormBaseUrl] = useState(pengaturan.publicFormBaseUrl || '');
  const [downloadUrlAndroidApk, setDownloadUrlAndroidApk] = useState(
    pengaturan.downloadUrlAndroidApk || ''
  );
  const [downloadUrlWindows, setDownloadUrlWindows] = useState(pengaturan.downloadUrlWindows || '');
  const [downloadUrlMacos, setDownloadUrlMacos] = useState(pengaturan.downloadUrlMacos || '');
  const [downloadUrlIos, setDownloadUrlIos] = useState(pengaturan.downloadUrlIos || '');
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [isDownloadModalOpen, setIsDownloadModalOpen] = useState(false);
  const [copiedShareUrl, setCopiedShareUrl] = useState(false);

  // Email status & test
  const [emailStatusLoading, setEmailStatusLoading] = useState(false);
  const [emailStatusInfo, setEmailStatusInfo] = useState<{
    configured: boolean;
    serverConfigured?: boolean;
    hasResend?: boolean;
    hasSmtp?: boolean;
    hasGasRelay?: boolean;
    provider?: 'resend' | 'smtp' | 'gas' | null;
  } | null>(null);
  const [testTargetEmail, setTestTargetEmail] = useState(
    adminEmail && !adminEmail.endsWith('.local') ? adminEmail : pengaturan.emailAdmin || ''
  );
  const [sendingTestEmail, setSendingTestEmail] = useState(false);

  const fetchEmailStatus = useCallback(async () => {
    if (!authToken) return;
    setEmailStatusLoading(true);
    try {
      const res = await fetch('/api/email/status', {
        headers: { Authorization: `Bearer ${authToken}` },
      });
      if (!res.ok) return;
      const json = (await res.json()) as {
        ok?: boolean;
        configured?: boolean;
        serverConfigured?: boolean;
        hasResend?: boolean;
        hasSmtp?: boolean;
        hasGasRelay?: boolean;
        provider?: 'resend' | 'smtp' | 'gas' | null;
      };
      setEmailStatusInfo({
        configured: Boolean(json.configured),
        serverConfigured: json.serverConfigured,
        hasResend: json.hasResend,
        hasSmtp: json.hasSmtp,
        hasGasRelay: json.hasGasRelay,
        provider: json.provider ?? null,
      });
    } catch {
      // Ignore transient check failure
    } finally {
      setEmailStatusLoading(false);
    }
  }, [authToken]);

  useEffect(() => {
    void fetchEmailStatus();
  }, [fetchEmailStatus]);

  useEffect(() => {
    setAppName(pengaturan.memberAppName || 'SIPRAM');
    setAppTagline(pengaturan.memberAppTagline || 'Aplikasi Anggota Gerakan Pramuka');
    setOrgAppName(pengaturan.orgAppName || '');
    setOrgAppTagline(pengaturan.orgAppTagline || '');
    setLogoUrl(pengaturan.memberAppLogoUrl || '');
    setLoginTheme(resolveLoginThemeSetting(pengaturan.memberLoginTheme));
    setLoginTitle(pengaturan.memberLoginTitle || DEFAULT_LOGIN_TITLE);
    setLoginSubtitle(pengaturan.memberLoginSubtitle || DEFAULT_LOGIN_SUBTITLE);
    setLoginBannerText(pengaturan.memberLoginBannerText || '');
    setLoginFooter(pengaturan.memberLoginFooter || DEFAULT_LOGIN_FOOTER);
    setShowRegisterBtn(pengaturan.memberShowRegisterButton !== false);
    setShowDownloadBtn(pengaturan.memberShowDownloadButton !== false);
    setAppAktif(pengaturan.memberAppAktif !== false);
    setMaintenanceMsg(pengaturan.memberMaintenanceMessage || '');
    setAgendaSelfReg(pengaturan.memberAgendaSelfRegister !== false);
    setAppPengumuman(pengaturan.memberAppPengumuman || '');
    setPublicFormBaseUrl(pengaturan.publicFormBaseUrl || '');
    setDownloadUrlAndroidApk(pengaturan.downloadUrlAndroidApk || '');
    setDownloadUrlWindows(pengaturan.downloadUrlWindows || '');
    setDownloadUrlMacos(pengaturan.downloadUrlMacos || '');
    setDownloadUrlIos(pengaturan.downloadUrlIos || '');
  }, [pengaturan]);

  const isDirty = useMemo(() => {
    return (
      appName !== (pengaturan.memberAppName || 'SIPRAM') ||
      appTagline !== (pengaturan.memberAppTagline || 'Aplikasi Anggota Gerakan Pramuka') ||
      orgAppName !== (pengaturan.orgAppName || '') ||
      orgAppTagline !== (pengaturan.orgAppTagline || '') ||
      logoUrl !== (pengaturan.memberAppLogoUrl || '') ||
      loginTheme !== resolveLoginThemeSetting(pengaturan.memberLoginTheme) ||
      loginTitle !== (pengaturan.memberLoginTitle || DEFAULT_LOGIN_TITLE) ||
      loginSubtitle !== (pengaturan.memberLoginSubtitle || DEFAULT_LOGIN_SUBTITLE) ||
      loginBannerText !== (pengaturan.memberLoginBannerText || '') ||
      loginFooter !== (pengaturan.memberLoginFooter || DEFAULT_LOGIN_FOOTER) ||
      showRegisterBtn !== (pengaturan.memberShowRegisterButton !== false) ||
      showDownloadBtn !== (pengaturan.memberShowDownloadButton !== false) ||
      appAktif !== (pengaturan.memberAppAktif !== false) ||
      maintenanceMsg !== (pengaturan.memberMaintenanceMessage || '') ||
      agendaSelfReg !== (pengaturan.memberAgendaSelfRegister !== false) ||
      appPengumuman !== (pengaturan.memberAppPengumuman || '') ||
      publicFormBaseUrl !== (pengaturan.publicFormBaseUrl || '') ||
      downloadUrlAndroidApk !== (pengaturan.downloadUrlAndroidApk || '') ||
      downloadUrlWindows !== (pengaturan.downloadUrlWindows || '') ||
      downloadUrlMacos !== (pengaturan.downloadUrlMacos || '') ||
      downloadUrlIos !== (pengaturan.downloadUrlIos || '')
    );
  }, [
    pengaturan,
    appName,
    appTagline,
    orgAppName,
    orgAppTagline,
    logoUrl,
    loginTheme,
    loginTitle,
    loginSubtitle,
    loginBannerText,
    loginFooter,
    showRegisterBtn,
    showDownloadBtn,
    appAktif,
    maintenanceMsg,
    agendaSelfReg,
    appPengumuman,
    publicFormBaseUrl,
    downloadUrlAndroidApk,
    downloadUrlWindows,
    downloadUrlMacos,
    downloadUrlIos,
  ]);

  const handleSendTestEmail = async () => {
    if (!authToken || sendingTestEmail) return;
    const target = testTargetEmail.trim().toLowerCase();
    if (!target || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(target)) {
      onNotify('Masukkan alamat email tujuan uji coba yang valid.', 'error');
      return;
    }
    setSendingTestEmail(true);
    try {
      const res = await fetch('/api/email/send-test', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ toEmail: target }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        provider?: string | null;
        error?: string;
      };
      if (res.ok && json.ok) {
        onNotify(
          `Email uji coba terkirim ke ${target} (${json.provider?.toUpperCase() || 'Server'}).`,
          'success'
        );
      } else {
        onNotify(json.error || 'Pengiriman email uji coba belum berhasil.', 'error');
      }
    } catch {
      onNotify('Gagal menghubungi layanan email server.', 'error');
    } finally {
      setSendingTestEmail(false);
    }
  };

  const handleUploadLogo = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      onNotify('Pilih file gambar (PNG, JPG, WebP, atau SVG).', 'error');
      return;
    }
    setUploadingLogo(true);
    try {
      const reader = new FileReader();
      const rawDataUrl = await new Promise<string>((resolve, reject) => {
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('Gagal membaca file gambar'));
        reader.readAsDataURL(file);
      });
      const compressed = await compressImageDataUrlForFirestore(rawDataUrl);
      setLogoUrl(compressed);
      onNotify('Logo siap disimpan. Klik "Simpan" untuk menerapkan.', 'info');
    } catch {
      onNotify('Gagal memproses file logo.', 'error');
    } finally {
      setUploadingLogo(false);
      e.target.value = '';
    }
  };

  const handleResetForm = () => {
    setAppName(pengaturan.memberAppName || 'SIPRAM');
    setAppTagline(pengaturan.memberAppTagline || 'Aplikasi Anggota Gerakan Pramuka');
    setOrgAppName(pengaturan.orgAppName || '');
    setOrgAppTagline(pengaturan.orgAppTagline || '');
    setLogoUrl(pengaturan.memberAppLogoUrl || '');
    setLoginTheme(resolveLoginThemeSetting(pengaturan.memberLoginTheme));
    setLoginTitle(pengaturan.memberLoginTitle || DEFAULT_LOGIN_TITLE);
    setLoginSubtitle(pengaturan.memberLoginSubtitle || DEFAULT_LOGIN_SUBTITLE);
    setLoginBannerText(pengaturan.memberLoginBannerText || '');
    setLoginFooter(pengaturan.memberLoginFooter || DEFAULT_LOGIN_FOOTER);
    setShowRegisterBtn(pengaturan.memberShowRegisterButton !== false);
    setShowDownloadBtn(pengaturan.memberShowDownloadButton !== false);
    setAppAktif(pengaturan.memberAppAktif !== false);
    setMaintenanceMsg(pengaturan.memberMaintenanceMessage || '');
    setAgendaSelfReg(pengaturan.memberAgendaSelfRegister !== false);
    setAppPengumuman(pengaturan.memberAppPengumuman || '');
    setPublicFormBaseUrl(pengaturan.publicFormBaseUrl || '');
    setDownloadUrlAndroidApk(pengaturan.downloadUrlAndroidApk || '');
    setDownloadUrlWindows(pengaturan.downloadUrlWindows || '');
    setDownloadUrlMacos(pengaturan.downloadUrlMacos || '');
    setDownloadUrlIos(pengaturan.downloadUrlIos || '');
    onNotify('Perubahan dikembalikan ke pengaturan tersimpan.', 'info');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!permissions.canEdit) {
      onNotify('Akun Anda tidak memiliki izin mengubah pengaturan aplikasi.', 'error');
      return;
    }
    onSavePengaturan({
      memberAppName: appName.trim() || 'SIPRAM',
      memberAppTagline: appTagline.trim() || 'Aplikasi Anggota Gerakan Pramuka',
      orgAppName: orgAppName.trim(),
      orgAppTagline: orgAppTagline.trim(),
      memberAppLogoUrl: logoUrl.trim(),
      memberLoginTheme: loginTheme,
      memberLoginTitle: loginTitle.trim() || DEFAULT_LOGIN_TITLE,
      memberLoginSubtitle: loginSubtitle.trim() || DEFAULT_LOGIN_SUBTITLE,
      memberLoginBannerText: loginBannerText.trim(),
      memberLoginFooter: loginFooter.trim() || DEFAULT_LOGIN_FOOTER,
      memberAllowCredentialLogin: true,
      memberAllowGoogleLogin: false,
      memberShowRegisterButton: showRegisterBtn,
      memberShowDownloadButton: showDownloadBtn,
      memberAppAktif: appAktif,
      memberMaintenanceMessage: maintenanceMsg.trim(),
      memberAgendaSelfRegister: agendaSelfReg,
      memberAppPengumuman: appPengumuman.trim(),
      publicFormBaseUrl: publicFormBaseUrl.trim(),
      downloadUrlAndroidApk: downloadUrlAndroidApk.trim(),
      downloadUrlWindows: downloadUrlWindows.trim(),
      downloadUrlMacos: downloadUrlMacos.trim(),
      downloadUrlIos: downloadUrlIos.trim(),
    });
  };

  const resolvedShareAppUrl = useMemo(() => {
    const customOrigin = normalizeBaseOrigin(publicFormBaseUrl);
    if (customOrigin) {
      return `${customOrigin}/?app=anggota`;
    }
    if (typeof window !== 'undefined' && window.location.origin) {
      const currentOrigin = normalizeBaseOrigin(window.location.origin);
      if (currentOrigin && !isDevOrPreviewOrigin(currentOrigin)) {
        return `${currentOrigin}/?app=anggota`;
      }
    }
    if (memberAppUrl) {
      try {
        const parsed = new URL(memberAppUrl);
        if (!isDevOrPreviewOrigin(parsed.origin)) {
          return parsed.toString();
        }
      } catch {
        // Fallback below
      }
    }
    return `${PRODUCTION_MEMBER_APP_ORIGIN}/?app=anggota`;
  }, [memberAppUrl, publicFormBaseUrl]);

  const resolvedOrgAppUrl = useMemo(() => {
    if (orgAppUrl) return orgAppUrl;
    if (typeof window !== 'undefined' && window.location.origin) {
      return `${window.location.origin}/?app=organisasi`;
    }
    return `${PRODUCTION_MEMBER_APP_ORIGIN}/?app=organisasi`;
  }, [orgAppUrl]);

  const handleCopyShareUrl = async () => {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(resolvedShareAppUrl);
      } else {
        const textarea = document.createElement('textarea');
        textarea.value = resolvedShareAppUrl;
        textarea.style.position = 'fixed';
        textarea.style.opacity = '0';
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand('copy');
        document.body.removeChild(textarea);
      }
      setCopiedShareUrl(true);
      onNotify('Tautan aplikasi berhasil disalin ke clipboard.', 'success');
      window.setTimeout(() => setCopiedShareUrl(false), 2000);
    } catch {
      onNotify('Gagal menyalin tautan aplikasi.', 'error');
    }
  };

  const handleShareApp = async () => {
    const title = `${appName.trim() || 'SIPRAM'} — DKR Selaawi`;
    const text = `Akses dan pasang aplikasi ${appName.trim() || 'SIPRAM'} (${
      appTagline.trim() || 'Aplikasi Anggota Gerakan Pramuka'
    }).`;

    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title,
          text,
          url: resolvedShareAppUrl,
        });
        onNotify('Aplikasi berhasil dibagikan.', 'success');
        return;
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') {
          return;
        }
      }
    }
    await handleCopyShareUrl();
  };

  const categories = useMemo<CategoryMeta[]>(() => {
    const base: CategoryMeta[] = [
      {
        id: 'umum',
        group: 'Aplikasi & Akses',
        label: 'Umum & Identitas',
        subtitle: 'Logo, nama Aplikasi Anggota, dan Portal Organisasi.',
        iconBg: 'bg-gradient-to-b from-[#8E8E93] to-[#636366] shadow-[0_2px_8px_-2px_rgba(99,99,102,0.42)]',
        icon: SlidersHorizontal,
        keywords: [
          'umum',
          'identitas',
          'logo',
          'ikon',
          'nama',
          'tagline',
          'organisasi',
          'ambalan',
        ],
      },
      ...(onDeleteOrgAccount
        ? [
            {
              id: 'akun-organisasi' as const,
              group: 'Aplikasi & Akses' as const,
              label: 'Akun Organisasi',
              subtitle: 'Kelola akun login satuan dan ambalan.',
              iconBg: 'bg-gradient-to-b from-[#5E5CE6] to-[#4341C7] shadow-[0_2px_8px_-2px_rgba(88,86,214,0.42)]',
              icon: Building2,
              keywords: ['akun', 'organisasi', 'ambalan', 'satuan', 'login', 'password', 'admin'],
            },
          ]
        : []),
      {
        id: 'tampilan',
        group: 'Tampilan & Operasional',
        label: 'Tampilan & Login',
        subtitle: 'Tema halaman masuk, teks, tombol, dan pratinjau langsung.',
        iconBg: 'bg-gradient-to-b from-[#0A84FF] to-[#0066CC] shadow-[0_2px_8px_-2px_rgba(0,122,255,0.42)]',
        icon: Lock,
        keywords: [
          'tampilan',
          'login',
          'tema',
          'gelap',
          'terang',
          'footer',
          'banner',
          'pratinjau',
          'daftar',
          'pwa',
        ],
      },
      {
        id: 'akses',
        group: 'Tampilan & Operasional',
        label: 'Akses & Pengumuman',
        subtitle: 'Status operasional, mode pemeliharaan, dan pengumuman beranda.',
        iconBg: 'bg-gradient-to-b from-[#FF453A] to-[#D70015] shadow-[0_2px_8px_-2px_rgba(255,59,48,0.42)]',
        icon: Megaphone,
        keywords: [
          'akses',
          'operasional',
          'pemeliharaan',
          'maintenance',
          'pengumuman',
          'agenda',
          'aktif',
        ],
      },
      {
        id: 'unduhan',
        group: 'Distribusi & Layanan',
        label: 'Unduhan & Berbagi',
        subtitle: 'Domain publik, tautan unduh, QR Code, dan installer perangkat.',
        iconBg: 'bg-gradient-to-b from-[#30D158] to-[#1FA845] shadow-[0_2px_8px_-2px_rgba(52,199,89,0.42)]',
        icon: Download,
        keywords: [
          'unduh',
          'download',
          'bagikan',
          'share',
          'qr',
          'domain',
          'url',
          'android',
          'apk',
          'windows',
          'macos',
          'ios',
          'installer',
        ],
      },
      {
        id: 'email',
        group: 'Distribusi & Layanan',
        label: 'Layanan Email',
        subtitle: 'Status penyedia email server dan uji coba pengiriman.',
        iconBg: 'bg-gradient-to-b from-[#32ADE6] to-[#0A84C1] shadow-[0_2px_8px_-2px_rgba(50,173,230,0.42)]',
        icon: Mail,
        keywords: ['email', 'gmail', 'smtp', 'resend', 'relay', 'notifikasi', 'uji coba', 'test'],
      },
    ];
    return base;
  }, [onDeleteOrgAccount]);

  const filteredCategories = useMemo(() => {
    const q = settingsSearch.trim().toLowerCase();
    if (!q) return categories;
    return categories.filter(
      (cat) =>
        cat.label.toLowerCase().includes(q) ||
        cat.subtitle.toLowerCase().includes(q) ||
        cat.group.toLowerCase().includes(q) ||
        cat.keywords.some((kw) => kw.includes(q))
    );
  }, [categories, settingsSearch]);

  const groupedCategories = useMemo(() => {
    const groups: CategoryMeta['group'][] = [
      'Aplikasi & Akses',
      'Tampilan & Operasional',
      'Distribusi & Layanan',
    ];
    return groups
      .map((group) => ({
        group,
        items: filteredCategories.filter((c) => c.group === group),
      }))
      .filter((g) => g.items.length > 0);
  }, [filteredCategories]);

  const currentCategory = useMemo(
    () => categories.find((c) => c.id === activeCategory) || categories[0],
    [categories, activeCategory]
  );

  const selectCategory = (id: SettingsCategoryId) => {
    setActiveCategory(id);
    setMobileDetailOpen(true);
  };

  // Borderless AppleOS inset grouped surfaces
  const groupSurface = isLight
    ? 'bg-white/75 backdrop-blur-xl shadow-[0_1px_2px_rgba(15,23,42,0.03),0_10px_28px_-16px_rgba(128,0,32,0.12)]'
    : 'bg-white/[0.06] backdrop-blur-xl shadow-[0_6px_24px_-10px_rgba(0,0,0,0.45)]';
  const dividerCls = isLight ? 'divide-black/[0.06]' : 'divide-white/[0.07]';
  const rowHoverCls = isLight ? 'hover:bg-[#9b0923]/[0.05]' : 'hover:bg-white/[0.06]';
  const activeNavCls = 'bg-[#9b0923] text-white shadow-[0_4px_14px_-4px_rgba(155,9,35,0.45)]';
  const searchInputCls = isLight
    ? 'bg-black/[0.045] text-slate-900 placeholder:text-slate-500 focus:bg-white/85 focus:shadow-[0_1px_4px_rgba(155,9,35,0.08)]'
    : 'bg-white/[0.07] text-white placeholder:text-white/40 focus:bg-white/[0.11]';
  const inlineInputCls = isLight
    ? 'bg-transparent text-slate-900 placeholder:text-slate-400 focus:outline-none text-[13px]'
    : 'bg-transparent text-white placeholder:text-white/35 focus:outline-none text-[13px]';
  const boxedInputCls = isLight
    ? 'w-full px-3.5 py-2.5 rounded-[14px] bg-black/[0.035] text-slate-900 placeholder:text-slate-400 text-[13px] focus:outline-none focus:bg-white/80 transition-colors'
    : 'w-full px-3.5 py-2.5 rounded-[14px] bg-black/25 text-white placeholder:text-white/35 text-[13px] focus:outline-none focus:bg-black/35 transition-colors';
  const secondaryBtnCls = isLight
    ? 'bg-black/[0.05] hover:bg-[#9b0923]/[0.09] text-slate-800'
    : 'bg-white/[0.08] hover:bg-[#9b0923]/25 text-white/90';

  const isLightPreview =
    loginTheme === 'light' || (loginTheme === 'auto' && themeMode === 'light');

  const getTrailingMeta = (id: SettingsCategoryId): string | null => {
    switch (id) {
      case 'akun-organisasi':
        return `${orgAccounts.length}`;
      case 'tampilan':
        return loginTheme === 'auto' ? 'Otomatis' : loginTheme === 'dark' ? 'Gelap' : 'Terang';
      case 'akses':
        return appAktif ? 'Aktif' : 'Pemeliharaan';
      case 'email':
        return emailStatusInfo?.configured ? 'Aktif' : 'Belum aktif';
      default:
        return null;
    }
  };

  const ActiveIcon = currentCategory.icon;
  const isFormCategory = activeCategory !== 'akun-organisasi';

  const installerFields = [
    {
      id: 'setting-dl-android',
      label: 'Android (.APK)',
      placeholder: 'https://.../SIPRAM.apk',
      value: downloadUrlAndroidApk,
      onChange: setDownloadUrlAndroidApk,
    },
    {
      id: 'setting-dl-windows',
      label: 'Windows (.EXE / .MSIX)',
      placeholder: 'https://.../SIPRAM-Setup.exe',
      value: downloadUrlWindows,
      onChange: setDownloadUrlWindows,
    },
    {
      id: 'setting-dl-macos',
      label: 'macOS (.DMG / .PKG)',
      placeholder: 'https://.../SIPRAM-macOS.dmg',
      value: downloadUrlMacos,
      onChange: setDownloadUrlMacos,
    },
    {
      id: 'setting-dl-ios',
      label: 'iOS (.IPA / TestFlight)',
      placeholder: 'https://testflight.apple.com/join/...',
      value: downloadUrlIos,
      onChange: setDownloadUrlIos,
    },
  ];

  const renderSaveBar = () => (
    <div className="flex items-center gap-2 shrink-0">
      <button
        type="button"
        onClick={handleResetForm}
        disabled={!isDirty}
        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[10px] text-xs font-medium transition-colors disabled:opacity-40 cursor-pointer ${secondaryBtnCls}`}
      >
        <RotateCcw className="w-3.5 h-3.5" />
        <span>Reset</span>
      </button>
      <button
        type="submit"
        disabled={!permissions.canEdit}
        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-[10px] bg-gradient-to-r from-[#9b0923] to-[#630922] hover:from-[#b4102e] hover:to-[#800020] disabled:opacity-50 text-white text-xs font-semibold shadow-sm transition-all cursor-pointer"
      >
        <Save className="w-3.5 h-3.5" />
        <span>Simpan</span>
      </button>
    </div>
  );

  return (
    <div className="bg-transparent">
      <div className="flex flex-col lg:flex-row lg:gap-7 min-h-[600px]">
        {/* LEFT PANE: AppleOS Settings Category Sidebar */}
        <aside
          className={`lg:w-[272px] xl:w-[288px] shrink-0 space-y-4 ${
            mobileDetailOpen ? 'hidden lg:block' : 'block'
          }`}
        >
          <div className="px-1 pt-0.5 flex items-center justify-between">
            <h2 className="text-[20px] font-bold tracking-tight news-ink">Pengaturan</h2>
            {isDirty && (
              <span
                className={`text-[11px] font-medium ${
                  isLight ? 'text-amber-700' : 'text-amber-300'
                }`}
              >
                Belum disimpan
              </span>
            )}
          </div>

          <div className="relative">
            <Search className="w-3.5 h-3.5 news-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={settingsSearch}
              onChange={(e) => setSettingsSearch(e.target.value)}
              placeholder="Cari pengaturan..."
              className={`w-full pl-8 pr-8 py-2 rounded-xl text-[13px] focus:outline-none transition-all ${searchInputCls}`}
            />
            {settingsSearch && (
              <button
                type="button"
                onClick={() => setSettingsSearch('')}
                aria-label="Hapus pencarian"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 news-muted hover:news-ink cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* App Identity Card */}
          <button
            type="button"
            onClick={() => selectCategory('umum')}
            className={`w-full rounded-[20px] p-3 flex items-center gap-3 text-left transition-colors cursor-pointer ${groupSurface} ${rowHoverCls}`}
          >
            <div
              className={`w-11 h-11 rounded-[14px] flex items-center justify-center p-1.5 shrink-0 overflow-hidden ${
                isLight ? 'bg-[#9b0923]/[0.08]' : 'bg-[#9b0923]/25'
              }`}
            >
              {logoUrl.trim() ? (
                <img
                  src={logoUrl.trim()}
                  alt={appName || 'SIPRAM'}
                  className="w-full h-full object-contain rounded-lg"
                />
              ) : (
                <RamyaLogo alt="SIPRAM" className="w-full h-full object-contain" />
              )}
            </div>
            <div className="min-w-0 flex-1">
              <div className="font-sipram-brand text-[14px] font-bold news-ink truncate">
                {appName.trim() || 'SIPRAM'}
              </div>
              <div className="text-[11.5px] news-muted truncate">
                {appTagline.trim() || 'Aplikasi Anggota Gerakan Pramuka'}
              </div>
            </div>
            <ChevronRight className="w-4 h-4 news-muted shrink-0 opacity-60" />
          </button>

          {groupedCategories.length === 0 ? (
            <div className="py-6 text-center text-xs news-muted">
              Pengaturan &ldquo;{settingsSearch}&rdquo; tidak ditemukan.
            </div>
          ) : (
            <div className="space-y-4">
              {groupedCategories.map(({ group, items }) => (
                <div key={group}>
                  <div className="px-2.5 mb-1.5 text-[11px] font-semibold uppercase tracking-wider news-muted">
                    {group}
                  </div>
                  <div
                    className={`rounded-[20px] overflow-hidden divide-y ${groupSurface} ${dividerCls}`}
                  >
                    {items.map((item) => {
                      const Icon = item.icon;
                      const isActive = item.id === activeCategory;
                      const trailing = getTrailingMeta(item.id);
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => selectCategory(item.id)}
                          className={`w-full px-3 py-2.5 flex items-center gap-2.5 text-left transition-colors cursor-pointer ${
                            isActive ? activeNavCls : rowHoverCls
                          }`}
                        >
                          <span
                            className={`w-6 h-6 flex items-center justify-center shrink-0 ${
                              isActive ? 'text-white' : 'news-ink'
                            }`}
                          >
                            <Icon className="w-[17px] h-[17px]" />
                          </span>
                          <span
                            className={`flex-1 min-w-0 text-[13px] font-medium truncate ${
                              isActive ? 'text-white' : 'news-ink'
                            }`}
                          >
                            {item.label}
                          </span>
                          {trailing && (
                            <span
                              className={`text-[11.5px] shrink-0 tabular-nums ${
                                isActive ? 'text-white/80' : 'news-muted'
                              }`}
                            >
                              {trailing}
                            </span>
                          )}
                          <ChevronRight
                            className={`w-3.5 h-3.5 shrink-0 ${
                              isActive ? 'text-white/75' : 'news-muted opacity-55'
                            }`}
                          />
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}
        </aside>

        {/* RIGHT PANE: Detail View */}
        <div
          className={`flex-1 min-w-0 pt-0.5 ${mobileDetailOpen ? 'block' : 'hidden lg:block'}`}
        >
          <div className="lg:hidden mb-3">
            <button
              type="button"
              onClick={() => setMobileDetailOpen(false)}
              className="inline-flex items-center gap-1 text-[13px] font-semibold news-accent cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
              <span>Pengaturan</span>
            </button>
          </div>

          {!isFormCategory ? (
            <div className="space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-1 pb-1">
                <div className="flex items-center gap-3 min-w-0">
                  <span className="w-7 h-7 flex items-center justify-center shrink-0 news-ink">
                    <ActiveIcon className="w-5 h-5" />
                  </span>
                  <div className="min-w-0">
                    <h3 className="text-[17px] font-bold tracking-tight news-ink">
                      {currentCategory.label}
                    </h3>
                    <p className="text-xs news-muted truncate">{currentCategory.subtitle}</p>
                  </div>
                </div>
              </div>

              {onDeleteOrgAccount && (
                <KelolaAkunOrganisasiCard
                  organisasiList={organisasiList}
                  orgAccounts={orgAccounts}
                  accountsLoading={accountsLoading}
                  permissions={permissions}
                  authToken={authToken}
                  orgAppUrl={resolvedOrgAppUrl}
                  themeMode={themeMode}
                  onDeleteOrgAccount={onDeleteOrgAccount}
                  onNotify={onNotify}
                />
              )}
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-5 pb-16">
              {/* Detail Header */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-1 pb-1">
                <div className="flex items-center gap-3 min-w-0">
                  <span className="w-7 h-7 flex items-center justify-center shrink-0 news-ink">
                    <ActiveIcon className="w-5 h-5" />
                  </span>
                  <div className="min-w-0">
                    <h3 className="text-[17px] font-bold tracking-tight news-ink">
                      {currentCategory.label}
                    </h3>
                    <p className="text-xs news-muted truncate">{currentCategory.subtitle}</p>
                  </div>
                </div>
                {renderSaveBar()}
              </div>

              {/* CATEGORY 1: UMUM & IDENTITAS */}
              {activeCategory === 'umum' && (
                <div className="space-y-5 max-w-3xl">
                  <div>
                    <SettingsSectionHeader title="Aplikasi Anggota" />
                    <div
                      className={`rounded-[20px] overflow-hidden divide-y ${groupSurface} ${dividerCls}`}
                    >
                      <div className="px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <div
                            className={`w-14 h-14 rounded-[16px] flex items-center justify-center p-2 shrink-0 overflow-hidden ${
                              isLight ? 'bg-[#9b0923]/[0.07]' : 'bg-[#9b0923]/25'
                            }`}
                          >
                            {logoUrl.trim() ? (
                              <img
                                src={logoUrl.trim()}
                                alt={appName || 'Logo Aplikasi'}
                                className="w-full h-full object-contain rounded-lg"
                              />
                            ) : (
                              <RamyaLogo
                                alt="Logo default SIPRAM"
                                className="w-full h-full object-contain"
                              />
                            )}
                          </div>
                          <div className="min-w-0">
                            <div className="text-[13px] font-semibold news-ink">Logo Aplikasi</div>
                            <p className="text-[11.5px] news-muted mt-0.5 leading-snug">
                              Format persegi transparan PNG, WebP, atau SVG.
                            </p>
                            <button
                              type="button"
                              onClick={() => setShowLogoUrlField((prev) => !prev)}
                              className="text-[11px] font-medium news-accent hover:underline mt-0.5 cursor-pointer"
                            >
                              {showLogoUrlField ? 'Sembunyikan URL gambar' : 'Gunakan URL gambar'}
                            </button>
                          </div>
                        </div>
                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[10px] bg-gradient-to-r from-[#9b0923] to-[#630922] hover:from-[#b4102e] hover:to-[#800020] text-white text-xs font-semibold cursor-pointer transition-all shadow-sm">
                            <Upload className="w-3.5 h-3.5" />
                            <span>{uploadingLogo ? 'Memproses...' : 'Unggah'}</span>
                            <input
                              type="file"
                              accept="image/*"
                              disabled={uploadingLogo || !permissions.canEdit}
                              onChange={(e) => void handleUploadLogo(e)}
                              className="hidden"
                            />
                          </label>
                          {logoUrl.trim() && (
                            <button
                              type="button"
                              onClick={() => setLogoUrl('')}
                              className={`px-3 py-1.5 rounded-[10px] text-xs font-medium cursor-pointer transition-colors ${secondaryBtnCls}`}
                            >
                              Bawaan
                            </button>
                          )}
                        </div>
                      </div>

                      {showLogoUrlField && (
                        <div className="px-4 py-2.5 flex flex-col sm:flex-row sm:items-center gap-1.5 sm:gap-4">
                          <label
                            htmlFor="setting-logo-url"
                            className="text-[13px] font-medium news-ink sm:w-44 shrink-0"
                          >
                            URL Logo Kustom
                          </label>
                          <input
                            id="setting-logo-url"
                            type="text"
                            value={logoUrl}
                            onChange={(e) => setLogoUrl(e.target.value)}
                            placeholder="https://.../logo.png"
                            className={`flex-1 sm:text-right py-1 font-mono text-[12px] ${inlineInputCls}`}
                          />
                        </div>
                      )}

                      <div className="px-4 py-2.5 flex flex-col sm:flex-row sm:items-center gap-1.5 sm:gap-4">
                        <label
                          htmlFor="setting-app-name"
                          className="text-[13px] font-medium news-ink sm:w-44 shrink-0"
                        >
                          Nama Aplikasi
                        </label>
                        <input
                          id="setting-app-name"
                          type="text"
                          value={appName}
                          onChange={(e) => setAppName(e.target.value)}
                          placeholder="SIPRAM"
                          className={`flex-1 sm:text-right py-1 ${inlineInputCls}`}
                        />
                      </div>

                      <div className="px-4 py-2.5 flex flex-col sm:flex-row sm:items-center gap-1.5 sm:gap-4">
                        <label
                          htmlFor="setting-app-tagline"
                          className="text-[13px] font-medium news-ink sm:w-44 shrink-0"
                        >
                          Tagline
                        </label>
                        <input
                          id="setting-app-tagline"
                          type="text"
                          value={appTagline}
                          onChange={(e) => setAppTagline(e.target.value)}
                          placeholder="Aplikasi Anggota Gerakan Pramuka"
                          className={`flex-1 sm:text-right py-1 ${inlineInputCls}`}
                        />
                      </div>
                    </div>
                    <SettingsFootnote>
                      Logo, nama, dan tagline tampil pada halaman masuk, header, dan sidebar
                      Aplikasi Anggota.
                    </SettingsFootnote>
                  </div>

                  <div>
                    <SettingsSectionHeader title="Aplikasi Organisasi" />
                    <div
                      className={`rounded-[20px] overflow-hidden divide-y ${groupSurface} ${dividerCls}`}
                    >
                      <div className="px-4 py-2.5 flex flex-col sm:flex-row sm:items-center gap-1.5 sm:gap-4">
                        <label
                          htmlFor="setting-org-app-name"
                          className="text-[13px] font-medium news-ink sm:w-44 shrink-0"
                        >
                          Nama Portal Organisasi
                        </label>
                        <input
                          id="setting-org-app-name"
                          type="text"
                          value={orgAppName}
                          onChange={(e) => setOrgAppName(e.target.value)}
                          placeholder={appName.trim() || 'SIPRAM'}
                          className={`flex-1 sm:text-right py-1 ${inlineInputCls}`}
                        />
                      </div>
                      <div className="px-4 py-2.5 flex flex-col sm:flex-row sm:items-center gap-1.5 sm:gap-4">
                        <label
                          htmlFor="setting-org-app-tagline"
                          className="text-[13px] font-medium news-ink sm:w-44 shrink-0"
                        >
                          Tagline Organisasi
                        </label>
                        <input
                          id="setting-org-app-tagline"
                          type="text"
                          value={orgAppTagline}
                          onChange={(e) => setOrgAppTagline(e.target.value)}
                          placeholder="Portal Ambalan & Satuan"
                          className={`flex-1 sm:text-right py-1 ${inlineInputCls}`}
                        />
                      </div>
                    </div>
                    <SettingsFootnote>
                      Biarkan kosong untuk otomatis mengikuti nama Aplikasi Anggota di atas.
                    </SettingsFootnote>
                  </div>
                </div>
              )}

              {/* CATEGORY 3: TAMPILAN & LOGIN */}
              {activeCategory === 'tampilan' && (
                <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
                  <div className="xl:col-span-7 space-y-5">
                    {/* Visual AppleOS Theme Picker */}
                    <div>
                      <SettingsSectionHeader title="Tema Halaman Masuk" />
                      <div className={`rounded-[20px] p-4 ${groupSurface}`}>
                        <div className="grid grid-cols-3 gap-3">
                          {(
                            [
                              { id: 'auto', label: 'Otomatis' },
                              { id: 'light', label: 'Terang' },
                              { id: 'dark', label: 'Gelap' },
                            ] as const
                          ).map((opt) => {
                            const active = loginTheme === opt.id;
                            return (
                              <button
                                key={opt.id}
                                type="button"
                                onClick={() => setLoginTheme(opt.id)}
                                className={`group text-left space-y-1.5 cursor-pointer focus:outline-none`}
                              >
                                <div
                                  className={`p-0.5 rounded-[14px] transition-all ${
                                    active
                                      ? 'ring-2 ring-[#9b0923] shadow-[0_4px_14px_-4px_rgba(155,9,35,0.4)]'
                                      : 'opacity-80 group-hover:opacity-100'
                                  }`}
                                >
                                  <ThemePreviewThumb mode={opt.id} />
                                </div>
                                <div
                                  className={`text-center text-[12px] font-medium ${
                                    active ? 'news-accent font-semibold' : 'news-muted'
                                  }`}
                                >
                                  {opt.label}
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                      <SettingsFootnote>
                        Mode Otomatis mengikuti preferensi terang/gelap pada perangkat anggota.
                      </SettingsFootnote>
                    </div>

                    {/* Konten Halaman Login */}
                    <div>
                      <SettingsSectionHeader
                        title="Konten Halaman Login"
                        trailing={
                          <button
                            type="button"
                            onClick={() => {
                              setLoginTitle(DEFAULT_LOGIN_TITLE);
                              setLoginSubtitle(DEFAULT_LOGIN_SUBTITLE);
                              setLoginFooter(DEFAULT_LOGIN_FOOTER);
                              setLoginBannerText('');
                            }}
                            className="text-[11px] font-medium news-accent hover:underline cursor-pointer"
                          >
                            Reset teks
                          </button>
                        }
                      />
                      <div
                        className={`rounded-[20px] overflow-hidden divide-y ${groupSurface} ${dividerCls}`}
                      >
                        <div className="px-4 py-2.5 flex flex-col sm:flex-row sm:items-center gap-1.5 sm:gap-4">
                          <label
                            htmlFor="setting-login-title"
                            className="text-[13px] font-medium news-ink sm:w-36 shrink-0"
                          >
                            Judul Form
                          </label>
                          <input
                            id="setting-login-title"
                            type="text"
                            value={loginTitle}
                            onChange={(e) => setLoginTitle(e.target.value)}
                            placeholder={DEFAULT_LOGIN_TITLE}
                            className={`flex-1 sm:text-right py-1 ${inlineInputCls}`}
                          />
                        </div>
                        <div className="px-4 py-2.5 flex flex-col sm:flex-row sm:items-center gap-1.5 sm:gap-4">
                          <label
                            htmlFor="setting-login-subtitle"
                            className="text-[13px] font-medium news-ink sm:w-36 shrink-0"
                          >
                            Subjudul
                          </label>
                          <input
                            id="setting-login-subtitle"
                            type="text"
                            value={loginSubtitle}
                            onChange={(e) => setLoginSubtitle(e.target.value)}
                            placeholder={DEFAULT_LOGIN_SUBTITLE}
                            className={`flex-1 sm:text-right py-1 ${inlineInputCls}`}
                          />
                        </div>
                        <div className="px-4 py-2.5 flex flex-col sm:flex-row sm:items-center gap-1.5 sm:gap-4">
                          <label
                            htmlFor="setting-login-footer"
                            className="text-[13px] font-medium news-ink sm:w-36 shrink-0"
                          >
                            Teks Footer
                          </label>
                          <input
                            id="setting-login-footer"
                            type="text"
                            value={loginFooter}
                            onChange={(e) => setLoginFooter(e.target.value)}
                            placeholder={DEFAULT_LOGIN_FOOTER}
                            className={`flex-1 sm:text-right py-1 ${inlineInputCls}`}
                          />
                        </div>
                        <div className="px-4 py-3 space-y-1.5">
                          <label
                            htmlFor="setting-login-banner"
                            className="block text-[13px] font-medium news-ink"
                          >
                            Pesan Banner Login (Opsional)
                          </label>
                          <textarea
                            id="setting-login-banner"
                            rows={2}
                            value={loginBannerText}
                            onChange={(e) => setLoginBannerText(e.target.value)}
                            placeholder="Contoh: Gunakan akun default yang dikirim ke Gmail Anda setelah mendaftar."
                            className={boxedInputCls}
                          />
                        </div>
                      </div>
                    </div>

                    {/* Opsi Navigasi */}
                    <div>
                      <SettingsSectionHeader title="Tombol Halaman & Navigasi" />
                      <div
                        className={`rounded-[20px] overflow-hidden divide-y ${groupSurface} ${dividerCls}`}
                      >
                        <div className="px-4 py-3 flex items-center justify-between gap-4">
                          <div className="min-w-0">
                            <div className="text-[13px] font-medium news-ink">
                              Tombol Daftar Anggota Baru
                            </div>
                            <p className="text-[11.5px] news-muted mt-0.5">
                              Tampilkan tautan formulir pendaftaran terbuka di halaman masuk.
                            </p>
                          </div>
                          <SettingsSwitch
                            label="Tombol Daftar Anggota Baru"
                            checked={showRegisterBtn}
                            disabled={!permissions.canEdit}
                            isLight={isLight}
                            onChange={setShowRegisterBtn}
                          />
                        </div>
                        <div className="px-4 py-3 flex items-center justify-between gap-4">
                          <div className="min-w-0">
                            <div className="text-[13px] font-medium news-ink">
                              Tombol Unduh Aplikasi (PWA)
                            </div>
                            <p className="text-[11.5px] news-muted mt-0.5">
                              Tampilkan panduan instalasi di sidebar aplikasi anggota.
                            </p>
                          </div>
                          <SettingsSwitch
                            label="Tombol Unduh Aplikasi (PWA)"
                            checked={showDownloadBtn}
                            disabled={!permissions.canEdit}
                            isLight={isLight}
                            onChange={setShowDownloadBtn}
                          />
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Live Login Preview */}
                  <div className="xl:col-span-5 xl:sticky xl:top-5">
                    <SettingsSectionHeader
                      title="Pratinjau Langsung"
                      trailing={
                        <span className="text-[11px] font-medium news-accent">Real-time</span>
                      }
                    />
                    <div
                      className={`relative overflow-hidden rounded-[20px] p-4 sm:p-5 transition-colors shadow-[0_8px_28px_-12px_rgba(15,23,42,0.18)] ${
                        isLightPreview
                          ? 'member-login-canvas-light text-slate-900'
                          : 'member-login-canvas-dark text-[#F8EEF1]'
                      }`}
                    >
                      <div
                        className={`relative z-10 rounded-xl border p-4 space-y-3.5 transition-colors ${
                          isLightPreview ? 'glass-login-card-light' : 'glass-login-card-dark'
                        }`}
                      >
                        <div className="flex flex-col items-center text-center space-y-1.5">
                          <div className="h-11 w-11 flex items-center justify-center">
                            {logoUrl.trim() ? (
                              <img
                                src={logoUrl.trim()}
                                alt={appName || 'Logo'}
                                className="h-11 w-11 rounded-xl object-contain"
                              />
                            ) : (
                              <RamyaLogo
                                alt="Logo SIPRAM"
                                className="h-11 w-auto object-contain"
                              />
                            )}
                          </div>
                          <div>
                            <div
                              className={`text-base font-extrabold tracking-tight ${
                                isLightPreview ? 'text-slate-900' : 'text-white'
                              }`}
                            >
                              {loginTitle.trim() ? (
                                loginTitle.trim()
                              ) : (
                                <>
                                  Masuk ke{' '}
                                  <span className="font-sipram-brand">
                                    {appName.trim() || 'SIPRAM'}
                                  </span>
                                </>
                              )}
                            </div>
                            <div
                              className={`text-[10px] leading-snug ${
                                isLightPreview ? 'text-slate-500' : 'text-[#B894A1]'
                              }`}
                            >
                              {loginSubtitle.trim() || DEFAULT_LOGIN_SUBTITLE}
                            </div>
                          </div>
                        </div>

                        {loginBannerText.trim() && (
                          <div
                            className={`rounded-lg border px-2.5 py-2 flex items-start gap-1.5 text-[10px] ${
                              isLightPreview
                                ? 'border-amber-200 bg-amber-50 text-amber-900'
                                : 'border-amber-500/35 bg-amber-950/30 text-amber-100'
                            }`}
                          >
                            <Megaphone className="w-3 h-3 shrink-0 mt-0.5 text-amber-500" />
                            <span className="leading-snug">{loginBannerText.trim()}</span>
                          </div>
                        )}

                        <div
                          className={`border-t pt-2.5 space-y-2 ${
                            isLightPreview ? 'border-slate-100' : 'border-[#331520]'
                          }`}
                        >
                          <div
                            className={`h-8 rounded-lg border px-2.5 flex items-center text-[10px] ${
                              isLightPreview
                                ? 'glass-login-input-light text-slate-400'
                                : 'glass-login-input-dark text-[#9C7683]'
                            }`}
                          >
                            Masukkan username atau email
                          </div>
                          <div
                            className={`h-8 rounded-lg border px-2.5 flex items-center text-[10px] ${
                              isLightPreview
                                ? 'glass-login-input-light text-slate-400'
                                : 'glass-login-input-dark text-[#9C7683]'
                            }`}
                          >
                            Masukkan password
                          </div>
                          <div className="h-8 rounded-lg bg-gradient-to-r from-[#9b0923] to-[#630922] text-white text-[11px] font-bold flex items-center justify-center gap-1">
                            <span>Masuk ke</span>
                            <span className="font-sipram-brand">{appName.trim() || 'SIPRAM'}</span>
                          </div>
                        </div>

                        {showRegisterBtn && (
                          <div className="space-y-2">
                            <div className="flex items-center gap-2">
                              <div
                                className={`flex-1 border-t ${
                                  isLightPreview ? 'border-slate-200' : 'border-[#331520]'
                                }`}
                              />
                              <span
                                className={`text-[9.5px] font-medium ${
                                  isLightPreview ? 'text-slate-400' : 'text-[#9C7683]'
                                }`}
                              >
                                atau
                              </span>
                              <div
                                className={`flex-1 border-t ${
                                  isLightPreview ? 'border-slate-200' : 'border-[#331520]'
                                }`}
                              />
                            </div>
                            <div className="login-btn-green h-7 rounded-lg border text-[10px] font-semibold flex items-center justify-center gap-1.5">
                              <UserPlus className="w-3 h-3" />
                              <span>Daftar Anggota Baru</span>
                            </div>
                          </div>
                        )}
                      </div>

                      <div className="member-login-footer text-center text-[9.5px] mt-3 space-y-0.5">
                        <div>{loginFooter.trim() || DEFAULT_LOGIN_FOOTER}</div>
                        <div className="text-[9px] opacity-85">Developed by Anamsel Creative Studio</div>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* CATEGORY 4: AKSES & PENGUMUMAN */}
              {activeCategory === 'akses' && (
                <div className="space-y-5 max-w-3xl">
                  <div>
                    <SettingsSectionHeader title="Status Operasional" />
                    <div
                      className={`rounded-[20px] overflow-hidden divide-y ${groupSurface} ${dividerCls}`}
                    >
                      <div className="px-4 py-3 flex items-center justify-between gap-4">
                        <div className="min-w-0">
                          <div className="text-[13px] font-medium news-ink">
                            Aktifkan Aplikasi Anggota
                          </div>
                          <p className="text-[11.5px] news-muted mt-0.5">
                            Jika dimatikan, anggota melihat layar pemeliharaan sampai diaktifkan
                            kembali.
                          </p>
                        </div>
                        <SettingsSwitch
                          label="Aktifkan Aplikasi Anggota"
                          checked={appAktif}
                          disabled={!permissions.canEdit}
                          isLight={isLight}
                          onChange={setAppAktif}
                        />
                      </div>

                      {!appAktif && (
                        <div
                          className={`px-4 py-3.5 space-y-3 ${
                            isLight ? 'bg-amber-50/75' : 'bg-amber-500/10'
                          }`}
                        >
                          <div className="space-y-1.5">
                            <label
                              htmlFor="setting-maintenance-msg"
                              className={`flex items-center gap-1.5 text-xs font-semibold ${
                                isLight ? 'text-amber-800' : 'text-amber-300'
                              }`}
                            >
                              <AlertCircle className="w-3.5 h-3.5" />
                              <span>Pesan Mode Pemeliharaan</span>
                            </label>
                            <textarea
                              id="setting-maintenance-msg"
                              rows={2}
                              value={maintenanceMsg}
                              onChange={(e) => setMaintenanceMsg(e.target.value)}
                              placeholder="Aplikasi sedang diperbarui oleh tim IT DKR. Silakan kembali pukul 18.00 WIB."
                              className={boxedInputCls}
                            />
                          </div>
                          <div
                            className={`rounded-[14px] px-3.5 py-2.5 text-[11.5px] leading-relaxed ${
                              isLight
                                ? 'bg-white/75 text-slate-700'
                                : 'bg-black/25 text-white/80'
                            }`}
                          >
                            <div className="font-semibold mb-0.5 news-ink">
                              Pratinjau Layar Anggota
                            </div>
                            {maintenanceMsg.trim() ||
                              `Akses aplikasi anggota sementara dinonaktifkan oleh pengurus. Silakan coba lagi nanti.`}
                          </div>
                        </div>
                      )}

                      <div className="px-4 py-3 flex items-center justify-between gap-4">
                        <div className="min-w-0">
                          <div className="text-[13px] font-medium news-ink">
                            Pendaftaran Mandiri Agenda
                          </div>
                          <p className="text-[11.5px] news-muted mt-0.5">
                            Izinkan anggota langsung mendaftar kegiatan dari tab Agenda.
                          </p>
                        </div>
                        <SettingsSwitch
                          label="Pendaftaran Mandiri Agenda"
                          checked={agendaSelfReg}
                          disabled={!permissions.canEdit}
                          isLight={isLight}
                          onChange={setAgendaSelfReg}
                        />
                      </div>
                    </div>
                  </div>

                  <div>
                    <SettingsSectionHeader
                      title="Pengumuman Beranda"
                      trailing={
                        appPengumuman.trim() ? (
                          <button
                            type="button"
                            onClick={() => setAppPengumuman('')}
                            className="text-[11px] font-medium text-rose-500 hover:underline cursor-pointer"
                          >
                            Hapus pengumuman
                          </button>
                        ) : null
                      }
                    />
                    <div className={`rounded-[20px] overflow-hidden p-4 space-y-3 ${groupSurface}`}>
                      <div className="space-y-1.5">
                        <label
                          htmlFor="setting-app-announcement"
                          className="block text-[13px] font-medium news-ink"
                        >
                          Banner Pengumuman Aplikasi Anggota &amp; Organisasi
                        </label>
                        <textarea
                          id="setting-app-announcement"
                          rows={3}
                          value={appPengumuman}
                          onChange={(e) => setAppPengumuman(e.target.value)}
                          placeholder="Kosongkan bila tidak ada pengumuman khusus."
                          className={boxedInputCls}
                        />
                      </div>
                      {appPengumuman.trim() && (
                        <div
                          className={`rounded-[14px] px-3.5 py-2.5 flex items-start gap-2 text-xs ${
                            isLight
                              ? 'bg-[#9b0923]/[0.07] text-[#6e0619]'
                              : 'bg-[#9b0923]/20 text-rose-100'
                          }`}
                        >
                          <Megaphone className="w-3.5 h-3.5 shrink-0 mt-0.5 text-[#9b0923] dark:text-rose-300" />
                          <span className="leading-relaxed">{appPengumuman.trim()}</span>
                        </div>
                      )}
                    </div>
                    <SettingsFootnote>
                      Teks pengumuman akan muncul sebagai banner di bagian atas beranda anggota dan
                      portal organisasi.
                    </SettingsFootnote>
                  </div>
                </div>
              )}

              {/* CATEGORY 5: UNDUHAN & BERBAGI */}
              {activeCategory === 'unduhan' && (
                <div className="space-y-5 max-w-3xl">
                  <div>
                    <SettingsSectionHeader title="Distribusi & Domain Publik" />
                    <div
                      className={`rounded-[20px] overflow-hidden divide-y ${groupSurface} ${dividerCls}`}
                    >
                      <div className="px-4 py-3 flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <span className="w-7 h-7 rounded-lg bg-[#9b0923] shadow-[0_2px_10px_-2px_rgba(155,9,35,0.34)] text-white flex items-center justify-center shrink-0">
                            <Smartphone className="w-3.5 h-3.5" />
                          </span>
                          <div className="min-w-0">
                            <div className="text-[13px] font-medium news-ink">
                              Tautan Aplikasi Anggota
                              {pwaInstall?.isInstalled ? ' · Terpasang' : ''}
                            </div>
                            <div className="text-[11.5px] font-mono news-muted truncate">
                              {resolvedShareAppUrl}
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <a
                            href={resolvedShareAppUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            aria-label="Buka tautan aplikasi anggota"
                            className={`inline-flex items-center justify-center p-1.5 rounded-[10px] transition-colors ${secondaryBtnCls}`}
                          >
                            <ExternalLink className="w-3.5 h-3.5 news-muted" />
                          </a>
                          <button
                            type="button"
                            onClick={() => void handleCopyShareUrl()}
                            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[10px] text-xs font-medium cursor-pointer transition-colors ${secondaryBtnCls}`}
                          >
                            {copiedShareUrl ? (
                              <Check className="w-3.5 h-3.5 text-emerald-500" />
                            ) : (
                              <Copy className="w-3.5 h-3.5 news-muted" />
                            )}
                            <span>{copiedShareUrl ? 'Tersalin' : 'Salin'}</span>
                          </button>
                        </div>
                      </div>

                      <div className="px-4 py-2.5 flex flex-col sm:flex-row sm:items-center gap-1.5 sm:gap-4">
                        <label
                          htmlFor="setting-base-url"
                          className="text-[13px] font-medium news-ink sm:w-44 shrink-0"
                        >
                          Domain Publik Kustom
                        </label>
                        <input
                          id="setting-base-url"
                          type="text"
                          value={publicFormBaseUrl}
                          onChange={(e) => setPublicFormBaseUrl(e.target.value)}
                          placeholder="Otomatis mengikuti domain aktif"
                          className={`flex-1 sm:text-right py-1 font-mono text-[12px] ${inlineInputCls}`}
                        />
                      </div>

                      <button
                        type="button"
                        onClick={() => setIsDownloadModalOpen(true)}
                        className={`w-full px-4 py-3 flex items-center justify-between gap-3 text-left transition-colors cursor-pointer ${rowHoverCls}`}
                      >
                        <div className="flex items-center gap-3">
                          <span className="w-7 h-7 rounded-lg bg-[#9b0923] shadow-[0_2px_10px_-2px_rgba(155,9,35,0.34)] text-white flex items-center justify-center shrink-0">
                            <Download className="w-3.5 h-3.5" />
                          </span>
                          <span className="text-[13px] font-medium news-ink">
                            Buka Panduan Unduh &amp; Instalasi
                          </span>
                        </div>
                        <ChevronRight className="w-4 h-4 news-muted opacity-60 shrink-0" />
                      </button>

                      <button
                        type="button"
                        onClick={() => void handleShareApp()}
                        className={`w-full px-4 py-3 flex items-center justify-between gap-3 text-left transition-colors cursor-pointer ${rowHoverCls}`}
                      >
                        <div className="flex items-center gap-3">
                          <span className="w-7 h-7 rounded-lg bg-[#9b0923] shadow-[0_2px_10px_-2px_rgba(155,9,35,0.34)] text-white flex items-center justify-center shrink-0">
                            <Share2 className="w-3.5 h-3.5" />
                          </span>
                          <span className="text-[13px] font-medium news-ink">
                            Bagikan Tautan Aplikasi
                          </span>
                        </div>
                        <ChevronRight className="w-4 h-4 news-muted opacity-60 shrink-0" />
                      </button>

                      {onOpenQrModal && (
                        <button
                          type="button"
                          onClick={onOpenQrModal}
                          className={`w-full px-4 py-3 flex items-center justify-between gap-3 text-left transition-colors cursor-pointer ${rowHoverCls}`}
                        >
                          <div className="flex items-center gap-3">
                            <span className="w-7 h-7 rounded-lg bg-[#9b0923] shadow-[0_2px_10px_-2px_rgba(155,9,35,0.34)] text-white flex items-center justify-center shrink-0">
                              <QrCode className="w-3.5 h-3.5" />
                            </span>
                            <span className="text-[13px] font-medium news-ink">
                              Tampilkan QR Code Aplikasi
                            </span>
                          </div>
                          <ChevronRight className="w-4 h-4 news-muted opacity-60 shrink-0" />
                        </button>
                      )}
                    </div>
                  </div>

                  <div>
                    <SettingsSectionHeader title="Tautan File Installer (Opsional)" />
                    <div
                      className={`rounded-[20px] overflow-hidden divide-y ${groupSurface} ${dividerCls}`}
                    >
                      {installerFields.map((field) => (
                        <div
                          key={field.id}
                          className="px-4 py-2.5 flex flex-col sm:flex-row sm:items-center gap-1.5 sm:gap-3"
                        >
                          <label
                            htmlFor={field.id}
                            className="text-[13px] font-medium news-ink sm:w-44 shrink-0"
                          >
                            {field.label}
                          </label>
                          <div className="flex-1 flex items-center gap-2 min-w-0">
                            <input
                              id={field.id}
                              type="text"
                              value={field.value}
                              onChange={(e) => field.onChange(e.target.value)}
                              placeholder={field.placeholder}
                              className={`flex-1 sm:text-right py-1 font-mono text-[12px] min-w-0 ${inlineInputCls}`}
                            />
                            {field.value.trim() && (
                              <button
                                type="button"
                                onClick={() => field.onChange('')}
                                aria-label={`Hapus tautan ${field.label}`}
                                className="news-muted hover:news-ink cursor-pointer shrink-0"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                    <SettingsFootnote>
                      Mendukung tautan Google Drive, GitHub Releases, atau path lokal seperti{' '}
                      <code className="font-mono">/downloads/sipram.apk</code>. Jika kosong, tombol
                      unduh otomatis memakai instalasi web (PWA) atau pintasan desktop.
                    </SettingsFootnote>
                  </div>
                </div>
              )}

              {/* CATEGORY 6: LAYANAN EMAIL */}
              {activeCategory === 'email' && (
                <div className="space-y-5 max-w-3xl">
                  <div>
                    <SettingsSectionHeader title="Status Server Email" />
                    <div
                      className={`rounded-[20px] overflow-hidden divide-y ${groupSurface} ${dividerCls}`}
                    >
                      <div className="px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="flex items-start gap-3 min-w-0">
                          {emailStatusInfo?.configured ? (
                            <CheckCircle2 className="w-5 h-5 text-emerald-500 shrink-0 mt-0.5" />
                          ) : (
                            <AlertCircle className="w-5 h-5 text-amber-500 shrink-0 mt-0.5" />
                          )}
                          <div className="min-w-0">
                            <div className="text-[13px] font-semibold news-ink">
                              {emailStatusInfo?.configured
                                ? `Aktif · ${
                                    emailStatusInfo.provider === 'resend'
                                      ? 'Resend API'
                                      : emailStatusInfo.provider === 'smtp'
                                        ? 'SMTP / Gmail'
                                        : 'Relay Apps Script'
                                  }`
                                : 'Layanan Email Server Belum Aktif'}
                            </div>
                            <p className="text-[11.5px] news-muted mt-0.5 leading-relaxed">
                              {emailStatusInfo?.configured
                                ? 'Akun baru dari pendaftaran publik maupun admin otomatis menerima username dan sandi melalui email.'
                                : 'Username & sandi tetap dibuat otomatis, namun pengiriman email otomatis membutuhkan konfigurasi environment server.'}
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          disabled={emailStatusLoading || !authToken}
                          onClick={() => void fetchEmailStatus()}
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[10px] text-xs font-medium shrink-0 disabled:opacity-50 cursor-pointer transition-colors ${secondaryBtnCls}`}
                        >
                          <RefreshCw
                            className={`w-3.5 h-3.5 ${emailStatusLoading ? 'animate-spin' : ''}`}
                          />
                          <span>Cek Status</span>
                        </button>
                      </div>

                      {emailStatusInfo && (
                        <>
                          <div className="px-4 py-2.5 flex items-center justify-between text-[13px]">
                            <span className="news-ink">Resend API</span>
                            <span
                              className={`text-[12px] font-medium ${
                                emailStatusInfo.hasResend ? 'text-emerald-500' : 'news-muted'
                              }`}
                            >
                              {emailStatusInfo.hasResend ? 'Tersedia' : 'Belum diatur'}
                            </span>
                          </div>
                          <div className="px-4 py-2.5 flex items-center justify-between text-[13px]">
                            <span className="news-ink">SMTP / Gmail</span>
                            <span
                              className={`text-[12px] font-medium ${
                                emailStatusInfo.hasSmtp ? 'text-emerald-500' : 'news-muted'
                              }`}
                            >
                              {emailStatusInfo.hasSmtp ? 'Tersedia' : 'Belum diatur'}
                            </span>
                          </div>
                          <div className="px-4 py-2.5 flex items-center justify-between text-[13px]">
                            <span className="news-ink">Relay Apps Script</span>
                            <span
                              className={`text-[12px] font-medium ${
                                emailStatusInfo.hasGasRelay ? 'text-emerald-500' : 'news-muted'
                              }`}
                            >
                              {emailStatusInfo.hasGasRelay ? 'Tersedia' : 'Belum diatur'}
                            </span>
                          </div>
                        </>
                      )}
                    </div>
                  </div>

                  <div>
                    <SettingsSectionHeader title="Uji Coba Pengiriman" />
                    <div
                      className={`rounded-[20px] overflow-hidden divide-y ${groupSurface} ${dividerCls}`}
                    >
                      <div className="px-4 py-2.5 flex flex-col sm:flex-row sm:items-center gap-1.5 sm:gap-4">
                        <label
                          htmlFor="setting-test-email"
                          className="text-[13px] font-medium news-ink sm:w-40 shrink-0"
                        >
                          Email Tujuan
                        </label>
                        <input
                          id="setting-test-email"
                          type="email"
                          value={testTargetEmail}
                          onChange={(e) => setTestTargetEmail(e.target.value)}
                          placeholder="admin@gmail.com"
                          className={`flex-1 sm:text-right py-1 ${inlineInputCls}`}
                        />
                      </div>
                      <div className="px-4 py-3 flex items-center justify-between gap-3">
                        <span className="text-[12px] news-muted">
                          Kirim email uji untuk memastikan konfigurasi server berjalan.
                        </span>
                        <button
                          type="button"
                          disabled={sendingTestEmail || !authToken || !permissions.canEdit}
                          onClick={() => void handleSendTestEmail()}
                          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-[10px] bg-gradient-to-r from-[#9b0923] to-[#630922] hover:from-[#b4102e] hover:to-[#800020] disabled:opacity-50 text-white text-xs font-semibold shrink-0 cursor-pointer transition-all shadow-sm"
                        >
                          {sendingTestEmail ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Send className="w-3.5 h-3.5" />
                          )}
                          <span>{sendingTestEmail ? 'Mengirim...' : 'Kirim Uji Coba'}</span>
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Floating AppleOS Unsaved Bar */}
              {isDirty && permissions.canEdit && (
                <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-40 px-4 w-full max-w-md pointer-events-none">
                  <div
                    className={`pointer-events-auto rounded-[20px] px-4 py-2.5 flex items-center justify-between gap-3 shadow-[0_12px_36px_-8px_rgba(0,0,0,0.32)] backdrop-blur-2xl ${
                      isLight ? 'bg-white/90 text-slate-900' : 'bg-[#210b13]/92 text-white'
                    }`}
                  >
                    <span className="text-xs font-medium truncate">
                      Ada perubahan belum disimpan
                    </span>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={handleResetForm}
                        className={`px-2.5 py-1.5 rounded-[9px] text-[11.5px] font-medium cursor-pointer transition-colors ${secondaryBtnCls}`}
                      >
                        Batal
                      </button>
                      <button
                        type="submit"
                        className="px-3 py-1.5 rounded-[9px] bg-[#9b0923] hover:bg-[#b4102e] text-white text-[11.5px] font-semibold cursor-pointer transition-colors"
                      >
                        Simpan
                      </button>
                    </div>
                  </div>
                </div>
              )}

              <SipramyaAppDownloadModal
                isOpen={isDownloadModalOpen}
                onClose={() => setIsDownloadModalOpen(false)}
                pwaInstall={pwaInstall}
                appUrl={resolvedShareAppUrl}
                installerUrls={{
                  android: downloadUrlAndroidApk,
                  windows: downloadUrlWindows,
                  macos: downloadUrlMacos,
                  ios: downloadUrlIos,
                }}
                onNotify={onNotify}
              />
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
