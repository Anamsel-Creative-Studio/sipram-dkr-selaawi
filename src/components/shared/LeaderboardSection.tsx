import React from 'react';
import { Activity, Flame, Trophy } from 'lucide-react';
import { ACTIVITY_POINT_RULES, MemberLeaderboardEntry } from '../../utils/activityPoints';
import { EditorialAvatar, EditorialSearchInput } from './EditorialChrome';

export type LeaderboardSortMode = 'total' | 'app' | 'streak' | 'checkin';

interface LeaderboardSectionProps {
  leaderboardEntries: MemberLeaderboardEntry[];
  filteredLeaderboard: MemberLeaderboardEntry[];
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

export const LeaderboardSection: React.FC<LeaderboardSectionProps> = ({
  leaderboardEntries,
  filteredLeaderboard,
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
  const topMax = Math.max(1, leaderboardEntries[0]?.totalPoints ?? 1);

  return (
    <div className="space-y-6">
      {/* Mobile Search Input */}
      <EditorialSearchInput
        value={search}
        onChange={onChangeSearch}
        placeholder="Cari nama anggota, NTA, atau ambalan..."
        className="md:hidden"
      />

      {/* Section Header + Sort Control */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-1">
        <div>
          <div className="flex items-center gap-2">
            <Trophy className="w-5 h-5 text-amber-500 shrink-0" />
            <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight news-ink">
              Leaderboard
            </h2>
          </div>
          <p className="text-xs news-muted mt-0.5 tabular-nums">{subtitle}</p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <div className="news-pill-filter px-3 py-1.5 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 news-muted">
            <span>Tahun 2026</span>
          </div>
          <select
            value={sortMode}
            onChange={(e) => onChangeSort(e.target.value as LeaderboardSortMode)}
            aria-label="Urutkan leaderboard"
            className="news-input px-3 py-1.5 rounded-full text-xs font-semibold"
          >
            <option value="total">Total Poin</option>
            <option value="app">Poin Aplikasi</option>
            <option value="streak">Streak Harian</option>
            <option value="checkin">Kehadiran Agenda</option>
          </select>
        </div>
      </div>

      {/* TOP 3 PODIUM SECTION (Matches Reference Image) */}
      {leaderboardEntries.length >= 3 && !search && (
        <section className="news-card rounded-3xl p-6 sm:p-8 relative overflow-hidden bg-gradient-to-b from-rose-500/5 via-transparent to-transparent">
          <div className="grid grid-cols-3 gap-3 sm:gap-6 items-end max-w-xl mx-auto pt-4 pb-2">
            {/* Rank 2 (Left) */}
            {(() => {
              const entry2 = leaderboardEntries[1];
              if (!entry2) return null;
              return (
                <div
                  onClick={() => onSelectEntry?.(entry2)}
                  className="flex flex-col items-center text-center space-y-2 cursor-pointer group pb-2"
                >
                  <div className="relative">
                    <EditorialAvatar
                      photoURL={entry2.account.photoURL || entry2.anggotaRecord?.foto}
                      name={entry2.account.nama}
                      sizeClass="w-16 h-16 sm:w-20 sm:h-20"
                      textClass="text-sm sm:text-base"
                    />
                    <div className="absolute -bottom-1 -right-1 w-6 h-6 rounded-full bg-slate-300 text-slate-800 text-[11px] font-extrabold flex items-center justify-center shadow-md border-2 border-white">
                      2
                    </div>
                  </div>
                  <div className="min-w-0 space-y-0.5">
                    <div className="text-xs sm:text-sm font-extrabold news-ink truncate max-w-[100px] sm:max-w-[130px] group-hover:news-accent transition-colors">
                      {entry2.account.nama}
                    </div>
                    <div className="text-[10px] sm:text-[11px] news-muted truncate max-w-[100px] sm:max-w-[130px]">
                      {entry2.account.ambalan || fallbackAmbalan}
                    </div>
                  </div>
                  <div className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-[11px] font-bold bg-amber-500/10 text-amber-500 border border-amber-500/20 shadow-sm tabular-nums">
                    <span>★</span>
                    <span>{entry2.totalPoints.toLocaleString('id-ID')} Poin</span>
                  </div>
                </div>
              );
            })()}

            {/* Rank 1 (Center - Elevated) */}
            {(() => {
              const entry1 = leaderboardEntries[0];
              if (!entry1) return null;
              return (
                <div
                  onClick={() => onSelectEntry?.(entry1)}
                  className="flex flex-col items-center text-center space-y-2.5 cursor-pointer group -mt-6"
                >
                  <div className="relative">
                    <div className="absolute -top-7 left-1/2 -translate-x-1/2 text-amber-400 animate-bounce">
                      👑
                    </div>
                    <EditorialAvatar
                      photoURL={entry1.account.photoURL || entry1.anggotaRecord?.foto}
                      name={entry1.account.nama}
                      sizeClass="w-20 h-20 sm:w-24 sm:h-24 ring-4 ring-amber-400/40"
                      textClass="text-base sm:text-lg"
                    />
                    <div className="absolute -bottom-1 -right-1 w-7 h-7 rounded-full bg-amber-500 text-white text-xs font-extrabold flex items-center justify-center shadow-lg border-2 border-white">
                      1
                    </div>
                  </div>
                  <div className="min-w-0 space-y-0.5">
                    <div className="text-sm sm:text-base font-extrabold news-ink truncate max-w-[110px] sm:max-w-[150px] group-hover:news-accent transition-colors">
                      {entry1.account.nama}
                    </div>
                    <div className="text-[11px] news-muted truncate max-w-[110px] sm:max-w-[150px]">
                      {entry1.account.ambalan || fallbackAmbalan}
                    </div>
                  </div>
                  <div className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-full text-xs font-extrabold bg-amber-500 text-white shadow-md tabular-nums">
                    <span>★</span>
                    <span>{entry1.totalPoints.toLocaleString('id-ID')} Poin</span>
                  </div>
                </div>
              );
            })()}

            {/* Rank 3 (Right) */}
            {(() => {
              const entry3 = leaderboardEntries[2];
              if (!entry3) return null;
              return (
                <div
                  onClick={() => onSelectEntry?.(entry3)}
                  className="flex flex-col items-center text-center space-y-2 cursor-pointer group pb-2"
                >
                  <div className="relative">
                    <EditorialAvatar
                      photoURL={entry3.account.photoURL || entry3.anggotaRecord?.foto}
                      name={entry3.account.nama}
                      sizeClass="w-16 h-16 sm:w-20 sm:h-20"
                      textClass="text-sm sm:text-base"
                    />
                    <div className="absolute -bottom-1 -right-1 w-6 h-6 rounded-full bg-amber-700/80 text-white text-[11px] font-extrabold flex items-center justify-center shadow-md border-2 border-white">
                      3
                    </div>
                  </div>
                  <div className="min-w-0 space-y-0.5">
                    <div className="text-xs sm:text-sm font-extrabold news-ink truncate max-w-[100px] sm:max-w-[130px] group-hover:news-accent transition-colors">
                      {entry3.account.nama}
                    </div>
                    <div className="text-[10px] sm:text-[11px] news-muted truncate max-w-[100px] sm:max-w-[130px]">
                      {entry3.account.ambalan || fallbackAmbalan}
                    </div>
                  </div>
                  <div className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-[11px] font-bold bg-amber-500/10 text-amber-500 border border-amber-500/20 shadow-sm tabular-nums">
                    <span>★</span>
                    <span>{entry3.totalPoints.toLocaleString('id-ID')} Poin</span>
                  </div>
                </div>
              );
            })()}
          </div>
        </section>
      )}

      {/* Filter Category Tabs matching Reference ("Peringkat", "Kuartir", "Golongan") */}
      <div className="flex items-center gap-2 overflow-x-auto news-no-scrollbar pb-1 px-1">
        <button
          type="button"
          className="news-pill-filter-active px-4 py-2 rounded-full text-xs font-bold inline-flex items-center gap-1.5 shrink-0"
        >
          <span>⭐ Peringkat</span>
        </button>
        <button
          type="button"
          className="news-pill-filter px-4 py-2 rounded-full text-xs font-bold inline-flex items-center gap-1.5 shrink-0 news-muted"
        >
          <span>🏛️ Kuartir</span>
        </button>
        <button
          type="button"
          className="news-pill-filter px-4 py-2 rounded-full text-xs font-bold inline-flex items-center gap-1.5 shrink-0 news-muted"
        >
          <span>🎯 Golongan</span>
        </button>
      </div>

      {/* Optional Personal Summary Slot (Member App) */}
      {summarySlot}

      {/* Main Ranking List */}
      <section className="news-card rounded-3xl overflow-hidden">
        {accountsLoading ? (
          <div className="p-10 text-center space-y-2">
            <div className="w-7 h-7 mx-auto rounded-full border-2 border-rose-500/30 border-t-rose-500 animate-spin" />
            <div className="text-xs news-muted">Memuat peringkat poin anggota...</div>
          </div>
        ) : filteredLeaderboard.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <Trophy className="w-8 h-8 mx-auto news-muted opacity-70" />
            <div className="text-sm font-bold news-ink">
              {leaderboardEntries.length === 0
                ? 'Belum ada akun aplikasi anggota'
                : 'Tidak ada anggota yang sesuai pencarian'}
            </div>
            <p className="text-xs news-muted max-w-md mx-auto">
              {leaderboardEntries.length === 0
                ? 'Anggota yang masuk ke Aplikasi Anggota otomatis tercatat di sini dan mulai mengumpulkan poin keaktifan.'
                : 'Ubah kata kunci pencarian untuk melihat anggota lain.'}
            </p>
          </div>
        ) : (
          <div className="news-divide">
            {filteredLeaderboard.map((entry) => {
              const isMe = Boolean(highlightUid && entry.uid === highlightUid);
              const progressPct = Math.min(100, Math.round((entry.totalPoints / topMax) * 100));
              const rankColor =
                entry.rank === 1
                  ? 'text-amber-400'
                  : entry.rank === 2
                    ? 'text-emerald-500'
                    : entry.rank === 3
                      ? 'news-accent'
                      : 'news-muted';
              const tierColor =
                entry.tier.tone === 'amber'
                  ? 'text-amber-400'
                  : entry.tier.tone === 'emerald'
                    ? 'text-emerald-500'
                    : entry.tier.tone === 'burgundy'
                      ? 'news-accent'
                      : 'news-muted';

              return (
                <div
                  key={entry.uid}
                  className={`px-4 sm:px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-colors ${
                    isMe ? 'news-accent-soft' : 'hover:bg-slate-500/5'
                  }`}
                >
                  <div className="flex items-center gap-3.5 min-w-0 flex-1">
                    <div
                      className={`w-8 text-center text-sm sm:text-base font-extrabold tabular-nums shrink-0 ${rankColor}`}
                    >
                      #{entry.rank}
                    </div>

                    <EditorialAvatar
                      photoURL={entry.account.photoURL || entry.anggotaRecord?.foto}
                      name={entry.account.nama}
                      sizeClass="w-10 h-10"
                      textClass="text-xs"
                    />

                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        {onSelectEntry ? (
                          <button
                            type="button"
                            onClick={() => onSelectEntry(entry)}
                            className="text-sm font-extrabold news-ink hover:news-accent transition-colors text-left truncate cursor-pointer"
                          >
                            {entry.account.nama}
                          </button>
                        ) : (
                          <span className="text-sm font-extrabold news-ink truncate">
                            {entry.account.nama}
                          </span>
                        )}
                        {isMe && (
                          <span className="text-[11px] font-extrabold news-accent shrink-0">
                            (Anda)
                          </span>
                        )}
                        <span className={`text-[11px] font-bold ${tierColor}`}>
                          {entry.tier.label}
                        </span>
                        {entry.streak > 0 && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-400 tabular-nums">
                            <Flame className="w-3 h-3" />
                            <span>{entry.streak}h</span>
                          </span>
                        )}
                      </div>

                      <div className="text-[11px] news-muted truncate tabular-nums">
                        {[
                          entry.account.nta || 'Tanpa NTA',
                          entry.account.ambalan || fallbackAmbalan,
                          `App ${entry.appPoints}`,
                          entry.checkInCount > 0 ? `Hadir ${entry.checkInPoints}` : null,
                          entry.karierPoints > 0 ? `Karier ${entry.karierPoints}` : null,
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                      </div>

                      <div className="w-full max-w-xs h-1.5 rounded-full bg-slate-500/20 overflow-hidden">
                        <div
                          style={{ width: `${progressPct}%` }}
                          className="h-full rounded-full news-accent-bg transition-all duration-300"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    <div className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-extrabold bg-[#800020] text-white shadow-sm tabular-nums">
                      <span>★</span>
                      <span>{entry.totalPoints.toLocaleString('id-ID')} Poin</span>
                    </div>

                    {renderRowActions ? (
                      renderRowActions(entry)
                    ) : (
                      <span className="text-xs news-muted font-bold">›</span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Optional History Slot (Member App) */}
      {historySlot}

      {/* Panduan Aturan Poin Aktivitas */}
      <section className="news-card rounded-3xl p-5 sm:p-6 space-y-3">
        <div className="flex items-center gap-2">
          <Activity className="w-4 h-4 news-accent shrink-0" />
          <h3 className="text-sm font-extrabold news-ink">
            Sistem Perolehan Poin Aktivitas Anggota
          </h3>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          <div className="py-2 border-b sm:border-b-0 sm:border-r news-hairline sm:pr-3">
            <div className="font-bold text-amber-400 tabular-nums">
              +{ACTIVITY_POINT_RULES.DAILY_LOGIN} / hari (+{ACTIVITY_POINT_RULES.STREAK_BONUS} streak)
            </div>
            <div className="news-muted mt-0.5">Membuka Aplikasi Anggota setiap hari</div>
          </div>
          <div className="py-2 border-b sm:border-b-0 lg:border-r news-hairline sm:pr-3">
            <div className="font-bold news-accent tabular-nums">
              +{ACTIVITY_POINT_RULES.READ_BERITA} &amp; +{ACTIVITY_POINT_RULES.SHARE_BERITA} poin
            </div>
            <div className="news-muted mt-0.5">Membaca &amp; membagikan berita organisasi</div>
          </div>
          <div className="py-2 border-b sm:border-b-0 sm:border-r news-hairline sm:pr-3">
            <div className="font-bold text-emerald-500 tabular-nums">
              +{ACTIVITY_POINT_RULES.REGISTER_AGENDA} &amp; +{ACTIVITY_POINT_RULES.CHECKIN_AGENDA} poin
            </div>
            <div className="news-muted mt-0.5">Mendaftar agenda &amp; hadir Cek-In QR</div>
          </div>
          <div className="py-2">
            <div className="font-bold news-ink tabular-nums">
              +{ACTIVITY_POINT_RULES.COMPLETE_PROFILE} &amp; Bonus Pengurus
            </div>
            <div className="news-muted mt-0.5">
              Melengkapi profil, SKU/Diklat &amp; apresiasi
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
