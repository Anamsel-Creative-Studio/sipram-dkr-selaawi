import React, { useEffect, useState } from 'react';
import { signInWithEmailAndPassword } from 'firebase/auth';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertCircle,
  ArrowRight,
  Building2,
  CheckCircle2,
  Eye,
  EyeOff,
  Fingerprint,
  Globe,
  Lock,
  Moon,
  QrCode,
  Shield,
  Sun,
  User,
  UserPlus,
  Users,
} from 'lucide-react';
import { auth, ALLOWED_UIDS, isFirebaseConfigured } from '../../firebase';
import {
  AccountType,
  ManagedMenuId,
  MemberAccountProfile,
  UserPermissions,
} from '../../types/sipramuka';
import { resolveAllowedMenus } from '../../utils/accessControl';
import {
  BiometricPreference,
  loadBiometricPreference,
  verifyBiometricServerLogin,
} from '../../utils/biometricAuth';
import { RamyaLogo } from '../RamyaLogo';

export type LoginRole = 'admin' | 'organisasi' | 'anggota';

export interface AuthSession {
  id?: string;
  token: string;
  username: string;
  email: string;
  role: string;
  accountType: AccountType;
  permissions: UserPermissions;
  allowedMenus: ManagedMenuId[];
  isEnvAdmin?: boolean;
}

interface LoginViewProps {
  namaGugusDepan: string;
  themeMode: 'dark' | 'light';
  initialRole?: LoginRole;
  initialIdentifier?: string;
  onToggleTheme: (mode: 'dark' | 'light') => void;
  onAuthenticated: (session: AuthSession) => void;
  onMemberAuthenticated?: (session: {
    token: string;
    username: string;
    memberProfile: MemberAccountProfile;
  }) => void;
  onOrgAuthenticated?: (session: {
    token: string;
    username: string;
    memberProfile: MemberAccountProfile;
  }) => void;
  onOpenPublicForm?: () => void;
  onOpenOrgPublicForm?: () => void;
  onOpenVerifyDoc?: () => void;
  onOpenPublicWebsite?: () => void;
}

const ROLE_OPTIONS: Array<{
  id: LoginRole;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  identifierLabel: string;
  identifierPlaceholder: string;
  submitLabel: string;
}> = [
  {
    id: 'admin',
    label: 'Admin',
    icon: Shield,
    identifierLabel: 'Username / Email Admin',
    identifierPlaceholder: 'admin (atau email)',
    submitLabel: 'Masuk ke Dashboard',
  },
  {
    id: 'organisasi',
    label: 'Organisasi',
    icon: Building2,
    identifierLabel: 'Username / Email Organisasi',
    identifierPlaceholder: 'ambalan.diponegoro atau email',
    submitLabel: 'Masuk Aplikasi Organisasi',
  },
  {
    id: 'anggota',
    label: 'Anggota',
    icon: Users,
    identifierLabel: 'Username / Email / NTA Anggota',
    identifierPlaceholder: 'username, email, atau nomor NTA',
    submitLabel: 'Masuk Aplikasi Anggota',
  },
];

const inputDarkClass =
  'w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-[#4E2231] bg-[#16070C] text-[#FAF2F5] placeholder:text-[#9C7683] text-sm focus:outline-none focus:border-[#9B1234] transition-colors';
const inputLightClass =
  'w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-slate-900 placeholder:text-slate-400 text-sm focus:outline-none focus:border-[#800020] transition-colors';

export const LoginView: React.FC<LoginViewProps> = ({
  namaGugusDepan: _namaGugusDepan,
  themeMode,
  initialRole = 'admin',
  initialIdentifier = '',
  onToggleTheme,
  onAuthenticated,
  onMemberAuthenticated,
  onOrgAuthenticated,
  onOpenPublicForm,
  onOpenOrgPublicForm,
  onOpenVerifyDoc,
  onOpenPublicWebsite,
}) => {
  const [selectedRole, setSelectedRole] = useState<LoginRole>(initialRole);
  const [biometricPref, setBiometricPref] = useState<BiometricPreference | null>(() =>
    loadBiometricPreference()
  );

  // Login state
  const [identifier, setIdentifier] = useState(initialIdentifier);
  const [loginPassword, setLoginPassword] = useState('');
  const [failedAttempts, setFailedAttempts] = useState(0);

  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [resetLoading, setResetLoading] = useState(false);
  const [biometricLoading, setBiometricLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [infoMsg, setInfoMsg] = useState(() =>
    initialIdentifier
      ? 'Username Anda sudah diisi otomatis. Masukkan kata sandi akun Anda untuk masuk.'
      : ''
  );

  useEffect(() => {
    setSelectedRole(initialRole);
  }, [initialRole]);

  useEffect(() => {
    if (initialIdentifier) {
      setIdentifier(initialIdentifier.trim().toLowerCase());
      setInfoMsg(
        'Username/email Anda sudah diisi otomatis. Masukkan kata sandi akun Anda untuk masuk.'
      );
    }
  }, [initialIdentifier]);

  const handleSelectRole = (role: LoginRole) => {
    setSelectedRole(role);
    setErrorMsg('');
    setInfoMsg('');
    setShowPassword(false);
  };

  useEffect(() => {
    setBiometricPref(loadBiometricPreference());
  }, []);

  // Hapus parameter query atau data storage terkait alasan logout saat halaman login dibuka
  useEffect(() => {
    if (typeof window !== 'undefined') {
      try {
        const url = new URL(window.location.href);
        const paramsToRemove = ['logout_reason', 'reason', 'error', 'pesan'];
        let changed = false;
        paramsToRemove.forEach((p) => {
          if (url.searchParams.has(p)) {
            url.searchParams.delete(p);
            changed = true;
          }
        });
        if (changed) {
          window.history.replaceState({}, '', url.pathname + (url.search ? url.search : ''));
        }
        localStorage.removeItem('sipramuka_logout_reason');
        sessionStorage.removeItem('sipramuka_logout_reason');
      } catch {
        // Abaikan error pembatasan storage
      }
    }
  }, []);

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setInfoMsg('');

    const cleanIdentifier = identifier.trim();
    const normalizedIdentifier = cleanIdentifier.toLowerCase();

    if (!normalizedIdentifier || !loginPassword) {
      setErrorMsg(
        selectedRole === 'admin'
          ? 'Email dan kata sandi wajib diisi.'
          : 'Username / email dan kata sandi wajib diisi.'
      );
      return;
    }

    setSubmitting(true);
    try {
      if (selectedRole === 'admin') {
        const res = await fetch('/api/admin-login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: normalizedIdentifier, password: loginPassword }),
        });
        const json = (await res.json().catch(() => ({}))) as {
          ok?: boolean;
          error?: string;
          token?: string;
          username?: string;
          email?: string;
        };

        if (!res.ok || !json.ok || !json.token) {
          setFailedAttempts((prev) => prev + 1);
          setErrorMsg(json.error || 'Email atau kata sandi admin tidak sesuai.');
          setSubmitting(false);
          return;
        }

        setFailedAttempts(0);
        try {
          localStorage.setItem('sipramuka_portal_mode', 'admin');
          localStorage.setItem('sipramuka_admin_logged_in', 'true');
          localStorage.setItem('sipramuka_admin_user', json.username || normalizedIdentifier);
        } catch {
          // Ignore storage errors
        }

        const sessionUser: AuthSession = {
          id: 'env-admin',
          token: json.token,
          username: json.username || normalizedIdentifier,
          email: json.email || normalizedIdentifier,
          role: 'Admin Utama',
          accountType: 'admin_utama',
          permissions: { canCreate: true, canEdit: true, canDelete: true },
          allowedMenus: resolveAllowedMenus('admin_utama', undefined),
          isEnvAdmin: true,
        };

        onAuthenticated(sessionUser);
        return;
      }

      // Login Organisasi / Anggota via /api/auth/member-login (email selalu di-trim & huruf kecil)
      const res = await fetch('/api/auth/member-login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          identifier: normalizedIdentifier,
          password: loginPassword,
        }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
        token?: string;
        username?: string;
        memberProfile?: MemberAccountProfile;
      };

      if (!res.ok || !json.ok || !json.token || !json.memberProfile) {
        setFailedAttempts((prev) => prev + 1);
        setErrorMsg(json.error || 'Username/email atau kata sandi tidak sesuai.');
        return;
      }

      setFailedAttempts(0);
      const sessionPayload = {
        token: json.token,
        username: json.username || json.memberProfile.username || cleanIdentifier,
        memberProfile: json.memberProfile,
      };

      if (selectedRole === 'organisasi') {
        if (json.memberProfile.accountRole !== 'ambalan') {
          setInfoMsg(
            'Akun ini terdaftar sebagai Anggota. Anda tetap diarahkan ke Aplikasi Organisasi atau dapat beralih ke tab Anggota.'
          );
        }
        if (onOrgAuthenticated) {
          onOrgAuthenticated(sessionPayload);
        }
        return;
      }

      if (onMemberAuthenticated) {
        onMemberAuthenticated(sessionPayload);
      }
      return;
    } catch (err: any) {
      const code = err?.code || '';
      const nextAttempts = failedAttempts + 1;
      setFailedAttempts(nextAttempts);
      let msg = 'Gagal masuk. Periksa kembali kredensial Anda.';
      if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found' || code === 'auth/operation-not-allowed') {
        msg = 'Email atau kata sandi salah (atau penyedia Email/Password belum diaktifkan di konsol Firebase).';
      } else if (code === 'auth/too-many-requests') {
        msg = 'Terlalu banyak percobaan masuk yang gagal. Silakan coba beberapa saat lagi.';
      } else if (code === 'auth/invalid-email') {
        msg = 'Format alamat email tidak valid.';
      } else if (code === 'auth/invalid-api-key') {
        msg = 'Kunci API Firebase tidak valid. Periksa konfigurasi VITE_FIREBASE_API_KEY.';
      } else if (err?.message) {
        msg = err.message;
      }
      const activeProjId = auth?.app?.options?.projectId || 'unknown';
      setErrorMsg(`${msg} (Project ID: ${activeProjId})`);
    } finally {
      setSubmitting(false);
    }
  };

  const handleRequestMemberAccessReset = async () => {
    setErrorMsg('');
    setInfoMsg('');
    const cleanEmail = identifier.trim().toLowerCase();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(cleanEmail)) {
      setErrorMsg('Masukkan alamat email terdaftar Anda pada kolom di atas, lalu klik kirim ulang.');
      return;
    }

    setResetLoading(true);
    try {
      const res = await fetch('/api/member-access', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'request-reset',
          email: cleanEmail,
          appOrigin: typeof window !== 'undefined' ? window.location.origin : '',
        }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        message?: string;
        error?: string;
      };
      if (!res.ok || !json.ok) {
        setErrorMsg(json.error || 'Gagal mengirim ulang akses akun ke email Anda.');
        return;
      }
      setIdentifier(cleanEmail);
      setInfoMsg(
        json.message ||
          'Jika email terdaftar sebagai anggota aktif, password sementara baru telah dikirim ke email Anda.'
      );
    } catch {
      setErrorMsg('Gagal terhubung ke server untuk mengirim ulang akses akun.');
    } finally {
      setResetLoading(false);
    }
  };

  const handleBiometricQuickLogin = async () => {
    if (!biometricPref) return;
    setErrorMsg('');
    setInfoMsg('');
    setBiometricLoading(true);
    try {
      const res = await verifyBiometricServerLogin(biometricPref);
      if (!res.ok || !res.token || !res.user) {
        setErrorMsg(res.message || 'Verifikasi biometrik gagal. Silakan masuk dengan kata sandi.');
        return;
      }
      const memberProfile = res.user as unknown as MemberAccountProfile;
      const sessionPayload = {
        token: res.token,
        username: memberProfile.username || biometricPref.username || biometricPref.identifier,
        memberProfile,
      };
      if (selectedRole === 'organisasi' && onOrgAuthenticated) {
        onOrgAuthenticated(sessionPayload);
      } else if (onMemberAuthenticated) {
        onMemberAuthenticated(sessionPayload);
      }
    } catch {
      setErrorMsg('Gagal memverifikasi Sidik Jari / Face ID.');
    } finally {
      setBiometricLoading(false);
    }
  };

  const isLight = themeMode === 'light';
  const activeRoleMeta = ROLE_OPTIONS.find((r) => r.id === selectedRole) || ROLE_OPTIONS[0];
  const inputClass = isLight ? inputLightClass : inputDarkClass;
  const canBiometricLogin =
    selectedRole !== 'admin' &&
    Boolean(biometricPref?.enabled && biometricPref.mode === 'webauthn' && biometricPref.credentialId);

  return (
    <div
      className={`font-sans relative min-h-screen w-full overflow-y-auto app-glass-canvas flex flex-col justify-between p-4 sm:p-6 ${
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

      <div className="relative z-10 flex justify-end max-w-6xl w-full mx-auto">
        <button
          type="button"
          onClick={() => onToggleTheme(isLight ? 'dark' : 'light')}
          className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border text-xs font-semibold transition-colors cursor-pointer ${
            isLight
              ? 'bg-white/90 border-slate-200 text-slate-700 hover:bg-white shadow-sm'
              : 'bg-[#1F0B12] border-[#3D1A26] hover:border-[#5E283B] text-[#DFC7CF] hover:text-white'
          }`}
        >
          {isLight ? <Moon className="w-3.5 h-3.5" /> : <Sun className="w-3.5 h-3.5" />}
          <span>{isLight ? 'Mode Gelap' : 'Mode Terang'}</span>
        </button>
      </div>

      <div className="relative z-10 w-full max-w-md mx-auto my-6 sm:my-8">
        <div
          style={{
            backdropFilter: 'blur(26px) saturate(165%)',
            WebkitBackdropFilter: 'blur(26px) saturate(165%)',
          }}
          className={`rounded-[20px] p-6 sm:p-7 space-y-5 backdrop-blur-2xl transition-colors ${
            isLight
              ? 'bg-white/70 text-slate-900 shadow-[0_20px_48px_-14px_rgba(15,23,42,0.14)]'
              : 'bg-[#180B10]/65 text-[#F8EEF1] shadow-[0_24px_52px_-14px_rgba(0,0,0,0.62)]'
          }`}
        >
          {/* Brand Header (borderless transparent logo) */}
          <div className="flex flex-col items-center text-center space-y-3">
            <div className="flex items-center justify-center">
              <RamyaLogo
                alt="Logo Ramya Ratgata Selaawi"
                className="h-16 w-auto object-contain"
              />
            </div>
            <div>
              <h1
                className={`text-2xl font-extrabold tracking-tight ${
                  isLight ? 'text-slate-900' : 'text-white'
                }`}
              >
                Masuk ke <span className="font-sipram-brand">SIPRAM</span>
              </h1>
              <p className={`text-xs mt-1 ${isLight ? 'text-slate-500' : 'text-[#B894A1]'}`}>
                Gunakan username/email dan password Anda.
              </p>
            </div>
          </div>

          {/* 3-Role Single-Door Switcher */}
          <div
            role="tablist"
            aria-label="Pilih peran masuk"
            className={`grid grid-cols-3 gap-1 p-1 rounded-[20px] border ${
              isLight
                ? 'bg-slate-100 border-slate-200'
                : 'bg-[#14050A] border-[#3A1723]'
            }`}
          >
            {ROLE_OPTIONS.map((role) => {
              const Icon = role.icon;
              const active = selectedRole === role.id;
              return (
                <button
                  key={role.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => handleSelectRole(role.id)}
                  className={`relative flex items-center justify-center gap-1.5 py-2.5 px-2 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                    active
                      ? '!text-white'
                      : isLight
                        ? 'text-slate-600 hover:text-slate-900'
                        : 'text-[#B894A1] hover:text-white'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="login-role-pill"
                      transition={{ type: 'spring', stiffness: 460, damping: 32 }}
                      className="pointer-events-none absolute inset-0 rounded-xl bg-gradient-to-r from-[#800020] to-[#4C0519] shadow-sm"
                    />
                  )}
                  <Icon
                    className={`relative z-10 w-3.5 h-3.5 shrink-0 transition-colors ${
                      active ? '!text-white' : ''
                    }`}
                  />
                  <span
                    className={`relative z-10 truncate transition-colors ${
                      active ? '!text-white' : ''
                    }`}
                  >
                    {role.label}
                  </span>
                </button>
              );
            })}
          </div>

          <div
            className={`border-t pt-4 space-y-4 ${
              isLight ? 'border-slate-200' : 'border-[#331520]'
            }`}
          >
            {errorMsg && (
              <div
                role="alert"
                className={`rounded-xl border px-3.5 py-2.5 flex items-start gap-2.5 text-xs ${
                  isLight
                    ? 'border-rose-200 bg-rose-50 text-rose-800'
                    : 'border-rose-700/50 bg-[#2E0A12] text-rose-200'
                }`}
              >
                <AlertCircle className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
            )}

            {infoMsg && (
              <div
                role="status"
                className={`rounded-xl border px-3.5 py-2.5 flex items-start gap-2.5 text-xs ${
                  isLight
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                    : 'border-emerald-600/40 bg-emerald-950/35 text-emerald-200'
                }`}
              >
                <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                <span>{infoMsg}</span>
              </div>
            )}

            <form onSubmit={handleLoginSubmit} className="space-y-4">

              <div className="space-y-1.5">
                <label
                  htmlFor="login-identifier"
                  className={`block text-xs font-semibold ${
                    isLight ? 'text-slate-700' : 'text-[#E5CDD5]'
                  }`}
                >
                  {activeRoleMeta.identifierLabel}
                </label>
                <div className="relative">
                  <User
                    className={`w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 ${
                      isLight ? 'text-slate-400' : 'text-[#9C7683]'
                    }`}
                  />
                  <input
                    id="login-identifier"
                    type={selectedRole === 'admin' ? 'email' : 'text'}
                    autoComplete={selectedRole === 'admin' ? 'email' : 'username'}
                    required
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    placeholder={activeRoleMeta.identifierPlaceholder}
                    className={inputClass}
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="login-password"
                  className={`block text-xs font-semibold ${
                    isLight ? 'text-slate-700' : 'text-[#E5CDD5]'
                  }`}
                >
                  Kata Sandi
                </label>
                <div className="relative">
                  <Lock
                    className={`w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 ${
                      isLight ? 'text-slate-400' : 'text-[#9C7683]'
                    }`}
                  />
                  <input
                    id="login-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    required
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    placeholder="Masukkan kata sandi"
                    className={`${inputClass} pr-10`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className={`absolute right-3 top-1/2 -translate-y-1/2 transition-colors cursor-pointer ${
                      isLight
                        ? 'text-slate-400 hover:text-slate-700'
                        : 'text-[#9C7683] hover:text-white'
                    }`}
                    aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Lihat kata sandi'}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting || biometricLoading || resetLoading}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#800020] to-[#4C0519] hover:from-[#9B1234] hover:to-[#630922] disabled:opacity-60 text-white text-sm font-bold transition-all shadow-sm cursor-pointer"
              >
                <span>{submitting ? 'Memverifikasi...' : activeRoleMeta.submitLabel}</span>
                {!submitting && <ArrowRight className="w-4 h-4" />}
              </button>

              {selectedRole === 'anggota' && (
                <div className="text-center">
                  <button
                    type="button"
                    disabled={resetLoading || submitting}
                    onClick={() => void handleRequestMemberAccessReset()}
                    className={`text-xs font-medium underline-offset-2 hover:underline transition-colors cursor-pointer disabled:opacity-60 ${
                      isLight ? 'text-slate-600 hover:text-[#800020]' : 'text-[#DFC7CF] hover:text-white'
                    }`}
                  >
                    {resetLoading
                      ? 'Mengirim password sementara ke email...'
                      : 'Lupa password? Kirim ulang akses ke email'}
                  </button>
                </div>
              )}

              {canBiometricLogin && (
                <button
                  type="button"
                  disabled={biometricLoading || submitting}
                  onClick={() => void handleBiometricQuickLogin()}
                  className={`w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border text-xs font-bold transition-all cursor-pointer disabled:opacity-60 ${
                    isLight
                      ? 'bg-rose-50 border-rose-200 text-[#800020] hover:bg-rose-100'
                      : 'bg-[#2C0E18] border-[#612338] text-rose-200 hover:border-rose-400/60'
                  }`}
                >
                  <Fingerprint className="w-4 h-4 shrink-0" />
                  <span>
                    {biometricLoading
                      ? 'Memindai biometrik...'
                      : `Masuk Cepat dengan ${biometricPref?.deviceLabel ? 'Sidik Jari / Face ID' : 'Biometrik'}`}
                  </span>
                </button>
              )}

            </form>
          </div>

          <AnimatePresence mode="wait" initial={false}>
            {selectedRole === 'anggota' && onOpenPublicForm && (
              <motion.div
                key="cta-anggota"
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.18 }}
                className={`border-t pt-4 space-y-2 ${
                  isLight ? 'border-slate-200' : 'border-[#331520]'
                }`}
              >
                <button
                  type="button"
                  onClick={onOpenPublicForm}
                  className={`w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border text-xs font-semibold transition-all cursor-pointer ${
                    isLight
                      ? 'bg-rose-50 border-rose-200 text-[#800020] hover:bg-rose-100'
                      : 'bg-gradient-to-r from-[#800020]/45 to-[#4C0519]/45 border-[#800020]/45 hover:border-rose-400 text-white'
                  }`}
                >
                  <UserPlus className="w-4 h-4 shrink-0" />
                  <span>Daftar Anggota Baru</span>
                </button>
              </motion.div>
            )}

            {selectedRole === 'organisasi' && onOpenOrgPublicForm && (
              <motion.div
                key="cta-organisasi"
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.18 }}
                className={`border-t pt-4 space-y-2 ${
                  isLight ? 'border-slate-200' : 'border-[#331520]'
                }`}
              >
                <button
                  type="button"
                  onClick={onOpenOrgPublicForm}
                  className={`w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border text-xs font-semibold transition-all cursor-pointer ${
                    isLight
                      ? 'bg-rose-50 border-rose-200 text-[#800020] hover:bg-rose-100'
                      : 'bg-gradient-to-r from-[#800020]/45 to-[#4C0519]/45 border-[#800020]/45 hover:border-rose-400 text-white'
                  }`}
                >
                  <Building2 className="w-4 h-4 shrink-0" />
                  <span>Daftar Organisasi Baru</span>
                </button>
              </motion.div>
            )}
          </AnimatePresence>

          {(onOpenVerifyDoc || onOpenPublicWebsite) && (
            <div
              className={`border-t pt-3.5 grid grid-cols-1 ${
                onOpenVerifyDoc && onOpenPublicWebsite ? 'sm:grid-cols-2' : ''
              } gap-2 ${isLight ? 'border-slate-200' : 'border-[#331520]'}`}
            >
              {onOpenPublicWebsite && (
                <button
                  type="button"
                  onClick={onOpenPublicWebsite}
                  className={`inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-medium transition-colors cursor-pointer ${
                    isLight
                      ? 'border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700'
                      : 'border-[#3D1A26] bg-[#16070C] hover:bg-[#2C101A] text-[#DFC7CF] hover:text-white'
                  }`}
                >
                  <Globe className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                  <span>Website Publik</span>
                </button>
              )}
              {onOpenVerifyDoc && (
                <button
                  type="button"
                  onClick={onOpenVerifyDoc}
                  className={`inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-medium transition-colors cursor-pointer ${
                    isLight
                      ? 'border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700'
                      : 'border-[#3D1A26] bg-[#16070C] hover:bg-[#2C101A] text-[#DFC7CF] hover:text-white'
                  }`}
                >
                  <QrCode className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  <span>Cek Keaslian Dokumen</span>
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      <footer
        className={`relative z-10 text-center text-[11px] pb-2 space-y-0.5 ${
          isLight ? 'text-slate-500' : 'text-[#9C7683]'
        }`}
      >
        <div>©2026 <span className="font-sipram-brand">SIPRAM</span> DKR Selaawi, All Right Reserved</div>
        <div className="text-[10.5px] opacity-85">Developed by Anamsel Creative Studio</div>
      </footer>
    </div>
  );
};
