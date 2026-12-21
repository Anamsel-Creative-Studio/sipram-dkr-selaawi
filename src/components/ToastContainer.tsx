import React from 'react';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import { ToastItem } from '../types/sipramuka';

interface ToastContainerProps {
  toasts: ToastItem[];
  onDismiss: (id: number) => void;
}

export const ToastContainer: React.FC<ToastContainerProps> = ({ toasts, onDismiss }) => {
  if (toasts.length === 0) return null;

  // Show the newest 3 banners stacked cleanly from top-center
  const visibleToasts = toasts.slice(-3).reverse();

  return (
    <div
      className="fixed top-4 sm:top-5 left-1/2 -translate-x-1/2 z-[140] flex flex-col gap-2.5 w-[calc(100%-1.5rem)] max-w-md pointer-events-none no-print"
      aria-live="polite"
      aria-relevant="additions text"
    >
      {visibleToasts.map((toast) => {
        const isSuccess = toast.type === 'success';
        const isError = toast.type === 'error';
        const durationMs = isError ? 5500 : 3800;

        const title = isSuccess
          ? 'Berhasil'
          : isError
            ? 'Gagal / Error'
            : 'Informasi';

        const containerTone = isSuccess
          ? 'bg-[#062C21]/95 border-emerald-400/45 text-emerald-50 shadow-[0_18px_46px_-14px_rgba(6,78,59,0.62)]'
          : isError
            ? 'bg-[#3A0A16]/95 border-rose-400/50 text-rose-50 shadow-[0_18px_46px_-14px_rgba(136,19,55,0.68)]'
            : 'bg-[#1E171A]/95 border-white/20 text-[#F8EEF1] shadow-[0_18px_44px_-14px_rgba(0,0,0,0.58)]';

        const iconWrapTone = isSuccess
          ? 'bg-emerald-500/20 text-emerald-300'
          : isError
            ? 'bg-rose-500/20 text-rose-300'
            : 'bg-white/10 text-stone-200';

        const titleTone = isSuccess
          ? 'text-emerald-300'
          : isError
            ? 'text-rose-300'
            : 'text-stone-300';

        const barTone = isSuccess
          ? 'bg-emerald-400'
          : isError
            ? 'bg-rose-400'
            : 'bg-stone-300/80';

        return (
          <div
            key={toast.id}
            role={isError ? 'alert' : 'status'}
            aria-live={isError ? 'assertive' : 'polite'}
            className={`animate-os-banner pointer-events-auto relative overflow-hidden flex items-start gap-3 px-4 py-3.5 rounded-2xl border backdrop-blur-2xl ${containerTone}`}
          >
            <div
              className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${iconWrapTone}`}
            >
              {isSuccess ? (
                <CheckCircle2 className="w-4.5 h-4.5" strokeWidth={2.2} />
              ) : isError ? (
                <AlertCircle className="w-4.5 h-4.5" strokeWidth={2.2} />
              ) : (
                <Info className="w-4.5 h-4.5" strokeWidth={2.2} />
              )}
            </div>

            <div className="flex-1 min-w-0 pr-1">
              <div className={`text-[11px] font-bold tracking-wide leading-none mb-1 ${titleTone}`}>
                {title}
              </div>
              <p className="text-xs sm:text-[13.5px] font-medium leading-snug break-words">
                {toast.message}
              </p>
            </div>

            <button
              type="button"
              onClick={() => onDismiss(toast.id)}
              className="p-1 rounded-lg text-white/65 hover:text-white hover:bg-white/10 transition-colors shrink-0 cursor-pointer"
              aria-label="Tutup notifikasi"
            >
              <X className="w-4 h-4" />
            </button>

            <span
              aria-hidden="true"
              className={`absolute bottom-0 left-0 h-[3px] w-full origin-left ${barTone} animate-os-banner-progress`}
              style={{ animationDuration: `${durationMs}ms` }}
            />
          </div>
        );
      })}
    </div>
  );
};
