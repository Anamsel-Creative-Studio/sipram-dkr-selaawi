import React, { useMemo, useState } from 'react';
import {
  Award,
  BookOpen,
  Box,
  Check,
  CheckCircle2,
  Clock,
  CreditCard,
  Download,
  FileBadge2,
  GraduationCap,
  Landmark,
  Package,
  Plus,
  Search,
  Send,
  Wallet,
} from 'lucide-react';
import {
  Inventaris,
  IuranAnggota,
  KategoriKarier,
  MetodePembayaranKeuangan,
  Organisasi,
  PartisipanKarier,
  PeminjamanInventaris,
  RiwayatDiklat,
} from '../../types/sipramuka';
import {
  resolveDefaultSkuLevel,
  SKU_CURRICULUM,
  SkuLevelKey,
  TKK_MANDATORY_LIST,
} from '../../utils/skuCurriculum';
import { Modal } from '../Modal';
import { MemberIosModal } from './MemberIosModal';

function formatRupiah(amount: number): string {
  try {
    return new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      maximumFractionDigits: 0,
    }).format(amount);
  } catch {
    return `Rp ${amount.toLocaleString('id-ID')}`;
  }
}

/* ============================================================================
   1. SKU, TKK & DIKLAT TRACKER
   ============================================================================ */
interface MemberKarierSubViewProps {
  memberName: string;
  memberNta: string;
  memberGolongan: string;
  memberTingkatan: string;
  memberAmbalan?: string;
  karierList: PartisipanKarier[];
  diklatList: RiwayatDiklat[];
  isGuestPreview: boolean;
  onAddKarierRequest?: (payload: Omit<PartisipanKarier, 'id'>) => void;
  onUpdateKarierProgress?: (id: number, updates: Partial<PartisipanKarier>) => void;
  onNotify: (msg: string, type: 'success' | 'error' | 'info') => void;
}

const SKU_LEVEL_OPTIONS: SkuLevelKey[] = ['Bantara', 'Laksana', 'Garuda', 'Penggalang'];

export const MemberKarierSubView: React.FC<MemberKarierSubViewProps> = ({
  memberName,
  memberNta,
  memberGolongan,
  memberTingkatan,
  memberAmbalan,
  karierList,
  diklatList,
  isGuestPreview,
  onAddKarierRequest,
  onUpdateKarierProgress,
  onNotify,
}) => {
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [kategori, setKategori] = useState<KategoriKarier>('SKU / SKK');
  const [program, setProgram] = useState('');
  const [tkkWajib, setTkkWajib] = useState('');
  const [catatan, setCatatan] = useState('');

  // Interactive Buku Saku SKU state
  const [selectedSkuLevel, setSelectedSkuLevel] = useState<SkuLevelKey>(() =>
    resolveDefaultSkuLevel(memberGolongan, memberTingkatan)
  );
  const [localCheckedMap, setLocalCheckedMap] = useState<Record<string, boolean>>({});
  const [selectedTkks, setSelectedTkks] = useState<string[]>([]);

  const matchingLevelRecord = useMemo(() => {
    const key = selectedSkuLevel.toLowerCase();
    return karierList.find(
      (item) =>
        String(item.program || '').toLowerCase().includes(key) ||
        String(item.tingkatGolongan || '').toLowerCase().includes(key)
    );
  }, [karierList, selectedSkuLevel]);

  const curriculumItems = SKU_CURRICULUM[selectedSkuLevel];

  const effectiveCheckedIds = useMemo(() => {
    const fromCloud = matchingLevelRecord?.butirSelesai || [];
    const merged = new Set<string>(fromCloud);
    for (const item of curriculumItems) {
      if (localCheckedMap[item.id] === true) merged.add(item.id);
      if (localCheckedMap[item.id] === false) merged.delete(item.id);
    }
    return curriculumItems.filter((item) => merged.has(item.id)).map((item) => item.id);
  }, [matchingLevelRecord?.butirSelesai, curriculumItems, localCheckedMap]);

  const effectiveTkkList = useMemo(() => {
    if (selectedTkks.length > 0) return selectedTkks;
    if (matchingLevelRecord?.tkkWajib) {
      return matchingLevelRecord.tkkWajib
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
    }
    return [];
  }, [selectedTkks, matchingLevelRecord?.tkkWajib]);

  const bukuSakuPct =
    curriculumItems.length > 0
      ? Math.round((effectiveCheckedIds.length / curriculumItems.length) * 100)
      : 0;

  const avgProgres = useMemo(() => {
    if (karierList.length === 0) return bukuSakuPct;
    const sum = karierList.reduce(
      (acc, item) => acc + (item.progres ?? (item.status === 'Selesai' ? 100 : 40)),
      0
    );
    return Math.round(sum / karierList.length);
  }, [karierList, bukuSakuPct]);

  const toggleSkuPoint = (pointId: string) => {
    const currentlyChecked = effectiveCheckedIds.includes(pointId);
    setLocalCheckedMap((prev) => ({
      ...prev,
      [pointId]: !currentlyChecked,
    }));
  };

  const toggleTkkItem = (tkk: string) => {
    const base = effectiveTkkList;
    if (base.includes(tkk)) {
      setSelectedTkks(base.filter((item) => item !== tkk));
    } else {
      setSelectedTkks([...base, tkk]);
    }
  };

  const handleSaveBukuSaku = () => {
    if (isGuestPreview) {
      onNotify('Mode pratinjau tidak dapat menyimpan progres SKU ke server.', 'info');
      return;
    }
    const tkkStr = effectiveTkkList.join(', ');
    if (matchingLevelRecord && onUpdateKarierProgress) {
      onUpdateKarierProgress(matchingLevelRecord.id, {
        butirSelesai: effectiveCheckedIds,
        progres: bukuSakuPct,
        tkkWajib: tkkStr || matchingLevelRecord.tkkWajib,
        ambalan: memberAmbalan || matchingLevelRecord.ambalan,
      });
      onNotify(
        `Progres Buku Saku ${selectedSkuLevel} (${bukuSakuPct}%) disinkronkan untuk verifikasi pembina.`,
        'success'
      );
      return;
    }
    if (!onAddKarierRequest) {
      onNotify('Sinkronisasi Buku Saku belum tersedia pada mode ini.', 'error');
      return;
    }
    onAddKarierRequest({
      nama: memberName,
      nta: memberNta || '-',
      ambalan: memberAmbalan,
      kategori: selectedSkuLevel === 'Garuda' ? 'Pramuka Garuda' : 'SKU / SKK',
      program:
        selectedSkuLevel === 'Garuda'
          ? 'Pramuka Garuda'
          : `Buku Saku SKU ${selectedSkuLevel}`,
      tingkatGolongan: `${memberGolongan} · ${selectedSkuLevel}`,
      tkkWajib: tkkStr || undefined,
      butirSelesai: effectiveCheckedIds,
      progres: bukuSakuPct,
      catatan: `Capai ${effectiveCheckedIds.length}/${curriculumItems.length} butir SKU ${selectedSkuLevel}`,
      status: bukuSakuPct >= 100 ? 'Lolos Verifikasi' : 'Uji SKU Tahap 2',
    });
    onNotify(
      `Buku Saku SKU ${selectedSkuLevel} (${bukuSakuPct}%) dikirim ke pembina satuan.`,
      'success'
    );
  };

  const handleSubmitKarier = (e: React.FormEvent) => {
    e.preventDefault();
    if (isGuestPreview) {
      onNotify('Mode pratinjau tidak dapat mengirim pengajuan baru.', 'info');
      return;
    }
    if (!program.trim()) {
      onNotify('Tuliskan nama program/poin SKU atau TKK yang diajukan.', 'error');
      return;
    }
    if (!onAddKarierRequest) {
      onNotify('Pengajuan SKU/TKK belum tersedia pada mode ini.', 'error');
      return;
    }
    onAddKarierRequest({
      nama: memberName,
      nta: memberNta || '-',
      ambalan: memberAmbalan,
      kategori,
      program: program.trim(),
      tingkatGolongan: `${memberGolongan} · ${memberTingkatan}`,
      tkkWajib: tkkWajib.trim() || undefined,
      progres: 15,
      catatan: catatan.trim() || 'Diajukan mandiri melalui Aplikasi Anggota',
      status: 'Uji SKU Tahap 2',
    });
    setProgram('');
    setTkkWajib('');
    setCatatan('');
    setIsFormOpen(false);
    onNotify('Pengajuan uji SKU/TKK terkirim ke pengurus.', 'success');
  };

  return (
    <div className="space-y-4">
      {/* Header & Summary */}
      <section className="mref-card rounded-[20px] p-4 @md:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <h3 className="text-base @md:text-lg font-extrabold mref-ink">
              Buku Saku SKU, TKK &amp; Diklat
            </h3>
            <p className="text-xs mref-muted">
              Tandai poin SKU yang telah dikuasai dan sinkronkan ke pembina satuan Anda
            </p>
          </div>
          {!isGuestPreview && onAddKarierRequest && (
            <button
              type="button"
              onClick={() => setIsFormOpen(true)}
              className="mref-crimson-btn inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-bold cursor-pointer shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Ajukan Uji SKU/TKK</span>
            </button>
          )}
        </div>

        <div className="grid grid-cols-3 gap-2 @md:gap-2.5 tabular-nums">
          <div className="rounded-[20px] mref-surface-muted p-2.5 @md:p-3 text-center">
            <div className="text-[10px] @md:text-[10.5px] font-semibold mref-muted leading-tight">
              Program SKU/TKK
            </div>
            <div className="text-base @md:text-xl font-extrabold mref-ink mt-0.5">
              {karierList.length}
            </div>
          </div>
          <div className="rounded-[20px] mref-surface-muted p-2.5 @md:p-3 text-center">
            <div className="text-[10px] @md:text-[10.5px] font-semibold mref-muted leading-tight">
              Rata Progres
            </div>
            <div className="text-base @md:text-xl font-extrabold mref-accent mt-0.5">{avgProgres}%</div>
          </div>
          <div className="rounded-[20px] mref-surface-muted p-2.5 @md:p-3 text-center">
            <div className="text-[10px] @md:text-[10.5px] font-semibold mref-muted leading-tight">
              Riwayat Diklat
            </div>
            <div className="text-base @md:text-xl font-extrabold mref-ink mt-0.5">
              {diklatList.length}
            </div>
          </div>
        </div>
      </section>

      {/* Buku Saku SKU Interaktif */}
      <section className="mref-card rounded-[20px] p-4 @md:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <BookOpen className="w-4 h-4 mref-accent shrink-0" />
            <div>
              <h4 className="text-sm font-extrabold mref-ink">Checklist Buku Saku Digital</h4>
              <p className="text-[11px] mref-muted">
                {effectiveCheckedIds.length}/{curriculumItems.length} butir SKU {selectedSkuLevel}{' '}
                ditandai ({bukuSakuPct}%)
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {SKU_LEVEL_OPTIONS.map((lvl) => {
              const active = selectedSkuLevel === lvl;
              return (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => {
                    setSelectedSkuLevel(lvl);
                    setLocalCheckedMap({});
                    setSelectedTkks([]);
                  }}
                  className={`px-3 py-1 rounded-full text-[11px] font-bold cursor-pointer ${
                    active ? 'mref-pill-active' : 'mref-pill'
                  }`}
                >
                  {lvl}
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-1">
          <div className="w-full h-2.5 rounded-full mref-surface-muted overflow-hidden">
            <div
              style={{ width: `${bukuSakuPct}%`, background: 'var(--mref-accent-gradient)' }}
              className="h-full rounded-full transition-all duration-300"
            />
          </div>
        </div>

        <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
          {curriculumItems.map((point) => {
            const checked = effectiveCheckedIds.includes(point.id);
            const verified = (matchingLevelRecord?.butirTerverifikasi || []).includes(point.id);
            const review = matchingLevelRecord?.butirPenguji?.[point.id];
            return (
              <button
                key={point.id}
                type="button"
                onClick={() => toggleSkuPoint(point.id)}
                className={`w-full text-left rounded-[20px] p-3 flex items-start gap-3 transition-colors cursor-pointer ${
                  verified || review?.status === 'Lulus'
                    ? 'bg-emerald-500/15 border border-emerald-500/40'
                    : review?.status === 'Perbaikan'
                      ? 'bg-amber-500/10 border border-amber-500/35'
                      : checked
                        ? 'bg-emerald-500/10 border border-emerald-500/25'
                        : 'mref-surface-muted border border-transparent'
                }`}
              >
                <span
                  className={`w-5 h-5 rounded-md flex items-center justify-center shrink-0 mt-0.5 border ${
                    checked || verified
                      ? 'bg-emerald-600 border-emerald-600 text-white'
                      : 'border-slate-400/40 bg-transparent'
                  }`}
                >
                  {(checked || verified) && <Check className="w-3.5 h-3.5" strokeWidth={3} />}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5 mb-0.5">
                    <span className="text-[10.5px] font-extrabold mref-accent">{point.kode}</span>
                    <span className="mref-cat-chip px-2 py-0.5 rounded-full text-[9.5px] font-bold">
                      {point.bidang}
                    </span>
                    {(verified || review?.status === 'Lulus') && (
                      <span className="px-2 py-0.5 rounded-full text-[9.5px] font-bold bg-emerald-500/20 text-emerald-600 tabular-nums">
                        ✓ Teruji{review?.penguji ? ` · ${review.penguji}` : ''}
                        {review?.tanggal ? ` (${review.tanggal})` : ''}
                      </span>
                    )}
                    {review?.status === 'Perbaikan' && (
                      <span className="px-2 py-0.5 rounded-full text-[9.5px] font-bold bg-amber-500/20 text-amber-600">
                        Perlu Perbaikan{review.catatan ? `: ${review.catatan}` : ''}
                      </span>
                    )}
                  </div>
                  <p
                    className={`text-xs leading-snug ${
                      checked || verified ? 'mref-ink font-semibold' : 'mref-ink-secondary'
                    }`}
                  >
                    {point.judul}
                  </p>
                </div>
              </button>
            );
          })}
        </div>

        <div className="space-y-2 pt-2 border-t mref-hairline">
          <div className="flex items-center justify-between">
            <span className="text-xs font-extrabold mref-ink">
              Tanda Kecakapan Khusus (TKK) Dikuasai
            </span>
            <span className="text-[11px] mref-muted tabular-nums">
              {effectiveTkkList.length} dipilih
            </span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {TKK_MANDATORY_LIST.map((tkk) => {
              const selected = effectiveTkkList.includes(tkk);
              return (
                <button
                  key={tkk}
                  type="button"
                  onClick={() => toggleTkkItem(tkk)}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-bold cursor-pointer transition-colors ${
                    selected ? 'mref-crimson-btn' : 'mref-pill'
                  }`}
                >
                  {selected ? `✓ ${tkk}` : tkk}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <span className="text-[11px] mref-muted">
            {matchingLevelRecord
              ? `Status pembina: ${matchingLevelRecord.status}`
              : 'Belum tersimpan di daftar uji pembina'}
          </span>
          <button
            type="button"
            onClick={handleSaveBukuSaku}
            className="mref-crimson-btn inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-bold cursor-pointer"
          >
            <Send className="w-3.5 h-3.5" />
            <span>
              {matchingLevelRecord ? 'Simpan & Sinkronkan SKU' : 'Kirim Progres ke Pembina'}
            </span>
          </button>
        </div>
      </section>

      {/* Daftar SKU / TKK / Garuda */}
      <section className="mref-card rounded-[20px] overflow-hidden">
        <div className="px-5 py-3.5 mref-divider flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Award className="w-4 h-4 mref-accent shrink-0" />
            <h4 className="text-sm font-extrabold mref-ink">Catatan SKU, TKK &amp; Garuda</h4>
          </div>
          <span className="text-[11px] mref-muted tabular-nums">{karierList.length} item</span>
        </div>

        {karierList.length === 0 ? (
          <div className="p-6 text-center space-y-1.5">
            <BookOpen className="w-6 h-6 mx-auto mref-muted opacity-70" />
            <p className="text-xs font-bold mref-ink">Belum Ada Catatan SKU/TKK</p>
            <p className="text-[11.5px] mref-muted">
              Tandai Buku Saku di atas atau ajukan uji SKU baru agar pembina dapat memverifikasi capaian Anda.
            </p>
          </div>
        ) : (
          <div>
            {karierList.map((item, idx) => {
              const pct = Math.min(100, Math.max(0, item.progres ?? (item.status === 'Selesai' ? 100 : 50)));
              return (
                <div
                  key={item.id}
                  className={`p-4 @md:px-5 space-y-2.5 ${idx < karierList.length - 1 ? 'mref-divider' : ''}`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5 mb-1">
                        <span className="mref-cat-chip px-2 py-0.5 rounded-full text-[10px] font-bold">
                          {item.kategori || 'SKU / SKK'}
                        </span>
                        {item.tingkatGolongan && (
                          <span className="text-[10.5px] font-semibold mref-muted">
                            {item.tingkatGolongan}
                          </span>
                        )}
                      </div>
                      <div className="text-sm font-extrabold mref-ink">{item.program}</div>
                    </div>
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[10.5px] font-bold shrink-0 ${
                        item.status === 'Selesai' || item.status === 'Lolos Verifikasi'
                          ? 'bg-emerald-500/15 text-emerald-600'
                          : 'bg-amber-500/15 text-amber-600'
                      }`}
                    >
                      {item.status}
                    </span>
                  </div>

                  <div className="space-y-1">
                    <div className="flex justify-between text-[11px] mref-muted tabular-nums">
                      <span>Progres Pencapaian</span>
                      <span className="font-bold mref-ink">{pct}%</span>
                    </div>
                    <div className="w-full h-2 rounded-full mref-surface-muted overflow-hidden">
                      <div
                        style={{ width: `${pct}%`, background: 'var(--mref-accent-gradient)' }}
                        className="h-full rounded-full transition-all duration-300"
                      />
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] mref-muted">
                    {item.tkkWajib && <span>TKK: {item.tkkWajib}</span>}
                    {item.nomorSk && <span className="tabular-nums">No. SK: {item.nomorSk}</span>}
                    {item.tanggalPencapaian && (
                      <span className="tabular-nums">Tanggal: {item.tanggalPencapaian}</span>
                    )}
                  </div>
                  {item.catatan && (
                    <p className="text-[11px] mref-ink-secondary rounded-[20px] mref-surface-muted px-3 py-2">
                      {item.catatan}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Riwayat Diklat */}
      <section className="mref-card rounded-[20px] overflow-hidden">
        <div className="px-5 py-3.5 mref-divider flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <GraduationCap className="w-4 h-4 mref-accent shrink-0" />
            <h4 className="text-sm font-extrabold mref-ink">Riwayat Diklat &amp; Kursus</h4>
          </div>
          <span className="text-[11px] mref-muted tabular-nums">{diklatList.length} kursus</span>
        </div>

        {diklatList.length === 0 ? (
          <div className="p-6 text-center text-xs mref-muted">
            Belum ada riwayat kursus/diklat (KMD, KML, LPK, dll.) yang tercatat.
          </div>
        ) : (
          <div>
            {diklatList.map((d, idx) => (
              <div
                key={d.id}
                className={`p-4 @md:px-5 flex flex-wrap items-center justify-between gap-3 ${
                  idx < diklatList.length - 1 ? 'mref-divider' : ''
                }`}
              >
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="mref-cat-chip px-2 py-0.5 rounded-full text-[10px] font-bold">
                      {d.jenisKursus}
                    </span>
                    <span
                      className={`text-[10.5px] font-bold ${
                        d.status === 'Lulus' ? 'text-emerald-600' : 'mref-accent'
                      }`}
                    >
                      {d.status}
                    </span>
                  </div>
                  <div className="text-sm font-extrabold mref-ink truncate">{d.namaKursus}</div>
                  <div className="text-[11px] mref-muted tabular-nums">
                    {d.penyelenggara} · {d.tanggalMulai}
                    {d.nomorSertifikat ? ` · No. ${d.nomorSertifikat}` : ''}
                  </div>
                </div>
                {d.sertifikatDataUrl && (
                  <a
                    href={d.sertifikatDataUrl}
                    download={d.sertifikatNama || `Sertifikat-${d.jenisKursus}.pdf`}
                    className="mref-pill inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-bold"
                  >
                    <Download className="w-3.5 h-3.5 mref-accent" />
                    <span>Sertifikat</span>
                  </a>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      <MemberIosModal
        isOpen={isFormOpen}
        onClose={() => setIsFormOpen(false)}
        eyebrow="SKU, TKK & Garuda"
        title="Ajukan Uji SKU / TKK / Garuda"
        icon={<Award className="w-5 h-5" />}
        asForm
        onSubmit={handleSubmitKarier}
        footer={
          <>
            <button
              type="button"
              onClick={() => setIsFormOpen(false)}
              className="mref-pill px-4 py-2 rounded-full text-xs font-bold cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              className="mref-crimson-btn inline-flex items-center gap-1.5 px-5 py-2 rounded-full text-xs font-bold cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
              <span>Kirim Pengajuan</span>
            </button>
          </>
        }
      >
        <div className="space-y-3.5">
          <div>
            <label className="block text-xs font-bold mref-ink-secondary mb-1">Kategori</label>
            <select
              value={kategori}
              onChange={(e) => setKategori(e.target.value as KategoriKarier)}
              className="mref-input w-full px-3.5 py-2.5 rounded-[20px] text-sm"
            >
              <option value="SKU / SKK">SKU / SKK</option>
              <option value="Pramuka Garuda">Pramuka Garuda</option>
              <option value="Tanda Jasa">Tanda Jasa</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-bold mref-ink-secondary mb-1">
              Nama Program / Poin SKU *
            </label>
            <input
              type="text"
              required
              value={program}
              onChange={(e) => setProgram(e.target.value)}
              placeholder="Contoh: Uji SKU Penegak Bantara Poin 1-10"
              className="mref-input w-full px-4 py-2.5 rounded-[20px] text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-bold mref-ink-secondary mb-1">
              TKK yang Diajukan (Opsional)
            </label>
            <input
              type="text"
              value={tkkWajib}
              onChange={(e) => setTkkWajib(e.target.value)}
              placeholder="Contoh: P3K, Berkemah, Pengatur Ruangan"
              className="mref-input w-full px-4 py-2.5 rounded-[20px] text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-bold mref-ink-secondary mb-1">Catatan</label>
            <textarea
              rows={2}
              value={catatan}
              onChange={(e) => setCatatan(e.target.value)}
              placeholder="Siap diuji pada latihan rutin hari Sabtu..."
              className="mref-input w-full px-4 py-2.5 rounded-[20px] text-sm resize-none"
            />
          </div>
        </div>
      </MemberIosModal>
    </div>
  );
};

/* ============================================================================
   2. STATUS IURAN & KAS ANGGOTA
   ============================================================================ */
interface MemberIuranSubViewProps {
  iuranList: IuranAnggota[];
  matchedOrg?: Organisasi;
  isGuestPreview: boolean;
  onUpdateIuran?: (id: number, updates: Partial<IuranAnggota>) => void;
  onNotify: (msg: string, type: 'success' | 'error' | 'info') => void;
}

export const MemberIuranSubView: React.FC<MemberIuranSubViewProps> = ({
  iuranList,
  matchedOrg,
  isGuestPreview,
  onUpdateIuran,
  onNotify,
}) => {
  const [confirmingItem, setConfirmingItem] = useState<IuranAnggota | null>(null);
  const [metode, setMetode] = useState<MetodePembayaranKeuangan>('Transfer Bank');
  const [catatanBayar, setCatatanBayar] = useState('');

  const safeIuranList = useMemo(
    () => (Array.isArray(iuranList) ? iuranList.filter(Boolean) : []),
    [iuranList]
  );

  const summary = useMemo(() => {
    let lunas = 0;
    let belumLunas = 0;
    let menunggu = 0;
    for (const item of safeIuranList) {
      const nom = Number(item.nominal ?? 0);
      if (item.status === 'Lunas') lunas += nom;
      else if (item.status === 'Belum Lunas') belumLunas += nom;
      else menunggu += 1;
    }
    return { lunas, belumLunas, menunggu };
  }, [safeIuranList]);

  const handleConfirmPay = (e: React.FormEvent) => {
    e.preventDefault();
    if (!confirmingItem) return;
    if (isGuestPreview) {
      onNotify('Mode pratinjau tidak dapat mengubah status iuran.', 'info');
      return;
    }
    if (!onUpdateIuran) {
      onNotify('Fitur konfirmasi iuran belum tersedia.', 'error');
      return;
    }
    const today = new Date().toISOString().slice(0, 10);
    onUpdateIuran(confirmingItem.id, {
      status: 'Menunggu Verifikasi',
      metodePembayaran: metode,
      tanggalBayar: today,
      catatan: catatanBayar.trim() || 'Dikonfirmasi melalui Aplikasi Anggota',
    });
    setConfirmingItem(null);
    setCatatanBayar('');
    onNotify('Konfirmasi pembayaran terkirim ke Bendahara untuk diverifikasi.', 'success');
  };

  return (
    <div className="space-y-4">
      <section className="mref-card rounded-[20px] p-4 @md:p-6 space-y-4">
        <div>
          <h3 className="text-base @md:text-lg font-extrabold mref-ink">Status Iuran &amp; Kas Anggota</h3>
          <p className="text-xs mref-muted">
            Riwayat iuran rutin, kontribusi kegiatan, dan informasi rekening organisasi
          </p>
        </div>

        <div className="grid grid-cols-1 @md:grid-cols-3 gap-2.5 tabular-nums">
          <div className="rounded-[20px] mref-surface-muted p-3.5">
            <div className="text-[10.5px] font-semibold mref-muted">Total Lunas</div>
            <div className="text-base font-extrabold text-emerald-600 mt-0.5">
              {formatRupiah(summary.lunas)}
            </div>
          </div>
          <div className="rounded-[20px] mref-surface-muted p-3.5">
            <div className="text-[10.5px] font-semibold mref-muted">Tagihan Aktif</div>
            <div className="text-base font-extrabold mref-accent mt-0.5">
              {formatRupiah(summary.belumLunas)}
            </div>
          </div>
          <div className="rounded-[20px] mref-surface-muted p-3.5">
            <div className="text-[10.5px] font-semibold mref-muted">Menunggu Verifikasi</div>
            <div className="text-base font-extrabold mref-ink mt-0.5">{summary.menunggu} item</div>
          </div>
        </div>

        {matchedOrg?.nomorRekening && (
          <div className="rounded-[20px] mref-surface-muted p-4 flex items-start gap-3">
            <div className="w-9 h-9 rounded-xl mref-crimson-icon flex items-center justify-center shrink-0">
              <Landmark className="w-4 h-4" />
            </div>
            <div className="min-w-0 text-xs space-y-0.5">
              <div className="font-extrabold mref-ink">
                Rekening Kas {matchedOrg.namaBank || matchedOrg.nama}
              </div>
              <div className="font-bold mref-accent tabular-nums">{matchedOrg.nomorRekening}</div>
              {matchedOrg.atasNamaRekening && (
                <div className="mref-muted">a.n. {matchedOrg.atasNamaRekening}</div>
              )}
            </div>
          </div>
        )}
      </section>

      <section className="mref-card rounded-[20px] overflow-hidden">
        <div className="px-5 py-3.5 mref-divider flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Wallet className="w-4 h-4 mref-accent shrink-0" />
            <h4 className="text-sm font-extrabold mref-ink">Riwayat Tagihan Iuran</h4>
          </div>
          <span className="text-[11px] mref-muted tabular-nums">{iuranList.length} catatan</span>
        </div>

        {iuranList.length === 0 ? (
          <div className="p-6 text-center space-y-1.5">
            <CreditCard className="w-6 h-6 mx-auto mref-muted opacity-70" />
            <p className="text-xs font-bold mref-ink">Belum Ada Catatan Iuran</p>
            <p className="text-[11.5px] mref-muted">
              Tagihan atau bukti pembayaran iuran yang dicatat Bendahara akan muncul di sini.
            </p>
          </div>
        ) : (
          <div>
            {iuranList.map((item, idx) => (
              <div
                key={item.id}
                className={`p-4 @md:px-5 flex flex-wrap items-center justify-between gap-3 ${
                  idx < iuranList.length - 1 ? 'mref-divider' : ''
                }`}
              >
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-extrabold mref-ink">{item.periode}</span>
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                        item.status === 'Lunas'
                          ? 'bg-emerald-500/15 text-emerald-600'
                          : item.status === 'Menunggu Verifikasi'
                            ? 'bg-amber-500/15 text-amber-600'
                            : 'mref-crimson-badge'
                      }`}
                    >
                      {item.status}
                    </span>
                  </div>
                  <div className="text-xs font-bold mref-accent tabular-nums">
                    {formatRupiah(item.nominal)} · {item.metodePembayaran}
                  </div>
                  <div className="text-[11px] mref-muted tabular-nums">
                    {item.organisasi}
                    {item.tanggalBayar ? ` · Dibayar ${item.tanggalBayar}` : ''}
                  </div>
                  {item.catatan && (
                    <div className="text-[11px] mref-ink-secondary">{item.catatan}</div>
                  )}
                </div>

                {item.status === 'Belum Lunas' && !isGuestPreview && onUpdateIuran && (
                  <button
                    type="button"
                    onClick={() => {
                      setConfirmingItem(item);
                      setMetode(item.metodePembayaran || 'Transfer Bank');
                      setCatatanBayar('');
                    }}
                    className="mref-crimson-btn inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-bold cursor-pointer shrink-0"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Konfirmasi Bayar</span>
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      <Modal
        isOpen={Boolean(confirmingItem)}
        onClose={() => setConfirmingItem(null)}
        title="Konfirmasi Pembayaran Iuran"
        subtitle={confirmingItem ? `${confirmingItem.periode} · ${formatRupiah(confirmingItem.nominal)}` : undefined}
        maxWidthClass="max-w-md"
      >
        <form onSubmit={handleConfirmPay} className="space-y-3.5">
          <div>
            <label className="block text-xs font-semibold text-[#AEAEB2] mb-1">
              Metode Pembayaran
            </label>
            <select
              value={metode}
              onChange={(e) => setMetode(e.target.value as MetodePembayaranKeuangan)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-white/15 bg-[#2C2C2E] text-white text-xs"
            >
              <option value="Transfer Bank">Transfer Bank</option>
              <option value="QRIS">QRIS</option>
              <option value="Tunai">Tunai</option>
              <option value="Lainnya">Lainnya</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#AEAEB2] mb-1">
              Catatan / Referensi Bukti
            </label>
            <input
              type="text"
              value={catatanBayar}
              onChange={(e) => setCatatanBayar(e.target.value)}
              placeholder="Contoh: Transfer BRI a.n. Nama Anda"
              className="w-full px-3.5 py-2.5 rounded-xl border border-white/15 bg-[#2C2C2E] text-white placeholder:text-[#8E8E93] text-xs"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setConfirmingItem(null)}
              className="px-4 py-2 rounded-xl bg-[#2C2C2E] border border-white/15 text-xs font-semibold text-[#E5E5EA] cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-[#9b0923] hover:bg-[#b4102e] text-white text-xs font-bold cursor-pointer"
            >
              Kirim Konfirmasi
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

/* ============================================================================
   3. KATALOG & PEMINJAMAN INVENTARIS SANGGAR
   ============================================================================ */
interface MemberInventarisSubViewProps {
  inventaris: Inventaris[];
  peminjamanList: PeminjamanInventaris[];
  memberName: string;
  memberNta: string;
  memberAmbalan: string;
  memberPhone?: string;
  isGuestPreview: boolean;
  onRequestBorrow?: (payload: Omit<PeminjamanInventaris, 'id'>) => void;
  onNotify: (msg: string, type: 'success' | 'error' | 'info') => void;
}

export const MemberInventarisSubView: React.FC<MemberInventarisSubViewProps> = ({
  inventaris,
  peminjamanList,
  memberName,
  memberNta,
  memberAmbalan,
  memberPhone,
  isGuestPreview,
  onRequestBorrow,
  onNotify,
}) => {
  const [search, setSearch] = useState('');
  const [borrowTarget, setBorrowTarget] = useState<{ item: Inventaris; available: number } | null>(
    null
  );
  const [qty, setQty] = useState(1);
  const [tglPinjam, setTglPinjam] = useState(() => new Date().toISOString().slice(0, 10));
  const [tglKembali, setTglKembali] = useState(() => {
    const dt = new Date();
    dt.setDate(dt.getDate() + 3);
    return dt.toISOString().slice(0, 10);
  });
  const [keperluan, setKeperluan] = useState('');

  const safeInventaris = useMemo(
    () => (Array.isArray(inventaris) ? inventaris.filter(Boolean) : []),
    [inventaris]
  );
  const safePeminjamanList = useMemo(
    () => (Array.isArray(peminjamanList) ? peminjamanList.filter(Boolean) : []),
    [peminjamanList]
  );

  const activeBorrowMap = useMemo(() => {
    const map = new Map<number, number>();
    for (const p of safePeminjamanList) {
      if (p.status === 'Dipinjam' || p.status === 'Terlambat') {
        map.set(p.inventarisId, (map.get(p.inventarisId) || 0) + Number(p.jumlahDipinjam ?? 0));
      }
    }
    return map;
  }, [safePeminjamanList]);

  const myBorrowings = useMemo(() => {
    const normNta = String(memberNta || '').trim().toUpperCase();
    const normName = String(memberName || '').trim().toLowerCase();
    return safePeminjamanList.filter((p) => {
      if (normNta && normNta !== '-' && String(p.ntaPeminjam || '').trim().toUpperCase() === normNta) {
        return true;
      }
      return String(p.namaPeminjam || '').trim().toLowerCase() === normName;
    });
  }, [safePeminjamanList, memberNta, memberName]);

  const filteredCatalog = useMemo(() => {
    const q = String(search || '').trim().toLowerCase();
    return safeInventaris.filter((item) => {
      if (!q) return true;
      return (
        String(item.nama || '').toLowerCase().includes(q) ||
        String(item.kategori || '').toLowerCase().includes(q) ||
        String(item.kode || '').toLowerCase().includes(q) ||
        String(item.lokasi || '').toLowerCase().includes(q)
      );
    });
  }, [safeInventaris, search]);

  const handleBorrowSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!borrowTarget) return;
    if (isGuestPreview) {
      onNotify('Mode pratinjau tidak dapat mengajukan peminjaman.', 'info');
      return;
    }
    if (!onRequestBorrow) {
      onNotify('Fitur peminjaman alat belum tersedia.', 'error');
      return;
    }
    if (qty < 1 || qty > borrowTarget.available) {
      onNotify(`Jumlah pinjam harus antara 1 hingga ${borrowTarget.available}.`, 'error');
      return;
    }
    if (!keperluan.trim()) {
      onNotify('Isi keperluan peminjaman barang terlebih dahulu.', 'error');
      return;
    }
    onRequestBorrow({
      kodePeminjaman: '',
      inventarisId: borrowTarget.item.id,
      kodeBarang: borrowTarget.item.kode,
      namaBarang: borrowTarget.item.nama,
      jumlahDipinjam: qty,
      namaPeminjam: memberName,
      ntaPeminjam: memberNta || undefined,
      organisasiPeminjam: memberAmbalan || undefined,
      noTeleponPeminjam: memberPhone || undefined,
      keperluan: keperluan.trim(),
      tanggalPinjam: tglPinjam,
      tanggalRencanaKembali: tglKembali,
      catatan: 'Diajukan mandiri melalui Aplikasi Anggota',
      status: 'Dipinjam',
    });
    setBorrowTarget(null);
    setKeperluan('');
    setQty(1);
    onNotify('Peminjaman perlengkapan sanggar tercatat di sistem inventaris.', 'success');
  };

  return (
    <div className="space-y-4">
      <section className="mref-card rounded-[20px] p-4 @md:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0">
            <h3 className="text-base @md:text-lg font-extrabold mref-ink">
              Inventaris &amp; Peminjaman Sanggar
            </h3>
            <p className="text-xs mref-muted">
              Cek ketersediaan perlengkapan dan ajukan peminjaman untuk kegiatan
            </p>
          </div>
          <span className="mref-cat-chip px-3 py-1 rounded-full text-[11px] font-bold tabular-nums shrink-0">
            {inventaris.length} Jenis Alat
          </span>
        </div>

        <div className="relative">
          <Search className="w-4 h-4 mref-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari tenda, kompas, HT, kategori..."
            className="mref-input w-full pl-10 pr-4 py-2.5 rounded-full text-xs font-medium"
          />
        </div>
      </section>

      {/* Riwayat Peminjaman Saya */}
      {myBorrowings.length > 0 && (
        <section className="mref-card rounded-[20px] overflow-hidden">
          <div className="px-5 py-3.5 mref-divider flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Clock className="w-4 h-4 mref-accent shrink-0" />
              <h4 className="text-sm font-extrabold mref-ink">Peminjaman Saya</h4>
            </div>
            <span className="text-[11px] mref-muted tabular-nums">{myBorrowings.length} catatan</span>
          </div>
          <div>
            {myBorrowings.map((p, idx) => (
              <div
                key={p.id}
                className={`p-4 @md:px-5 flex flex-wrap items-center justify-between gap-2 ${
                  idx < myBorrowings.length - 1 ? 'mref-divider' : ''
                }`}
              >
                <div className="min-w-0 space-y-0.5">
                  <div className="text-sm font-extrabold mref-ink">
                    {p.namaBarang} ({p.jumlahDipinjam}x)
                  </div>
                  <div className="text-[11px] mref-muted tabular-nums">
                    {p.kodePeminjaman} · Pinjam {p.tanggalPinjam} · Kembali {p.tanggalRencanaKembali}
                  </div>
                  <div className="text-[11px] mref-ink-secondary">{p.keperluan}</div>
                </div>
                <span
                  className={`px-2.5 py-0.5 rounded-full text-[10.5px] font-bold ${
                    p.status === 'Dikembalikan'
                      ? 'bg-emerald-500/15 text-emerald-600'
                      : p.status === 'Terlambat'
                        ? 'mref-crimson-badge'
                        : 'bg-amber-500/15 text-amber-600'
                  }`}
                >
                  {p.status}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Katalog Perlengkapan */}
      <div className="grid grid-cols-1 @2xl:grid-cols-2 gap-3">
        {filteredCatalog.length === 0 ? (
          <div className="@2xl:col-span-2 mref-card rounded-[20px] p-8 text-center space-y-1.5">
            <Package className="w-7 h-7 mx-auto mref-muted opacity-70" />
            <div className="text-sm font-extrabold mref-ink">Barang tidak ditemukan</div>
          </div>
        ) : (
          filteredCatalog.map((item) => {
            const borrowed = activeBorrowMap.get(item.id) || 0;
            const available = Math.max(0, item.jumlah - borrowed);
            const canBorrow = available > 0 && item.kondisi !== 'Rusak' && !isGuestPreview && Boolean(onRequestBorrow);
            return (
              <div key={item.id} className="mref-card rounded-[20px] p-4 flex flex-col justify-between gap-3">
                <div className="space-y-1.5">
                  <div className="flex items-start justify-between gap-2">
                    <span className="mref-cat-chip px-2 py-0.5 rounded-full text-[10px] font-bold">
                      {item.kategori}
                    </span>
                    <span
                      className={`text-[10.5px] font-bold ${
                        item.kondisi === 'Baik'
                          ? 'text-emerald-600'
                          : item.kondisi === 'Perlu Perbaikan'
                            ? 'text-amber-600'
                            : 'mref-accent'
                      }`}
                    >
                      {item.kondisi}
                    </span>
                  </div>
                  <div className="text-sm font-extrabold mref-ink leading-snug">{item.nama}</div>
                  <div className="text-[11px] mref-muted tabular-nums">
                    {item.kode} · {item.lokasi}
                  </div>
                </div>

                <div className="pt-2.5 border-t mref-hairline flex items-center justify-between gap-2">
                  <span className="text-xs font-bold mref-ink tabular-nums">
                    Tersedia: {available}/{item.jumlah}
                  </span>
                  <button
                    type="button"
                    disabled={!canBorrow}
                    onClick={() => {
                      setBorrowTarget({ item, available });
                      setQty(1);
                    }}
                    className="mref-crimson-btn inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-[11px] font-bold disabled:opacity-45 cursor-pointer"
                  >
                    <Box className="w-3 h-3" />
                    <span>Pinjam</span>
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      <Modal
        isOpen={Boolean(borrowTarget)}
        onClose={() => setBorrowTarget(null)}
        title="Ajukan Peminjaman Alat"
        subtitle={borrowTarget ? `${borrowTarget.item.nama} (Tersedia ${borrowTarget.available})` : undefined}
        maxWidthClass="max-w-md"
      >
        <form onSubmit={handleBorrowSubmit} className="space-y-3.5">
          <div>
            <label className="block text-xs font-semibold text-[#AEAEB2] mb-1">Jumlah Dipinjam</label>
            <input
              type="number"
              min={1}
              max={borrowTarget?.available || 1}
              value={qty}
              onChange={(e) => setQty(Number(e.target.value) || 1)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-white/15 bg-[#2C2C2E] text-white text-xs tabular-nums"
            />
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-xs font-semibold text-[#AEAEB2] mb-1">Tgl Pinjam</label>
              <input
                type="date"
                value={tglPinjam}
                onChange={(e) => setTglPinjam(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-white/15 bg-[#2C2C2E] text-white text-xs tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#AEAEB2] mb-1">Tgl Kembali</label>
              <input
                type="date"
                value={tglKembali}
                onChange={(e) => setTglKembali(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-white/15 bg-[#2C2C2E] text-white text-xs tabular-nums"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#AEAEB2] mb-1">Keperluan *</label>
            <input
              type="text"
              required
              value={keperluan}
              onChange={(e) => setKeperluan(e.target.value)}
              placeholder="Contoh: Kegiatan Kemah Bakti Ambalan"
              className="w-full px-3.5 py-2.5 rounded-xl border border-white/15 bg-[#2C2C2E] text-white placeholder:text-[#8E8E93] text-xs"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setBorrowTarget(null)}
              className="px-4 py-2 rounded-xl bg-[#2C2C2E] border border-white/15 text-xs font-semibold text-[#E5E5EA] cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#9b0923] hover:bg-[#b4102e] text-white text-xs font-bold cursor-pointer"
            >
              <FileBadge2 className="w-3.5 h-3.5" />
              <span>Konfirmasi Pinjam</span>
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
