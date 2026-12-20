import React, { useMemo, useState } from 'react';
import {
  Award,
  Activity,
  ArrowRight,
  BarChart3,
  Building2,
  CalendarDays,
  ChevronDown,
  ChevronRight,
  Flame,
  History,
  Medal,
  Newspaper,
  Search,
  Star,
  Trophy,
  Users,
  X,
} from 'lucide-react';
import {
  ACTIVITY_POINT_RULES,
  AmbalanLeaderboardEntry,
  MemberLeaderboardEntry,
} from '../../utils/activityPoints';
import { computeMemberBadges } from '../../utils/memberOfflineVault';
import { getInitials } from '../shared/EditorialChrome';

export type MemberLeaderboardSort = 'total' | 'app' | 'streak' | 'checkin';
type GroupTabId = 'poin-ambalan' | 'tk-ambalan' | 'tk-kwartir';

interface MemberLeaderboardViewProps {
  leaderboardEntries: MemberLeaderboardEntry[];
  filteredLeaderboard: MemberLeaderboardEntry[];
  ambalanLeaderboard?: AmbalanLeaderboardEntry[];
  accountsLoading: boolean;
  search: string;
  onChangeSearch: (value: string) => void;
  sortMode: MemberLeaderboardSort;
  onChangeSort: (mode: MemberLeaderboardSort) => void;
  fallbackAmbalan: string;
  highlightUid?: string;
  activeEntry: MemberLeaderboardEntry;
  karierCount?: number;
  diklatCount?: number;
  onSelectEntry?: (entry: MemberLeaderboardEntry) => void;
  onOpenDirectory?: () => void;
  headerRight?: React.ReactNode;
  previewViewport?: 'desktop' | 'tablet' | 'mobile';
}

const MedalLaurel: React.FC<{ rank: 1 | 2 | 3 }> = ({ rank }) => {
  const badgeClass =
    rank === 1
      ? 'mref-medal-1 w-12 h-12 text-[22px]'
      : rank === 2
        ? 'mref-medal-2 w-10 h-10 text-base'
        : 'mref-medal-3 w-10 h-10 text-base';
  const leafFill = rank === 1 ? '#e2a322' : rank === 2 ? '#9aa6b5' : '#c4753d';
  const leafHighlight = rank === 1 ? '#f6cf65' : rank === 2 ? '#cbd5e1' : '#e29e69';

  return (
    <div className="relative flex items-center justify-center">
      {/* Rich filled curved SVG laurel wreath matching reference medals */}
      <svg
        viewBox="0 0 112 64"
        className={`${rank === 1 ? 'w-[96px] h-[54px]' : 'w-[80px] h-[46px]'} absolute pointer-events-none`}
        fill="none"
        aria-hidden="true"
      >
        {/* Left branch */}
        <path
          d="M27 52C17 44 13 30 19 16"
          stroke={leafFill}
          strokeWidth="2.2"
          strokeLinecap="round"
        />
        <ellipse cx="18" cy="45" rx="6.5" ry="3.2" transform="rotate(28 18 45)" fill={leafFill} />
        <ellipse cx="13" cy="36" rx="6.8" ry="3.2" transform="rotate(14 13 36)" fill={leafHighlight} />
        <ellipse cx="12" cy="27" rx="6.5" ry="3.1" transform="rotate(-6 12 27)" fill={leafFill} />
        <ellipse cx="16" cy="18" rx="6.2" ry="3" transform="rotate(-28 16 18)" fill={leafHighlight} />
        <ellipse cx="22" cy="11" rx="5.5" ry="2.7" transform="rotate(-48 22 11)" fill={leafFill} />
        <ellipse cx="24" cy="40" rx="5.2" ry="2.5" transform="rotate(-26 24 40)" fill={leafHighlight} />
        <ellipse cx="20" cy="31" rx="5.2" ry="2.5" transform="rotate(-42 20 31)" fill={leafFill} />
        <ellipse cx="21" cy="22" rx="4.8" ry="2.3" transform="rotate(-58 21 22)" fill={leafHighlight} />

        {/* Right branch */}
        <path
          d="M85 52C95 44 99 30 93 16"
          stroke={leafFill}
          strokeWidth="2.2"
          strokeLinecap="round"
        />
        <ellipse cx="94" cy="45" rx="6.5" ry="3.2" transform="rotate(-28 94 45)" fill={leafFill} />
        <ellipse cx="99" cy="36" rx="6.8" ry="3.2" transform="rotate(-14 99 36)" fill={leafHighlight} />
        <ellipse cx="100" cy="27" rx="6.5" ry="3.1" transform="rotate(6 100 27)" fill={leafFill} />
        <ellipse cx="96" cy="18" rx="6.2" ry="3" transform="rotate(28 96 18)" fill={leafHighlight} />
        <ellipse cx="90" cy="11" rx="5.5" ry="2.7" transform="rotate(48 90 11)" fill={leafFill} />
        <ellipse cx="88" cy="40" rx="5.2" ry="2.5" transform="rotate(26 88 40)" fill={leafHighlight} />
        <ellipse cx="92" cy="31" rx="5.2" ry="2.5" transform="rotate(42 92 31)" fill={leafFill} />
        <ellipse cx="91" cy="22" rx="4.8" ry="2.3" transform="rotate(58 91 22)" fill={leafHighlight} />
      </svg>

      {/* Glossy Metallic Medallion Coin */}
      <div
        className={`relative z-10 rounded-full font-black flex items-center justify-center border-2 border-white/90 tabular-nums ${badgeClass}`}
      >
        {rank}
      </div>
    </div>
  );
};

const LeaderboardAvatar: React.FC<{
  photoURL?: string;
  name: string;
  sizeClass: string;
  textClass?: string;
  crimsonBackdrop?: boolean;
}> = ({ photoURL, name, sizeClass, textClass = 'text-xs', crimsonBackdrop = false }) => {
  const [failed, setFailed] = useState(false);

  if (photoURL && !failed) {
    return (
      <div
        className={`${sizeClass} rounded-full overflow-hidden shrink-0 ${
          crimsonBackdrop
            ? 'p-[2px] mref-avatar-crimson-bg ring-2 ring-white shadow-md'
            : 'border border-black/10 shadow-sm bg-white'
        }`}
      >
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
    <div
      className={`${sizeClass} rounded-full mref-avatar-crimson-bg ring-2 ring-white flex items-center justify-center font-extrabold shrink-0 shadow-sm ${textClass}`}
    >
      {getInitials(name)}
    </div>
  );
};

function formatLogDate(iso?: unknown): string {
  if (!iso) return '-';
  let str = '';
  if (typeof iso === 'string') {
    str = iso.trim();
  } else if (iso instanceof Date) {
    str = Number.isNaN(iso.getTime()) ? '' : iso.toISOString();
  } else if (typeof iso === 'object' && iso !== null) {
    const ts = iso as { toDate?: () => Date; seconds?: number };
    if (typeof ts.toDate === 'function') {
      try {
        str = ts.toDate().toISOString();
      } catch {
        str = '';
      }
    } else if (typeof ts.seconds === 'number') {
      str = new Date(ts.seconds * 1000).toISOString();
    }
  }
  if (!str) return '-';
  const parsed = new Date(str);
  if (Number.isNaN(parsed.getTime())) return str;
  try {
    return new Intl.DateTimeFormat('id-ID', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    }).format(parsed);
  } catch {
    return str;
  }
}

export const MemberLeaderboardView: React.FC<MemberLeaderboardViewProps> = ({
  leaderboardEntries,
  filteredLeaderboard,
  ambalanLeaderboard = [],
  accountsLoading,
  search,
  onChangeSearch,
  sortMode,
  onChangeSort,
  fallbackAmbalan,
  highlightUid,
  activeEntry,
  karierCount = 0,
  diklatCount = 0,
  onSelectEntry,
  onOpenDirectory,
  headerRight,
  previewViewport = 'desktop',
}) => {
  const [groupTab, setGroupTab] = useState<GroupTabId>('poin-ambalan');
  const [showAllRows, setShowAllRows] = useState(false);
  const [showAllLogs, setShowAllLogs] = useState(false);

  const memberBadges = useMemo(
    () => computeMemberBadges({ entry: activeEntry, karierCount, diklatCount }),
    [activeEntry, karierCount, diklatCount]
  );

  const safeFilteredLeaderboard = useMemo(
    () => (Array.isArray(filteredLeaderboard) ? filteredLeaderboard.filter(Boolean) : []),
    [filteredLeaderboard]
  );
  const safeAmbalanLeaderboard = useMemo(
    () => (Array.isArray(ambalanLeaderboard) ? ambalanLeaderboard.filter(Boolean) : []),
    [ambalanLeaderboard]
  );
  const safeRecentActivities = useMemo(
    () => (Array.isArray(activeEntry?.recentActivities) ? activeEntry.recentActivities.filter(Boolean) : []),
    [activeEntry?.recentActivities]
  );

  // Exclude pure unit Akun Ambalan accounts from individual member rankings
  const individualPool = useMemo(
    () => safeFilteredLeaderboard.filter((e) => e.account?.accountRole !== 'ambalan'),
    [safeFilteredLeaderboard]
  );

  const tkAmbalanRanking = useMemo(() => {
    return [...individualPool]
      .sort((a, b) => {
        if (b.ambalanLevelPoints !== a.ambalanLevelPoints) {
          return b.ambalanLevelPoints - a.ambalanLevelPoints;
        }
        return b.totalPoints - a.totalPoints;
      })
      .map((entry, idx) => ({ ...entry, displayRank: idx + 1, displayPoints: entry.ambalanLevelPoints }));
  }, [individualPool]);

  const tkKwartirRanking = useMemo(() => {
    return [...individualPool]
      .sort((a, b) => {
        if (b.kwartirLevelPoints !== a.kwartirLevelPoints) {
          return b.kwartirLevelPoints - a.kwartirLevelPoints;
        }
        return b.totalPoints - a.totalPoints;
      })
      .map((entry, idx) => ({ ...entry, displayRank: idx + 1, displayPoints: entry.kwartirLevelPoints }));
  }, [individualPool]);

  const filteredAmbalanRanking = useMemo(() => {
    const q = String(search || '').trim().toLowerCase();
    if (!q) return safeAmbalanLeaderboard;
    return safeAmbalanLeaderboard.filter(
      (item) =>
        String(item.nama || '').toLowerCase().includes(q) ||
        String(item.pangkalan || '').toLowerCase().includes(q)
    );
  }, [safeAmbalanLeaderboard, search]);

  const activeIndividualRows = groupTab === 'tk-ambalan' ? tkAmbalanRanking : tkKwartirRanking;

  const isAmbalanTab = groupTab === 'poin-ambalan';
  const showAmbalanPodium = isAmbalanTab && !String(search || '').trim() && filteredAmbalanRanking.length >= 3;
  const showMemberPodium = !isAmbalanTab && !String(search || '').trim() && activeIndividualRows.length >= 3;

  const ambalanBaseRows = showAmbalanPodium
    ? filteredAmbalanRanking.slice(3)
    : filteredAmbalanRanking;
  const visibleAmbalanRows = showAllRows ? ambalanBaseRows : ambalanBaseRows.slice(0, 5);

  const memberBaseRows = showMemberPodium
    ? activeIndividualRows.slice(3)
    : activeIndividualRows;
  const visibleMemberRows = showAllRows ? memberBaseRows : memberBaseRows.slice(0, 5);

  const totalBaseRowsCount = isAmbalanTab ? ambalanBaseRows.length : memberBaseRows.length;
  const hasMoreRows = isAmbalanTab
    ? ambalanBaseRows.length > visibleAmbalanRows.length
    : memberBaseRows.length > visibleMemberRows.length;

  const myAmbalanRank = useMemo(() => {
    const myAmb = String(activeEntry?.account?.ambalan || fallbackAmbalan || '').trim().toLowerCase();
    return safeAmbalanLeaderboard.find((a) => String(a.nama || '').trim().toLowerCase() === myAmb) ?? null;
  }, [safeAmbalanLeaderboard, activeEntry?.account?.ambalan, fallbackAmbalan]);

  const myTkAmbalanRank = useMemo(() => {
    const idx = tkAmbalanRanking.findIndex((e) => e.uid === activeEntry.uid);
    return idx >= 0 ? idx + 1 : '-';
  }, [tkAmbalanRanking, activeEntry.uid]);

  const myTkKwartirRank = useMemo(() => {
    const idx = tkKwartirRanking.findIndex((e) => e.uid === activeEntry.uid);
    return idx >= 0 ? idx + 1 : '-';
  }, [tkKwartirRanking, activeEntry.uid]);

  const progressPct =
    activeEntry.tier.nextTierPoints && activeEntry.tier.nextTierLabel
      ? Math.min(
          100,
          Math.max(
            0,
            Math.round(
              ((activeEntry.totalPoints - activeEntry.tier.minPoints) /
                Math.max(1, activeEntry.tier.nextTierPoints - activeEntry.tier.minPoints)) *
                100
            )
          )
        )
      : 100;

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* Header matching Screen 2 */}
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-[28px] sm:text-[32px] font-extrabold tracking-tight mref-ink leading-none">
            Leaderboard
          </h1>
          <p className="text-xs mref-muted mt-1 hidden sm:block tabular-nums">
            {isAmbalanTab
              ? `Peringkat Poin Ambalan dari ${ambalanLeaderboard.length} pangkalan & ambalan`
              : groupTab === 'tk-ambalan'
                ? 'Peringkat poin individu kegiatan tingkat Ambalan'
                : 'Peringkat poin individu kegiatan tingkat Kwartir'}
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <div className="relative">
            <CalendarDays className="w-3.5 h-3.5 mref-ink-secondary absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <select
              value={sortMode}
              onChange={(e) => onChangeSort(e.target.value as MemberLeaderboardSort)}
              aria-label="Filter urutan leaderboard"
              className="mref-pill pl-8 pr-7 py-2 rounded-full text-xs font-bold cursor-pointer appearance-none"
            >
              <option value="total">Tahun 2026</option>
              <option value="app">Poin App</option>
              <option value="streak">Streak Harian</option>
              <option value="checkin">Kehadiran</option>
            </select>
            <ChevronDown className="w-3.5 h-3.5 mref-ink-secondary absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>
          {headerRight}
        </div>
      </div>

      {/* Responsive Desktop 2-column split */}
      <div
        className={`grid grid-cols-1 ${
          previewViewport === 'desktop' ? 'xl:grid-cols-12 xl:gap-6' : ''
        } gap-5 items-start`}
      >
        {/* Left/Main Column: Podium + 3 Category Pills + Ranking Cards */}
        <div className={`${previewViewport === 'desktop' ? 'xl:col-span-8' : ''} space-y-4 min-w-0`}>
          {/* Top 3 Podium — Ambalan */}
          {showAmbalanPodium && (
            <section className="pt-8 pb-1">
              <div className="grid grid-cols-3 gap-2 sm:gap-3.5 items-end max-w-2xl mx-auto">
                {[
                  { item: filteredAmbalanRanking[1], rank: 2 as const, top: false },
                  { item: filteredAmbalanRanking[0], rank: 1 as const, top: true },
                  { item: filteredAmbalanRanking[2], rank: 3 as const, top: false },
                ].map(({ item, rank, top }) => (
                  <div
                    key={item.nama}
                    className={`${
                      top
                        ? 'mref-podium-card-top rounded-[20px] pt-10 pb-4.5 -mt-6'
                        : 'mref-podium-card rounded-[20px] pt-8 pb-3.5'
                    } px-2 sm:px-3.5 flex flex-col items-center text-center gap-2 relative`}
                  >
                    <div className={`absolute ${top ? '-top-7' : '-top-6'} left-1/2 -translate-x-1/2`}>
                      <MedalLaurel rank={rank} />
                    </div>
                    <div
                      className={`${
                        top ? 'w-16 h-16 sm:w-[82px] sm:h-[82px] text-lg' : 'w-14 h-14 sm:w-[70px] sm:h-[70px] text-base'
                      } rounded-full mref-avatar-crimson-bg ring-2 ring-white shadow-md flex items-center justify-center font-extrabold shrink-0`}
                    >
                      {getInitials(item.nama)}
                    </div>
                    <div className="min-w-0 w-full space-y-0.5">
                      <div
                        className={`${
                          top ? 'text-[13px] sm:text-[15px]' : 'text-[12px] sm:text-sm'
                        } font-extrabold mref-ink truncate leading-tight`}
                      >
                        {item.nama}
                      </div>
                      <div className="text-[10px] sm:text-[11px] mref-muted truncate tabular-nums">
                        {item.beritaCount} berita · {item.memberCount} anggota
                      </div>
                    </div>
                    <div className="mref-crimson-badge inline-flex items-center gap-1 px-2.5 sm:px-3 py-1 rounded-full text-[10px] sm:text-[11px] font-extrabold tabular-nums whitespace-nowrap">
                      <Star className="w-3 h-3 mref-star-gold shrink-0" />
                      <span>{item.totalPoints.toLocaleString('id-ID')} Poin</span>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Top 3 Podium — Individual (Tk. Ambalan / Tk. Kwartir) */}
          {showMemberPodium && (
            <section className="pt-8 pb-1">
              <div className="grid grid-cols-3 gap-2 sm:gap-3.5 items-end max-w-2xl mx-auto">
                {[
                  { entry: activeIndividualRows[1], rank: 2 as const, top: false },
                  { entry: activeIndividualRows[0], rank: 1 as const, top: true },
                  { entry: activeIndividualRows[2], rank: 3 as const, top: false },
                ].map(({ entry, rank, top }) => (
                  <button
                    key={entry.uid}
                    type="button"
                    onClick={() => onSelectEntry?.(entry)}
                    className={`${
                      top
                        ? 'mref-podium-card-top rounded-[20px] pt-10 pb-4.5 -mt-6'
                        : 'mref-podium-card rounded-[20px] pt-8 pb-3.5'
                    } px-2 sm:px-3.5 flex flex-col items-center text-center gap-2 relative cursor-pointer transition-colors`}
                  >
                    <div className={`absolute ${top ? '-top-7' : '-top-6'} left-1/2 -translate-x-1/2`}>
                      <MedalLaurel rank={rank} />
                    </div>
                    <LeaderboardAvatar
                      photoURL={entry.account.photoURL || entry.anggotaRecord?.foto}
                      name={entry.account.nama}
                      sizeClass={top ? 'w-16 h-16 sm:w-[82px] sm:h-[82px]' : 'w-14 h-14 sm:w-[70px] sm:h-[70px]'}
                      textClass={top ? 'text-base sm:text-lg' : 'text-sm sm:text-base'}
                      crimsonBackdrop
                    />
                    <div className="min-w-0 w-full space-y-0.5">
                      <div
                        className={`${
                          top ? 'text-[13px] sm:text-[15px]' : 'text-[12px] sm:text-sm'
                        } font-extrabold mref-ink truncate leading-tight`}
                      >
                        {entry.account.nama}
                      </div>
                      <div className="text-[10px] sm:text-[11px] mref-muted truncate">
                        {entry.account.ambalan || fallbackAmbalan}
                      </div>
                    </div>
                    <div className="mref-crimson-badge inline-flex items-center gap-1 px-2.5 sm:px-3 py-1 rounded-full text-[10px] sm:text-[11px] font-extrabold tabular-nums whitespace-nowrap">
                      <Star className="w-3 h-3 mref-star-gold shrink-0" />
                      <span>{entry.displayPoints.toLocaleString('id-ID')} Poin</span>
                    </div>
                  </button>
                ))}
              </div>
            </section>
          )}

          {/* 3 Separate Floating Segmented Pills — EXACT 3 REQUESTED CATEGORIES */}
          <div className="grid grid-cols-3 gap-2 sm:gap-2.5 pt-1">
            {(
              [
                { id: 'poin-ambalan', label: 'Poin Ambalan', icon: Building2 },
                { id: 'tk-ambalan', label: 'Tk. Ambalan', icon: Users },
                { id: 'tk-kwartir', label: 'Tk. Kwartir', icon: Award },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const active = groupTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setGroupTab(tab.id);
                    setShowAllRows(false);
                  }}
                  className={`inline-flex items-center justify-center gap-1 sm:gap-1.5 py-2.5 px-2 sm:px-3 rounded-full text-[11px] sm:text-xs font-bold whitespace-nowrap cursor-pointer min-h-[42px] ${
                    active ? 'mref-pill-active' : 'mref-pill'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{tab.label}</span>
                </button>
              );
            })}
          </div>

          {/* Main Tab Content */}
          {accountsLoading ? (
            <div className="mref-card rounded-[20px] p-10 text-center space-y-2">
              <div className="w-7 h-7 mx-auto rounded-full border-2 border-rose-500/30 border-t-[#9b0923] animate-spin" />
              <div className="text-xs mref-muted">Memuat peringkat poin...</div>
            </div>
          ) : isAmbalanTab ? (
            filteredAmbalanRanking.length === 0 ? (
              <div className="mref-card rounded-[20px] p-10 text-center space-y-2">
                <Building2 className="w-8 h-8 mx-auto mref-muted opacity-70" />
                <div className="text-sm font-extrabold mref-ink">Belum ada data poin Ambalan</div>
                <p className="text-xs mref-muted max-w-sm mx-auto">
                  Buat berita kegiatan dari Akun Ambalan atau tambahkan anggota untuk mulai bersaing!
                </p>
              </div>
            ) : (
              <div className="space-y-2.5">
                {visibleAmbalanRows.map((item) => {
                  const isMyAmbalan =
                    String(item.nama || '').trim().toLowerCase() ===
                    String(activeEntry?.account?.ambalan || fallbackAmbalan || '').trim().toLowerCase();
                  return (
                    <div
                      key={item.nama}
                      className={`mref-card rounded-[20px] px-4 py-3 flex items-center justify-between gap-3 ${
                        isMyAmbalan ? 'ring-2 ring-[#9b0923]/35' : ''
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0 flex-1">
                        <span className="w-5 text-center text-[15px] font-extrabold mref-ink tabular-nums shrink-0">
                          {item.rank}
                        </span>
                        <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-full mref-avatar-crimson-bg ring-2 ring-white flex items-center justify-center text-xs font-extrabold shrink-0 shadow-sm">
                          {getInitials(item.nama)}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span className="text-[13.5px] sm:text-sm font-extrabold mref-ink truncate">
                              {item.nama}
                            </span>
                            {isMyAmbalan && (
                              <span className="text-[10.5px] font-bold mref-accent shrink-0">
                                (Ambalan Anda)
                              </span>
                            )}
                          </div>
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] mref-muted tabular-nums">
                            <span className="inline-flex items-center gap-1">
                              <Newspaper className="w-3 h-3 mref-accent" />
                              {item.beritaCount} berita (+{item.beritaPoints})
                            </span>
                            <span>·</span>
                            <span>{item.memberCount} anggota</span>
                          </div>
                        </div>
                      </div>

                      <span className="mref-crimson-badge inline-flex items-center gap-1 px-2.5 sm:px-3 py-1.5 rounded-full text-[11px] font-extrabold tabular-nums whitespace-nowrap shrink-0">
                        <Star className="w-3 h-3 mref-star-gold shrink-0" />
                        <span>{item.totalPoints.toLocaleString('id-ID')} Poin</span>
                      </span>
                    </div>
                  );
                })}
              </div>
            )
          ) : activeIndividualRows.length === 0 ? (
            <div className="mref-card rounded-[20px] p-10 text-center space-y-2">
              <Trophy className="w-8 h-8 mx-auto mref-muted opacity-70" />
              <div className="text-sm font-extrabold mref-ink">
                {individualPool.length === 0
                  ? 'Belum ada akun anggota terdaftar'
                  : 'Anggota tidak ditemukan'}
              </div>
              <p className="text-xs mref-muted max-w-sm mx-auto">
                Ikuti kegiatan {groupTab === 'tk-ambalan' ? 'tingkat Ambalan' : 'tingkat Kwartir'} untuk mengumpulkan poin dan masuk papan peringkat!
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {visibleMemberRows.map((entry) => {
                const isMe = Boolean(highlightUid && entry.uid === highlightUid);
                return (
                  <button
                    key={entry.uid}
                    type="button"
                    onClick={() => onSelectEntry?.(entry)}
                    className={`w-full text-left mref-card-interactive rounded-[20px] px-4 py-2.5 flex items-center justify-between gap-3 cursor-pointer ${
                      isMe ? 'ring-2 ring-[#9b0923]/35' : ''
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <span className="w-5 text-center text-[15px] font-extrabold mref-ink tabular-nums shrink-0">
                        {entry.displayRank}
                      </span>
                      <LeaderboardAvatar
                        photoURL={entry.account.photoURL || entry.anggotaRecord?.foto}
                        name={entry.account.nama}
                        sizeClass="w-10 h-10 sm:w-11 sm:h-11"
                        textClass="text-xs"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span className="text-[13.5px] sm:text-sm font-extrabold mref-ink truncate">
                            {entry.account.nama}
                          </span>
                          {isMe && (
                            <span className="text-[10.5px] font-bold mref-accent shrink-0">
                              (Anda)
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] mref-muted truncate">
                          {entry.account.ambalan || fallbackAmbalan}
                          {groupTab === 'tk-ambalan' && entry.ambalanCheckInCount > 0
                            ? ` · ${entry.ambalanCheckInCount} hadir`
                            : groupTab === 'tk-kwartir' && entry.kwartirCheckInCount > 0
                              ? ` · ${entry.kwartirCheckInCount} hadir`
                              : ''}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                      <span className="mref-crimson-badge inline-flex items-center gap-1 px-2.5 sm:px-3 py-1.5 rounded-full text-[11px] font-extrabold tabular-nums whitespace-nowrap">
                        <Star className="w-3 h-3 mref-star-gold shrink-0" />
                        <span>{entry.displayPoints.toLocaleString('id-ID')} Poin</span>
                      </span>
                      <ChevronRight className="w-4 h-4 mref-accent shrink-0" strokeWidth={2.6} />
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {/* Total Footer Card (matches Screen 2 bottom card) */}
          <div className="mref-card rounded-[20px] px-4 sm:px-5 py-3.5 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <BarChart3 className="w-6 h-6 mref-accent shrink-0" strokeWidth={2.4} />
              <div className="leading-tight">
                <div className="text-[11px] font-medium mref-muted">
                  {isAmbalanTab ? 'Total Ambalan' : 'Total Anggota'}
                </div>
                <div className="text-[15px] sm:text-base font-extrabold mref-ink tabular-nums">
                  {isAmbalanTab
                    ? `${ambalanLeaderboard.length.toLocaleString('id-ID')} Ambalan`
                    : `${individualPool.length.toLocaleString('id-ID')} Anggota`}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {onOpenDirectory && (
                <button
                  type="button"
                  onClick={onOpenDirectory}
                  className="mref-pill inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-bold whitespace-nowrap cursor-pointer"
                >
                  <Users className="w-3.5 h-3.5 mref-accent" />
                  <span className="hidden sm:inline">Direktori</span>
                </button>
              )}
              {totalBaseRowsCount > 5 && (
                <button
                  type="button"
                  onClick={() => setShowAllRows((prev) => !prev)}
                  className="mref-crimson-btn inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-bold whitespace-nowrap cursor-pointer shrink-0"
                >
                  <span>{showAllRows ? 'Ringkas' : 'Lihat Semua'}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              )}
              {!hasMoreRows && totalBaseRowsCount <= 5 && !onOpenDirectory && (
                <span className="text-xs font-bold mref-muted tabular-nums">Semua tampil</span>
              )}
            </div>
          </div>

          {/* Search Bar */}
          <div className="relative">
            <Search className="w-4 h-4 mref-muted absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => onChangeSearch(e.target.value)}
              placeholder={
                isAmbalanTab
                  ? 'Cari nama ambalan atau pangkalan...'
                  : 'Cari nama anggota, NTA, atau ambalan...'
              }
              className="mref-input w-full pl-10 pr-9 py-2.5 rounded-full text-xs font-medium"
            />
            {search && (
              <button
                type="button"
                onClick={() => onChangeSearch('')}
                aria-label="Hapus pencarian"
                className="absolute right-3 top-1/2 -translate-y-1/2 p-0.5 mref-muted hover:mref-ink cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Right Column (Desktop): 3-Category Rank Summary + Activity History + Point Guide */}
        <div className={`${previewViewport === 'desktop' ? 'xl:col-span-4' : ''} space-y-4`}>
          <section className="mref-card rounded-[20px] p-5 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-sm font-extrabold mref-ink flex items-center gap-2">
                  <Trophy className="w-4 h-4 mref-accent shrink-0" />
                  <span>
                    {activeEntry.account.accountRole === 'ambalan'
                      ? 'Performa Ambalan'
                      : 'Poin Aktivitas Saya'}
                  </span>
                </h2>
                <p className="text-[11px] mref-muted mt-0.5">
                  Tingkat <span className="font-bold mref-accent">{activeEntry.tier.label}</span>
                </p>
              </div>
              <div className="text-right tabular-nums">
                <div className="text-2xl font-extrabold mref-accent leading-none">
                  {(activeEntry.account.accountRole === 'ambalan'
                    ? myAmbalanRank?.totalPoints ?? activeEntry.totalPoints
                    : activeEntry.totalPoints
                  ).toLocaleString('id-ID')}
                </div>
                <div className="text-[10px] font-semibold mref-muted mt-1">poin total</div>
              </div>
            </div>

            {/* 3-Category Rank Snapshot */}
            <div className="grid grid-cols-3 gap-2 text-center tabular-nums">
              <div className="rounded-[20px] mref-surface-muted p-2.5">
                <div className="text-sm font-extrabold mref-accent">
                  #{myAmbalanRank?.rank ?? '-'}
                </div>
                <div className="text-[10px] mref-muted leading-tight mt-0.5">Ambalan</div>
              </div>
              <div className="rounded-[20px] mref-surface-muted p-2.5">
                <div className="text-sm font-extrabold mref-ink">
                  {activeEntry.account.accountRole === 'ambalan'
                    ? `${myAmbalanRank?.beritaCount ?? 0}`
                    : `#${myTkAmbalanRank}`}
                </div>
                <div className="text-[10px] mref-muted leading-tight mt-0.5">
                  {activeEntry.account.accountRole === 'ambalan' ? 'Berita' : 'Tk. Ambalan'}
                </div>
              </div>
              <div className="rounded-[20px] mref-surface-muted p-2.5">
                <div className="text-sm font-extrabold mref-ink">
                  {activeEntry.account.accountRole === 'ambalan'
                    ? `${myAmbalanRank?.memberCount ?? 0}`
                    : `#${myTkKwartirRank}`}
                </div>
                <div className="text-[10px] mref-muted leading-tight mt-0.5">
                  {activeEntry.account.accountRole === 'ambalan' ? 'Anggota' : 'Tk. Kwartir'}
                </div>
              </div>
            </div>

            {/* Individual split bar */}
            {activeEntry.account.accountRole !== 'ambalan' && (
              <div className="grid grid-cols-2 gap-2 text-xs tabular-nums">
                <div className="rounded-[20px] mref-surface-muted px-3 py-2 flex items-center justify-between">
                  <span className="mref-muted text-[10.5px]">Tk. Ambalan</span>
                  <span className="font-extrabold mref-ink">{activeEntry.ambalanLevelPoints}</span>
                </div>
                <div className="rounded-[20px] mref-surface-muted px-3 py-2 flex items-center justify-between">
                  <span className="mref-muted text-[10.5px]">Tk. Kwartir</span>
                  <span className="font-extrabold mref-accent">{activeEntry.kwartirLevelPoints}</span>
                </div>
              </div>
            )}

            {activeEntry.tier.nextTierLabel && activeEntry.tier.nextTierPoints ? (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[11px] tabular-nums">
                  <span className="mref-muted">
                    Menuju <strong className="mref-ink">{activeEntry.tier.nextTierLabel}</strong>
                  </span>
                  <span className="font-bold mref-ink">
                    {activeEntry.totalPoints}/{activeEntry.tier.nextTierPoints}
                  </span>
                </div>
                <div className="w-full h-2 rounded-full mref-surface-muted overflow-hidden">
                  <div
                    style={{
                      width: `${progressPct}%`,
                      background: 'var(--mref-accent-gradient)',
                    }}
                    className="h-full rounded-full transition-all duration-300"
                  />
                </div>
              </div>
            ) : (
              <div className="flex items-center gap-1.5 text-xs font-bold mref-accent">
                <Medal className="w-4 h-4 shrink-0" />
                <span>Tingkat tertinggi tercapai (Pelopor)!</span>
              </div>
            )}

            <div className="flex items-center justify-between text-[11px] pt-1 mref-muted tabular-nums">
              <span className="inline-flex items-center gap-1 font-bold mref-ink">
                <Flame className="w-3.5 h-3.5 text-amber-500" />
                Streak {activeEntry.streak} hari
              </span>
              <span>Cek-in {activeEntry.checkInCount}x</span>
            </div>

            {/* Sumber Poin Pribadi */}
            <div className="pt-2.5 border-t mref-hairline grid grid-cols-3 gap-1.5 text-center tabular-nums">
              <div className="rounded-[20px] mref-surface-muted px-2 py-1.5">
                <div className="text-xs font-extrabold mref-ink">{activeEntry.appPoints}</div>
                <div className="text-[9.5px] mref-muted">Aplikasi</div>
              </div>
              <div className="rounded-[20px] mref-surface-muted px-2 py-1.5">
                <div className="text-xs font-extrabold mref-ink">{activeEntry.checkInPoints}</div>
                <div className="text-[9.5px] mref-muted">Cek-In</div>
              </div>
              <div className="rounded-[20px] mref-surface-muted px-2 py-1.5">
                <div className="text-xs font-extrabold mref-accent">{activeEntry.karierPoints}</div>
                <div className="text-[9.5px] mref-muted">SKU/Diklat</div>
              </div>
            </div>
          </section>

          {/* Lencana Pencapaian */}
          <section className="mref-card rounded-[20px] p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Award className="w-4 h-4 mref-accent shrink-0" />
                <h3 className="text-sm font-extrabold mref-ink">Lencana Pencapaian</h3>
              </div>
              <span className="text-[11px] mref-muted tabular-nums">
                {memberBadges.filter((b) => b.unlocked).length}/{memberBadges.length} diraih
              </span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {memberBadges.map((b) => (
                <div
                  key={b.id}
                  title={b.desc}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold border ${
                    b.unlocked
                      ? b.tone === 'amber'
                        ? 'bg-amber-500/15 text-amber-600 border-amber-500/30'
                        : b.tone === 'emerald'
                          ? 'bg-emerald-500/15 text-emerald-600 border-emerald-500/30'
                          : 'mref-crimson-badge border-transparent'
                      : 'mref-surface-muted mref-muted opacity-60 border-transparent'
                  }`}
                >
                  <Medal className="w-3 h-3 shrink-0" />
                  <span>{b.title}</span>
                </div>
              ))}
            </div>
          </section>

          {/* Activity History */}
          <section className="mref-card rounded-[20px] overflow-hidden">
            <div className="px-5 py-3.5 mref-divider flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <History className="w-4 h-4 mref-accent shrink-0" />
                <h3 className="text-sm font-extrabold mref-ink">Riwayat Aktivitas</h3>
              </div>
              <span className="text-[11px] mref-muted tabular-nums">
                {safeRecentActivities.length} catatan
              </span>
            </div>

            {safeRecentActivities.length === 0 ? (
              <div className="p-5 text-center space-y-1">
                <Activity className="w-5 h-5 mx-auto mref-muted" />
                <p className="text-xs mref-muted">
                  Baca berita atau ikuti kegiatan Ambalan &amp; Kwartir untuk mulai naik peringkat!
                </p>
              </div>
            ) : (
              <div>
                {(showAllLogs
                  ? safeRecentActivities
                  : safeRecentActivities.slice(0, 5)
                ).map((log, i, arr) => (
                  <div
                    key={log.id || i}
                    className={`px-5 py-3 flex items-center justify-between gap-3 ${
                      i < arr.length - 1 ? 'mref-divider' : ''
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-bold mref-ink truncate">{log.label}</div>
                      <div className="text-[10px] mref-muted tabular-nums">
                        {formatLogDate(log.timestamp)}
                      </div>
                    </div>
                    <span className="text-xs font-extrabold mref-accent tabular-nums shrink-0">
                      {Number(log.points ?? 0) >= 0 ? `+${Number(log.points ?? 0)}` : Number(log.points ?? 0)} poin
                    </span>
                  </div>
                ))}
                {safeRecentActivities.length > 5 && (
                  <div className="px-5 py-2.5 border-t mref-hairline text-center">
                    <button
                      type="button"
                      onClick={() => setShowAllLogs((prev) => !prev)}
                      className="text-xs font-bold mref-accent cursor-pointer"
                    >
                      {showAllLogs
                        ? 'Tampilkan Ringkas'
                        : `Lihat Semua (${safeRecentActivities.length})`}
                    </button>
                  </div>
                )}
              </div>
            )}
          </section>

          {/* Rules Summary for All 3 Categories */}
          <section className="mref-card rounded-[20px] p-5 space-y-2.5">
            <h3 className="text-xs font-extrabold mref-ink">Cara Mengumpulkan Poin</h3>
            <div className="space-y-2 text-[11px] mref-muted tabular-nums">
              <div className="flex items-center justify-between gap-2">
                <span>Berita Akun Ambalan (Poin Ambalan)</span>
                <span className="font-bold mref-accent">
                  +{ACTIVITY_POINT_RULES.PUBLISH_BERITA_AMBALAN}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span>Kegiatan Tk. Ambalan (Daftar / Hadir)</span>
                <span className="font-bold mref-ink">
                  +{ACTIVITY_POINT_RULES.AGENDA_AMBALAN_JOIN} / +{ACTIVITY_POINT_RULES.AGENDA_AMBALAN_CHECKIN}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span>Kegiatan Tk. Kwartir (Daftar / Hadir)</span>
                <span className="font-bold mref-ink">
                  +{ACTIVITY_POINT_RULES.AGENDA_KWARTIR_JOIN} / +{ACTIVITY_POINT_RULES.AGENDA_KWARTIR_CHECKIN}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span>Buka aplikasi harian (+streak)</span>
                <span className="font-bold mref-ink">
                  +{ACTIVITY_POINT_RULES.DAILY_LOGIN} (+{ACTIVITY_POINT_RULES.STREAK_BONUS})
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span>Baca &amp; bagikan berita</span>
                <span className="font-bold mref-ink">
                  +{ACTIVITY_POINT_RULES.READ_BERITA} / +{ACTIVITY_POINT_RULES.SHARE_BERITA}
                </span>
              </div>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};
