import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { doc, getDoc } from 'firebase/firestore';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeft,
  Camera,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  KeyRound,
  Loader2,
  Lock,
  LogIn,
  Mail,
  MapPin,
  Moon,
  Phone,
  ShieldCheck,
  Sun,
  Trash2,
  Upload,
  User,
  UserCheck,
} from 'lucide-react';
import { PWAInstallState } from '../../hooks/usePWAInstall';
import { db, FIRESTORE_COLLECTIONS } from '../../lib/firebase';
import { Anggota, GenderCode, SipramukaData } from '../../types/sipramuka';
import { copyJSONToClipboard } from '../../utils/exportUtils';
import { compressImageDataUrlForFirestore } from '../../utils/firestoreSync';
import { processUploadedPortraitPhoto } from '../../utils/removePhotoBackground';
import { IndonesiaAddressFields } from '../IndonesiaAddressFields';
import { RamyaLogo } from '../RamyaLogo';
import { SipramyaAppDownloadModal } from '../SipramyaAppDownloadModal';

export interface PublicAnggotaSubmissionResult {
  ok: boolean;
  accountStatus?: 'Aktif' | 'Nonaktif';
  anggota?: Anggota;
  credentials?: { username: string; password: string; loginUrl: string };
  loginUrl?: string;
  downloadUrl?: string;
  emailSent?: boolean;
  emailProvider?: 'resend' | 'smtp' | 'gas';
  emailError?: string;
  error?: string;
}

interface PublicAnggotaFormViewProps {
  data: SipramukaData;
  themeMode: 'dark' | 'light';
  isPreviewMode?: boolean;
  pwaInstall?: PWAInstallState;
  onToggleTheme: (mode: 'dark' | 'light') => void;
  onSubmitPublicAnggota: (
    payload: Omit<Anggota, 'id'>
  ) => Promise<PublicAnggotaSubmissionResult>;
  onOpenMemberAppLogin?: (prefillIdentifier?: string) => void;
  onExitToApp: () => void;
  onNotify: (msg: string, type: 'success' | 'error' | 'info') => void;
}

const inputClass =
  'w-full px-3.5 py-2.5 rounded-xl border border-[#4E2231] bg-[#14050A] text-[#FAF2F5] placeholder:text-[#8E6774] text-sm focus:outline-none focus:border-[#800020] transition-colors disabled:opacity-60 disabled:cursor-not-allowed';

const sectionCardClass = 'rounded-[20px] border border-[#3D1A26] bg-[#16070C] overflow-hidden';

const sectionHeaderClass = 'px-5 py-4 border-b border-[#331520] flex items-center gap-3.5';

const stepBadgeClass =
  'w-9 h-9 rounded-xl bg-rose-950/60 border border-rose-700/50 text-rose-300 font-bold text-xs tabular-nums flex items-center justify-center shrink-0';

const MAX_PHOTO_BYTES = 3 * 1024 * 1024;
const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/avif'];

export const PublicAnggotaFormView: React.FC<PublicAnggotaFormViewProps> = ({
  data,
  themeMode,
  isPreviewMode = false,
  pwaInstall,
  onToggleTheme,
  onSubmitPublicAnggota,
  onOpenMemberAppLogin,
  onExitToApp,
  onNotify,
}) => {
  const isLight = themeMode === 'light';
  const [liveFormActive, setLiveFormActive] = useState<boolean | null>(null);
  const [firestoreStatusMessage, setFirestoreStatusMessage] = useState<string | null>(null);

  // Ambil pengaturan publik formulir tanpa menyentuh koleksi privat
  useEffect(() => {
    let active = true;
    const fetchPublicSettings = async () => {
      try {
        const docRef = doc(db, FIRESTORE_COLLECTIONS.pengaturan, 'default');
        const snap = await getDoc(docRef);
        if (!active) return;
        if (snap.exists()) {
          const settings = snap.data();
          if (typeof settings.formulirAnggotaAktif === 'boolean') {
            setLiveFormActive(settings.formulirAnggotaAktif);
          }
        } else {
          console.warn('PublicAnggotaFormView: getDoc not-found (pengaturan/default belum tersedia)');
        }
      } catch (err: any) {
        if (!active) return;
        const code = err?.code || 'unknown';
        const message = err?.message || String(err);
        console.warn('PublicAnggotaFormView: getDoc error', { code, message });

        const isPermissionDenied =
          code === 'permission-denied' || message.includes('permission-denied') || message.includes('Code: 7');
        const isOffline =
          code === 'unavailable' || message.includes('offline') || message.includes('client is offline');
        const isNotFound = code === 'not-found' || message.includes('not-found');

        if (isPermissionDenied) {
          setFirestoreStatusMessage('Akses pengaturan cloud dibatasi (permission-denied). Menggunakan konfigurasi bawaan.');
          console.warn('PublicAnggotaFormView: permission-denied - fallback to local props.');
        } else if (isOffline) {
          setFirestoreStatusMessage('Koneksi sedang offline. Formulir berjalan dalam mode offline.');
          console.warn('PublicAnggotaFormView: offline - fallback to local props.');
        } else if (isNotFound) {
          setFirestoreStatusMessage('Dokumen pengaturan belum tersedia.');
          console.warn('PublicAnggotaFormView: not-found - fallback to local props.');
        } else {
          setFirestoreStatusMessage(message);
          console.warn('PublicAnggotaFormView: general error:', { code, message });
        }
      }
    };

    void fetchPublicSettings();
    return () => {
      active = false;
    };
  }, []);

  const isFormActive =
    liveFormActive !== null ? liveFormActive : data.pengaturanAgenda.formulirAnggotaAktif !== false;

  const [nta, setNta] = useState('');
  const [nama, setNama] = useState('');
  const [kotaKelahiran, setKotaKelahiran] = useState('');
  const [tanggalLahir, setTanggalLahir] = useState('');
  const [gender, setGender] = useState<GenderCode>('Pa');
  const [golongan, setGolongan] = useState<Anggota['golongan']>('Penegak');
  const [tingkatan, setTingkatan] = useState<Anggota['tingkatan']>('Calon');
  const [ambalan, setAmbalan] = useState('');
  const [pangkalan, setPangkalan] = useState('');
  const [ambacana, setAmbacana] = useState('');

  const [provinsi, setProvinsi] = useState('');
  const [kabupaten, setKabupaten] = useState('');
  const [kecamatan, setKecamatan] = useState('');
  const [kelurahan, setKelurahan] = useState('');
  const [alamatLengkap, setAlamatLengkap] = useState('');

  const [noTelepon, setNoTelepon] = useState('');
  const [email, setEmail] = useState('');
  const [rujukanNta, setRujukanNta] = useState('');
  const [foto, setFoto] = useState('');

  const [isDragging, setIsDragging] = useState(false);
  const [isProcessingPhoto, setIsProcessingPhoto] = useState(false);
  const [photoStatusLabel, setPhotoStatusLabel] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [submittedResult, setSubmittedResult] = useState<PublicAnggotaSubmissionResult | null>(null);
  const [showSuccessPopup, setShowSuccessPopup] = useState(false);
  const [syncStatus, setSyncStatus] = useState<'idle' | 'syncing' | 'saved' | 'error'>('idle');
  const [syncError, setSyncError] = useState('');
  const [submittedAtLabel, setSubmittedAtLabel] = useState('');
  const [copiedNta, setCopiedNta] = useState(false);
  const [copiedCredField, setCopiedCredField] = useState<'username' | 'password' | 'both' | null>(null);
  const [downloadModalOpen, setDownloadModalOpen] = useState(false);

  // Tutup popup sukses dengan tombol Escape dan kunci scroll latar belakang
  useEffect(() => {
    if (!showSuccessPopup) return;
    const prevBodyOverflow = document.body.style.overflow;
    const prevHtmlOverflow = document.documentElement.style.overflow;
    document.body.style.overflow = 'hidden';
    document.documentElement.style.overflow = 'hidden';
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShowSuccessPopup(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevBodyOverflow;
      document.documentElement.style.overflow = prevHtmlOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [showSuccessPopup]);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const uploadJobRef = useRef(0);
  const submitRequestIdRef = useRef(0);
  const submittedMember = submittedResult?.anggota ?? null;

  const ambalanSuggestions = useMemo(() => {
    const set = new Set<string>();
    data.organisasi.forEach((o) => {
      const cleaned = o.nama.replace(/^Ambalan\s+/i, '').trim();
      if (cleaned) set.add(cleaned);
    });
    data.anggota.forEach((a) => {
      if (a.ambalan?.trim()) set.add(a.ambalan.trim());
    });
    return Array.from(set);
  }, [data.organisasi, data.anggota]);

  const pangkalanSuggestions = useMemo(() => {
    const set = new Set<string>();
    data.organisasi.forEach((o) => {
      if (o.pangkalan?.trim()) set.add(o.pangkalan.trim());
    });
    data.anggota.forEach((a) => {
      if (a.pangkalan?.trim()) set.add(a.pangkalan.trim());
    });
    return Array.from(set);
  }, [data.organisasi, data.anggota]);

  const ambacanaSuggestions = useMemo(() => {
    const set = new Set<string>();
    data.organisasi.forEach((o) => {
      const isAmbalanOrRacana = o.jenis.startsWith('Ambalan') || o.jenis.startsWith('Racana');
      if (!isAmbalanOrRacana && o.nama.trim()) {
        set.add(o.nama.trim());
      }
    });
    data.anggota.forEach((a) => {
      if (a.ambacana?.trim()) set.add(a.ambacana.trim());
    });
    return Array.from(set);
  }, [data.organisasi, data.anggota]);

  const resetForm = () => {
    setNta('');
    setNama('');
    setKotaKelahiran('');
    setTanggalLahir('');
    setGender('Pa');
    setGolongan('Penegak');
    setTingkatan('Calon');
    setAmbalan('');
    setPangkalan('');
    setAmbacana('');
    setProvinsi('');
    setKabupaten('');
    setKecamatan('');
    setKelurahan('');
    setAlamatLengkap('');
    setNoTelepon('');
    setEmail('');
    setRujukanNta('');
    setFoto('');
    submitRequestIdRef.current += 1;
    setSubmitError('');
    setSubmittedResult(null);
    setShowSuccessPopup(false);
    setSyncStatus('idle');
    setSyncError('');
    setCopiedNta(false);
    setCopiedCredField(null);
  };

  const processPhotoFile = async (file: File | undefined) => {
    if (!file) return;
    if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
      onNotify('Format foto harus JPG, JPEG, PNG, WEBP, atau AVIF.', 'error');
      return;
    }
    if (file.size > MAX_PHOTO_BYTES) {
      onNotify('Ukuran foto maksimal 3MB.', 'error');
      return;
    }

    const jobId = ++uploadJobRef.current;
    setIsProcessingPhoto(true);
    setPhotoStatusLabel('Menghapus background foto otomatis...');

    try {
      const result = await processUploadedPortraitPhoto(file, (label) => {
        if (uploadJobRef.current === jobId) {
          setPhotoStatusLabel(label);
        }
      });
      if (uploadJobRef.current !== jobId) return;
      setFoto(result.dataUrl);
      if (result.backgroundRemoved) {
        onNotify('Background foto otomatis dihapus — siap tampil rapi di KTA.', 'success');
      } else if (result.alreadyTransparent) {
        onNotify('Foto transparan siap digunakan untuk KTA.', 'success');
      } else if (result.fallbackUsed) {
        onNotify('Foto diunggah. Penghapusan background otomatis belum dapat dijalankan.', 'info');
      }
    } catch {
      if (uploadJobRef.current === jobId) {
        onNotify('Gagal memproses file foto.', 'error');
      }
    } finally {
      if (uploadJobRef.current === jobId) {
        setIsProcessingPhoto(false);
        setPhotoStatusLabel('');
      }
    }
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (isProcessingPhoto || isSubmitting) return;
    setSubmitError('');

    const cleanNama = nama.trim();
    const cleanAmbalan = ambalan.trim();
    const cleanPhone = noTelepon.trim();
    const cleanEmail = email.trim().toLowerCase();

    if (!cleanNama) {
      setSubmitError('Nama lengkap wajib diisi.');
      return;
    }
    if (!cleanAmbalan) {
      setSubmitError('Organisasi / Ambalan wajib diisi.');
      return;
    }
    if (!cleanPhone) {
      setSubmitError('No. Telepon / WhatsApp wajib diisi untuk konfirmasi pendaftaran.');
      return;
    }
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(cleanEmail)) {
      setSubmitError(
        'Alamat email aktif wajib diisi agar ucapan selamat, username, kata sandi, dan tautan aplikasi SIPRAM dapat dikirimkan.'
      );
      return;
    }

    const requestId = ++submitRequestIdRef.current;
    setIsSubmitting(true);

    try {
      const preparedFoto =
        foto && foto.length > 450_000 ? await compressImageDataUrlForFirestore(foto) : foto;

      const res = await onSubmitPublicAnggota({
        nta: nta.trim(),
        nama: cleanNama,
        gender,
        golongan,
        tingkatan,
        ambalan: cleanAmbalan,
        pangkalan: pangkalan.trim(),
        ambacana: ambacana.trim(),
        status: 'Aktif',
        kotaKelahiran: kotaKelahiran.trim() || undefined,
        tanggalLahir: tanggalLahir.trim() || undefined,
        provinsi: provinsi.trim() || undefined,
        kabupaten: kabupaten.trim() || undefined,
        kecamatan: kecamatan.trim() || undefined,
        kelurahan: kelurahan.trim() || undefined,
        alamatLengkap: alamatLengkap.trim() || undefined,
        noTelepon: cleanPhone,
        email: cleanEmail,
        rujukanNta: rujukanNta.trim() || undefined,
        foto: preparedFoto || undefined,
      });

      if (submitRequestIdRef.current !== requestId) return;

      if (!res.ok || !res.anggota) {
        setSubmitError(res.error || 'Terjadi kendala saat menyimpan pendaftaran ke server.');
        setIsSubmitting(false);
        return;
      }

      setSubmittedAtLabel(
        new Intl.DateTimeFormat('id-ID', {
          day: '2-digit',
          month: 'short',
          year: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
          hour12: false,
        }).format(new Date())
      );
      setSubmittedResult(res);
      setSyncStatus('saved');
      setSyncError('');
      setShowSuccessPopup(true);
      setIsSubmitting(false);
      try {
        window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
      } catch {
        // Ignore scroll restrictions
      }
    } catch (err) {
      if (submitRequestIdRef.current !== requestId) return;
      setIsSubmitting(false);
      setSubmitError(
        err instanceof Error ? err.message : 'Gagal terhubung ke server pendaftaran.'
      );
    }
  };

  const handleCopyAssignedNta = async () => {
    if (!submittedMember?.nta) return;
    const ok = await copyJSONToClipboard(submittedMember.nta);
    if (ok) {
      setCopiedNta(true);
      onNotify('Nomor pendaftaran / NTA berhasil disalin.', 'success');
      window.setTimeout(() => setCopiedNta(false), 2000);
    }
  };

  const handleCopyCredential = async (
    field: 'username' | 'password' | 'both',
    value: string
  ) => {
    const ok = await copyJSONToClipboard(value);
    if (ok) {
      setCopiedCredField(field);
      onNotify(
        field === 'username'
          ? 'Username login disalin.'
          : field === 'password'
            ? 'Kata sandi login disalin.'
            : 'Username dan password default disalin.',
        'success'
      );
      window.setTimeout(() => setCopiedCredField(null), 2000);
    }
  };

  // Setelah kirim pendaftaran, sembunyikan semua komponen lain dan tampilkan SATU pop-up rapi di tengah layar
  if (submittedMember) {
    const creds = submittedResult?.credentials;
    return (
      <div className="relative min-h-[100dvh] w-full app-glass-canvas flex items-center justify-center p-4 overflow-y-auto">
        <div
          className="pointer-events-none fixed inset-0 z-0 overflow-hidden no-print"
          aria-hidden="true"
        >
          <div className="glass-orb glass-orb-1" />
          <div className="glass-orb glass-orb-2" />
          <div className="glass-orb glass-orb-3" />
        </div>

        <AnimatePresence>
          <motion.div
            key="registration-single-success-card"
            initial={{ opacity: 0, scale: 0.88, y: 24 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ type: 'spring', stiffness: 300, damping: 24 }}
            role="dialog"
            aria-modal="true"
            aria-labelledby="success-popup-title"
            className={`relative z-10 my-auto w-full max-w-[380px] max-h-[calc(100dvh-2rem)] overflow-y-auto rounded-[20px] shadow-md border ${
              isLight
                ? 'bg-white border-emerald-200/80 shadow-emerald-950/10 text-slate-900'
                : 'bg-[#17070D] border-[#4A1E2E] shadow-black/40 text-[#F8EEF1]'
            }`}
          >
            {/* Header Animasi Centang E-Wallet */}
            <div
              className={`relative px-6 pt-8 pb-6 text-center overflow-hidden ${
                isLight
                  ? 'bg-gradient-to-b from-emerald-50 via-emerald-50/40 to-white'
                  : 'bg-gradient-to-b from-[#0A2922]/85 via-[#181016]/60 to-[#17070D]'
              }`}
            >
              <div
                className="pointer-events-none absolute -top-14 left-1/2 -translate-x-1/2 w-52 h-52 rounded-full bg-emerald-500/20 blur-3xl"
                aria-hidden="true"
              />

              <div className="relative mx-auto mb-5 w-24 h-24 flex items-center justify-center">
                <motion.div
                  initial={{ scale: 0.55, opacity: 0.7 }}
                  animate={{ scale: 1.55, opacity: 0 }}
                  transition={{ duration: 1.2, ease: 'easeOut', delay: 0.15 }}
                  className="pointer-events-none absolute inset-1 rounded-full border-2 border-emerald-400/70"
                />
                <motion.div
                  initial={{ scale: 0.65, opacity: 0.55 }}
                  animate={{ scale: 1.75, opacity: 0 }}
                  transition={{ duration: 1.35, ease: 'easeOut', delay: 0.3 }}
                  className="pointer-events-none absolute inset-1 rounded-full border border-emerald-300/60"
                />

                {[0, 45, 90, 135, 180, 225, 270, 315].map((angle, idx) => {
                  const rad = (angle * Math.PI) / 180;
                  const dist = idx % 2 === 0 ? 50 : 42;
                  const tx = Math.cos(rad) * dist;
                  const ty = Math.sin(rad) * dist;
                  const dotColor =
                    idx % 3 === 0
                      ? 'bg-emerald-400'
                      : idx % 3 === 1
                        ? 'bg-rose-400'
                        : isLight
                          ? 'bg-emerald-500'
                          : 'bg-white';
                  return (
                    <motion.span
                      key={angle}
                      aria-hidden="true"
                      initial={{ x: 0, y: 0, scale: 0, opacity: 0 }}
                      animate={{
                        x: [0, tx],
                        y: [0, ty],
                        scale: [0, 1.1, 0],
                        opacity: [0, 1, 0],
                      }}
                      transition={{
                        duration: 0.75,
                        delay: 0.22 + (idx % 2) * 0.06,
                        ease: 'easeOut',
                      }}
                      className={`pointer-events-none absolute w-1.5 h-1.5 rounded-full ${dotColor}`}
                    />
                  );
                })}

                <motion.div
                  initial={{ scale: 0.4, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={{ type: 'spring', stiffness: 260, damping: 18, delay: 0.05 }}
                  className="w-20 h-20 rounded-full bg-emerald-500/15 flex items-center justify-center"
                >
                  <motion.div
                    initial={{ scale: 0, rotate: -18 }}
                    animate={{ scale: 1, rotate: 0 }}
                    transition={{ type: 'spring', stiffness: 360, damping: 20, delay: 0.08 }}
                    className="relative w-16 h-16 rounded-full bg-gradient-to-br from-emerald-400 via-emerald-500 to-emerald-600 flex items-center justify-center shadow-lg shadow-emerald-500/40 overflow-hidden"
                  >
                    <motion.div
                      aria-hidden="true"
                      initial={{ x: '-140%' }}
                      animate={{ x: '160%' }}
                      transition={{ duration: 0.85, delay: 0.48, ease: 'easeInOut' }}
                      className="pointer-events-none absolute inset-y-0 w-6 bg-white/35 skew-x-[-20deg]"
                    />
                    <svg viewBox="0 0 48 48" className="relative w-9 h-9" fill="none" aria-hidden="true">
                      <motion.path
                        d="M12.5 25L20.5 33L36 16"
                        stroke="#FFFFFF"
                        strokeWidth="4.8"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        initial={{ pathLength: 0 }}
                        animate={{ pathLength: 1 }}
                        transition={{ duration: 0.42, ease: [0.22, 1, 0.36, 1], delay: 0.24 }}
                      />
                    </svg>
                  </motion.div>
                </motion.div>
              </div>

              <motion.h2
                id="success-popup-title"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3, delay: 0.28 }}
                className={`relative text-lg sm:text-xl font-extrabold leading-snug tracking-tight ${
                  isLight ? 'text-slate-900' : 'text-white'
                }`}
              >
                Selamat! Anda Berhasil Menjadi Anggota DKR Selaawi
              </motion.h2>
            </div>

            {/* Garis putus-putus */}
            <div className="px-5" aria-hidden="true">
              <div
                className={`w-full border-t border-dashed ${
                  isLight ? 'border-slate-200' : 'border-[#4A1E2E]'
                }`}
              />
            </div>

            {/* Data Ringkas & Kredensial Akun */}
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3, delay: 0.36 }}
              className="px-6 py-5 space-y-3 text-xs"
            >
              <div className="flex items-center justify-between gap-3">
                <span className={isLight ? 'text-slate-500' : 'text-[#B894A1]'}>Nama</span>
                <span
                  className={`font-semibold text-right truncate max-w-[65%] ${
                    isLight ? 'text-slate-900' : 'text-white'
                  }`}
                >
                  {submittedMember.nama}
                </span>
              </div>

              <div className="flex items-center justify-between gap-3">
                <span className={isLight ? 'text-slate-500' : 'text-[#B894A1]'}>No. NTA</span>
                <span
                  className={`font-mono font-bold text-right ${
                    isLight ? 'text-emerald-700' : 'text-emerald-300'
                  }`}
                >
                  {submittedMember.nta}
                </span>
              </div>

              {creds && (
                <>
                  <div
                    className={`flex items-center justify-between gap-2 pt-2 border-t border-dashed ${
                      isLight ? 'border-slate-200' : 'border-[#4A1E2E]/60'
                    }`}
                  >
                    <span className={isLight ? 'text-slate-500' : 'text-[#B894A1]'}>Username</span>
                    <button
                      type="button"
                      onClick={() => void handleCopyCredential('username', creds.username)}
                      className={`inline-flex items-center gap-1.5 font-mono font-bold ${
                        isLight ? 'text-slate-900 hover:text-emerald-700' : 'text-white hover:text-emerald-300'
                      }`}
                    >
                      <span className="truncate max-w-[160px]">{creds.username}</span>
                      {copiedCredField === 'username' ? (
                        <Check className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                      ) : (
                        <Copy className="w-3.5 h-3.5 opacity-70 shrink-0" />
                      )}
                    </button>
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <span className={isLight ? 'text-slate-500' : 'text-[#B894A1]'}>
                      Status Akun
                    </span>
                    <span
                      className={`font-semibold ${
                        isLight ? 'text-emerald-700' : 'text-emerald-300'
                      }`}
                    >
                      {submittedResult?.accountStatus || 'Aktif'}
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <span className={isLight ? 'text-slate-500' : 'text-[#B894A1]'}>
                      Password Sementara
                    </span>
                    <button
                      type="button"
                      onClick={() => void handleCopyCredential('password', creds.password)}
                      className={`inline-flex items-center gap-1.5 font-mono font-bold ${
                        isLight ? 'text-rose-700 hover:text-emerald-700' : 'text-rose-300 hover:text-emerald-300'
                      }`}
                    >
                      <span>{creds.password}</span>
                      {copiedCredField === 'password' ? (
                        <Check className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                      ) : (
                        <Copy className="w-3.5 h-3.5 opacity-70 shrink-0" />
                      )}
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      void handleCopyCredential(
                        'both',
                        `Username: ${creds.username}\nPassword Default: ${creds.password}\nMasuk Aplikasi: ${creds.loginUrl}`
                      )
                    }
                    className={`w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border text-[11px] font-semibold transition-colors cursor-pointer ${
                      isLight
                        ? 'border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700'
                        : 'border-[#4A1E2E] bg-[#210A12] hover:bg-[#2B0E18] text-[#E5CDD5]'
                    }`}
                  >
                    {copiedCredField === 'both' ? (
                      <Check className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                    ) : (
                      <Copy className="w-3.5 h-3.5 opacity-80 shrink-0" />
                    )}
                    <span>
                      {copiedCredField === 'both'
                        ? 'Akun & Tautan Disalin'
                        : 'Salin Username & Password'}
                    </span>
                  </button>
                </>
              )}

              {syncStatus === 'syncing' && (
                <div className="flex items-center justify-center gap-2 pt-1 text-[11px] text-emerald-500">
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Menyiapkan akun &amp; mengirim ke email...</span>
                </div>
              )}

              {syncStatus === 'saved' && submittedResult?.emailSent === true && (
                <div
                  className={`rounded-xl px-3 py-2.5 text-[11px] leading-relaxed border flex items-start gap-2 ${
                    isLight
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                      : 'bg-emerald-950/40 border-emerald-500/35 text-emerald-200'
                  }`}
                >
                  <Mail className="w-3.5 h-3.5 shrink-0 mt-0.5 text-emerald-500" />
                  <span>
                    Username, password sementara, dan tautan masuk sudah terkirim otomatis ke{' '}
                    <strong className="break-all">{submittedMember.email}</strong>. Periksa kotak
                    masuk atau folder Spam.
                  </span>
                </div>
              )}

              {syncStatus === 'saved' && submittedResult?.emailSent === false && (
                <div
                  className={`rounded-xl px-3 py-2.5 text-[11px] leading-relaxed border flex items-start gap-2 ${
                    isLight
                      ? 'bg-amber-50 border-amber-200 text-amber-900'
                      : 'bg-amber-950/40 border-amber-500/35 text-amber-200'
                  }`}
                >
                  <Mail className="w-3.5 h-3.5 shrink-0 mt-0.5 text-amber-500" />
                  <span>
                    <strong>Email otomatis tertunda:</strong>{' '}
                    {submittedResult.emailError ||
                      'Layanan email server belum aktif.'}{' '}
                    Simpan username &amp; password sementara di atas sekarang agar tetap bisa login.
                  </span>
                </div>
              )}

              {syncStatus === 'error' && syncError && (
                <div
                  className={`rounded-xl px-3 py-2 text-[11px] leading-relaxed border ${
                    isLight
                      ? 'bg-amber-50 border-amber-200 text-amber-800'
                      : 'bg-amber-950/40 border-amber-500/35 text-amber-200'
                  }`}
                >
                  {syncError}
                </div>
              )}
            </motion.div>

            {/* Aksi Tunggal */}
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3, delay: 0.44 }}
              className="px-6 pb-6 space-y-2.5"
            >
              {onOpenMemberAppLogin ? (
                <button
                  type="button"
                  onClick={() =>
                    onOpenMemberAppLogin(creds?.username || submittedMember.email || '')
                  }
                  className="w-full inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-[20px] bg-emerald-600 hover:bg-emerald-500 text-sm font-bold text-white transition-colors cursor-pointer"
                >
                  <LogIn className="w-4 h-4" />
                  <span>Masuk Aplikasi Anggota</span>
                </button>
              ) : (
                <a
                  href={creds?.loginUrl || '/?app=anggota'}
                  className="w-full inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-[20px] bg-emerald-600 hover:bg-emerald-500 text-sm font-bold text-white transition-colors"
                >
                  <LogIn className="w-4 h-4" />
                  <span>Masuk Aplikasi Anggota</span>
                </a>
              )}

              <button
                type="button"
                onClick={resetForm}
                className={`w-full py-2 text-xs font-medium transition-colors cursor-pointer ${
                  isLight ? 'text-slate-500 hover:text-slate-800' : 'text-[#9C7683] hover:text-white'
                }`}
              >
                Daftar anggota lain
              </button>
            </motion.div>
          </motion.div>
        </AnimatePresence>
      </div>
    );
  }

  return (
    <div className="relative min-h-screen w-full overflow-y-auto app-glass-canvas text-[#F8EEF1] flex flex-col justify-between p-4 sm:p-6 lg:p-8">
      <div
        className="pointer-events-none fixed inset-0 z-0 overflow-hidden no-print"
        aria-hidden="true"
      >
        <div className="glass-orb glass-orb-1" />
        <div className="glass-orb glass-orb-2" />
        <div className="glass-orb glass-orb-3" />
      </div>

      {/* Baris navigasi atas */}
      <header className="relative z-10 flex items-center justify-between gap-4 max-w-6xl w-full mx-auto">
        <div className="flex items-center gap-3 min-w-0">
          <RamyaLogo
            alt="Logo Ramya Ratgata Selaawi"
            className="h-10 w-auto object-contain shrink-0"
          />
          <span className="text-base font-extrabold tracking-tight text-white whitespace-nowrap shrink-0">
            SIPRAM
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => onToggleTheme(isLight ? 'dark' : 'light')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#1F0B12] border border-[#3D1A26] hover:border-[#5E283B] text-xs font-medium text-[#DFC7CF] hover:text-white transition-colors whitespace-nowrap shrink-0"
          >
            {isLight ? <Moon className="w-3.5 h-3.5" /> : <Sun className="w-3.5 h-3.5" />}
            <span className="hidden sm:inline">{isLight ? 'Mode Gelap' : 'Mode Terang'}</span>
          </button>

          <button
            type="button"
            onClick={onExitToApp}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#1F0B12] border border-[#3D1A26] hover:border-[#5E283B] text-xs font-semibold text-white transition-colors whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>{isPreviewMode ? 'Kembali ke Pengaturan' : 'Masuk Pengurus'}</span>
          </button>
        </div>
      </header>

      {/* Layout Utama Split 2 Kolom */}
      <main className="relative z-10 w-full max-w-6xl mx-auto my-6 sm:my-10 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
        {/* Kolom Kiri: Judul, Deskripsi & Panduan Singkat */}
        <aside className="lg:col-span-5 lg:sticky lg:top-8 space-y-6 pt-1">
          <div className="space-y-4">
            <div className="text-[11px] font-bold tracking-[0.18em] uppercase text-rose-400">
              Keanggotaan DKR Selaawi · {data.pengaturanAgenda.namaGugusDepan}
            </div>

            <h1 className="text-3xl sm:text-4xl lg:text-[42px] font-extrabold tracking-tight leading-[1.12] [text-wrap:balance]">
              <span className="block text-white">Daftar Menjadi</span>
              <span className="block text-rose-400">Anggota DKR Selaawi</span>
            </h1>

            <p className="text-sm sm:text-[15px] text-[#DFC7CF] leading-relaxed max-w-md">
              Lengkapi data diri dan satuan kepramukaan Anda dengan benar untuk tercatat dalam
              database keanggotaan serta pembuatan Kartu Tanda Anggota (KTA) DKR Selaawi.
            </p>
          </div>

          <div className="space-y-3.5 pt-2">
            <div className="flex items-start gap-3.5">
              <div className="flex items-center justify-center text-[#DFC7CF] shrink-0">
                <Camera className="w-4 h-4 text-rose-400" />
              </div>
              <div>
                <div className="text-sm font-semibold text-white">Siapkan Pas Foto</div>
                <p className="text-xs text-[#B894A1] mt-0.5 leading-relaxed">
                  Foto jelas format JPG/PNG/WEBP, maks. 3 MB. Background dihapus otomatis untuk
                  KTA.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3.5">
              <div className="flex items-center justify-center text-[#DFC7CF] shrink-0">
                <Mail className="w-4 h-4 text-rose-400" />
              </div>
              <div>
                <div className="text-sm font-semibold text-white">Email Aktif Wajib Diisi</div>
                <p className="text-xs text-[#B894A1] mt-0.5 leading-relaxed">
                  Ucapan selamat menjadi anggota, username &amp; kata sandi masuk, serta tautan
                  unduh aplikasi SIPRAM otomatis dikirim ke email Anda.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3.5">
              <div className="flex items-center justify-center text-[#DFC7CF] shrink-0">
                <ShieldCheck className="w-4 h-4 text-rose-400" />
              </div>
              <div>
                <div className="text-sm font-semibold text-white">Data Terlindungi</div>
                <p className="text-xs text-[#B894A1] mt-0.5 leading-relaxed">
                  Data anggota tersimpan langsung dan aman di sistem keanggotaan SIPRAM.
                </p>
              </div>
            </div>
          </div>

          <div className="pt-2 flex items-center gap-2 text-xs text-[#9C7683]">
            <Lock className="w-3.5 h-3.5 shrink-0" />
            <span>Formulir resmi DKR Selaawi · Tersinkronisasi real-time</span>
          </div>
        </aside>

        {/* Kolom Kanan: Kartu Formulir Pendaftaran */}
        <section className="lg:col-span-7">
          {!isFormActive ? (
            <div className="bg-[#1F0B12] rounded-[20px] border border-[#3D1A26] p-8 sm:p-10 text-center space-y-4">
              <div className="flex items-center justify-center text-amber-400 mx-auto">
                <Lock className="w-6 h-6" />
              </div>
              <div className="space-y-1.5">
                <h2 className="text-lg font-bold text-white">
                  Formulir Pendaftaran Sedang Ditutup
                </h2>
                <p className="text-sm text-[#B894A1] max-w-md mx-auto">
                  Saat ini link publik pendaftaran anggota DKR Selaawi sedang dinonaktifkan oleh
                  Admin Utama. Silakan hubungi pembina atau pengurus untuk informasi pembukaan
                  kembali.
                </p>
              </div>
              <div className="pt-2">
                <button
                  type="button"
                  onClick={onExitToApp}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#800020] to-[#4C0519] hover:from-[#9B1234] hover:to-[#630922] text-sm font-semibold text-white transition-colors"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>{isPreviewMode ? 'Kembali ke Pengaturan' : 'Kembali ke Halaman Login'}</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="bg-[#1F0B12] rounded-[20px] border border-[#3D1A26] p-5 sm:p-8 space-y-6">
              {/* Header Kartu Formulir */}
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-2">
                <div>
                  <div className="text-[11px] font-bold tracking-[0.16em] uppercase text-rose-400">
                    Pendaftaran Anggota
                  </div>
                  <h2 className="text-xl sm:text-2xl font-bold text-white mt-1">
                    Lengkapi profil Anda
                  </h2>
                  <p className="text-xs text-[#B894A1] mt-1">
                    Isi seluruh kolom bertanda wajib sesuai data yang berlaku.
                  </p>
                </div>

                <div className="inline-flex items-center gap-1.5 rounded-xl border border-[#3D1A26] bg-[#16070C] px-3 py-1.5 text-xs font-medium text-[#DFC7CF] shrink-0 self-start">
                  <Clock className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                  <span className="whitespace-nowrap">Sekitar 5 menit</span>
                </div>
              </div>

              <form onSubmit={(e) => void handleSubmit(e)} className="space-y-5 text-sm">
                {submitError && (
                  <div
                    role="alert"
                    className="rounded-xl border border-rose-700/50 bg-[#2E0A12] px-4 py-3 text-xs text-rose-200"
                  >
                    {submitError}
                  </div>
                )}

                {/* Bagian 01: Data Pribadi & Kepramukaan */}
                <div className={sectionCardClass}>
                  <div className={sectionHeaderClass}>
                    <div className={stepBadgeClass}>01</div>
                    <div className="min-w-0">
                      <h3 className="text-sm font-semibold text-white flex items-center gap-1.5">
                        <User className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                        <span>Data Pribadi &amp; Kepramukaan</span>
                      </h3>
                      <p className="text-xs text-[#B894A1] mt-0.5">
                        Informasi dasar sesuai identitas resmi dan satuan Pramuka Anda.
                      </p>
                    </div>
                  </div>

                  <div className="p-5 space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-medium text-[#E5CDD5] mb-1.5">
                          No. NTA <span className="text-[#9C7683] font-normal">(Opsional)</span>
                        </label>
                        <input
                          type="text"
                          value={nta}
                          onChange={(e) => setNta(e.target.value)}
                          placeholder="Kosongkan jika belum punya NTA"
                          className={`${inputClass} font-mono`}
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-[#E5CDD5] mb-1.5">
                          Nama Lengkap <span className="text-rose-400">*</span>
                        </label>
                        <input
                          required
                          type="text"
                          value={nama}
                          onChange={(e) => setNama(e.target.value)}
                          placeholder="Contoh: Ahmad Sulaiman"
                          className={inputClass}
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-medium text-[#E5CDD5] mb-1.5">
                          Kota Kelahiran
                        </label>
                        <input
                          type="text"
                          value={kotaKelahiran}
                          onChange={(e) => setKotaKelahiran(e.target.value)}
                          placeholder="Contoh: Garut"
                          className={inputClass}
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-[#E5CDD5] mb-1.5">
                          Tanggal Lahir
                        </label>
                        <input
                          type="date"
                          value={tanggalLahir}
                          onChange={(e) => setTanggalLahir(e.target.value)}
                          className={`${inputClass} [color-scheme:dark]`}
                        />
                      </div>
                    </div>

                    <div>
                      <span className="block text-xs font-medium text-[#E5CDD5] mb-2">
                        Jenis Kelamin <span className="text-rose-400">*</span>
                      </span>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {(
                          [
                            { value: 'Pa', label: 'Laki-laki' },
                            { value: 'Pi', label: 'Perempuan' },
                          ] as const
                        ).map((opt) => {
                          const selected = gender === opt.value;
                          return (
                            <label
                              key={opt.value}
                              className={`flex items-center gap-3 px-4 py-3 rounded-xl border cursor-pointer select-none text-sm transition-colors ${
                                selected
                                  ? 'border-rose-500 bg-rose-950/40 text-white'
                                  : 'border-[#4E2231] bg-[#14050A] text-[#DFC7CF] hover:border-[#6E223A]'
                              }`}
                            >
                              <input
                                type="radio"
                                name="public-gender"
                                value={opt.value}
                                checked={selected}
                                onChange={() => setGender(opt.value)}
                                className="sr-only"
                              />
                              <span
                                className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 transition-colors ${
                                  selected
                                    ? 'border-rose-400 bg-[#800020]'
                                    : 'border-[#5E3A47] bg-[#14050A]'
                                }`}
                              >
                                {selected && <span className="w-1.5 h-1.5 rounded-full bg-white" />}
                              </span>
                              <span className="font-medium">{opt.label}</span>
                            </label>
                          );
                        })}
                      </div>
                    </div>

                    <div className="pt-2 border-t border-[#331520] grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label className="block text-xs font-medium text-[#E5CDD5] mb-1.5">
                          Golongan
                        </label>
                        <select
                          value={golongan}
                          onChange={(e) => {
                            const nextGolongan = e.target.value as Anggota['golongan'];
                            setGolongan(nextGolongan);
                            if (nextGolongan === 'Pandega') {
                              setTingkatan('-');
                            } else if (tingkatan === '-') {
                              setTingkatan('Calon');
                            }
                          }}
                          className={inputClass}
                        >
                          <option value="Siaga">Siaga</option>
                          <option value="Penggalang">Penggalang</option>
                          <option value="Penegak">Penegak</option>
                          <option value="Pandega">Pandega</option>
                        </select>
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-[#E5CDD5] mb-1.5">
                          Tingkatan SKU
                        </label>
                        <select
                          value={tingkatan}
                          onChange={(e) => setTingkatan(e.target.value as Anggota['tingkatan'])}
                          className={inputClass}
                        >
                          <option value="Calon">Calon</option>
                          <option value="Bantara">Bantara</option>
                          <option value="Laksana">Laksana</option>
                          <option value="Garuda">Garuda</option>
                          <option value="-">-</option>
                        </select>
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-[#E5CDD5] mb-1.5">
                          Organisasi / Ambalan <span className="text-rose-400">*</span>
                        </label>
                        <input
                          required
                          type="text"
                          list="public-ambalan-options"
                          value={ambalan}
                          onChange={(e) => setAmbalan(e.target.value)}
                          placeholder="DKR Selaawi / Ambalan"
                          className={inputClass}
                        />
                        <datalist id="public-ambalan-options">
                          {ambalanSuggestions.map((item) => (
                            <option key={item} value={item} />
                          ))}
                        </datalist>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-medium text-[#E5CDD5] mb-1.5">
                          Pangkalan / Sekolah
                        </label>
                        <input
                          type="text"
                          list="public-pangkalan-options"
                          value={pangkalan}
                          onChange={(e) => setPangkalan(e.target.value)}
                          placeholder="Contoh: SMAN / MA / SMK..."
                          className={inputClass}
                        />
                        <datalist id="public-pangkalan-options">
                          {pangkalanSuggestions.map((item) => (
                            <option key={item} value={item} />
                          ))}
                        </datalist>
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-[#E5CDD5] mb-1.5">
                          Ambacana
                        </label>
                        <input
                          type="text"
                          list="public-ambacana-options"
                          value={ambacana}
                          onChange={(e) => setAmbacana(e.target.value)}
                          placeholder="Contoh: Ambacana Ramya Ratgata Selaawi"
                          className={inputClass}
                        />
                        <datalist id="public-ambacana-options">
                          {ambacanaSuggestions.map((item) => (
                            <option key={item} value={item} />
                          ))}
                        </datalist>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Bagian 02: Alamat */}
                <div className={sectionCardClass}>
                  <div className={sectionHeaderClass}>
                    <div className={stepBadgeClass}>02</div>
                    <div className="min-w-0">
                      <h3 className="text-sm font-semibold text-white flex items-center gap-1.5">
                        <MapPin className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                        <span>Alamat</span>
                      </h3>
                      <p className="text-xs text-[#B894A1] mt-0.5">
                        Isi sesuai alamat domisili atau KTP Anda saat ini.
                      </p>
                    </div>
                  </div>

                  <div className="p-5 space-y-4">
                    <IndonesiaAddressFields
                      provinsi={provinsi}
                      kabupaten={kabupaten}
                      kecamatan={kecamatan}
                      kelurahan={kelurahan}
                      onChange={(next) => {
                        setProvinsi(next.provinsi);
                        setKabupaten(next.kabupaten);
                        setKecamatan(next.kecamatan);
                        setKelurahan(next.kelurahan);
                      }}
                      inputClass={inputClass}
                      layout="grid"
                    />

                    <div>
                      <label className="block text-xs font-medium text-[#E5CDD5] mb-1.5">
                        Alamat Lengkap
                      </label>
                      <textarea
                        rows={3}
                        value={alamatLengkap}
                        onChange={(e) => setAlamatLengkap(e.target.value)}
                        placeholder="Masukkan alamat lengkap (Kampung/Jalan, RT/RW, Nomor Rumah)"
                        className={`${inputClass} resize-y`}
                      />
                    </div>
                  </div>
                </div>

                {/* Bagian 03: Kontak & Pas Foto */}
                <div className={sectionCardClass}>
                  <div className={sectionHeaderClass}>
                    <div className={stepBadgeClass}>03</div>
                    <div className="min-w-0">
                      <h3 className="text-sm font-semibold text-white flex items-center gap-1.5">
                        <Phone className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                        <span>Kontak &amp; Pas Foto</span>
                      </h3>
                      <p className="text-xs text-[#B894A1] mt-0.5">
                        Kontak aktif untuk koordinasi dan pas foto otomatis tanpa background untuk
                        KTA.
                      </p>
                    </div>
                  </div>

                  <div className="p-5 space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-medium text-[#E5CDD5] mb-1.5">
                          No. Telepon / WhatsApp <span className="text-rose-400">*</span>
                        </label>
                        <input
                          required
                          type="tel"
                          value={noTelepon}
                          onChange={(e) => setNoTelepon(e.target.value)}
                          placeholder="Contoh: 081234567890"
                          className={inputClass}
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-[#E5CDD5] mb-1.5">
                          Email Aktif <span className="text-rose-400">*</span>
                        </label>
                        <input
                          required
                          type="email"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          placeholder="Contoh: nama@gmail.com"
                          className={inputClass}
                        />
                        <p className="text-[11px] text-[#9C7683] mt-1">
                          Username, kata sandi masuk, &amp; link unduh aplikasi SIPRAM dikirim ke
                          email ini.
                        </p>
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-[#E5CDD5] mb-1.5">
                        No. NTA Pembina / Rujukan{' '}
                        <span className="text-[#9C7683] font-normal">(Opsional)</span>
                      </label>
                      <input
                        type="text"
                        value={rujukanNta}
                        onChange={(e) => setRujukanNta(e.target.value)}
                        placeholder="Masukkan No. NTA pembina atau senior yang mereferensikan"
                        className={`${inputClass} font-mono`}
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-[#E5CDD5] mb-1.5">
                        Upload Pas Foto Anggota
                      </label>
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept="image/jpeg,image/png,image/webp,image/avif"
                        className="hidden"
                        onChange={(e) => {
                          void processPhotoFile(e.target.files?.[0]);
                          e.target.value = '';
                        }}
                      />

                      {isProcessingPhoto ? (
                        <div className="rounded-[20px] border border-[#4E2231] bg-[#14050A] p-6 flex flex-col items-center justify-center text-center gap-2.5">
                          <div className="flex items-center justify-center text-rose-300">
                            <Loader2 className="w-5 h-5 animate-spin" />
                          </div>
                          <div className="text-xs font-semibold text-white">
                            {photoStatusLabel || 'Menghapus background foto otomatis...'}
                          </div>
                          <p className="text-[11px] text-[#B894A1] max-w-xs">
                            Memproses foto tanpa mengubah wajah atau seragam agar tampil rapi di
                            KTA.
                          </p>
                        </div>
                      ) : foto ? (
                        <div className="rounded-[20px] border border-[#4E2231] bg-[#14050A] p-4 flex flex-col sm:flex-row items-center gap-4">
                          <div className="w-24 h-24 rounded-xl border border-[#4E2231] bg-[#1D0B12] bg-[radial-gradient(#4E2231_1px,transparent_1px)] [background-size:10px_10px] overflow-hidden shrink-0 flex items-end justify-center">
                            <img
                              src={foto}
                              alt={`Preview foto ${nama || 'anggota'}`}
                              className="w-full h-full object-contain object-bottom"
                            />
                          </div>
                          <div className="flex-1 text-center sm:text-left space-y-2">
                            <div className="text-xs font-semibold text-white">
                              Foto Anggota Siap (Tanpa Background)
                            </div>
                            <p className="text-[11px] text-[#B894A1]">
                              Background otomatis dihapus agar KTA terlihat rapi.
                            </p>
                            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 pt-1">
                              <button
                                type="button"
                                onClick={() => fileInputRef.current?.click()}
                                className="px-3 py-1.5 rounded-lg bg-[#2A1019] border border-[#4E2231] hover:bg-[#361320] text-xs font-medium text-white transition-colors"
                              >
                                Ganti Foto
                              </button>
                              <button
                                type="button"
                                onClick={() => setFoto('')}
                                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-rose-900/70 hover:bg-rose-950/60 text-xs font-medium text-rose-400 transition-colors"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                <span>Hapus</span>
                              </button>
                            </div>
                          </div>
                        </div>
                      ) : (
                        <div
                          role="button"
                          tabIndex={0}
                          onClick={() => fileInputRef.current?.click()}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              fileInputRef.current?.click();
                            }
                          }}
                          onDragOver={(e) => {
                            e.preventDefault();
                            setIsDragging(true);
                          }}
                          onDragLeave={() => setIsDragging(false)}
                          onDrop={(e) => {
                            e.preventDefault();
                            setIsDragging(false);
                            void processPhotoFile(e.dataTransfer.files?.[0]);
                          }}
                          className={`rounded-xl border-2 border-dashed p-6 flex flex-col items-center justify-center text-center cursor-pointer transition-colors ${
                            isDragging
                              ? 'border-rose-400 bg-[#3A1523]/75'
                              : 'border-[#8E2A48] bg-[#2D101B]/45 hover:bg-[#361320]/65'
                          }`}
                        >
                          <div className="flex items-center justify-center text-rose-300 mb-2">
                            <Upload className="w-5 h-5" />
                          </div>
                          <div className="text-sm font-medium text-white">
                            Unggah Pas Foto Anggota
                          </div>
                          <div className="text-xs text-[#DFC7CF] mt-1">
                            Klik atau seret file gambar ke sini
                          </div>
                          <div className="text-[11px] text-[#9C7683] mt-2">
                            JPG, JPEG, PNG, WEBP, AVIF · Maks. 3MB · Background dihapus otomatis
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-3 pt-1">
                  {isPreviewMode && (
                    <button
                      type="button"
                      onClick={onExitToApp}
                      className="px-4 py-2.5 rounded-xl border border-[#4E2231] hover:bg-[#2C101A] text-[#DFC7CF] font-medium transition-colors"
                    >
                      Kembali ke Pengaturan
                    </button>
                  )}
                  <button
                    type="submit"
                    disabled={isProcessingPhoto || isSubmitting}
                    className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-gradient-to-r from-[#800020] to-[#4C0519] hover:from-[#9B1234] hover:to-[#630922] disabled:opacity-60 disabled:cursor-not-allowed text-white font-semibold transition-colors"
                  >
                    {isSubmitting && <Loader2 className="w-4 h-4 animate-spin" />}
                    <span>
                      {isProcessingPhoto
                        ? 'Memproses Foto...'
                        : isSubmitting
                          ? 'Mengirim Pendaftaran...'
                          : 'Kirim Pendaftaran Anggota'}
                    </span>
                  </button>
                </div>
              </form>
            </div>
          )}
        </section>
      </main>

      <footer className="relative z-10 max-w-6xl w-full mx-auto text-center text-[11px] text-[#9C7683] py-3">
        SIPRAM · {data.pengaturanAgenda.namaGugusDepan}
      </footer>

      <SipramyaAppDownloadModal
        isOpen={downloadModalOpen}
        onClose={() => setDownloadModalOpen(false)}
        pwaInstall={pwaInstall}
        appUrl={submittedResult?.credentials?.loginUrl}
        installerUrls={{
          android: data.pengaturanAgenda.downloadUrlAndroidApk,
          windows: data.pengaturanAgenda.downloadUrlWindows,
          macos: data.pengaturanAgenda.downloadUrlMacos,
          ios: data.pengaturanAgenda.downloadUrlIos,
        }}
        onNotify={onNotify}
      />
    </div>
  );
};
