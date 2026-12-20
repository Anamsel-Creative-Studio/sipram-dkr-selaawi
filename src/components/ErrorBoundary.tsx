import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
  isRecovering: boolean;
}

const RECOVERABLE_STORAGE_KEYS = [
  'sipramuka_firestore_cache_v1',
  'sipramuka_member_offline_vault_v1',
  'sipramuka_firestore_disabled',
  'sipram_member_seen_agenda_v1',
  'sipram_member_seen_announcement_v1',
];

async function clearServiceWorkersAndCaches(): Promise<void> {
  if (typeof window === 'undefined') return;
  try {
    if ('serviceWorker' in navigator) {
      const registrations = await navigator.serviceWorker.getRegistrations();
      await Promise.all(registrations.map((reg) => reg.unregister().catch(() => false)));
    }
  } catch {
    // Ignore restricted SW access
  }
  try {
    if ('caches' in window) {
      const cacheNames = await window.caches.keys();
      await Promise.all(cacheNames.map((name) => window.caches.delete(name).catch(() => false)));
    }
  } catch {
    // Ignore Cache Storage access errors
  }
}

function clearLocalCaches(): void {
  if (typeof window === 'undefined') return;
  for (const key of RECOVERABLE_STORAGE_KEYS) {
    try {
      localStorage.removeItem(key);
    } catch {
      // Ignore storage access errors
    }
  }
  try {
    const keysToRemove: string[] = [];
    for (let i = 0; i < localStorage.length; i += 1) {
      const k = localStorage.key(i);
      if (k && k.startsWith('sipram_member_offline_vault')) {
        keysToRemove.push(k);
      }
    }
    keysToRemove.forEach((k) => {
      try {
        localStorage.removeItem(k);
      } catch {
        // Ignore
      }
    });
  } catch {
    // Ignore storage enumeration errors
  }
}

function formatDiagnosticError(error: unknown): string {
  if (error instanceof Error) {
    const title = error.name ? `${error.name}: ` : '';
    const msg = error.message?.trim() || 'Kesalahan render tanpa pesan detail.';
    const firstStackLine = error.stack
      ? error.stack
          .split('\n')
          .slice(1, 3)
          .map((line) => line.trim())
          .filter(Boolean)
          .join(' | ')
      : '';
    return firstStackLine ? `${title}${msg} (${firstStackLine})` : `${title}${msg}`;
  }
  if (typeof error === 'string' && error.trim()) {
    return error.trim();
  }
  return 'Terjadi kesalahan tidak terduga saat memuat antarmuka.';
}

function isLightDocumentTheme(): boolean {
  if (typeof document === 'undefined') return true;
  const memberTheme = document.documentElement.getAttribute('data-member-active-theme');
  if (memberTheme === 'light') return true;
  if (memberTheme === 'dark') return false;
  return document.documentElement.getAttribute('data-theme') === 'light';
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, errorMessage: '', isRecovering: false };
  }

  static getDerivedStateFromError(error: unknown): Partial<ErrorBoundaryState> {
    return {
      hasError: true,
      errorMessage: formatDiagnosticError(error),
      isRecovering: false,
    };
  }

  componentDidCatch(error: unknown, errorInfo: React.ErrorInfo): void {
    console.error('UI ErrorBoundary caught an error:', error, errorInfo);
    const componentLine = errorInfo?.componentStack
      ? errorInfo.componentStack
          .split('\n')
          .map((l) => l.trim())
          .filter(Boolean)
          .slice(0, 2)
          .join(' > ')
      : '';
    if (componentLine) {
      this.setState((prev) => ({
        errorMessage: prev.errorMessage.includes(componentLine)
          ? prev.errorMessage
          : `${prev.errorMessage} [${componentLine}]`,
      }));
    }
  }

  private handleReload = async (resetLocalData: boolean): Promise<void> => {
    this.setState({ isRecovering: true });
    if (resetLocalData) {
      clearLocalCaches();
    }
    await clearServiceWorkersAndCaches();
    window.location.reload();
  };

  render(): React.ReactNode {
    if (this.state.hasError) {
      const isLight = isLightDocumentTheme();
      return (
        <div
          className={`min-h-screen w-full flex items-center justify-center p-6 ${
            isLight ? 'bg-[#F2F2F7] text-slate-900' : 'bg-[#000000] text-white'
          }`}
        >
          <div
            className={`max-w-md w-full rounded-[20px] border p-6 text-center space-y-4 shadow-sm ${
              isLight
                ? 'bg-white border-slate-200/90 text-slate-900'
                : 'bg-[#1C1C1E] border-white/12 text-white'
            }`}
          >
            <h1 className={`text-lg font-bold ${isLight ? 'text-slate-900' : 'text-white'}`}>
              Tampilan Mengalami Gangguan
            </h1>
            <p className={`text-xs leading-relaxed ${isLight ? 'text-slate-600' : 'text-[#AEAEB2]'}`}>
              Aplikasi mengalami kendala sementara saat memuat halaman. Silakan muat ulang halaman untuk melanjutkan.
            </p>
            <div className="space-y-2">
              <button
                type="button"
                disabled={this.state.isRecovering}
                onClick={() => void this.handleReload(false)}
                className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-[#9b0923] to-[#630616] hover:from-[#b4102e] hover:to-[#7a081c] disabled:opacity-60 text-white text-xs font-semibold cursor-pointer transition-all"
              >
                {this.state.isRecovering ? 'Memuat Ulang...' : 'Muat Ulang Halaman'}
              </button>
              <button
                type="button"
                disabled={this.state.isRecovering}
                onClick={() => void this.handleReload(true)}
                className={`w-full py-2 px-4 rounded-xl border text-[11.5px] font-semibold cursor-pointer transition-colors disabled:opacity-60 ${
                  isLight
                    ? 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                    : 'bg-[#2C2C2E] border-white/12 text-[#E5E5EA] hover:bg-white/10'
                }`}
              >
                Reset Cache Lokal &amp; Muat Ulang
              </button>
              {this.state.errorMessage && (
                <details className="text-left pt-1">
                  <summary
                    className={`text-[11px] cursor-pointer text-center select-none ${
                      isLight ? 'text-slate-500' : 'text-[#8E8E93]'
                    }`}
                  >
                    Detail Teknis
                  </summary>
                  <p
                    className={`mt-2 p-2.5 rounded-lg border text-[10.5px] font-mono break-words ${
                      isLight
                        ? 'bg-slate-50 border-slate-200 text-rose-700'
                        : 'bg-[#121214] border-white/10 text-rose-300'
                    }`}
                  >
                    {this.state.errorMessage}
                  </p>
                </details>
              )}
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
