import React, { useEffect, useMemo, useState } from 'react';
import {
  collection,
  doc,
  limit,
  onSnapshot,
  query,
  setDoc,
  where,
} from 'firebase/firestore';
import {
  AlertTriangle,
  ArrowLeft,
  Award,
  Box,
  CheckCircle2,
  ClipboardList,
  Clock,
  Inbox,
} from 'lucide-react';
import { db, FIRESTORE_COLLECTIONS } from '../../lib/firebase';
import {
  Anggota,
  Inventaris,
  PartisipanKarier,
  PeminjamanInventaris,
} from '../../types/sipramuka';
import { todayISODate } from '../../utils/exportUtils';
import type { PengajuanAnggotaItem, PengajuanStatus } from './MemberAspirasiSubView';

interface OrgAspirasiSkuViewProps {
  activeOrgName: string;
  orgMembers: Anggota[];
  karierList: PartisipanKarier[];
  isPreviewMode?: boolean;
  onBack: () => void;
  onUpdatePartisipanKarier?: (id: number, updates: Partial<PartisipanKarier>) => void;
  onNotify: (msg: string, type: 'success' | 'error' | 'info') => void;
}

const PENGAJUAN_STATUS_OPTIONS: PengajuanStatus[] = [
  'Menunggu',
  'Diproses',
  'Disetujui',
  'Selesai',
  'Ditolak',
];

const KARIER_STATUS_OPTIONS: PartisipanKarier['status'][] = [
  'Berjalan',
  'Uji SKU Tahap 2',
  'Lolos Verifikasi',
  'Selesai',
];

export const OrgAspirasiSkuView: React.FC<OrgAspirasiSkuViewProps> = ({
  activeOrgName,
  orgMembers,
  karierList,
  isPreviewMode = false,
  onBack,
  onUpdatePartisipanKarier,
  onNotify,
}) => {
  const [pengajuanItems, setPengajuanItems] = useState<PengajuanAnggotaItem[]>([]);
  const [loadingInbox, setLoadingInbox] = useState(true);
  const [filterStatus, setFilterStatus] = useState<'Semua' | PengajuanStatus>('Semua');
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [savingId, setSavingId] = useState<string | null>(null);

  useEffect(() => {
    if (!activeOrgName.trim()) {
      setPengajuanItems([]);
      setLoadingInbox(false);
      return;
    }
    setLoadingInbox(true);
    const q = query(
      collection(db, FIRESTORE_COLLECTIONS.pengajuanAnggota),
      where('ambalan', '==', activeOrgName.trim()),
      limit(50)
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const docs = snap.docs
          .map((d) => ({ ...(d.data() as PengajuanAnggotaItem), id: d.id }))
          .sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
        setPengajuanItems(docs);
        setLoadingInbox(false);
      },
      () => {
        setLoadingInbox(false);
      }
    );
    return () => unsub();
  }, [activeOrgName]);

  const filteredInbox = useMemo(() => {
    if (filterStatus === 'Semua') return pengajuanItems;
    return pengajuanItems.filter((item) => item.status === filterStatus);
  }, [pengajuanItems, filterStatus]);

  const unitKarierRequests = useMemo(() => {
    const orgKey = activeOrgName.trim().toLowerCase();
    const memberNtas = new Set(
      orgMembers
        .map((m) => String(m.nta || '').trim().toLowerCase())
        .filter((v) => v && v !== '-')
    );
    const memberNames = new Set(
      orgMembers.map((m) => String(m.nama || '').trim().toLowerCase()).filter(Boolean)
    );
    return (karierList || []).filter((k) => {
      if (!k) return false;
      if (String(k.ambalan || '').trim().toLowerCase() === orgKey) return true;
      const ntaKey = String(k.nta || '').trim().toLowerCase();
      const nameKey = String(k.nama || '').trim().toLowerCase();
      return (ntaKey && memberNtas.has(ntaKey)) || (nameKey && memberNames.has(nameKey));
    });
  }, [karierList, orgMembers, activeOrgName]);

  const handleUpdatePengajuan = async (item: PengajuanAnggotaItem, nextStatus: PengajuanStatus) => {
    if (isPreviewMode) {
      onNotify('Mode pratinjau tidak dapat mengubah data pengajuan.', 'info');
      return;
    }
    setSavingId(item.id);
    const tanggapanText = (replyDrafts[item.id] ?? item.tanggapan ?? '').trim();
    try {
      await setDoc(
        doc(db, FIRESTORE_COLLECTIONS.pengajuanAnggota, item.id),
        {
          status: nextStatus,
          ...(tanggapanText ? { tanggapan: tanggapanText } : {}),
        },
        { merge: true }
      );
      onNotify(`Pengajuan ${item.nama} diperbarui menjadi ${nextStatus}.`, 'success');
    } catch {
      onNotify('Gagal memperbarui status pengajuan.', 'error');
    } finally {
      setSavingId(null);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={onBack}
          className="mref-pill inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs font-bold cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4 mref-accent" />
          <span>Kembali ke Profil</span>
        </button>
        <span className="mref-crimson-badge px-3 py-1 rounded-full text-[11px] font-bold tabular-nums">
          {pengajuanItems.filter((i) => i.status === 'Menunggu').length} Menunggu ·{' '}
          {unitKarierRequests.length} Uji SKU
        </span>
      </div>

      {/* Kotak Masuk Izin, Surat & Aspirasi */}
      <section className="mref-card rounded-[20px] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl mref-crimson-icon flex items-center justify-center shrink-0">
              <Inbox className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm sm:text-base font-extrabold mref-ink">
                Kotak Masuk Izin, Surat &amp; Aspirasi
              </h3>
              <p className="text-[11px] mref-muted">
                Tanggapi pengajuan anggota {activeOrgName} secara real-time
              </p>
            </div>
          </div>
          <select
            aria-label="Filter status kotak masuk"
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value as 'Semua' | PengajuanStatus)}
            className="mref-input rounded-full px-3 py-1.5 text-xs font-bold cursor-pointer"
          >
            <option value="Semua">Semua Status</option>
            {PENGAJUAN_STATUS_OPTIONS.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>
        </div>

        {loadingInbox ? (
          <div className="py-6 text-center text-xs mref-muted">Memuat kotak masuk unit...</div>
        ) : filteredInbox.length === 0 ? (
          <div className="rounded-[20px] mref-surface-muted p-6 text-center space-y-1">
            <Inbox className="w-6 h-6 mx-auto mref-muted opacity-70" />
            <div className="text-xs font-bold mref-ink">Belum Ada Pengajuan Masuk</div>
            <p className="text-[11px] mref-muted">
              Pengajuan izin kegiatan, permohonan surat, atau aspirasi anggota akan tampil di sini.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {filteredInbox.map((item) => (
              <div
                key={item.id}
                className="rounded-[20px] mref-surface-muted p-4 space-y-2.5 border mref-hairline"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5 mb-1">
                      <span className="mref-cat-chip px-2 py-0.5 rounded-full text-[10px] font-bold uppercase">
                        {item.jenis}
                      </span>
                      <span className="text-[11px] font-bold mref-ink">{item.nama}</span>
                      <span className="text-[10.5px] mref-muted tabular-nums">({item.nta})</span>
                    </div>
                    <div className="text-sm font-extrabold mref-ink">{item.judul}</div>
                    {item.agendaNama && (
                      <div className="text-[11px] mref-accent font-semibold">
                        Agenda: {item.agendaNama}
                      </div>
                    )}
                  </div>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[10.5px] font-bold shrink-0 ${
                      item.status === 'Disetujui' || item.status === 'Selesai'
                        ? 'bg-emerald-500/15 text-emerald-600'
                        : item.status === 'Ditolak'
                          ? 'bg-rose-500/15 text-rose-600'
                          : 'bg-amber-500/15 text-amber-600'
                    }`}
                  >
                    {item.status}
                  </span>
                </div>

                <p className="text-xs mref-ink-secondary leading-relaxed">{item.isi}</p>

                <div className="flex flex-col sm:flex-row gap-2 pt-1">
                  <input
                    type="text"
                    value={replyDrafts[item.id] ?? item.tanggapan ?? ''}
                    onChange={(e) =>
                      setReplyDrafts((prev) => ({ ...prev, [item.id]: e.target.value }))
                    }
                    placeholder="Tulis tanggapan pembina/pengurus..."
                    className="mref-input flex-1 px-3 py-2 rounded-xl text-xs"
                  />
                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    {(['Disetujui', 'Diproses', 'Ditolak'] as const).map((st) => (
                      <button
                        key={st}
                        type="button"
                        disabled={savingId === item.id}
                        onClick={() => void handleUpdatePengajuan(item, st)}
                        className={`px-3 py-1.5 rounded-full text-[11px] font-bold cursor-pointer disabled:opacity-50 ${
                          st === 'Disetujui'
                            ? 'mref-crimson-btn'
                            : st === 'Ditolak'
                              ? 'border border-rose-500/30 bg-rose-500/10 text-rose-600'
                              : 'mref-pill'
                        }`}
                      >
                        {st === 'Disetujui' ? 'Setujui' : st === 'Ditolak' ? 'Tolak' : 'Proses'}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Antrean Uji SKU / TKK Anggota Unit */}
      <section className="mref-card rounded-[20px] p-5 space-y-3.5">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl mref-crimson-icon flex items-center justify-center shrink-0">
            <Award className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm sm:text-base font-extrabold mref-ink">
              Verifikasi Uji SKU / TKK / Garuda
            </h3>
            <p className="text-[11px] mref-muted">
              Setujui capaian Buku Saku &amp; pengajuan uji kecakapan anggota satuan
            </p>
          </div>
        </div>

        {unitKarierRequests.length === 0 ? (
          <div className="rounded-[20px] mref-surface-muted p-6 text-center text-xs mref-muted">
            Belum ada pengajuan uji SKU/TKK dari anggota {activeOrgName}.
          </div>
        ) : (
          <div className="space-y-2.5">
            {unitKarierRequests.map((kr) => (
              <div
                key={kr.id}
                className="rounded-[20px] mref-surface-muted p-4 space-y-2.5 border mref-hairline"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-xs font-extrabold mref-ink">
                      {kr.nama} <span className="mref-muted font-medium">({kr.nta})</span>
                    </div>
                    <div className="text-sm font-extrabold mref-accent">{kr.program}</div>
                    {kr.tkkWajib && (
                      <div className="text-[11px] mref-muted mt-0.5">TKK: {kr.tkkWajib}</div>
                    )}
                  </div>
                  <span className="px-2.5 py-0.5 rounded-full text-[10.5px] font-bold bg-amber-500/15 text-amber-600 tabular-nums">
                    {kr.progres ?? 0}% · {kr.status}
                  </span>
                </div>

                {onUpdatePartisipanKarier && (
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <select
                      aria-label={`Ubah status SKU ${kr.nama}`}
                      value={kr.status}
                      onChange={(e) => {
                        const nextStatus = e.target.value as PartisipanKarier['status'];
                        onUpdatePartisipanKarier(kr.id, {
                          status: nextStatus,
                          progres:
                            nextStatus === 'Selesai' || nextStatus === 'Lolos Verifikasi'
                              ? 100
                              : kr.progres,
                          tanggalPencapaian:
                            nextStatus === 'Selesai' ? todayISODate() : kr.tanggalPencapaian,
                        });
                        onNotify(`Status SKU ${kr.nama} diperbarui: ${nextStatus}`, 'success');
                      }}
                      className="mref-input rounded-full px-3 py-1.5 text-xs font-bold cursor-pointer"
                    >
                      {KARIER_STATUS_OPTIONS.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => {
                        onUpdatePartisipanKarier(kr.id, {
                          status: 'Selesai',
                          progres: 100,
                          tanggalPencapaian: todayISODate(),
                        });
                        onNotify(`${kr.nama} dinyatakan Lulus Uji SKU/TKK!`, 'success');
                      }}
                      className="mref-crimson-btn inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-[11px] font-bold cursor-pointer"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Tandai Lulus 100%</span>
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};

interface OrgInventarisUnitViewProps {
  activeOrgName: string;
  orgMembers: Anggota[];
  inventarisList: Inventaris[];
  peminjamanList: PeminjamanInventaris[];
  onBack: () => void;
  onUpdatePeminjaman?: (id: number, updates: Partial<PeminjamanInventaris>) => void;
  onNotify: (msg: string, type: 'success' | 'error' | 'info') => void;
}

export const OrgInventarisUnitView: React.FC<OrgInventarisUnitViewProps> = ({
  activeOrgName,
  orgMembers,
  inventarisList,
  peminjamanList,
  onBack,
  onUpdatePeminjaman,
  onNotify,
}) => {
  const todayStr = todayISODate();
  const orgKey = activeOrgName.trim().toLowerCase();

  const unitInventaris = useMemo(() => {
    const matched = (inventarisList || []).filter((inv) => {
      if (!inv) return false;
      const org = String(inv.organisasi || inv.lokasi || '').toLowerCase();
      return Boolean(org && (org.includes(orgKey) || orgKey.includes(org)));
    });
    return matched.length > 0 ? matched : (inventarisList || []).filter(Boolean);
  }, [inventarisList, orgKey]);

  const unitLoans = useMemo(() => {
    const memberNames = new Set(
      orgMembers.map((m) => String(m.nama || '').trim().toLowerCase()).filter(Boolean)
    );
    const matched = (peminjamanList || []).filter((p) => {
      if (!p) return false;
      const amb = String(p.organisasiPeminjam || '').trim().toLowerCase();
      const pem = String(p.namaPeminjam || '').trim().toLowerCase();
      return amb === orgKey || memberNames.has(pem);
    });
    return matched;
  }, [peminjamanList, orgMembers, orgKey]);

  const activeLoans = unitLoans.filter((l) => l.status !== 'Dikembalikan');

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={onBack}
          className="mref-pill inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs font-bold cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4 mref-accent" />
          <span>Kembali ke Profil</span>
        </button>
        <span className="mref-crimson-badge px-3 py-1 rounded-full text-[11px] font-bold tabular-nums">
          {unitInventaris.length} Barang · {activeLoans.length} Dipinjam
        </span>
      </div>

      {/* Peminjaman Aktif Unit */}
      <section className="mref-card rounded-[20px] p-5 space-y-3.5">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl mref-crimson-icon flex items-center justify-center shrink-0">
            <ClipboardList className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm sm:text-base font-extrabold mref-ink">
              Peminjaman Inventaris Anggota
            </h3>
            <p className="text-[11px] mref-muted">
              Pantau pengembalian alat sanggar yang dipinjam anggota {activeOrgName}
            </p>
          </div>
        </div>

        {unitLoans.length === 0 ? (
          <div className="rounded-[20px] mref-surface-muted p-6 text-center text-xs mref-muted">
            Belum ada catatan peminjaman inventaris oleh anggota unit ini.
          </div>
        ) : (
          <div className="space-y-2.5">
            {unitLoans.map((loan) => {
              const isOverdue =
                loan.status !== 'Dikembalikan' &&
                Boolean(loan.tanggalRencanaKembali) &&
                loan.tanggalRencanaKembali < todayStr;
              return (
                <div
                  key={loan.id}
                  className={`rounded-[20px] mref-surface-muted p-4 flex flex-wrap items-center justify-between gap-3 border ${
                    isOverdue ? 'border-rose-500/40' : 'mref-hairline'
                  }`}
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-sm font-extrabold mref-ink">{loan.namaBarang}</span>
                      <span className="text-[11px] font-bold mref-accent tabular-nums">
                        ({loan.jumlahDipinjam} unit)
                      </span>
                      {isOverdue && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-500/15 text-rose-600">
                          <AlertTriangle className="w-3 h-3" />
                          Terlambat
                        </span>
                      )}
                    </div>
                    <div className="text-xs mref-muted">
                      Peminjam: <strong className="mref-ink">{loan.namaPeminjam}</strong> · Kembali
                      rencana: <span className="tabular-nums">{loan.tanggalRencanaKembali}</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {loan.status === 'Dikembalikan' ? (
                      <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-500/15 text-emerald-600">
                        Dikembalikan
                      </span>
                    ) : onUpdatePeminjaman ? (
                      <button
                        type="button"
                        onClick={() => {
                          onUpdatePeminjaman(loan.id, {
                            status: 'Dikembalikan',
                            tanggalKembali: todayStr,
                          });
                          onNotify(`${loan.namaBarang} ditandai sudah dikembalikan.`, 'success');
                        }}
                        className="mref-crimson-btn inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-[11px] font-bold cursor-pointer"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Tandai Kembali</span>
                      </button>
                    ) : (
                      <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-amber-500/15 text-amber-600">
                        <Clock className="w-3 h-3 inline mr-1" />
                        {loan.status}
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Daftar Perlengkapan Sanggar */}
      <section className="mref-card rounded-[20px] p-5 space-y-3.5">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl mref-crimson-icon flex items-center justify-center shrink-0">
            <Box className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm sm:text-base font-extrabold mref-ink">Perlengkapan &amp; Aset</h3>
            <p className="text-[11px] mref-muted">Ketersediaan stok perlengkapan satuan</p>
          </div>
        </div>

        {unitInventaris.length === 0 ? (
          <div className="rounded-[20px] mref-surface-muted p-6 text-center text-xs mref-muted">
            Belum ada data inventaris tercatat.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {unitInventaris.map((item) => {
              const dipinjamCount = (peminjamanList || [])
                .filter((l) => l.inventarisId === item.id && l.status !== 'Dikembalikan')
                .reduce((sum, l) => sum + (l.jumlahDipinjam || 0), 0);
              const tersedia = Math.max(0, (item.jumlah ?? 0) - dipinjamCount);
              return (
                <div
                  key={item.id}
                  className="rounded-[20px] mref-surface-muted p-3.5 flex items-center justify-between gap-2 border mref-hairline"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-extrabold mref-ink truncate">{item.nama}</div>
                    <div className="text-[11px] mref-muted truncate">
                      {item.kategori} · {item.organisasi || item.lokasi}
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-xs font-extrabold mref-accent tabular-nums">
                      {tersedia}/{item.jumlah} siap
                    </div>
                    <div className="text-[10.5px] mref-muted">{item.kondisi}</div>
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
