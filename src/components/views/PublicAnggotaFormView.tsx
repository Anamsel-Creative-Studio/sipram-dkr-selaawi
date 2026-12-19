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
  anggota?: Anggota;
  credentials?: { username: string; password: string; loginUrl: string };
  downloadUrl?: string;
  emailSent?: boolean;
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
  'w-full px-3.5 py-2.5 rounded-xl border border-[#4E2231] bg-[#14050A] text-[#FAF2F5] placeholder:text-[#8E6774] text-sm focus:outline-none focus:border-[#C81E4B] transition-colors disabled:opacity-60 disabled:cursor-not-allowed';

const sectionCardClass = 'rounded-2xl border border-[#3D1A26] bg-[#16070C] overflow-hidden';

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
  const [copiedCredField, setCopiedCredField] = useState<'username' | 'password' | null>(null);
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

    // Bangun data sementara agar pop-up sukses animasi centang hijau langsung tampil tanpa macet memuat
    const requestId = ++submitRequestIdRef.current;
    const yearShort = String(new Date().getFullYear()).slice(-2);
    const fallbackCode = `CALON-DKR-${yearShort}-${String(Math.floor(1000 + Math.random() * 9000))}`;
    const basePayload: Omit<Anggota, 'id'> = {
      nta: nta.trim() || fallbackCode,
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
      foto: foto || undefined,
    };

    setIsSubmitting(false);
    setSyncStatus('syncing');
    setSyncError('');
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
    setSubmittedResult({
      ok: true,
      anggota: { id: Date.now(), ...basePayload },
    });
    setShowSuccessPopup(true);
    try {
      window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
    } catch {
      // Ignore scroll restrictions
    }

    // Sinkronisasi ke server/database berjalan di latar belakang tanpa memblokir pop-up
    void (async () => {
      try {
        const preparedFoto =
          foto && foto.length > 450_000 ? await compressImageDataUrlForFirestore(foto) : foto;

        const res = await onSubmitPublicAnggota({
          ...basePayload,
          nta: nta.trim(),
          foto: preparedFoto || undefined,
        });

        if (submitRequestIdRef.current !== requestId) return;

        if (!res.ok || !res.anggota) {
          setSyncStatus('error');
          setSyncError(res.error || 'Terjadi kendala saat menyinkronkan data ke server.');
          return;
        }

        setSubmittedResult(res);
        setSyncStatus('saved');
        setSyncError('');
      } catch (err) {
        if (submitRequestIdRef.current !== requestId) return;
        setSyncStatus('error');
        setSyncError(
          err instanceof Error ? err.message : 'Gagal terhubung ke server pendaftaran.'
        );
      }
    })();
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

  const handleCopyCredential = async (field: 'username' | 'password', value: string) => {
    const ok = await copyJSONToClipboard(value);
    if (ok) {
      setCopiedCredField(field);
      onNotify(
        field === 'username' ? 'Username login disalin.' : 'Kata sandi login disalin.',
        'success'
      );
      window.setTimeout(() => setCopiedCredField(null), 2000);
    }
  };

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
              <div className="w-10 h-10 rounded-xl bg-[#1F0B12] border border-[#3D1A26] flex items-center justify-center text-[#DFC7CF] shrink-0">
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
              <div className="w-10 h-10 rounded-xl bg-[#1F0B12] border border-[#3D1A26] flex items-center justify-center text-[#DFC7CF] shrink-0">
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
              <div className="w-10 h-10 rounded-xl bg-[#1F0B12] border border-[#3D1A26] flex items-center justify-center text-[#DFC7CF] shrink-0">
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
            <div className="bg-[#1F0B12] rounded-3xl border border-[#3D1A26] p-8 sm:p-10 text-center space-y-4">
              <div className="w-12 h-12 rounded-xl bg-amber-500/15 border border-amber-500/35 text-amber-300 flex items-center justify-center mx-auto">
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
          ) : submittedMember ? (
            <div className="bg-[#1F0B12] rounded-3xl border border-[#3D1A26] p-6 sm:p-8 space-y-6">
              <div className="flex flex-col items-center text-center space-y-3">
                <div className="w-14 h-14 rounded-2xl bg-emerald-500/15 border border-emerald-500/35 text-emerald-400 flex items-center justify-center">
                  <CheckCircle2 className="w-8 h-8" />
                </div>
                <div className="space-y-1">
                  <h2 className="text-xl font-bold text-white">
                    Selamat! Anda Berhasil Menjadi Anggota DKR Selaawi
                  </h2>
                  <p className="text-sm text-[#B894A1] max-w-lg">
                    Data keanggotaan Anda telah tercatat aktif di sistem{' '}
                    {data.pengaturanAgenda.namaGugusDepan} dan akun masuk Aplikasi SIPRAM Anda
                    sudah siap digunakan.
                  </p>
                </div>
              </div>

              {/* Status Sinkronisasi & Pengiriman Email */}
              {syncStatus === 'syncing' ? (
                <div className="rounded-2xl border border-sky-500/35 bg-sky-950/30 px-4 py-3.5 flex items-start gap-3 text-xs text-sky-200">
                  <Loader2 className="w-4 h-4 text-sky-300 animate-spin shrink-0 mt-0.5" />
                  <div className="space-y-0.5 leading-relaxed">
                    <div className="font-semibold text-white">
                      Menyimpan Data &amp; Menyiapkan Akun...
                    </div>
                    <p>
                      Pendaftaran Anda sudah tercatat di layar ini. Mohon tunggu sebentar selagi
                      server menyelesaikan penyimpanan dan pembuatan akun masuk Aplikasi SIPRAM.
                    </p>
                  </div>
                </div>
              ) : syncStatus === 'error' ? (
                <div className="rounded-2xl border border-amber-500/35 bg-amber-950/30 px-4 py-3.5 flex items-start gap-3 text-xs text-amber-200">
                  <Mail className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                  <div className="space-y-0.5 leading-relaxed">
                    <div className="font-semibold text-white">
                      Catatan Sinkronisasi Server
                    </div>
                    <p>
                      {syncError ||
                        'Data belum dapat disinkronkan otomatis ke server saat ini.'}{' '}
                      Silakan simpan nomor pendaftaran di bawah atau hubungi pengurus DKR Selaawi
                      jika diperlukan.
                    </p>
                  </div>
                </div>
              ) : submittedResult?.emailSent ? (
                <div className="rounded-2xl border border-emerald-500/35 bg-emerald-950/35 px-4 py-3.5 flex items-start gap-3 text-xs text-emerald-200">
                  <Mail className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                  <div className="space-y-0.5 leading-relaxed">
                    <div className="font-semibold text-white">
                      Email Ucapan Selamat &amp; Akun Terkirim
                    </div>
                    <p>
                      Pesan ucapan selamat beserta username, kata sandi, dan tautan unduh aplikasi
                      SIPRAM telah dikirim ke{' '}
                      <span className="font-semibold text-white">{submittedMember.email}</span>.
                      Periksa kotak masuk atau folder spam Anda.
                    </p>
                  </div>
                </div>
              ) : (
                <div className="rounded-2xl border border-amber-500/35 bg-amber-950/30 px-4 py-3.5 flex items-start gap-3 text-xs text-amber-200">
                  <Mail className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                  <div className="space-y-0.5 leading-relaxed">
                    <div className="font-semibold text-white">
                      Akun Berhasil Dibuat (Simpan Kredensial di Bawah)
                    </div>
                    <p>
                      Pengiriman email otomatis belum aktif di server
                      {submittedResult?.emailError ? ` (${submittedResult.emailError})` : ''}.
                      Silakan salin username, kata sandi, dan unduh aplikasi SIPRAM langsung di
                      bawah ini.
                    </p>
                  </div>
                </div>
              )}

              {/* Ringkasan Identitas */}
              <div className="rounded-2xl border border-[#3D1A26] bg-[#16070C] p-5 flex flex-col sm:flex-row items-center sm:items-start gap-5">
                {submittedMember.foto ? (
                  <div className="w-24 h-28 rounded-xl border border-[#4E2231] bg-[#14050A] overflow-hidden shrink-0 flex items-end justify-center">
                    <img
                      src={submittedMember.foto}
                      alt={`Foto ${submittedMember.nama}`}
                      className="w-full h-full object-contain object-bottom"
                    />
                  </div>
                ) : (
                  <div className="w-20 h-20 rounded-xl bg-[#2A1019] border border-[#4E2231] flex items-center justify-center text-rose-300 shrink-0">
                    <UserCheck className="w-8 h-8" />
                  </div>
                )}

                <div className="flex-1 w-full space-y-2.5 text-sm">
                  <div>
                    <div className="text-xs text-[#9C7683]">Nama Lengkap</div>
                    <div className="font-bold text-white text-base">{submittedMember.nama}</div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-[#331520]">
                    <div>
                      <div className="text-xs text-[#9C7683]">No. NTA / Kode Pendaftaran</div>
                      <div className="font-mono font-semibold text-rose-300 tabular-nums">
                        {submittedMember.nta}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleCopyAssignedNta()}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#4E2231] hover:bg-[#2C101A] text-xs font-medium text-[#FAF2F5] transition-colors"
                    >
                      {copiedNta ? (
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                      <span>{copiedNta ? 'Disalin' : 'Salin Nomor'}</span>
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1.5 border-t border-[#331520] text-xs">
                    <div>
                      <span className="text-[#9C7683]">Organisasi / Ambalan:</span>{' '}
                      <span className="text-[#FAF2F5] font-medium">{submittedMember.ambalan}</span>
                    </div>
                    <div>
                      <span className="text-[#9C7683]">Golongan &amp; SKU:</span>{' '}
                      <span className="text-[#FAF2F5] font-medium">
                        {submittedMember.golongan} · {submittedMember.tingkatan}
                      </span>
                    </div>
                    <div>
                      <span className="text-[#9C7683]">Pangkalan:</span>{' '}
                      <span className="text-[#FAF2F5] font-medium">
                        {submittedMember.pangkalan || '-'}
                      </span>
                    </div>
                    <div>
                      <span className="text-[#9C7683]">Email Terdaftar:</span>{' '}
                      <span className="text-[#FAF2F5] font-medium">
                        {submittedMember.email || '-'}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Kartu Username & Kata Sandi Otomatis */}
              {submittedResult?.credentials && (
                <div className="rounded-2xl border border-[#7A233E] bg-[#240A13] p-5 space-y-3.5">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-lg bg-[#800020]/40 border border-[#C81E4B]/40 flex items-center justify-center text-rose-300 shrink-0">
                      <KeyRound className="w-4 h-4" />
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-white">
                        Akun Masuk Aplikasi SIPRAM Anda
                      </h3>
                      <p className="text-xs text-[#DFC7CF]">
                        Gunakan kredensial ini untuk masuk ke aplikasi anggota. Anda dapat
                        mengubahnya nanti di menu Profil → Pengaturan.
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="rounded-xl border border-[#4E2231] bg-[#14050A] px-3.5 py-2.5 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-[11px] text-[#9C7683]">Username</div>
                        <div className="font-mono text-sm font-bold text-white truncate">
                          {submittedResult.credentials.username}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          void handleCopyCredential(
                            'username',
                            submittedResult.credentials!.username
                          )
                        }
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#4E2231] hover:bg-[#2C101A] text-xs font-medium text-[#FAF2F5] shrink-0"
                      >
                        {copiedCredField === 'username' ? (
                          <Check className="w-3.5 h-3.5 text-emerald-400" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                        <span>{copiedCredField === 'username' ? 'Disalin' : 'Salin'}</span>
                      </button>
                    </div>

                    <div className="rounded-xl border border-[#4E2231] bg-[#14050A] px-3.5 py-2.5 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-[11px] text-[#9C7683]">Password Default</div>
                        <div className="font-mono text-sm font-bold text-rose-300 truncate">
                          {submittedResult.credentials.password}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          void handleCopyCredential(
                            'password',
                            submittedResult.credentials!.password
                          )
                        }
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#4E2231] hover:bg-[#2C101A] text-xs font-medium text-[#FAF2F5] shrink-0"
                      >
                        {copiedCredField === 'password' ? (
                          <Check className="w-3.5 h-3.5 text-emerald-400" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                        <span>{copiedCredField === 'password' ? 'Disalin' : 'Salin'}</span>
                      </button>
                    </div>
                  </div>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
                {onOpenMemberAppLogin ? (
                  <button
                    type="button"
                    onClick={() =>
                      onOpenMemberAppLogin(
                        submittedResult?.credentials?.username || submittedMember?.email || ''
                      )
                    }
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#800020] to-[#4C0519] hover:from-[#9B1234] hover:to-[#630922] text-sm font-semibold text-white transition-colors"
                  >
                    <LogIn className="w-4 h-4" />
                    <span>Masuk Aplikasi Anggota</span>
                  </button>
                ) : (
                  <a
                    href={submittedResult?.credentials?.loginUrl || '/?app=anggota'}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#800020] to-[#4C0519] hover:from-[#9B1234] hover:to-[#630922] text-sm font-semibold text-white transition-colors"
                  >
                    <LogIn className="w-4 h-4" />
                    <span>Masuk Aplikasi Anggota</span>
                  </a>
                )}

                <button
                  type="button"
                  onClick={() => setDownloadModalOpen(true)}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl border border-[#7A233E] bg-[#240A13] hover:bg-[#361320] text-sm font-semibold text-rose-200 transition-colors"
                >
                  <Download className="w-4 h-4" />
                  <span>Unduh Aplikasi SIPRAM</span>
                </button>

                <button
                  type="button"
                  onClick={resetForm}
                  className="px-4 py-2.5 rounded-xl border border-[#4E2231] hover:bg-[#2C101A] text-sm font-medium text-[#DFC7CF] transition-colors"
                >
                  Daftarkan Anggota Lain
                </button>

                {isPreviewMode && (
                  <button
                    type="button"
                    onClick={onExitToApp}
                    className="px-4 py-2.5 rounded-xl border border-[#4E2231] hover:bg-[#2C101A] text-sm font-medium text-[#DFC7CF] transition-colors"
                  >
                    Kembali ke Pengaturan
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div className="bg-[#1F0B12] rounded-3xl border border-[#3D1A26] p-5 sm:p-8 space-y-6">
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
                        <div className="rounded-xl border border-[#4E2231] bg-[#14050A] p-6 flex flex-col items-center justify-center text-center gap-2.5">
                          <div className="w-11 h-11 rounded-full bg-[#361320] border border-[#7A233E] flex items-center justify-center text-rose-200">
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
                        <div className="rounded-xl border border-[#4E2231] bg-[#14050A] p-4 flex flex-col sm:flex-row items-center gap-4">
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
                          <div className="w-11 h-11 rounded-full bg-[#4A1829] border border-[#7A233E] flex items-center justify-center text-rose-200 mb-3">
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

      {typeof document !== 'undefined' &&
        createPortal(
          <AnimatePresence>
            {showSuccessPopup && submittedMember && (
              <motion.div
                key="registration-success-overlay"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.24 }}
                className="modal-portal-overlay fixed inset-0 z-[9999] flex h-[100dvh] w-screen items-center justify-center bg-black/75 backdrop-blur-md p-4 overflow-y-auto"
                role="dialog"
                aria-modal="true"
                aria-labelledby="success-popup-title"
                onClick={() => setShowSuccessPopup(false)}
              >
                <motion.div
                  key="registration-success-card"
                  initial={{ opacity: 0, scale: 0.88, y: 28 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.94, y: 18 }}
                  transition={{ type: 'spring', stiffness: 300, damping: 24 }}
                  className={`relative my-auto w-full max-w-[400px] max-h-[calc(100dvh-2rem)] overflow-y-auto rounded-[28px] shadow-2xl border ${
                    isLight
                      ? 'bg-white border-emerald-200/80 shadow-emerald-950/15 text-slate-900'
                      : 'bg-[#17070D] border-[#4A1E2E] shadow-black/60 text-[#F8EEF1]'
                  }`}
                  onClick={(e) => e.stopPropagation()}
                >
              {/* Header bergaya e-wallet / m-banking */}
              <div
                className={`relative px-6 pt-8 pb-6 text-center overflow-hidden ${
                  isLight
                    ? 'bg-gradient-to-b from-emerald-50 via-emerald-50/40 to-white'
                    : 'bg-gradient-to-b from-[#0A2922]/85 via-[#181016]/60 to-[#17070D]'
                }`}
              >
                {/* Cahaya latar lembut */}
                <div
                  className="pointer-events-none absolute -top-14 left-1/2 -translate-x-1/2 w-56 h-56 rounded-full bg-emerald-500/20 blur-3xl"
                  aria-hidden="true"
                />
                <div
                  className="pointer-events-none absolute top-4 right-4 w-28 h-28 rounded-full bg-[#800020]/20 blur-2xl"
                  aria-hidden="true"
                />

                {/* Animasi Ikon Sukses ala E-Wallet / M-Banking */}
                <div className="relative mx-auto mb-5 w-28 h-28 flex items-center justify-center">
                  {/* Gelombang riak konsentris 1 */}
                  <motion.div
                    initial={{ scale: 0.55, opacity: 0.7 }}
                    animate={{ scale: 1.55, opacity: 0 }}
                    transition={{ duration: 1.2, ease: 'easeOut', delay: 0.15 }}
                    className="pointer-events-none absolute inset-2 rounded-full border-2 border-emerald-400/70"
                  />
                  {/* Gelombang riak konsentris 2 */}
                  <motion.div
                    initial={{ scale: 0.65, opacity: 0.55 }}
                    animate={{ scale: 1.75, opacity: 0 }}
                    transition={{ duration: 1.35, ease: 'easeOut', delay: 0.3 }}
                    className="pointer-events-none absolute inset-2 rounded-full border border-emerald-300/60"
                  />

                  {/* Percikan titik halus melingkar (seperti animasi transfer berhasil) */}
                  {[0, 45, 90, 135, 180, 225, 270, 315].map((angle, idx) => {
                    const rad = (angle * Math.PI) / 180;
                    const dist = idx % 2 === 0 ? 54 : 46;
                    const tx = Math.cos(rad) * dist;
                    const ty = Math.sin(rad) * dist;
                    const dotColor =
                      idx % 3 === 0
                        ? 'bg-emerald-400'
                        : idx % 3 === 1
                          ? 'bg-rose-400'
                          : isLight
                            ? 'bg-teal-500'
                            : 'bg-white';
                    return (
                      <motion.span
                        key={angle}
                        aria-hidden="true"
                        initial={{ x: 0, y: 0, scale: 0, opacity: 0 }}
                        animate={{
                          x: [0, tx],
                          y: [0, ty],
                          scale: [0, 1.15, 0],
                          opacity: [0, 1, 0],
                        }}
                        transition={{
                          duration: 0.75,
                          delay: 0.22 + (idx % 2) * 0.06,
                          ease: 'easeOut',
                        }}
                        className={`pointer-events-none absolute w-2 h-2 rounded-full ${dotColor}`}
                      />
                    );
                  })}

                  {/* Halo luar lembut */}
                  <motion.div
                    initial={{ scale: 0.4, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    transition={{ type: 'spring', stiffness: 260, damping: 18, delay: 0.05 }}
                    className="w-24 h-24 rounded-full bg-emerald-500/15 flex items-center justify-center"
                  >
                    {/* Lingkaran Hijau Solid Gradasi + Kilap + Centang Putih */}
                    <motion.div
                      initial={{ scale: 0, rotate: -18 }}
                      animate={{ scale: 1, rotate: 0 }}
                      transition={{ type: 'spring', stiffness: 360, damping: 20, delay: 0.08 }}
                      className="relative w-[72px] h-[72px] rounded-full bg-gradient-to-br from-emerald-400 via-emerald-500 to-teal-600 flex items-center justify-center shadow-lg shadow-emerald-500/40 overflow-hidden"
                    >
                      {/* Kilap diagonal lembut */}
                      <motion.div
                        aria-hidden="true"
                        initial={{ x: '-140%' }}
                        animate={{ x: '160%' }}
                        transition={{ duration: 0.85, delay: 0.48, ease: 'easeInOut' }}
                        className="pointer-events-none absolute inset-y-0 w-7 bg-white/35 skew-x-[-20deg]"
                      />
                      <svg
                        viewBox="0 0 48 48"
                        className="relative w-10 h-10"
                        fill="none"
                        aria-hidden="true"
                      >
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

                {/* Label Status & Judul Utama */}
                <motion.div
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.32, delay: 0.28 }}
                  className="relative space-y-1.5"
                >
                  <div className="inline-flex items-center gap-1.5 text-[11px] font-bold tracking-[0.14em] uppercase text-emerald-500">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                    <span>Pendaftaran Berhasil</span>
                  </div>
                  <h2
                    id="success-popup-title"
                    className={`text-xl font-extrabold leading-snug tracking-tight ${
                      isLight ? 'text-slate-900' : 'text-white'
                    }`}
                  >
                    Selamat! Anda Berhasil Menjadi Anggota DKR Selaawi
                  </h2>
                  {submittedAtLabel && (
                    <p
                      className={`text-xs ${
                        isLight ? 'text-slate-500' : 'text-[#B894A1]'
                      }`}
                    >
                      {submittedAtLabel} WIB
                    </p>
                  )}
                </motion.div>
              </div>

              {/* Garis putus-putus ala struk e-wallet / m-banking */}
              <div className="relative flex items-center px-4" aria-hidden="true">
                <div
                  className={`w-full border-t border-dashed ${
                    isLight ? 'border-slate-200' : 'border-[#4A1E2E]'
                  }`}
                />
              </div>

              {/* Ringkasan Struk Keanggotaan */}
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.32, delay: 0.38 }}
                className="px-6 py-5 space-y-3 text-xs"
              >
                <div className="flex items-center justify-between gap-3">
                  <span className={isLight ? 'text-slate-500' : 'text-[#B894A1]'}>
                    Nama Lengkap
                  </span>
                  <span
                    className={`font-semibold text-right truncate max-w-[60%] ${
                      isLight ? 'text-slate-900' : 'text-white'
                    }`}
                  >
                    {submittedMember.nama}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <span className={isLight ? 'text-slate-500' : 'text-[#B894A1]'}>
                    No. NTA / Kode
                  </span>
                  <span
                    className={`font-mono font-bold text-right ${
                      isLight ? 'text-emerald-700' : 'text-emerald-300'
                    }`}
                  >
                    {submittedMember.nta}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <span className={isLight ? 'text-slate-500' : 'text-[#B894A1]'}>
                    Golongan / SKU
                  </span>
                  <span
                    className={`font-medium text-right ${
                      isLight ? 'text-slate-800' : 'text-[#F8EEF1]'
                    }`}
                  >
                    {submittedMember.golongan} · {submittedMember.tingkatan}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <span className={isLight ? 'text-slate-500' : 'text-[#B894A1]'}>
                    Ambalan / Satuan
                  </span>
                  <span
                    className={`font-medium text-right truncate max-w-[60%] ${
                      isLight ? 'text-slate-800' : 'text-[#F8EEF1]'
                    }`}
                  >
                    {submittedMember.ambalan}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <span className={isLight ? 'text-slate-500' : 'text-[#B894A1]'}>
                    Status
                  </span>
                  <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-500">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                    <span>Aktif · DKR Selaawi</span>
                  </span>
                </div>
              </motion.div>

              {/* Tombol Utama */}
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3, delay: 0.46 }}
                className={`px-6 pb-6 pt-1 space-y-2.5 ${isLight ? 'bg-white' : 'bg-[#17070D]'}`}
              >
                <button
                  type="button"
                  onClick={() => setShowSuccessPopup(false)}
                  className="w-full inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-2xl bg-gradient-to-r from-emerald-500 via-emerald-600 to-teal-600 hover:from-emerald-400 hover:to-teal-500 active:scale-[0.99] text-sm font-bold text-white transition-all shadow-lg shadow-emerald-900/30"
                >
                  <span>Lihat Detail &amp; Akun Saya</span>
                </button>
                {onOpenMemberAppLogin && (
                  <button
                    type="button"
                    onClick={() => {
                      setShowSuccessPopup(false);
                      onOpenMemberAppLogin(
                        submittedResult?.credentials?.username || submittedMember?.email || ''
                      );
                    }}
                    className={`w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-2xl border text-xs font-bold transition-colors ${
                      isLight
                        ? 'border-rose-200 bg-rose-50 hover:bg-rose-100 text-[#800020]'
                        : 'border-[#5E283B] bg-[#240A13] hover:bg-[#361320] text-rose-200'
                    }`}
                  >
                    <LogIn className="w-3.5 h-3.5" />
                    <span>Langsung Masuk Aplikasi Anggota</span>
                  </button>
                )}
                <p
                  className={`text-center text-[11px] ${
                    isLight ? 'text-slate-500' : 'text-[#9C7683]'
                  }`}
                >
                  {syncStatus === 'syncing'
                    ? 'Menyiapkan akun & mengirim email konfirmasi di latar belakang...'
                    : syncStatus === 'saved' && submittedResult?.emailSent
                      ? 'Email ucapan selamat & akun default telah terkirim.'
                      : 'Detail akun aplikasi anggota tersedia di halaman berikutnya.'}
                </p>
              </motion.div>
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>,
          document.body
        )}

      <SipramyaAppDownloadModal
        isOpen={downloadModalOpen}
        onClose={() => setDownloadModalOpen(false)}
        pwaInstall={pwaInstall}
        appUrl={submittedResult?.credentials?.loginUrl}
        onNotify={onNotify}
      />
    </div>
  );
};
