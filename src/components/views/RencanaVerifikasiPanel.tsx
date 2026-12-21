import React, { useMemo, useState } from 'react';
import {
  Award,
  CalendarDays,
  CheckCircle2,
  ClipboardCheck,
  ExternalLink,
  Eye,
  ShieldCheck,
  Users,
  XCircle,
} from 'lucide-react';
import { Agenda, RencanaKegiatan, StatusRencanaKegiatan } from '../../types/sipramuka';
import { ACTIVITY_POINT_RULES } from '../../utils/activityPoints';
import { Modal } from '../Modal';

interface RencanaVerifikasiPanelProps {
  rencanaList: RencanaKegiatan[];
  agendaList: Agenda[];
  verifierName: string;
  canEdit: boolean;
  onUpdateRencana?: (id: number, updates: Partial<RencanaKegiatan>) => void;
  onNotify: (msg: string, type: 'success' | 'error' | 'info') => void;
}

const STATUS_BADGE: Record<StatusRencanaKegiatan, string> = {
  Direncanakan: 'bg-slate-500/20 text-slate-300',
  Berjalan: 'bg-sky-500/20 text-sky-300',
  'Menunggu Verifikasi': 'bg-amber-500/20 text-amber-300',
  Terverifikasi: 'bg-emerald-500/20 text-emerald-300',
  Ditolak: 'bg-rose-500/20 text-rose-300',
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

export const RencanaVerifikasiPanel: React.FC<RencanaVerifikasiPanelProps> = ({
  rencanaList,
  agendaList,
  verifierName,
  canEdit,
  onUpdateRencana,
  onNotify,
}) => {
  const [filterStatus, setFilterStatus] = useState<'Menunggu Verifikasi' | 'Semua' | StatusRencanaKegiatan>(
    'Menunggu Verifikasi'
  );
  const [reviewing, setReviewing] = useState<RencanaKegiatan | null>(null);
  const [rejectReason, setRejectReason] = useState('');

  const agendaById = useMemo(() => {
    const map = new Map<number, Agenda>();
    for (const ag of agendaList || []) map.set(ag.id, ag);
    return map;
  }, [agendaList]);

  const pendingCount = useMemo(
    () => rencanaList.filter((r) => r.status === 'Menunggu Verifikasi').length,
    [rencanaList]
  );

  const filtered = useMemo(() => {
    const base = [...rencanaList].sort((a, b) =>
      String(b.buktiSubmittedAt || b.createdAt || '').localeCompare(
        String(a.buktiSubmittedAt || a.createdAt || '')
      )
    );
    if (filterStatus === 'Semua') return base;
    return base.filter((r) => r.status === filterStatus);
  }, [rencanaList, filterStatus]);

  const handleApprove = (item: RencanaKegiatan) => {
    if (!onUpdateRencana) return;
    if (!item.buktiTautan && !item.buktiFotoUrl) {
      onNotify(
        'Tidak dapat memverifikasi kegiatan tanpa link postingan Instagram/Facebook/TikTok atau bukti pelaksanaan.',
        'error'
      );
      return;
    }
    if (item.verifiedAt && item.status === 'Terverifikasi') {
      onNotify('Kegiatan ini sudah pernah diverifikasi dan diberi poin.', 'info');
      return;
    }
    const points =
      item.kategori === 'partisipasi'
        ? ACTIVITY_POINT_RULES.RENCANA_PARTISIPASI_VERIFIED
        : ACTIVITY_POINT_RULES.RENCANA_ORGANISASI_VERIFIED;
    onUpdateRencana(item.id, {
      status: 'Terverifikasi',
      poinDiberikan: points,
      verifiedBy: verifierName || 'Admin',
      verifiedAt: new Date().toISOString(),
      catatanVerifikasi: undefined,
    });
    setReviewing(null);
  };

  const handleReject = (item: RencanaKegiatan) => {
    if (!onUpdateRencana) return;
    const reason = rejectReason.trim();
    if (reason.length < 8) {
      onNotify('Tuliskan alasan penolakan minimal 8 karakter agar organisasi dapat memperbaiki.', 'error');
      return;
    }
    onUpdateRencana(item.id, {
      status: 'Ditolak',
      poinDiberikan: 0,
      verifiedBy: verifierName || 'Admin',
      verifiedAt: undefined,
      catatanVerifikasi: reason,
    });
    setRejectReason('');
    setReviewing(null);
  };

  return (
    <div className="bg-[#1F0B12] rounded-[20px] border border-[#3D1A26] p-4 sm:p-5 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="font-semibold text-white flex items-center gap-2">
            <ClipboardCheck className="w-4 h-4 text-rose-300" />
            <span>Rencana Kegiatan &amp; Verifikasi Bukti Organisasi</span>
            {pendingCount > 0 && (
              <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 tabular-nums">
                {pendingCount} menunggu
              </span>
            )}
          </h3>
          <p className="text-xs text-[#B894A1] mt-0.5">
            Tinjau link postingan media sosial &amp; laporan kegiatan sebelum poin Ambalan resmi
            ditambahkan.
          </p>
        </div>
        <select
          aria-label="Filter status verifikasi rencana kegiatan"
          value={filterStatus}
          onChange={(e) =>
            setFilterStatus(
              e.target.value as 'Menunggu Verifikasi' | 'Semua' | StatusRencanaKegiatan
            )
          }
          className="px-3 py-1.5 rounded-lg border border-[#4E2231] bg-[#16070C] text-[#FAF2F5] text-xs font-semibold focus:outline-none focus:border-[#800020]"
        >
          <option value="Menunggu Verifikasi">Menunggu Verifikasi ({pendingCount})</option>
          <option value="Semua">Semua ({rencanaList.length})</option>
          <option value="Terverifikasi">Terverifikasi</option>
          <option value="Ditolak">Ditolak</option>
          <option value="Direncanakan">Direncanakan</option>
        </select>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-xl bg-[#16070C] border border-[#3D1A26] p-6 text-center text-xs text-[#9C7683]">
          {filterStatus === 'Menunggu Verifikasi'
            ? 'Tidak ada bukti kegiatan organisasi yang menunggu verifikasi saat ini.'
            : 'Belum ada data rencana kegiatan pada filter ini.'}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {filtered.map((item) => {
            const linked =
              typeof item.agendaId === 'number' ? agendaById.get(item.agendaId) : undefined;
            return (
              <div
                key={item.id}
                className="rounded-xl bg-[#16070C] border border-[#3D1A26] p-3.5 flex items-start justify-between gap-3"
              >
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span
                      className={`text-[10.5px] font-bold px-2 py-0.5 rounded-full ${
                        STATUS_BADGE[item.status] || STATUS_BADGE.Direncanakan
                      }`}
                    >
                      {item.status}
                    </span>
                    <span className="text-[10.5px] font-semibold px-2 py-0.5 rounded-full bg-rose-900/40 text-rose-200">
                      {item.kategori === 'partisipasi' ? 'Partisipasi' : `Org ${item.tahunRencana}`}
                    </span>
                    {item.status === 'Terverifikasi' && Number(item.poinDiberikan) > 0 && (
                      <span className="inline-flex items-center gap-0.5 text-[10.5px] font-bold text-amber-300 tabular-nums">
                        <Award className="w-3 h-3" />+{item.poinDiberikan}
                      </span>
                    )}
                  </div>
                  <div className="text-sm font-semibold text-white truncate">{item.judul}</div>
                  <div className="text-xs text-[#DFC7CF] truncate">{item.organisasiNama}</div>
                  {linked && (
                    <div className="text-[11px] text-rose-300 truncate">
                      Agenda: {linked.nama}
                    </div>
                  )}
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[#9C7683]">
                    <span className="inline-flex items-center gap-1">
                      <CalendarDays className="w-3 h-3" />
                      {formatDateID(item.buktiTanggalPelaksanaan || item.tanggalRencana)}
                    </span>
                    {item.buktiJumlahHadir ? (
                      <span className="inline-flex items-center gap-1 tabular-nums">
                        <Users className="w-3 h-3" />
                        {item.buktiJumlahHadir} hadir
                      </span>
                    ) : null}
                  </div>
                </div>
                <div className="flex flex-col items-end gap-2 shrink-0">
                  {item.buktiFotoUrl && (
                    <img
                      src={item.buktiFotoUrl}
                      alt={`Bukti ${item.judul}`}
                      className="w-14 h-14 rounded-lg object-cover bg-black"
                    />
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setRejectReason(item.catatanVerifikasi || '');
                      setReviewing(item);
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#2C101A] hover:bg-[#3E1725] text-rose-200 text-[11px] font-semibold cursor-pointer"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>Tinjau</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <Modal
        isOpen={Boolean(reviewing)}
        title="Tinjau Bukti Kegiatan Organisasi"
        onClose={() => setReviewing(null)}
        maxWidthClass="max-w-lg"
      >
        {reviewing && (
          <div className="space-y-4 text-sm">
            <div>
              <div className="text-xs text-rose-300 font-semibold">
                {reviewing.organisasiNama} ·{' '}
                {reviewing.kategori === 'partisipasi'
                  ? 'Kegiatan Partisipasi'
                  : `Kegiatan Organisasi ${reviewing.tahunRencana}`}
              </div>
              <h4 className="text-base font-bold text-white mt-0.5">{reviewing.judul}</h4>
            </div>

            {reviewing.buktiFotoUrl && (
              <div className="rounded-xl overflow-hidden bg-black border border-[#3D1A26]">
                <img
                  src={reviewing.buktiFotoUrl}
                  alt={`Bukti ${reviewing.judul}`}
                  className="w-full max-h-[300px] object-contain"
                />
              </div>
            )}

            {!reviewing.buktiTautan && !reviewing.buktiFotoUrl && (
              <div className="rounded-xl bg-[#16070C] border border-[#3D1A26] p-4 text-xs text-amber-300">
                Organisasi belum melampirkan link postingan Instagram / Facebook / TikTok atau bukti
                pelaksanaan. Verifikasi dikunci sampai bukti dikirim.
              </div>
            )}

            <div className="grid grid-cols-2 gap-2.5 text-xs">
              <div className="rounded-lg bg-[#16070C] border border-[#3D1A26] p-2.5">
                <div className="text-[#9C7683]">Tanggal Aktual</div>
                <div className="font-semibold text-white mt-0.5">
                  {formatDateID(reviewing.buktiTanggalPelaksanaan)}
                </div>
              </div>
              <div className="rounded-lg bg-[#16070C] border border-[#3D1A26] p-2.5">
                <div className="text-[#9C7683]">Peserta Hadir</div>
                <div className="font-semibold text-white mt-0.5 tabular-nums">
                  {reviewing.buktiJumlahHadir ?? '-'} orang
                </div>
              </div>
            </div>

            {reviewing.buktiKeterangan && (
              <div className="rounded-lg bg-[#16070C] border border-[#3D1A26] p-3 text-xs text-[#E5CDD5] leading-relaxed">
                {reviewing.buktiKeterangan}
              </div>
            )}

            {reviewing.buktiTautan && (
              <a
                href={reviewing.buktiTautan}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-between gap-2 rounded-lg bg-[#16070C] border border-[#3D1A26] px-3 py-2.5 text-xs font-semibold text-rose-300 hover:bg-[#2C101A] transition-colors"
              >
                <span className="truncate">Postingan: {reviewing.buktiTautan}</span>
                <ExternalLink className="w-3.5 h-3.5 shrink-0" />
              </a>
            )}

            {canEdit && onUpdateRencana && (reviewing.buktiTautan || reviewing.buktiFotoUrl) && (
              <div className="space-y-3 pt-2 border-t border-[#3D1A26]">
                <div>
                  <label className="block text-xs font-medium text-[#E5CDD5] mb-1">
                    Alasan Penolakan (wajib jika menolak)
                  </label>
                  <textarea
                    rows={2}
                    value={rejectReason}
                    onChange={(e) => setRejectReason(e.target.value)}
                    placeholder="Contoh: Foto buram / tanggal tidak sesuai pelaksanaan."
                    className="w-full px-3 py-2 rounded-lg border border-[#4E2231] bg-[#16070C] text-[#FAF2F5] placeholder:text-[#9C7683] text-xs focus:outline-none focus:border-[#800020] resize-none"
                  />
                </div>

                <div className="flex flex-wrap items-center justify-end gap-2">
                  {reviewing.status !== 'Terverifikasi' && (
                    <>
                      <button
                        type="button"
                        onClick={() => handleReject(reviewing)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-rose-800/80 bg-rose-950/50 hover:bg-rose-900/60 text-rose-200 text-xs font-semibold cursor-pointer"
                      >
                        <XCircle className="w-4 h-4" />
                        <span>Tolak Bukti</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleApprove(reviewing)}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer"
                      >
                        <ShieldCheck className="w-4 h-4" />
                        <span>
                          Verifikasi (+
                          {reviewing.kategori === 'partisipasi'
                            ? ACTIVITY_POINT_RULES.RENCANA_PARTISIPASI_VERIFIED
                            : ACTIVITY_POINT_RULES.RENCANA_ORGANISASI_VERIFIED}{' '}
                          Poin)
                        </span>
                      </button>
                    </>
                  )}
                  {reviewing.status === 'Terverifikasi' && (
                    <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-300">
                      <CheckCircle2 className="w-4 h-4" />
                      <span>
                        Sudah terverifikasi oleh {reviewing.verifiedBy || 'Admin'}
                      </span>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
};
