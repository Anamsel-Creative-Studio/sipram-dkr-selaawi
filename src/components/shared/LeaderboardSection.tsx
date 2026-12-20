import React, { useMemo, useState } from 'react';
import {
  Activity,
  ArrowRight,
  Award,
  BarChart3,
  Building2,
  CalendarDays,
  ChevronDown,
  ChevronRight,
  Newspaper,
  Star,
  Trophy,
  Users,
} from 'lucide-react';
import {
  ACTIVITY_POINT_RULES,
  AmbalanLeaderboardEntry,
  MemberLeaderboardEntry,
} from '../../utils/activityPoints';
import { EditorialSearchInput, getInitials } from './EditorialChrome';

export type LeaderboardSortMode = 'total' | 'app' | 'streak' | 'checkin';
type GroupTabId = 'poin-ambalan' | 'tk-ambalan' | 'tk-kwartir';

interface LeaderboardSectionProps {
  leaderboardEntries: MemberLeaderboardEntry[];
  filteredLeaderboard: MemberLeaderboardEntry[];
  ambalanLeaderboard?: AmbalanLeaderboardEntry[];
  accountsLoading: boolean;
  search: string;
  onChangeSearch: (value: string) => void;
  sortMode: LeaderboardSortMode;
  onChangeSort: (value: LeaderboardSortMode) => void;
  subtitle: string;
  fallbackAmbalan: string;
  highlightUid?: string;
  summarySlot?: React.ReactNode;
  historySlot?: React.ReactNode;
  onSelectEntry?: (entry: MemberLeaderboardEntry) => void;
  renderRowActions?: (entry: MemberLeaderboardEntry) => React.ReactNode;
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
      <svg
        viewBox="0 0 112 64"
        className={`${rank === 1 ? 'w-[96px] h-[54px]' : 'w-[80px] h-[46px]'} absolute pointer-events-none`}
        fill="none"
        aria-hidden="true"
      >
        <path d="M27 52C17 44 13 30 19 16" stroke={leafFill} strokeWidth="2.2" strokeLinecap="round" />
        <ellipse cx="18" cy="45" rx="6.5" ry="3.2" transform="rotate(28 18 45)" fill={leafFill} />
        <ellipse cx="13" cy="36" rx="6.8" ry="3.2" transform="rotate(14 13 36)" fill={leafHighlight} />
        <ellipse cx="12" cy="27" rx="6.5" ry="3.1" transform="rotate(-6 12 27)" fill={leafFill} />
        <ellipse cx="16" cy="18" rx="6.2" ry="3" transform="rotate(-28 16 18)" fill={leafHighlight} />
        <ellipse cx="22" cy="11" rx="5.5" ry="2.7" transform="rotate(-48 22 11)" fill={leafFill} />
        <ellipse cx="24" cy="40" rx="5.2" ry="2.5" transform="rotate(-26 24 40)" fill={leafHighlight} />
        <ellipse cx="20" cy="31" rx="5.2" ry="2.5" transform="rotate(-42 20 31)" fill={leafFill} />
        <ellipse cx="21" cy="22" rx="4.8" ry="2.3" transform="rotate(-58 21 22)" fill={leafHighlight} />

        <path d="M85 52C95 44 99 30 93 16" stroke={leafFill} strokeWidth="2.2" strokeLinecap="round" />
        <ellipse cx="94" cy="45" rx="6.5" ry="3.2" transform="rotate(-28 94 45)" fill={leafFill} />
        <ellipse cx="99" cy="36" rx="6.8" ry="3.2" transform="rotate(-14 99 36)" fill={leafHighlight} />
        <ellipse cx="100" cy="27" rx="6.5" ry="3.1" transform="rotate(6 100 27)" fill={leafFill} />
        <ellipse cx="96" cy="18" rx="6.2" ry="3" transform="rotate(28 96 18)" fill={leafHighlight} />
        <ellipse cx="90" cy="11" rx="5.5" ry="2.7" transform="rotate(48 90 11)" fill={leafFill} />
        <ellipse cx="88" cy="40" rx="5.2" ry="2.5" transform="rotate(26 88 40)" fill={leafHighlight} />
        <ellipse cx="92" cy="31" rx="5.2" ry="2.5" transform="rotate(42 92 31)" fill={leafFill} />
        <ellipse cx="91" cy="22" rx="4.8" ry="2.3" transform="rotate(58 91 22)" fill={leafHighlight} />
      </svg>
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

export const LeaderboardSection: React.FC<LeaderboardSectionProps> = ({
  leaderboardEntries,
  filteredLeaderboard,
  ambalanLeaderboard = [],
  accountsLoading,
  search,
  onChangeSearch,
  sortMode,
  onChangeSort,
  subtitle,
  fallbackAmbalan,
  highlightUid,
  summarySlot,
  historySlot,
  onSelectEntry,
  renderRowActions,
}) => {
  const [groupTab, setGroupTab] = useState<GroupTabId>('poin-ambalan');
  const [showAllRows, setShowAllRows] = useState(false);

  const isAmbalanTab = groupTab === 'poin-ambalan';
  const individualPool = useMemo(
    () => filteredLeaderboard.filter((e) => e.account.accountRole !== 'ambalan'),
    [filteredLeaderboard]
  );

  const activeIndividualRows = useMemo(() => {
    const key = groupTab === 'tk-ambalan' ? 'ambalanLevelPoints' : 'kwartirLevelPoints';
    return [...individualPool]
      .sort((a, b) => {
        if (b[key] !== a[key]) return b[key] - a[key];
        return b.totalPoints - a.totalPoints;
      })
      .map((entry, idx) => ({ ...entry, displayRank: idx + 1, displayPoints: entry[key] }));
  }, [individualPool, groupTab]);

  const filteredAmbalanRanking = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return ambalanLeaderboard;
    return ambalanLeaderboard.filter(
      (item) =>
        item.nama.toLowerCase().includes(q) || (item.pangkalan || '').toLowerCase().includes(q)
    );
  }, [ambalanLeaderboard, search]);

  const showAmbalanPodium = isAmbalanTab && !search.trim() && filteredAmbalanRanking.length >= 3;
  const showMemberPodium = !isAmbalanTab && !search.trim() && activeIndividualRows.length >= 3;

  const ambalanBaseRows = showAmbalanPodium
    ? filteredAmbalanRanking.slice(3)
    : filteredAmbalanRanking;
  const visibleAmbalanRows = showAllRows ? ambalanBaseRows : ambalanBaseRows.slice(0, 5);

  const memberBaseRows = showMemberPodium ? activeIndividualRows.slice(3) : activeIndividualRows;
  const visibleMemberRows = showAllRows ? memberBaseRows : memberBaseRows.slice(0, 5);
  const totalBaseRowsCount = isAmbalanTab ? ambalanBaseRows.length : memberBaseRows.length;

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* Section Header + Tahun 2026 Dropdown matching Screen 2 */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-0.5">
        <div className="min-w-0">
          <h2 className="text-[28px] sm:text-3xl font-extrabold tracking-tight mref-ink leading-none">
            Leaderboard
          </h2>
          <p className="text-xs mref-muted mt-1 tabular-nums">{subtitle}</p>
        </div>

        <div className="relative shrink-0">
          <CalendarDays className="w-3.5 h-3.5 mref-ink-secondary absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <select
            value={sortMode}
            onChange={(e) => onChangeSort(e.target.value as LeaderboardSortMode)}
            aria-label="Urutkan leaderboard"
            className="mref-pill pl-8 pr-7 py-2 rounded-full text-xs font-bold cursor-pointer appearance-none"
          >
            <option value="total">Tahun 2026</option>
            <option value="app">Poin App</option>
            <option value="streak">Streak Harian</option>
            <option value="checkin">Kehadiran</option>
          </select>
          <ChevronDown className="w-3.5 h-3.5 mref-ink-secondary absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
        </div>
      </div>

      {/* Top 3 Sculpted White Podium Cards */}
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
                  top ? 'mref-podium-card-top rounded-[20px] pt-10 pb-4.5 -mt-6' : 'mref-podium-card rounded-[20px] pt-8 pb-3.5'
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
                  <div className={`${top ? 'text-[13px] sm:text-[15px]' : 'text-[12px] sm:text-sm'} font-extrabold mref-ink truncate leading-tight`}>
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
                  top ? 'mref-podium-card-top rounded-[20px] pt-10 pb-4.5 -mt-6' : 'mref-podium-card rounded-[20px] pt-8 pb-3.5'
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
                  <div className={`${top ? 'text-[13px] sm:text-[15px]' : 'text-[12px] sm:text-sm'} font-extrabold mref-ink truncate leading-tight`}>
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

      {/* 3 Separate Floating Pill Tabs matching requested categories */}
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

      {/* Optional Personal Summary Slot */}
      {summarySlot}

      {/* Main List */}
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
            <p className="text-xs mref-muted max-w-md mx-auto">
              Publikasikan berita dengan sumber Ambalan atau buat Akun Ambalan untuk mulai membangun peringkat pangkalan.
            </p>
          </div>
        ) : (
          <div className="space-y-2.5">
            {visibleAmbalanRows.map((item) => (
              <div
                key={item.nama}
                className="mref-card rounded-[20px] px-4 py-3 flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <span className="w-5 text-center text-[15px] font-extrabold mref-ink tabular-nums shrink-0">
                    {item.rank}
                  </span>
                  <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-full mref-avatar-crimson-bg ring-2 ring-white flex items-center justify-center text-xs font-extrabold shrink-0 shadow-sm">
                    {getInitials(item.nama)}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-[13.5px] sm:text-sm font-extrabold mref-ink truncate">
                      {item.nama}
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
            ))}
          </div>
        )
      ) : activeIndividualRows.length === 0 ? (
        <div className="mref-card rounded-[20px] p-10 text-center space-y-2">
          <Trophy className="w-8 h-8 mx-auto mref-muted opacity-70" />
          <div className="text-sm font-extrabold mref-ink">
            {individualPool.length === 0
              ? 'Belum ada akun aplikasi anggota'
              : 'Tidak ada anggota yang sesuai pencarian'}
          </div>
          <p className="text-xs mref-muted max-w-md mx-auto">
            Anggota yang mengikuti kegiatan {groupTab === 'tk-ambalan' ? 'tingkat Ambalan' : 'tingkat Kwartir'} otomatis tampil di sini.
          </p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {visibleMemberRows.map((entry) => {
            const isMe = Boolean(highlightUid && entry.uid === highlightUid);
            return (
              <div
                key={entry.uid}
                className={`mref-card-interactive rounded-[20px] px-4 py-2.5 flex items-center justify-between gap-3 ${
                  isMe ? 'ring-2 ring-[#9b0923]/35' : ''
                }`}
              >
                <button
                  type="button"
                  onClick={() => onSelectEntry?.(entry)}
                  className="flex items-center gap-3 min-w-0 flex-1 text-left cursor-pointer"
                >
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
                        <span className="text-[10.5px] font-bold mref-accent shrink-0">(Anda)</span>
                      )}
                    </div>
                    <div className="text-[11px] mref-muted truncate">
                      {entry.account.ambalan || fallbackAmbalan}
                      {groupTab === 'tk-ambalan'
                        ? ` · ${entry.ambalanCheckInCount} hadir`
                        : ` · ${entry.kwartirCheckInCount} hadir`}
                    </div>
                  </div>
                </button>

                <div className="flex items-center gap-2 shrink-0">
                  <span className="mref-crimson-badge inline-flex items-center gap-1 px-2.5 sm:px-3 py-1.5 rounded-full text-[11px] font-extrabold tabular-nums whitespace-nowrap">
                    <Star className="w-3 h-3 mref-star-gold shrink-0" />
                    <span>{entry.displayPoints.toLocaleString('id-ID')} Poin</span>
                  </span>
                  {renderRowActions ? (
                    renderRowActions(entry)
                  ) : (
                    <ChevronRight className="w-4 h-4 mref-accent shrink-0" strokeWidth={2.6} />
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Total Footer Card matching Screen 2 */}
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
      </div>

      {/* Mobile Search Input */}
      <EditorialSearchInput
        value={search}
        onChange={onChangeSearch}
        placeholder={
          isAmbalanTab ? 'Cari ambalan atau pangkalan...' : 'Cari nama anggota, NTA, atau ambalan...'
        }
        className="md:hidden"
      />

      {historySlot}

      {/* Panduan Aturan Poin 3 Kategori */}
      <section className="mref-card rounded-[20px] p-5 space-y-3">
        <div className="flex items-center gap-2">
          <Activity className="w-4 h-4 mref-accent shrink-0" />
          <h3 className="text-sm font-extrabold mref-ink">
            Sistem Perolehan Poin (3 Kategori Peringkat)
          </h3>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          <div className="py-1">
            <div className="font-bold mref-accent tabular-nums">
              +{ACTIVITY_POINT_RULES.PUBLISH_BERITA_AMBALAN} poin / berita
            </div>
            <div className="mref-muted mt-0.5">Poin Ambalan dari berita Akun Ambalan</div>
          </div>
          <div className="py-1">
            <div className="font-bold text-amber-500 tabular-nums">
              +{ACTIVITY_POINT_RULES.AGENDA_AMBALAN_JOIN} / +{ACTIVITY_POINT_RULES.AGENDA_AMBALAN_CHECKIN} poin
            </div>
            <div className="mref-muted mt-0.5">Kegiatan &amp; Cek-In Tingkat Ambalan</div>
          </div>
          <div className="py-1">
            <div className="font-bold text-emerald-500 tabular-nums">
              +{ACTIVITY_POINT_RULES.AGENDA_KWARTIR_JOIN} / +{ACTIVITY_POINT_RULES.AGENDA_KWARTIR_CHECKIN} poin
            </div>
            <div className="mref-muted mt-0.5">Kegiatan &amp; Cek-In Tingkat Kwartir</div>
          </div>
          <div className="py-1">
            <div className="font-bold mref-ink tabular-nums">
              +{ACTIVITY_POINT_RULES.DAILY_LOGIN} &amp; +{ACTIVITY_POINT_RULES.READ_BERITA} poin
            </div>
            <div className="mref-muted mt-0.5">Aktif harian, baca &amp; bagikan berita</div>
          </div>
        </div>
      </section>
    </div>
  );
};
