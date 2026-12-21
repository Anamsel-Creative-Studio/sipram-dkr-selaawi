import React, { useEffect, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  Mail,
  PlusSquare,
  Share,
} from 'lucide-react';
import { InstallPlatform, PWAInstallState } from '../hooks/usePWAInstall';
import { copyJSONToClipboard } from '../utils/exportUtils';
import {
  isDevOrPreviewOrigin,
  normalizeBaseOrigin,
  VERCEL_PRODUCTION_URL,
} from '../utils/publicRouteUtils';
import { Modal } from './Modal';
import { RamyaLogo } from './RamyaLogo';

function resolveDownloadAppUrl(rawUrl?: string): string {
  const trimmed = (rawUrl || '').trim();
  if (trimmed) {
    try {
      const parsed = new URL(
        trimmed,
        typeof window !== 'undefined' ? window.location.origin : VERCEL_PRODUCTION_URL
      );
      if (!isDevOrPreviewOrigin(parsed.origin)) {
        return parsed.toString();
      }
      return `${VERCEL_PRODUCTION_URL}${parsed.pathname}${parsed.search}`;
    } catch {
      // Fallback below
    }
  }
  if (typeof window !== 'undefined') {
    const origin = normalizeBaseOrigin(window.location.origin);
    if (origin && !isDevOrPreviewOrigin(origin)) {
      return `${origin}/?app=anggota`;
    }
  }
  return `${VERCEL_PRODUCTION_URL}/?app=anggota`;
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function triggerFileDownload(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function downloadDesktopLauncher(platform: 'windows' | 'macos', targetUrl: string): void {
  if (platform === 'windows') {
    const content = `[InternetShortcut]\r\nURL=${targetUrl}\r\n`;
    triggerFileDownload('SIPRAM-Windows.url', content, 'application/internet-shortcut');
    return;
  }
  const plist = `<?xml version="1.0" encoding="UTF-8"?>\n<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">\n<plist version="1.0">\n<dict>\n  <key>URL</key>\n  <string>${escapeXml(targetUrl)}</string>\n</dict>\n</plist>\n`;
  triggerFileDownload('SIPRAM-macOS.webloc', plist, 'application/x-apple-aspen-config');
}

export type InstallerUrlsMap = Partial<Record<InstallPlatform, string>>;

const DEFAULT_INSTALLER_FILENAMES: Record<InstallPlatform, string> = {
  android: 'SIPRAM.apk',
  windows: 'SIPRAM-Setup.exe',
  macos: 'SIPRAM-macOS.dmg',
  ios: 'SIPRAM-iOS.ipa',
};

function normalizeDirectDownloadUrl(rawUrl?: string): string {
  const trimmed = (rawUrl || '').trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('/')) return trimmed;

  const gdriveFileMatch = trimmed.match(/drive\.google\.com\/file\/d\/([^/]+)/i);
  if (gdriveFileMatch?.[1]) {
    return `https://drive.google.com/uc?export=download&id=${encodeURIComponent(gdriveFileMatch[1])}`;
  }

  const gdriveOpenMatch = trimmed.match(/drive\.google\.com\/open\?id=([^&]+)/i);
  if (gdriveOpenMatch?.[1]) {
    return `https://drive.google.com/uc?export=download&id=${encodeURIComponent(gdriveOpenMatch[1])}`;
  }

  try {
    const parsed = new URL(/^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
  } catch {
    return '';
  }
  return '';
}

function triggerDirectInstallerDownload(url: string, platform: InstallPlatform): void {
  const link = document.createElement('a');
  link.href = url;
  link.download = DEFAULT_INSTALLER_FILENAMES[platform];
  link.rel = 'noopener noreferrer';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

export interface PlatformDownloadItem {
  id: InstallPlatform;
  name: string;
  steps: string[];
  browserNote: string;
  icon: React.ReactNode;
}

export const SIPRAMYA_PLATFORM_ITEMS: PlatformDownloadItem[] = [
  {
    id: 'windows',
    name: 'Windows',
    browserNote: 'Gunakan Google Chrome atau Microsoft Edge untuk pengalaman desktop app penuh.',
    steps: [
      'Buka URL aplikasi SIPRAM di Google Chrome atau Microsoft Edge (di luar frame pratinjau).',
      'Klik ikon Pasang Aplikasi (Install SIPRAM) di sebelah kanan bilah alamat browser.',
      'Klik tombol Install / Pasang, maka pintasan SIPRAM otomatis muncul di Start Menu & Desktop.',
    ],
    icon: (
      <svg viewBox="0 0 24 24" className="w-6 h-6 fill-current" aria-hidden="true">
        <path d="M3 4.5L11.2 3.3V11.3H3V4.5ZM12.3 3.1L21 1.8V11.3H12.3V3.1ZM3 12.4H11.2V20.5L3 19.3V12.4ZM12.3 12.4H21V22L12.3 20.7V12.4Z" />
      </svg>
    ),
  },
  {
    id: 'macos',
    name: 'macOS',
    browserNote: 'Mendukung macOS Sonoma+ (Safari Add to Dock) maupun Google Chrome / Edge.',
    steps: [
      'Buka URL aplikasi SIPRAM di Safari (macOS Sonoma atau lebih baru) atau Google Chrome.',
      'Pada Safari: pilih menu File → Add to Dock... (Tambahkan ke Dock) lalu klik Add.',
      'Pada Chrome: klik ikon Install di bilah alamat untuk menambahkan SIPRAM ke folder Applications & Dock.',
    ],
    icon: (
      <svg viewBox="0 0 24 24" className="w-6 h-6" aria-hidden="true">
        <rect
          x="3"
          y="3"
          width="18"
          height="18"
          rx="4"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.75"
        />
        <path
          d="M12.6 3.2c-1.3 3.4-1.7 6.5-1.4 9.8h2.1c-.1 2.7.3 5.2 1.1 7.8"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="8" cy="9.2" r="1.15" fill="currentColor" />
        <circle cx="16.2" cy="9.2" r="1.15" fill="currentColor" />
        <path
          d="M7.3 14.7c1.4 1.7 3.1 2.4 4.8 2.4s3.4-.7 4.8-2.4"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.65"
          strokeLinecap="round"
        />
      </svg>
    ),
  },
  {
    id: 'android',
    name: 'Android',
    browserNote: 'Aplikasi terpasang langsung ke Home Screen & App Drawer tanpa Play Store.',
    steps: [
      'Buka URL aplikasi SIPRAM melalui Google Chrome di perangkat Android.',
      'Ketuk tombol menu titik tiga (⋮) di pojok kanan atas browser.',
      'Pilih Tambahkan ke Layar Utama (Add to Home screen) atau Instal Aplikasi, lalu konfirmasi Instal.',
    ],
    icon: (
      <svg viewBox="0 0 24 24" className="w-6 h-6 fill-current" aria-hidden="true">
        <path d="M16.6 5.6l1.4-2.4a.5.5 0 00-.86-.5l-1.43 2.46a8.6 8.6 0 00-7.42 0L6.86 2.7a.5.5 0 00-.86.5l1.4 2.4A7.63 7.63 0 004 12h16a7.63 7.63 0 00-3.4-6.4zM9.2 9.8a.9.9 0 110-1.8.9.9 0 010 1.8zm5.6 0a.9.9 0 110-1.8.9.9 0 010 1.8zM5 13.2v5.3A1.5 1.5 0 006.5 20H8v2.2a1.3 1.3 0 002.6 0V20h2.8v2.2a1.3 1.3 0 002.6 0V20h1.5a1.5 1.5 0 001.5-1.5v-5.3H5zm-2.3 0A1.3 1.3 0 001.4 14.5v4a1.3 1.3 0 002.6 0v-4a1.3 1.3 0 00-1.3-1.3zm18.6 0A1.3 1.3 0 0020 14.5v4a1.3 1.3 0 002.6 0v-4a1.3 1.3 0 00-1.3-1.3z" />
      </svg>
    ),
  },
  {
    id: 'ios',
    name: 'iOS',
    browserNote: 'Pemasangan aplikasi di iPhone & iPad wajib dibuka melalui browser Safari.',
    steps: [
      'Salin atau buka URL aplikasi SIPRAM langsung di browser Safari pada iPhone atau iPad.',
      'Ketuk tombol Bagikan (ikon kotak dengan panah ke atas) pada bilah bawah Safari.',
      'Gulir ke bawah, pilih Tambah ke Layar Utama (Add to Home Screen), lalu ketuk Tambah.',
    ],
    icon: (
      <svg viewBox="0 0 24 24" className="w-6 h-6 fill-current" aria-hidden="true">
        <path d="M16.36 12.82c-.02-2.25 1.84-3.34 1.92-3.39-1.05-1.53-2.68-1.74-3.25-1.76-1.37-.14-2.69.81-3.39.81-.7 0-1.78-.79-2.93-.77-1.5.02-2.89.88-3.66 2.23-1.57 2.72-.4 6.74 1.12 8.94.75 1.08 1.63 2.29 2.79 2.25 1.13-.05 1.56-.73 2.92-.73 1.36 0 1.75.73 2.93.71 1.22-.02 1.98-1.1 2.72-2.18.86-1.26 1.21-2.48 1.23-2.54-.03-.01-2.38-.92-2.4-3.57zM14.12 6.23c.62-.76 1.04-1.81.92-2.86-.89.04-1.97.59-2.61 1.35-.57.66-1.07 1.73-.94 2.75.99.08 2.01-.49 2.63-1.24z" />
      </svg>
    ),
  },
];

const modalInputClass =
  'w-full px-3.5 py-2 rounded-lg border border-[#4E2231] bg-[#16070C] text-[#FAF2F5] placeholder:text-[#9C7683] text-sm focus:outline-none focus:border-[#800020] transition-colors';

interface SipramyaAppDownloadModalProps {
  isOpen: boolean;
  onClose: () => void;
  pwaInstall?: PWAInstallState;
  initialPlatform?: InstallPlatform | null;
  appUrl?: string;
  installerUrls?: InstallerUrlsMap;
  onNotify: (msg: string, type: 'success' | 'error' | 'info') => void;
}

export const SipramyaAppDownloadModal: React.FC<SipramyaAppDownloadModalProps> = ({
  isOpen,
  onClose,
  pwaInstall,
  initialPlatform = null,
  appUrl,
  installerUrls,
  onNotify,
}) => {
  const [selectedPlatform, setSelectedPlatform] = useState<InstallPlatform>('android');
  const [copiedUrl, setCopiedUrl] = useState(false);

  const resolvedAppUrl =
    appUrl ||
    (typeof window !== 'undefined' ? `${window.location.origin}/?app=anggota` : '/?app=anggota');

  useEffect(() => {
    if (!isOpen) return;
    if (initialPlatform) {
      setSelectedPlatform(initialPlatform);
      return;
    }
    if (pwaInstall?.detectedOS && pwaInstall.detectedOS !== 'other') {
      setSelectedPlatform(pwaInstall.detectedOS);
      return;
    }
    setSelectedPlatform('android');
  }, [isOpen, initialPlatform, pwaInstall?.detectedOS]);

  const activeGuideItem =
    SIPRAMYA_PLATFORM_ITEMS.find((item) => item.id === selectedPlatform) ??
    SIPRAMYA_PLATFORM_ITEMS[0];

  const handleDirectInstall = async () => {
    if (!pwaInstall) return;
    if (pwaInstall.isInstalled) {
      onNotify('Aplikasi SIPRAM sudah terpasang di perangkat ini.', 'success');
      return;
    }
    if (pwaInstall.isInstallable) {
      const outcome = await pwaInstall.install();
      if (outcome === 'accepted') {
        onNotify('Aplikasi SIPRAM berhasil dipasang ke perangkat Anda.', 'success');
        onClose();
      } else if (outcome === 'dismissed') {
        onNotify('Pemasangan aplikasi dibatalkan.', 'info');
      }
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      title={`Unduh Aplikasi SIPRAM — ${activeGuideItem.name}`}
      subtitle="Pasang aplikasi anggota SIPRAM langsung ke perangkat Anda"
      onClose={onClose}
      maxWidthClass="max-w-lg"
    >
      <div className="space-y-4 text-sm">
        {/* Platform Selector Strip */}
        <div className="grid grid-cols-4 gap-2">
          {SIPRAMYA_PLATFORM_ITEMS.map((item) => {
            const active = item.id === activeGuideItem.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setSelectedPlatform(item.id)}
                className={`px-2 py-2.5 rounded-xl border flex flex-col items-center justify-center gap-1.5 text-xs font-semibold transition-colors ${
                  active
                    ? 'bg-[#800020]/35 border-[#800020] text-white'
                    : 'bg-[#16070C] border-[#3D1A26] text-[#DFC7CF] hover:border-[#6E223A] hover:text-white'
                }`}
              >
                <span className="text-rose-200">{item.icon}</span>
                <span>{item.name}</span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center justify-between gap-3 rounded-xl border border-[#3D1A26] bg-[#16070C] p-3.5">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex items-center justify-center text-rose-300 shrink-0">
              {activeGuideItem.icon}
            </div>
            <div className="min-w-0">
              <div className="font-semibold text-white">
                SIPRAM untuk {activeGuideItem.name}
              </div>
              <p className="text-xs text-[#B894A1] mt-0.5">{activeGuideItem.browserNote}</p>
            </div>
          </div>

          {(() => {
            const directInstallerUrl = normalizeDirectDownloadUrl(
              installerUrls?.[activeGuideItem.id]
            );
            if (directInstallerUrl) {
              return (
                <button
                  type="button"
                  onClick={() => {
                    triggerDirectInstallerDownload(directInstallerUrl, activeGuideItem.id);
                    onNotify(
                      `Mengunduh file installer SIPRAM untuk ${activeGuideItem.name}...`,
                      'success'
                    );
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-gradient-to-r from-[#800020] to-[#4C0519] hover:from-[#9B1234] hover:to-[#630922] text-white text-xs font-semibold shrink-0 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Unduh File</span>
                </button>
              );
            }
            if (pwaInstall?.isInstalled) {
              return (
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-400 shrink-0">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Terpasang</span>
                </span>
              );
            }
            if (activeGuideItem.id !== 'ios' && pwaInstall?.isInstallable) {
              return (
                <button
                  type="button"
                  onClick={() => void handleDirectInstall()}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-gradient-to-r from-[#800020] to-[#4C0519] hover:from-[#9B1234] hover:to-[#630922] text-white text-xs font-semibold shrink-0"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Pasang</span>
                </button>
              );
            }
            return null;
          })()}
        </div>

        {pwaInstall?.isInIframe && (
          <div className="rounded-lg border border-amber-500/35 bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-200">
            Aplikasi sedang dibuka di dalam jendela pratinjau. Buka langsung di tab browser utama
            terlebih dahulu agar tombol pemasangan browser aktif.
          </div>
        )}

        <div className="space-y-2.5">
          <div className="text-xs font-semibold text-[#FAF2F5]">
            Langkah Pemasangan di {activeGuideItem.name}:
          </div>
          <ol className="space-y-2">
            {activeGuideItem.steps.map((step, idx) => (
              <li
                key={step}
                className="flex items-start gap-2.5 rounded-lg border border-[#3D1A26] bg-[#16070C] px-3 py-2.5 text-xs text-[#E5CDD5]"
              >
                <span className="w-5 h-5 rounded-md bg-[#800020] text-white font-mono text-[11px] font-bold flex items-center justify-center shrink-0">
                  {idx + 1}
                </span>
                <span className="leading-relaxed pt-0.5">{step}</span>
              </li>
            ))}
          </ol>
          {activeGuideItem.id === 'ios' && (
            <div className="flex items-center gap-4 text-[11px] text-[#B894A1] pt-1">
              <span className="inline-flex items-center gap-1">
                <Share className="w-3.5 h-3.5 text-rose-300" />
                <span>Ikon Bagikan (Share)</span>
              </span>
              <span className="inline-flex items-center gap-1">
                <PlusSquare className="w-3.5 h-3.5 text-rose-300" />
                <span>Tambah ke Layar Utama</span>
              </span>
            </div>
          )}
        </div>

        <div className="space-y-2 pt-1 border-t border-[#331520]">
          <div className="text-xs font-medium text-[#E5CDD5]">URL Aplikasi SIPRAM</div>
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              readOnly
              value={resolvedAppUrl}
              onFocus={(e) => e.currentTarget.select()}
              className={`${modalInputClass} font-mono text-xs flex-1`}
            />
            <button
              type="button"
              onClick={async () => {
                const ok = await copyJSONToClipboard(resolvedAppUrl);
                if (ok) {
                  setCopiedUrl(true);
                  onNotify('URL aplikasi berhasil disalin.', 'success');
                  window.setTimeout(() => setCopiedUrl(false), 2000);
                } else {
                  onNotify('Gagal menyalin URL aplikasi.', 'error');
                }
              }}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-[#4E2231] bg-[#16070C] hover:bg-[#2C101A] text-xs font-semibold text-white whitespace-nowrap shrink-0"
            >
              {copiedUrl ? (
                <Check className="w-3.5 h-3.5 text-emerald-400" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
              <span>{copiedUrl ? 'Disalin' : 'Salin URL'}</span>
            </button>
          </div>
        </div>

        <div className="pt-1 flex flex-wrap justify-end gap-2">
          {resolvedAppUrl && (
            <a
              href={resolvedAppUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-gradient-to-r from-[#800020] to-[#4C0519] hover:from-[#9B1234] hover:to-[#630922] text-white text-xs font-semibold"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>Buka Aplikasi di Browser</span>
            </a>
          )}
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg border border-[#4E2231] text-[#DFC7CF] hover:bg-[#2C101A] text-xs font-medium"
          >
            Tutup
          </button>
        </div>
      </div>
    </Modal>
  );
};

export type SettingsFooterTab = 'profil' | 'akses' | 'ekspor-impor' | 'reset-backup';

interface SipramyaDownloadCardProps {
  pwaInstall?: PWAInstallState;
  appUrl?: string;
  installerUrls?: InstallerUrlsMap;
  organizationName?: string;
  contactEmail?: string;
  publicFormUrl?: string;
  onOpenPublicMemberForm?: () => void;
  onNavigateSettingsTab?: (tab: SettingsFooterTab) => void;
  onNotify: (msg: string, type: 'success' | 'error' | 'info') => void;
}

export const SipramyaDownloadCard: React.FC<SipramyaDownloadCardProps> = ({
  pwaInstall,
  appUrl,
  installerUrls,
  organizationName,
  contactEmail,
  publicFormUrl,
  onOpenPublicMemberForm,
  onNavigateSettingsTab,
  onNotify,
}) => {
  const [installGuidePlatform, setInstallGuidePlatform] = useState<InstallPlatform | null>(null);
  const orgName = (organizationName || '').trim() || 'DKR Selaawi';

  const resolvedDownloadUrl = resolveDownloadAppUrl(appUrl);

  const handlePlatformDownloadClick = async (platform: InstallPlatform) => {
    const platformName =
      SIPRAMYA_PLATFORM_ITEMS.find((p) => p.id === platform)?.name ?? platform;

    // 0. Jika admin telah mengisi tautan file installer asli per OS (.apk, .exe/.msix, .dmg, .ipa),
    // langsung unduh file installer tersebut secara otomatis.
    const directInstallerUrl = normalizeDirectDownloadUrl(installerUrls?.[platform]);
    if (directInstallerUrl) {
      triggerDirectInstallerDownload(directInstallerUrl, platform);
      onNotify(`Mengunduh aplikasi SIPRAM untuk ${platformName}...`, 'success');
      return;
    }

    if (pwaInstall?.isInstalled && pwaInstall.detectedOS === platform) {
      onNotify(`SIPRAM sudah terpasang dan aktif di perangkat ${platformName} ini.`, 'success');
      return;
    }

    // 1. Jika browser mendukung instalasi aplikasi langsung (Chrome/Edge/Samsung Internet),
    // langsung tampilkan dialog instalasi native satu klik.
    if (platform !== 'ios' && pwaInstall?.isInstallable) {
      const matchesCurrentDevice =
        pwaInstall.detectedOS === platform || pwaInstall.detectedOS === 'other';
      if (matchesCurrentDevice) {
        const outcome = await pwaInstall.install();
        if (outcome === 'accepted') {
          onNotify(`Aplikasi SIPRAM berhasil dipasang di ${platformName}.`, 'success');
          return;
        }
        if (outcome === 'dismissed') {
          onNotify('Pemasangan aplikasi dibatalkan.', 'info');
          return;
        }
      }
    }

    // 2. Untuk Windows & macOS saat tombol native browser belum tersedia (mis. di iframe atau lintas OS),
    // langsung unduh file pintasan aplikasi asli (.url untuk Windows / .webloc untuk macOS).
    if (platform === 'windows' || platform === 'macos') {
      try {
        downloadDesktopLauncher(platform, resolvedDownloadUrl);
        onNotify(
          platform === 'windows'
            ? 'Pintasan SIPRAM-Windows.url berhasil diunduh. Klik dua kali untuk membuka aplikasi.'
            : 'Pintasan SIPRAM-macOS.webloc berhasil diunduh. Klik dua kali untuk membuka aplikasi.',
          'success'
        );
        return;
      } catch {
        // Fallback ke dialog panduan bila unduhan diblokir browser
      }
    }

    // 3. Untuk iOS Safari (tidak mengizinkan instalasi diam-diam) atau Android saat di luar browser Chrome,
    // buka dialog instalasi cepat dengan salin/buka tautan langsung.
    setInstallGuidePlatform(platform);
  };

  return (
    <>
      <footer className="mt-8 rounded-[20px] border border-[#3D1A26] bg-[#1F0B12] overflow-hidden">
        {/* Bagian Utama Footer */}
        <div className="px-6 py-7 grid grid-cols-1 md:grid-cols-12 gap-8">
          {/* Kolom 1: Identitas & Kontak */}
          <div className="md:col-span-5 space-y-3">
            <div className="flex items-center gap-3">
              <RamyaLogo className="h-10 w-auto object-contain shrink-0" />
              <div className="min-w-0">
                <div className="font-sipram-brand text-base font-bold tracking-tight text-white leading-tight">
                  SIPRAM
                </div>
                <div className="text-xs text-[#B894A1] truncate">{orgName}</div>
              </div>
            </div>
            <p className="text-xs text-[#B894A1] leading-relaxed max-w-xs">
              Sistem informasi keanggotaan, administrasi, dan kegiatan terpadu {orgName}.
            </p>
            {contactEmail && (
              <a
                href={`mailto:${contactEmail}`}
                className="inline-flex items-center gap-2 text-xs text-[#DFC7CF] hover:text-white transition-colors"
              >
                <Mail className="w-3.5 h-3.5 text-rose-300 shrink-0" />
                <span className="truncate">{contactEmail}</span>
              </a>
            )}
          </div>

          {/* Kolom 2: Navigasi Cepat Pengaturan */}
          <div className="md:col-span-3 space-y-3">
            <h3 className="text-[11px] font-semibold uppercase tracking-wider text-[#E5CDD5]">
              Pengaturan
            </h3>
            <ul className="space-y-2 text-xs">
              {onNavigateSettingsTab && (
                <>
                  <li>
                    <button
                      type="button"
                      onClick={() => onNavigateSettingsTab('profil')}
                      className="text-[#B894A1] hover:text-white transition-colors cursor-pointer"
                    >
                      Profil &amp; QR Formulir
                    </button>
                  </li>
                  <li>
                    <button
                      type="button"
                      onClick={() => onNavigateSettingsTab('akses')}
                      className="text-[#B894A1] hover:text-white transition-colors cursor-pointer"
                    >
                      Akun &amp; Hak Akses
                    </button>
                  </li>
                  <li>
                    <button
                      type="button"
                      onClick={() => onNavigateSettingsTab('ekspor-impor')}
                      className="text-[#B894A1] hover:text-white transition-colors cursor-pointer"
                    >
                      Ekspor &amp; Impor Data
                    </button>
                  </li>
                  <li>
                    <button
                      type="button"
                      onClick={() => onNavigateSettingsTab('reset-backup')}
                      className="text-[#B894A1] hover:text-white transition-colors cursor-pointer"
                    >
                      Reset &amp; Backup
                    </button>
                  </li>
                </>
              )}
            </ul>
          </div>

          {/* Kolom 3: Unduh Aplikasi Multi-Platform */}
          <div className="md:col-span-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-[11px] font-semibold uppercase tracking-wider text-[#E5CDD5]">
                Unduh Aplikasi SIPRAM
              </h3>
              {pwaInstall?.isInstalled && (
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-400">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>Terpasang</span>
                </span>
              )}
            </div>

            <div className="grid grid-cols-4 md:grid-cols-2 gap-2">
              {SIPRAMYA_PLATFORM_ITEMS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  title={`Unduh / Pasang SIPRAM untuk ${item.name}`}
                  aria-label={`Unduh aplikasi SIPRAM untuk ${item.name}`}
                  onClick={() => {
                    void handlePlatformDownloadClick(item.id);
                  }}
                  className="group bg-transparent border-0 px-2 py-2 rounded-xl transition-all hover:-translate-y-0.5 active:scale-95 flex flex-col md:flex-row items-center justify-center md:justify-start gap-1.5 md:gap-2.5 focus-visible:outline-2 focus-visible:outline-rose-500 cursor-pointer"
                >
                  <div className="flex items-center justify-center text-rose-200 group-hover:text-white transition-colors shrink-0 scale-90">
                    {item.icon}
                  </div>
                  <span className="text-[11px] font-medium text-[#DFC7CF] group-hover:text-white leading-tight truncate">
                    {item.name}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Bar Hak Cipta Bawah */}
        <div className="border-t border-[#3D1A26] bg-[#16070C] px-6 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[11px] text-[#9C7683]">
          <div className="space-y-0.5">
            <div>©2026 <span className="font-sipram-brand">SIPRAM</span> DKR Selaawi, All Right Reserved</div>
            <div className="text-[10.5px] opacity-85">Developed by Anamsel Creative Studio</div>
          </div>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <a
              href={resolvedDownloadUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-white transition-colors"
            >
              Aplikasi Anggota
            </a>
            {onOpenPublicMemberForm ? (
              <button
                type="button"
                onClick={onOpenPublicMemberForm}
                className="hover:text-white transition-colors cursor-pointer"
              >
                Formulir Anggota
              </button>
            ) : (
              publicFormUrl && (
                <a
                  href={publicFormUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-white transition-colors"
                >
                  Formulir Anggota
                </a>
              )
            )}
          </div>
        </div>
      </footer>

      <SipramyaAppDownloadModal
        isOpen={Boolean(installGuidePlatform)}
        onClose={() => setInstallGuidePlatform(null)}
        pwaInstall={pwaInstall}
        initialPlatform={installGuidePlatform}
        appUrl={resolvedDownloadUrl}
        installerUrls={installerUrls}
        onNotify={onNotify}
      />
    </>
  );
};
