import React, { useId, useMemo, useState } from 'react';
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
  const uid = useId().replace(/:/g, '');

  const palette =
    rank === 1
      ? {
          metalLight: '#FFF5B8',
          metalMid: '#ECC03C',
          metalDark: '#9A690A',
          wingTop: '#FDE06B',
          wingBot: '#B87F12',
          ribStroke: '#734B05',
          ringFill: '#D91E28',
          ringText: '#FFF8DB',
          discCenter: '#FFFFFF',
          discEdge: '#F5ECE8',
          tunasFill: '#1B0E12',
          numFill: '#8C0B22',
          numStroke: '#FFFFFF',
          starFill: '#FACC15',
          glow: 'drop-shadow(0 5px 10px rgba(166, 110, 14, 0.36))',
          sizeClass: 'w-[112px] sm:w-[146px] h-[44px] sm:h-[58px]',
        }
      : rank === 2
        ? {
            metalLight: '#FFFFFF',
            metalMid: '#CBD5E1',
            metalDark: '#5B687A',
            wingTop: '#F1F5F9',
            wingBot: '#7B8797',
            ribStroke: '#334155',
            ringFill: '#181E26',
            ringText: '#F1F5F9',
            discCenter: '#E2232B',
            discEdge: '#9E1118',
            tunasFill: '#14080B',
            numFill: '#FFFFFF',
            numStroke: '#1E293B',
            starFill: '#E2E8F0',
            glow: 'drop-shadow(0 4px 8px rgba(51, 65, 85, 0.30))',
            sizeClass: 'w-[96px] sm:w-[122px] h-[38px] sm:h-[48px]',
          }
        : {
            metalLight: '#FFE3C6',
            metalMid: '#D48246',
            metalDark: '#6E3510',
            wingTop: '#F4B580',
            wingBot: '#944D1E',
            ribStroke: '#502408',
            ringFill: '#19212B',
            ringText: '#FFE8D1',
            discCenter: '#5187C2',
            discEdge: '#2E588C',
            tunasFill: '#0F1824',
            numFill: '#FFFFFF',
            numStroke: '#1E293B',
            starFill: '#F5B97A',
            glow: 'drop-shadow(0 4px 8px rgba(122, 56, 17, 0.30))',
            sizeClass: 'w-[94px] sm:w-[120px] h-[37px] sm:h-[47px]',
          };

  const wingGradId = `${uid}-wing`;
  const covertGradId = `${uid}-covert`;
  const bezelGradId = `${uid}-bezel`;
  const discGradId = `${uid}-disc`;
  const domeSheenId = `${uid}-dome`;
  const arcPathId = `${uid}-arc`;

  return (
    <div
      className="relative flex items-center justify-center select-none"
      style={{ filter: palette.glow }}
    >
      <svg
        viewBox="0 0 210 82"
        className={`${palette.sizeClass} overflow-visible pointer-events-none`}
        fill="none"
        aria-label={`Peringkat ${rank}`}
      >
        <defs>
          <linearGradient id={wingGradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={palette.metalLight} />
            <stop offset="45%" stopColor={palette.wingTop} />
            <stop offset="100%" stopColor={palette.wingBot} />
          </linearGradient>
          <linearGradient id={covertGradId} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor={palette.metalLight} />
            <stop offset="55%" stopColor={palette.metalMid} />
            <stop offset="100%" stopColor={palette.wingBot} />
          </linearGradient>
          <linearGradient id={bezelGradId} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor={palette.metalLight} />
            <stop offset="35%" stopColor={palette.metalMid} />
            <stop offset="72%" stopColor={palette.metalDark} />
            <stop offset="100%" stopColor={palette.wingTop} />
          </linearGradient>
          <radialGradient id={discGradId} cx="50%" cy="42%" r="60%">
            <stop offset="0%" stopColor={palette.discCenter} />
            <stop offset="100%" stopColor={palette.discEdge} />
          </radialGradient>
          <linearGradient id={domeSheenId} x1="0.2" y1="0" x2="0.8" y2="1">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.58" />
            <stop offset="42%" stopColor="#FFFFFF" stopOpacity="0.12" />
            <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
          </linearGradient>
          <path id={arcPathId} d="M 85 41 A 20.5 20.5 0 0 0 125 41" />
        </defs>

        {[false, true].map((mirrored) => (
          <g
            key={mirrored ? 'right' : 'left'}
            transform={mirrored ? 'translate(210, 0) scale(-1, 1)' : undefined}
          >
            <path
              d="M84 23 C64 17 34 20 8 14 C3.5 14.5 3.5 19.5 9.5 21.5 L80 26.5 Z"
              fill={`url(#${wingGradId})`}
              stroke={palette.ribStroke}
              strokeWidth="0.7"
              strokeLinejoin="round"
            />
            <path
              d="M81 26 L15 21.5 C10.8 22 10.8 26.8 16.5 28.2 L78 30.5 Z"
              fill={`url(#${wingGradId})`}
              stroke={palette.ribStroke}
              strokeWidth="0.7"
              strokeLinejoin="round"
            />
            <path
              d="M79 30 L24 28 C20 28.5 20 33 25.5 34.2 L77 34.8 Z"
              fill={`url(#${wingGradId})`}
              stroke={palette.ribStroke}
              strokeWidth="0.7"
              strokeLinejoin="round"
            />
            <path
              d="M78 34.2 L33.5 34 C29.8 34.6 29.8 38.8 35 39.8 L77 39 Z"
              fill={`url(#${wingGradId})`}
              stroke={palette.ribStroke}
              strokeWidth="0.7"
              strokeLinejoin="round"
            />
            <path
              d="M78 38.6 L44 39.5 C40.5 40.2 40.8 44 45.5 44.8 L79 43 Z"
              fill={`url(#${wingGradId})`}
              stroke={palette.ribStroke}
              strokeWidth="0.7"
              strokeLinejoin="round"
            />
            <path
              d="M80 42.5 L55 44.5 C52 45.2 52.5 48.6 57 49 L83 47 Z"
              fill={`url(#${wingGradId})`}
              stroke={palette.ribStroke}
              strokeWidth="0.7"
              strokeLinejoin="round"
            />
            <path
              d="M11 16.2 C35 21.2 62 19 80 23.5"
              stroke="#FFFFFF"
              strokeOpacity="0.82"
              strokeWidth="1.1"
              strokeLinecap="round"
            />
            <path
              d="M83 20.5 C71 19 59 20.5 52 24 C56.5 26 57 28.8 53 31 C58.5 32.8 59.5 35.8 56.5 38.5 C62 39.8 64.5 42.5 64 45.5 L83 47 Z"
              fill={`url(#${covertGradId})`}
              stroke={palette.ribStroke}
              strokeWidth="0.7"
              strokeLinejoin="round"
            />
            <path
              d="M59 24.5 C64 25.5 68 25 74 24 M58 29.8 C64 30.8 69 30.2 76 29 M60 35 C66 36 71 35.4 77 34.4 M65 40 C70 40.8 74 40.2 79 39.4"
              stroke={palette.ribStroke}
              strokeOpacity="0.6"
              strokeWidth="0.85"
              strokeLinecap="round"
            />
          </g>
        ))}

        <g>
          <path
            d="M 59 46 C 63 59 73 65 86 66 C 95 67 100 70 105 74 C 110 70 115 67 124 66 C 137 65 147 59 151 46 L 146.5 41.5 C 142 52 133 56.5 122 57.5 C 113 58.3 108 60.5 105 63 C 102 60.5 97 58.3 88 57.5 C 77 56.5 68 52 63.5 41.5 Z"
            fill={`url(#${bezelGradId})`}
            stroke={palette.ribStroke}
            strokeWidth="0.8"
            strokeLinejoin="round"
          />
          <path
            d="M 62 46 C 66 56.5 75 61 87 62 C 95 62.6 100 65 105 68.5 C 110 65 115 62.6 123 62 C 135 61 144 56.5 148 46 L 145.5 44 C 141.5 53 133 57.5 122 58.4 C 113.5 59 108 61.2 105 64 C 102 61.2 96.5 59 88 58.4 C 77 57.5 68.5 53 64.5 44 Z"
            fill="#D81E28"
          />
          <path
            d="M 61.5 48.5 C 65.5 59 74.5 63.8 86.5 64.8 C 94.8 65.4 99.8 68 105 71.8 C 110.2 68 115.2 65.4 123.5 64.8 C 135.5 63.8 144.5 59 148.5 48.5 L 147.2 46.8 C 143 56.8 134 61 122.8 61.8 C 114.5 62.4 109.5 64.8 105 68 C 100.5 64.8 95.5 62.4 87.2 61.8 C 76 61 67 56.8 62.8 46.8 Z"
            fill="#FFFFFF"
          />
        </g>

        <circle
          cx="105"
          cy="37"
          r="25"
          fill={`url(#${bezelGradId})`}
          stroke={palette.ribStroke}
          strokeWidth="0.9"
        />
        <circle cx="105" cy="37" r="22.4" fill={palette.ringFill} />
        <circle
          cx="105"
          cy="37"
          r="15.4"
          fill={`url(#${discGradId})`}
          stroke={palette.metalMid}
          strokeWidth="1.2"
        />

        <path
          d="M105 15.6 L106.2 18.2 L109 18.5 L106.9 20.4 L107.4 23.1 L105 21.8 L102.6 23.1 L103.1 20.4 L101 18.5 L103.8 18.2 Z"
          fill={palette.starFill}
          stroke={palette.ribStroke}
          strokeWidth="0.35"
          strokeLinejoin="round"
        />

        <g opacity={rank === 1 ? 0.16 : 0.24} fill={palette.tunasFill}>
          <path d="M104 26 C102.5 29 102 32.5 103.2 35.5 C101.2 35 98.5 36.2 98 38.5 C99.5 41.2 102.2 42 104 41 L104 47 L104.8 47 L104.8 31 C104.8 29 104.4 27.2 104 26 Z" />
          <path d="M106 26 C107.5 29 108 32.5 106.8 35.5 C108.8 35 111.5 36.2 112 38.5 C110.5 41.2 107.8 42 106 41 L106 47 L105.2 47 L105.2 31 C105.2 29 105.6 27.2 106 26 Z" />
        </g>

        <text
          fill={palette.ringText}
          fontFamily="'One UI Sans', 'One UI Sans App VF', 'OneUI Sans', system-ui, -apple-system, BlinkMacSystemFont, sans-serif"
          fontWeight="800"
          fontSize="4.7"
          letterSpacing="0.8"
        >
          <textPath href={`#${arcPathId}`} startOffset="50%" textAnchor="middle">
            {rank === 1 ? 'PERINGKAT I' : rank === 2 ? 'PERINGKAT II' : 'PERINGKAT III'}
          </textPath>
        </text>

        <text
          x="105"
          y="44.5"
          textAnchor="middle"
          fill={palette.numFill}
          stroke={palette.numStroke}
          strokeWidth="0.6"
          paintOrder="stroke"
          fontFamily="'One UI Sans', 'One UI Sans App VF', 'OneUI Sans', system-ui, -apple-system, BlinkMacSystemFont, sans-serif"
          fontWeight="900"
          fontSize={rank === 1 ? '21' : '19'}
        >
          {rank}
        </text>

        <ellipse
          cx="100"
          cy="27"
          rx="15"
          ry="9.5"
          fill={`url(#${domeSheenId})`}
          pointerEvents="none"
        />
      </svg>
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
