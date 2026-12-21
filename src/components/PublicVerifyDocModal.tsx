import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  FileCheck2,
  IdCard,
  Search,
  ShieldCheck,
  X,
} from 'lucide-react';
import { SipramukaData } from '../types/sipramuka';
import { verifyDocumentByCode } from '../utils/documentVerifyUtils';
import { RamyaLogo } from './RamyaLogo';

interface PublicVerifyDocModalProps {
  isOpen: boolean;
  initialCode?: string | null;
  data: SipramukaData;
  isLightMode?: boolean;
  standalone?: boolean;
  onClose: () => void;
}

export const PublicVerifyDocModal: React.FC<PublicVerifyDocModalProps> = ({
  isOpen,
  initialCode = '',
  data,
  isLightMode = false,
  standalone = false,
  onClose,
}) => {
  const [queryInput, setQueryInput] = useState(initialCode || '');
  const [submittedCode, setSubmittedCode] = useState(initialCode || '');

  useEffect(() => {
    if (initialCode) {
      setQueryInput(initialCode);
      setSubmittedCode(initialCode);
    }
  }, [initialCode]);

  const result = useMemo(
    () => (submittedCode.trim() ? verifyDocumentByCode(data, submittedCode) : null),
    [data, submittedCode]
  );

  if (!isOpen) return null;

  const gugusDepan = data.pengaturanAgenda.namaGugusDepan || 'DKR Selaawi';

  const cardBg = isLightMode
    ? 'bg-white text-slate-900 shadow-2xl'
    : 'bg-[#1F0B12] text-[#FAF2F5] border border-[#3D1A26] shadow-2xl';
  const mutedCls = isLightMode ? 'text-slate-600' : 'text-[#B894A1]';
  const inputCls = isLightMode
    ? 'bg-slate-100 text-slate-900 placeholder:text-slate-400 border border-slate-200 focus:border-[#800020]'
    : 'bg-[#16070C] text-white placeholder:text-[#9C7683] border border-[#4E2231] focus:border-[#800020]';

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittedCode(queryInput.trim());
  };

  const innerContent = (
    <div className={`w-full max-w-lg rounded-[24px] p-6 space-y-5 ${cardBg}`} onClick={(e) => e.stopPropagation()}>
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-[#800020]/15 flex items-center justify-center p-1.5 shrink-0">
            <RamyaLogo alt="SIPRAM" className="w-full h-full object-contain" />
          </div>
          <div className="min-w-0">
            <h2 className="text-base font-bold leading-tight truncate">
              Verifikasi Keaslian Dokumen
            </h2>
            <p className={`text-xs truncate ${mutedCls}`}>
              Validasi Sertifikat, Piagam, Surat Resmi &amp; KTA · {gugusDepan}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Tutup verifikasi dokumen"
          className={`p-1.5 rounded-lg cursor-pointer transition-colors ${
            isLightMode ? 'hover:bg-slate-100 text-slate-500' : 'hover:bg-white/10 text-[#B894A1]'
          }`}
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <form onSubmit={handleSubmit} className="flex gap-2">
        <div className="relative flex-1">
          <Search className={`w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 ${mutedCls}`} />
          <input
            type="text"
            value={queryInput}
            onChange={(e) => setQueryInput(e.target.value)}
            placeholder="Masukkan Kode Tiket (PRK-...), No. Surat, No. Piagam, atau NTA"
            className={`w-full pl-9 pr-3 py-2.5 rounded-xl text-xs font-mono focus:outline-none ${inputCls}`}
          />
        </div>
        <button
          type="submit"
          className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#800020] to-[#4C0519] hover:from-[#9B1234] hover:to-[#630922] text-white text-xs font-semibold shrink-0 cursor-pointer"
        >
          Verifikasi
        </button>
      </form>

      {result && (
        <div
          className={`rounded-2xl p-4 space-y-4 ${
            result.found && result.isAuthentic
              ? isLightMode
                ? 'bg-emerald-50 border border-emerald-200'
                : 'bg-emerald-950/35 border border-emerald-700/50'
              : result.found
                ? isLightMode
                  ? 'bg-amber-50 border border-amber-200'
                  : 'bg-amber-950/35 border border-amber-700/50'
                : isLightMode
                  ? 'bg-rose-50 border border-rose-200'
                  : 'bg-rose-950/35 border border-rose-700/50'
          }`}
        >
          {result.found ? (
            <>
              <div className="flex items-start gap-3">
                <div
                  className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                    result.isAuthentic
                      ? 'bg-emerald-500/20 text-emerald-500'
                      : 'bg-amber-500/20 text-amber-500'
                  }`}
                >
                  {result.kind === 'sertifikat' ? (
                    <Award className="w-5 h-5" />
                  ) : result.kind === 'kta' ? (
                    <IdCard className="w-5 h-5" />
                  ) : (
                    <FileCheck2 className="w-5 h-5" />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-600 dark:text-emerald-300">
                    {result.isAuthentic ? (
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                    ) : (
                      <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0" />
                    )}
                    <span>{result.statusLabel}</span>
                  </div>
                  <div className="text-sm font-bold mt-1">{result.title}</div>
                  <div className={`text-xs font-mono ${mutedCls}`}>{result.nomorDokumen}</div>
                </div>
              </div>

              <div
                className={`rounded-xl p-3 space-y-1 ${
                  isLightMode ? 'bg-white/90' : 'bg-black/25'
                }`}
              >
                <div className="text-xs font-semibold">{result.holderName}</div>
                {result.holderSub && <div className={`text-[11px] ${mutedCls}`}>{result.holderSub}</div>}
              </div>

              {result.details && result.details.length > 0 && (
                <dl className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                  {result.details.map((row) => (
                    <div key={row.label} className="space-y-0.5">
                      <dt className={`text-[10.5px] uppercase tracking-wider ${mutedCls}`}>
                        {row.label}
                      </dt>
                      <dd className="font-medium break-words">{row.value}</dd>
                    </div>
                  ))}
                </dl>
              )}

              <div className={`pt-2 border-t text-[11px] flex items-center justify-between gap-2 ${
                isLightMode ? 'border-emerald-200/70 text-slate-600' : 'border-white/10 text-[#B894A1]'
              }`}>
                <span className="inline-flex items-center gap-1">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
                  Diterbitkan: {result.issuer}
                </span>
                <span className="font-mono tabular-nums">{result.issuedDate}</span>
              </div>
            </>
          ) : (
            <div className="flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-rose-500 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <div className="text-sm font-bold text-rose-600 dark:text-rose-300">
                  Dokumen Tidak Ditemukan
                </div>
                <p className={`text-xs leading-relaxed ${mutedCls}`}>
                  Kode <span className="font-mono font-semibold">{result.query}</span> tidak tercatat
                  di basis data Sertifikat, Piagam Diklat, Surat Resmi, maupun KTA {gugusDepan}.
                </p>
              </div>
            </div>
          )}
        </div>
      )}

      {standalone && (
        <div className="flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-gradient-to-r from-[#800020] to-[#4C0519] text-white text-xs font-semibold cursor-pointer"
          >
            Lanjutkan ke Portal SIPRAM
          </button>
        </div>
      )}
    </div>
  );

  if (standalone) {
    return (
      <div
        className={`min-h-screen w-full flex items-center justify-center p-4 ${
          isLightMode ? 'bg-[#F8F5F6]' : 'bg-[#120409]'
        }`}
      >
        {innerContent}
      </div>
    );
  }

  return (
    <div
      className="fixed inset-0 z-[90] flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
    >
      {innerContent}
    </div>
  );
};
