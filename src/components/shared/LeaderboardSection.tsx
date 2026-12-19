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

      {/* Section Header + Sort Control (Sejajar dengan judul) */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-1">
        <div>
          <div className="flex items-center gap-2">
            <Trophy className="w-5 h-5 text-amber-400 shrink-0" />
            <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight news-ink">
              Leaderboard Keaktifan
            </h2>
          </div>
          <p className="text-xs news-muted mt-0.5 tabular-nums">{subtitle}</p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <span className="text-xs font-semibold news-muted">Urutkan:</span>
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

                  <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0 pl-11 sm:pl-0">
                    <div className="text-left sm:text-right tabular-nums">
                      <div className="text-base sm:text-lg font-extrabold news-ink">
                        {entry.totalPoints.toLocaleString('id-ID')}
                      </div>
                      <div className="text-[11px] news-muted">poin</div>
                    </div>

                    {renderRowActions && renderRowActions(entry)}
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
