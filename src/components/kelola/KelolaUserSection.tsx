import React, { useEffect, useMemo, useState } from 'react';
import {
  Award,
  Check,
  Copy,
  Gift,
  KeyRound,
  Loader2,
  Mail,
  Pencil,
  QrCode,
  Search,
  Send,
  ShieldCheck,
  Trash2,
  UserCheck,
  Users,
} from 'lucide-react';
import { MemberAccountProfile, UserPermissions } from '../../types/sipramuka';
import { MemberLeaderboardEntry } from '../../utils/activityPoints';

export type UserFilterType = 'all' | 'anggota' | 'ambalan' | 'google' | 'credentials';

interface KelolaUserSectionProps {
  memberAccounts: MemberAccountProfile[];
  leaderboardByUid: Map<string, MemberLeaderboardEntry>;
  accountsLoading: boolean;
  permissions: UserPermissions;
  memberAppUrl: string;
  publicRegisterUrl: string;
  copiedKey: string | null;
  resendingUid?: string | null;
  onCopyLink: (url: string, key: string, label: string) => void;
  onOpenQrModal: () => void;
  onEditAccount: (acc: MemberAccountProfile) => void;
  onResendCredentials?: (acc: MemberAccountProfile) => void;
  onOpenBonus: (entry: MemberLeaderboardEntry) => void;
  onDeleteAccount: (acc: MemberAccountProfile) => void;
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
  leaderboardByUid,
  accountsLoading,
  permissions,
  memberAppUrl,
  publicRegisterUrl,
  copiedKey,
  resendingUid,
  onCopyLink,
  onOpenQrModal,
  onEditAccount,
  onResendCredentials,
  onOpenBonus,
  onDeleteAccount,
}) => {
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<UserFilterType>('all');

  const stats = useMemo(() => {
    const total = memberAccounts.length;
    const ambalan = memberAccounts.filter((a) => a.accountRole === 'ambalan').length;
    const anggota = total - ambalan;
    let totalPoints = 0;
    for (const acc of memberAccounts) {
      totalPoints += leaderboardByUid.get(acc.uid)?.totalPoints ?? acc.activityPoints ?? 0;
    }
    return { total, anggota, ambalan, totalPoints };
  }, [memberAccounts, leaderboardByUid]);

  const filteredAccounts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return memberAccounts.filter((acc) => {
      if (filter === 'ambalan' && acc.accountRole !== 'ambalan') return false;
      if (filter === 'anggota' && acc.accountRole === 'ambalan') return false;
      if (filter === 'google' && acc.authProvider !== 'google') return false;
      if (filter === 'credentials' && acc.authProvider === 'google') return false;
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
  }, [memberAccounts, search, filter]);

  const filterChips: Array<{ id: UserFilterType; label: string; count?: number }> = [
    { id: 'all', label: 'Semua', count: stats.total },
    { id: 'anggota', label: 'Anggota', count: stats.anggota },
    { id: 'ambalan', label: 'Akun Ambalan', count: stats.ambalan },
    { id: 'credentials', label: 'Username/Password' },
    { id: 'google', label: 'Google' },
  ];

  return (
    <div className="space-y-5">
      {/* Header & Onboarding Actions */}
      <div className="news-card rounded-[20px] p-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Users className="w-5 h-5 news-accent shrink-0" />
            <h2 className="text-lg font-extrabold tracking-tight news-ink">
              Kelola User Aplikasi Anggota
            </h2>
          </div>
          <p className="text-xs news-muted leading-relaxed max-w-2xl">
            Atur akun anggota dan akun ambalan, ubah hak posting berita pangkalan, serta kelola
            bonus poin aktivitas untuk leaderboard.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => onCopyLink(memberAppUrl, 'app', 'Tautan Aplikasi Anggota disalin.')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border news-hairline news-card-soft hover:border-[#800020]/50 text-xs font-semibold news-ink transition-colors cursor-pointer"
          >
            {copiedKey === 'app' ? (
              <Check className="w-3.5 h-3.5 text-emerald-500" />
            ) : (
              <Copy className="w-3.5 h-3.5 news-accent" />
            )}
            <span>{copiedKey === 'app' ? 'Tersalin' : 'Salin Link Login'}</span>
          </button>

          <button
            type="button"
            onClick={() =>
              onCopyLink(publicRegisterUrl, 'register', 'Tautan Pendaftaran Anggota Baru disalin.')
            }
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border news-hairline news-card-soft hover:border-[#800020]/50 text-xs font-semibold news-ink transition-colors cursor-pointer"
          >
            {copiedKey === 'register' ? (
              <Check className="w-3.5 h-3.5 text-emerald-500" />
            ) : (
              <Mail className="w-3.5 h-3.5 news-accent" />
            )}
            <span>{copiedKey === 'register' ? 'Tersalin' : 'Link Pendaftaran'}</span>
          </button>

          <button
            type="button"
            onClick={onOpenQrModal}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-gradient-to-r from-[#800020] to-[#4C0519] hover:from-[#9B1234] hover:to-[#630922] text-white text-xs font-semibold shadow-sm transition-all cursor-pointer"
          >
            <QrCode className="w-3.5 h-3.5" />
            <span>QR Undangan</span>
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="news-card rounded-[20px] p-4 space-y-1.5">
          <div className="flex items-center justify-between text-xs news-muted font-medium">
            <span>Total Akun</span>
            <Users className="w-4 h-4 news-accent" />
          </div>
          <div className="text-2xl font-extrabold news-ink tabular-nums">
            {stats.total.toLocaleString('id-ID')}
          </div>
          <div className="text-[11px] news-muted">Terdaftar di Aplikasi Anggota</div>
        </div>

        <div className="news-card rounded-[20px] p-4 space-y-1.5">
          <div className="flex items-center justify-between text-xs news-muted font-medium">
            <span>Akun Anggota</span>
            <UserCheck className="w-4 h-4 text-sky-500" />
          </div>
          <div className="text-2xl font-extrabold news-ink tabular-nums">
            {stats.anggota.toLocaleString('id-ID')}
          </div>
          <div className="text-[11px] news-muted">Poin individu ambalan &amp; kwartir</div>
        </div>

        <div className="news-card rounded-[20px] p-4 space-y-1.5">
          <div className="flex items-center justify-between text-xs news-muted font-medium">
            <span>Akun Ambalan</span>
            <ShieldCheck className="w-4 h-4 text-amber-500" />
          </div>
          <div className="text-2xl font-extrabold news-ink tabular-nums">
            {stats.ambalan.toLocaleString('id-ID')}
          </div>
          <div className="text-[11px] news-muted">Berhak menulis berita (+25 Poin)</div>
        </div>

        <div className="news-card rounded-[20px] p-4 space-y-1.5">
          <div className="flex items-center justify-between text-xs news-muted font-medium">
            <span>Akumulasi Poin</span>
            <Award className="w-4 h-4 text-emerald-500" />
          </div>
          <div className="text-2xl font-extrabold news-ink tabular-nums">
            {stats.totalPoints.toLocaleString('id-ID')}
          </div>
          <div className="text-[11px] news-muted">Total poin semua akun aktif</div>
        </div>
      </div>

      {/* Search & Filter Toolbar */}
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

        <div className="flex flex-wrap items-center gap-1.5">
          {filterChips.map((chip) => {
            const active = filter === chip.id;
            return (
              <button
                key={chip.id}
                type="button"
                onClick={() => setFilter(chip.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer border ${
                  active
                    ? 'bg-gradient-to-r from-[#800020] to-[#4C0519] text-white border-transparent shadow-sm'
                    : 'news-hairline news-ink-secondary hover:news-ink hover:bg-slate-500/10'
                }`}
              >
                <span>{chip.label}</span>
                {chip.count !== undefined && (
                  <span
                    className={`px-1.5 py-0.5 rounded-md text-[10px] tabular-nums ${
                      active ? 'bg-white/20 text-white' : 'bg-slate-500/15 news-muted'
                    }`}
                  >
                    {chip.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Accounts Table / Responsive Cards */}
      <div className="news-card rounded-[20px] overflow-hidden">
        {accountsLoading ? (
          <div className="p-10 text-center space-y-2">
            <div className="w-7 h-7 mx-auto rounded-full border-2 border-[#800020]/30 border-t-[#800020] animate-spin" />
            <div className="text-xs news-muted">Memuat daftar akun anggota...</div>
          </div>
        ) : filteredAccounts.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <Users className="w-8 h-8 news-muted mx-auto opacity-60" />
            <div className="text-sm font-bold news-ink">
              {memberAccounts.length === 0
                ? 'Belum ada akun anggota terdaftar'
                : 'Tidak ada akun yang cocok'}
            </div>
            <p className="text-xs news-muted max-w-sm mx-auto">
              {memberAccounts.length === 0
                ? 'Bagikan link pendaftaran anggota baru atau QR undangan agar anggota menerima akun default via Gmail.'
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
                    <th className="py-3.5 px-4">Peran</th>
                    <th className="py-3.5 px-4">Login</th>
                    <th className="py-3.5 px-4 text-right">Poin Aktivitas</th>
                    <th className="py-3.5 px-4 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y news-hairline text-sm">
                  {filteredAccounts.map((acc) => {
                    const entry = leaderboardByUid.get(acc.uid);
                    const isAmbalan = acc.accountRole === 'ambalan';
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
                          <span
                            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold border ${
                              isAmbalan
                                ? 'bg-amber-500/15 text-amber-600 dark:text-amber-300 border-amber-500/30'
                                : 'bg-sky-500/15 text-sky-600 dark:text-sky-300 border-sky-500/30'
                            }`}
                          >
                            {isAmbalan ? (
                              <ShieldCheck className="w-3 h-3" />
                            ) : (
                              <UserCheck className="w-3 h-3" />
                            )}
                            <span>{isAmbalan ? 'Akun Ambalan' : 'Anggota'}</span>
                          </span>
                        </td>

                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <span className="inline-flex items-center gap-1.5 text-xs news-ink-secondary font-medium">
                            {acc.authProvider === 'google' ? (
                              <Mail className="w-3.5 h-3.5 text-rose-500" />
                            ) : (
                              <KeyRound className="w-3.5 h-3.5 news-muted" />
                            )}
                            <span>{acc.authProvider === 'google' ? 'Google' : 'Akun Sistem'}</span>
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
                            {entry && (
                              <button
                                type="button"
                                onClick={() => onOpenBonus(entry)}
                                title="Kelola Poin Bonus"
                                className="p-2 rounded-lg border news-hairline hover:border-amber-500/50 hover:bg-amber-500/10 text-amber-500 transition-colors cursor-pointer"
                              >
                                <Gift className="w-4 h-4" />
                              </button>
                            )}
                            {permissions.canEdit &&
                              acc.authProvider !== 'google' &&
                              acc.email &&
                              onResendCredentials && (
                                <button
                                  type="button"
                                  disabled={resendingUid === acc.uid}
                                  onClick={() => onResendCredentials(acc)}
                                  title="Buat Password Default Baru & Kirim ke Email"
                                  className="p-2 rounded-lg border news-hairline hover:border-emerald-500/50 hover:bg-emerald-500/10 text-emerald-500 disabled:opacity-50 transition-colors cursor-pointer"
                                >
                                  {resendingUid === acc.uid ? (
                                    <Loader2 className="w-4 h-4 animate-spin" />
                                  ) : (
                                    <Send className="w-4 h-4" />
                                  )}
                                </button>
                              )}
                            {permissions.canEdit && (
                              <button
                                type="button"
                                onClick={() => onEditAccount(acc)}
                                title="Edit Akun & Peran"
                                className="p-2 rounded-lg border news-hairline hover:border-[#800020]/50 hover:bg-[#800020]/10 news-ink transition-colors cursor-pointer"
                              >
                                <Pencil className="w-4 h-4" />
                              </button>
                            )}
                            {permissions.canDelete && (
                              <button
                                type="button"
                                onClick={() => onDeleteAccount(acc)}
                                title="Hapus Akun"
                                className="p-2 rounded-lg border news-hairline hover:border-rose-500/50 hover:bg-rose-500/10 text-rose-500 transition-colors cursor-pointer"
                              >
                                <Trash2 className="w-4 h-4" />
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
              {filteredAccounts.map((acc) => {
                const entry = leaderboardByUid.get(acc.uid);
                const isAmbalan = acc.accountRole === 'ambalan';
                const totalPts = entry?.totalPoints ?? acc.activityPoints ?? 0;

                return (
                  <div key={acc.uid} className="p-4 space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <AccountAvatar photoURL={acc.photoURL} name={acc.nama} />
                        <div className="min-w-0">
                          <div className="font-bold text-sm news-ink truncate">{acc.nama}</div>
                          <div className="text-[11px] news-muted truncate">{acc.email}</div>
                          <div className="text-[11px] news-muted truncate mt-0.5">
                            {acc.ambalan} · {acc.golongan}
                          </div>
                        </div>
                      </div>
                      <span
                        className={`shrink-0 px-2 py-0.5 rounded-md text-[10px] font-bold border ${
                          isAmbalan
                            ? 'bg-amber-500/15 text-amber-600 dark:text-amber-300 border-amber-500/30'
                            : 'bg-sky-500/15 text-sky-600 dark:text-sky-300 border-sky-500/30'
                        }`}
                      >
                        {isAmbalan ? 'Ambalan' : 'Anggota'}
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-2 border-t news-hairline">
                      <div className="text-xs font-extrabold news-accent tabular-nums">
                        {totalPts.toLocaleString('id-ID')} Poin
                        {acc.nta && (
                          <span className="font-normal news-muted ml-2">NTA {acc.nta}</span>
                        )}
                      </div>
                      <div className="flex items-center gap-1.5">
                        {entry && (
                          <button
                            type="button"
                            onClick={() => onOpenBonus(entry)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border news-hairline text-[11px] font-semibold text-amber-500 cursor-pointer"
                          >
                            <Gift className="w-3.5 h-3.5" />
                            <span>Poin</span>
                          </button>
                        )}
                        {permissions.canEdit &&
                          acc.authProvider !== 'google' &&
                          acc.email &&
                          onResendCredentials && (
                            <button
                              type="button"
                              disabled={resendingUid === acc.uid}
                              onClick={() => onResendCredentials(acc)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border news-hairline text-[11px] font-semibold text-emerald-500 disabled:opacity-50 cursor-pointer"
                            >
                              {resendingUid === acc.uid ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <Send className="w-3.5 h-3.5" />
                              )}
                              <span>Kirim Akun</span>
                            </button>
                          )}
                        {permissions.canEdit && (
                          <button
                            type="button"
                            onClick={() => onEditAccount(acc)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border news-hairline text-[11px] font-semibold news-ink cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                            <span>Edit</span>
                          </button>
                        )}
                        {permissions.canDelete && (
                          <button
                            type="button"
                            onClick={() => onDeleteAccount(acc)}
                            className="p-1.5 rounded-lg border news-hairline text-rose-500 cursor-pointer"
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
  );
};
