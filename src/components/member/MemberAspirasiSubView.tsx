import React, { useEffect, useMemo, useState } from 'react';
import {
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  query,
  setDoc,
  where,
} from 'firebase/firestore';
import {
  CalendarDays,
  CheckCircle2,
  Clock,
  FileText,
  MessageSquarePlus,
  Send,
  Trash2,
  XCircle,
} from 'lucide-react';
import { db, FIRESTORE_COLLECTIONS } from '../../lib/firebase';
import { Agenda, MemberAccountProfile } from '../../types/sipramuka';

export type PengajuanJenis = 'izin' | 'surat' | 'aspirasi';
export type PengajuanStatus = 'Menunggu' | 'Diproses' | 'Disetujui' | 'Selesai' | 'Ditolak';

export interface PengajuanAnggotaItem {
  id: string;
  uid: string;
  nama: string;
  nta: string;
  ambalan: string;
  jenis: PengajuanJenis;
  kategori: string;
  judul: string;
  agendaNama?: string;
  tanggalMulai?: string;
  isi: string;
  status: PengajuanStatus;
  tanggapan?: string;
  createdAt: string;
}

const LOCAL_CACHE_KEY = 'sipram_pengajuan_anggota_cache_v1';

const JENIS_META: Record<
  PengajuanJenis,
  {
    label: string;
    shortLabel: string;
    desc: string;
    icon: React.ComponentType<{ className?: string }>;
    categories: string[];
  }
> = {
  izin: {
    label: 'Pengajuan Izin',
    shortLabel: 'Izin',
    desc: 'Izin tidak dapat menghadiri kegiatan atau latihan.',
    icon: CalendarDays,
    categories: ['Sakit', 'Keperluan Keluarga', 'Tugas Sekolah/Kampus', 'Lainnya'],
  },
  surat: {
    label: 'Permohonan Surat',
    shortLabel: 'Surat',
    desc: 'Ajukan surat keterangan aktif, rekomendasi, atau tugas.',
    icon: FileText,
    categories: [
      'Surat Keterangan Aktif',
      'Surat Rekomendasi Kegiatan',
      'Surat Tugas',
      'Lainnya',
    ],
  },
  aspirasi: {
    label: 'Aspirasi & Masukan',
    shortLabel: 'Aspirasi',
    desc: 'Kirim ide program kerja, kritik membangun, atau usulan.',
    icon: MessageSquarePlus,
    categories: ['Program Kerja', 'Fasilitas Sanggar', 'Pelatihan & Materi', 'Lainnya'],
  },
};

function loadLocalCache(uid: string): PengajuanAnggotaItem[] {
  try {
    const raw = localStorage.getItem(`${LOCAL_CACHE_KEY}:${uid}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveLocalCache(uid: string, items: PengajuanAnggotaItem[]): void {
  try {
    localStorage.setItem(`${LOCAL_CACHE_KEY}:${uid}`, JSON.stringify(items));
  } catch {
    // ignore storage errors
  }
}

function formatDateId(iso?: string): string {
  if (!iso) return '-';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  try {
    return new Intl.DateTimeFormat('id-ID', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    }).format(d);
  } catch {
    return iso;
  }
}

function statusBadgeStyle(status: PengajuanStatus): {
  label: string;
  className: string;
  icon: React.ComponentType<{ className?: string }>;
} {
  switch (status) {
    case 'Disetujui':
    case 'Selesai':
      return {
        label: status,
        className: 'bg-emerald-500/15 text-emerald-600',
        icon: CheckCircle2,
      };
    case 'Diproses':
      return {
        label: status,
        className: 'bg-blue-500/15 text-blue-600',
        icon: Clock,
      };
    case 'Ditolak':
      return {
        label: status,
        className: 'bg-rose-500/15 text-rose-600',
        icon: XCircle,
      };
    default:
      return {
        label: 'Menunggu',
        className: 'bg-amber-500/15 text-amber-600',
        icon: Clock,
      };
  }
}

interface MemberAspirasiSubViewProps {
  profile: MemberAccountProfile;
  agendas: Agenda[];
  isGuestPreview?: boolean;
  onNotify: (msg: string, type: 'success' | 'error' | 'info') => void;
}

export const MemberAspirasiSubView: React.FC<MemberAspirasiSubViewProps> = ({
  profile,
  agendas,
  isGuestPreview = false,
  onNotify,
}) => {
  const [jenis, setJenis] = useState<PengajuanJenis>('izin');
  const [kategori, setKategori] = useState(JENIS_META.izin.categories[0]);
  const [judul, setJudul] = useState('');
  const [agendaNama, setAgendaNama] = useState('');
  const [tanggalMulai, setTanggalMulai] = useState('');
  const [isi, setIsi] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [items, setItems] = useState<PengajuanAnggotaItem[]>(() => loadLocalCache(profile.uid));
  const [loadingList, setLoadingList] = useState(false);
  const [filterJenis, setFilterJenis] = useState<'semua' | PengajuanJenis>('semua');

  useEffect(() => {
    setKategori(JENIS_META[jenis].categories[0]);
  }, [jenis]);

  useEffect(() => {
    if (!profile.uid) return;
    setItems(loadLocalCache(profile.uid));
    if (isGuestPreview) return;

    setLoadingList(true);
    const q = query(
      collection(db, FIRESTORE_COLLECTIONS.pengajuanAnggota),
      where('uid', '==', profile.uid),
      limit(50)
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const docs = snap.docs
          .map((d) => ({ ...(d.data() as PengajuanAnggotaItem), id: d.id }))
          .sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
        setItems(docs);
        saveLocalCache(profile.uid, docs);
        setLoadingList(false);
      },
      () => {
        setLoadingList(false);
      }
    );
    return () => unsub();
  }, [profile.uid, isGuestPreview]);

  const upcomingAgendas = useMemo(
    () => (agendas || []).filter((a) => a && a.status !== 'Selesai').slice(0, 15),
    [agendas]
  );

  const visibleItems = useMemo(() => {
    if (filterJenis === 'semua') return items;
    return items.filter((item) => item.jenis === filterJenis);
  }, [items, filterJenis]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isGuestPreview) {
      onNotify('Masuk sebagai anggota terdaftar untuk mengirim pengajuan.', 'info');
      return;
    }
    const cleanJudul = judul.trim().slice(0, 120);
    const cleanIsi = isi.trim().slice(0, 1500);
    if (!cleanJudul || !cleanIsi) {
      onNotify('Judul dan keterangan pengajuan wajib diisi.', 'error');
      return;
    }

    setSubmitting(true);
    const id = `pgj-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const record: PengajuanAnggotaItem = {
      id,
      uid: profile.uid,
      nama: profile.nama || 'Anggota',
      nta: profile.nta || '-',
      ambalan: profile.ambalan || '-',
      jenis,
      kategori,
      judul: cleanJudul,
      ...(agendaNama ? { agendaNama } : {}),
      ...(tanggalMulai ? { tanggalMulai } : {}),
      isi: cleanIsi,
      status: 'Menunggu',
      createdAt: new Date().toISOString(),
    };

    try {
      await setDoc(doc(db, FIRESTORE_COLLECTIONS.pengajuanAnggota, id), record);
      setJudul('');
      setAgendaNama('');
      setTanggalMulai('');
      setIsi('');
      onNotify(`${JENIS_META[jenis].label} berhasil dikirim.`, 'success');
    } catch {
      const next = [record, ...items];
      setItems(next);
      saveLocalCache(profile.uid, next);
      onNotify(`${JENIS_META[jenis].label} tersimpan di perangkat (mode offline).`, 'info');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (item: PengajuanAnggotaItem) => {
    if (item.status !== 'Menunggu') {
      onNotify('Hanya pengajuan berstatus Menunggu yang dapat dibatalkan.', 'info');
      return;
    }
    try {
      await deleteDoc(doc(db, FIRESTORE_COLLECTIONS.pengajuanAnggota, item.id));
      const next = items.filter((i) => i.id !== item.id);
      setItems(next);
      saveLocalCache(profile.uid, next);
      onNotify('Pengajuan berhasil dibatalkan.', 'info');
    } catch {
      const next = items.filter((i) => i.id !== item.id);
      setItems(next);
      saveLocalCache(profile.uid, next);
      onNotify('Pengajuan dihapus dari daftar lokal.', 'info');
    }
  };

  const meta = JENIS_META[jenis];

  return (
    <div className="space-y-4">
      {/* Submission Form */}
      <section className="mref-card rounded-[20px] p-5 sm:p-6 space-y-4">
        <div>
          <h3 className="text-base sm:text-lg font-extrabold mref-ink">
            Izin, Surat &amp; Aspirasi
          </h3>
          <p className="text-xs mref-muted mt-0.5">
            Sampaikan izin kegiatan, permohonan surat, atau aspirasi langsung kepada pengurus.
          </p>
        </div>

        {/* Type Selector */}
        <div className="grid grid-cols-3 gap-2">
          {(Object.keys(JENIS_META) as PengajuanJenis[]).map((key) => {
            const Info = JENIS_META[key];
            const Icon = Info.icon;
            const active = jenis === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => setJenis(key)}
                className={`rounded-[20px] py-3 px-2 flex flex-col items-center gap-1.5 text-xs font-bold transition-all cursor-pointer ${
                  active ? 'mref-pill-active shadow-sm' : 'mref-pill'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{Info.shortLabel}</span>
              </button>
            );
          })}
        </div>

        <p className="text-[11.5px] mref-muted">{meta.desc}</p>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div className="grid grid-cols-1 @md:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold mref-ink-secondary mb-1">
                Kategori
              </label>
              <select
                value={kategori}
                onChange={(e) => setKategori(e.target.value)}
                className="mref-input w-full px-3.5 py-2.5 rounded-[20px] text-xs font-semibold"
              >
                {meta.categories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            {jenis === 'izin' ? (
              <div>
                <label className="block text-xs font-bold mref-ink-secondary mb-1">
                  Tanggal Izin
                </label>
                <input
                  type="date"
                  value={tanggalMulai}
                  onChange={(e) => setTanggalMulai(e.target.value)}
                  className="mref-input w-full px-3.5 py-2.5 rounded-[20px] text-xs"
                />
              </div>
            ) : (
              <div>
                <label className="block text-xs font-bold mref-ink-secondary mb-1">
                  Agenda Terkait (Opsional)
                </label>
                <select
                  value={agendaNama}
                  onChange={(e) => setAgendaNama(e.target.value)}
                  className="mref-input w-full px-3.5 py-2.5 rounded-[20px] text-xs"
                >
                  <option value="">— Tidak ada —</option>
                  {upcomingAgendas.map((ev) => (
                    <option key={ev.id} value={ev.nama}>
                      {ev.nama}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          {jenis === 'izin' && upcomingAgendas.length > 0 && (
            <div>
              <label className="block text-xs font-bold mref-ink-secondary mb-1">
                Kegiatan yang Ditinggalkan (Opsional)
              </label>
              <select
                value={agendaNama}
                onChange={(e) => setAgendaNama(e.target.value)}
                className="mref-input w-full px-3.5 py-2.5 rounded-[20px] text-xs"
              >
                <option value="">— Pilih kegiatan atau kosongkan —</option>
                {upcomingAgendas.map((ev) => (
                  <option key={ev.id} value={ev.nama}>
                    {ev.nama}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label className="block text-xs font-bold mref-ink-secondary mb-1">
              Judul / Perihal
            </label>
            <input
              type="text"
              required
              maxLength={120}
              value={judul}
              onChange={(e) => setJudul(e.target.value)}
              placeholder={
                jenis === 'izin'
                  ? 'Contoh: Izin tidak hadir latihan rutin'
                  : jenis === 'surat'
                    ? 'Contoh: Permohonan surat keterangan aktif Pramuka'
                    : 'Contoh: Usulan kegiatan bakti sosial desa'
              }
              className="mref-input w-full px-3.5 py-2.5 rounded-[20px] text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-bold mref-ink-secondary mb-1">
              Keterangan Lengkap
            </label>
            <textarea
              required
              rows={3}
              maxLength={1500}
              value={isi}
              onChange={(e) => setIsi(e.target.value)}
              placeholder="Tuliskan alasan, detail kebutuhan surat, atau masukan Anda secara jelas..."
              className="mref-input w-full px-3.5 py-2.5 rounded-[20px] text-sm resize-none"
            />
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={submitting}
              className="mref-crimson-btn inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-xs font-bold cursor-pointer disabled:opacity-60"
            >
              <Send className="w-3.5 h-3.5" />
              <span>{submitting ? 'Mengirim...' : `Kirim ${meta.shortLabel}`}</span>
            </button>
          </div>
        </form>
      </section>

      {/* History List */}
      <section className="mref-card rounded-[20px] p-5 sm:p-6 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm sm:text-base font-extrabold mref-ink">Riwayat Pengajuan</h3>
          <div className="flex items-center gap-1.5 overflow-x-auto news-no-scrollbar">
            {(
              [
                { id: 'semua', label: 'Semua' },
                { id: 'izin', label: 'Izin' },
                { id: 'surat', label: 'Surat' },
                { id: 'aspirasi', label: 'Aspirasi' },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setFilterJenis(f.id)}
                className={`px-3 py-1 rounded-full text-[11px] font-bold cursor-pointer whitespace-nowrap ${
                  filterJenis === f.id ? 'mref-pill-active' : 'mref-pill'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        {loadingList ? (
          <div className="py-8 text-center text-xs mref-muted">Memuat riwayat pengajuan...</div>
        ) : visibleItems.length === 0 ? (
          <div className="rounded-[20px] mref-surface-muted p-6 text-center space-y-1">
            <FileText className="w-7 h-7 mx-auto mref-muted opacity-65" />
            <div className="text-xs font-bold mref-ink">Belum ada riwayat pengajuan</div>
            <p className="text-[11px] mref-muted">
              Pengajuan izin, surat, maupun aspirasi yang Anda kirim akan muncul di sini.
            </p>
          </div>
        ) : (
          <div className="space-y-2.5">
            {visibleItems.map((item) => {
              const badge = statusBadgeStyle(item.status);
              const StatusIcon = badge.icon;
              return (
                <div
                  key={item.id}
                  className="rounded-[20px] mref-surface-muted border mref-hairline p-4 space-y-2"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-1.5 text-[10.5px]">
                        <span className="mref-cat-chip px-2 py-0.5 rounded-full font-bold">
                          {JENIS_META[item.jenis]?.shortLabel || item.jenis}
                        </span>
                        <span className="font-semibold mref-muted">{item.kategori}</span>
                        <span className="mref-muted">· {formatDateId(item.createdAt)}</span>
                      </div>
                      <h4 className="text-sm font-extrabold mref-ink leading-snug">
                        {item.judul}
                      </h4>
                    </div>
                    <span
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10.5px] font-bold shrink-0 ${badge.className}`}
                    >
                      <StatusIcon className="w-3 h-3" />
                      {badge.label}
                    </span>
                  </div>

                  {item.agendaNama && (
                    <div className="text-[11px] font-semibold mref-accent">
                      Terkait agenda: {item.agendaNama}
                    </div>
                  )}

                  <p className="text-xs mref-ink-secondary leading-relaxed whitespace-pre-line">
                    {item.isi}
                  </p>

                  {item.tanggapan && (
                    <div className="rounded-xl bg-black/5 p-2.5 text-[11px] mref-ink-secondary">
                      <strong className="mref-ink">Tanggapan Pengurus:</strong> {item.tanggapan}
                    </div>
                  )}

                  {item.status === 'Menunggu' && !isGuestPreview && (
                    <div className="flex justify-end pt-1">
                      <button
                        type="button"
                        onClick={() => void handleDelete(item)}
                        className="inline-flex items-center gap-1 text-[11px] font-bold text-rose-600 hover:underline cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" />
                        Batalkan Pengajuan
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
