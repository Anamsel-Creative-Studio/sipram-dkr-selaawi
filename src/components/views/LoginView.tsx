import React, { useEffect, useState } from 'react';
import { signInWithEmailAndPassword } from 'firebase/auth';
import { motion } from 'motion/react';
import {
  AlertCircle,
  ArrowRight,
  Building2,
  CheckCircle2,
  Eye,
  EyeOff,
  Fingerprint,
  Lock,
  Moon,
  Shield,
  Smartphone,
  Sun,
  User,
  UserPlus,
  Users,
} from 'lucide-react';
import { auth, ALLOWED_UIDS } from '../../firebase';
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
  onOpenMemberApp?: () => void;
  onOpenOrgApp?: () => void;
  onOpenPublicForm?: () => void;
}

const ROLE_OPTIONS: Array<{
  id: LoginRole;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  heading: string;
  subtitle: string;
  identifierLabel: string;
  identifierPlaceholder: string;
  submitLabel: string;
  badgeText: string;
}> = [
  {
    id: 'admin',
    label: 'Admin',
    icon: Shield,
    heading: 'Masuk Dashboard Admin',
    subtitle: 'Gunakan akun Firebase Admin terdaftar untuk mengelola sistem.',
    identifierLabel: 'Email Admin',
    identifierPlaceholder: 'admin@domain.com',
    submitLabel: 'Masuk ke Dashboard',
    badgeText: 'Autentikasi Firebase Auth',
  },
  {
    id: 'organisasi',
    label: 'Organisasi',
    icon: Building2,
    heading: 'Masuk Aplikasi Organisasi',
    subtitle: 'Akses portal Ambalan/Organisasi untuk kelola berita & agenda.',
    identifierLabel: 'Username / Email Organisasi',
    identifierPlaceholder: 'ambalan.diponegoro atau email',
    submitLabel: 'Masuk Aplikasi Organisasi',
    badgeText: 'Akun Organisasi / Ambalan',
  },
  {
    id: 'anggota',
    label: 'Anggota',
    icon: Users,
    heading: 'Masuk Aplikasi Anggota',
    subtitle: 'Akses KTA digital, agenda, direktori, dan poin keaktifan.',
    identifierLabel: 'Username / Email / NTA Anggota',
    identifierPlaceholder: 'username, email, atau nomor NTA',
    submitLabel: 'Masuk Aplikasi Anggota',
    badgeText: 'Akun Terdaftar Anggota',
  },
];

const inputDarkClass =
  'w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-[#4E2231] bg-[#16070C] text-[#FAF2F5] placeholder:text-[#9C7683] text-sm focus:outline-none focus:border-[#9B1234] transition-colors';
const inputLightClass =
  'w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-slate-900 placeholder:text-slate-400 text-sm focus:outline-none focus:border-[#800020] transition-colors';

export const LoginView: React.FC<LoginViewProps> = ({
  namaGugusDepan,
  themeMode,
  initialRole = 'admin',
  onToggleTheme,
  onAuthenticated,
  onMemberAuthenticated,
  onOrgAuthenticated,
  onOpenMemberApp,
  onOpenOrgApp,
  onOpenPublicForm,
}) => {
  const [selectedRole, setSelectedRole] = useState<LoginRole>(initialRole);
  const [biometricPref, setBiometricPref] = useState<BiometricPreference | null>(() =>
    loadBiometricPreference()
  );

  // Login state
  const [identifier, setIdentifier] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [failedAttempts, setFailedAttempts] = useState(0);

  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [biometricLoading, setBiometricLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [infoMsg, setInfoMsg] = useState('');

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
    if (!cleanIdentifier || !loginPassword) {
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
        const userCredential = await signInWithEmailAndPassword(auth, cleanIdentifier, loginPassword);
        const firebaseUser = userCredential.user;

        // Whitelist check for allowed UIDs (automatically allow admin.dkrselaawi@gmail.com)
        const isOwnerEmail = firebaseUser.email?.toLowerCase() === 'admin.dkrselaawi@gmail.com';
        if (
          !isOwnerEmail &&
          ALLOWED_UIDS.length > 0 &&
          !ALLOWED_UIDS.includes('UID_ORANG_1') &&
          !ALLOWED_UIDS.includes(firebaseUser.uid)
        ) {
          console.warn('LoginView: signOut triggered - technical reason: uid_not_allowed', {
            uid: firebaseUser.uid,
            emailDomain: firebaseUser.email?.split('@')[1],
          });
          await auth.signOut();
          setErrorMsg('Akses ditolak: Akun Anda tidak terdaftar dalam whitelist admin yang diizinkan.');
          setSubmitting(false);
          return;
        }

        setFailedAttempts(0);
        const token = await firebaseUser.getIdToken();
        const sessionUser: AuthSession = {
          id: firebaseUser.uid,
          token,
          username: firebaseUser.displayName || firebaseUser.email || cleanIdentifier,
          email: firebaseUser.email || cleanIdentifier,
          role: 'Admin Utama',
          accountType: 'admin_utama',
          permissions: { canCreate: true, canEdit: true, canDelete: true },
          allowedMenus: resolveAllowedMenus('admin_utama', undefined),
        };

        onAuthenticated(sessionUser);
        return;
      }

      // Login Organisasi / Anggota via /api/auth/member-login
      const res = await fetch('/api/auth/member-login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          identifier: cleanIdentifier,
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
        } else {
          onOpenOrgApp?.();
        }
        return;
      }

      if (onMemberAuthenticated) {
        onMemberAuthenticated(sessionPayload);
      } else {
        onOpenMemberApp?.();
      }
    } catch (err: any) {
      const nextAttempts = failedAttempts + 1;
      setFailedAttempts(nextAttempts);
      const code = err?.code || '';
      let msg = 'Gagal masuk. Periksa kembali kredensial Anda.';
      if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found') {
        msg = 'Email atau kata sandi salah. Silakan coba lagi.';
      } else if (code === 'auth/too-many-requests') {
        msg = 'Terlalu banyak percobaan masuk yang gagal. Silakan coba beberapa saat lagi.';
      } else if (code === 'auth/invalid-email') {
        msg = 'Format alamat email tidak valid.';
      } else if (err?.message) {
        msg = err.message;
      }
      setErrorMsg(msg);
    } finally {
      setSubmitting(false);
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
      className={`relative min-h-screen w-full overflow-y-auto app-glass-canvas flex flex-col justify-between p-4 sm:p-6 ${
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
          className={`rounded-3xl border p-6 sm:p-7 space-y-5 backdrop-blur-2xl shadow-xl ${
            isLight
              ? 'bg-white/95 border-slate-200/90 text-slate-900'
              : 'bg-[#1F0B12]/95 border-[#3D1A26] text-[#F8EEF1]'
          }`}
        >
          {/* Brand Header with solid crisp white logo tile */}
          <div className="flex flex-col items-center text-center space-y-3">
            <div className="w-16 h-16 rounded-2xl bg-white border border-slate-200/90 shadow-md flex items-center justify-center p-2">
              <RamyaLogo
                alt="Logo Ramya Ratgata Selaawi"
                className="w-full h-full object-contain"
              />
            </div>
            <div>
              <h1
                className={`text-2xl font-extrabold tracking-tight ${
                  isLight ? 'text-slate-900' : 'text-white'
                }`}
              >
                SIPRAM
              </h1>
              <p className={`text-xs mt-1 ${isLight ? 'text-slate-500' : 'text-[#B894A1]'}`}>
                Sistem Informasi Manajemen & Portal Satu Pintu
              </p>
              <p
                className={`text-[11px] font-semibold mt-0.5 ${
                  isLight ? 'text-[#800020]' : 'text-rose-300'
                }`}
              >
                {namaGugusDepan}
              </p>
            </div>
          </div>

          {/* 3-Role Single-Door Switcher */}
          <div
            role="tablist"
            aria-label="Pilih peran masuk"
            className={`grid grid-cols-3 gap-1 p-1 rounded-2xl border ${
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
                      ? 'text-white'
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
                  <Icon className="relative z-10 w-3.5 h-3.5 shrink-0" />
                  <span className="relative z-10 truncate">{role.label}</span>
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
              <div className="space-y-1">
                <h2
                  className={`text-base font-bold ${isLight ? 'text-slate-900' : 'text-white'}`}
                >
                  {activeRoleMeta.heading}
                </h2>
                <p className={`text-xs ${isLight ? 'text-slate-500' : 'text-[#B894A1]'}`}>
                  {activeRoleMeta.subtitle}
                </p>
              </div>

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
                disabled={submitting || biometricLoading}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#800020] to-[#4C0519] hover:from-[#9B1234] hover:to-[#630922] disabled:opacity-60 text-white text-sm font-bold transition-all shadow-sm cursor-pointer"
              >
                <span>{submitting ? 'Memverifikasi...' : activeRoleMeta.submitLabel}</span>
                {!submitting && <ArrowRight className="w-4 h-4" />}
              </button>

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

              <div className="flex items-center justify-between gap-2 text-[11px] pt-0.5">
                <span className={isLight ? 'text-slate-400' : 'text-[#9C7683]'}>
                  Portal Satu Pintu SIPRAM
                </span>
                <span
                  className={`inline-flex items-center gap-1 ${
                    isLight ? 'text-slate-500' : 'text-[#B894A1]'
                  }`}
                >
                  <Shield className={`w-3 h-3 shrink-0 ${isLight ? 'text-[#800020]' : 'text-rose-300'}`} />
                  <span>{activeRoleMeta.badgeText}</span>
                </span>
              </div>
            </form>
          </div>

          {(onOpenPublicForm || onOpenMemberApp || onOpenOrgApp) && (
            <div
              className={`border-t pt-4 space-y-2 ${
                isLight ? 'border-slate-200' : 'border-[#331520]'
              }`}
            >
              {onOpenPublicForm && (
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
                  <span>Daftar Anggota Baru (Formulir Terbuka Tanpa Login)</span>
                </button>
              )}

              {(onOpenMemberApp || onOpenOrgApp) && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {onOpenOrgApp && (
                    <button
                      type="button"
                      onClick={onOpenOrgApp}
                      className={`inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border text-[11px] font-semibold transition-colors cursor-pointer ${
                        isLight
                          ? 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                          : 'bg-[#16070C] border-[#4E2231] hover:border-[#6A2D41] text-[#FAF2F5]'
                      }`}
                    >
                      <Building2 className={`w-3.5 h-3.5 shrink-0 ${isLight ? 'text-[#800020]' : 'text-rose-300'}`} />
                      <span>Portal Organisasi</span>
                    </button>
                  )}
                  {onOpenMemberApp && (
                    <button
                      type="button"
                      onClick={onOpenMemberApp}
                      className={`inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border text-[11px] font-semibold transition-colors cursor-pointer ${
                        isLight
                          ? 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                          : 'bg-[#16070C] border-[#4E2231] hover:border-[#6A2D41] text-[#FAF2F5]'
                      }`}
                    >
                      <Smartphone className={`w-3.5 h-3.5 shrink-0 ${isLight ? 'text-[#800020]' : 'text-rose-300'}`} />
                      <span>Portal Anggota</span>
                    </button>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      <footer
        className={`relative z-10 text-center text-[11px] pb-2 ${
          isLight ? 'text-slate-500' : 'text-[#9C7683]'
        }`}
      >
        © 2026 Anamsel Creative Studio. All rights reserved.
      </footer>
    </div>
  );
};
