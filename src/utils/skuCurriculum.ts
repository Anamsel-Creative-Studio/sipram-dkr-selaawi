export type SkuLevelKey = 'Bantara' | 'Laksana' | 'Garuda' | 'Penggalang';

export interface SkuCurriculumItem {
  id: string;
  kode: string;
  bidang: 'Spiritual' | 'Emosional' | 'Sosial' | 'Intelektual' | 'Fisik';
  judul: string;
}

export const SKU_CURRICULUM: Record<SkuLevelKey, SkuCurriculumItem[]> = {
  Bantara: [
    { id: 'bantara-1', kode: 'SKU 01', bidang: 'Spiritual', judul: 'Menjalankan ibadah sesuai agama dan memahami toleransi antarumat beragama' },
    { id: 'bantara-2', kode: 'SKU 02', bidang: 'Emosional', judul: 'Mengendalikan emosi, bersikap santun, dan berani menyampaikan pendapat di musyawarah' },
    { id: 'bantara-3', kode: 'SKU 03', bidang: 'Sosial', judul: 'Memahami dan mengamalkan Trisatya serta Dasa Darma dalam kehidupan Ambalan' },
    { id: 'bantara-4', kode: 'SKU 04', bidang: 'Sosial', judul: 'Berpartisipasi aktif dalam kegiatan bakti sosial atau pengabdian masyarakat' },
    { id: 'bantara-5', kode: 'SKU 05', bidang: 'Intelektual', judul: 'Menguasai teknik tali-temali, pionering dasar, dan penggunaan kompas/peta pita' },
    { id: 'bantara-6', kode: 'SKU 06', bidang: 'Intelektual', judul: 'Memahami struktur organisasi Gerakan Pramuka dari Gugus Depan hingga Kwartir' },
    { id: 'bantara-7', kode: 'SKU 07', bidang: 'Intelektual', judul: 'Mampu menyampaikan informasi dan membuat laporan kegiatan Ambalan secara tertulis' },
    { id: 'bantara-8', kode: 'SKU 08', bidang: 'Fisik', judul: 'Menjaga kebugaran jasmani, PBB dasar, dan pertolongan pertama gawat darurat (PPGD)' },
    { id: 'bantara-9', kode: 'SKU 09', bidang: 'Fisik', judul: 'Mengikuti perkemahan atau latihan gabungan dengan perlengkapan standar pribadi' },
    { id: 'bantara-10', kode: 'SKU 10', bidang: 'Emosional', judul: 'Menabung secara rutin dan mampu mengelola keuangan pribadi dengan bijak' },
  ],
  Laksana: [
    { id: 'laksana-1', kode: 'SKU 01', bidang: 'Spiritual', judul: 'Menjadi teladan dalam beribadah dan memimpin doa pada kegiatan Ambalan' },
    { id: 'laksana-2', kode: 'SKU 02', bidang: 'Sosial', judul: 'Mampu merancang dan memimpin pelaksanaan musyawarah sangga maupun ambalan' },
    { id: 'laksana-3', kode: 'SKU 03', bidang: 'Sosial', judul: 'Menggerakkan kegiatan pengabdian masyarakat atau penanggulangan bencana di sekitar' },
    { id: 'laksana-4', kode: 'SKU 04', bidang: 'Intelektual', judul: 'Menyusun proposal kegiatan, anggaran, dan laporan pertanggungjawaban (LPJ)' },
    { id: 'laksana-5', kode: 'SKU 05', bidang: 'Intelektual', judul: 'Menguasai navigasi darat, menaksir tinggi/lebar, dan sandi kepramukaan lanjutan' },
    { id: 'laksana-6', kode: 'SKU 06', bidang: 'Intelektual', judul: 'Membimbing adik-adik calon penegak dalam latihan rutin dan persiapan uji SKU Bantara' },
    { id: 'laksana-7', kode: 'SKU 07', bidang: 'Emosional', judul: 'Menunjukkan kepemimpinan adaptif dan mampu menyelesaikan konflik dalam tim' },
    { id: 'laksana-8', kode: 'SKU 08', bidang: 'Fisik', judul: 'Menguasai teknik penyelamatan air/darat dan manajemen perkemahan bertingkat' },
  ],
  Garuda: [
    { id: 'garuda-1', kode: 'PG 01', bidang: 'Sosial', judul: 'Menyelesaikan SKU Penegak Laksana dan menjadi teladan di pangkalan serta masyarakat' },
    { id: 'garuda-2', kode: 'PG 02', bidang: 'Intelektual', judul: 'Memiliki minimal 9 TKK wajib/pilihan yang teruji (Purwa, Madya, dan Utama)' },
    { id: 'garuda-3', kode: 'PG 03', bidang: 'Intelektual', judul: 'Menguasai minimal satu keterampilan kewirausahaan atau teknologi informasi terapan' },
    { id: 'garuda-4', kode: 'PG 04', bidang: 'Sosial', judul: 'Menghasilkan karya nyata atau proyek bakti yang bermanfaat bagi lingkungan Gugus Depan' },
    { id: 'garuda-5', kode: 'PG 05', bidang: 'Emosional', judul: 'Mampu berkomunikasi aktif menggunakan bahasa Indonesia dan satu bahasa asing' },
    { id: 'garuda-6', kode: 'PG 06', bidang: 'Fisik', judul: 'Aktif mengikuti kegiatan kepramukaan tingkat Kwartir Ranting, Cabang, atau Daerah' },
  ],
  Penggalang: [
    { id: 'penggalang-1', kode: 'SKU 01', bidang: 'Spiritual', judul: 'Melaksanakan ibadah tepat waktu dan menghormati pemeluk agama lain' },
    { id: 'penggalang-2', kode: 'SKU 02', bidang: 'Sosial', judul: 'Hafal dan memahami makna Trisatya serta Dasa Darma Pramuka Penggalang' },
    { id: 'penggalang-3', kode: 'SKU 03', bidang: 'Intelektual', judul: 'Mengenal simpul dasar, sandi morse/semaphore, dan arah mata angin' },
    { id: 'penggalang-4', kode: 'SKU 04', bidang: 'Fisik', judul: 'Mengikuti baris-berbaris regu dan menjaga kebersihan tenda/lingkungan' },
    { id: 'penggalang-5', kode: 'SKU 05', bidang: 'Emosional', judul: 'Mampu bekerja sama dalam regu dan jujur dalam setiap tugas' },
  ],
};

export const TKK_MANDATORY_LIST = [
  'P3K (Pertolongan Pertama)',
  'Pengatur Rumah / Perkemahan',
  'Juru Masak',
  'Menjahit / Kerajinan',
  'Pengaman Kampung',
  'Penabung',
  'Gerak Jalan',
  'Pengamat Lingkungan',
  'Juru Kebun',
  'Komunikasi / Media',
] as const;

export function resolveDefaultSkuLevel(golongan?: string, tingkatan?: string): SkuLevelKey {
  if (golongan === 'Penggalang') return 'Penggalang';
  if (tingkatan === 'Laksana' || tingkatan === 'Garuda') return 'Garuda';
  if (tingkatan === 'Bantara') return 'Laksana';
  return 'Bantara';
}

export function resolveSkuLevelFromRecord(
  program?: string,
  tingkatGolongan?: string
): SkuLevelKey | null {
  const combined = `${program || ''} ${tingkatGolongan || ''}`.toLowerCase();
  if (combined.includes('garuda')) return 'Garuda';
  if (combined.includes('laksana')) return 'Laksana';
  if (combined.includes('bantara')) return 'Bantara';
  if (combined.includes('penggalang')) return 'Penggalang';
  if (combined.includes('sku')) return 'Bantara';
  return null;
}

export function resolveNextTingkatanForSkuLevel(
  level: SkuLevelKey | null
): 'Bantara' | 'Laksana' | 'Garuda' | null {
  if (level === 'Bantara') return 'Bantara';
  if (level === 'Laksana') return 'Laksana';
  if (level === 'Garuda') return 'Garuda';
  return null;
}

