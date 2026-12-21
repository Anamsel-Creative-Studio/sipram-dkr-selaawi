import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Award,
  CalendarDays,
  CheckCircle2,
  ChevronRight,
  Clock,
  ExternalLink,
  FileCheck2,
  Link2,
  MapPin,
  Package,
  Pencil,
  Plus,
  ShieldCheck,
  Trash2,
  Users,
  XCircle,
} from 'lucide-react';
import {
  Agenda,
  Inventaris,
  KategoriRencanaKegiatan,
  PeminjamanInventaris,
  RencanaKegiatan,
  StatusRencanaKegiatan,
} from '../../types/sipramuka';
import { ACTIVITY_POINT_RULES } from '../../utils/activityPoints';
import { todayISODate } from '../../utils/exportUtils';
import { checkInventoryConflict } from '../../utils/inventoryAvailability';
import { MemberIosModal } from '../member/MemberIosModal';

interface OrgRencanaKegiatanPanelProps {
  activeOrgName: string;
  rencanaList: RencanaKegiatan[];
  agendaList: Agenda[];
  inventarisList?: Inventaris[];
  peminjamanList?: PeminjamanInventaris[];
  peminjamName?: string;
  isPreviewMode?: boolean;
  onBack: () => void;
  onAddRencana?: (payload: Omit<RencanaKegiatan, 'id'>) => void;
  onUpdateRencana?: (id: number, updates: Partial<RencanaKegiatan>) => void;
  onDeleteRencana?: (id: number) => void;
  onAddPeminjamanInventaris?: (payload: Omit<PeminjamanInventaris, 'id'>) => void;
  onNotify: (msg: string, type: 'success' | 'error' | 'info') => void;
}

const STATUS_META: Record<
  StatusRencanaKegiatan,
  { label: string; badgeClass: string; icon: React.ComponentType<{ className?: string }> }
> = {
  Direncanakan: {
    label: 'Direncanakan',
    badgeClass: 'bg-slate-500/15 text-slate-600 dark:text-slate-300',
    icon: Clock,
  },
  Berjalan: {
    label: 'Berjalan',
    badgeClass: 'bg-sky-500/15 text-sky-700 dark:text-sky-300',
    icon: CalendarDays,
  },
  'Menunggu Verifikasi': {
    label: 'Menunggu Verifikasi',
    badgeClass: 'bg-amber-500/15 text-amber-700 dark:text-amber-300',
    icon: FileCheck2,
  },
  Terverifikasi: {
    label: 'Terverifikasi',
    badgeClass: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300',
    icon: ShieldCheck,
  },
  Ditolak: {
    label: 'Perlu Perbaikan',
    badgeClass: 'bg-rose-500/15 text-rose-700 dark:text-rose-300',
    icon: XCircle,
  },
};

function formatDateID(iso?: string): string {
  if (!iso) return '-';
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return iso;
  try {
    return new Intl.DateTimeFormat('id-ID', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    }).format(parsed);
  } catch {
    return iso;
  }
}

function formatRupiah(amount?: number): string {
  if (!amount || amount <= 0) return '-';
  return `Rp ${Math.round(amount).toLocaleString('id-ID')}`;
}

function isValidSocialPostUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase().replace(/^www\./, '');
    return (
      host === 'instagram.com' ||
      host.endsWith('.instagram.com') ||
      host === 'instagr.am' ||
      host === 'facebook.com' ||
      host.endsWith('.facebook.com') ||
      host === 'fb.com' ||
      host === 'fb.watch' ||
      host === 'tiktok.com' ||
      host.endsWith('.tiktok.com')
    );
  } catch {
    return false;
  }
}

export const OrgRencanaKegiatanPanel: React.FC<OrgRencanaKegiatanPanelProps> = ({
  activeOrgName,
  rencanaList,
  agendaList,
  inventarisList = [],
  peminjamanList = [],
  peminjamName,
  isPreviewMode = false,
  onBack,
  onAddRencana,
  onUpdateRencana,
  onDeleteRencana,
  onAddPeminjamanInventaris,
  onNotify,
}) => {
  const currentYear = new Date().getFullYear();
  const yearOptions = useMemo(
    () => [currentYear - 1, currentYear, currentYear + 1, currentYear + 2],
    [currentYear]
  );

  const [activeCategory, setActiveCategory] = useState<KategoriRencanaKegiatan>('organisasi');
  const [selectedYear, setSelectedYear] = useState<number>(currentYear);
  const [statusFilter, setStatusFilter] = useState<'Semua' | StatusRencanaKegiatan>('Semua');

  // Create / Edit plan modal
  const [planModalOpen, setPlanModalOpen] = useState(false);
  const [editingPlan, setEditingPlan] = useState<RencanaKegiatan | null>(null);
  const [formJudul, setFormJudul] = useState('');
  const [formDeskripsi, setFormDeskripsi] = useState('');
  const [formTahun, setFormTahun] = useState<number>(currentYear);
  const [formTglMulai, setFormTglMulai] = useState(() => todayISODate());
  const [formTglSelesai, setFormTglSelesai] = useState('');
  const [formLokasi, setFormLokasi] = useState('');
  const [formTargetPeserta, setFormTargetPeserta] = useState('30');
  const [formAnggaran, setFormAnggaran] = useState('');
  const [formAgendaId, setFormAgendaId] = useState<number | undefined>(undefined);
  const [selectedInvBookings, setSelectedInvBookings] = useState<
    Array<{ inventarisId: number; qty: number }>
  >([]);
  const [invPickerId, setInvPickerId] = useState<string>('');
  const [invPickerQty, setInvPickerQty] = useState<string>('1');

  // Evidence (anti-farming) modal
  const [evidenceTarget, setEvidenceTarget] = useState<RencanaKegiatan | null>(null);
  const [buktiKeterangan, setBuktiKeterangan] = useState('');
  const [buktiTanggal, setBuktiTanggal] = useState(() => todayISODate());
  const [buktiJumlahHadir, setBuktiJumlahHadir] = useState('10');
  const [buktiTautan, setBuktiTautan] = useState('');

  // Detail & Delete confirmation
  const [detailTarget, setDetailTarget] = useState<RencanaKegiatan | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<RencanaKegiatan | null>(null);

  const orgKey = activeOrgName.trim().toLowerCase();

  const orgPlansAll = useMemo(
    () =>
      (rencanaList || [])
        .filter((r) => Boolean(r) && String(r.organisasiNama || '').trim().toLowerCase() === orgKey)
        .sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || ''))),
    [rencanaList, orgKey]
  );

  const orgPlansByCategory = useMemo(
    () => orgPlansAll.filter((r) => r.kategori === activeCategory),
    [orgPlansAll, activeCategory]
  );

  const filteredPlans = useMemo(() => {
    return orgPlansByCategory.filter((item) => {
      if (activeCategory === 'organisasi' && Number(item.tahunRencana) !== selectedYear) {
        return false;
      }
      if (statusFilter !== 'Semua' && item.status !== statusFilter) {
        return false;
      }
      return true;
    });
  }, [orgPlansByCategory, activeCategory, selectedYear, statusFilter]);

  const joinedAgendaIds = useMemo(() => {
    const ids = new Set<number>();
    for (const r of orgPlansAll) {
      if (r.kategori === 'partisipasi' && typeof r.agendaId === 'number') {
        ids.add(r.agendaId);
      }
    }
    return ids;
  }, [orgPlansAll]);

  const agendaById = useMemo(() => {
    const map = new Map<number, Agenda>();
    for (const ag of agendaList || []) {
      map.set(ag.id, ag);
    }
    return map;
  }, [agendaList]);

  const summary = useMemo(() => {
    const scope =
      activeCategory === 'organisasi'
        ? orgPlansAll.filter(
            (r) => r.kategori === 'organisasi' && Number(r.tahunRencana) === selectedYear
          )
        : orgPlansAll.filter((r) => r.kategori === 'partisipasi');
    const menunggu = scope.filter((r) => r.status === 'Menunggu Verifikasi').length;
    const terverifikasi = scope.filter((r) => r.status === 'Terverifikasi').length;
    const totalPoin = scope.reduce(
      (sum, r) => sum + (r.status === 'Terverifikasi' ? Math.max(0, Number(r.poinDiberikan ?? 0)) : 0),
      0
    );
    return { total: scope.length, menunggu, terverifikasi, totalPoin };
  }, [orgPlansAll, activeCategory, selectedYear]);

  const openCreateOrganisasi = () => {
    setEditingPlan(null);
    setFormAgendaId(undefined);
    setFormJudul('');
    setFormDeskripsi('');
    setFormTahun(selectedYear);
    setFormTglMulai(
      selectedYear === currentYear ? todayISODate() : `${selectedYear}-01-15`
    );
    setFormTglSelesai('');
    setFormLokasi('');
    setFormTargetPeserta('30');
    setFormAnggaran('');
    setSelectedInvBookings([]);
    setInvPickerId('');
    setInvPickerQty('1');
    setPlanModalOpen(true);
  };

  const openJoinAgenda = (agenda: Agenda) => {
    if (joinedAgendaIds.has(agenda.id)) {
      onNotify('Organisasi ini sudah mendaftarkan partisipasi pada agenda tersebut.', 'info');
      return;
    }
    setEditingPlan(null);
    setFormAgendaId(agenda.id);
    setFormJudul(agenda.nama);
    setFormDeskripsi(`Partisipasi ${activeOrgName} pada agenda dashboard: ${agenda.nama}.`);
    setFormTahun(currentYear);
    setFormTglMulai(todayISODate());
    setFormTglSelesai('');
    setFormLokasi(agenda.lokasi || '');
    setFormTargetPeserta('10');
    setFormAnggaran('');
    setSelectedInvBookings([]);
    setInvPickerId('');
    setInvPickerQty('1');
    setPlanModalOpen(true);
  };

  const openEditPlan = (plan: RencanaKegiatan) => {
    setEditingPlan(plan);
    setFormAgendaId(plan.agendaId);
    setFormJudul(plan.judul);
    setFormDeskripsi(plan.deskripsi || '');
    setFormTahun(Number(plan.tahunRencana) || currentYear);
    setFormTglMulai(plan.tanggalRencana || todayISODate());
    setFormTglSelesai(plan.tanggalSelesai || '');
    setFormLokasi(plan.lokasi || '');
    setFormTargetPeserta(String(plan.targetPeserta ?? ''));
    setFormAnggaran(plan.anggaranEstimasi ? String(plan.anggaranEstimasi) : '');
    setSelectedInvBookings([]);
    setInvPickerId('');
    setInvPickerQty('1');
    setPlanModalOpen(true);
  };

  const invById = useMemo(() => {
    const map = new Map<number, Inventaris>();
    for (const inv of inventarisList) {
      map.set(inv.id, inv);
    }
    return map;
  }, [inventarisList]);

  const pickerConflictCheck = useMemo(() => {
    const id = Number(invPickerId);
    const item = invById.get(id);
    if (!item || !formTglMulai) return null;
    const reqQty = Math.max(1, Math.floor(Number(invPickerQty) || 1));
    return checkInventoryConflict(
      item,
      reqQty,
      peminjamanList,
      formTglMulai,
      formTglSelesai || formTglMulai
    );
  }, [invPickerId, invPickerQty, invById, peminjamanList, formTglMulai, formTglSelesai]);

  const bookingConflicts = useMemo(() => {
    return selectedInvBookings.map((booking) => {
      const item = invById.get(booking.inventarisId);
      if (!item) {
        return { ...booking, item: undefined, hasConflict: true, availableQty: 0, message: 'Aset tidak ditemukan.' };
      }
      const check = checkInventoryConflict(
        item,
        booking.qty,
        peminjamanList,
        formTglMulai,
        formTglSelesai || formTglMulai
      );
      return { ...booking, item, ...check };
    });
  }, [selectedInvBookings, invById, peminjamanList, formTglMulai, formTglSelesai]);

  const handleAddInvBooking = () => {
    const id = Number(invPickerId);
    const item = invById.get(id);
    if (!item) {
      onNotify('Pilih barang inventaris terlebih dahulu.', 'error');
      return;
    }
    const qty = Math.max(1, Math.floor(Number(invPickerQty) || 1));
    const existingQty = selectedInvBookings.find((b) => b.inventarisId === id)?.qty ?? 0;
    const nextQty = existingQty + qty;
    const check = checkInventoryConflict(
      item,
      nextQty,
      peminjamanList,
      formTglMulai,
      formTglSelesai || formTglMulai
    );
    if (check.hasConflict) {
      onNotify(check.message || 'Stok inventaris tidak mencukupi pada tanggal tersebut.', 'error');
      return;
    }
    setSelectedInvBookings((prev) => {
      const exists = prev.some((b) => b.inventarisId === id);
      if (exists) {
        return prev.map((b) => (b.inventarisId === id ? { ...b, qty: nextQty } : b));
      }
      return [...prev, { inventarisId: id, qty }];
    });
    setInvPickerId('');
    setInvPickerQty('1');
  };

  const handleSavePlan = (e: React.FormEvent) => {
    e.preventDefault();
    if (!onAddRencana && !editingPlan) {
      onNotify('Fitur penyimpanan rencana kegiatan belum tersedia.', 'error');
      return;
    }
    const cleanJudul = formJudul.trim();
    if (cleanJudul.length < 4) {
      onNotify('Judul rencana kegiatan minimal 4 karakter.', 'error');
      return;
    }
    if (!formTglMulai) {
      onNotify('Tanggal rencana kegiatan wajib diisi.', 'error');
      return;
    }
    if (formTglSelesai && formTglSelesai < formTglMulai) {
      onNotify('Tanggal selesai tidak boleh lebih awal dari tanggal mulai.', 'error');
      return;
    }

    const kategori: KategoriRencanaKegiatan =
      editingPlan?.kategori ?? (typeof formAgendaId === 'number' ? 'partisipasi' : 'organisasi');

    if (kategori === 'organisasi') {
      const startYear = Number(formTglMulai.slice(0, 4));
      if (Number.isFinite(startYear) && startYear !== Number(formTahun)) {
        onNotify(
          `Tanggal mulai kegiatan organisasi harus berada di dalam tahun rencana ${formTahun}.`,
          'error'
        );
        return;
      }
    }

    const conflictItem = bookingConflicts.find((b) => b.hasConflict);
    if (conflictItem) {
      onNotify(
        conflictItem.message || 'Terdapat bentrok jadwal peminjaman inventaris. Sesuaikan jumlah atau tanggal.',
        'error'
      );
      return;
    }

    const cleanTarget = Math.max(1, Number(formTargetPeserta) || 1);
    const cleanAnggaran = formAnggaran.trim() ? Math.max(0, Number(formAnggaran) || 0) : undefined;
    const linkedAgenda = typeof formAgendaId === 'number' ? agendaById.get(formAgendaId) : undefined;

    if (editingPlan) {
      if (!onUpdateRencana) return;
      onUpdateRencana(editingPlan.id, {
        judul: cleanJudul,
        deskripsi: formDeskripsi.trim() || undefined,
        tahunRencana: Number(formTahun),
        tanggalRencana: formTglMulai,
        tanggalSelesai: formTglSelesai || undefined,
        lokasi: formLokasi.trim() || undefined,
        targetPeserta: cleanTarget,
        anggaranEstimasi: cleanAnggaran,
      });
    } else {
      onAddRencana?.({
        kategori,
        organisasiNama: activeOrgName,
        tahunRencana: Number(formTahun),
        judul: cleanJudul,
        deskripsi: formDeskripsi.trim() || undefined,
        tanggalRencana: formTglMulai,
        tanggalSelesai: formTglSelesai || undefined,
        lokasi: formLokasi.trim() || undefined,
        targetPeserta: cleanTarget,
        anggaranEstimasi: cleanAnggaran,
        agendaId: kategori === 'partisipasi' ? formAgendaId : undefined,
        status: 'Direncanakan',
        poinDiberikan: 0,
        createdAt: new Date().toISOString(),
      });
    }

    if (selectedInvBookings.length > 0 && onAddPeminjamanInventaris) {
      const endLoanDate = formTglSelesai || formTglMulai;
      selectedInvBookings.forEach((booking, idx) => {
        const item = invById.get(booking.inventarisId);
        if (!item) return;
        const suffix = `${Date.now().toString().slice(-4)}${idx + 1}`;
        onAddPeminjamanInventaris({
          kodePeminjaman: `PJM-${suffix}`,
          inventarisId: item.id,
          kodeBarang: item.kode,
          namaBarang: item.nama,
          jumlahDipinjam: booking.qty,
          namaPeminjam: peminjamName || activeOrgName,
          organisasiPeminjam: activeOrgName,
          keperluan: `Rencana Kegiatan: ${cleanJudul}`,
          tanggalPinjam: formTglMulai,
          tanggalRencanaKembali: endLoanDate,
          agendaId: kategori === 'partisipasi' ? formAgendaId : undefined,
          agendaNama: linkedAgenda?.nama,
          rencanaId: editingPlan?.id,
          status: 'Dipinjam',
        });
      });
      onNotify(
        `${selectedInvBookings.length} aset sanggar berhasil direservasi untuk kegiatan ini.`,
        'success'
      );
    }

    setSelectedInvBookings([]);
    setPlanModalOpen(false);
  };

  const openEvidenceModal = (plan: RencanaKegiatan) => {
    setEvidenceTarget(plan);
    setBuktiKeterangan(plan.buktiKeterangan || '');
    setBuktiTanggal(plan.buktiTanggalPelaksanaan || todayISODate());
    setBuktiJumlahHadir(String(plan.buktiJumlahHadir ?? plan.targetPeserta ?? 10));
    setBuktiTautan(plan.buktiTautan || '');
  };

  const handleSubmitEvidence = (e: React.FormEvent) => {
    e.preventDefault();
    if (!evidenceTarget || !onUpdateRencana) return;
    if (evidenceTarget.status === 'Terverifikasi') {
      onNotify('Kegiatan ini sudah terverifikasi dan tidak dapat diubah.', 'info');
      return;
    }
    const today = todayISODate();
    if (!buktiTanggal || buktiTanggal > today) {
      onNotify(
        'Tanggal pelaksanaan aktual tidak boleh di masa depan. Kirim bukti setelah kegiatan berjalan.',
        'error'
      );
      return;
    }
    const cleanHadir = Math.floor(Number(buktiJumlahHadir));
    if (!Number.isFinite(cleanHadir) || cleanHadir < 1) {
      onNotify('Jumlah peserta hadir harus minimal 1 orang.', 'error');
      return;
    }
    const cleanNote = buktiKeterangan.trim();
    if (cleanNote.length < 20) {
      onNotify('Laporan pelaksanaan minimal 20 karakter agar dapat diverifikasi.', 'error');
      return;
    }
    const cleanLink = buktiTautan.trim();
    if (!cleanLink || !isValidSocialPostUrl(cleanLink)) {
      onNotify(
        'Wajib mengisi link postingan Instagram, Facebook, atau TikTok yang valid.',
        'error'
      );
      return;
    }

    onUpdateRencana(evidenceTarget.id, {
      status: 'Menunggu Verifikasi',
      buktiKeterangan: cleanNote,
      buktiTanggalPelaksanaan: buktiTanggal,
      buktiJumlahHadir: cleanHadir,
      buktiTautan: cleanLink,
      buktiSubmittedAt: new Date().toISOString(),
      catatanVerifikasi: undefined,
    });
    setEvidenceTarget(null);
  };

  const pointPreview =
    activeCategory === 'partisipasi'
      ? ACTIVITY_POINT_RULES.RENCANA_PARTISIPASI_VERIFIED
      : ACTIVITY_POINT_RULES.RENCANA_ORGANISASI_VERIFIED;

  return (
    <div className="space-y-4">
      {/* Top navigation & action */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={onBack}
          className="mref-pill inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs font-bold cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4 mref-accent" />
          <span>Kembali ke Profil</span>
        </button>
        {activeCategory === 'organisasi' && onAddRencana && (
          <button
            type="button"
            onClick={openCreateOrganisasi}
            className="mref-crimson-btn inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-bold cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Tambah Rencana</span>
          </button>
        )}
      </div>

      {/* Category Switcher */}
      <div className="mref-card rounded-[20px] p-4 space-y-3.5">
        <div>
          <h2 className="text-[16px] font-extrabold mref-ink leading-snug">
            Rencana Kegiatan {activeOrgName}
          </h2>
          <p className="text-xs mref-muted mt-0.5 leading-relaxed">
            Susun program kerja 1 tahun atau ikuti agenda dashboard. Poin (+{pointPreview} poin/kegiatan)
            hanya diberikan setelah bukti pelaksanaan asli diverifikasi admin.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-1.5 p-1 rounded-[14px] bg-black/[0.05] dark:bg-white/[0.06]">
          <button
            type="button"
            onClick={() => {
              setActiveCategory('organisasi');
              setStatusFilter('Semua');
            }}
            className={`py-2 px-3 rounded-[11px] text-xs font-bold transition-all cursor-pointer ${
              activeCategory === 'organisasi'
                ? 'bg-[#9b0923] text-white shadow-sm'
                : 'mref-muted hover:text-[var(--mref-ink)]'
            }`}
          >
            Kegiatan Organisasi
          </button>
          <button
            type="button"
            onClick={() => {
              setActiveCategory('partisipasi');
              setStatusFilter('Semua');
            }}
            className={`py-2 px-3 rounded-[11px] text-xs font-bold transition-all cursor-pointer ${
              activeCategory === 'partisipasi'
                ? 'bg-[#9b0923] text-white shadow-sm'
                : 'mref-muted hover:text-[var(--mref-ink)]'
            }`}
          >
            Kegiatan Partisipasi
          </button>
        </div>

        {/* Metrics */}
        <div className="grid grid-cols-4 gap-2 pt-0.5">
          {[
            { label: 'Total', value: summary.total },
            { label: 'Menunggu', value: summary.menunggu },
            { label: 'Sah', value: summary.terverifikasi },
            { label: 'Poin Sah', value: summary.totalPoin },
          ].map((stat) => (
            <div
              key={stat.label}
              className="rounded-[14px] bg-black/[0.035] dark:bg-white/[0.05] px-2.5 py-2 text-center"
            >
              <div className="text-[15px] font-extrabold mref-ink tabular-nums leading-tight">
                {stat.value}
              </div>
              <div className="text-[10.5px] font-medium mref-muted mt-0.5 truncate">
                {stat.label}
              </div>
            </div>
          ))}
        </div>

        {/* Filters */}
        <div className="flex flex-wrap items-center gap-2">
          {activeCategory === 'organisasi' && (
            <select
              aria-label="Pilih tahun rencana"
              value={selectedYear}
              onChange={(e) => setSelectedYear(Number(e.target.value))}
              className="mref-input rounded-full px-3.5 py-1.5 text-xs font-bold cursor-pointer"
            >
              {yearOptions.map((y) => (
                <option key={y} value={y}>
                  Periode {y} (1 Tahun)
                </option>
              ))}
            </select>
          )}
          <select
            aria-label="Filter status rencana"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'Semua' | StatusRencanaKegiatan)}
            className="mref-input rounded-full px-3.5 py-1.5 text-xs font-bold cursor-pointer"
          >
            <option value="Semua">Semua Status</option>
            <option value="Direncanakan">Direncanakan</option>
            <option value="Menunggu Verifikasi">Menunggu Verifikasi</option>
            <option value="Terverifikasi">Terverifikasi</option>
            <option value="Ditolak">Perlu Perbaikan</option>
          </select>
        </div>

        {isPreviewMode && (
          <p className="text-[11px] mref-muted">
            Mode pratinjau admin aktif — perubahan tetap mengikuti sinkronisasi Firestore.
          </p>
        )}
      </div>

      {/* Category: Kegiatan Partisipasi — Live Sync from Dashboard Agenda */}
      {activeCategory === 'partisipasi' && (
        <div className="space-y-2.5">
          <div className="px-1 flex items-center justify-between">
            <h3 className="text-[11px] font-semibold uppercase tracking-wider mref-muted">
              Tersinkron dengan Agenda Dashboard ({agendaList.length})
            </h3>
          </div>
          {agendaList.length === 0 ? (
            <div className="mref-card rounded-[20px] p-6 text-center text-xs mref-muted">
              Belum ada agenda dashboard yang tersedia untuk partisipasi saat ini.
            </div>
          ) : (
            <div className="space-y-2">
              {agendaList.map((ag) => {
                const alreadyPlanned = joinedAgendaIds.has(ag.id);
                return (
                  <div
                    key={ag.id}
                    className="mref-card rounded-[20px] p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-[13.5px] font-bold mref-ink leading-snug">
                          {ag.nama}
                        </span>
                        <span className="text-[10.5px] font-semibold px-2 py-0.5 rounded-full bg-[#9b0923]/12 text-[#9b0923]">
                          {ag.tingkatKegiatan === 'Ambalan' ? 'Ambalan' : 'Kwartir'}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11.5px] mref-muted">
                        <span className="inline-flex items-center gap-1">
                          <CalendarDays className="w-3.5 h-3.5 mref-accent" />
                          {ag.tanggal}
                        </span>
                        <span className="inline-flex items-center gap-1 truncate max-w-[240px]">
                          <MapPin className="w-3.5 h-3.5 mref-accent shrink-0" />
                          <span className="truncate">{ag.lokasi}</span>
                        </span>
                        <span className="inline-flex items-center gap-1 tabular-nums">
                          <Users className="w-3.5 h-3.5 mref-accent" />
                          {ag.terdaftar}/{ag.kuota}
                        </span>
                      </div>
                    </div>
                    {alreadyPlanned ? (
                      <span className="inline-flex items-center gap-1 text-[11.5px] font-bold text-emerald-700 dark:text-emerald-300 shrink-0">
                        <CheckCircle2 className="w-4 h-4" />
                        Sudah Direncanakan
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => openJoinAgenda(ag)}
                        className="mref-crimson-btn inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-bold shrink-0 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Rencanakan Ikut</span>
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* List of Planned Activities */}
      <div className="space-y-2.5">
        <div className="px-1 flex items-center justify-between">
          <h3 className="text-[11px] font-semibold uppercase tracking-wider mref-muted">
            {activeCategory === 'organisasi'
              ? `Program Kerja Tahun ${selectedYear} (${filteredPlans.length})`
              : `Daftar Rencana Partisipasi (${filteredPlans.length})`}
          </h3>
        </div>

        {filteredPlans.length === 0 ? (
          <div className="mref-card rounded-[20px] p-8 text-center space-y-2">
            <p className="text-xs sm:text-sm font-semibold mref-ink">
              {activeCategory === 'organisasi'
                ? `Belum ada rencana kegiatan organisasi untuk tahun ${selectedYear}.`
                : 'Belum ada agenda dashboard yang direncanakan untuk diikuti.'}
            </p>
            <p className="text-xs mref-muted">
              {activeCategory === 'organisasi'
                ? 'Klik "Tambah Rencana" untuk menyusun program kerja 1 tahun.'
                : 'Pilih agenda pada daftar tersinkron di atas untuk mendaftarkan rencana partisipasi.'}
            </p>
          </div>
        ) : (
          <div className="space-y-2.5">
            {filteredPlans.map((plan) => {
              const meta = STATUS_META[plan.status] || STATUS_META.Direncanakan;
              const StatusIcon = meta.icon;
              const linkedAgenda =
                typeof plan.agendaId === 'number' ? agendaById.get(plan.agendaId) : undefined;
              const isLockedVerified = plan.status === 'Terverifikasi';

              return (
                <div
                  key={plan.id}
                  className="mref-card rounded-[20px] p-4 space-y-3"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold ${meta.badgeClass}`}
                        >
                          <StatusIcon className="w-3 h-3" />
                          {meta.label}
                        </span>
                        {plan.status === 'Terverifikasi' && Number(plan.poinDiberikan) > 0 && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-600 dark:text-amber-300 tabular-nums">
                            <Award className="w-3.5 h-3.5" />+{plan.poinDiberikan} poin
                          </span>
                        )}
                      </div>
                      <h4 className="text-[14.5px] font-extrabold mref-ink leading-snug">
                        {plan.judul}
                      </h4>
                      {plan.deskripsi && (
                        <p className="text-xs mref-muted line-clamp-2 leading-relaxed">
                          {plan.deskripsi}
                        </p>
                      )}
                      {linkedAgenda && (
                        <p className="text-[11px] font-semibold mref-accent">
                          Sinkron Agenda: {linkedAgenda.nama} ({linkedAgenda.status})
                        </p>
                      )}
                    </div>
                    {plan.buktiFotoUrl && (
                      <button
                        type="button"
                        onClick={() => setDetailTarget(plan)}
                        className="w-16 h-16 rounded-[14px] overflow-hidden shrink-0 cursor-pointer bg-slate-900"
                        title="Lihat bukti kegiatan"
                      >
                        <img
                          src={plan.buktiFotoUrl}
                          alt={`Bukti ${plan.judul}`}
                          className="w-full h-full object-cover"
                        />
                      </button>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1 text-[11.5px] mref-muted">
                    <span className="inline-flex items-center gap-1">
                      <CalendarDays className="w-3.5 h-3.5 mref-accent" />
                      {formatDateID(plan.tanggalRencana)}
                      {plan.tanggalSelesai ? ` – ${formatDateID(plan.tanggalSelesai)}` : ''}
                    </span>
                    {plan.lokasi && (
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5 mref-accent" />
                        {plan.lokasi}
                      </span>
                    )}
                    {plan.targetPeserta ? (
                      <span className="inline-flex items-center gap-1 tabular-nums">
                        <Users className="w-3.5 h-3.5 mref-accent" />
                        Target {plan.targetPeserta} orang
                      </span>
                    ) : null}
                    {plan.anggaranEstimasi ? (
                      <span className="tabular-nums">
                        Anggaran {formatRupiah(plan.anggaranEstimasi)}
                      </span>
                    ) : null}
                  </div>

                  {plan.status === 'Ditolak' && plan.catatanVerifikasi && (
                    <div className="rounded-[12px] bg-rose-500/10 px-3 py-2 text-[11.5px] text-rose-700 dark:text-rose-300">
                      <span className="font-bold">Catatan Admin:</span> {plan.catatanVerifikasi}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <div className="flex flex-wrap items-center gap-2">
                      {!isLockedVerified && onUpdateRencana && (
                        <button
                          type="button"
                          onClick={() => openEvidenceModal(plan)}
                          className="mref-crimson-btn inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold cursor-pointer"
                        >
                          <Link2 className="w-3.5 h-3.5" />
                          <span>
                            {plan.status === 'Menunggu Verifikasi'
                              ? 'Perbarui Bukti'
                              : plan.status === 'Ditolak'
                                ? 'Kirim Ulang Bukti'
                                : 'Kirim Bukti Pelaksanaan'}
                          </span>
                        </button>
                      )}
                      {(plan.buktiTautan || plan.buktiFotoUrl || plan.buktiKeterangan) && (
                        <button
                          type="button"
                          onClick={() => setDetailTarget(plan)}
                          className="mref-pill inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-bold cursor-pointer"
                        >
                          <span>Lihat Bukti</span>
                          <ChevronRight className="w-3.5 h-3.5 mref-muted" />
                        </button>
                      )}
                    </div>

                    {!isLockedVerified && (
                      <div className="flex items-center gap-1.5">
                        {onUpdateRencana && (
                          <button
                            type="button"
                            onClick={() => openEditPlan(plan)}
                            title="Edit rencana"
                            className="mref-icon-btn w-8 h-8 rounded-full inline-flex items-center justify-center cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5 mref-accent" />
                          </button>
                        )}
                        {onDeleteRencana && (
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(plan)}
                            title="Hapus rencana"
                            className="mref-icon-btn w-8 h-8 rounded-full inline-flex items-center justify-center cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5 text-rose-500" />
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Modal: Tambah / Edit Rencana Kegiatan */}
      <MemberIosModal
        isOpen={planModalOpen}
        onClose={() => setPlanModalOpen(false)}
        title={
          editingPlan
            ? 'Edit Rencana Kegiatan'
            : typeof formAgendaId === 'number'
              ? 'Rencanakan Partisipasi Agenda'
              : 'Tambah Rencana Kegiatan (1 Tahun)'
        }
        eyebrow={activeOrgName}
      >
        <form onSubmit={handleSavePlan} className="space-y-3.5">
          <div>
            <label className="block text-xs font-bold mref-ink mb-1">Judul Kegiatan</label>
            <input
              type="text"
              required
              value={formJudul}
              onChange={(e) => setFormJudul(e.target.value)}
              placeholder="Contoh: Perkemahan Penerimaan Tamu Ambalan"
              className="mref-input w-full rounded-xl px-3.5 py-2.5 text-sm"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {(editingPlan?.kategori ??
              (typeof formAgendaId === 'number' ? 'partisipasi' : 'organisasi')) ===
              'organisasi' && (
              <div>
                <label className="block text-xs font-bold mref-ink mb-1">Tahun Rencana</label>
                <select
                  value={formTahun}
                  onChange={(e) => setFormTahun(Number(e.target.value))}
                  className="mref-input w-full rounded-xl px-3.5 py-2.5 text-sm"
                >
                  {yearOptions.map((y) => (
                    <option key={y} value={y}>
                      Tahun {y}
                    </option>
                  ))}
                </select>
              </div>
            )}
            <div>
              <label className="block text-xs font-bold mref-ink mb-1">Target Peserta</label>
              <input
                type="number"
                min={1}
                value={formTargetPeserta}
                onChange={(e) => setFormTargetPeserta(e.target.value)}
                className="mref-input w-full rounded-xl px-3.5 py-2.5 text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold mref-ink mb-1">Tanggal Mulai</label>
              <input
                type="date"
                required
                value={formTglMulai}
                onChange={(e) => setFormTglMulai(e.target.value)}
                className="mref-input w-full rounded-xl px-3.5 py-2.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold mref-ink mb-1">
                Tanggal Selesai (Opsional)
              </label>
              <input
                type="date"
                value={formTglSelesai}
                onChange={(e) => setFormTglSelesai(e.target.value)}
                className="mref-input w-full rounded-xl px-3.5 py-2.5 text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold mref-ink mb-1">Lokasi</label>
              <input
                type="text"
                value={formLokasi}
                onChange={(e) => setFormLokasi(e.target.value)}
                placeholder="Bumi Perkemahan / Sanggar"
                className="mref-input w-full rounded-xl px-3.5 py-2.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold mref-ink mb-1">
                Estimasi Anggaran (Opsional)
              </label>
              <input
                type="number"
                min={0}
                value={formAnggaran}
                onChange={(e) => setFormAnggaran(e.target.value)}
                placeholder="Contoh: 1500000"
                className="mref-input w-full rounded-xl px-3.5 py-2.5 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold mref-ink mb-1">Deskripsi / Tujuan</label>
            <textarea
              rows={3}
              value={formDeskripsi}
              onChange={(e) => setFormDeskripsi(e.target.value)}
              placeholder="Uraikan tujuan, sasaran, dan bentuk kegiatan."
              className="mref-input w-full rounded-xl px-3.5 py-2.5 text-sm resize-none"
            />
          </div>

          {onAddPeminjamanInventaris && inventarisList.length > 0 && (
            <div className="rounded-2xl border border-black/10 dark:border-white/10 bg-black/[0.025] dark:bg-white/[0.04] p-3.5 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-xs font-bold mref-ink">
                  <Package className="w-3.5 h-3.5 mref-accent" />
                  <span>Reservasi Inventaris Sanggar (Opsional)</span>
                </div>
                <span className="text-[10.5px] mref-muted tabular-nums">
                  {selectedInvBookings.length} dipilih
                </span>
              </div>

              <div className="flex flex-col sm:flex-row gap-2">
                <select
                  aria-label="Pilih barang inventaris"
                  value={invPickerId}
                  onChange={(e) => setInvPickerId(e.target.value)}
                  className="mref-input flex-1 rounded-xl px-3 py-2 text-xs font-semibold"
                >
                  <option value="">-- Pilih perlengkapan sanggar --</option>
                  {inventarisList.map((inv) => (
                    <option key={inv.id} value={inv.id}>
                      {inv.nama} ({inv.kode}) · Total {inv.jumlah}
                    </option>
                  ))}
                </select>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min={1}
                    value={invPickerQty}
                    onChange={(e) => setInvPickerQty(e.target.value)}
                    aria-label="Jumlah pinjam"
                    className="mref-input w-20 rounded-xl px-2.5 py-2 text-xs font-bold text-center tabular-nums"
                  />
                  <button
                    type="button"
                    onClick={handleAddInvBooking}
                    className="mref-pill px-3 py-2 rounded-xl text-xs font-bold shrink-0 cursor-pointer"
                  >
                    + Booking
                  </button>
                </div>
              </div>

              {pickerConflictCheck?.hasConflict && (
                <div className="flex items-start gap-2 rounded-xl bg-amber-500/15 px-3 py-2 text-[11px] font-semibold text-amber-700 dark:text-amber-300">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                  <span>{pickerConflictCheck.message}</span>
                </div>
              )}

              {bookingConflicts.length > 0 && (
                <div className="space-y-1.5 pt-1">
                  {bookingConflicts.map((b) => (
                    <div
                      key={b.inventarisId}
                      className={`flex items-center justify-between gap-2 rounded-xl px-3 py-2 text-xs ${
                        b.hasConflict
                          ? 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                          : 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="font-bold truncate">
                          {b.item?.nama || `Aset #${b.inventarisId}`} × {b.qty}
                        </div>
                        {b.hasConflict ? (
                          <div className="text-[10.5px]">{b.message}</div>
                        ) : (
                          <div className="text-[10.5px] opacity-80">
                            Tersedia pada jadwal (sisa sebelum booking: {b.availableQty})
                          </div>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setSelectedInvBookings((prev) =>
                            prev.filter((item) => item.inventarisId !== b.inventarisId)
                          )
                        }
                        className="text-[11px] font-bold px-2 py-1 rounded-lg bg-black/10 dark:bg-white/10 cursor-pointer shrink-0"
                      >
                        Hapus
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setPlanModalOpen(false)}
              className="mref-pill px-4 py-2 rounded-full text-xs font-bold cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              className="mref-crimson-btn px-5 py-2 rounded-full text-xs font-bold cursor-pointer"
            >
              {editingPlan ? 'Simpan Perubahan' : 'Simpan Rencana'}
            </button>
          </div>
        </form>
      </MemberIosModal>

      {/* Modal: Kirim Bukti Pelaksanaan (Anti-Farming) */}
      <MemberIosModal
        isOpen={Boolean(evidenceTarget)}
        onClose={() => setEvidenceTarget(null)}
        title="Kirim Bukti Pelaksanaan Kegiatan"
        eyebrow={evidenceTarget?.judul}
      >
        <form onSubmit={handleSubmitEvidence} className="space-y-3.5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold mref-ink mb-1">
                Tanggal Pelaksanaan Aktual
              </label>
              <input
                type="date"
                required
                max={todayISODate()}
                value={buktiTanggal}
                onChange={(e) => setBuktiTanggal(e.target.value)}
                className="mref-input w-full rounded-xl px-3.5 py-2.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold mref-ink mb-1">
                Jumlah Peserta Hadir
              </label>
              <input
                type="number"
                required
                min={1}
                value={buktiJumlahHadir}
                onChange={(e) => setBuktiJumlahHadir(e.target.value)}
                className="mref-input w-full rounded-xl px-3.5 py-2.5 text-sm"
              />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="block text-xs font-bold mref-ink">
                Laporan Singkat Pelaksanaan (Wajib)
              </label>
              <span className="text-[10.5px] mref-muted tabular-nums">
                {buktiKeterangan.trim().length}/20 min
              </span>
            </div>
            <textarea
              required
              rows={3}
              value={buktiKeterangan}
              onChange={(e) => setBuktiKeterangan(e.target.value)}
              placeholder="Jelaskan kegiatan yang benar-benar telah berjalan, rangkaian acara, dan hasil singkat..."
              className="mref-input w-full rounded-xl px-3.5 py-2.5 text-sm resize-none"
            />
          </div>

          <div>
            <label className="block text-xs font-bold mref-ink mb-1">
              Link Postingan Instagram / Facebook / TikTok (Wajib)
            </label>
            <div className="relative">
              <Link2 className="w-4 h-4 mref-muted absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="url"
                required
                value={buktiTautan}
                onChange={(e) => setBuktiTautan(e.target.value)}
                placeholder="https://www.instagram.com/p/... atau Facebook / TikTok"
                className="mref-input w-full rounded-xl pl-9 pr-3.5 py-2.5 text-sm"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setEvidenceTarget(null)}
              className="mref-pill px-4 py-2 rounded-full text-xs font-bold cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              className="mref-crimson-btn px-5 py-2 rounded-full text-xs font-bold cursor-pointer"
            >
              Ajukan Verifikasi
            </button>
          </div>
        </form>
      </MemberIosModal>

      {/* Modal: Detail Bukti */}
      <MemberIosModal
        isOpen={Boolean(detailTarget)}
        onClose={() => setDetailTarget(null)}
        title="Detail Bukti Kegiatan"
        eyebrow={detailTarget?.judul}
      >
        {detailTarget && (
          <div className="space-y-3.5">
            {detailTarget.buktiFotoUrl && (
              <div className="rounded-[16px] overflow-hidden bg-slate-900">
                <img
                  src={detailTarget.buktiFotoUrl}
                  alt={`Bukti ${detailTarget.judul}`}
                  className="w-full max-h-[340px] object-contain"
                />
              </div>
            )}
            <div className="grid grid-cols-2 gap-2.5 text-xs">
              <div className="rounded-xl bg-black/[0.04] dark:bg-white/[0.06] p-3">
                <div className="mref-muted">Tanggal Aktual</div>
                <div className="font-bold mref-ink mt-0.5">
                  {formatDateID(detailTarget.buktiTanggalPelaksanaan)}
                </div>
              </div>
              <div className="rounded-xl bg-black/[0.04] dark:bg-white/[0.06] p-3">
                <div className="mref-muted">Jumlah Hadir</div>
                <div className="font-bold mref-ink mt-0.5 tabular-nums">
                  {detailTarget.buktiJumlahHadir ?? '-'} orang
                </div>
              </div>
            </div>
            {detailTarget.buktiKeterangan && (
              <div className="text-xs leading-relaxed mref-ink bg-black/[0.03] dark:bg-white/[0.05] p-3 rounded-xl">
                {detailTarget.buktiKeterangan}
              </div>
            )}
            {detailTarget.buktiTautan && (
              <a
                href={detailTarget.buktiTautan}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-bold mref-accent hover:underline"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>Buka Postingan Media Sosial</span>
              </a>
            )}
            {detailTarget.verifiedAt && (
              <div className="rounded-xl bg-emerald-500/12 p-3 text-xs text-emerald-700 dark:text-emerald-300">
                Diverifikasi oleh <strong>{detailTarget.verifiedBy || 'Admin'}</strong> pada{' '}
                {formatDateID(detailTarget.verifiedAt)}
                {Number(detailTarget.poinDiberikan) > 0
                  ? ` (+${detailTarget.poinDiberikan} poin)`
                  : ''}
              </div>
            )}
          </div>
        )}
      </MemberIosModal>

      {/* Modal: Konfirmasi Hapus */}
      <MemberIosModal
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Hapus Rencana Kegiatan?"
        eyebrow={deleteTarget?.judul}
      >
        <div className="space-y-4">
          <p className="text-xs mref-muted leading-relaxed">
            Data rencana kegiatan ini akan dihapus dari daftar organisasi dan penyimpanan cloud.
          </p>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setDeleteTarget(null)}
              className="mref-pill px-4 py-2 rounded-full text-xs font-bold cursor-pointer"
            >
              Batal
            </button>
            <button
              type="button"
              onClick={() => {
                if (deleteTarget && onDeleteRencana) {
                  onDeleteRencana(deleteTarget.id);
                }
                setDeleteTarget(null);
              }}
              className="px-4 py-2 rounded-full bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold cursor-pointer"
            >
              Hapus
            </button>
          </div>
        </div>
      </MemberIosModal>
    </div>
  );
};
