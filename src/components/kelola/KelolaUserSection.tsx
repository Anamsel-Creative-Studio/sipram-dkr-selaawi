import React, { useEffect, useMemo, useState } from 'react';
import {
  Award,
  Building2,
  Gift,
  KeyRound,
  Loader2,
  Mail,
  Pencil,
  Plus,
  Search,
  Send,
  ShieldCheck,
  Trash2,
  UserCheck,
  Users,
} from 'lucide-react';
import { MemberAccountProfile, Organisasi, UserPermissions } from '../../types/sipramuka';
import { MemberLeaderboardEntry } from '../../utils/activityPoints';
import { KelolaAkunOrganisasiCard } from './KelolaAkunOrganisasiCard';

export type UserCategoryTab = 'aplikasi-anggota' | 'aplikasi-organisasi';
export type MemberAuthFilterType = 'all' | 'credentials' | 'google';

interface KelolaUserSectionProps {
  memberAccounts: MemberAccountProfile[];
  organisasiList: Organisasi[];
  leaderboardByUid: Map<string, MemberLeaderboardEntry>;
  accountsLoading: boolean;
  permissions: UserPermissions;
  hasFullAdminAccess?: boolean;
  authToken?: string;
  themeMode?: 'dark' | 'light';
  orgAppUrl: string;
  resendingUid?: string | null;
  onCreateMemberAccount?: () => void;
  onEditAccount: (acc: MemberAccountProfile) => void;
  onChangePassword: (acc: MemberAccountProfile) => void;
  onResendCredentials?: (acc: MemberAccountProfile) => void;
  onOpenBonus: (entry: MemberLeaderboardEntry) => void;
  onDeleteAccount: (acc: MemberAccountProfile) => void;
  onDeleteOrgAccount: (uid: string) => Promise<void>;
  onNotify: (msg: string, type: 'success' | 'error' | 'info') => void;
}

function getInitials(name: string): string {
  const cleaned = name.replace(/^(Kak|Dr\.|H\.|Hj\.)\s+/gi, '').trim();
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'AG';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

const AccountAvatar: React.FC<{ photoURL?: string; name: string }> = ({ photoURL, name }) => {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [photoURL]);

  if (photoURL && !failed) {
    return (
      <img
        src={photoURL}
        alt={name}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className="w-10 h-10 rounded-xl object-cover object-top border news-hairline shrink-0"
      />
    );
  }

  return (
    <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#800020] to-[#4C0519] text-white flex items-center justify-center text-xs font-bold shrink-0 shadow-sm">
      {getInitials(name)}
    </div>
  );
};

export const KelolaUserSection: React.FC<KelolaUserSectionProps> = ({
  memberAccounts,
  organisasiList,
  leaderboardByUid,
  accountsLoading,
  permissions,
  hasFullAdminAccess = true,
  authToken,
  themeMode = 'light',
  orgAppUrl,
  resendingUid,
  onCreateMemberAccount,
  onEditAccount,
  onChangePassword,
  onResendCredentials,
  onOpenBonus,
  onDeleteAccount,
  onDeleteOrgAccount,
  onNotify,
}) => {
  const [activeCategory, setActiveCategory] = useState<UserCategoryTab>('aplikasi-anggota');
  const [search, setSearch] = useState('');
  const [authFilter, setAuthFilter] = useState<MemberAuthFilterType>('all');

  const canCreateAccount = hasFullAdminAccess || permissions.canCreate || permissions.canEdit;
  const canEditAccount = hasFullAdminAccess || permissions.canEdit;
  const canDeleteAccount = hasFullAdminAccess || permissions.canDelete;

  const anggotaAccounts = useMemo(
    () => memberAccounts.filter((acc) => acc.accountRole !== 'ambalan'),
    [memberAccounts]
  );

  const orgAccounts = useMemo(
    () => memberAccounts.filter((acc) => acc.accountRole === 'ambalan'),
    [memberAccounts]
  );

  const anggotaStats = useMemo(() => {
    const total = anggotaAccounts.length;
    const google = anggotaAccounts.filter((a) => a.authProvider === 'google').length;
    const credentials = total - google;
    let totalPoints = 0;
    for (const acc of anggotaAccounts) {
      totalPoints += leaderboardByUid.get(acc.uid)?.totalPoints ?? acc.activityPoints ?? 0;
    }
    return { total, credentials, google, totalPoints };
  }, [anggotaAccounts, leaderboardByUid]);

  const orgStats = useMemo(() => {
    const total = orgAccounts.length;
    const uniqueUnits = new Set(
      orgAccounts.map((a) => (a.ambalan || a.nama || '').trim().toLowerCase()).filter(Boolean)
    ).size;
    let totalPoints = 0;
    for (const acc of orgAccounts) {
      totalPoints += leaderboardByUid.get(acc.uid)?.totalPoints ?? acc.activityPoints ?? 0;
    }
    return { total, uniqueUnits, totalPoints };
  }, [orgAccounts, leaderboardByUid]);

  const filteredAnggotaAccounts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return anggotaAccounts.filter((acc) => {
      if (authFilter === 'google' && acc.authProvider !== 'google') return false;
      if (authFilter === 'credentials' && acc.authProvider === 'google') return false;
      if (!q) return true;
      return (
        acc.nama.toLowerCase().includes(q) ||
        acc.email.toLowerCase().includes(q) ||
        (acc.username || '').toLowerCase().includes(q) ||
        (acc.nta || '').toLowerCase().includes(q) ||
        (acc.ambalan || '').toLowerCase().includes(q) ||
        (acc.pangkalan || '').toLowerCase().includes(q)
      );
    });
  }, [anggotaAccounts, search, authFilter]);

  const isLight = themeMode === 'light';

  return (
    <div className="space-y-5">
      {/* Category Switcher Header */}
      <div className="news-card rounded-[20px] p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Users className="w-5 h-5 news-accent shrink-0" />
            <h2 className="text-lg font-extrabold tracking-tight news-ink">Kelola User Aplikasi</h2>
          </div>
          <p className="text-xs news-muted leading-relaxed max-w-2xl">
            Admin memiliki akses penuh untuk mengelola semua akun, mengubah username, email, dan kata
            sandi, serta membuat ulang akun pengguna yang lupa kredensial login.
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Kategori kelola akun aplikasi"
          className={`inline-flex flex-wrap sm:flex-nowrap items-center gap-1.5 p-1 rounded-2xl border news-hairline ${
            isLight ? 'bg-slate-900/[0.04]' : 'bg-white/[0.05]'
          }`}
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeCategory === 'aplikasi-anggota'}
            onClick={() => setActiveCategory('aplikasi-anggota')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              activeCategory === 'aplikasi-anggota'
                ? 'bg-gradient-to-r from-[#800020] to-[#4C0519] text-white shadow-sm'
                : 'news-ink-secondary hover:news-ink'
            }`}
          >
            <UserCheck className="w-3.5 h-3.5 shrink-0" />
            <span>Akun Aplikasi Anggota</span>
            <span
              className={`px-1.5 py-0.5 rounded-full text-[10px] tabular-nums ${
                activeCategory === 'aplikasi-anggota'
                  ? 'bg-white/20 text-white'
                  : 'bg-slate-500/15 news-muted'
              }`}
            >
              {anggotaStats.total}
            </span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeCategory === 'aplikasi-organisasi'}
            onClick={() => setActiveCategory('aplikasi-organisasi')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              activeCategory === 'aplikasi-organisasi'
                ? 'bg-gradient-to-r from-[#800020] to-[#4C0519] text-white shadow-sm'
                : 'news-ink-secondary hover:news-ink'
            }`}
          >
            <Building2 className="w-3.5 h-3.5 shrink-0" />
            <span>Akun Aplikasi Organisasi</span>
            <span
              className={`px-1.5 py-0.5 rounded-full text-[10px] tabular-nums ${
                activeCategory === 'aplikasi-organisasi'
                  ? 'bg-white/20 text-white'
                  : 'bg-slate-500/15 news-muted'
              }`}
            >
              {orgStats.total}
            </span>
          </button>
        </div>
      </div>

      {/* =====================================================================
          KATEGORI 1: KELOLA AKUN APLIKASI ANGGOTA
         ===================================================================== */}
      {activeCategory === 'aplikasi-anggota' && (
        <div className="space-y-5">
          {/* KPI Strip Anggota */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
            <div className="news-card rounded-[20px] p-4 space-y-1.5">
              <div className="flex items-center justify-between text-xs news-muted font-medium">
                <span>Akun Anggota</span>
                <UserCheck className="w-4 h-4 news-accent" />
              </div>
              <div className="text-2xl font-extrabold news-ink tabular-nums">
                {anggotaStats.total.toLocaleString('id-ID')}
              </div>
              <div className="text-[11px] news-muted">Aktif di Aplikasi Anggota</div>
            </div>

            <div className="news-card rounded-[20px] p-4 space-y-1.5">
              <div className="flex items-center justify-between text-xs news-muted font-medium">
                <span>Akun Sistem</span>
                <KeyRound className="w-4 h-4 text-sky-500" />
              </div>
              <div className="text-2xl font-extrabold news-ink tabular-nums">
                {anggotaStats.credentials.toLocaleString('id-ID')}
              </div>
              <div className="text-[11px] news-muted">Login username &amp; kata sandi</div>
            </div>

            <div className="news-card rounded-[20px] p-4 space-y-1.5">
              <div className="flex items-center justify-between text-xs news-muted font-medium">
                <span>Login Google</span>
                <Mail className="w-4 h-4 text-rose-500" />
              </div>
              <div className="text-2xl font-extrabold news-ink tabular-nums">
                {anggotaStats.google.toLocaleString('id-ID')}
              </div>
              <div className="text-[11px] news-muted">Terhubung akun Google</div>
            </div>

            <div className="news-card rounded-[20px] p-4 space-y-1.5">
              <div className="flex items-center justify-between text-xs news-muted font-medium">
                <span>Poin Anggota</span>
                <Award className="w-4 h-4 text-emerald-500" />
              </div>
              <div className="text-2xl font-extrabold news-ink tabular-nums">
                {anggotaStats.totalPoints.toLocaleString('id-ID')}
              </div>
              <div className="text-[11px] news-muted">Akumulasi poin seluruh anggota</div>
            </div>
          </div>

          {/* Search, Filter & Create Toolbar */}
          <div className="news-card rounded-[20px] p-4 flex flex-col xl:flex-row xl:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 news-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari nama, username, email, NTA, atau ambalan..."
                className="w-full pl-10 pr-4 py-2 rounded-xl border news-hairline bg-transparent news-ink text-sm placeholder:opacity-60 focus:outline-none focus:border-[#800020] transition-colors"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between xl:justify-end gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    { id: 'all', label: 'Semua', count: anggotaStats.total },
                    {
                      id: 'credentials',
                      label: 'Username/Password',
                      count: anggotaStats.credentials,
                    },
                    { id: 'google', label: 'Google', count: anggotaStats.google },
                  ] as Array<{ id: MemberAuthFilterType; label: string; count: number }>
                ).map((chip) => {
                  const active = authFilter === chip.id;
                  return (
                    <button
                      key={chip.id}
                      type="button"
                      onClick={() => setAuthFilter(chip.id)}
                      className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer border ${
                        active
                          ? 'bg-gradient-to-r from-[#800020] to-[#4C0519] text-white border-transparent shadow-sm'
                          : 'news-hairline news-ink-secondary hover:news-ink hover:bg-slate-500/10'
                      }`}
                    >
                      <span>{chip.label}</span>
                      <span
                        className={`px-1.5 py-0.5 rounded-full text-[10px] tabular-nums ${
                          active ? 'bg-white/20 text-white' : 'bg-slate-500/15 news-muted'
                        }`}
                      >
                        {chip.count}
                      </span>
                    </button>
                  );
                })}
              </div>

              {canCreateAccount && onCreateMemberAccount && (
                <button
                  type="button"
                  onClick={onCreateMemberAccount}
                  className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-gradient-to-r from-[#800020] to-[#4C0519] hover:from-[#9B1234] hover:to-[#630922] text-white text-xs font-bold shadow-sm transition-all cursor-pointer shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Buat Akun Anggota</span>
                </button>
              )}
            </div>
          </div>

          {/* Accounts Table / Responsive Cards */}
          <div className="news-card rounded-[20px] overflow-hidden">
            {accountsLoading ? (
              <div className="p-10 text-center space-y-2">
                <div className="w-7 h-7 mx-auto rounded-full border-2 border-[#800020]/30 border-t-[#800020] animate-spin" />
                <div className="text-xs news-muted">Memuat daftar akun anggota...</div>
              </div>
            ) : filteredAnggotaAccounts.length === 0 ? (
              <div className="p-10 text-center space-y-2">
                <Users className="w-8 h-8 news-muted mx-auto opacity-60" />
                <div className="text-sm font-bold news-ink">
                  {anggotaAccounts.length === 0
                    ? 'Belum ada akun Aplikasi Anggota terdaftar'
                    : 'Tidak ada akun anggota yang cocok'}
                </div>
                <p className="text-xs news-muted max-w-sm mx-auto">
                  {anggotaAccounts.length === 0
                    ? 'Tekan "Buat Akun Anggota" untuk membuatkan akun login baru secara langsung.'
                    : 'Ubah kata kunci pencarian atau pilih filter lain.'}
                </p>
              </div>
            ) : (
              <>
                {/* Desktop Table */}
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b news-hairline bg-slate-500/5 text-[11px] font-bold uppercase tracking-wider news-muted">
                        <th className="py-3.5 px-4">Akun &amp; Identitas</th>
                        <th className="py-3.5 px-4">Ambalan &amp; Golongan</th>
                        <th className="py-3.5 px-4">Login</th>
                        <th className="py-3.5 px-4 text-right">Poin Aktivitas</th>
                        <th className="py-3.5 px-4 text-right">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y news-hairline text-sm">
                      {filteredAnggotaAccounts.map((acc) => {
                        const entry = leaderboardByUid.get(acc.uid);
                        const totalPts = entry?.totalPoints ?? acc.activityPoints ?? 0;
                        const ambPts = entry?.ambalanLevelPoints ?? 0;
                        const kwrPts = entry?.kwartirLevelPoints ?? 0;

                        return (
                          <tr key={acc.uid} className="hover:bg-slate-500/5 transition-colors">
                            <td className="py-3.5 px-4">
                              <div className="flex items-center gap-3 min-w-0">
                                <AccountAvatar photoURL={acc.photoURL} name={acc.nama} />
                                <div className="min-w-0">
                                  <div className="font-bold news-ink truncate max-w-[220px]">
                                    {acc.nama}
                                  </div>
                                  <div className="text-xs news-muted truncate max-w-[240px]">
                                    {acc.username ? `@${acc.username} · ` : ''}
                                    {acc.email}
                                  </div>
                                  {acc.nta && (
                                    <div className="text-[11px] font-medium news-accent mt-0.5 tabular-nums">
                                      NTA: {acc.nta}
                                    </div>
                                  )}
                                </div>
                              </div>
                            </td>

                            <td className="py-3.5 px-4">
                              <div className="text-xs font-semibold news-ink truncate max-w-[200px]">
                                {acc.ambalan || '-'}
                              </div>
                              <div className="text-[11px] news-muted truncate max-w-[200px]">
                                {acc.golongan} · {acc.tingkatan}
                                {acc.pangkalan ? ` · ${acc.pangkalan}` : ''}
                              </div>
                            </td>

                            <td className="py-3.5 px-4 whitespace-nowrap">
                              <span className="inline-flex items-center gap-1.5 text-xs news-ink-secondary font-medium">
                                {acc.authProvider === 'google' ? (
                                  <Mail className="w-3.5 h-3.5 text-rose-500" />
                                ) : (
                                  <KeyRound className="w-3.5 h-3.5 news-muted" />
                                )}
                                <span>
                                  {acc.authProvider === 'google' ? 'Google' : 'Akun Sistem'}
                                </span>
                              </span>
                            </td>

                            <td className="py-3.5 px-4 text-right whitespace-nowrap tabular-nums">
                              <div className="text-sm font-extrabold news-accent">
                                {totalPts.toLocaleString('id-ID')} Poin
                              </div>
                              <div className="text-[10.5px] news-muted">
                                Amb: {ambPts} · Kwr: {kwrPts}
                              </div>
                            </td>

                            <td className="py-3.5 px-4">
                              <div className="flex items-center justify-end gap-1.5">
                                {canEditAccount && (
                                  <button
                                    type="button"
                                    onClick={() => onChangePassword(acc)}
                                    title="Atur Username, Email & Kata Sandi"
                                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full border news-hairline hover:border-[#800020]/50 hover:bg-[#800020]/10 text-[11px] font-semibold news-ink transition-colors cursor-pointer"
                                  >
                                    <KeyRound className="w-3.5 h-3.5 news-accent" />
                                    <span>Atur Login</span>
                                  </button>
                                )}
                                {entry && (
                                  <button
                                    type="button"
                                    onClick={() => onOpenBonus(entry)}
                                    title="Kelola Poin Bonus"
                                    className="p-2 rounded-full border news-hairline hover:border-amber-500/50 hover:bg-amber-500/10 text-amber-500 transition-colors cursor-pointer"
                                  >
                                    <Gift className="w-3.5 h-3.5" />
                                  </button>
                                )}
                                {canEditAccount && acc.email && onResendCredentials && (
                                  <button
                                    type="button"
                                    disabled={resendingUid === acc.uid}
                                    onClick={() => onResendCredentials(acc)}
                                    title="Buat Ulang Password Acak & Kirim ke Email"
                                    className="p-2 rounded-full border news-hairline hover:border-emerald-500/50 hover:bg-emerald-500/10 text-emerald-500 disabled:opacity-50 transition-colors cursor-pointer"
                                  >
                                    {resendingUid === acc.uid ? (
                                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                    ) : (
                                      <Send className="w-3.5 h-3.5" />
                                    )}
                                  </button>
                                )}
                                {canEditAccount && (
                                  <button
                                    type="button"
                                    onClick={() => onEditAccount(acc)}
                                    title="Edit Profil & Peran"
                                    className="p-2 rounded-full border news-hairline hover:border-[#800020]/50 hover:bg-[#800020]/10 news-ink transition-colors cursor-pointer"
                                  >
                                    <Pencil className="w-3.5 h-3.5" />
                                  </button>
                                )}
                                {canDeleteAccount && (
                                  <button
                                    type="button"
                                    onClick={() => onDeleteAccount(acc)}
                                    title="Hapus Akun"
                                    className="p-2 rounded-full border news-hairline hover:border-rose-500/50 hover:bg-rose-500/10 text-rose-500 transition-colors cursor-pointer"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Mobile Card List */}
                <div className="md:hidden divide-y news-hairline">
                  {filteredAnggotaAccounts.map((acc) => {
                    const entry = leaderboardByUid.get(acc.uid);
                    const totalPts = entry?.totalPoints ?? acc.activityPoints ?? 0;

                    return (
                      <div key={acc.uid} className="p-4 space-y-3">
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-center gap-3 min-w-0">
                            <AccountAvatar photoURL={acc.photoURL} name={acc.nama} />
                            <div className="min-w-0">
                              <div className="font-bold text-sm news-ink truncate">{acc.nama}</div>
                              <div className="text-[11px] news-muted truncate">
                                {acc.username ? `@${acc.username} · ` : ''}
                                {acc.email}
                              </div>
                              <div className="text-[11px] news-muted truncate mt-0.5">
                                {acc.ambalan} · {acc.golongan}
                              </div>
                            </div>
                          </div>
                          <span className="shrink-0 px-2.5 py-0.5 rounded-full text-[10px] font-bold border bg-sky-500/15 text-sky-600 dark:text-sky-300 border-sky-500/30">
                            Anggota
                          </span>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t news-hairline">
                          <div className="text-xs font-extrabold news-accent tabular-nums">
                            {totalPts.toLocaleString('id-ID')} Poin
                            {acc.nta && (
                              <span className="font-normal news-muted ml-2">NTA {acc.nta}</span>
                            )}
                          </div>
                          <div className="flex flex-wrap items-center gap-1.5">
                            {canEditAccount && (
                              <button
                                type="button"
                                onClick={() => onChangePassword(acc)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full border news-hairline text-[11px] font-semibold news-ink cursor-pointer"
                              >
                                <KeyRound className="w-3.5 h-3.5 news-accent" />
                                <span>Atur Login</span>
                              </button>
                            )}
                            {entry && (
                              <button
                                type="button"
                                onClick={() => onOpenBonus(entry)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full border news-hairline text-[11px] font-semibold text-amber-500 cursor-pointer"
                              >
                                <Gift className="w-3.5 h-3.5" />
                                <span>Poin</span>
                              </button>
                            )}
                            {canEditAccount && acc.email && onResendCredentials && (
                              <button
                                type="button"
                                disabled={resendingUid === acc.uid}
                                onClick={() => onResendCredentials(acc)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full border news-hairline text-[11px] font-semibold text-emerald-500 disabled:opacity-50 cursor-pointer"
                              >
                                {resendingUid === acc.uid ? (
                                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                ) : (
                                  <Send className="w-3.5 h-3.5" />
                                )}
                                <span>Kirim</span>
                              </button>
                            )}
                            {canEditAccount && (
                              <button
                                type="button"
                                onClick={() => onEditAccount(acc)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full border news-hairline text-[11px] font-semibold news-ink cursor-pointer"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                                <span>Edit</span>
                              </button>
                            )}
                            {canDeleteAccount && (
                              <button
                                type="button"
                                onClick={() => onDeleteAccount(acc)}
                                className="p-1.5 rounded-full border news-hairline text-rose-500 cursor-pointer"
                                aria-label="Hapus akun"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* =====================================================================
          KATEGORI 2: KELOLA AKUN APLIKASI ORGANISASI
         ===================================================================== */}
      {activeCategory === 'aplikasi-organisasi' && (
        <div className="space-y-5">
          {/* KPI Strip Organisasi */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            <div className="news-card rounded-[20px] p-4 space-y-1.5">
              <div className="flex items-center justify-between text-xs news-muted font-medium">
                <span>Akun Organisasi</span>
                <Building2 className="w-4 h-4 news-accent" />
              </div>
              <div className="text-2xl font-extrabold news-ink tabular-nums">
                {orgStats.total.toLocaleString('id-ID')}
              </div>
              <div className="text-[11px] news-muted">Akses portal /?app=organisasi</div>
            </div>

            <div className="news-card rounded-[20px] p-4 space-y-1.5">
              <div className="flex items-center justify-between text-xs news-muted font-medium">
                <span>Satuan / Ambalan Aktif</span>
                <ShieldCheck className="w-4 h-4 text-amber-500" />
              </div>
              <div className="text-2xl font-extrabold news-ink tabular-nums">
                {orgStats.uniqueUnits.toLocaleString('id-ID')}
              </div>
              <div className="text-[11px] news-muted">Berhak terbit berita (+25 Poin)</div>
            </div>

            <div className="news-card rounded-[20px] p-4 space-y-1.5">
              <div className="flex items-center justify-between text-xs news-muted font-medium">
                <span>Poin Organisasi</span>
                <Award className="w-4 h-4 text-emerald-500" />
              </div>
              <div className="text-2xl font-extrabold news-ink tabular-nums">
                {orgStats.totalPoints.toLocaleString('id-ID')}
              </div>
              <div className="text-[11px] news-muted">Akumulasi poin satuan terdaftar</div>
            </div>
          </div>

          <KelolaAkunOrganisasiCard
            organisasiList={organisasiList}
            orgAccounts={orgAccounts}
            accountsLoading={accountsLoading}
            permissions={permissions}
            hasFullAdminAccess={hasFullAdminAccess}
            authToken={authToken}
            orgAppUrl={orgAppUrl}
            themeMode={themeMode}
            onChangePassword={onChangePassword}
            onEditAccount={onEditAccount}
            onDeleteOrgAccount={onDeleteOrgAccount}
            onNotify={onNotify}
          />
        </div>
      )}
    </div>
  );
};
