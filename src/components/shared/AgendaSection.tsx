import React from 'react';
import { CalendarDays, Clock, MapPin } from 'lucide-react';
import { Agenda } from '../../types/sipramuka';
import { EditorialSearchInput } from './EditorialChrome';

const AGENDA_STATUS_OPTIONS: Array<'Semua' | Agenda['status']> = [
  'Semua',
  'Pendaftaran Dibuka',
  'Akan Datang',
  'Berlangsung',
  'Selesai',
];

interface AgendaSectionProps {
  selectedStatus: 'Semua' | Agenda['status'];
  onSelectStatus: (status: 'Semua' | Agenda['status']) => void;
  filteredAgendas: Agenda[];
  totalAgendasCount: number;
  highlightedAgendaId?: number | null;
  agendaCardRefs?: React.MutableRefObject<Record<number, HTMLElement | null>>;
  topSlot?: React.ReactNode;
  mobileSearch?: {
    value: string;
    onChange: (value: string) => void;
    placeholder?: string;
  };
  emptyDescription: string;
  showStatusMeta?: boolean;
  showCatatan?: boolean;
  renderCardFooter: (ev: Agenda) => React.ReactNode;
}

export const AgendaSection: React.FC<AgendaSectionProps> = ({
  selectedStatus,
  onSelectStatus,
  filteredAgendas,
  totalAgendasCount,
  highlightedAgendaId = null,
  agendaCardRefs,
  topSlot,
  mobileSearch,
  emptyDescription,
  showStatusMeta = true,
  showCatatan = true,
  renderCardFooter,
}) => {
  return (
    <div className="space-y-5">
      {/* Segmented Status Filter Pills */}
      <div className="flex items-center gap-2 overflow-x-auto news-no-scrollbar pb-1 -mx-1 px-1">
        {AGENDA_STATUS_OPTIONS.map((st) => {
          const active = selectedStatus === st;
          return (
            <button
              key={st}
              type="button"
              onClick={() => onSelectStatus(st)}
              className={`px-4 py-2 rounded-full text-xs font-bold whitespace-nowrap shrink-0 min-h-[38px] ${
                active ? 'news-pill-filter-active' : 'news-pill-filter'
              }`}
            >
              {st}
            </button>
          );
        })}
      </div>

      {/* Optional Mobile Search */}
      {mobileSearch && (
        <EditorialSearchInput
          value={mobileSearch.value}
          onChange={mobileSearch.onChange}
          placeholder={mobileSearch.placeholder || 'Cari nama agenda atau lokasi...'}
          className="md:hidden"
        />
      )}

      {/* Optional Top Lead Slot (e.g. Admin Self-Reg Toggle) */}
      {topSlot}

      <div className="flex items-baseline justify-between px-1">
        <div>
          <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight news-ink">
            Untuk Anggota
          </h2>
          <p className="text-xs news-muted mt-0.5 tabular-nums">
            {filteredAgendas.length} kegiatan ditampilkan dari {totalAgendasCount} agenda terdaftar
          </p>
        </div>
      </div>

      {filteredAgendas.length === 0 ? (
        <div className="news-card rounded-[20px] p-10 text-center space-y-2.5">
          <CalendarDays className="w-9 h-9 mx-auto news-muted opacity-70" />
          <div className="text-sm font-bold news-ink">Tidak ada agenda pada filter ini</div>
          <p className="text-xs news-muted max-w-sm mx-auto">{emptyDescription}</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredAgendas.map((ev) => {
            const pct =
              ev.kuota > 0 ? Math.min(100, Math.round((ev.terdaftar / ev.kuota) * 100)) : 0;
            const isHighlighted = highlightedAgendaId === ev.id;
            const statusTone =
              ev.status === 'Pendaftaran Dibuka'
                ? 'text-emerald-500'
                : ev.status === 'Selesai'
                  ? 'news-muted'
                  : 'news-accent';

            return (
              <article
                key={ev.id}
                ref={(el) => {
                  if (agendaCardRefs) {
                    agendaCardRefs.current[ev.id] = el;
                  }
                }}
                className={`news-card news-card-interactive rounded-[20px] p-5 flex flex-col justify-between gap-4 scroll-mt-24 transition-shadow duration-300 ${
                  isHighlighted ? 'ring-2 ring-rose-500 shadow-lg shadow-rose-500/20' : ''
                }`}
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 space-y-0.5">
                      {(showStatusMeta || ev.kode) && (
                        <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-bold">
                          {showStatusMeta && <span className={statusTone}>{ev.status}</span>}
                          {showStatusMeta && ev.kode && (
                            <span className="news-muted" aria-hidden="true">
                              ·
                            </span>
                          )}
                          {ev.kode && <span className="news-accent tabular-nums">{ev.kode}</span>}
                        </div>
                      )}
                      <h3 className="text-base font-extrabold news-ink leading-snug">{ev.nama}</h3>
                    </div>
                    <span className="text-xs font-extrabold news-ink tabular-nums shrink-0">
                      {ev.terdaftar}/{ev.kuota}
                    </span>
                  </div>

                  <div className="space-y-1.5 text-xs news-ink-secondary">
                    <div className="flex items-center gap-2">
                      <CalendarDays className="w-3.5 h-3.5 news-accent shrink-0" />
                      <span className="tabular-nums">{ev.tanggal}</span>
                      {ev.waktu && (
                        <>
                          <span className="news-muted" aria-hidden="true">
                            ·
                          </span>
                          <Clock className="w-3.5 h-3.5 news-muted shrink-0" />
                          <span className="tabular-nums">{ev.waktu}</span>
                        </>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <MapPin className="w-3.5 h-3.5 news-muted shrink-0" />
                      <span className="truncate">{ev.lokasi}</span>
                    </div>
                  </div>

                  {showCatatan && ev.catatan && (
                    <p className="text-xs news-muted leading-relaxed rounded-[20px] border news-hairline p-3">
                      {ev.catatan}
                    </p>
                  )}

                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-[11px] news-muted tabular-nums">
                      <span>Keterisian Kuota</span>
                      <span className="font-bold news-ink">{pct}%</span>
                    </div>
                    <div className="w-full h-1.5 rounded-full bg-slate-500/20 overflow-hidden">
                      <div
                        style={{ width: `${pct}%` }}
                        className="h-full rounded-full news-accent-bg transition-all duration-300"
                      />
                    </div>
                  </div>
                </div>

                <div className="pt-3 border-t news-hairline flex flex-wrap items-center justify-between gap-2.5">
                  {renderCardFooter(ev)}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
