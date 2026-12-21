import React, { useMemo, useState } from 'react';
import { Download, History, Search, ShieldCheck, X } from 'lucide-react';
import { AuditLogAction, AuditLogEntry } from '../../types/sipramuka';
import { downloadCSV } from '../../utils/exportUtils';

interface AuditLogPanelProps {
  logs: AuditLogEntry[];
  isLightMode?: boolean;
  onNotify?: (message: string, type: 'success' | 'error' | 'info') => void;
}

const ACTION_LABELS: Record<AuditLogAction, string> = {
  create: 'Tambah',
  update: 'Ubah',
  delete: 'Hapus',
  verify: 'Verifikasi',
  checkin: 'Presensi',
  settings: 'Pengaturan',
  backup: 'Backup',
  reset: 'Reset',
};

const ACTION_STYLE: Record<AuditLogAction, string> = {
  create: 'bg-emerald-500/15 text-emerald-500 dark:text-emerald-300',
  update: 'bg-sky-500/15 text-sky-600 dark:text-sky-300',
  delete: 'bg-rose-500/15 text-rose-600 dark:text-rose-300',
  verify: 'bg-amber-500/15 text-amber-600 dark:text-amber-300',
  checkin: 'bg-teal-500/15 text-teal-600 dark:text-teal-300',
  settings: 'bg-purple-500/15 text-purple-600 dark:text-purple-300',
  backup: 'bg-indigo-500/15 text-indigo-600 dark:text-indigo-300',
  reset: 'bg-rose-600/20 text-rose-600 dark:text-rose-300',
};

export const AuditLogPanel: React.FC<AuditLogPanelProps> = ({
  logs,
  isLightMode = false,
  onNotify,
}) => {
  const [search, setSearch] = useState('');
  const [actionFilter, setActionFilter] = useState<'all' | AuditLogAction>('all');

  const sortedLogs = useMemo(() => {
    return [...logs].sort((a, b) => {
      const ta = new Date(a.timestamp).getTime() || 0;
      const tb = new Date(b.timestamp).getTime() || 0;
      return tb - ta;
    });
  }, [logs]);

  const filteredLogs = useMemo(() => {
    const q = search.trim().toLowerCase();
    return sortedLogs.filter((entry) => {
      if (actionFilter !== 'all' && entry.action !== actionFilter) return false;
      if (!q) return true;
      return (
        entry.actor.toLowerCase().includes(q) ||
        entry.actorRole.toLowerCase().includes(q) ||
        entry.entity.toLowerCase().includes(q) ||
        entry.summary.toLowerCase().includes(q) ||
        (entry.targetId || '').toLowerCase().includes(q)
      );
    });
  }, [sortedLogs, search, actionFilter]);

  const handleExportCsv = () => {
    if (filteredLogs.length === 0) {
      onNotify?.('Tidak ada log audit yang cocok untuk diekspor.', 'info');
      return;
    }
    const rows = filteredLogs.map((l) => ({
      Waktu: new Date(l.timestamp).toLocaleString('id-ID'),
      Aktor: l.actor,
      Peran: l.actorRole,
      Aksi: ACTION_LABELS[l.action] ?? l.action,
      Entitas: l.entity,
      'ID Target': l.targetId || '-',
      Ringkasan: l.summary,
    }));
    downloadCSV('audit-log-sipram', rows);
    onNotify?.(`Berhasil mengekspor ${filteredLogs.length} catatan audit ke CSV.`, 'success');
  };

  const groupSurface = isLightMode
    ? 'bg-white/75 backdrop-blur-xl shadow-[0_1px_2px_rgba(15,23,42,0.03),0_10px_28px_-16px_rgba(128,0,32,0.12)]'
    : 'bg-white/[0.06] backdrop-blur-xl shadow-[0_6px_24px_-10px_rgba(0,0,0,0.45)]';
  const inputCls = isLightMode
    ? 'bg-black/[0.045] text-slate-900 placeholder:text-slate-500 focus:bg-white/85'
    : 'bg-white/[0.07] text-white placeholder:text-white/40 focus:bg-white/[0.11]';
  const secondaryBtnCls = isLightMode
    ? 'bg-black/[0.05] hover:bg-[#800020]/[0.09] text-slate-800'
    : 'bg-white/[0.08] hover:bg-[#9b0923]/25 text-white/90';

  return (
    <div className="space-y-3">
      <div className="px-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <History className="w-3.5 h-3.5 news-accent" />
          <span className="text-[11px] font-semibold uppercase tracking-wider news-muted">
            Log Audit &amp; Jejak Aktivitas ({sortedLogs.length})
          </span>
        </div>
        <button
          type="button"
          onClick={handleExportCsv}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11.5px] font-medium transition-colors cursor-pointer ${secondaryBtnCls}`}
        >
          <Download className="w-3.5 h-3.5" />
          <span>Ekspor CSV</span>
        </button>
      </div>

      <div className={`rounded-[20px] p-3.5 space-y-3 ${groupSurface}`}>
        <div className="flex items-center gap-2 text-[11.5px] news-muted">
          <ShieldCheck className="w-4 h-4 text-emerald-500 shrink-0" />
          <span>
            Jejak perubahan data bersifat <em>append-only</em> untuk transparansi pengelolaan akun,
            keuangan, inventaris, dan presensi.
          </span>
        </div>

        <div className="flex flex-col sm:flex-row gap-2">
          <div className="relative flex-1">
            <Search className="w-3.5 h-3.5 news-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari aktor, entitas, atau ringkasan..."
              className={`w-full pl-8 pr-8 py-2 rounded-xl text-[12.5px] focus:outline-none ${inputCls}`}
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 news-muted hover:news-ink cursor-pointer"
                aria-label="Hapus pencarian log"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
          <select
            value={actionFilter}
            onChange={(e) => setActionFilter(e.target.value as 'all' | AuditLogAction)}
            aria-label="Filter jenis aksi audit"
            className={`px-3 py-2 rounded-xl text-[12.5px] focus:outline-none ${inputCls}`}
          >
            <option value="all">Semua Aksi</option>
            {(Object.keys(ACTION_LABELS) as AuditLogAction[]).map((k) => (
              <option key={k} value={k}>
                {ACTION_LABELS[k]}
              </option>
            ))}
          </select>
        </div>

        {filteredLogs.length === 0 ? (
          <div className="py-6 text-center text-xs news-muted">
            {sortedLogs.length === 0
              ? 'Belum ada catatan aktivitas audit yang terekam.'
              : 'Tidak ada catatan log yang sesuai filter pencarian.'}
          </div>
        ) : (
          <div className="max-h-80 overflow-y-auto divide-y divide-black/[0.06] dark:divide-white/[0.07] pr-1">
            {filteredLogs.slice(0, 120).map((entry) => {
              const dt = new Date(entry.timestamp);
              const dateLabel = Number.isNaN(dt.getTime())
                ? entry.timestamp
                : dt.toLocaleString('id-ID', {
                    day: '2-digit',
                    month: 'short',
                    year: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit',
                  });
              return (
                <div key={entry.id} className="py-2.5 flex items-start justify-between gap-3">
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded-md text-[10.5px] font-semibold ${ACTION_STYLE[entry.action] ?? 'bg-white/10 news-ink'}`}
                      >
                        {ACTION_LABELS[entry.action] ?? entry.action}
                      </span>
                      <span className="text-[12.5px] font-semibold news-ink truncate">
                        {entry.summary}
                      </span>
                    </div>
                    <div className="text-[11px] news-muted flex flex-wrap items-center gap-x-2">
                      <span className="font-medium news-ink-secondary">{entry.actor}</span>
                      <span>·</span>
                      <span>{entry.actorRole}</span>
                      <span>·</span>
                      <span className="font-mono">{entry.entity}</span>
                    </div>
                  </div>
                  <div className="text-[11px] font-mono tabular-nums news-muted shrink-0 whitespace-nowrap pt-0.5">
                    {dateLabel}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
