import React, { useEffect, useState } from 'react';
import { signInWithEmailAndPassword } from 'firebase/auth';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  Lock,
  Mail,
  Moon,
  Shield,
  Smartphone,
  Sun,
  User,
  UserPlus,
} from 'lucide-react';
import { auth, ALLOWED_UIDS } from '../../firebase';
import { AccountType, ManagedMenuId, MemberAccountProfile, UserPermissions } from '../../types/sipramuka';
import { normalizeAccountType, resolveAllowedMenus } from '../../utils/accessControl';
import { RamyaLogo } from '../RamyaLogo';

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
  onToggleTheme: (mode: 'dark' | 'light') => void;
  onAuthenticated: (session: AuthSession) => void;
  onMemberAuthenticated?: (session: {
    token: string;
    username: string;
    memberProfile: MemberAccountProfile;
  }) => void;
  onOpenMemberApp?: () => void;
  onOpenPublicForm?: () => void;
}

type AuthMode = 'login' | 'forgot';

const inputClass =
  'w-full pl-10 pr-3.5 py-2.5 rounded-lg border border-[#4E2231] bg-[#16070C] text-[#FAF2F5] placeholder:text-[#9C7683] text-sm focus:outline-none focus:border-[#800020] transition-colors';

export const LoginView: React.FC<LoginViewProps> = ({
  namaGugusDepan,
  themeMode,
  onToggleTheme,
  onAuthenticated,
  onOpenMemberApp,
  onOpenPublicForm,
}) => {
  const [statusLoading, setStatusLoading] = useState(false);
  const [authMode, setAuthMode] = useState<AuthMode>('login');

  // Login state
  const [identifier, setIdentifier] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [failedAttempts, setFailedAttempts] = useState(0);

  // Forgot password state
  const [forgotIdentifier, setForgotIdentifier] = useState('');
  const [forgotStep, setForgotStep] = useState<'request' | 'verify'>('request');
  const [forgotOtp, setForgotOtp] = useState('');
  const [forgotNewPassword, setForgotNewPassword] = useState('');

  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [infoMsg, setInfoMsg] = useState('');

  const switchMode = (mode: AuthMode) => {
    setAuthMode(mode);
    setErrorMsg('');
    setInfoMsg('');
    if (mode === 'forgot') {
      setForgotStep('request');
      if (identifier.trim()) {
        setForgotIdentifier(identifier.trim());
      }
    }
  };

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
      setErrorMsg('Email dan kata sandi wajib diisi.');
      return;
    }

    setSubmitting(true);
    try {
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
    } catch (err: any) {
      const nextAttempts = failedAttempts + 1;
      setFailedAttempts(nextAttempts);
      const code = err?.code || '';
      let msg = 'Gagal masuk. Periksa kembali email dan kata sandi Anda.';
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

  const isLight = themeMode === 'light';

  return (
    <div className="relative min-h-screen w-full overflow-y-auto app-glass-canvas text-[#F8EEF1] flex flex-col justify-between p-4 sm:p-6">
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
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#1F0B12] border border-[#3D1A26] hover:border-[#5E283B] text-xs font-medium text-[#DFC7CF] hover:text-white transition-colors"
        >
          {isLight ? <Moon className="w-3.5 h-3.5" /> : <Sun className="w-3.5 h-3.5" />}
          <span>{isLight ? 'Mode Gelap' : 'Mode Terang'}</span>
        </button>
      </div>

      <div className="relative z-10 w-full max-w-md mx-auto my-8">
        <div className="bg-[#1F0B12] rounded-3xl border border-[#3D1A26] p-6 sm:p-8 space-y-6 backdrop-blur-2xl shadow-sm">
          <div className="flex flex-col items-center text-center space-y-3">
            <div className="h-16 flex items-center justify-center">
              <RamyaLogo
                alt="Logo Ramya Ratgata Selaawi"
                className="h-16 w-auto object-contain"
              />
            </div>
            <div>
              <h1 className="text-2xl font-extrabold tracking-tight text-white">SIPRAM</h1>
              <p className="text-xs text-[#B894A1] mt-1">
                Sistem Informasi Manajemen Organisasi Gerakan Pramuka
              </p>
              <p className="text-[11px] font-medium text-rose-300 mt-0.5">{namaGugusDepan}</p>
            </div>
          </div>

          <div className="border-t border-[#331520] pt-5">
            {statusLoading ? (
              <div className="space-y-3 py-4">
                <div className="h-4 w-40 rounded bg-[#2C101A] animate-pulse" />
                <div className="h-10 w-full rounded-lg bg-[#16070C] animate-pulse" />
                <div className="h-10 w-full rounded-lg bg-[#16070C] animate-pulse" />
                <div className="h-10 w-full rounded-lg bg-[#2C101A] animate-pulse" />
              </div>
            ) : (
              <div className="space-y-4">
                {errorMsg && (
                  <div
                    role="alert"
                    className="rounded-lg border border-rose-700/50 bg-[#2E0A12] px-3.5 py-2.5 flex items-start gap-2.5 text-xs text-rose-200"
                  >
                    <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                    <span>{errorMsg}</span>
                  </div>
                )}

                {infoMsg && (
                  <div
                    role="status"
                    className="rounded-lg border border-emerald-600/40 bg-emerald-950/35 px-3.5 py-2.5 flex items-start gap-2.5 text-xs text-emerald-200"
                  >
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                    <span>{infoMsg}</span>
                  </div>
                )}

                {authMode === 'login' && (
                  <form onSubmit={handleLoginSubmit} className="space-y-4">
                    <div className="space-y-1">
                      <h2 className="text-base font-semibold text-white">Masuk ke Dashboard</h2>
                      <p className="text-xs text-[#B894A1]">
                        Masukkan akun Firebase Admin terdaftar Anda.
                      </p>
                    </div>

                    <div className="space-y-1.5">
                      <label
                        htmlFor="login-identifier"
                        className="block text-xs font-medium text-[#E5CDD5]"
                      >
                        Email Admin
                      </label>
                      <div className="relative">
                        <User className="w-4 h-4 text-[#9C7683] absolute left-3.5 top-1/2 -translate-y-1/2" />
                        <input
                          id="login-identifier"
                          type="email"
                          autoComplete="email"
                          required
                          value={identifier}
                          onChange={(e) => setIdentifier(e.target.value)}
                          placeholder="admin@domain.com"
                          className={inputClass}
                        />
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between">
                        <label
                          htmlFor="login-password"
                          className="block text-xs font-medium text-[#E5CDD5]"
                        >
                          Kata Sandi
                        </label>
                      </div>
                      <div className="relative">
                        <Lock className="w-4 h-4 text-[#9C7683] absolute left-3.5 top-1/2 -translate-y-1/2" />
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
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-[#9C7683] hover:text-white transition-colors"
                          aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Lihat kata sandi'}
                        >
                          {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={submitting}
                      className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-gradient-to-r from-[#800020] to-[#4C0519] hover:from-[#9B1234] hover:to-[#630922] disabled:opacity-60 text-white text-sm font-semibold transition-all"
                    >
                      <span>{submitting ? 'Memverifikasi...' : 'Masuk ke Dashboard'}</span>
                      {!submitting && <ArrowRight className="w-4 h-4" />}
                    </button>

                    <div className="flex items-center justify-end gap-3 text-[11px] text-[#B894A1] pt-1">
                      <span className="inline-flex items-center gap-1 text-[#9C7683] text-right">
                        <Shield className="w-3 h-3 shrink-0 text-rose-300" />
                        <span>Autentikasi Firebase Auth</span>
                      </span>
                    </div>
                  </form>
                )}
              </div>
            )}
          </div>

          {(onOpenMemberApp || onOpenPublicForm) && (
            <div className="border-t border-[#331520] pt-4 space-y-2.5">
              {onOpenPublicForm && (
                <button
                  type="button"
                  onClick={onOpenPublicForm}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#800020]/50 to-[#4C0519]/50 border border-[#800020]/40 hover:border-rose-400 text-xs font-semibold text-white transition-all shadow-sm"
                >
                  <UserPlus className="w-4 h-4 text-rose-300" />
                  <span>Daftar Anggota Baru (Formulir Terbuka Tanpa Login)</span>
                </button>
              )}

              {onOpenMemberApp && (
                <button
                  type="button"
                  onClick={onOpenMemberApp}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#16070C] border border-[#4E2231] hover:border-[#5E283B] text-xs font-semibold text-[#FAF2F5] transition-colors"
                >
                  <Smartphone className="w-4 h-4 text-rose-300" />
                  <span>Buka Aplikasi Anggota (Masuk / Profil)</span>
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      <footer className="relative z-10 text-center text-[11px] text-[#9C7683] pb-2">
        © 2026 Anamsel Creative Studio. All rights reserved.
      </footer>
    </div>
  );
};
