import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Copy,
  Download,
  Image as ImageIcon,
  Loader2,
  Lock,
  Mail,
  Megaphone,
  Moon,
  QrCode,
  RefreshCw,
  RotateCcw,
  Save,
  Send,
  Settings,
  Share2,
  SlidersHorizontal,
  Smartphone,
  Sun,
  Upload,
  UserPlus,
} from 'lucide-react';
import { PWAInstallState } from '../../hooks/usePWAInstall';
import { PengaturanAgenda, UserPermissions } from '../../types/sipramuka';
import { compressImageDataUrlForFirestore } from '../../utils/firestoreSync';
import { isDevOrPreviewOrigin, normalizeBaseOrigin } from '../../utils/publicRouteUtils';
import { RamyaLogo } from '../RamyaLogo';
import { SipramyaAppDownloadModal } from '../SipramyaAppDownloadModal';

const PRODUCTION_MEMBER_APP_ORIGIN = 'https://sipram-dkrselaawi.vercel.app';

interface KelolaPengaturanSectionProps {
  pengaturan: PengaturanAgenda;
  themeMode?: 'dark' | 'light';
  permissions: UserPermissions;
  authToken?: string;
  adminEmail?: string;
  pwaInstall?: PWAInstallState;
  memberAppUrl?: string;
  onOpenQrModal?: () => void;
  onSavePengaturan: (updates: Partial<PengaturanAgenda>) => void;
  onNotify: (msg: string, type: 'success' | 'error' | 'info') => void;
}

const ToggleRow: React.FC<{
  label: string;
  description: string;
  checked: boolean;
  disabled?: boolean;
  onChange: (next: boolean) => void;
}> = ({ label, description, checked, disabled, onChange }) => (
  <div className="flex items-start justify-between gap-4 py-3 first:pt-0 last:pb-0">
    <div className="space-y-0.5 min-w-0">
      <div className="text-sm font-semibold news-ink">{label}</div>
      <p className="text-xs news-muted leading-relaxed">{description}</p>
    </div>
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors duration-200 focus:outline-none disabled:opacity-50 cursor-pointer ${
        checked ? 'bg-[#800020]' : 'bg-slate-400/35'
      }`}
    >
      <span
        className={`inline-block h-4 w-4 transform rounded-full bg-white shadow-sm transition-transform duration-200 ${
          checked ? 'translate-x-6' : 'translate-x-1'
        }`}
      />
    </button>
  </div>
);

const resolveLoginThemeSetting = (
  val?: 'dark' | 'light' | 'auto'
): 'auto' | 'dark' | 'light' => {
  if (val === 'light' || val === 'dark' || val === 'auto') return val;
  return 'auto';
};

export const KelolaPengaturanSection: React.FC<KelolaPengaturanSectionProps> = ({
  pengaturan,
  themeMode = 'light',
  permissions,
  authToken,
  adminEmail,
  pwaInstall,
  memberAppUrl,
  onOpenQrModal,
  onSavePengaturan,
  onNotify,
}) => {
  const [appName, setAppName] = useState(pengaturan.memberAppName || 'SIPRAM');
  const [appTagline, setAppTagline] = useState(
    pengaturan.memberAppTagline || 'Aplikasi Anggota Gerakan Pramuka'
  );
  const [logoUrl, setLogoUrl] = useState(pengaturan.memberAppLogoUrl || '');
  const [loginTheme, setLoginTheme] = useState<'auto' | 'dark' | 'light'>(
    resolveLoginThemeSetting(pengaturan.memberLoginTheme)
  );
  const [loginTitle, setLoginTitle] = useState(
    pengaturan.memberLoginTitle || 'Masuk Aplikasi Anggota'
  );
  const [loginSubtitle, setLoginSubtitle] = useState(
    pengaturan.memberLoginSubtitle || 'Masukkan username/email dan kata sandi akun anggota Anda.'
  );
  const [loginBannerText, setLoginBannerText] = useState(pengaturan.memberLoginBannerText || '');
  const [loginFooter, setLoginFooter] = useState(
    pengaturan.memberLoginFooter || '© 2026 Anamsel Creative Studio. All rights reserved.'
  );
  const [allowCredLogin, setAllowCredLogin] = useState(
    pengaturan.memberAllowCredentialLogin !== false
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

  useEffect(() => {
    setAppName(pengaturan.memberAppName || 'SIPRAM');
    setAppTagline(pengaturan.memberAppTagline || 'Aplikasi Anggota Gerakan Pramuka');
    setLogoUrl(pengaturan.memberAppLogoUrl || '');
    setLoginTheme(resolveLoginThemeSetting(pengaturan.memberLoginTheme));
    setLoginTitle(pengaturan.memberLoginTitle || 'Masuk Aplikasi Anggota');
    setLoginSubtitle(
      pengaturan.memberLoginSubtitle || 'Masukkan username/email dan kata sandi akun anggota Anda.'
    );
    setLoginBannerText(pengaturan.memberLoginBannerText || '');
    setLoginFooter(
      pengaturan.memberLoginFooter || '© 2026 Anamsel Creative Studio. All rights reserved.'
    );
    setAllowCredLogin(pengaturan.memberAllowCredentialLogin !== false);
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
      onNotify('Logo siap disimpan. Klik "Simpan Pengaturan" untuk menerapkan.', 'info');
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
    setLogoUrl(pengaturan.memberAppLogoUrl || '');
    setLoginTheme(resolveLoginThemeSetting(pengaturan.memberLoginTheme));
    setLoginTitle(pengaturan.memberLoginTitle || 'Masuk Aplikasi Anggota');
    setLoginSubtitle(
      pengaturan.memberLoginSubtitle || 'Masukkan username/email dan kata sandi akun anggota Anda.'
    );
    setLoginBannerText(pengaturan.memberLoginBannerText || '');
    setLoginFooter(
      pengaturan.memberLoginFooter || '© 2026 Anamsel Creative Studio. All rights reserved.'
    );
    setAllowCredLogin(pengaturan.memberAllowCredentialLogin !== false);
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
      memberAppLogoUrl: logoUrl.trim(),
      memberLoginTheme: loginTheme,
      memberLoginTitle: loginTitle.trim() || 'Masuk Aplikasi Anggota',
      memberLoginSubtitle:
        loginSubtitle.trim() || 'Masukkan username/email dan kata sandi akun anggota Anda.',
      memberLoginBannerText: loginBannerText.trim(),
      memberLoginFooter:
        loginFooter.trim() || '© 2026 Anamsel Creative Studio. All rights reserved.',
      memberAllowCredentialLogin: allowCredLogin,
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
        // Fallback to clipboard copy if share sheet is blocked (e.g. iframe/desktop)
      }
    }

    await handleCopyShareUrl();
  };

  const isLightPreview =
    loginTheme === 'light' || (loginTheme === 'auto' && themeMode === 'light');
  const inputCls =
    'w-full px-3.5 py-2.5 rounded-xl border news-hairline bg-transparent news-ink text-sm placeholder:opacity-50 focus:outline-none focus:border-[#800020] transition-colors';

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      {/* Header Bar */}
      <div className="news-card rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Settings className="w-5 h-5 news-accent shrink-0" />
            <h2 className="text-lg font-extrabold tracking-tight news-ink">
              Pengaturan Aplikasi Anggota
            </h2>
          </div>
          <p className="text-xs news-muted leading-relaxed">
            Sesuaikan logo/ikon aplikasi, tampilan halaman login, pengumuman beranda, dan status
            akses aplikasi anggota.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleResetForm}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border news-hairline hover:bg-slate-500/10 text-xs font-semibold news-ink transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset</span>
          </button>
          <button
            type="submit"
            disabled={!permissions.canEdit}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-[#800020] to-[#4C0519] hover:from-[#9B1234] hover:to-[#630922] disabled:opacity-50 text-white text-xs font-bold shadow-sm transition-all cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" />
            <span>Simpan Pengaturan</span>
          </button>
        </div>
      </div>

      {/* Unduh & Bagikan Aplikasi */}
      <section className="news-card rounded-2xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5 min-w-0">
          <div className="w-11 h-11 rounded-2xl bg-[#b91c1c]/12 border border-[#b91c1c]/25 flex items-center justify-center text-[#b91c1c] shrink-0">
            <Smartphone className="w-5 h-5" />
          </div>
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-sm font-extrabold news-ink">Unduh &amp; Bagikan Aplikasi</h3>
              {pwaInstall?.isInstalled && (
                <span
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-500/15 text-[10px] font-bold ${
                    themeMode === 'light' ? 'text-emerald-700' : 'text-emerald-300'
                  }`}
                >
                  <CheckCircle2 className="w-3 h-3" />
                  <span>Terpasang</span>
                </span>
              )}
            </div>
            <p className="text-xs news-muted leading-relaxed">
              Pasang aplikasi {appName.trim() || 'SIPRAM'} ke layar utama perangkat atau bagikan
              tautan instalasinya ke pembina dan anggota.
            </p>
            <div className="text-[11px] news-ink-secondary font-mono truncate">
              {resolvedShareAppUrl}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setIsDownloadModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-[#800020] to-[#4C0519] hover:from-[#9B1234] hover:to-[#630922] text-white text-xs font-bold shadow-sm transition-all cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Unduh Aplikasi</span>
          </button>

          <button
            type="button"
            onClick={() => void handleShareApp()}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border news-hairline hover:border-[#800020]/50 hover:bg-slate-500/10 text-xs font-bold news-ink transition-colors cursor-pointer"
          >
            <Share2 className="w-3.5 h-3.5 news-accent" />
            <span>Bagikan Aplikasi</span>
          </button>

          <button
            type="button"
            onClick={() => void handleCopyShareUrl()}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border news-hairline hover:bg-slate-500/10 text-xs font-semibold news-ink transition-colors cursor-pointer"
          >
            {copiedShareUrl ? (
              <Check className="w-3.5 h-3.5 text-emerald-500" />
            ) : (
              <Copy className="w-3.5 h-3.5 news-muted" />
            )}
            <span>{copiedShareUrl ? 'Tersalin' : 'Salin Link'}</span>
          </button>

          {onOpenQrModal && (
            <button
              type="button"
              onClick={onOpenQrModal}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border news-hairline hover:bg-slate-500/10 text-xs font-semibold news-ink transition-colors cursor-pointer"
            >
              <QrCode className="w-3.5 h-3.5 news-accent" />
              <span>QR Code</span>
            </button>
          )}
        </div>
      </section>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* LEFT COLUMN: Configuration Cards */}
        <div className="xl:col-span-7 space-y-5">
          {/* 1. Logo & Identitas Aplikasi */}
          <section className="news-card rounded-2xl p-5 space-y-4">
            <div className="flex items-center gap-2 pb-3 border-b news-hairline">
              <ImageIcon className="w-4 h-4 news-accent shrink-0" />
              <h3 className="text-sm font-extrabold news-ink">Logo, Ikon &amp; Identitas</h3>
            </div>

            <div className="flex flex-col sm:flex-row items-start gap-4">
              <div className="w-20 h-20 rounded-2xl border news-hairline bg-slate-500/5 flex items-center justify-center p-2.5 shrink-0 overflow-hidden">
                {logoUrl.trim() ? (
                  <img
                    src={logoUrl.trim()}
                    alt={appName || 'Logo Aplikasi'}
                    className="w-full h-full object-contain rounded-lg"
                  />
                ) : (
                  <RamyaLogo alt="Logo default SIPRAM" className="w-full h-full object-contain" />
                )}
              </div>

              <div className="flex-1 space-y-2.5 w-full">
                <div className="text-xs news-muted leading-relaxed">
                  Gunakan logo persegi transparan (PNG/WebP/SVG). Gambar otomatis dikompresi agar
                  ringan di perangkat anggota.
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-gradient-to-r from-[#800020] to-[#4C0519] text-white text-xs font-semibold cursor-pointer">
                    <Upload className="w-3.5 h-3.5" />
                    <span>{uploadingLogo ? 'Memproses...' : 'Unggah Logo'}</span>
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
                      className="px-3 py-1.5 rounded-xl border news-hairline hover:bg-slate-500/10 text-xs font-semibold news-ink cursor-pointer"
                    >
                      Gunakan Logo Bawaan
                    </button>
                  )}
                </div>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold news-ink-secondary">
                Atau URL Logo Kustom (Opsional)
              </label>
              <input
                type="text"
                value={logoUrl}
                onChange={(e) => setLogoUrl(e.target.value)}
                placeholder="https://contoh.com/logo-aplikasi.png"
                className={inputCls}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold news-ink-secondary">
                  Nama Aplikasi
                </label>
                <input
                  type="text"
                  value={appName}
                  onChange={(e) => setAppName(e.target.value)}
                  placeholder="SIPRAM"
                  className={inputCls}
                />
              </div>
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold news-ink-secondary">
                  Tagline Aplikasi
                </label>
                <input
                  type="text"
                  value={appTagline}
                  onChange={(e) => setAppTagline(e.target.value)}
                  placeholder="Aplikasi Anggota Gerakan Pramuka"
                  className={inputCls}
                />
              </div>
            </div>
          </section>

          {/* 2. Tampilan Halaman Login */}
          <section className="news-card rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between gap-3 pb-3 border-b news-hairline">
              <div className="flex items-center gap-2">
                <Lock className="w-4 h-4 news-accent shrink-0" />
                <h3 className="text-sm font-extrabold news-ink">Tampilan Halaman Login</h3>
              </div>

              <div className="inline-flex rounded-xl border news-hairline p-0.5 bg-slate-500/5">
                <button
                  type="button"
                  onClick={() => setLoginTheme('auto')}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                    loginTheme === 'auto'
                      ? 'bg-[#800020] text-white'
                      : 'news-muted hover:news-ink'
                  }`}
                >
                  <span>Otomatis</span>
                </button>
                <button
                  type="button"
                  onClick={() => setLoginTheme('dark')}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                    loginTheme === 'dark'
                      ? 'bg-[#800020] text-white'
                      : 'news-muted hover:news-ink'
                  }`}
                >
                  <Moon className="w-3 h-3" />
                  <span>Gelap</span>
                </button>
                <button
                  type="button"
                  onClick={() => setLoginTheme('light')}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                    loginTheme === 'light'
                      ? 'bg-[#800020] text-white'
                      : 'news-muted hover:news-ink'
                  }`}
                >
                  <Sun className="w-3 h-3" />
                  <span>Terang</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold news-ink-secondary">
                  Judul Form Login
                </label>
                <input
                  type="text"
                  value={loginTitle}
                  onChange={(e) => setLoginTitle(e.target.value)}
                  placeholder="Masuk Aplikasi Anggota"
                  className={inputCls}
                />
              </div>
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold news-ink-secondary">
                  Teks Footer
                </label>
                <input
                  type="text"
                  value={loginFooter}
                  onChange={(e) => setLoginFooter(e.target.value)}
                  placeholder="© 2026 Anamsel Creative Studio."
                  className={inputCls}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold news-ink-secondary">
                Subjudul Login
              </label>
              <input
                type="text"
                value={loginSubtitle}
                onChange={(e) => setLoginSubtitle(e.target.value)}
                placeholder="Masukkan username/email dan kata sandi akun anggota Anda."
                className={inputCls}
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold news-ink-secondary">
                Pesan Banner di Halaman Login (Opsional)
              </label>
              <textarea
                rows={2}
                value={loginBannerText}
                onChange={(e) => setLoginBannerText(e.target.value)}
                placeholder="Contoh: Gunakan akun default yang telah dikirim ke Gmail Anda setelah mendaftar."
                className={inputCls}
              />
            </div>

            <div className="divide-y news-hairline pt-1">
              <ToggleRow
                label="Login dengan Username &amp; Password"
                description="Izinkan anggota masuk memakai akun default yang dikirim ke Gmail."
                checked={allowCredLogin}
                disabled={!permissions.canEdit}
                onChange={setAllowCredLogin}
              />
              <ToggleRow
                label="Tombol Daftar Anggota Baru"
                description="Tampilkan tautan ke formulir pendaftaran terbuka tanpa login."
                checked={showRegisterBtn}
                disabled={!permissions.canEdit}
                onChange={setShowRegisterBtn}
              />
              <ToggleRow
                label="Tombol Unduh Aplikasi (PWA)"
                description="Tampilkan tombol panduan instalasi aplikasi di sidebar aplikasi anggota."
                checked={showDownloadBtn}
                disabled={!permissions.canEdit}
                onChange={setShowDownloadBtn}
              />
            </div>
          </section>

          {/* 3. Pengaturan Lainnya (Operasional & Pengumuman) */}
          <section className="news-card rounded-2xl p-5 space-y-4">
            <div className="flex items-center gap-2 pb-3 border-b news-hairline">
              <SlidersHorizontal className="w-4 h-4 news-accent shrink-0" />
              <h3 className="text-sm font-extrabold news-ink">
                Pengumuman, Akses &amp; Operasional
              </h3>
            </div>

            <div className="divide-y news-hairline">
              <ToggleRow
                label="Aktifkan Aplikasi Anggota"
                description="Jika dimatikan, anggota melihat layar pemeliharaan sampai diaktifkan kembali."
                checked={appAktif}
                disabled={!permissions.canEdit}
                onChange={setAppAktif}
              />
              <ToggleRow
                label="Pendaftaran Mandiri Agenda"
                description="Izinkan anggota langsung mendaftar kegiatan dari tab Agenda."
                checked={agendaSelfReg}
                disabled={!permissions.canEdit}
                onChange={setAgendaSelfReg}
              />
            </div>

            {!appAktif && (
              <div className="space-y-1.5 rounded-xl border border-amber-500/35 bg-amber-500/10 p-3.5">
                <label className="flex items-center gap-1.5 text-xs font-bold text-amber-600 dark:text-amber-300">
                  <AlertCircle className="w-3.5 h-3.5" />
                  <span>Pesan Mode Pemeliharaan</span>
                </label>
                <textarea
                  rows={2}
                  value={maintenanceMsg}
                  onChange={(e) => setMaintenanceMsg(e.target.value)}
                  placeholder="Aplikasi sedang diperbarui oleh tim IT DKR. Silakan kembali pukul 18.00 WIB."
                  className={inputCls}
                />
              </div>
            )}

            <div className="space-y-1.5">
              <label className="flex items-center gap-1.5 text-xs font-semibold news-ink-secondary">
                <Megaphone className="w-3.5 h-3.5 news-accent" />
                <span>Banner Pengumuman Beranda Anggota</span>
              </label>
              <textarea
                rows={2}
                value={appPengumuman}
                onChange={(e) => setAppPengumuman(e.target.value)}
                placeholder="Kosongkan bila tidak ada pengumuman khusus."
                className={inputCls}
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold news-ink-secondary">
                Base URL Formulir Pendaftaran Publik (Opsional)
              </label>
              <input
                type="text"
                value={publicFormBaseUrl}
                onChange={(e) => setPublicFormBaseUrl(e.target.value)}
                placeholder={typeof window !== 'undefined' ? window.location.origin : 'https://domain.com'}
                className={inputCls}
              />
              <p className="text-[11px] news-muted">
                Biarkan kosong untuk otomatis mengikuti domain aplikasi saat ini.
              </p>
            </div>

            <div className="pt-2 border-t news-hairline space-y-3">
              <div>
                <div className="text-xs font-bold news-ink">
                  Tautan Unduhan File Installer Aplikasi (Opsional)
                </div>
                <p className="text-[11px] news-muted mt-0.5 leading-relaxed">
                  Jika sudah memiliki file rilis asli (.apk, .exe/.msix, .dmg, .ipa), tempel
                  tautannya di sini (mendukung link Google Drive, GitHub Releases, atau path{' '}
                  <code>/downloads/sipram.apk</code>). Tombol unduh di footer akan langsung mengunduh
                  file tersebut.
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="block text-[11px] font-semibold news-ink-secondary">
                    Android (.APK)
                  </label>
                  <input
                    type="text"
                    value={downloadUrlAndroidApk}
                    onChange={(e) => setDownloadUrlAndroidApk(e.target.value)}
                    placeholder="https://.../SIPRAM.apk"
                    className={inputCls}
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-[11px] font-semibold news-ink-secondary">
                    Windows (.EXE / .MSIX)
                  </label>
                  <input
                    type="text"
                    value={downloadUrlWindows}
                    onChange={(e) => setDownloadUrlWindows(e.target.value)}
                    placeholder="https://.../SIPRAM-Setup.exe"
                    className={inputCls}
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-[11px] font-semibold news-ink-secondary">
                    macOS (.DMG / .PKG)
                  </label>
                  <input
                    type="text"
                    value={downloadUrlMacos}
                    onChange={(e) => setDownloadUrlMacos(e.target.value)}
                    placeholder="https://.../SIPRAM-macOS.dmg"
                    className={inputCls}
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-[11px] font-semibold news-ink-secondary">
                    iOS (.IPA / TestFlight / App Store)
                  </label>
                  <input
                    type="text"
                    value={downloadUrlIos}
                    onChange={(e) => setDownloadUrlIos(e.target.value)}
                    placeholder="https://testflight.apple.com/join/..."
                    className={inputCls}
                  />
                </div>
              </div>
            </div>
          </section>

          {/* 4. Pengiriman Email Akun Otomatis */}
          <section className="news-card rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between gap-2 pb-3 border-b news-hairline">
              <div className="flex items-center gap-2">
                <Mail className="w-4 h-4 news-accent shrink-0" />
                <h3 className="text-sm font-extrabold news-ink">
                  Pengiriman Email Akun Otomatis
                </h3>
              </div>
              <button
                type="button"
                disabled={emailStatusLoading || !authToken}
                onClick={() => void fetchEmailStatus()}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border news-hairline hover:bg-slate-500/10 text-[11px] font-semibold news-ink disabled:opacity-50 cursor-pointer"
              >
                <RefreshCw className={`w-3 h-3 ${emailStatusLoading ? 'animate-spin' : ''}`} />
                <span>Cek Status</span>
              </button>
            </div>

            {emailStatusInfo?.configured ? (
              <div className="rounded-xl border border-emerald-500/35 bg-emerald-500/10 p-3.5 flex items-start gap-2.5 text-xs">
                <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <div className="font-bold text-emerald-600 dark:text-emerald-300">
                    Pengiriman Email Otomatis Aktif (
                    {emailStatusInfo.provider === 'resend'
                      ? 'Resend API'
                      : emailStatusInfo.provider === 'smtp'
                        ? 'SMTP / Gmail'
                        : 'Relay Apps Script'}
                    )
                  </div>
                  <p className="text-[11px] news-muted leading-relaxed">
                    Setiap anggota yang berhasil mendaftar lewat formulir publik maupun ditambah
                    oleh admin otomatis menerima username dan password default ke email mereka.
                  </p>
                </div>
              </div>
            ) : (
              <div className="rounded-xl border border-amber-500/35 bg-amber-500/10 p-3.5 flex items-start gap-2.5 text-xs">
                <AlertCircle className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
                <div className="space-y-1.5">
                  <div className="font-bold text-amber-600 dark:text-amber-300">
                    Layanan Email Server Belum Aktif
                  </div>
                  <p className="text-[11px] news-muted leading-relaxed">
                    Username &amp; password default sudah otomatis dibuat sistem setiap anggota
                    mendaftar, tetapi agar email benar-benar terkirim otomatis, tambahkan variabel
                    lingkungan server (<strong>Secrets / Environment Variables</strong>) berikut:
                  </p>
                  <ul className="text-[11px] news-ink-secondary space-y-1 list-disc list-inside">
                    <li>
                      <strong>Gmail SMTP:</strong> isi <code>SMTP_USER</code> (alamat Gmail) dan{' '}
                      <code>SMTP_PASS</code> (16 digit Google App Password), atau
                    </li>
                    <li>
                      <strong>Resend:</strong> isi <code>RESEND_API_KEY</code> dan{' '}
                      <code>EMAIL_FROM</code>.
                    </li>
                  </ul>
                </div>
              </div>
            )}

            <div className="flex flex-col sm:flex-row gap-2 pt-1">
              <input
                type="email"
                value={testTargetEmail}
                onChange={(e) => setTestTargetEmail(e.target.value)}
                placeholder="Email tujuan uji coba (contoh: admin@gmail.com)"
                className={inputCls}
              />
              <button
                type="button"
                disabled={sendingTestEmail || !authToken || !permissions.canEdit}
                onClick={() => void handleSendTestEmail()}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#800020] to-[#4C0519] hover:from-[#9B1234] hover:to-[#630922] disabled:opacity-50 text-white text-xs font-bold shrink-0 cursor-pointer"
              >
                {sendingTestEmail ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Send className="w-3.5 h-3.5" />
                )}
                <span>{sendingTestEmail ? 'Mengirim...' : 'Kirim Email Uji Coba'}</span>
              </button>
            </div>
          </section>
        </div>

        {/* RIGHT COLUMN: Live Login Page Preview */}
        <div className="xl:col-span-5 xl:sticky xl:top-5 space-y-3">
          <div className="flex items-center justify-between px-1">
            <span className="text-xs font-extrabold uppercase tracking-wider news-muted">
              Pratinjau Halaman Login
            </span>
            <span className="text-[11px] font-semibold news-accent">Real-time</span>
          </div>

          <div
            className={`relative overflow-hidden rounded-3xl border p-5 sm:p-6 transition-colors shadow-lg ${
              isLightPreview
                ? 'member-login-canvas-light border-rose-200/80 text-slate-900'
                : 'member-login-canvas-dark border-[#3D1A26] text-[#F8EEF1]'
            }`}
          >
            <div
              className={`relative z-10 rounded-2xl border p-5 space-y-4 transition-colors ${
                isLightPreview
                  ? 'glass-login-card-light'
                  : 'glass-login-card-dark'
              }`}
            >
              <div className="flex flex-col items-center text-center space-y-2">
                <div className="h-12 w-12 flex items-center justify-center">
                  {logoUrl.trim() ? (
                    <img
                      src={logoUrl.trim()}
                      alt={appName || 'Logo'}
                      className="h-12 w-12 rounded-xl object-contain"
                    />
                  ) : (
                    <RamyaLogo alt="Logo SIPRAM" className="h-12 w-auto object-contain" />
                  )}
                </div>
                <div>
                  <div
                    className={`text-lg font-extrabold tracking-tight ${
                      isLightPreview ? 'text-slate-900' : 'text-white'
                    }`}
                  >
                    Masuk ke {appName.trim() || 'SIPRAM'}
                  </div>
                  <div
                    className={`text-[10.5px] ${
                      isLightPreview ? 'text-slate-500' : 'text-[#B894A1]'
                    }`}
                  >
                    Masukan username/email/ dan password akun anggota Anda.
                  </div>
                </div>
              </div>

              {loginBannerText.trim() && (
                <div
                  className={`rounded-lg border px-3 py-2 flex items-start gap-2 text-[10.5px] ${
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
                className={`border-t pt-3 space-y-2.5 ${
                  isLightPreview ? 'border-slate-100' : 'border-[#331520]'
                }`}
              >
                <div
                  className={`h-8 rounded-xl border px-2.5 flex items-center text-[10px] ${
                    isLightPreview
                      ? 'glass-login-input-light text-slate-400'
                      : 'glass-login-input-dark text-[#9C7683]'
                  }`}
                >
                  Masukan username atau email
                </div>
                <div
                  className={`h-8 rounded-xl border px-2.5 flex items-center text-[10px] ${
                    isLightPreview
                      ? 'glass-login-input-light text-slate-400'
                      : 'glass-login-input-dark text-[#9C7683]'
                  }`}
                >
                  Masukan password
                </div>
                <div className="h-8 rounded-lg bg-gradient-to-r from-[#800020] to-[#4C0519] text-white text-[11px] font-bold flex items-center justify-center">
                  Masuk ke {appName.trim() || 'SIPRAM'}
                </div>
              </div>

              {showRegisterBtn && (
                <div className="space-y-2.5">
                  <div className="flex items-center gap-2 py-0.5">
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

            <div className="member-login-footer text-center text-[9.5px] mt-4">
              {loginFooter.trim() || '© 2026 Anamsel Creative Studio. All rights reserved.'}
            </div>
          </div>

          <p className="text-[11px] news-muted px-1 leading-relaxed">
            Perubahan di atas langsung diterapkan ke halaman login dan sidebar Aplikasi Anggota
            setelah Anda menekan <strong>Simpan Pengaturan</strong>.
          </p>
        </div>
      </div>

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
  );
};
