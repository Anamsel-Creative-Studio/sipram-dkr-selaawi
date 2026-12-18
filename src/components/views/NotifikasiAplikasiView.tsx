import React, { useEffect, useMemo, useState } from 'react';
import {
  Bell,
  CalendarDays,
  CheckCheck,
  ChevronRight,
  Clock,
  MapPin,
  Megaphone,
  Users,
} from 'lucide-react';
import { AccountType, ManagedMenuId, SipramukaData } from '../../types/sipramuka';
import { canAccessMenu } from '../../utils/accessControl';
import {
  loadSeenAgendaIds,
  loadSeenAnnouncement,
  NOTIFICATIONS_UPDATED_EVENT,
  saveSeenAgendaIds,
  saveSeenAnnouncement,
} from '../../utils/memberNotifications';

type NotifFilter = 'semua' | 'belum-dibaca' | 'agenda' | 'pengumuman';

interface NotifikasiAplikasiViewProps {
  data: SipramukaData;
  accountType?: AccountType;
  allowedMenus?: ManagedMenuId[];
  onBack: () => void;
  onOpenAgenda: (agendaId: number) => void;
  onOpenAnnouncementSettings: () => void;
}

export const NotifikasiAplikasiView: React.FC<NotifikasiAplikasiViewProps> = ({
  data,
  accountType = 'admin_utama',
  allowedMenus,
  onBack,
  onOpenAgenda,
  onOpenAnnouncementSettings,
}) => {
  const [filter, setFilter] = useState<NotifFilter>('semua');
  const [seenAgendaIds, setSeenAgendaIds] = useState<number[]>(() => loadSeenAgendaIds());
  const [seenAnnouncement, setSeenAnnouncement] = useState<string>(() => loadSeenAnnouncement());

  useEffect(() => {
    const syncReadState = () => {
      setSeenAgendaIds(loadSeenAgendaIds());
      setSeenAnnouncement(loadSeenAnnouncement());
    };
    window.addEventListener(NOTIFICATIONS_UPDATED_EVENT, syncReadState);
    return () => window.removeEventListener(NOTIFICATIONS_UPDATED_EVENT, syncReadState);
  }, []);

  const canViewKelolaAplikasi = canAccessMenu(accountType, allowedMenus, 'kelola-aplikasi');
  const canViewAgenda = canAccessMenu(accountType, allowedMenus, 'agenda');
  const canOpenAgendaTarget = canViewKelolaAplikasi || canViewAgenda;

  const seenAgendaSet = useMemo(() => new Set(seenAgendaIds), [seenAgendaIds]);

  const sortedAgendas = useMemo(
    () => [...data.agenda].sort((a, b) => b.id - a.id),
    [data.agenda]
  );

  const activeAnnouncement = data.pengaturanAgenda.memberAppPengumuman?.trim() || '';
  const hasUnreadAnnouncement =
    Boolean(activeAnnouncement) && activeAnnouncement !== seenAnnouncement;

  const unreadAgendaCount = useMemo(
    () => sortedAgendas.filter((ev) => !seenAgendaSet.has(ev.id)).length,
    [sortedAgendas, seenAgendaSet]
  );

  const totalUnread = unreadAgendaCount + (hasUnreadAnnouncement ? 1 : 0);

  const showAnnouncementCard =
    Boolean(activeAnnouncement) &&
    (filter === 'semua' ||
      filter === 'pengumuman' ||
      (filter === 'belum-dibaca' && hasUnreadAnnouncement));

  const visibleAgendas = useMemo(() => {
    if (filter === 'pengumuman') return [];
    if (filter === 'belum-dibaca') {
      return sortedAgendas.filter((ev) => !seenAgendaSet.has(ev.id));
    }
    return sortedAgendas;
  }, [filter, sortedAgendas, seenAgendaSet]);

  const handleMarkAllRead = () => {
    const allIds = Array.from(new Set([...seenAgendaIds, ...sortedAgendas.map((ev) => ev.id)]));
    setSeenAgendaIds(allIds);
    saveSeenAgendaIds(allIds);
    if (activeAnnouncement) {
      setSeenAnnouncement(activeAnnouncement);
      saveSeenAnnouncement(activeAnnouncement);
    }
  };

  const handleClickAgenda = (agendaId: number) => {
    if (!seenAgendaSet.has(agendaId)) {
      const nextIds = [...seenAgendaIds, agendaId];
      setSeenAgendaIds(nextIds);
      saveSeenAgendaIds(nextIds);
    }
    onOpenAgenda(agendaId);
  };

  const handleClickAnnouncement = () => {
    if (activeAnnouncement) {
      setSeenAnnouncement(activeAnnouncement);
      saveSeenAnnouncement(activeAnnouncement);
    }
    if (canViewKelolaAplikasi) {
      onOpenAnnouncementSettings();
    }
  };

  const statusTone = (status: string) => {
    if (status === 'Pendaftaran Dibuka') {
      return 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30';
    }
    if (status === 'Berlangsung') {
      return 'bg-amber-500/15 text-amber-400 border-amber-500/30';
    }
    if (status === 'Akan Datang') {
      return 'bg-rose-500/15 text-rose-300 border-rose-500/30';
    }
    return 'bg-[#331520] text-[#B894A1] border-[#4E2231]';
  };

  return (
    <div className="space-y-5">
      {/* Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-1">
        <div className="flex items-center gap-2 overflow-x-auto">
          {(
            [
              { id: 'semua', label: 'Semua', count: sortedAgendas.length + (activeAnnouncement ? 1 : 0) },
              { id: 'belum-dibaca', label: 'Belum Dibaca', count: totalUnread },
              { id: 'agenda', label: 'Agenda Baru', count: sortedAgendas.length },
              { id: 'pengumuman', label: 'Pengumuman', count: activeAnnouncement ? 1 : 0 },
            ] as { id: NotifFilter; label: string; count: number }[]
          ).map((tab) => {
            const active = filter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs font-semibold whitespace-nowrap shrink-0 transition-colors border ${
                  active
                    ? 'bg-[#C81E4B] border-[#C81E4B] text-white'
                    : 'bg-[#1F0B12] border-[#3D1A26] text-[#C8A6B1] hover:text-white hover:bg-[#2C101A]'
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`tabular-nums text-[11px] ${
                    active ? 'text-white/90' : 'text-[#9C7683]'
                  }`}
                >
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>

        {totalUnread > 0 && (
          <button
            type="button"
            onClick={handleMarkAllRead}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-semibold border border-[#4E2231] bg-[#2C101A] text-[#F8EEF1] hover:bg-[#3B1725] transition-colors whitespace-nowrap shrink-0"
          >
            <CheckCheck className="w-3.5 h-3.5 text-emerald-400" />
            <span>Tandai Semua Dibaca</span>
          </button>
        )}
      </div>

      {/* Notification List */}
      <div className="space-y-3">
        {showAnnouncementCard && (
          <button
            type="button"
            onClick={handleClickAnnouncement}
            className={`w-full text-left rounded-2xl border p-4 sm:p-5 flex items-start gap-4 transition-all hover:border-[#C81E4B]/60 hover:bg-[#2A0F19] ${
              hasUnreadAnnouncement
                ? 'bg-[#280F18] border-rose-500/40'
                : 'bg-[#1F0B12] border-[#3D1A26]'
            }`}
          >
            <div className="w-11 h-11 rounded-xl bg-amber-500/15 text-amber-400 border border-amber-500/25 flex items-center justify-center shrink-0">
              <Megaphone className="w-5 h-5" />
            </div>

            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="text-sm font-bold text-white truncate">
                    Pengumuman Beranda Aplikasi Anggota
                  </span>
                  {hasUnreadAnnouncement && (
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-500 text-white shrink-0">
                      Baru
                    </span>
                  )}
                </div>
                {canViewKelolaAplikasi && (
                  <ChevronRight className="w-4 h-4 text-[#9C7683] shrink-0" />
                )}
              </div>
              <p className="text-xs sm:text-sm text-[#DFC7CF] leading-relaxed">
                {activeAnnouncement}
              </p>
              {canViewKelolaAplikasi && (
                <div className="text-[11px] font-medium text-rose-300 pt-1">
                  Klik untuk membuka pengaturan notifikasi aplikasi
                </div>
              )}
            </div>
          </button>
        )}

        {visibleAgendas.map((ev) => {
          const isUnread = !seenAgendaSet.has(ev.id);
          return (
            <button
              key={ev.id}
              type="button"
              onClick={() => handleClickAgenda(ev.id)}
              disabled={!canOpenAgendaTarget}
              className={`w-full text-left rounded-2xl border p-4 sm:p-5 flex items-start gap-4 transition-all hover:border-[#C81E4B]/70 hover:bg-[#2A0F19] disabled:opacity-75 disabled:cursor-default ${
                isUnread
                  ? 'bg-[#280F18] border-rose-500/45 shadow-sm'
                  : 'bg-[#1F0B12] border-[#3D1A26]'
              }`}
            >
              <div
                className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 border ${
                  isUnread
                    ? 'bg-rose-500/20 text-rose-300 border-rose-500/35'
                    : 'bg-[#2C101A] text-[#C8A6B1] border-[#4E2231]'
                }`}
              >
                <CalendarDays className="w-5 h-5" />
              </div>

              <div className="min-w-0 flex-1 space-y-2">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      {isUnread && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-500 text-white shrink-0">
                          Baru
                        </span>
                      )}
                      <span
                        className={`px-2 py-0.5 rounded-full text-[11px] font-semibold border ${statusTone(ev.status)}`}
                      >
                        {ev.status}
                      </span>
                      {ev.kode && (
                        <span className="text-[11px] font-mono text-[#B894A1]">{ev.kode}</span>
                      )}
                    </div>
                    <h3 className="text-sm sm:text-base font-bold text-white leading-snug">
                      {ev.nama}
                    </h3>
                  </div>

                  {canOpenAgendaTarget && (
                    <ChevronRight className="w-4 h-4 text-[#B894A1] shrink-0 mt-1" />
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-[#C8A6B1]">
                  <span className="inline-flex items-center gap-1.5 tabular-nums">
                    <CalendarDays className="w-3.5 h-3.5 text-rose-300 shrink-0" />
                    <span>{ev.tanggal}</span>
                  </span>
                  {ev.waktu && (
                    <span className="inline-flex items-center gap-1.5 tabular-nums">
                      <Clock className="w-3.5 h-3.5 text-[#9C7683] shrink-0" />
                      <span>{ev.waktu}</span>
                    </span>
                  )}
                  <span className="inline-flex items-center gap-1.5 min-w-0">
                    <MapPin className="w-3.5 h-3.5 text-[#9C7683] shrink-0" />
                    <span className="truncate">{ev.lokasi}</span>
                  </span>
                  <span className="inline-flex items-center gap-1.5 tabular-nums">
                    <Users className="w-3.5 h-3.5 text-[#9C7683] shrink-0" />
                    <span>
                      {ev.terdaftar}/{ev.kuota} peserta
                    </span>
                  </span>
                </div>

                {ev.catatan && (
                  <p className="text-xs text-[#B894A1] line-clamp-2 leading-relaxed">
                    {ev.catatan}
                  </p>
                )}

                {canOpenAgendaTarget && (
                  <div className="text-[11px] font-semibold text-rose-300 pt-0.5">
                    Klik untuk langsung membuka agenda ini →
                  </div>
                )}
              </div>
            </button>
          );
        })}

        {!showAnnouncementCard && visibleAgendas.length === 0 && (
          <div className="bg-[#1F0B12] border border-[#3D1A26] rounded-2xl p-10 text-center space-y-2.5">
            <Bell className="w-9 h-9 mx-auto text-[#9C7683] opacity-75" />
            <div className="text-sm font-bold text-white">
              {filter === 'belum-dibaca'
                ? 'Semua notifikasi sudah dibaca'
                : 'Belum ada notifikasi pada kategori ini'}
            </div>
            <p className="text-xs text-[#B894A1] max-w-md mx-auto">
              Setiap kali ada agenda kegiatan baru atau pengumuman beranda di Aplikasi Anggota,
              pemberitahuan akan otomatis muncul di halaman ini.
            </p>
          </div>
        )}
      </div>
    </div>
  );
};
