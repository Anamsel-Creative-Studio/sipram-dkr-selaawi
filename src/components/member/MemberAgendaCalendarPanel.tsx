import React, { useMemo, useState } from 'react';
import {
  Bell,
  BellRing,
  CalendarDays,
  CalendarPlus,
  ChevronLeft,
  ChevronRight,
  Clock,
  MapPin,
  X,
} from 'lucide-react';
import { Agenda } from '../../types/sipramuka';

const REMINDERS_KEY = 'sipram_agenda_reminders_v1';

export function loadAgendaReminders(): number[] {
  try {
    const raw = localStorage.getItem(REMINDERS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((n) => typeof n === 'number') : [];
  } catch {
    return [];
  }
}

export function saveAgendaReminders(ids: number[]): void {
  try {
    localStorage.setItem(REMINDERS_KEY, JSON.stringify(Array.from(new Set(ids))));
  } catch {
    // ignore storage errors
  }
}

export function getDaysUntilAgenda(dateStr?: string): {
  label: string;
  days: number;
  urgent: boolean;
} | null {
  if (!dateStr) return null;
  const target = new Date(dateStr);
  if (Number.isNaN(target.getTime())) return null;
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const targetDay = new Date(target.getFullYear(), target.getMonth(), target.getDate()).getTime();
  const diffDays = Math.round((targetDay - today) / (1000 * 60 * 60 * 24));
  if (diffDays < 0) return { label: 'Selesai', days: diffDays, urgent: false };
  if (diffDays === 0) return { label: 'Hari Ini', days: 0, urgent: true };
  if (diffDays === 1) return { label: 'Besok', days: 1, urgent: true };
  if (diffDays <= 7) return { label: `${diffDays} hari lagi`, days: diffDays, urgent: true };
  return { label: `${diffDays} hari lagi`, days: diffDays, urgent: false };
}

export function downloadAgendaIcsFile(ev: Agenda): void {
  const cleanDate = (iso: string) => {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '';
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}${m}${day}`;
  };
  const start = cleanDate(ev.tanggal);
  if (!start) return;
  const endObj = new Date(ev.tanggal);
  endObj.setDate(endObj.getDate() + 1);
  const end = cleanDate(endObj.toISOString());

  const esc = (s: string) =>
    String(s || '')
      .replace(/\\/g, '\\\\')
      .replace(/;/g, '\\;')
      .replace(/,/g, '\\,')
      .replace(/\n/g, '\\n');

  const ics = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//SIPRAM//Agenda Pramuka//ID',
    'CALSCALE:GREGORIAN',
    'BEGIN:VEVENT',
    `UID:sipram-agenda-${ev.id}@sipram.local`,
    `DTSTART;VALUE=DATE:${start}`,
    `DTEND;VALUE=DATE:${end}`,
    `SUMMARY:${esc(ev.nama)}`,
    `LOCATION:${esc(ev.lokasi)}`,
    `DESCRIPTION:${esc(ev.catatan || `Kegiatan Pramuka ${ev.kode || ''}`.trim())}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');

  const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${(ev.nama || 'agenda-pramuka').toLowerCase().replace(/[^a-z0-9]+/g, '-')}.ics`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

interface MemberAgendaCalendarPanelProps {
  agendas: Agenda[];
  registeredAgendaIds: Set<number>;
  reminderIds: number[];
  selectedDate: string | null;
  onSelectDate: (dateKey: string | null) => void;
  onToggleReminder: (agenda: Agenda) => void;
  onFocusAgenda: (agendaId: number) => void;
}

const WEEKDAYS = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
const MONTHS = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

function toDateKey(dateStr?: string): string | null {
  if (!dateStr) return null;
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return null;
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
}

export const MemberAgendaCalendarPanel: React.FC<MemberAgendaCalendarPanelProps> = ({
  agendas,
  registeredAgendaIds,
  reminderIds,
  selectedDate,
  onSelectDate,
  onToggleReminder,
  onFocusAgenda,
}) => {
  const now = new Date();
  const [viewYear, setViewYear] = useState(now.getFullYear());
  const [viewMonth, setViewMonth] = useState(now.getMonth());
  const todayKey = toDateKey(now.toISOString());

  const agendasByDate = useMemo(() => {
    const map = new Map<string, Agenda[]>();
    for (const ev of agendas) {
      const key = toDateKey(ev.tanggal);
      if (!key) continue;
      const list = map.get(key) ?? [];
      list.push(ev);
      map.set(key, list);
    }
    return map;
  }, [agendas]);

  const calendarCells = useMemo(() => {
    const firstDay = new Date(viewYear, viewMonth, 1).getDay();
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const cells: Array<{ day: number | null; key: string | null }> = [];
    for (let i = 0; i < firstDay; i++) cells.push({ day: null, key: null });
    for (let d = 1; d <= daysInMonth; d++) {
      const key = `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}-${String(d).padStart(
        2,
        '0'
      )}`;
      cells.push({ day: d, key });
    }
    return cells;
  }, [viewYear, viewMonth]);

  const remindedAgendas = useMemo(() => {
    return agendas
      .filter((ev) => reminderIds.includes(ev.id) && ev.status !== 'Selesai')
      .sort((a, b) => String(a.tanggal || '').localeCompare(String(b.tanggal || '')));
  }, [agendas, reminderIds]);

  const goPrevMonth = () => {
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear((y) => y - 1);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const goNextMonth = () => {
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear((y) => y + 1);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  return (
    <div className="grid grid-cols-1 @4xl:grid-cols-12 gap-4 items-start">
      {/* Monthly Calendar */}
      <section className="@4xl:col-span-7 mref-card rounded-[20px] p-4 @md:p-5 space-y-3.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <CalendarDays className="w-4 h-4 mref-accent" />
            <h3 className="text-sm font-extrabold mref-ink">
              {MONTHS[viewMonth]} {viewYear}
            </h3>
          </div>
          <div className="flex items-center gap-1.5">
            {selectedDate && (
              <button
                type="button"
                onClick={() => onSelectDate(null)}
                className="mref-pill inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold cursor-pointer"
              >
                <X className="w-3 h-3" />
                Reset
              </button>
            )}
            <button
              type="button"
              onClick={goPrevMonth}
              aria-label="Bulan sebelumnya"
              className="mref-icon-btn w-8 h-8 rounded-full inline-flex items-center justify-center cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={goNextMonth}
              aria-label="Bulan berikutnya"
              className="mref-icon-btn w-8 h-8 rounded-full inline-flex items-center justify-center cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-7 gap-1 text-center text-[10.5px] font-bold mref-muted">
          {WEEKDAYS.map((d) => (
            <div key={d} className="py-1">
              {d}
            </div>
          ))}
        </div>

        <div className="grid grid-cols-7 gap-1">
          {calendarCells.map((cell, idx) => {
            if (!cell.day || !cell.key) {
              return <div key={`empty-${idx}`} className="h-9 sm:h-10" />;
            }
            const dayEvents = agendasByDate.get(cell.key) ?? [];
            const hasEvents = dayEvents.length > 0;
            const hasRegistered = dayEvents.some((e) => registeredAgendaIds.has(e.id));
            const isSelected = selectedDate === cell.key;
            const isToday = todayKey === cell.key;

            return (
              <button
                key={cell.key}
                type="button"
                onClick={() => onSelectDate(isSelected ? null : cell.key)}
                className={`h-9 sm:h-10 rounded-xl flex flex-col items-center justify-center gap-0.5 text-xs font-bold tabular-nums transition-all cursor-pointer ${
                  isSelected
                    ? 'mref-crimson-btn shadow-sm'
                    : isToday
                      ? 'mref-accent-soft mref-accent ring-1 ring-[#9b0923]/30'
                      : hasEvents
                        ? 'mref-surface-muted mref-ink hover:opacity-85'
                        : 'mref-muted hover:mref-surface-muted'
                }`}
              >
                <span>{cell.day}</span>
                {hasEvents && (
                  <span className="flex items-center gap-0.5">
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${
                        isSelected
                          ? 'bg-white'
                          : hasRegistered
                            ? 'bg-emerald-500'
                            : 'bg-[#9b0923]'
                      }`}
                    />
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-4 pt-2 border-t mref-hairline text-[10.5px] mref-muted">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-[#9b0923]" />
            Ada kegiatan
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-emerald-500" />
            Sudah terdaftar
          </span>
          {selectedDate && (
            <span className="font-bold mref-accent ml-auto">
              Filter tanggal: {selectedDate}
            </span>
          )}
        </div>
      </section>

      {/* Reminders List */}
      <section className="@4xl:col-span-5 mref-card rounded-[20px] p-4 @md:p-5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <BellRing className="w-4 h-4 mref-accent" />
            <h3 className="text-sm font-extrabold mref-ink">Pengingat Saya</h3>
          </div>
          <span className="mref-cat-chip px-2.5 py-0.5 rounded-full text-[10.5px] font-bold tabular-nums">
            {remindedAgendas.length}
          </span>
        </div>

        {remindedAgendas.length === 0 ? (
          <div className="rounded-[20px] mref-surface-muted p-5 text-center space-y-1.5">
            <Bell className="w-6 h-6 mx-auto mref-muted opacity-70" />
            <div className="text-xs font-bold mref-ink">Belum ada pengingat</div>
            <p className="text-[11px] mref-muted leading-relaxed">
              Tekan ikon lonceng pada kartu agenda untuk menyimpan pengingat kegiatan favorit Anda.
            </p>
          </div>
        ) : (
          <div className="space-y-2">
            {remindedAgendas.slice(0, 4).map((ev) => {
              const countdown = getDaysUntilAgenda(ev.tanggal);
              return (
                <div
                  key={ev.id}
                  className="rounded-[20px] mref-surface-muted p-3 flex items-start justify-between gap-2.5"
                >
                  <button
                    type="button"
                    onClick={() => onFocusAgenda(ev.id)}
                    className="min-w-0 flex-1 text-left space-y-1 cursor-pointer"
                  >
                    <div className="text-xs font-extrabold mref-ink truncate">{ev.nama}</div>
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10.5px] mref-muted">
                      {countdown && (
                        <span
                          className={`inline-flex items-center gap-1 font-bold ${
                            countdown.urgent ? 'mref-accent' : ''
                          }`}
                        >
                          <Clock className="w-3 h-3" />
                          {countdown.label}
                        </span>
                      )}
                      {ev.lokasi && (
                        <span className="inline-flex items-center gap-0.5 truncate max-w-[140px]">
                          <MapPin className="w-3 h-3 shrink-0" />
                          {ev.lokasi}
                        </span>
                      )}
                    </div>
                  </button>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => downloadAgendaIcsFile(ev)}
                      title="Simpan ke kalender perangkat (.ics)"
                      aria-label="Simpan ke kalender perangkat"
                      className="mref-icon-btn w-7 h-7 rounded-full inline-flex items-center justify-center cursor-pointer"
                    >
                      <CalendarPlus className="w-3.5 h-3.5 mref-accent" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onToggleReminder(ev)}
                      title="Hapus pengingat"
                      aria-label="Hapus pengingat"
                      className="mref-icon-btn w-7 h-7 rounded-full inline-flex items-center justify-center cursor-pointer"
                    >
                      <BellRing className="w-3.5 h-3.5 text-amber-500" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
