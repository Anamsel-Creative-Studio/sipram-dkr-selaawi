import React, { useId, useMemo, useState } from 'react';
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
import { MemberBrandHeading } from './MemberBrandHeading';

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
  appName?: string;
  appLogoUrl?: string;
  previewViewport?: 'desktop' | 'tablet' | 'mobile';
}

const MedalLaurel: React.FC<{ rank: 1 | 2 | 3; compact?: boolean }> = ({ rank, compact = false }) => {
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
          sizeClass: compact
            ? 'w-[82px] h-[32px]'
            : 'w-[82px] @md:w-[140px] h-[32px] @md:h-[56px]',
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
            sizeClass: compact
              ? 'w-[72px] h-[28px]'
              : 'w-[72px] @md:w-[118px] h-[28px] @md:h-[46px]',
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
            sizeClass: compact
              ? 'w-[70px] h-[28px]'
              : 'w-[70px] @md:w-[116px] h-[28px] @md:h-[45px]',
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

        {/* Left & Right Mirrored Pramuka Cast-Metal Wings */}
        {[false, true].map((mirrored) => (
          <g
            key={mirrored ? 'right' : 'left'}
            transform={mirrored ? 'translate(210, 0) scale(-1, 1)' : undefined}
          >
            {/* 6 Layered Rounded Embossed Feathers */}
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

            {/* Top Wing Edge Specular Highlight */}
            <path
              d="M11 16.2 C35 21.2 62 19 80 23.5"
              stroke="#FFFFFF"
              strokeOpacity="0.82"
              strokeWidth="1.1"
              strokeLinecap="round"
            />

            {/* Sculpted Shoulder & Covert Scale Feathers */}
            <path
              d="M83 20.5 C71 19 59 20.5 52 24 C56.5 26 57 28.8 53 31 C58.5 32.8 59.5 35.8 56.5 38.5 C62 39.8 64.5 42.5 64 45.5 L83 47 Z"
              fill={`url(#${covertGradId})`}
              stroke={palette.ribStroke}
              strokeWidth="0.7"
              strokeLinejoin="round"
            />
            {/* Engraved Covert Feather Scales */}
            <path
              d="M59 24.5 C64 25.5 68 25 74 24 M58 29.8 C64 30.8 69 30.2 76 29 M60 35 C66 36 71 35.4 77 34.4 M65 40 C70 40.8 74 40.2 79 39.4"
              stroke={palette.ribStroke}
              strokeOpacity="0.6"
              strokeWidth="0.85"
              strokeLinecap="round"
            />
          </g>
        ))}

        {/* Wavy Indonesian Merah-Putih Ribbon Below Medallion */}
        <g>
          {/* Metallic Outer Ribbon Frame */}
          <path
            d="M 59 46 C 63 59 73 65 86 66 C 95 67 100 70 105 74 C 110 70 115 67 124 66 C 137 65 147 59 151 46 L 146.5 41.5 C 142 52 133 56.5 122 57.5 C 113 58.3 108 60.5 105 63 C 102 60.5 97 58.3 88 57.5 C 77 56.5 68 52 63.5 41.5 Z"
            fill={`url(#${bezelGradId})`}
            stroke={palette.ribStroke}
            strokeWidth="0.8"
            strokeLinejoin="round"
          />
          {/* Upper Merah (Crimson Red) Stripe */}
          <path
            d="M 62 46 C 66 56.5 75 61 87 62 C 95 62.6 100 65 105 68.5 C 110 65 115 62.6 123 62 C 135 61 144 56.5 148 46 L 145.5 44 C 141.5 53 133 57.5 122 58.4 C 113.5 59 108 61.2 105 64 C 102 61.2 96.5 59 88 58.4 C 77 57.5 68.5 53 64.5 44 Z"
            fill="#D81E28"
          />
          {/* Lower Putih (Pure White) Stripe */}
          <path
            d="M 61.5 48.5 C 65.5 59 74.5 63.8 86.5 64.8 C 94.8 65.4 99.8 68 105 71.8 C 110.2 68 115.2 65.4 123.5 64.8 C 135.5 63.8 144.5 59 148.5 48.5 L 147.2 46.8 C 143 56.8 134 61 122.8 61.8 C 114.5 62.4 109.5 64.8 105 68 C 100.5 64.8 95.5 62.4 87.2 61.8 C 76 61 67 56.8 62.8 46.8 Z"
            fill="#FFFFFF"
          />
        </g>

        {/* Central Circular Pramuka Emblem Medallion */}
        <circle
          cx="105"
          cy="37"
          r="25"
          fill={`url(#${bezelGradId})`}
          stroke={palette.ribStroke}
          strokeWidth="0.9"
        />
        {/* Enamel Outer Ring */}
        <circle cx="105" cy="37" r="22.4" fill={palette.ringFill} />
        {/* Thin Metallic Inner Separator Ring */}
        <circle
          cx="105"
          cy="37"
          r="15.4"
          fill={`url(#${discGradId})`}
          stroke={palette.metalMid}
          strokeWidth="1.2"
        />

        {/* Top Rank 5-Point Star on Enamel Ring */}
        <path
          d="M105 15.6 L106.2 18.2 L109 18.5 L106.9 20.4 L107.4 23.1 L105 21.8 L102.6 23.1 L103.1 20.4 L101 18.5 L103.8 18.2 Z"
          fill={palette.starFill}
          stroke={palette.ribStroke}
          strokeWidth="0.35"
          strokeLinejoin="round"
        />

        {/* Twin Tunas Kelapa Silhouette Watermark inside Disc */}
        <g opacity={rank === 1 ? 0.16 : 0.24} fill={palette.tunasFill}>
          <path d="M104 26 C102.5 29 102 32.5 103.2 35.5 C101.2 35 98.5 36.2 98 38.5 C99.5 41.2 102.2 42 104 41 L104 47 L104.8 47 L104.8 31 C104.8 29 104.4 27.2 104 26 Z" />
          <path d="M106 26 C107.5 29 108 32.5 106.8 35.5 C108.8 35 111.5 36.2 112 38.5 C110.5 41.2 107.8 42 106 41 L106 47 L105.2 47 L105.2 31 C105.2 29 105.6 27.2 106 26 Z" />
        </g>

        {/* Curved Label Along Bottom Enamel Ring */}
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

        {/* Prominent Centered Rank Number */}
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

        {/* Glossy Epoxy Pin Dome Highlight */}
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
  appName,
  appLogoUrl,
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
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="min-w-0">
          <MemberBrandHeading appName={appName} appLogoUrl={appLogoUrl} />
          <p
            className={`text-xs mref-muted mt-1 tabular-nums ${
              previewViewport === 'mobile' ? 'hidden' : 'hidden @md:block'
            }`}
          >
            {isAmbalanTab
              ? `Peringkat Poin Ambalan dari ${ambalanLeaderboard.length} pangkalan & ambalan`
              : groupTab === 'tk-ambalan'
                ? 'Peringkat poin individu kegiatan tingkat Ambalan'
                : 'Peringkat poin individu kegiatan tingkat Kwartir'}
          </p>
        </div>

        <div className="flex items-center gap-1.5 @md:gap-2 shrink-0">
          <div className="relative">
            <CalendarDays className="w-3.5 h-3.5 mref-ink-secondary absolute left-2.5 @md:left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <select
              value={sortMode}
              onChange={(e) => onChangeSort(e.target.value as MemberLeaderboardSort)}
              aria-label="Filter urutan leaderboard"
              className="mref-pill pl-7 @md:pl-8 pr-6 @md:pr-7 py-1.5 @md:py-2 rounded-full text-[11px] @md:text-xs font-bold cursor-pointer appearance-none"
            >
              <option value="total">Tahun 2026</option>
              <option value="app">Poin App</option>
              <option value="streak">Streak Harian</option>
              <option value="checkin">Kehadiran</option>
            </select>
            <ChevronDown className="w-3.5 h-3.5 mref-ink-secondary absolute right-2 @md:right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>
          {headerRight}
        </div>
      </div>

      {/* Responsive Desktop 2-column split */}
      <div
        className={`grid grid-cols-1 ${
          previewViewport === 'desktop' ? '@5xl:grid-cols-12 @5xl:gap-6' : ''
        } gap-5 items-start`}
      >
        {/* Left/Main Column: Podium + 3 Category Pills + Ranking Cards */}
        <div className={`${previewViewport === 'desktop' ? '@5xl:col-span-8' : ''} space-y-4 min-w-0`}>
          {/* Top 3 Podium — Ambalan */}
          {showAmbalanPodium && (
            <section className="pt-6 @md:pt-8 pb-1">
              <div className="grid grid-cols-3 gap-1.5 @md:gap-3.5 items-end max-w-2xl mx-auto">
                {[
                  { item: filteredAmbalanRanking[1], rank: 2 as const, top: false },
                  { item: filteredAmbalanRanking[0], rank: 1 as const, top: true },
                  { item: filteredAmbalanRanking[2], rank: 3 as const, top: false },
                ].map(({ item, rank, top }) => (
                  <div
                    key={item.nama}
                    className={`${
                      top
                        ? 'mref-podium-card-top rounded-[16px] @md:rounded-[20px] pt-7 @md:pt-10 pb-3 @md:pb-4.5 -mt-4 @md:-mt-6'
                        : 'mref-podium-card rounded-[16px] @md:rounded-[20px] pt-6 @md:pt-8 pb-2.5 @md:pb-3.5'
                    } px-1.5 @md:px-3.5 flex flex-col items-center text-center gap-1.5 @md:gap-2 relative min-w-0`}
                  >
                    <div
                      className={`absolute ${
                        top ? '-top-4 @md:-top-7' : '-top-3.5 @md:-top-6'
                      } left-1/2 -translate-x-1/2`}
                    >
                      <MedalLaurel rank={rank} compact={previewViewport === 'mobile'} />
                    </div>
                    <div
                      className={`${
                        top
                          ? 'w-11 h-11 @md:w-[80px] @md:h-[80px] text-sm @md:text-lg'
                          : 'w-10 h-10 @md:w-[68px] @md:h-[68px] text-xs @md:text-base'
                      } rounded-full mref-avatar-crimson-bg ring-2 ring-white shadow-md flex items-center justify-center font-extrabold shrink-0`}
                    >
                      {getInitials(item.nama)}
                    </div>
                    <div className="min-w-0 w-full space-y-0.5">
                      <div
                        className={`${
                          top ? 'text-[11.5px] @md:text-[15px]' : 'text-[11px] @md:text-sm'
                        } font-extrabold mref-ink truncate leading-tight`}
                      >
                        {item.nama}
                      </div>
                      <div className="text-[9.5px] @md:text-[11px] mref-muted truncate tabular-nums">
                        {item.beritaCount} berita · {item.memberCount}
                      </div>
                    </div>
                    <div className="mref-crimson-badge max-w-full inline-flex items-center justify-center gap-1 px-2 @md:px-3 py-0.5 @md:py-1 rounded-full text-[9.5px] @md:text-[11px] font-extrabold tabular-nums whitespace-nowrap">
                      <Star className="w-2.5 h-2.5 @md:w-3 @md:h-3 mref-star-gold shrink-0" />
                      <span className="truncate">
                        {item.totalPoints.toLocaleString('id-ID')}
                        <span className={previewViewport === 'mobile' ? 'hidden' : 'hidden @md:inline'}>
                          {' '}Poin
                        </span>
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Top 3 Podium — Individual (Tk. Ambalan / Tk. Kwartir) */}
          {showMemberPodium && (
            <section className="pt-6 @md:pt-8 pb-1">
              <div className="grid grid-cols-3 gap-1.5 @md:gap-3.5 items-end max-w-2xl mx-auto">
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
                        ? 'mref-podium-card-top rounded-[16px] @md:rounded-[20px] pt-7 @md:pt-10 pb-3 @md:pb-4.5 -mt-4 @md:-mt-6'
                        : 'mref-podium-card rounded-[16px] @md:rounded-[20px] pt-6 @md:pt-8 pb-2.5 @md:pb-3.5'
                    } px-1.5 @md:px-3.5 flex flex-col items-center text-center gap-1.5 @md:gap-2 relative min-w-0 cursor-pointer transition-colors`}
                  >
                    <div
                      className={`absolute ${
                        top ? '-top-4 @md:-top-7' : '-top-3.5 @md:-top-6'
                      } left-1/2 -translate-x-1/2`}
                    >
                      <MedalLaurel rank={rank} compact={previewViewport === 'mobile'} />
                    </div>
                    <LeaderboardAvatar
                      photoURL={entry.account.photoURL || entry.anggotaRecord?.foto}
                      name={entry.account.nama}
                      sizeClass={
                        top
                          ? 'w-11 h-11 @md:w-[80px] @md:h-[80px]'
                          : 'w-10 h-10 @md:w-[68px] @md:h-[68px]'
                      }
                      textClass={top ? 'text-xs @md:text-lg' : 'text-xs @md:text-base'}
                      crimsonBackdrop
                    />
                    <div className="min-w-0 w-full space-y-0.5">
                      <div
                        className={`${
                          top ? 'text-[11.5px] @md:text-[15px]' : 'text-[11px] @md:text-sm'
                        } font-extrabold mref-ink truncate leading-tight`}
                      >
                        {entry.account.nama}
                      </div>
                      <div className="text-[9.5px] @md:text-[11px] mref-muted truncate">
                        {entry.account.ambalan || fallbackAmbalan}
                      </div>
                    </div>
                    <div className="mref-crimson-badge max-w-full inline-flex items-center justify-center gap-1 px-2 @md:px-3 py-0.5 @md:py-1 rounded-full text-[9.5px] @md:text-[11px] font-extrabold tabular-nums whitespace-nowrap">
                      <Star className="w-2.5 h-2.5 @md:w-3 @md:h-3 mref-star-gold shrink-0" />
                      <span className="truncate">
                        {entry.displayPoints.toLocaleString('id-ID')}
                        <span className={previewViewport === 'mobile' ? 'hidden' : 'hidden @md:inline'}>
                          {' '}Poin
                        </span>
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            </section>
          )}

          {/* 3 Separate Floating Segmented Pills — EXACT 3 REQUESTED CATEGORIES */}
          <div className="grid grid-cols-3 gap-1.5 @md:gap-2.5 pt-1">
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
                  className={`min-w-0 inline-flex items-center justify-center gap-1 @md:gap-1.5 py-2 @md:py-2.5 px-1.5 @md:px-3 rounded-full text-[10px] @md:text-xs font-bold whitespace-nowrap cursor-pointer min-h-[38px] @md:min-h-[42px] ${
                    active ? 'mref-pill-active' : 'mref-pill'
                  }`}
                >
                  <Icon className="w-3 h-3 @md:w-3.5 @md:h-3.5 shrink-0" />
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
                      className={`mref-card rounded-[20px] px-3 @md:px-4 py-2.5 @md:py-3 flex items-center justify-between gap-2.5 @md:gap-3 ${
                        isMyAmbalan ? 'ring-2 ring-[#9b0923]/35' : ''
                      }`}
                    >
                      <div className="flex items-center gap-2.5 @md:gap-3 min-w-0 flex-1">
                        <span className="w-5 text-center text-[14px] @md:text-[15px] font-extrabold mref-ink tabular-nums shrink-0">
                          {item.rank}
                        </span>
                        <div className="w-9 h-9 @md:w-11 @md:h-11 rounded-full mref-avatar-crimson-bg ring-2 ring-white flex items-center justify-center text-xs font-extrabold shrink-0 shadow-sm">
                          {getInitials(item.nama)}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span className="text-[13px] @md:text-sm font-extrabold mref-ink truncate">
                              {item.nama}
                            </span>
                            {isMyAmbalan && (
                              <span className="text-[10px] @md:text-[10.5px] font-bold mref-accent shrink-0">
                                (Ambalan Anda)
                              </span>
                            )}
                          </div>
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10.5px] @md:text-[11px] mref-muted tabular-nums">
                            <span className="inline-flex items-center gap-1">
                              <Newspaper className="w-3 h-3 mref-accent" />
                              {item.beritaCount} berita (+{item.beritaPoints})
                            </span>
                            <span>·</span>
                            <span>{item.memberCount} anggota</span>
                          </div>
                        </div>
                      </div>

                      <span className="mref-crimson-badge inline-flex items-center gap-1 px-2 @md:px-3 py-1 @md:py-1.5 rounded-full text-[10.5px] @md:text-[11px] font-extrabold tabular-nums whitespace-nowrap shrink-0">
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
                    className={`w-full text-left mref-card-interactive rounded-[20px] px-3 @md:px-4 py-2.5 flex items-center justify-between gap-2.5 @md:gap-3 cursor-pointer ${
                      isMe ? 'ring-2 ring-[#9b0923]/35' : ''
                    }`}
                  >
                    <div className="flex items-center gap-2.5 @md:gap-3 min-w-0 flex-1">
                      <span className="w-5 text-center text-[14px] @md:text-[15px] font-extrabold mref-ink tabular-nums shrink-0">
                        {entry.displayRank}
                      </span>
                      <LeaderboardAvatar
                        photoURL={entry.account.photoURL || entry.anggotaRecord?.foto}
                        name={entry.account.nama}
                        sizeClass="w-9 h-9 @md:w-11 @md:h-11"
                        textClass="text-xs"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span className="text-[13px] @md:text-sm font-extrabold mref-ink truncate">
                            {entry.account.nama}
                          </span>
                          {isMe && (
                            <span className="text-[10px] @md:text-[10.5px] font-bold mref-accent shrink-0">
                              (Anda)
                            </span>
                          )}
                        </div>
                        <div className="text-[10.5px] @md:text-[11px] mref-muted truncate">
                          {entry.account.ambalan || fallbackAmbalan}
                          {groupTab === 'tk-ambalan' && entry.ambalanCheckInCount > 0
                            ? ` · ${entry.ambalanCheckInCount} hadir`
                            : groupTab === 'tk-kwartir' && entry.kwartirCheckInCount > 0
                              ? ` · ${entry.kwartirCheckInCount} hadir`
                              : ''}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 @md:gap-2 shrink-0">
                      <span className="mref-crimson-badge inline-flex items-center gap-1 px-2 @md:px-3 py-1 @md:py-1.5 rounded-full text-[10.5px] @md:text-[11px] font-extrabold tabular-nums whitespace-nowrap">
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
          <div className="mref-card rounded-[20px] px-3.5 @md:px-5 py-3.5 flex items-center justify-between gap-2.5">
            <div className="flex items-center gap-2.5 @md:gap-3 min-w-0">
              <BarChart3 className="w-5 h-5 @md:w-6 @md:h-6 mref-accent shrink-0" strokeWidth={2.4} />
              <div className="leading-tight min-w-0">
                <div className="text-[11px] font-medium mref-muted">
                  {isAmbalanTab ? 'Total Ambalan' : 'Total Anggota'}
                </div>
                <div className="text-[14px] @md:text-base font-extrabold mref-ink tabular-nums truncate">
                  {isAmbalanTab
                    ? `${ambalanLeaderboard.length.toLocaleString('id-ID')} Ambalan`
                    : `${individualPool.length.toLocaleString('id-ID')} Anggota`}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1.5 @md:gap-2 shrink-0">
              {onOpenDirectory && (
                <button
                  type="button"
                  onClick={onOpenDirectory}
                  className="mref-pill inline-flex items-center gap-1.5 px-3 @md:px-3.5 py-2 rounded-full text-xs font-bold whitespace-nowrap cursor-pointer"
                >
                  <Users className="w-3.5 h-3.5 mref-accent" />
                  <span className={previewViewport === 'mobile' ? 'hidden' : 'hidden @md:inline'}>
                    Direktori
                  </span>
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
        <div className={`${previewViewport === 'desktop' ? '@5xl:col-span-4' : ''} space-y-4`}>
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
