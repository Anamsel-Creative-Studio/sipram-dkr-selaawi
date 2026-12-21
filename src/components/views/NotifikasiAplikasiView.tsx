import React, { useEffect, useMemo, useState } from 'react';
import {
  Bell,
  BellRing,
  CalendarDays,
  CheckCheck,
  ChevronRight,
  Clock,
  MapPin,
  Megaphone,
  Send,
  Users,
} from 'lucide-react';
import {
  AccountType,
  ManagedMenuId,
  PengaturanAgenda,
  SipramukaData,
} from '../../types/sipramuka';
import { canAccessMenu } from '../../utils/accessControl';
import {
  getBrowserNotificationPermission,
  loadSeenAgendaIds,
  loadSeenAnnouncement,
  NOTIFICATIONS_UPDATED_EVENT,
  requestBrowserNotificationPermission,
  saveSeenAgendaIds,
  saveSeenAnnouncement,
  triggerLocalPushNotification,
} from '../../utils/memberNotifications';

type NotifFilter = 'semua' | 'belum-dibaca' | 'agenda' | 'pengumuman';

interface NotifikasiAplikasiViewProps {
  data: SipramukaData;
  accountType?: AccountType;
  allowedMenus?: ManagedMenuId[];
  onBack: () => void;
  onOpenAgenda: (agendaId: number) => void;
  onOpenAnnouncementSettings: () => void;
  onNotify?: (msg: string, type?: 'success' | 'error' | 'info') => void;
  onUpdatePengaturan?: (updates: Partial<PengaturanAgenda>) => void;
}

export const NotifikasiAplikasiView: React.FC<NotifikasiAplikasiViewProps> = ({
  data,
  accountType = 'admin_utama',
  allowedMenus,
  onBack,
  onOpenAgenda,
  onOpenAnnouncementSettings,
  onNotify,
  onUpdatePengaturan,
}) => {
  const [filter, setFilter] = useState<NotifFilter>('semua');
  const [seenAgendaIds, setSeenAgendaIds] = useState<number[]>(() => loadSeenAgendaIds());
  const [seenAnnouncement, setSeenAnnouncement] = useState<string>(() => loadSeenAnnouncement());
  const [notifPerm, setNotifPerm] = useState<NotificationPermission | 'unsupported'>(() =>
    getBrowserNotificationPermission()
  );
  const [broadcastInput, setBroadcastInput] = useState(
    data.pengaturanAgenda.memberAppPengumuman || ''
  );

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

  const upcomingSoonAgendas = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return sortedAgendas.filter((ev) => {
      if (!ev.tanggal || ev.status === 'Selesai') return false;
      const parsed = new Date(ev.tanggal);
      if (Number.isNaN(parsed.getTime())) return false;
      parsed.setHours(0, 0, 0, 0);
      const diffDays = Math.round((parsed.getTime() - today.getTime()) / 86400000);
      return diffDays >= 0 && diffDays <= 2;
    });
  }, [sortedAgendas]);

  const handleEnableBrowserNotif = async () => {
    const result = await requestBrowserNotificationPermission();
    setNotifPerm(result);
    if (result === 'granted') {
      await triggerLocalPushNotification(
        'Notifikasi SIPRAM Aktif',
        'Pengingat agenda H-1 dan pengumuman portal siap dikirim melalui perangkat ini.',
        'sipram-perm-ok',
        '/?app=anggota'
      );
      onNotify?.('Izin notifikasi perangkat berhasil diaktifkan.', 'success');
    } else if (result === 'denied') {
      onNotify?.('Izin notifikasi ditolak di browser. Aktifkan lewat pengaturan situs.', 'error');
    } else {
      onNotify?.('Browser ini belum mendukung Web Push Notification.', 'info');
    }
  };

  const handleSendReminderPush = async (evId: number, nama: string, tanggal: string, lokasi: string) => {
    let currentPerm = notifPerm;
    if (currentPerm === 'default') {
      currentPerm = await requestBrowserNotificationPermission();
      setNotifPerm(currentPerm);
    }
    const sent = await triggerLocalPushNotification(
      `Pengingat Agenda: ${nama}`,
      `Jadwal ${tanggal} di ${lokasi}. Pastikan seluruh anggota & panitia hadir tepat waktu.`,
      `sipram-agenda-h1-${evId}`,
      '/?app=anggota'
    );
    if (sent) {
      onNotify?.(`Push pengingat untuk "${nama}" terkirim.`, 'success');
    } else {
      onNotify?.('Aktifkan izin notifikasi browser terlebih dahulu untuk mengirim push.', 'info');
    }
  };

  const handleBroadcastSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = broadcastInput.trim();
    if (!clean) {
      onNotify?.('Isi pesan broadcast terlebih dahulu.', 'error');
      return;
    }
    onUpdatePengaturan?.({ memberAppPengumuman: clean });
    if (notifPerm === 'default') {
      const nextPerm = await requestBrowserNotificationPermission();
      setNotifPerm(nextPerm);
    }
    await triggerLocalPushNotification(
      'Pengumuman Resmi SIPRAM',
      clean,
      'sipram-broadcast',
      '/?app=anggota'
    );
    onNotify?.('Pengumuman portal diperbarui & push notifikasi disiarkan.', 'success');
  };

  return (
    <div className="space-y-5">
      {/* Broadcast & H-1 Push Reminder Center */}
      <div className="rounded-[20px] border border-[#3D1A26] bg-[#1F0B12] p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#800020]/30 border border-rose-500/30 flex items-center justify-center text-rose-300 shrink-0">
              <BellRing className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-white">
                Pusat Broadcast & Pengingat Push (H-1)
              </h3>
              <p className="text-xs text-[#B894A1]">
                Status Izin Browser:{' '}
                <span className="font-semibold text-white">
                  {notifPerm === 'granted'
                    ? 'Aktif (Service Worker Siap)'
                    : notifPerm === 'denied'
                      ? 'Diblokir Browser'
                      : notifPerm === 'unsupported'
                        ? 'Tidak Didukung'
                        : 'Belum Diaktifkan'}
                </span>
              </p>
            </div>
          </div>

          {notifPerm !== 'granted' && notifPerm !== 'unsupported' && (
            <button
              type="button"
              onClick={handleEnableBrowserNotif}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-bold bg-[#800020] hover:bg-[#9b0923] text-white transition-colors cursor-pointer"
            >
              <Bell className="w-3.5 h-3.5" />
              <span>Aktifkan Izin Notifikasi</span>
            </button>
          )}
        </div>

        {onUpdatePengaturan && (
          <form onSubmit={handleBroadcastSubmit} className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              value={broadcastInput}
              onChange={(e) => setBroadcastInput(e.target.value)}
              placeholder="Tulis pengumuman cepat untuk disiarkan ke Portal Anggota & Organisasi..."
              className="flex-1 rounded-xl border border-[#4E2231] bg-[#14060B] px-3.5 py-2.5 text-xs sm:text-sm text-white placeholder-[#8D6573] focus:outline-none focus:border-rose-400"
            />
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#800020] hover:bg-[#9b0923] text-white text-xs font-bold shrink-0 cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
              <span>Siarkan Broadcast</span>
            </button>
          </form>
        )}

        {upcomingSoonAgendas.length > 0 && (
          <div className="space-y-2 pt-1 border-t border-[#3D1A26]">
            <div className="text-[11px] font-bold uppercase tracking-wider text-rose-300">
              Agenda Dekat H-0 s.d H-2 ({upcomingSoonAgendas.length})
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
              {upcomingSoonAgendas.map((ev) => (
                <div
                  key={ev.id}
                  className="rounded-xl bg-[#16070C] border border-[#3D1A26] px-3 py-2.5 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-white truncate">{ev.nama}</div>
                    <div className="text-[11px] text-[#B894A1] tabular-nums truncate">
                      {ev.tanggal} · {ev.lokasi}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleSendReminderPush(ev.id, ev.nama, ev.tanggal, ev.lokasi)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#2C101A] hover:bg-[#800020] border border-[#4E2231] text-[11px] font-bold text-white shrink-0 cursor-pointer"
                  >
                    <BellRing className="w-3 h-3" />
                    <span>Kirim Pengingat</span>
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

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
                    ? 'bg-[#800020] border-[#800020] text-white'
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
            className={`w-full text-left rounded-[20px] border p-4 sm:p-5 flex items-start gap-4 transition-all hover:border-[#800020]/60 hover:bg-[#2A0F19] ${
              hasUnreadAnnouncement
                ? 'bg-[#280F18] border-rose-500/40'
                : 'bg-[#1F0B12] border-[#3D1A26]'
            }`}
          >
            <div className="flex items-center justify-center text-amber-400 shrink-0">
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
              className={`w-full text-left rounded-[20px] border p-4 sm:p-5 flex items-start gap-4 transition-all hover:border-[#800020]/70 hover:bg-[#2A0F19] disabled:opacity-75 disabled:cursor-default ${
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
          <div className="bg-[#1F0B12] border border-[#3D1A26] rounded-[20px] p-10 text-center space-y-2.5">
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
