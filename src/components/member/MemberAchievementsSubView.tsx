import React, { useMemo, useState } from 'react';
import {
  Award,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  ChevronRight,
  Flame,
  GraduationCap,
  Lock,
  Medal,
  Sparkles,
  Star,
  Target,
  TrendingUp,
  Trophy,
  UserCheck,
} from 'lucide-react';
import { MemberAccountProfile } from '../../types/sipramuka';
import {
  ACTIVITY_POINT_RULES,
  isMemberProfileComplete,
  MemberLeaderboardEntry,
} from '../../utils/activityPoints';

interface MemberAchievementsSubViewProps {
  entry: MemberLeaderboardEntry;
  profile: MemberAccountProfile;
  karierCount: number;
  diklatCount: number;
  rank: number | string;
  onOpenBerita: () => void;
  onOpenAgenda: () => void;
  onOpenKarier: () => void;
  onOpenDataDiri: () => void;
  onOpenLeaderboard: () => void;
}

interface MissionItem {
  id: string;
  title: string;
  desc: string;
  rewardLabel: string;
  current: number;
  target: number;
  period: 'Harian' | 'Bulanan' | 'Profil';
  icon: React.ComponentType<{ className?: string }>;
  onAction: () => void;
  actionLabel: string;
}

interface BadgeDetailItem {
  id: string;
  title: string;
  category: string;
  desc: string;
  current: number;
  target: number;
  unlocked: boolean;
  tone: 'amber' | 'emerald' | 'crimson';
  hint: string;
  onAction: () => void;
  actionLabel: string;
}

export const MemberAchievementsSubView: React.FC<MemberAchievementsSubViewProps> = ({
  entry,
  profile,
  karierCount,
  diklatCount,
  rank,
  onOpenBerita,
  onOpenAgenda,
  onOpenKarier,
  onOpenDataDiri,
  onOpenLeaderboard,
}) => {
  const [badgeFilter, setBadgeFilter] = useState<'semua' | 'diraih' | 'terkunci'>('semua');
  const [selectedBadgeId, setSelectedBadgeId] = useState<string | null>(null);

  const profileComplete = isMemberProfileComplete(profile);
  const beritaRead = entry.beritaReadCount ?? profile.activityBreakdown?.beritaReadCount ?? 0;
  const beritaShared = profile.activityBreakdown?.beritaShareCount ?? 0;
  const beritaPublished = profile.beritaPublishedCount ?? 0;
  const totalKarier = karierCount + diklatCount;

  const progressPct =
    entry.tier.nextTierPoints && entry.tier.nextTierLabel
      ? Math.min(
          100,
          Math.max(
            0,
            Math.round(
              ((entry.totalPoints - entry.tier.minPoints) /
                Math.max(1, entry.tier.nextTierPoints - entry.tier.minPoints)) *
                100
            )
          )
        )
      : 100;

  const missions = useMemo<MissionItem[]>(
    () => [
      {
        id: 'daily-checkin',
        title: 'Kunjungan Harian',
        desc: 'Buka aplikasi hari ini untuk menjaga streak harian Anda.',
        rewardLabel: `+${ACTIVITY_POINT_RULES.DAILY_LOGIN} Poin`,
        current: entry.streak >= 1 ? 1 : 0,
        target: 1,
        period: 'Harian',
        icon: Flame,
        onAction: onOpenLeaderboard,
        actionLabel: 'Lihat Peringkat',
      },
      {
        id: 'read-news',
        title: 'Pembaca Setia',
        desc: 'Baca minimal 3 berita kepramukaan terbaru.',
        rewardLabel: `+${ACTIVITY_POINT_RULES.READ_BERITA * 3} Poin`,
        current: Math.min(beritaRead, 3),
        target: 3,
        period: 'Harian',
        icon: BookOpen,
        onAction: onOpenBerita,
        actionLabel: 'Baca Berita',
      },
      {
        id: 'join-agenda',
        title: 'Hadir Kegiatan',
        desc: 'Ikuti dan lakukan check-in minimal 2 agenda kegiatan.',
        rewardLabel: `+${ACTIVITY_POINT_RULES.AGENDA_KWARTIR_CHECKIN} Poin`,
        current: Math.min(entry.checkInCount, 2),
        target: 2,
        period: 'Bulanan',
        icon: CalendarDays,
        onAction: onOpenAgenda,
        actionLabel: 'Lihat Agenda',
      },
      {
        id: 'complete-profile',
        title: 'Profil & KTA Lengkap',
        desc: 'Lengkapi data diri, NTA, golongan, dan ambalan Anda.',
        rewardLabel: `+${ACTIVITY_POINT_RULES.COMPLETE_PROFILE} Poin`,
        current: profileComplete ? 1 : 0,
        target: 1,
        period: 'Profil',
        icon: UserCheck,
        onAction: onOpenDataDiri,
        actionLabel: 'Lengkapi Data',
      },
      {
        id: 'karier-progress',
        title: 'Capaian SKU / Diklat',
        desc: 'Tambahkan catatan progres SKU, TKK, atau riwayat diklat.',
        rewardLabel: `+${ACTIVITY_POINT_RULES.KARIER_BASE} Poin`,
        current: Math.min(totalKarier, 1),
        target: 1,
        period: 'Bulanan',
        icon: GraduationCap,
        onAction: onOpenKarier,
        actionLabel: 'Buka SKU/TKK',
      },
    ],
    [
      entry.streak,
      entry.checkInCount,
      beritaRead,
      profileComplete,
      totalKarier,
      onOpenLeaderboard,
      onOpenBerita,
      onOpenAgenda,
      onOpenDataDiri,
      onOpenKarier,
    ]
  );

  const badges = useMemo<BadgeDetailItem[]>(
    () => [
      {
        id: 'pelopor',
        title: 'Pramuka Pelopor',
        category: 'Peringkat',
        desc: 'Mencapai 300 total poin keaktifan di aplikasi.',
        current: Math.min(entry.totalPoints, 300),
        target: 300,
        unlocked: entry.totalPoints >= 300,
        tone: 'amber',
        hint: 'Kumpulkan poin dari kegiatan, berita, dan streak harian.',
        onAction: onOpenLeaderboard,
        actionLabel: 'Buka Leaderboard',
      },
      {
        id: 'hadir-giat',
        title: 'Peserta Aktif',
        category: 'Kegiatan',
        desc: 'Melakukan check-in pada minimal 2 agenda kegiatan.',
        current: Math.min(entry.checkInCount, 2),
        target: 2,
        unlocked: entry.checkInCount >= 2,
        tone: 'emerald',
        hint: 'Daftar agenda lalu tunjukkan QR tiket saat hadir.',
        onAction: onOpenAgenda,
        actionLabel: 'Cari Agenda',
      },
      {
        id: 'streak-5',
        title: 'Disiplin Harian',
        category: 'Konsistensi',
        desc: 'Membuka aplikasi 5 hari berturut-turut tanpa putus.',
        current: Math.min(entry.streak, 5),
        target: 5,
        unlocked: entry.streak >= 5,
        tone: 'crimson',
        hint: 'Masuk setiap hari agar streak tetap menyala.',
        onAction: onOpenBerita,
        actionLabel: 'Ke Beranda',
      },
      {
        id: 'jurnalis',
        title: 'Pewarta Ambalan',
        category: 'Literasi',
        desc: 'Membaca 5 berita atau menerbitkan 1 berita kegiatan.',
        current: beritaPublished >= 1 ? 5 : Math.min(beritaRead, 5),
        target: 5,
        unlocked: beritaPublished >= 1 || beritaRead >= 5,
        tone: 'crimson',
        hint: 'Baca dan bagikan kabar terbaru dari Kwartir maupun Ambalan.',
        onAction: onOpenBerita,
        actionLabel: 'Baca Berita',
      },
      {
        id: 'sku-diklat',
        title: 'Kader Berprestasi',
        category: 'Pengembangan',
        desc: 'Memiliki minimal 1 catatan SKU, TKK, atau Diklat aktif.',
        current: Math.min(totalKarier, 1),
        target: 1,
        unlocked: totalKarier >= 1,
        tone: 'amber',
        hint: 'Ajukan atau periksa riwayat SKU, TKK & Diklat Anda.',
        onAction: onOpenKarier,
        actionLabel: 'Buka SKU/TKK',
      },
      {
        id: 'penggerak',
        title: 'Duta Informasi',
        category: 'Literasi',
        desc: 'Membagikan minimal 3 berita kepramukaan kepada teman.',
        current: Math.min(beritaShared, 3),
        target: 3,
        unlocked: beritaShared >= 3,
        tone: 'emerald',
        hint: 'Tekan tombol Bagikan saat membaca artikel berita.',
        onAction: onOpenBerita,
        actionLabel: 'Bagikan Berita',
      },
      {
        id: 'bintang-kwartir',
        title: 'Bintang Kwartir',
        category: 'Kegiatan',
        desc: 'Mengumpulkan minimal 100 poin dari kegiatan tingkat Kwartir.',
        current: Math.min(entry.kwartirLevelPoints, 100),
        target: 100,
        unlocked: entry.kwartirLevelPoints >= 100,
        tone: 'amber',
        hint: 'Ikuti agenda berlabel Tk. Kwartir di menu Agenda.',
        onAction: onOpenAgenda,
        actionLabel: 'Lihat Tk. Kwartir',
      },
      {
        id: 'profil-siap',
        title: 'Identitas Siap',
        category: 'Profil',
        desc: 'Melengkapi seluruh data profil anggota dengan benar.',
        current: profileComplete ? 1 : 0,
        target: 1,
        unlocked: profileComplete,
        tone: 'emerald',
        hint: 'Pastikan nama, NTA, golongan, tingkatan, dan ambalan terisi.',
        onAction: onOpenDataDiri,
        actionLabel: 'Periksa Profil',
      },
    ],
    [
      entry.totalPoints,
      entry.checkInCount,
      entry.streak,
      entry.kwartirLevelPoints,
      beritaPublished,
      beritaRead,
      beritaShared,
      totalKarier,
      profileComplete,
      onOpenLeaderboard,
      onOpenAgenda,
      onOpenBerita,
      onOpenKarier,
      onOpenDataDiri,
    ]
  );

  const filteredBadges = useMemo(() => {
    if (badgeFilter === 'diraih') return badges.filter((b) => b.unlocked);
    if (badgeFilter === 'terkunci') return badges.filter((b) => !b.unlocked);
    return badges;
  }, [badges, badgeFilter]);

  const unlockedCount = badges.filter((b) => b.unlocked).length;
  const completedMissions = missions.filter((m) => m.current >= m.target).length;
  const selectedBadge = badges.find((b) => b.id === selectedBadgeId) ?? null;
  const maxPointSource = Math.max(
    1,
    entry.appPoints,
    entry.checkInPoints,
    entry.karierPoints
  );

  return (
    <div className="space-y-4">
      {/* Hero Tier & Target Progress */}
      <section
        className="rounded-[20px] p-5 sm:p-6 text-white relative overflow-hidden"
        style={{
          background: 'linear-gradient(135deg, #9b0923 0%, #6d0618 55%, #3d0410 100%)',
          boxShadow: '0 18px 34px -16px rgba(155, 9, 35, 0.55)',
        }}
      >
        <div
          aria-hidden="true"
          className="absolute -right-8 -top-8 w-36 h-36 rounded-full bg-white/10 blur-2xl pointer-events-none"
        />
        <div className="relative z-10 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1">
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/15 text-[11px] font-bold">
                <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                <span>Tingkat {entry.tier.label}</span>
              </div>
              <h3 className="text-xl sm:text-2xl font-extrabold tracking-tight tabular-nums">
                {entry.totalPoints.toLocaleString('id-ID')} Poin
              </h3>
              <p className="text-xs text-white/80">
                Peringkat #{rank} · {unlockedCount}/{badges.length} Lencana · Streak {entry.streak} hari
              </p>
            </div>

            <div className="w-12 h-12 rounded-[20px] bg-white/15 border border-white/20 flex items-center justify-center shrink-0">
              <Trophy className="w-6 h-6 text-amber-300" />
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[11.5px] font-semibold text-white/90 tabular-nums">
              <span>
                {entry.tier.nextTierLabel
                  ? `Menuju tingkat ${entry.tier.nextTierLabel}`
                  : 'Tingkat tertinggi tercapai!'}
              </span>
              <span>
                {entry.tier.nextTierPoints
                  ? `${entry.totalPoints}/${entry.tier.nextTierPoints} (${progressPct}%)`
                  : '100%'}
              </span>
            </div>
            <div className="w-full h-2.5 rounded-full bg-white/20 overflow-hidden">
              <div
                style={{ width: `${progressPct}%` }}
                className="h-full rounded-full bg-gradient-to-r from-amber-300 to-yellow-100 transition-all duration-500"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Rincian Sumber Poin */}
      <section className="mref-card rounded-[20px] p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <TrendingUp className="w-4 h-4 mref-accent" />
            <h3 className="text-sm sm:text-base font-extrabold mref-ink">Rincian Poin</h3>
          </div>
          <button
            type="button"
            onClick={onOpenLeaderboard}
            className="text-xs font-bold mref-accent inline-flex items-center gap-0.5 cursor-pointer hover:opacity-80"
          >
            <span>Papan Peringkat</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="space-y-3 tabular-nums">
          {[
            { label: 'Aktivitas Aplikasi & Berita', value: entry.appPoints, barClass: 'bg-[#9b0923]' },
            { label: 'Kehadiran Kegiatan (Check-In)', value: entry.checkInPoints, barClass: 'bg-emerald-500' },
            { label: 'SKU, TKK & Diklat', value: entry.karierPoints, barClass: 'bg-amber-500' },
          ].map((row) => (
            <div key={row.label} className="space-y-1">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold mref-ink-secondary">{row.label}</span>
                <span className="font-extrabold mref-ink">{row.value.toLocaleString('id-ID')} poin</span>
              </div>
              <div className="w-full h-2 rounded-full mref-surface-muted overflow-hidden">
                <div
                  style={{ width: `${Math.max(row.value > 0 ? 6 : 0, Math.round((row.value / maxPointSource) * 100))}%` }}
                  className={`h-full rounded-full transition-all duration-500 ${row.barClass}`}
                />
              </div>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-2 gap-2.5 pt-2 border-t mref-hairline text-xs tabular-nums">
          <div className="rounded-[20px] mref-surface-muted px-3.5 py-2.5 flex items-center justify-between">
            <span className="mref-muted">Tk. Ambalan</span>
            <span className="font-extrabold mref-ink">{entry.ambalanLevelPoints}</span>
          </div>
          <div className="rounded-[20px] mref-surface-muted px-3.5 py-2.5 flex items-center justify-between">
            <span className="mref-muted">Tk. Kwartir</span>
            <span className="font-extrabold mref-accent">{entry.kwartirLevelPoints}</span>
          </div>
        </div>
      </section>

      {/* Misi Harian & Bulanan */}
      <section className="mref-card rounded-[20px] p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Target className="w-4 h-4 mref-accent" />
            <h3 className="text-sm sm:text-base font-extrabold mref-ink">Misi Keaktifan</h3>
          </div>
          <span className="mref-cat-chip px-3 py-1 rounded-full text-[11px] font-bold tabular-nums">
            {completedMissions}/{missions.length} Selesai
          </span>
        </div>

        <div className="space-y-2.5">
          {missions.map((m) => {
            const Icon = m.icon;
            const done = m.current >= m.target;
            const pct = Math.min(100, Math.round((m.current / Math.max(1, m.target)) * 100));
            return (
              <div
                key={m.id}
                className="rounded-[20px] mref-surface-muted border mref-hairline p-3.5 flex flex-col @md:flex-row @md:items-center gap-3"
              >
                <div className="flex items-start gap-3 min-w-0 flex-1">
                  <div
                    className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                      done ? 'bg-emerald-500/15 text-emerald-600' : 'mref-crimson-icon'
                    }`}
                  >
                    {done ? <CheckCircle2 className="w-5 h-5" /> : <Icon className="w-5 h-5" />}
                  </div>
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-xs sm:text-[13px] font-extrabold mref-ink">
                        {m.title}
                      </span>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-black/5 mref-muted">
                        {m.period}
                      </span>
                      <span className="text-[10.5px] font-bold mref-accent">{m.rewardLabel}</span>
                    </div>
                    <p className="text-[11px] mref-muted leading-snug">{m.desc}</p>
                    <div className="flex items-center gap-2 pt-0.5">
                      <div className="flex-1 h-1.5 rounded-full bg-black/10 overflow-hidden">
                        <div
                          style={{ width: `${pct}%` }}
                          className={`h-full rounded-full transition-all duration-300 ${
                            done ? 'bg-emerald-500' : 'bg-[#9b0923]'
                          }`}
                        />
                      </div>
                      <span className="text-[10.5px] font-bold mref-muted tabular-nums shrink-0">
                        {m.current}/{m.target}
                      </span>
                    </div>
                  </div>
                </div>

                {done ? (
                  <span className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-[11px] font-bold bg-emerald-500/15 text-emerald-600 shrink-0 self-start @md:self-center">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Tercapai
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={m.onAction}
                    className="mref-pill inline-flex items-center gap-1 px-3.5 py-1.5 rounded-full text-[11px] font-bold whitespace-nowrap cursor-pointer shrink-0 self-start @md:self-center"
                  >
                    <span>{m.actionLabel}</span>
                    <ChevronRight className="w-3 h-3 mref-accent" />
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Koleksi Lencana Interaktif */}
      <section className="mref-card rounded-[20px] p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Award className="w-4 h-4 mref-accent" />
            <h3 className="text-sm sm:text-base font-extrabold mref-ink">Koleksi Lencana</h3>
          </div>
          <div className="flex items-center gap-1.5">
            {(
              [
                { id: 'semua', label: `Semua (${badges.length})` },
                { id: 'diraih', label: `Diraih (${unlockedCount})` },
                { id: 'terkunci', label: `Terkunci (${badges.length - unlockedCount})` },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setBadgeFilter(f.id)}
                className={`px-3 py-1 rounded-full text-[11px] font-bold cursor-pointer ${
                  badgeFilter === f.id ? 'mref-pill-active' : 'mref-pill'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 @2xl:grid-cols-4 gap-2.5">
          {filteredBadges.map((b) => {
            const selected = selectedBadgeId === b.id;
            const pct = Math.min(100, Math.round((b.current / Math.max(1, b.target)) * 100));
            return (
              <button
                key={b.id}
                type="button"
                onClick={() => setSelectedBadgeId(selected ? null : b.id)}
                className={`text-left rounded-[20px] p-3 border transition-all cursor-pointer flex flex-col gap-2 ${
                  selected
                    ? 'ring-2 ring-[#9b0923] mref-surface-muted border-transparent'
                    : b.unlocked
                      ? 'mref-surface-muted border-amber-500/25 hover:border-amber-500/45'
                      : 'mref-surface-muted mref-hairline opacity-75 hover:opacity-100'
                }`}
              >
                <div className="flex items-center justify-between">
                  <div
                    className={`w-9 h-9 rounded-xl flex items-center justify-center ${
                      b.unlocked
                        ? b.tone === 'amber'
                          ? 'bg-amber-500/20 text-amber-600'
                          : b.tone === 'emerald'
                            ? 'bg-emerald-500/20 text-emerald-600'
                            : 'mref-crimson-icon'
                        : 'bg-black/10 mref-muted'
                    }`}
                  >
                    {b.unlocked ? <Medal className="w-4.5 h-4.5" /> : <Lock className="w-4 h-4" />}
                  </div>
                  {b.unlocked && <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />}
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-extrabold mref-ink leading-tight line-clamp-2">
                    {b.title}
                  </div>
                  <div className="text-[10px] mref-muted mt-0.5 tabular-nums">
                    {b.unlocked ? 'Sudah diraih' : `${pct}% progres`}
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        {/* Selected Badge Detail Box */}
        {selectedBadge && (
          <div className="rounded-[20px] border border-[#9b0923]/25 bg-[#9b0923]/5 p-4 flex flex-col @md:flex-row @md:items-center justify-between gap-3">
            <div className="space-y-1 min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm font-extrabold mref-ink">{selectedBadge.title}</span>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full mref-cat-chip">
                  {selectedBadge.category}
                </span>
                <span
                  className={`text-[10.5px] font-bold ${
                    selectedBadge.unlocked ? 'text-emerald-600' : 'mref-accent'
                  }`}
                >
                  {selectedBadge.unlocked
                    ? 'Lencana Diraih'
                    : `Progres ${selectedBadge.current}/${selectedBadge.target}`}
                </span>
              </div>
              <p className="text-xs mref-ink-secondary">{selectedBadge.desc}</p>
              <p className="text-[11px] mref-muted">{selectedBadge.hint}</p>
            </div>
            <button
              type="button"
              onClick={selectedBadge.onAction}
              className="mref-crimson-btn px-4 py-2 rounded-full text-xs font-bold whitespace-nowrap cursor-pointer shrink-0 self-start @md:self-center"
            >
              {selectedBadge.actionLabel}
            </button>
          </div>
        )}
      </section>
    </div>
  );
};
