import React, { useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeft,
  Building2,
  Check,
  CheckCircle2,
  Copy,
  KeyRound,
  Loader2,
  LogIn,
  Moon,
  Sun,
  Trash2,
  Upload,
} from 'lucide-react';
import { Organisasi } from '../../types/sipramuka';
import { compressImageDataUrlForFirestore } from '../../utils/firestoreSync';
import { RamyaLogo } from '../RamyaLogo';

export interface PublicOrgSubmissionPayload {
  nama: string;
  jenis: Organisasi['jenis'];
  pangkalan: string;
  pembina: string;
  ketua?: string;
  email: string;
  telepon: string;
  alamat?: string;
  kode?: string;
  username?: string;
  password?: string;
  logo?: string;
}

export interface PublicOrgSubmissionResult {
  ok: boolean;
  organisasi?: Organisasi;
  credentials?: { username: string; password: string; loginUrl: string };
  emailSent?: boolean;
  emailError?: string;
  error?: string;
}

interface PublicOrgFormViewProps {
  themeMode: 'dark' | 'light';
  onToggleTheme: (mode: 'dark' | 'light') => void;
  onSubmitPublicOrg: (
    payload: PublicOrgSubmissionPayload
  ) => Promise<PublicOrgSubmissionResult>;
  onOpenOrgAppLogin?: (prefillIdentifier?: string) => void;
  onExitToApp: () => void;
  onNotify: (msg: string, type: 'success' | 'error' | 'info') => void;
}

const ORG_JENIS_OPTIONS: Organisasi['jenis'][] = [
  'Ambalan',
  'Ambalan (Pa)',
  'Ambalan (Pi)',
  'Ambacana',
  'Racana',
  'Racana (Pa)',
  'Racana (Pi)',
  'Satuan Karya (Saka)',
  'Satuan Komunitas (Sako)',
  'Dewan Kerja Ranting',
  'Unit Kegiatan',
  'Unit Protokol',
  'Unit Media Informasi',
];

export const PublicOrgFormView: React.FC<PublicOrgFormViewProps> = ({
  themeMode,
  onToggleTheme,
  onSubmitPublicOrg,
  onOpenOrgAppLogin,
  onExitToApp,
  onNotify,
}) => {
  const isLight = themeMode === 'light';

  const [nama, setNama] = useState('');
  const [jenis, setJenis] = useState<Organisasi['jenis']>('Ambalan');
  const [pangkalan, setPangkalan] = useState('');
  const [pembina, setPembina] = useState('');
  const [ketua, setKetua] = useState('');
  const [email, setEmail] = useState('');
  const [telepon, setTelepon] = useState('');
  const [alamat, setAlamat] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [logo, setLogo] = useState('');

  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [result, setResult] = useState<PublicOrgSubmissionResult | null>(null);
  const [copiedField, setCopiedField] = useState<'username' | 'password' | 'both' | null>(null);
  const logoInputRef = useRef<HTMLInputElement | null>(null);

  const cardSurface = isLight
    ? 'bg-white/80 backdrop-blur-xl shadow-[0_1px_2px_rgba(15,23,42,0.04),0_12px_32px_-16px_rgba(128,0,32,0.12)] text-slate-900'
    : 'bg-[#180B10]/75 backdrop-blur-xl shadow-[0_12px_32px_-12px_rgba(0,0,0,0.55)] text-[#F8EEF1]';

  const inputCls = isLight
    ? 'w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-slate-900 placeholder:text-slate-400 text-sm focus:outline-none focus:border-[#9b0923] transition-colors'
    : 'w-full px-3.5 py-2.5 rounded-xl border border-[#4E2231] bg-[#14050A] text-[#FAF2F5] placeholder:text-[#8E6774] text-sm focus:outline-none focus:border-[#9b0923] transition-colors';

  const labelCls = `block text-xs font-semibold mb-1.5 ${
    isLight ? 'text-slate-700' : 'text-[#E5CDD5]'
  }`;

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      onNotify('Pilih file gambar logo (PNG/JPG/WebP).', 'error');
      return;
    }
    setUploadingLogo(true);
    try {
      const reader = new FileReader();
      const rawDataUrl = await new Promise<string>((resolve, reject) => {
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('Gagal membaca file'));
        reader.readAsDataURL(file);
      });
      const compressed = await compressImageDataUrlForFirestore(rawDataUrl);
      setLogo(compressed);
      onNotify('Logo organisasi siap digunakan.', 'success');
    } catch {
      onNotify('Gagal memproses file logo.', 'error');
    } finally {
      setUploadingLogo(false);
      e.target.value = '';
    }
  };

  const handleCopy = async (text: string, field: 'username' | 'password' | 'both') => {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
      } else {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
      }
      setCopiedField(field);
      onNotify(
        field === 'username'
          ? 'Username organisasi disalin.'
          : field === 'password'
            ? 'Kata sandi organisasi disalin.'
            : 'Kredensial organisasi disalin.',
        'success'
      );
      window.setTimeout(() => setCopiedField(null), 2000);
    } catch {
      onNotify('Gagal menyalin ke clipboard.', 'error');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (nama.trim().length < 2) {
      setErrorMsg('Nama organisasi / ambalan wajib diisi minimal 2 karakter.');
      return;
    }
    if (pangkalan.trim().length < 2) {
      setErrorMsg('Nama pangkalan / sekolah / kampus wajib diisi.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim())) {
      setErrorMsg('Masukkan alamat email organisasi aktif yang valid.');
      return;
    }
    if (telepon.trim().length < 5) {
      setErrorMsg('Nomor telepon / WhatsApp aktif wajib diisi.');
      return;
    }
    if (password && password.length < 6) {
      setErrorMsg('Kata sandi minimal 6 karakter (atau kosongkan agar dibuat otomatis).');
      return;
    }

    setSubmitting(true);
    try {
      const res = await onSubmitPublicOrg({
        nama: nama.trim(),
        jenis,
        pangkalan: pangkalan.trim(),
        pembina: pembina.trim() || '-',
        ketua: ketua.trim() || undefined,
        email: email.trim().toLowerCase(),
        telepon: telepon.trim(),
        alamat: alamat.trim() || undefined,
        username: username.trim() || undefined,
        password: password || undefined,
        logo: logo || undefined,
      });

      if (!res.ok) {
        setErrorMsg(res.error || 'Gagal mendaftarkan organisasi baru.');
        return;
      }

      setResult(res);
    } finally {
      setSubmitting(false);
    }
  };

  if (result?.ok && result.organisasi) {
    const creds = result.credentials;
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
            key="org-register-success-card"
            initial={{ opacity: 0, scale: 0.92, y: 18 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ type: 'spring', stiffness: 320, damping: 26 }}
            role="dialog"
            aria-modal="true"
            className={`relative z-10 my-auto w-full max-w-[400px] overflow-hidden rounded-[20px] ${cardSurface}`}
          >
            <div
              className={`px-6 pt-7 pb-5 text-center ${
                isLight
                  ? 'bg-gradient-to-b from-emerald-50 to-white/40'
                  : 'bg-gradient-to-b from-[#0A2922]/70 to-transparent'
              }`}
            >
              <div className="w-16 h-16 mx-auto mb-3.5 rounded-full bg-emerald-500/15 flex items-center justify-center">
                <CheckCircle2 className="w-9 h-9 text-emerald-500" />
              </div>
              <h2 className="text-xl font-bold tracking-tight">Organisasi Terdaftar!</h2>
              <p className={`text-xs mt-1 ${isLight ? 'text-slate-600' : 'text-[#C8A6B1]'}`}>
                {result.organisasi.nama} ({result.organisasi.kode}) telah terdaftar dan akun Aplikasi Organisasi siap digunakan.
              </p>
            </div>

            <div className="px-6 pb-6 space-y-4">
              {creds && (
                <div
                  className={`rounded-[20px] p-4 space-y-3 ${
                    isLight ? 'bg-slate-100/85' : 'bg-white/[0.06]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-xs font-bold">
                      <KeyRound className="w-3.5 h-3.5 text-[#9b0923]" />
                      <span>Akun Aplikasi Organisasi</span>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        void handleCopy(
                          `Organisasi: ${result.organisasi?.nama}\nUsername: ${creds.username}\nPassword: ${creds.password}`,
                          'both'
                        )
                      }
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#9b0923] hover:underline cursor-pointer"
                    >
                      {copiedField === 'both' ? (
                        <Check className="w-3 h-3" />
                      ) : (
                        <Copy className="w-3 h-3" />
                      )}
                      <span>{copiedField === 'both' ? 'Disalin' : 'Salin Semua'}</span>
                    </button>
                  </div>

                  <div className="space-y-2 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className={isLight ? 'text-slate-500' : 'text-[#B894A1]'}>Username</span>
                      <button
                        type="button"
                        onClick={() => void handleCopy(creds.username, 'username')}
                        className="inline-flex items-center gap-1.5 font-mono font-bold cursor-pointer"
                      >
                        <span>{creds.username}</span>
                        {copiedField === 'username' ? (
                          <Check className="w-3 h-3 text-emerald-500" />
                        ) : (
                          <Copy className="w-3 h-3 opacity-60" />
                        )}
                      </button>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className={isLight ? 'text-slate-500' : 'text-[#B894A1]'}>Kata Sandi</span>
                      <button
                        type="button"
                        onClick={() => void handleCopy(creds.password, 'password')}
                        className="inline-flex items-center gap-1.5 font-mono font-bold cursor-pointer"
                      >
                        <span>{creds.password}</span>
                        {copiedField === 'password' ? (
                          <Check className="w-3 h-3 text-emerald-500" />
                        ) : (
                          <Copy className="w-3 h-3 opacity-60" />
                        )}
                      </button>
                    </div>
                  </div>
                </div>
              )}

              <div className="space-y-2">
                {onOpenOrgAppLogin && (
                  <button
                    type="button"
                    onClick={() => onOpenOrgAppLogin(creds?.username)}
                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#9b0923] hover:bg-[#800020] text-white text-sm font-semibold transition-colors cursor-pointer"
                  >
                    <LogIn className="w-4 h-4" />
                    <span>Masuk Aplikasi Organisasi</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={onExitToApp}
                  className={`w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                    isLight
                      ? 'bg-slate-200/80 hover:bg-slate-200 text-slate-800'
                      : 'bg-white/[0.08] hover:bg-white/[0.14] text-white'
                  }`}
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Kembali ke Halaman Masuk</span>
                </button>
              </div>
            </div>
          </motion.div>
        </AnimatePresence>
      </div>
    );
  }

  return (
    <div
      className={`font-sans relative min-h-screen w-full overflow-y-auto app-glass-canvas p-4 sm:p-6 ${
        isLight ? 'text-slate-900' : 'text-[#F8EEF1]'
      }`}
    >
      <div
        className="pointer-events-none fixed inset-0 z-0 overflow-hidden no-print"
        aria-hidden="true"
      >
        <div className="glass-orb glass-orb-1" />
        <div className="glass-orb glass-orb-2" />
        <div className="glass-orb glass-orb-3" />
      </div>

      <div className="relative z-10 max-w-2xl mx-auto space-y-5 pb-10">
        {/* Top Action Bar */}
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onExitToApp}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
              isLight
                ? 'bg-white/85 text-slate-800 hover:bg-white shadow-sm'
                : 'bg-[#1F0B12] text-[#DFC7CF] hover:text-white'
            }`}
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Kembali ke Masuk</span>
          </button>

          <button
            type="button"
            onClick={() => onToggleTheme(isLight ? 'dark' : 'light')}
            className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
              isLight
                ? 'bg-white/85 text-slate-700 hover:bg-white shadow-sm'
                : 'bg-[#1F0B12] text-[#DFC7CF] hover:text-white'
            }`}
          >
            {isLight ? <Moon className="w-3.5 h-3.5" /> : <Sun className="w-3.5 h-3.5" />}
            <span>{isLight ? 'Mode Gelap' : 'Mode Terang'}</span>
          </button>
        </div>

        {/* Hero Card */}
        <div className={`rounded-[20px] p-6 text-center space-y-2.5 ${cardSurface}`}>
          <div className="flex justify-center">
            <RamyaLogo alt="Logo Ramya" className="h-14 w-auto object-contain" />
          </div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight">
            Pendaftaran Organisasi Baru
          </h1>
          <p className={`text-xs max-w-md mx-auto ${isLight ? 'text-slate-600' : 'text-[#B894A1]'}`}>
            Daftarkan Ambalan, Racana, Saka, atau Unit Kegiatan Anda untuk mendapatkan akses portal Aplikasi Organisasi SIPRAM.
          </p>
        </div>

        {/* Form Card */}
        <form onSubmit={handleSubmit} className={`rounded-[20px] p-5 sm:p-6 space-y-5 ${cardSurface}`}>
          {errorMsg && (
            <div
              role="alert"
              className={`rounded-xl px-3.5 py-2.5 text-xs font-medium ${
                isLight
                  ? 'bg-rose-50 text-rose-800 border border-rose-200'
                  : 'bg-[#2E0A12] text-rose-200 border border-rose-700/50'
              }`}
            >
              {errorMsg}
            </div>
          )}

          {/* Identitas Organisasi */}
          <div className="space-y-4">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#9b0923]">
              <Building2 className="w-4 h-4" />
              <span>Identitas Organisasi</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className={labelCls}>
                  Nama Organisasi / Ambalan <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={nama}
                  onChange={(e) => setNama(e.target.value)}
                  placeholder="Contoh: Ambalan Diponegoro"
                  className={inputCls}
                />
              </div>

              <div>
                <label className={labelCls}>
                  Jenis Satuan <span className="text-rose-500">*</span>
                </label>
                <select
                  value={jenis}
                  onChange={(e) => setJenis(e.target.value as Organisasi['jenis'])}
                  className={inputCls}
                >
                  {ORG_JENIS_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className={labelCls}>
                Pangkalan / Sekolah / Perguruan Tinggi <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                value={pangkalan}
                onChange={(e) => setPangkalan(e.target.value)}
                placeholder="Contoh: SMAN 12 Garut"
                className={inputCls}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className={labelCls}>Nama Pembina</label>
                <input
                  type="text"
                  value={pembina}
                  onChange={(e) => setPembina(e.target.value)}
                  placeholder="Opsional"
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Nama Ketua / Pradana</label>
                <input
                  type="text"
                  value={ketua}
                  onChange={(e) => setKetua(e.target.value)}
                  placeholder="Opsional"
                  className={inputCls}
                />
              </div>
            </div>
          </div>

          <div className={`h-px ${isLight ? 'bg-slate-200/80' : 'bg-white/10'}`} />

          {/* Kontak & Sekretariat */}
          <div className="space-y-4">
            <div className="text-xs font-bold uppercase tracking-wider text-[#9b0923]">
              Kontak &amp; Akun Login
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className={labelCls}>
                  Email Aktif Organisasi <span className="text-rose-500">*</span>
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="ambalan@email.com"
                  className={inputCls}
                />
              </div>

              <div>
                <label className={labelCls}>
                  No. Telepon / WhatsApp <span className="text-rose-500">*</span>
                </label>
                <input
                  type="tel"
                  required
                  value={telepon}
                  onChange={(e) => setTelepon(e.target.value)}
                  placeholder="08xxxxxxxxxx"
                  className={inputCls}
                />
              </div>
            </div>

            <div>
              <label className={labelCls}>Alamat / Sekretariat</label>
              <input
                type="text"
                value={alamat}
                onChange={(e) => setAlamat(e.target.value)}
                placeholder="Alamat sanggar / pangkalan (opsional)"
                className={inputCls}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className={labelCls}>Username Login (Opsional)</label>
                <input
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="Otomatis jika dikosongkan"
                  className={inputCls}
                />
              </div>

              <div>
                <label className={labelCls}>Kata Sandi (Opsional)</label>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Min. 6 karakter / otomatis"
                  className={inputCls}
                />
              </div>
            </div>

            {/* Optional Logo Upload */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <div className="flex items-center gap-3">
                {logo ? (
                  <img
                    src={logo}
                    alt="Preview Logo"
                    className="w-11 h-11 rounded-xl object-cover shadow-sm"
                  />
                ) : (
                  <div
                    className={`w-11 h-11 rounded-xl flex items-center justify-center ${
                      isLight ? 'bg-slate-100 text-slate-400' : 'bg-white/[0.06] text-white/40'
                    }`}
                  >
                    <Building2 className="w-5 h-5" />
                  </div>
                )}
                <div>
                  <div className="text-xs font-semibold">Logo Organisasi (Opsional)</div>
                  <div className={`text-[11px] ${isLight ? 'text-slate-500' : 'text-[#9C7683]'}`}>
                    Format PNG/JPG/WebP
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2">
                {logo && (
                  <button
                    type="button"
                    onClick={() => setLogo('')}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-rose-500/10 text-rose-500 text-xs font-semibold cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Hapus</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => logoInputRef.current?.click()}
                  disabled={uploadingLogo}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer ${
                    isLight
                      ? 'bg-slate-100 hover:bg-slate-200 text-slate-800'
                      : 'bg-white/[0.08] hover:bg-white/[0.14] text-white'
                  }`}
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>{uploadingLogo ? 'Memproses...' : 'Pilih Logo'}</span>
                </button>
                <input
                  ref={logoInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleLogoUpload}
                  className="hidden"
                />
              </div>
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#9b0923] hover:bg-[#800020] disabled:opacity-60 text-white text-sm font-bold transition-colors cursor-pointer"
          >
            {submitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Mendaftarkan Organisasi...</span>
              </>
            ) : (
              <>
                <Building2 className="w-4 h-4" />
                <span>Daftar Organisasi Baru</span>
              </>
            )}
          </button>
        </form>
      </div>
    </div>
  );
};
