import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: unknown): ErrorBoundaryState {
    const message = error instanceof Error ? error.message : 'Terjadi kesalahan saat memuat tampilan.';
    return { hasError: true, errorMessage: message };
  }

  componentDidCatch(error: unknown, errorInfo: React.ErrorInfo): void {
    console.error('UI ErrorBoundary caught an error:', error, errorInfo);
  }

  render(): React.ReactNode {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen w-full bg-[#16070C] text-[#FAF2F5] flex items-center justify-center p-6">
          <div className="max-w-md w-full rounded-2xl bg-[#1F0B12] border border-[#3D1A26] p-6 text-center space-y-4">
            <h1 className="text-lg font-bold text-white">Tampilan Mengalami Gangguan</h1>
            <p className="text-xs text-[#DFC7CF] leading-relaxed">
              Aplikasi mengalami kendala sementara saat memuat halaman. Silakan muat ulang halaman untuk melanjutkan.
            </p>
            <div className="space-y-2">
              <button
                type="button"
                onClick={() => {
                  this.setState({ hasError: false, errorMessage: '' });
                  window.location.reload();
                }}
                className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-[#800020] to-[#4C0519] text-white text-xs font-semibold cursor-pointer"
              >
                Muat Ulang Halaman
              </button>
              {this.state.errorMessage && (
                <details className="text-left pt-1">
                  <summary className="text-[11px] text-[#B894A1] cursor-pointer text-center select-none">
                    Detail Teknis
                  </summary>
                  <p className="mt-2 p-2.5 rounded-lg bg-[#16070C] border border-[#331520] text-[10.5px] font-mono text-rose-200 break-words">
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
