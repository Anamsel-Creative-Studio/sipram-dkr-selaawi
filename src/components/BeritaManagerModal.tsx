import React, { useEffect, useState } from 'react';
import { Newspaper, Pencil, Plus, Star, Trash2 } from 'lucide-react';
import { INITIAL_SEED_DATA } from '../data/seedData';
import { BeritaItem, BeritaKategori } from '../types/sipramuka';
import { todayISODate } from '../utils/exportUtils';
import { Modal } from './Modal';

interface BeritaManagerModalProps {
  isOpen: boolean;
  beritaList: BeritaItem[];
  defaultPenulis: string;
  onClose: () => void;
  onAddBerita: (payload: Omit<BeritaItem, 'id'>) => void;
  onUpdateBerita: (id: number, updates: Partial<BeritaItem>) => void;
  onDeleteBerita: (id: number) => void;
}

const inputClass =
  'w-full px-3 py-2 rounded-lg border border-[#4E2231] bg-[#16070C] text-[#FAF2F5] placeholder:text-[#9C7683] text-sm focus:outline-none focus:border-[#C81E4B]';

const DEFAULT_COVER_OPTIONS = [
  {
    label: 'Perkemahan & Tenda',
    url: '/src/assets/images/berita_perkemahan_pramuka_1797616443205.jpg',
  },
  {
    label: 'Musyawarah & Rapat DKR',
    url: '/src/assets/images/berita_musyawarah_dkr_1797616444402.jpg',
  },
  {
    label: 'Bakti Sosial & Lingkungan',
    url: '/src/assets/images/berita_bakti_sosial_1797616444746.jpg',
  },
];

export const BeritaManagerModal: React.FC<BeritaManagerModalProps> = ({
  isOpen,
  beritaList,
  defaultPenulis,
  onClose,
  onAddBerita,
  onUpdateBerita,
  onDeleteBerita,
}) => {
  const effectiveList = beritaList.length > 0 ? beritaList : INITIAL_SEED_DATA.berita;
  const isUsingFallbackPreview = beritaList.length === 0;

  const [editingId, setEditingId] = useState<number | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [judul, setJudul] = useState('');
  const [kategori, setKategori] = useState<BeritaKategori>('Kegiatan');
  const [ringkasan, setRingkasan] = useState('');
  const [isi, setIsi] = useState('');
  const [tanggal, setTanggal] = useState(todayISODate());
  const [penulis, setPenulis] = useState(defaultPenulis || 'Tim Media DKR');
  const [gambar, setGambar] = useState(DEFAULT_COVER_OPTIONS[0].url);
  const [unggulan, setUnggulan] = useState(false);

  useEffect(() => {
    if (!isOpen) {
      setShowForm(false);
      setEditingId(null);
    }
  }, [isOpen]);

  const openCreate = () => {
    setEditingId(null);
    setJudul('');
    setKategori('Kegiatan');
    setRingkasan('');
    setIsi('');
    setTanggal(todayISODate());
    setPenulis(defaultPenulis || 'Tim Media DKR');
    setGambar(DEFAULT_COVER_OPTIONS[0].url);
    setUnggulan(false);
    setShowForm(true);
  };

  const openEdit = (item: BeritaItem) => {
    setEditingId(item.id);
    setJudul(item.judul);
    setKategori(item.kategori);
    setRingkasan(item.ringkasan);
    setIsi(item.isi);
    setTanggal(item.tanggal);
    setPenulis(item.penulis);
    setGambar(item.gambar || DEFAULT_COVER_OPTIONS[0].url);
    setUnggulan(Boolean(item.unggulan));
    setShowForm(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!judul.trim() || !ringkasan.trim() || !isi.trim()) return;

    const payload: Omit<BeritaItem, 'id'> = {
      judul: judul.trim(),
      kategori,
      ringkasan: ringkasan.trim(),
      isi: isi.trim(),
      tanggal: tanggal || todayISODate(),
      penulis: penulis.trim() || 'Tim Media DKR',
      gambar: gambar.trim() || DEFAULT_COVER_OPTIONS[0].url,
      unggulan,
    };

    if (editingId !== null && !isUsingFallbackPreview) {
      onUpdateBerita(editingId, payload);
    } else {
      onAddBerita(payload);
    }
    setShowForm(false);
    setEditingId(null);
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Kelola Berita Aplikasi Anggota"
      subtitle="Publikasikan kabar kegiatan dan pengumuman resmi ke Beranda Aplikasi Anggota"
      maxWidthClass="max-w-3xl"
    >
      {showForm ? (
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-[#E5CDD5] mb-1">
                Judul Berita <span className="text-rose-400">*</span>
              </label>
              <input
                type="text"
                required
                value={judul}
                onChange={(e) => setJudul(e.target.value)}
                placeholder="Contoh: Jadwal Latihan Gabungan & Persiapan Lomba Tingkat II"
                className={inputClass}
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#E5CDD5] mb-1">Kategori</label>
              <select
                value={kategori}
                onChange={(e) => setKategori(e.target.value as BeritaKategori)}
                className={inputClass}
              >
                <option value="Kegiatan">Kegiatan</option>
                <option value="Pengumuman">Pengumuman</option>
                <option value="Prestasi">Prestasi</option>
                <option value="Bakti Sosial">Bakti Sosial</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#E5CDD5] mb-1">Tanggal Terbit</label>
              <input
                type="date"
                value={tanggal}
                onChange={(e) => setTanggal(e.target.value)}
                className={inputClass}
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#E5CDD5] mb-1">Penulis / Sumber</label>
              <input
                type="text"
                value={penulis}
                onChange={(e) => setPenulis(e.target.value)}
                placeholder="Tim Media DKR"
                className={inputClass}
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#E5CDD5] mb-1">
                Pilih Foto Sampul
              </label>
              <select
                value={gambar}
                onChange={(e) => setGambar(e.target.value)}
                className={inputClass}
              >
                {DEFAULT_COVER_OPTIONS.map((opt) => (
                  <option key={opt.url} value={opt.url}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-[#E5CDD5] mb-1">
                Ringkasan Singkat <span className="text-rose-400">*</span>
              </label>
              <textarea
                rows={2}
                required
                value={ringkasan}
                onChange={(e) => setRingkasan(e.target.value)}
                placeholder="Ringkasan 1-2 kalimat yang tampil di kartu berita Beranda..."
                className={inputClass}
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-[#E5CDD5] mb-1">
                Isi Berita Lengkap <span className="text-rose-400">*</span>
              </label>
              <textarea
                rows={5}
                required
                value={isi}
                onChange={(e) => setIsi(e.target.value)}
                placeholder="Tulis isi berita lengkap. Gunakan baris kosong untuk memisahkan paragraf."
                className={inputClass}
              />
            </div>

            <label className="sm:col-span-2 inline-flex items-center gap-2 text-xs text-[#E5CDD5] cursor-pointer">
              <input
                type="checkbox"
                checked={unggulan}
                onChange={(e) => setUnggulan(e.target.checked)}
                className="rounded border-[#4E2231]"
              />
              <span>Jadikan Berita Utama (tampil paling atas di Beranda Anggota)</span>
            </label>
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-[#331520]">
            <button
              type="button"
              onClick={() => {
                setShowForm(false);
                setEditingId(null);
              }}
              className="px-4 py-2 rounded-lg bg-[#16070C] border border-[#4E2231] text-xs font-semibold text-[#DFC7CF]"
            >
              Batal
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-gradient-to-r from-[#800020] to-[#4C0519] text-white text-xs font-semibold"
            >
              {editingId !== null && !isUsingFallbackPreview ? 'Simpan Perubahan' : 'Publikasikan Berita'}
            </button>
          </div>
        </form>
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs text-[#B894A1]">
              {isUsingFallbackPreview
                ? 'Menampilkan berita bawaan. Klik "Tulis Berita Baru" untuk mulai mempublikasikan ke Firestore.'
                : `${beritaList.length} berita tersimpan di Cloud Firestore`}
            </div>
            <button
              type="button"
              onClick={openCreate}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-gradient-to-r from-[#800020] to-[#4C0519] text-white text-xs font-semibold"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Tulis Berita Baru</span>
            </button>
          </div>

          <div className="divide-y divide-[#331520] border border-[#331520] rounded-xl overflow-hidden">
            {effectiveList.map((item) => (
              <div
                key={item.id}
                className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[#16070C]"
              >
                <div className="flex items-start gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-lg bg-[#230C15] border border-[#3D1A26] flex items-center justify-center shrink-0 text-rose-300">
                    <Newspaper className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[#B894A1]">
                      <span className="font-semibold text-rose-300">{item.kategori}</span>
                      <span>·</span>
                      <span className="tabular-nums">{item.tanggal}</span>
                      {item.unggulan && (
                        <>
                          <span>·</span>
                          <span className="inline-flex items-center gap-0.5 text-amber-300 font-semibold">
                            <Star className="w-3 h-3" /> Utama
                          </span>
                        </>
                      )}
                    </div>
                    <div className="text-sm font-semibold text-white truncate mt-0.5">
                      {item.judul}
                    </div>
                    <div className="text-xs text-[#9C7683] line-clamp-1 mt-0.5">
                      {item.ringkasan}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => openEdit(item)}
                    className="p-2 rounded-lg bg-[#230C15] border border-[#3D1A26] text-[#DFC7CF] hover:text-white"
                    title="Edit berita"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                  {!isUsingFallbackPreview && (
                    <button
                      type="button"
                      onClick={() => onDeleteBerita(item.id)}
                      className="p-2 rounded-lg bg-[#230C15] border border-[#3D1A26] text-rose-300 hover:bg-[#2E0A12]"
                      title="Hapus berita"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </Modal>
  );
};
