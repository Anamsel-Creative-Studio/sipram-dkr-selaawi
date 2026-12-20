import React, { useMemo, useState } from 'react';
import { Check, Copy, Download, ExternalLink, Share, X } from 'lucide-react';
import { PWAInstallState } from '../hooks/usePWAInstall';

interface PWAInstallBannerProps {
  pwaInstall: PWAInstallState;
  themeMode?: 'dark' | 'light';
  liftAboveDock?: boolean;
  onNotify?: (msg: string, type: 'success' | 'error' | 'info') => void;
}

const DISMISS_KEY = 'sipram_pwa_banner_dismissed_v1';

function detectInAppBrowser(): { isInApp: boolean; appLabel: string } {
  if (typeof navigator === 'undefined') {
    return { isInApp: false, appLabel: '' };
  }
  const ua = navigator.userAgent || '';
  if (/WhatsApp/i.test(ua)) return { isInApp: true, appLabel: 'WhatsApp' };
  if (/Instagram/i.test(ua)) return { isInApp: true, appLabel: 'Instagram' };
  if (/FBAN|FBAV|FB_IAB/i.test(ua)) return { isInApp: true, appLabel: 'Facebook' };
  if (/TikTok|BytedanceWebview|musical_ly/i.test(ua)) return { isInApp: true, appLabel: 'TikTok' };
  if (/Line\//i.test(ua)) return { isInApp: true, appLabel: 'LINE' };
  if (/Telegram/i.test(ua)) return { isInApp: true, appLabel: 'Telegram' };
  return { isInApp: false, appLabel: '' };
}

export const PWAInstallBanner: React.FC<PWAInstallBannerProps> = ({
  pwaInstall,
  themeMode,
  liftAboveDock = false,
  onNotify,
}) => {
  const [dismissed, setDismissed] = useState<boolean>(() => {
    try {
      return sessionStorage.getItem(DISMISS_KEY) === '1';
    } catch {
      return false;
    }
  });
  const [copied, setCopied] = useState(false);
  const [showBrowserGuide, setShowBrowserGuide] = useState(false);
  const [installing, setInstalling] = useState(false);

  const inAppInfo = useMemo(() => detectInAppBrowser(), []);

  if (pwaInstall.isInstalled || dismissed) {
    return null;
  }

  const canShowInstallPrompt = pwaInstall.isInstallable || pwaInstall.isIOS;
  if (!inAppInfo.isInApp && !canShowInstallPrompt) {
    return null;
  }

  const resolvedTheme =
    themeMode ??
    (typeof document !== 'undefined' &&
    document.documentElement.getAttribute('data-theme') === 'light'
      ? 'light'
      : 'dark');
  const isLight = resolvedTheme === 'light';

  const handleDismiss = () => {
    setDismissed(true);
    try {
      sessionStorage.setItem(DISMISS_KEY, '1');
    } catch {
      // Ignore restricted sessionStorage
    }
  };

  const handleCopyLink = async () => {
    const url =
      typeof window !== 'undefined' ? window.location.href : 'https://sipram-dkrselaawi.vercel.app';
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(url);
      } else {
        const textarea = document.createElement('textarea');
        textarea.value = url;
        textarea.style.position = 'fixed';
        textarea.style.opacity = '0';
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand('copy');
        document.body.removeChild(textarea);
      }
      setCopied(true);
      onNotify?.(
        'Tautan disalin. Tempel di Chrome atau Safari untuk meng-install aplikasi.',
        'success'
      );
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      onNotify?.('Salin tautan dari bilah alamat browser Anda.', 'info');
    }
  };

  const handleOpenInChrome = () => {
    if (typeof window === 'undefined') return;
    if (pwaInstall.detectedOS === 'android') {
      const stripped = window.location.href.replace(/^https?:\/\//i, '');
      const intentUrl = `intent://${stripped}#Intent;scheme=https;package=com.android.chrome;end`;
      window.location.href = intentUrl;
      window.setTimeout(() => setShowBrowserGuide(true), 600);
      return;
    }
    setShowBrowserGuide((prev) => !prev);
  };

  const handleInstallClick = async () => {
    if (pwaInstall.isInstallable) {
      setInstalling(true);
      try {
        const outcome = await pwaInstall.install();
        if (outcome === 'accepted') {
          onNotify?.('SIPRAM berhasil dipasang ke layar utama.', 'success');
        }
      } finally {
        setInstalling(false);
      }
      return;
    }

    if (pwaInstall.isIOS) {
      setShowBrowserGuide((prev) => !prev);
    }
  };

  const positionClass = liftAboveDock
    ? 'bottom-[calc(5.75rem+env(safe-area-inset-bottom,0px))] lg:bottom-5'
    : 'bottom-[max(1rem,env(safe-area-inset-bottom,0px))]';

  return (
    <aside
      aria-label="Informasi Pemasangan Aplikasi"
      className={`fixed ${positionClass} left-3 right-3 sm:left-auto sm:right-5 sm:w-[360px] z-50 no-print`}
    >
      <div
        className={`rounded-[20px] border shadow-xl backdrop-blur-xl p-3.5 space-y-2.5 ${
          isLight
            ? 'border-slate-200/80 bg-white/95 text-slate-900'
            : 'border-white/12 bg-[#1C1C1E]/95 text-white'
        }`}
      >
        <div className="flex items-start gap-3">
          <img
            src="/icon-192.png"
            alt="Ikon SIPRAM"
            className={`w-10 h-10 rounded-xl shrink-0 border object-cover ${
              isLight ? 'border-black/10' : 'border-white/10'
            }`}
          />

          <div className="min-w-0 flex-1">
            <div className="text-xs font-bold tracking-tight">
              {inAppInfo.isInApp
                ? `Dibuka di Browser ${inAppInfo.appLabel}`
                : 'Install Aplikasi SIPRAM'}
            </div>
            <p
              className={`text-[11px] leading-snug mt-0.5 ${
                isLight ? 'text-slate-600' : 'text-[#AEAEB2]'
              }`}
            >
              {inAppInfo.isInApp
                ? 'Buka di Chrome atau Safari agar aplikasi dapat dipasang ke layar utama HP.'
                : pwaInstall.isIOS && !pwaInstall.isInstallable
                  ? 'Tambahkan ke Layar Utama iPhone untuk akses cepat layar penuh.'
                  : 'Pasang SIPRAM DKR Selaawi ke layar utama untuk akses cepat dan offline.'}
            </p>
          </div>

          <button
            type="button"
            onClick={handleDismiss}
            aria-label="Tutup banner"
            className={`p-1 rounded-lg cursor-pointer shrink-0 ${
              isLight
                ? 'text-slate-400 hover:text-slate-700 hover:bg-black/5'
                : 'text-[#8E8E93] hover:text-white hover:bg-white/10'
            }`}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {inAppInfo.isInApp ? (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleOpenInChrome}
              className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-[#b91c1c] hover:bg-[#991b1b] text-white text-xs font-semibold cursor-pointer"
            >
              <ExternalLink className="w-3.5 h-3.5 shrink-0" />
              <span>{pwaInstall.isIOS ? 'Cara Buka di Safari' : 'Buka di Chrome'}</span>
            </button>
            <button
              type="button"
              onClick={() => void handleCopyLink()}
              className={`inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-semibold cursor-pointer ${
                isLight
                  ? 'border-slate-200 bg-slate-50 text-slate-800 hover:bg-slate-100'
                  : 'border-white/15 bg-[#2C2C2E] text-white hover:bg-[#3A3A3C]'
              }`}
            >
              {copied ? (
                <Check className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
              ) : (
                <Copy className="w-3.5 h-3.5 shrink-0" />
              )}
              <span>{copied ? 'Tersalin' : 'Salin Link'}</span>
            </button>
          </div>
        ) : (
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={installing}
              onClick={() => void handleInstallClick()}
              className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-[#b91c1c] hover:bg-[#991b1b] text-white text-xs font-semibold disabled:opacity-60 cursor-pointer"
            >
              {pwaInstall.isIOS && !pwaInstall.isInstallable ? (
                <Share className="w-3.5 h-3.5 shrink-0" />
              ) : (
                <Download className="w-3.5 h-3.5 shrink-0" />
              )}
              <span>{installing ? 'Memproses...' : 'Install Aplikasi'}</span>
            </button>
          </div>
        )}

        {showBrowserGuide && (
          <div
            className={`rounded-xl px-3 py-2 text-[11px] leading-relaxed ${
              isLight ? 'bg-slate-100/90 text-slate-700' : 'bg-[#2C2C2E] text-[#E5E5EA]'
            }`}
          >
            {inAppInfo.isInApp ? (
              pwaInstall.isIOS ? (
                <span>
                  Ketuk ikon <strong>Bagikan / •••</strong> di pojok layar, pilih{' '}
                  <strong>Buka di Safari</strong>, atau ketuk <strong>Salin Link</strong> lalu
                  tempel di Safari.
                </span>
              ) : (
                <span>
                  Ketuk ikon menu <strong>⋮</strong> di pojok kanan atas, pilih{' '}
                  <strong>Buka di Chrome</strong>, atau salin link lalu buka di aplikasi Chrome.
                </span>
              )
            ) : (
              <span>
                1. Ketuk tombol <strong>Bagikan (Share)</strong> di bar bawah Safari.
                <br />
                2. Pilih <strong>Tambah ke Layar Utama (Add to Home Screen)</strong>.
              </span>
            )}
          </div>
        )}
      </div>
    </aside>
  );
};
