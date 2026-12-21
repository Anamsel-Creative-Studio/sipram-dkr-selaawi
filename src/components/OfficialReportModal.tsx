import React, { useMemo, useState } from 'react';
import { Download, FileSpreadsheet, FileText, Printer, X } from 'lucide-react';
import { SipramukaData } from '../types/sipramuka';
import { downloadCSV, todayISODate } from '../utils/exportUtils';
import { RamyaLogo } from './RamyaLogo';

export type ReportTemplateType = 'periodik' | 'lpj' | 'keuangan';

interface OfficialReportModalProps {
  isOpen: boolean;
  initialTemplate?: ReportTemplateType;
  orgFilter?: string;
  data: SipramukaData;
  onClose: () => void;
  onNotify?: (message: string, type: 'success' | 'error' | 'info') => void;
}

function formatRupiah(num: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(num || 0);
}

export const OfficialReportModal: React.FC<OfficialReportModalProps> = ({
  isOpen,
  initialTemplate = 'periodik',
  orgFilter,
  data,
  onClose,
  onNotify,
}) => {
  const [template, setTemplate] = useState<ReportTemplateType>(initialTemplate);
  const [selectedOrg, setSelectedOrg] = useState<string>(orgFilter || 'Semua');
  const [selectedYear, setSelectedYear] = useState<string>(String(new Date().getFullYear()));
  const [selectedAgendaId, setSelectedAgendaId] = useState<number>(data.agenda[0]?.id ?? 0);

  const gugusDepan = data.pengaturanAgenda.namaGugusDepan || 'DKR Selaawi';
  const adminName = data.pengaturanAgenda.namaAdmin || 'Admin SIPRAM';
  const adminJabatan = data.pengaturanAgenda.jabatanAdmin || 'Ketua / Pengelola';

  const yearOptions = useMemo(() => {
    const years = new Set<string>([String(new Date().getFullYear())]);
    data.agenda.forEach((a) => {
      const m = (a.tanggal || '').match(/\b(20\d{2})\b/);
      if (m) years.add(m[1]);
    });
    data.transaksiKeuangan.forEach((t) => {
      const m = (t.tanggal || '').match(/\b(20\d{2})\b/);
      if (m) years.add(m[1]);
    });
    return Array.from(years).sort().reverse();
  }, [data.agenda, data.transaksiKeuangan]);

  const orgOptions = useMemo(() => {
    const names = new Set<string>(['Semua']);
    data.organisasi.forEach((o) => names.add(o.nama));
    return Array.from(names);
  }, [data.organisasi]);

  const activeOrgKey = selectedOrg === 'Semua' ? '' : selectedOrg.trim().toLowerCase();

  const filteredAnggota = useMemo(
    () =>
      data.anggota.filter(
        (a) => !activeOrgKey || (a.ambalan || '').trim().toLowerCase() === activeOrgKey
      ),
    [data.anggota, activeOrgKey]
  );

  const filteredAgenda = useMemo(
    () =>
      data.agenda.filter((a) => {
        if (selectedYear && !(a.tanggal || '').includes(selectedYear)) return false;
        if (
          activeOrgKey &&
          (a.ambalanPenyelenggara || '').trim().toLowerCase() !== activeOrgKey
        ) {
          return false;
        }
        return true;
      }),
    [data.agenda, selectedYear, activeOrgKey]
  );

  const selectedAgenda = useMemo(
    () => data.agenda.find((a) => a.id === selectedAgendaId) ?? data.agenda[0] ?? null,
    [data.agenda, selectedAgendaId]
  );

  const lpjParticipants = useMemo(() => {
    if (!selectedAgenda) return [];
    const nameKey = selectedAgenda.nama.trim().toLowerCase();
    return data.pesertaAgenda.filter(
      (p) => (p.acara || '').trim().toLowerCase() === nameKey
    );
  }, [data.pesertaAgenda, selectedAgenda]);

  const filteredTransaksi = useMemo(
    () =>
      data.transaksiKeuangan.filter((t) => {
        if (selectedYear && !(t.tanggal || '').includes(selectedYear)) return false;
        if (
          activeOrgKey &&
          (t.organisasiTerkait || '').trim().toLowerCase() !== activeOrgKey
        ) {
          return false;
        }
        return true;
      }),
    [data.transaksiKeuangan, selectedYear, activeOrgKey]
  );

  const filteredIuran = useMemo(
    () =>
      data.iuranAnggota.filter((i) => {
        if (selectedYear && !(i.periode || '').includes(selectedYear)) return false;
        if (activeOrgKey && (i.organisasi || '').trim().toLowerCase() !== activeOrgKey) {
          return false;
        }
        return true;
      }),
    [data.iuranAnggota, selectedYear, activeOrgKey]
  );

  const financialSummary = useMemo(() => {
    const pemasukan = filteredTransaksi
      .filter((t) => t.jenis === 'Pemasukan')
      .reduce((acc, t) => acc + Number(t.nominal || 0), 0);
    const pengeluaran = filteredTransaksi
      .filter((t) => t.jenis === 'Pengeluaran')
      .reduce((acc, t) => acc + Number(t.nominal || 0), 0);
    const lunasIuran = filteredIuran
      .filter((i) => i.status === 'Lunas')
      .reduce((acc, i) => acc + Number(i.nominal || 0), 0);
    return { pemasukan, pengeluaran, saldo: pemasukan - pengeluaran, lunasIuran };
  }, [filteredTransaksi, filteredIuran]);

  if (!isOpen) return null;

  const handlePrint = () => {
    window.print();
  };

  const handleDownloadCsv = () => {
    if (template === 'periodik') {
      downloadCSV(
        `laporan-periodik-${selectedYear}`,
        filteredAnggota.map((a) => ({
          NTA: a.nta,
          Nama: a.nama,
          Gender: a.gender,
          Golongan: a.golongan,
          Tingkatan: a.tingkatan,
          Ambalan: a.ambalan,
          Status: a.status,
        }))
      );
    } else if (template === 'lpj') {
      downloadCSV(
        `lpj-peserta-${selectedAgenda?.kode || 'kegiatan'}`,
        lpjParticipants.map((p) => ({
          'Kode Tiket': p.kodeTiket,
          Nama: p.nama,
          NTA: p.nta,
          Kategori: p.kategoriPeserta || 'Anggota',
          Organisasi: p.sangga,
          'Status Kehadiran': p.checkin ? 'Hadir' : p.statusKehadiran || 'Belum Hadir',
          'Waktu Check-in': p.waktuCheckin,
        }))
      );
    } else {
      downloadCSV(
        `laporan-keuangan-${selectedYear}`,
        filteredTransaksi.map((t) => ({
          Kode: t.kodeTransaksi,
          Tanggal: t.tanggal,
          Jenis: t.jenis,
          Kategori: t.kategori,
          Uraian: t.uraian,
          Nominal: String(t.nominal),
          Metode: t.metode,
        }))
      );
    }
    onNotify?.('Lampiran CSV laporan resmi berhasil diunduh.', 'success');
  };

  const reportTitle =
    template === 'periodik'
      ? `LAPORAN PERIODIK GUGUS DEPAN TAHUN ${selectedYear}`
      : template === 'lpj'
        ? `LAPORAN PERTANGGUNGJAWABAN (LPJ) KEGIATAN`
        : `LAPORAN KEUANGAN & IURAN ANGGOTA TAHUN ${selectedYear}`;

  return (
    <div
      className="fixed inset-0 z-[95] flex items-start justify-center p-3 sm:p-6 bg-black/75 backdrop-blur-sm overflow-y-auto modal-portal-overlay"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
    >
      <div
        className="w-full max-w-4xl rounded-[24px] bg-[#1A080E] border border-[#3D1A26] shadow-2xl overflow-hidden print:border-0 print:shadow-none print:bg-white"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Control Bar (Hidden in Print) */}
        <div className="no-print px-5 py-4 border-b border-[#3D1A26] flex flex-wrap items-center justify-between gap-3 bg-[#14060A]">
          <div className="flex items-center gap-2.5">
            <FileText className="w-5 h-5 text-rose-400" />
            <div>
              <h2 className="text-sm sm:text-base font-bold text-white">
                Generator Laporan Resmi (Siap Cetak / PDF)
              </h2>
              <p className="text-[11px] text-[#B894A1]">
                Format A4 resmi lengkap dengan kop surat dan tanda tangan pengesahan.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleDownloadCsv}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#4E2231] bg-[#240D15] hover:bg-[#31121D] text-xs font-medium text-[#E5CDD5] cursor-pointer"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-400" />
              <span>Ekspor CSV</span>
            </button>
            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-gradient-to-r from-[#800020] to-[#4C0519] hover:from-[#9B1234] hover:to-[#630922] text-xs font-semibold text-white cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Cetak / Simpan PDF</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup generator laporan"
              className="p-1.5 rounded-lg text-[#B894A1] hover:text-white hover:bg-white/10 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Filter Bar (Hidden in Print) */}
        <div className="no-print px-5 py-3 border-b border-[#3D1A26] bg-[#1D0A10] flex flex-wrap items-center gap-3 text-xs">
          <div className="flex items-center gap-1.5">
            {(
              [
                { id: 'periodik', label: 'Periodik Gudep' },
                { id: 'lpj', label: 'LPJ Kegiatan' },
                { id: 'keuangan', label: 'Keuangan & Iuran' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setTemplate(opt.id)}
                className={`px-3 py-1.5 rounded-lg font-semibold transition-colors cursor-pointer ${
                  template === opt.id
                    ? 'bg-[#800020] text-white'
                    : 'bg-[#14060A] text-[#DFC7CF] border border-[#4E2231] hover:text-white'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {template === 'lpj' ? (
            <select
              value={selectedAgenda?.id ?? 0}
              onChange={(e) => setSelectedAgendaId(Number(e.target.value))}
              aria-label="Pilih agenda untuk LPJ"
              className="px-3 py-1.5 rounded-lg border border-[#4E2231] bg-[#14060A] text-white"
            >
              {data.agenda.map((ag) => (
                <option key={ag.id} value={ag.id}>
                  {ag.nama} ({ag.tanggal})
                </option>
              ))}
            </select>
          ) : (
            <>
              <select
                value={selectedYear}
                onChange={(e) => setSelectedYear(e.target.value)}
                aria-label="Pilih tahun laporan"
                className="px-3 py-1.5 rounded-lg border border-[#4E2231] bg-[#14060A] text-white tabular-nums"
              >
                {yearOptions.map((y) => (
                  <option key={y} value={y}>
                    Tahun {y}
                  </option>
                ))}
              </select>

              {!orgFilter && (
                <select
                  value={selectedOrg}
                  onChange={(e) => setSelectedOrg(e.target.value)}
                  aria-label="Filter organisasi laporan"
                  className="px-3 py-1.5 rounded-lg border border-[#4E2231] bg-[#14060A] text-white"
                >
                  {orgOptions.map((o) => (
                    <option key={o} value={o}>
                      {o === 'Semua' ? 'Semua Organisasi' : o}
                    </option>
                  ))}
                </select>
              )}
            </>
          )}
        </div>

        {/* Printable A4 Sheet */}
        <div className="p-4 sm:p-8 bg-slate-900/40 print:p-0 print:bg-white">
          <article className="mx-auto max-w-[794px] bg-white text-slate-900 rounded-xl p-8 sm:p-10 shadow-xl print:shadow-none print:rounded-none print:p-4 space-y-6">
            {/* Kop Surat Resmi */}
            <header className="border-b-4 border-double border-slate-900 pb-4 flex items-center gap-4">
              <div className="w-14 h-14 shrink-0 flex items-center justify-center">
                <RamyaLogo alt="SIPRAM" className="w-12 h-12 object-contain" />
              </div>
              <div className="flex-1 text-center">
                <div className="text-xs font-bold tracking-[0.14em] uppercase text-[#800020]">
                  GERAKAN PRAMUKA
                </div>
                <h1 className="text-lg sm:text-xl font-extrabold uppercase tracking-tight text-slate-900">
                  {gugusDepan}
                </h1>
                <p className="text-[11px] text-slate-600">
                  Sistem Informasi Manajemen Organisasi &amp; Keanggotaan Terpadu · Dicetak {todayISODate()}
                </p>
              </div>
              <div className="w-14 shrink-0" />
            </header>

            <div className="text-center space-y-1">
              <h2 className="text-base font-bold uppercase tracking-wide underline underline-offset-4">
                {reportTitle}
              </h2>
              {selectedOrg !== 'Semua' && template !== 'lpj' && (
                <p className="text-xs font-semibold text-slate-700">Satuan: {selectedOrg}</p>
              )}
            </div>

            {template === 'periodik' && (
              <div className="space-y-5">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
                  <div className="border border-slate-300 rounded-lg p-3">
                    <div className="text-[10.5px] uppercase text-slate-500 font-semibold">Total Anggota</div>
                    <div className="text-xl font-bold tabular-nums">{filteredAnggota.length}</div>
                  </div>
                  <div className="border border-slate-300 rounded-lg p-3">
                    <div className="text-[10.5px] uppercase text-slate-500 font-semibold">Anggota Aktif</div>
                    <div className="text-xl font-bold tabular-nums text-emerald-700">
                      {filteredAnggota.filter((a) => a.status === 'Aktif').length}
                    </div>
                  </div>
                  <div className="border border-slate-300 rounded-lg p-3">
                    <div className="text-[10.5px] uppercase text-slate-500 font-semibold">Agenda Tahun {selectedYear}</div>
                    <div className="text-xl font-bold tabular-nums">{filteredAgenda.length}</div>
                  </div>
                  <div className="border border-slate-300 rounded-lg p-3">
                    <div className="text-[10.5px] uppercase text-slate-500 font-semibold">Satuan Terdaftar</div>
                    <div className="text-xl font-bold tabular-nums">{data.organisasi.length}</div>
                  </div>
                </div>

                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 mb-2">
                    Rekapitulasi Agenda Kegiatan ({selectedYear})
                  </h3>
                  <table className="w-full text-left border-collapse text-xs border border-slate-300">
                    <thead>
                      <tr className="bg-slate-100 border-b border-slate-300">
                        <th className="py-2 px-2.5 border-r border-slate-300">No</th>
                        <th className="py-2 px-2.5 border-r border-slate-300">Nama Kegiatan</th>
                        <th className="py-2 px-2.5 border-r border-slate-300">Tanggal</th>
                        <th className="py-2 px-2.5 border-r border-slate-300">Lokasi</th>
                        <th className="py-2 px-2.5">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {filteredAgenda.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="py-4 text-center text-slate-500">
                            Belum ada agenda kegiatan tercatat pada periode ini.
                          </td>
                        </tr>
                      ) : (
                        filteredAgenda.map((ag, idx) => (
                          <tr key={ag.id}>
                            <td className="py-1.5 px-2.5 border-r border-slate-200 tabular-nums">{idx + 1}</td>
                            <td className="py-1.5 px-2.5 border-r border-slate-200 font-medium">{ag.nama}</td>
                            <td className="py-1.5 px-2.5 border-r border-slate-200 tabular-nums">{ag.tanggal}</td>
                            <td className="py-1.5 px-2.5 border-r border-slate-200">{ag.lokasi}</td>
                            <td className="py-1.5 px-2.5">{ag.status}</td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {template === 'lpj' && selectedAgenda && (
              <div className="space-y-5">
                <dl className="grid grid-cols-2 gap-3 text-xs border border-slate-300 rounded-lg p-3.5 bg-slate-50">
                  <div>
                    <dt className="text-slate-500">Nama Kegiatan</dt>
                    <dd className="font-bold text-slate-900">{selectedAgenda.nama}</dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">Penyelenggara</dt>
                    <dd className="font-semibold">{selectedAgenda.ambalanPenyelenggara || gugusDepan}</dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">Tanggal &amp; Waktu</dt>
                    <dd className="font-medium tabular-nums">
                      {selectedAgenda.tanggal} · {selectedAgenda.waktu || '-'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">Lokasi &amp; Kehadiran</dt>
                    <dd className="font-medium">
                      {selectedAgenda.lokasi} ({lpjParticipants.filter((p) => p.checkin).length}/
                      {lpjParticipants.length} hadir)
                    </dd>
                  </div>
                </dl>

                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 mb-2">
                    Daftar Hadir Peserta &amp; Tamu Pembina
                  </h3>
                  <table className="w-full text-left border-collapse text-xs border border-slate-300">
                    <thead>
                      <tr className="bg-slate-100 border-b border-slate-300">
                        <th className="py-2 px-2.5 border-r border-slate-300">No</th>
                        <th className="py-2 px-2.5 border-r border-slate-300">Nama</th>
                        <th className="py-2 px-2.5 border-r border-slate-300">NTA / Kode</th>
                        <th className="py-2 px-2.5 border-r border-slate-300">Kategori / Unit</th>
                        <th className="py-2 px-2.5">Kehadiran</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {lpjParticipants.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="py-4 text-center text-slate-500">
                            Belum ada data peserta pada agenda ini.
                          </td>
                        </tr>
                      ) : (
                        lpjParticipants.map((p, idx) => (
                          <tr key={p.id}>
                            <td className="py-1.5 px-2.5 border-r border-slate-200 tabular-nums">{idx + 1}</td>
                            <td className="py-1.5 px-2.5 border-r border-slate-200 font-medium">{p.nama}</td>
                            <td className="py-1.5 px-2.5 border-r border-slate-200 font-mono">{p.nta}</td>
                            <td className="py-1.5 px-2.5 border-r border-slate-200">
                              {p.kategoriPeserta || 'Anggota'} · {p.sangga}
                            </td>
                            <td className="py-1.5 px-2.5 font-semibold">
                              {p.checkin ? `Hadir (${p.waktuCheckin})` : p.statusKehadiran || 'Belum Hadir'}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {template === 'keuangan' && (
              <div className="space-y-5">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
                  <div className="border border-slate-300 rounded-lg p-3">
                    <div className="text-[10.5px] uppercase text-slate-500 font-semibold">Total Pemasukan</div>
                    <div className="text-sm sm:text-base font-bold tabular-nums text-emerald-700">
                      {formatRupiah(financialSummary.pemasukan)}
                    </div>
                  </div>
                  <div className="border border-slate-300 rounded-lg p-3">
                    <div className="text-[10.5px] uppercase text-slate-500 font-semibold">Total Pengeluaran</div>
                    <div className="text-sm sm:text-base font-bold tabular-nums text-rose-700">
                      {formatRupiah(financialSummary.pengeluaran)}
                    </div>
                  </div>
                  <div className="border border-slate-300 rounded-lg p-3">
                    <div className="text-[10.5px] uppercase text-slate-500 font-semibold">Saldo Kas</div>
                    <div className="text-sm sm:text-base font-bold tabular-nums">
                      {formatRupiah(financialSummary.saldo)}
                    </div>
                  </div>
                  <div className="border border-slate-300 rounded-lg p-3">
                    <div className="text-[10.5px] uppercase text-slate-500 font-semibold">Iuran Lunas</div>
                    <div className="text-sm sm:text-base font-bold tabular-nums">
                      {formatRupiah(financialSummary.lunasIuran)}
                    </div>
                  </div>
                </div>

                <table className="w-full text-left border-collapse text-xs border border-slate-300">
                  <thead>
                    <tr className="bg-slate-100 border-b border-slate-300">
                      <th className="py-2 px-2.5 border-r border-slate-300">Tanggal</th>
                      <th className="py-2 px-2.5 border-r border-slate-300">Kode</th>
                      <th className="py-2 px-2.5 border-r border-slate-300">Uraian</th>
                      <th className="py-2 px-2.5 border-r border-slate-300">Jenis</th>
                      <th className="py-2 px-2.5 text-right">Nominal</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {filteredTransaksi.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="py-4 text-center text-slate-500">
                          Belum ada transaksi keuangan tercatat pada tahun {selectedYear}.
                        </td>
                      </tr>
                    ) : (
                      filteredTransaksi.map((t) => (
                        <tr key={t.id}>
                          <td className="py-1.5 px-2.5 border-r border-slate-200 tabular-nums">{t.tanggal}</td>
                          <td className="py-1.5 px-2.5 border-r border-slate-200 font-mono">{t.kodeTransaksi}</td>
                          <td className="py-1.5 px-2.5 border-r border-slate-200">{t.uraian}</td>
                          <td className="py-1.5 px-2.5 border-r border-slate-200">{t.jenis}</td>
                          <td className="py-1.5 px-2.5 text-right font-semibold tabular-nums">
                            {formatRupiah(t.nominal)}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            )}

            {/* Footer Signatures */}
            <footer className="pt-8 grid grid-cols-2 gap-8 text-xs">
              <div className="text-center space-y-12">
                <div>Mengetahui,</div>
                <div className="font-bold underline underline-offset-4">Pembina Gugus Depan</div>
              </div>
              <div className="text-center space-y-12">
                <div>{gugusDepan}, {todayISODate()}</div>
                <div>
                  <div className="font-bold underline underline-offset-4">{adminName}</div>
                  <div className="text-slate-600">{adminJabatan}</div>
                </div>
              </div>
            </footer>
          </article>
        </div>
      </div>
    </div>
  );
};
