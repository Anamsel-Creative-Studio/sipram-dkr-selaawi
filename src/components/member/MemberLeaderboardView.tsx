import React, { useMemo, useState } from 'react';
import {
  Activity,
  ArrowRight,
  BarChart3,
  CalendarDays,
  ChevronDown,
  ChevronRight,
  Flame,
  History,
  Medal,
  Search,
  Star,
  Trophy,
  Users,
  X,
} from 'lucide-react';
import { ACTIVITY_POINT_RULES, MemberLeaderboardEntry } from '../../utils/activityPoints';
import { getInitials } from '../shared/EditorialChrome';

export type MemberLeaderboardSort = 'total' | 'app' | 'streak' | 'checkin';
type GroupTabId = 'peringkat' | 'ambalan' | 'golongan';

interface MemberLeaderboardViewProps {
  leaderboardEntries: MemberLeaderboardEntry[];
  filteredLeaderboard: MemberLeaderboardEntry[];
  accountsLoading: boolean;
  search: string;
  onChangeSearch: (value: string) => void;
  sortMode: MemberLeaderboardSort;
  onChangeSort: (mode: MemberLeaderboardSort) => void;
  fallbackAmbalan: string;
  highlightUid?: string;
  activeEntry: MemberLeaderboardEntry;
  onSelectEntry?: (entry: MemberLeaderboardEntry) => void;
  headerRight?: React.ReactNode;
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
        className={`${rank === 1 ? 'w-[96px] h-[54px]' : 'w-[80px] h-[46px]'} absolute pointer-events-none drop-shadow-sm`}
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

function formatLogDate(iso: string): string {
  if (!iso) return '-';
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return iso;
  try {
    return new Intl.DateTimeFormat('id-ID', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    }).format(parsed);
  } catch {
    return iso;
  }
}

export const MemberLeaderboardView: React.FC<MemberLeaderboardViewProps> = ({
  leaderboardEntries,
  filteredLeaderboard,
  accountsLoading,
  search,
  onChangeSearch,
  sortMode,
  onChangeSort,
  fallbackAmbalan,
  highlightUid,
  activeEntry,
  onSelectEntry,
  headerRight,
}) => {
  const [groupTab, setGroupTab] = useState<GroupTabId>('peringkat');
  const [showAllRows, setShowAllRows] = useState(false);

  const showPodium = !search.trim() && groupTab === 'peringkat' && filteredLeaderboard.length >= 3;
  const podiumEntries = showPodium ? filteredLeaderboard.slice(0, 3) : [];
  const baseRows = showPodium ? filteredLeaderboard.slice(3) : filteredLeaderboard;
  const visibleRows = showAllRows ? baseRows : baseRows.slice(0, 5);
  const hasMoreRows = baseRows.length > visibleRows.length;

  const ambalanGroups = useMemo(() => {
    const map = new Map<string, { label: string; totalPoints: number; members: number }>();
    for (const entry of leaderboardEntries) {
      const label = (entry.account.ambalan || fallbackAmbalan).trim() || fallbackAmbalan;
      const prev = map.get(label) ?? { label, totalPoints: 0, members: 0 };
      prev.totalPoints += entry.totalPoints;
      prev.members += 1;
      map.set(label, prev);
    }
    return Array.from(map.values()).sort((a, b) => b.totalPoints - a.totalPoints);
  }, [leaderboardEntries, fallbackAmbalan]);

  const golonganGroups = useMemo(() => {
    const map = new Map<string, { label: string; totalPoints: number; members: number }>();
    for (const entry of leaderboardEntries) {
      const label = (entry.account.golongan || entry.anggotaRecord?.golongan || 'Penegak').trim();
      const prev = map.get(label) ?? { label, totalPoints: 0, members: 0 };
      prev.totalPoints += entry.totalPoints;
      prev.members += 1;
      map.set(label, prev);
    }
    return Array.from(map.values()).sort((a, b) => b.totalPoints - a.totalPoints);
  }, [leaderboardEntries]);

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
            Peringkat keaktifan {leaderboardEntries.length} anggota terdaftar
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
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 xl:gap-6 items-start">
        {/* Left/Main Column: Podium + Floating Pills + Ranking Cards */}
        <div className="xl:col-span-8 space-y-4 min-w-0">
          {/* Top 3 Podium (matches reference Screen 2 exactly) */}
          {showPodium && (
            <section className="pt-8 pb-1">
              <div className="grid grid-cols-3 gap-2 sm:gap-3.5 items-end max-w-2xl mx-auto">
                {/* Rank 2 (Left) */}
                {(() => {
                  const e2 = podiumEntries[1];
                  return (
                    <button
                      type="button"
                      onClick={() => onSelectEntry?.(e2)}
                      className="mref-podium-card rounded-[24px] px-2 sm:px-3.5 pt-8 pb-3.5 flex flex-col items-center text-center gap-2 relative cursor-pointer hover:scale-[1.02] transition-transform"
                    >
                      <div className="absolute -top-6 left-1/2 -translate-x-1/2">
                        <MedalLaurel rank={2} />
                      </div>
                      <LeaderboardAvatar
                        photoURL={e2.account.photoURL || e2.anggotaRecord?.foto}
                        name={e2.account.nama}
                        sizeClass="w-14 h-14 sm:w-[70px] sm:h-[70px]"
                        textClass="text-sm sm:text-base"
                        crimsonBackdrop
                      />
                      <div className="min-w-0 w-full space-y-0.5">
                        <div className="text-[12px] sm:text-sm font-extrabold mref-ink truncate leading-tight">
                          {e2.account.nama}
                        </div>
                        <div className="text-[10px] sm:text-[11px] mref-muted truncate">
                          {e2.account.ambalan || fallbackAmbalan}
                        </div>
                      </div>
                      <div className="mref-crimson-badge inline-flex items-center gap-1 px-2.5 sm:px-3 py-1 rounded-full text-[10px] sm:text-[11px] font-extrabold tabular-nums whitespace-nowrap">
                        <Star className="w-3 h-3 mref-star-gold shrink-0" />
                        <span>{e2.totalPoints.toLocaleString('id-ID')} Poin</span>
                      </div>
                    </button>
                  );
                })()}

                {/* Rank 1 (Center Elevated) */}
                {(() => {
                  const e1 = podiumEntries[0];
                  return (
                    <button
                      type="button"
                      onClick={() => onSelectEntry?.(e1)}
                      className="mref-podium-card-top rounded-[26px] px-2 sm:px-4 pt-10 pb-4.5 flex flex-col items-center text-center gap-2.5 relative -mt-6 cursor-pointer hover:scale-[1.02] transition-transform"
                    >
                      <div className="absolute -top-7 left-1/2 -translate-x-1/2">
                        <MedalLaurel rank={1} />
                      </div>
                      <LeaderboardAvatar
                        photoURL={e1.account.photoURL || e1.anggotaRecord?.foto}
                        name={e1.account.nama}
                        sizeClass="w-16 h-16 sm:w-[82px] sm:h-[82px]"
                        textClass="text-base sm:text-lg"
                        crimsonBackdrop
                      />
                      <div className="min-w-0 w-full space-y-0.5">
                        <div className="text-[13px] sm:text-[15px] font-extrabold mref-ink truncate leading-tight">
                          {e1.account.nama}
                        </div>
                        <div className="text-[10.5px] sm:text-xs mref-muted truncate">
                          {e1.account.ambalan || fallbackAmbalan}
                        </div>
                      </div>
                      <div className="mref-crimson-badge inline-flex items-center gap-1 px-3 sm:px-3.5 py-1.5 rounded-full text-[10.5px] sm:text-xs font-extrabold tabular-nums whitespace-nowrap">
                        <Star className="w-3 h-3 mref-star-gold shrink-0" />
                        <span>{e1.totalPoints.toLocaleString('id-ID')} Poin</span>
                      </div>
                    </button>
                  );
                })()}

                {/* Rank 3 (Right) */}
                {(() => {
                  const e3 = podiumEntries[2];
                  return (
                    <button
                      type="button"
                      onClick={() => onSelectEntry?.(e3)}
                      className="mref-podium-card rounded-[24px] px-2 sm:px-3.5 pt-8 pb-3.5 flex flex-col items-center text-center gap-2 relative cursor-pointer hover:scale-[1.02] transition-transform"
                    >
                      <div className="absolute -top-6 left-1/2 -translate-x-1/2">
                        <MedalLaurel rank={3} />
                      </div>
                      <LeaderboardAvatar
                        photoURL={e3.account.photoURL || e3.anggotaRecord?.foto}
                        name={e3.account.nama}
                        sizeClass="w-14 h-14 sm:w-[70px] sm:h-[70px]"
                        textClass="text-sm sm:text-base"
                        crimsonBackdrop
                      />
                      <div className="min-w-0 w-full space-y-0.5">
                        <div className="text-[12px] sm:text-sm font-extrabold mref-ink truncate leading-tight">
                          {e3.account.nama}
                        </div>
                        <div className="text-[10px] sm:text-[11px] mref-muted truncate">
                          {e3.account.ambalan || fallbackAmbalan}
                        </div>
                      </div>
                      <div className="mref-crimson-badge inline-flex items-center gap-1 px-2.5 sm:px-3 py-1 rounded-full text-[10px] sm:text-[11px] font-extrabold tabular-nums whitespace-nowrap">
                        <Star className="w-3 h-3 mref-star-gold shrink-0" />
                        <span>{e3.totalPoints.toLocaleString('id-ID')} Poin</span>
                      </div>
                    </button>
                  );
                })()}
              </div>
            </section>
          )}

          {/* 3 Separate Floating Segmented Pills (exact Screen 2 layout) */}
          <div className="grid grid-cols-3 gap-2.5 pt-1">
            {(
              [
                { id: 'peringkat', label: 'Peringkat', icon: Star },
                { id: 'ambalan', label: 'Ambalan', icon: Users },
                { id: 'golongan', label: 'Golongan', icon: BarChart3 },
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
                  className={`inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-full text-xs font-bold whitespace-nowrap cursor-pointer min-h-[42px] ${
                    active ? 'mref-pill-active' : 'mref-pill'
                  }`}
                >
                  <Icon className={`w-3.5 h-3.5 shrink-0 ${active ? 'fill-current' : ''}`} />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          {/* Main Tab Content */}
          {accountsLoading ? (
            <div className="mref-card rounded-3xl p-10 text-center space-y-2">
              <div className="w-7 h-7 mx-auto rounded-full border-2 border-rose-500/30 border-t-[#9b0923] animate-spin" />
              <div className="text-xs mref-muted">Memuat peringkat poin anggota...</div>
            </div>
          ) : groupTab === 'peringkat' ? (
            filteredLeaderboard.length === 0 ? (
              <div className="mref-card rounded-3xl p-10 text-center space-y-2">
                <Trophy className="w-8 h-8 mx-auto mref-muted opacity-70" />
                <div className="text-sm font-extrabold mref-ink">
                  {leaderboardEntries.length === 0
                    ? 'Belum ada akun aplikasi anggota'
                    : 'Anggota tidak ditemukan'}
                </div>
                <p className="text-xs mref-muted max-w-sm mx-auto">
                  {leaderboardEntries.length === 0
                    ? 'Anggota yang masuk ke Aplikasi Anggota otomatis tercatat dan mulai mengumpulkan poin.'
                    : 'Ubah kata kunci pencarian untuk melihat peringkat anggota lainnya.'}
                </p>
              </div>
            ) : (
              <div className="space-y-2.5">
                {visibleRows.map((entry) => {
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
                          {entry.rank}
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
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                        <span className="mref-crimson-badge inline-flex items-center gap-1 px-2.5 sm:px-3 py-1.5 rounded-full text-[11px] font-extrabold tabular-nums whitespace-nowrap">
                          <Star className="w-3 h-3 mref-star-gold shrink-0" />
                          <span>{entry.totalPoints.toLocaleString('id-ID')} Poin</span>
                        </span>
                        <ChevronRight className="w-4 h-4 mref-accent shrink-0" strokeWidth={2.6} />
                      </div>
                    </button>
                  );
                })}
              </div>
            )
          ) : (
            <div className="space-y-2.5">
              {(groupTab === 'ambalan' ? ambalanGroups : golonganGroups).map((grp, idx) => (
                <div
                  key={grp.label}
                  className="mref-card rounded-[20px] px-4 py-3 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <span className="w-5 text-center text-sm font-extrabold mref-ink tabular-nums shrink-0">
                      {idx + 1}
                    </span>
                    <div className="w-10 h-10 rounded-xl mref-crimson-icon flex items-center justify-center shrink-0">
                      {groupTab === 'ambalan' ? (
                        <Users className="w-5 h-5" />
                      ) : (
                        <BarChart3 className="w-5 h-5" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-extrabold mref-ink truncate">{grp.label}</div>
                      <div className="text-[11px] mref-muted tabular-nums">
                        {grp.members} anggota terdaftar
                      </div>
                    </div>
                  </div>
                  <span className="mref-crimson-badge inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-[11px] font-extrabold tabular-nums shrink-0">
                    <Star className="w-3 h-3 mref-star-gold shrink-0" />
                    <span>{grp.totalPoints.toLocaleString('id-ID')} Poin</span>
                  </span>
                </div>
              ))}
            </div>
          )}

          {/* Total Anggota Footer Card (matches Screen 2 bottom card) */}
          <div className="mref-card rounded-[22px] px-4 sm:px-5 py-3.5 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <BarChart3 className="w-6 h-6 mref-accent shrink-0" strokeWidth={2.4} />
              <div className="leading-tight">
                <div className="text-[11px] font-medium mref-muted">Total Anggota</div>
                <div className="text-[15px] sm:text-base font-extrabold mref-ink tabular-nums">
                  {leaderboardEntries.length.toLocaleString('id-ID')} Anggota
                </div>
              </div>
            </div>

            {groupTab === 'peringkat' && baseRows.length > 5 && (
              <button
                type="button"
                onClick={() => setShowAllRows((prev) => !prev)}
                className="mref-crimson-btn inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-bold whitespace-nowrap cursor-pointer shrink-0"
              >
                <span>{showAllRows ? 'Ringkas' : 'Lihat Semua'}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}
            {groupTab === 'peringkat' && !hasMoreRows && baseRows.length <= 5 && (
              <span className="text-xs font-bold mref-muted tabular-nums">
                Semua tampil
              </span>
            )}
          </div>

          {/* Search Bar tucked cleanly below/on demand for Peringkat */}
          {groupTab === 'peringkat' && (
            <div className="relative">
              <Search className="w-4 h-4 mref-muted absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={search}
                onChange={(e) => onChangeSearch(e.target.value)}
                placeholder="Cari nama anggota, NTA, atau ambalan..."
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
          )}
        </div>

        {/* Right Column (Desktop): Personal Points Card + Activity History + Point Guide */}
        <div className="xl:col-span-4 space-y-4">
          <section className="mref-card rounded-3xl p-5 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-sm font-extrabold mref-ink flex items-center gap-2">
                  <Trophy className="w-4 h-4 mref-accent shrink-0" />
                  <span>Poin Aktivitas Saya</span>
                </h2>
                <p className="text-[11px] mref-muted mt-0.5">
                  Tingkat <span className="font-bold mref-accent">{activeEntry.tier.label}</span>
                </p>
              </div>
              <div className="text-right tabular-nums">
                <div className="text-2xl font-extrabold mref-accent leading-none">
                  {activeEntry.totalPoints.toLocaleString('id-ID')}
                </div>
                <div className="text-[10px] font-semibold mref-muted mt-1">poin</div>
              </div>
            </div>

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

            <div className="grid grid-cols-3 gap-2 text-center tabular-nums">
              <div className="rounded-2xl mref-surface-muted p-2.5">
                <div className="text-sm font-extrabold mref-ink">#{activeEntry.rank}</div>
                <div className="text-[10px] mref-muted">Peringkat</div>
              </div>
              <div className="rounded-2xl mref-surface-muted p-2.5">
                <div className="text-sm font-extrabold mref-ink inline-flex items-center gap-0.5">
                  <Flame className="w-3.5 h-3.5 text-amber-500" />
                  <span>{activeEntry.streak}h</span>
                </div>
                <div className="text-[10px] mref-muted">Streak</div>
              </div>
              <div className="rounded-2xl mref-surface-muted p-2.5">
                <div className="text-sm font-extrabold mref-accent">{activeEntry.appPoints}</div>
                <div className="text-[10px] mref-muted">Poin App</div>
              </div>
            </div>
          </section>

          {/* Activity History */}
          <section className="mref-card rounded-3xl overflow-hidden">
            <div className="px-5 py-3.5 mref-divider flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <History className="w-4 h-4 mref-accent shrink-0" />
                <h3 className="text-sm font-extrabold mref-ink">Riwayat Aktivitas</h3>
              </div>
              <span className="text-[11px] mref-muted tabular-nums">
                {activeEntry.recentActivities.length} catatan
              </span>
            </div>

            {activeEntry.recentActivities.length === 0 ? (
              <div className="p-5 text-center space-y-1">
                <Activity className="w-5 h-5 mx-auto mref-muted" />
                <p className="text-xs mref-muted">
                  Baca berita atau daftar agenda untuk mulai mengumpulkan poin.
                </p>
              </div>
            ) : (
              <div>
                {activeEntry.recentActivities.slice(0, 5).map((log, i) => (
                  <div
                    key={log.id}
                    className={`px-5 py-3 flex items-center justify-between gap-3 ${
                      i < Math.min(5, activeEntry.recentActivities.length) - 1 ? 'mref-divider' : ''
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-bold mref-ink truncate">{log.label}</div>
                      <div className="text-[10px] mref-muted tabular-nums">
                        {formatLogDate(log.timestamp)}
                      </div>
                    </div>
                    <span className="text-xs font-extrabold mref-accent tabular-nums shrink-0">
                      {log.points >= 0 ? `+${log.points}` : log.points} poin
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Rules Summary */}
          <section className="mref-card rounded-3xl p-5 space-y-2.5">
            <h3 className="text-xs font-extrabold mref-ink">Cara Mendapatkan Poin</h3>
            <div className="space-y-2 text-[11px] mref-muted tabular-nums">
              <div className="flex items-center justify-between gap-2">
                <span>Buka aplikasi harian</span>
                <span className="font-bold mref-ink">+{ACTIVITY_POINT_RULES.DAILY_LOGIN}</span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span>Baca &amp; bagikan berita</span>
                <span className="font-bold mref-ink">
                  +{ACTIVITY_POINT_RULES.READ_BERITA} / +{ACTIVITY_POINT_RULES.SHARE_BERITA}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span>Daftar &amp; Cek-In agenda</span>
                <span className="font-bold mref-ink">
                  +{ACTIVITY_POINT_RULES.REGISTER_AGENDA} / +{ACTIVITY_POINT_RULES.CHECKIN_AGENDA}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span>Lengkapi profil anggota</span>
                <span className="font-bold mref-ink">+{ACTIVITY_POINT_RULES.COMPLETE_PROFILE}</span>
              </div>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};
