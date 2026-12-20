import React, { useMemo, useState } from 'react';
import {
  Award,
  Building2,
  CalendarDays,
  Copy,
  Check,
  Flame,
  GraduationCap,
  IdCard,
  Medal,
  ShieldCheck,
  Star,
  Trophy,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import {
  Anggota,
  MemberAccountProfile,
  PartisipanKarier,
  Pengurus,
  RiwayatDiklat,
} from '../../types/sipramuka';
import { MemberLeaderboardEntry } from '../../utils/activityPoints';
import { computeMemberBadges } from '../../utils/memberOfflineVault';
import { getInitials } from '../shared/EditorialChrome';

export interface PublicMemberProfileTarget {
  key: string;
  nama: string;
  nta: string;
  photoURL?: string;
  gender: 'Pa' | 'Pi';
  golongan: string;
  tingkatan: string;
  ambalan: string;
  pangkalan: string;
  status: string;
  roleLabel: string;
  isAmbalanAccount?: boolean;
  isSelf?: boolean;
  hasAppAccount?: boolean;
  account?: MemberAccountProfile;
  anggota?: Anggota;
  leaderboardEntry?: MemberLeaderboardEntry;
  rank?: number | string;
  kegiatanCount: number;
  karierItems: PartisipanKarier[];
  diklatItems: RiwayatDiklat[];
}

interface MemberPublicProfileModalProps {
  member: PublicMemberProfileTarget | null;
  onClose: () => void;
  onCopyNta?: (nta: string) => void;
}

const ProfileAvatarLarge: React.FC<{ photoURL?: string; name: string }> = ({ photoURL, name }) => {
  const [failed, setFailed] = useState(false);

  if (photoURL && !failed) {
    return (
      <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-full p-1 bg-white shadow-xl ring-4 ring-white/40 overflow-hidden shrink-0">
        <img
          src={photoURL}
          alt={name}
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className="w-full h-full rounded-full object-cover object-top"
        />
      </div>
    );
  }

  return (
    <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-full mref-avatar-crimson-bg ring-4 ring-white/80 shadow-xl flex items-center justify-center text-3xl font-extrabold shrink-0">
      {getInitials(name)}
    </div>
  );
};

export const MemberPublicProfileModal: React.FC<MemberPublicProfileModalProps> = ({
  member,
  onClose,
  onCopyNta,
}) => {
  const [copied, setCopied] = useState(false);

  const badges = useMemo(() => {
    if (!member?.leaderboardEntry) return [];
    return computeMemberBadges({
      entry: member.leaderboardEntry,
      karierCount: member.karierItems.length,
      diklatCount: member.diklatItems.length,
    });
  }, [member]);

  if (!member) return null;

  const unlockedBadges = badges.filter((b) => b.unlocked);
  const hasValidNta = Boolean(member.nta && member.nta !== '-' && member.nta !== 'CALON-ANGGOTA');
  const totalPoints = member.leaderboardEntry?.totalPoints ?? 0;
  const ambalanPts = member.leaderboardEntry?.ambalanLevelPoints ?? 0;
  const kwartirPts = member.leaderboardEntry?.kwartirLevelPoints ?? 0;
  const streak = member.leaderboardEntry?.streak ?? 0;
  const tierLabel = member.leaderboardEntry?.tier.label ?? 'Anggota';

  const handleCopy = () => {
    if (!hasValidNta) return;
    if (onCopyNta) {
      onCopyNta(member.nta);
    } else if (navigator.clipboard) {
      void navigator.clipboard.writeText(member.nta);
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div
      className="fixed inset-0 z-[90] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/55 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={`Profil ${member.nama}`}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="mref-card w-full sm:max-w-lg max-h-[92dvh] sm:max-h-[88dvh] rounded-t-[30px] sm:rounded-[30px] overflow-hidden flex flex-col shadow-2xl border mref-hairline">
        {/* Hero Crimson Header */}
        <div
          className="relative px-5 pt-6 pb-14 text-white shrink-0"
          style={{
            background:
              'linear-gradient(135deg, #6b001b 0%, #9b0923 52%, #b41634 100%)',
          }}
        >
          <div className="absolute inset-0 opacity-15 pointer-events-none" aria-hidden="true">
            <div className="absolute -top-12 -right-12 w-48 h-48 rounded-full bg-white/30 blur-2xl" />
            <div className="absolute -bottom-12 -left-10 w-40 h-40 rounded-full bg-rose-200/30 blur-2xl" />
          </div>

          <div className="relative flex items-center justify-between gap-2">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/18 backdrop-blur-sm text-[11px] font-bold">
              <UserCheck className="w-3.5 h-3.5" />
              <span>{member.isSelf ? 'Profil Anda' : 'Profil Anggota'}</span>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup profil anggota"
              className="w-9 h-9 rounded-full bg-white/18 hover:bg-white/28 flex items-center justify-center text-white transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto px-5 pb-6 -mt-12 relative z-10 space-y-4">
          {/* Identity Block */}
          <div className="flex flex-col items-center text-center gap-2.5">
            <ProfileAvatarLarge photoURL={member.photoURL} name={member.nama} />

            <div className="space-y-1.5 max-w-full">
              <h2 className="text-xl sm:text-[22px] font-extrabold tracking-tight mref-ink leading-tight break-words">
                {member.nama}
              </h2>

              <div className="flex flex-wrap items-center justify-center gap-1.5">
                <span className="mref-crimson-badge inline-flex items-center gap-1 px-3 py-1 rounded-full text-[11px] font-bold">
                  <Award className="w-3 h-3 shrink-0" />
                  <span>{member.roleLabel}</span>
                </span>
                {member.hasAppAccount && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-500/15 text-emerald-600">
                    <ShieldCheck className="w-3 h-3 shrink-0" />
                    <span>Terverifikasi</span>
                  </span>
                )}
              </div>

              <p className="text-xs font-medium mref-muted">
                {member.ambalan}
                {member.pangkalan && member.pangkalan !== member.ambalan
                  ? ` · ${member.pangkalan}`
                  : ''}
              </p>
            </div>
          </div>

          {/* 3-Column Highlight Stats */}
          <div className="rounded-2xl mref-surface-muted px-2 py-3.5 grid grid-cols-3 divide-x mref-hairline tabular-nums text-center">
            <div className="px-2">
              <div className="inline-flex items-center justify-center gap-1 text-base sm:text-lg font-extrabold mref-accent">
                <Star className="w-4 h-4 mref-star-gold shrink-0" />
                <span>{totalPoints.toLocaleString('id-ID')}</span>
              </div>
              <div className="text-[10.5px] font-semibold mref-muted mt-0.5">Poin Total</div>
            </div>
            <div className="px-2">
              <div className="inline-flex items-center justify-center gap-1 text-base sm:text-lg font-extrabold mref-ink">
                <Trophy className="w-4 h-4 mref-accent shrink-0" />
                <span>{member.rank && member.rank !== '-' ? `#${member.rank}` : '-'}</span>
              </div>
              <div className="text-[10.5px] font-semibold mref-muted mt-0.5">Peringkat</div>
            </div>
            <div className="px-2">
              <div className="inline-flex items-center justify-center gap-1 text-base sm:text-lg font-extrabold mref-ink">
                <CalendarDays className="w-4 h-4 mref-accent shrink-0" />
                <span>{member.kegiatanCount}</span>
              </div>
              <div className="text-[10.5px] font-semibold mref-muted mt-0.5">Kegiatan</div>
            </div>
          </div>

          {/* Public Scouting Details */}
          <div className="rounded-2xl border mref-hairline overflow-hidden">
            <div className="px-4 py-2.5 mref-divider flex items-center gap-2">
              <IdCard className="w-4 h-4 mref-accent shrink-0" />
              <h3 className="text-xs font-extrabold mref-ink">Informasi Kepramukaan</h3>
            </div>
            <div className="divide-y mref-hairline text-xs">
              <div className="px-4 py-2.5 flex items-center justify-between gap-3">
                <span className="mref-muted">No. NTA</span>
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className="font-bold mref-ink tabular-nums truncate">
                    {hasValidNta ? member.nta : 'Belum memiliki NTA'}
                  </span>
                  {hasValidNta && (
                    <button
                      type="button"
                      onClick={handleCopy}
                      className="p-1 rounded-lg hover:bg-black/5 mref-accent cursor-pointer"
                      aria-label="Salin NTA"
                    >
                      {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    </button>
                  )}
                </div>
              </div>
              <div className="px-4 py-2.5 flex items-center justify-between gap-3">
                <span className="mref-muted">Satuan / Gender</span>
                <span className="font-bold mref-ink">
                  {member.gender === 'Pi' ? 'Putri (Pi)' : 'Putra (Pa)'}
                </span>
              </div>
              <div className="px-4 py-2.5 flex items-center justify-between gap-3">
                <span className="mref-muted">Golongan &amp; Tingkatan</span>
                <span className="font-bold mref-ink text-right">
                  {member.golongan}
                  {member.tingkatan && member.tingkatan !== '-' ? ` · ${member.tingkatan}` : ''}
                </span>
              </div>
              <div className="px-4 py-2.5 flex items-center justify-between gap-3">
                <span className="mref-muted">Ambalan / Satuan</span>
                <span className="font-bold mref-ink text-right inline-flex items-center gap-1">
                  <Building2 className="w-3 h-3 mref-accent shrink-0" />
                  <span>{member.ambalan}</span>
                </span>
              </div>
              <div className="px-4 py-2.5 flex items-center justify-between gap-3">
                <span className="mref-muted">Status Anggota</span>
                <span
                  className={`font-bold ${
                    member.status === 'Aktif' ? 'text-emerald-600' : 'mref-ink-secondary'
                  }`}
                >
                  {member.status}
                </span>
              </div>
              <div className="px-4 py-2.5 flex items-center justify-between gap-3">
                <span className="mref-muted">Tingkat Keaktifan</span>
                <span className="font-bold mref-accent inline-flex items-center gap-1.5 tabular-nums">
                  <span>{tierLabel}</span>
                  {streak > 0 && (
                    <span className="inline-flex items-center gap-0.5 text-amber-600 text-[11px]">
                      <Flame className="w-3 h-3" />
                      {streak}h
                    </span>
                  )}
                </span>
              </div>
            </div>
          </div>

          {/* Points Breakdown */}
          {!member.isAmbalanAccount && member.leaderboardEntry && (
            <div className="grid grid-cols-2 gap-2.5 tabular-nums">
              <div className="rounded-2xl mref-surface-muted px-3.5 py-2.5 flex items-center justify-between">
                <span className="text-[11px] font-semibold mref-muted inline-flex items-center gap-1">
                  <Users className="w-3.5 h-3.5 mref-accent" />
                  Tk. Ambalan
                </span>
                <span className="text-sm font-extrabold mref-ink">{ambalanPts}</span>
              </div>
              <div className="rounded-2xl mref-surface-muted px-3.5 py-2.5 flex items-center justify-between">
                <span className="text-[11px] font-semibold mref-muted inline-flex items-center gap-1">
                  <Award className="w-3.5 h-3.5 mref-accent" />
                  Tk. Kwartir
                </span>
                <span className="text-sm font-extrabold mref-accent">{kwartirPts}</span>
              </div>
            </div>
          )}

          {/* Badges */}
          {unlockedBadges.length > 0 && (
            <div className="space-y-2">
              <div className="flex items-center gap-1.5 text-xs font-extrabold mref-ink px-0.5">
                <Medal className="w-4 h-4 mref-accent" />
                <span>Lencana yang Diraih ({unlockedBadges.length})</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {unlockedBadges.map((b) => (
                  <span
                    key={b.id}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold ${
                      b.tone === 'amber'
                        ? 'bg-amber-500/15 text-amber-600'
                        : b.tone === 'emerald'
                          ? 'bg-emerald-500/15 text-emerald-600'
                          : 'mref-crimson-badge'
                    }`}
                  >
                    <Medal className="w-3 h-3 shrink-0" />
                    <span>{b.title}</span>
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Public SKU / TKK / Diklat Highlights */}
          {(member.karierItems.length > 0 || member.diklatItems.length > 0) && (
            <div className="rounded-2xl border mref-hairline overflow-hidden">
              <div className="px-4 py-2.5 mref-divider flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <GraduationCap className="w-4 h-4 mref-accent shrink-0" />
                  <h3 className="text-xs font-extrabold mref-ink">Capaian SKU, TKK &amp; Diklat</h3>
                </div>
                <span className="text-[11px] mref-muted tabular-nums">
                  {member.karierItems.length + member.diklatItems.length} capaian
                </span>
              </div>
              <div className="divide-y mref-hairline">
                {member.karierItems.slice(0, 4).map((k) => (
                  <div key={`k-${k.id}`} className="px-4 py-2.5 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-xs font-bold mref-ink truncate">{k.program}</div>
                      <div className="text-[10.5px] mref-muted">{k.kategori || 'SKU / SKK'}</div>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${
                        k.status === 'Selesai' || k.status === 'Lolos Verifikasi'
                          ? 'bg-emerald-500/15 text-emerald-600'
                          : 'bg-amber-500/15 text-amber-600'
                      }`}
                    >
                      {k.status}
                    </span>
                  </div>
                ))}
                {member.diklatItems.slice(0, 3).map((d) => (
                  <div key={`d-${d.id}`} className="px-4 py-2.5 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-xs font-bold mref-ink truncate">{d.namaKursus}</div>
                      <div className="text-[10.5px] mref-muted">
                        {d.jenisKursus} · {d.penyelenggara}
                      </div>
                    </div>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/15 text-emerald-600 shrink-0">
                      {d.status}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Privacy Footnote */}
          {!member.isSelf && (
            <p className="text-[10.5px] mref-muted text-center leading-relaxed px-2">
              Demi privasi anggota, kontak pribadi (nomor HP, email, dan alamat rumah) disembunyikan
              pada tampilan profil publik.
            </p>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 border-t mref-hairline shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="w-full mref-crimson-btn py-2.5 rounded-full text-xs font-bold cursor-pointer"
          >
            Tutup Profil
          </button>
        </div>
      </div>
    </div>
  );
};

/** Helper to assemble a PublicMemberProfileTarget safely from data collections */
export function buildPublicMemberTarget(params: {
  key: string;
  account?: MemberAccountProfile;
  anggota?: Anggota;
  pengurusList: Pengurus[];
  karierList: PartisipanKarier[];
  diklatList: RiwayatDiklat[];
  pesertaAgendaCountMap: Map<string, number>;
  leaderboardEntry?: MemberLeaderboardEntry;
  rank?: number | string;
  fallbackAmbalan: string;
  selfUid?: string;
  selfNta?: string;
}): PublicMemberProfileTarget {
  const {
    key,
    account,
    anggota,
    pengurusList,
    karierList,
    diklatList,
    pesertaAgendaCountMap,
    leaderboardEntry,
    rank,
    fallbackAmbalan,
    selfUid,
    selfNta,
  } = params;

  const nama = account?.nama || anggota?.nama || 'Anggota Pramuka';
  const nta = account?.nta || anggota?.nta || '-';
  const normNta = nta.trim().toLowerCase();
  const normName = nama.trim().toLowerCase();
  const hasValidNta = Boolean(normNta && normNta !== '-' && normNta !== 'calon-anggota');

  const matchedPengurus = hasValidNta
    ? pengurusList.find((p) => p && String(p.nta || '').trim().toLowerCase() === normNta)
    : undefined;

  const karierItems = karierList.filter(
    (k) =>
      Boolean(k) &&
      (hasValidNta
        ? String(k.nta || '').trim().toLowerCase() === normNta
        : Boolean(normName && String(k.nama || '').trim().toLowerCase() === normName))
  );

  const diklatItems = diklatList.filter(
    (d) =>
      Boolean(d) &&
      (hasValidNta
        ? String(d.nta || '').trim().toLowerCase() === normNta
        : Boolean(normName && String(d.namaPeserta || '').trim().toLowerCase() === normName))
  );

  const kegiatanByMap =
    (hasValidNta ? pesertaAgendaCountMap.get(`nta:${normNta}`) : undefined) ??
    pesertaAgendaCountMap.get(`name:${normName}`) ??
    0;

  const isAmbalanAccount = account?.accountRole === 'ambalan';
  const roleLabel = isAmbalanAccount
    ? 'Akun Ambalan'
    : matchedPengurus
      ? matchedPengurus.jabatan
      : 'Anggota Pramuka';

  const isSelf = Boolean(
    (selfUid && account?.uid && account.uid === selfUid) ||
      (selfNta &&
        selfNta !== '-' &&
        hasValidNta &&
        selfNta.trim().toLowerCase() === normNta)
  );

  return {
    key,
    nama,
    nta,
    photoURL: account?.photoURL || anggota?.foto,
    gender: account?.gender || anggota?.gender || 'Pa',
    golongan: account?.golongan || anggota?.golongan || 'Penegak',
    tingkatan: account?.tingkatan || anggota?.tingkatan || 'Calon',
    ambalan: account?.ambalan || anggota?.ambalan || fallbackAmbalan,
    pangkalan: account?.pangkalan || anggota?.pangkalan || fallbackAmbalan,
    status: anggota?.status || 'Aktif',
    roleLabel,
    isAmbalanAccount,
    isSelf,
    hasAppAccount: Boolean(account),
    account,
    anggota,
    leaderboardEntry,
    rank: rank ?? leaderboardEntry?.rank ?? '-',
    kegiatanCount: Math.max(kegiatanByMap, leaderboardEntry?.checkInCount ?? 0),
    karierItems,
    diklatItems,
  };
}
