export type GenderCode = 'Pa' | 'Pi';

export type MenuId =
  | 'dashboard'
  | 'kepengurusan'
  | 'organisasi'
  | 'keanggotaan'
  | 'pengembangan'
  | 'inventaris'
  | 'agenda'
  | 'administrasi'
  | 'keuangan'
  | 'karier'
  | 'kelola-aplikasi';

export type SubmenuId =
  | 'ringkasan'
  | 'pengurus'
  | 'ambalan'
  | 'saka-sako'
  | 'presentase-papi'
  | 'kelola-pengurus'
  | 'pembina'
  | 'kelola-organisasi'
  | 'ambacana'
  | 'ambalan-racana'
  | 'pasbara-14'
  | 'kelola-anggota'
  | 'diklat'
  | 'karier-prestasi'
  | 'kelola-partisipan'
  | 'kelola-inventaris'
  | 'kelola-kategori'
  | 'tinjau-aset'
  | 'perbaikan-inventaris'
  | 'peminjaman-inventaris'
  | 'daftar-acara'
  | 'peserta-kegiatan'
  | 'cek-in-qr'
  | 'pengaturan'
  | 'surat-menyurat'
  | 'e-proposal-lpj'
  | 'notulensi-rapat'
  | 'iuran-anggota'
  | 'anggaran-kegiatan'
  | 'kas-organisasi'
  | 'aplikasi-anggota'
  | 'aplikasi-organisasi'
  | 'website-aplikasi'
  | 'kelola-user'
  | 'pengaturan-aplikasi'
  | 'berita-aplikasi'
  | 'agenda-aplikasi'
  | 'tambah-berita'
  | 'notifikasi-aplikasi'
  | 'leaderboard-aplikasi'
  | 'profil-aplikasi';

export interface SubmenuItem {
  id: SubmenuId;
  label: string;
  isSubChild?: boolean;
}

export interface MenuSection {
  id: MenuId;
  code: string;
  label: string;
  icon: string;
  submenus: SubmenuItem[];
}

export interface KtaFotoAdjust {
  x: number;
  y: number;
  scale: number;
}

export interface Pengurus {
  id: number;
  nta: string;
  nama: string;
  jabatan: string;
  unit: string;
  gender: GenderCode;
  status: 'Aktif' | 'Nonaktif';
  masaBakti: string;
  kotaKelahiran?: string;
  tanggalLahir?: string;
  provinsi?: string;
  kabupaten?: string;
  kecamatan?: string;
  kelurahan?: string;
  alamatLengkap?: string;
  noTelepon?: string;
  email?: string;
  rujukanNta?: string;
  foto?: string;
  ktaFotoAdjust?: KtaFotoAdjust;
}

export interface Pembina {
  id: number;
  nta: string;
  nama: string;
  jabatan?: string;
  unit?: string;
  gender: GenderCode;
  status: 'Aktif' | 'Nonaktif';
  masaBakti?: string;
  kotaKelahiran?: string;
  tanggalLahir?: string;
  provinsi?: string;
  kabupaten?: string;
  kecamatan?: string;
  kelurahan?: string;
  alamatLengkap?: string;
  noTelepon?: string;
  email?: string;
  foto?: string;
  ktaFotoAdjust?: KtaFotoAdjust;
}

export interface Organisasi {
  id: number;
  kode: string;
  nama: string;
  jenis:
    | 'Ambacana'
    | 'Ambalan'
    | 'Racana'
    | 'Ambalan (Pa)'
    | 'Ambalan (Pi)'
    | 'Racana (Pa)'
    | 'Racana (Pi)'
    | 'Satuan Karya (Saka)'
    | 'Satuan Komunitas (Sako)'
    | 'Dewan Kerja Ranting'
    | 'Unit Kegiatan'
    | 'Unit Protokol'
    | 'Unit Media Informasi';
  organisasiInduk?: string;
  provinsi?: string;
  kabupaten?: string;
  kecamatan?: string;
  kelurahan?: string;
  email?: string;
  telepon?: string;
  alamat?: string;
  pangkalan: string;
  jumlahAnggota: number;
  pembina: string;
  ketua?: string;
  logo?: string;
  namaBank?: string;
  nomorRekening?: string;
  atasNamaRekening?: string;
  cabangBank?: string;
  catatanRekening?: string;
  alamatKantor?: string;
}

export interface AnggotaPasbara {
  id: number;
  nama: string;
  nta?: string;
  gender: GenderCode;
  jabatan?: string;
  golongan?: 'Siaga' | 'Penggalang' | 'Penegak' | 'Pandega';
  tingkatan?: 'Calon' | 'Bantara' | 'Laksana' | 'Garuda' | '-';
  organisasi?: string;
  pangkalan?: string;
  ambacana?: string;
  kotaKelahiran?: string;
  tanggalLahir?: string;
  provinsi?: string;
  kabupaten?: string;
  kecamatan?: string;
  kelurahan?: string;
  alamatLengkap?: string;
  noTelepon?: string;
  email?: string;
  rujukanNta?: string;
  status: 'Aktif' | 'Alumni' | 'Nonaktif';
  foto?: string;
}

export interface PasbaraAngkatan {
  id: number;
  namaAngkatan: string;
  tahunMasuk: string;
  pembina?: string;
  komandan?: string;
  status: 'Aktif' | 'Alumni';
  catatan?: string;
  panitiaPelaksana?: {
    id: number;
    nama: string;
    jabatan: string;
    noTelepon?: string;
  }[];
  anggota: AnggotaPasbara[];
}

export interface Anggota {
  id: number;
  nta: string;
  nama: string;
  gender: GenderCode;
  golongan: 'Siaga' | 'Penggalang' | 'Penegak' | 'Pandega';
  tingkatan: 'Calon' | 'Bantara' | 'Laksana' | 'Garuda' | '-';
  ambalan: string;
  pangkalan?: string;
  ambacana?: string;
  status: 'Aktif' | 'Alumni' | 'Cuti';
  kotaKelahiran?: string;
  tanggalLahir?: string;
  provinsi?: string;
  kabupaten?: string;
  kecamatan?: string;
  kelurahan?: string;
  alamatLengkap?: string;
  noTelepon?: string;
  email?: string;
  rujukanNta?: string;
  foto?: string;
  ktaFotoAdjust?: KtaFotoAdjust;
  verifikasiStatus?: 'Menunggu' | 'Terverifikasi';
}

export type KategoriKarier = 'SKU / SKK' | 'Pramuka Garuda' | 'Tanda Jasa';

export interface SkuButirReview {
  penguji: string;
  tanggal: string;
  status: 'Lulus' | 'Perbaikan';
  catatan?: string;
}

export interface PartisipanKarier {
  id: number;
  nama: string;
  nta: string;
  kategori?: KategoriKarier;
  program: string;
  tingkatGolongan?: string;
  nomorSk?: string;
  tanggalPencapaian?: string;
  tkkWajib?: string;
  progres?: number;
  catatan?: string;
  ambalan?: string;
  butirSelesai?: string[];
  butirTerverifikasi?: string[];
  butirPenguji?: Record<string, SkuButirReview>;
  status: 'Berjalan' | 'Uji SKU Tahap 2' | 'Lolos Verifikasi' | 'Selesai';
}

export type JenisSurat = 'Surat Masuk' | 'Surat Keluar';
export type SifatSurat = 'Biasa' | 'Penting' | 'Segera' | 'Rahasia';

export interface SuratMenyurat {
  id: number;
  jenis: JenisSurat;
  nomorSurat: string;
  perihal: string;
  pengirimTujuan: string;
  tanggal: string;
  sifat?: SifatSurat;
  ringkasan?: string;
  lampiranNama?: string;
  lampiranMime?: string;
  lampiranUkuran?: number;
  lampiranDataUrl?: string;
  lampiranChunkCount?: number;
}

export type JenisDokumenKegiatan = 'Proposal' | 'LPJ';
export type StatusDokumenKegiatan = 'Diajukan' | 'Revisi' | 'Disetujui';

export interface DokumenKegiatan {
  id: number;
  jenis: JenisDokumenKegiatan;
  kodeDokumen?: string;
  judul: string;
  kegiatanTerkait?: string;
  pengaju: string;
  tanggalPengajuan: string;
  anggaran?: number;
  status: StatusDokumenKegiatan;
  catatanReview?: string;
  lampiranNama?: string;
  lampiranMime?: string;
  lampiranUkuran?: number;
  lampiranDataUrl?: string;
  lampiranChunkCount?: number;
}

export interface PesertaNotulensi {
  nama: string;
  nta?: string;
  jabatanPeran?: string;
  hadir: boolean;
}

export interface NotulensiRapat {
  id: number;
  judulRapat: string;
  tanggal: string;
  waktu?: string;
  tempat: string;
  pimpinanRapat: string;
  notulis: string;
  agendaPembahasan: string;
  hasilKeputusan: string;
  tindakLanjut?: string;
  daftarHadir: PesertaNotulensi[];
}

export type JenisDiklat = 'KMD' | 'KML' | 'KPD' | 'KPL' | 'LPK' | 'Kursus Lainnya';
export type StatusDiklat = 'Lulus' | 'Sedang Mengikuti' | 'Terdaftar';

export interface RiwayatDiklat {
  id: number;
  namaPeserta: string;
  nta: string;
  jenisKursus: JenisDiklat;
  namaKursus: string;
  penyelenggara: string;
  tanggalMulai: string;
  tanggalSelesai?: string;
  nomorSertifikat?: string;
  status: StatusDiklat;
  sertifikatNama?: string;
  sertifikatMime?: string;
  sertifikatUkuran?: number;
  sertifikatDataUrl?: string;
}

export type KondisiAset = 'Baik' | 'Perlu Perbaikan' | 'Rusak';

export interface InventarisUnitItem {
  unitNomor: number;
  kodeUnit: string;
  kondisi: KondisiAset;
  catatan?: string;
  terakhirInspeksi?: string;
}

export type StatusPerbaikanAset =
  | 'Menunggu Perbaikan'
  | 'Sedang Diperbaiki'
  | 'Selesai'
  | 'Tidak Dapat Diperbaiki';

export interface PerbaikanInventarisItem {
  id: number;
  kodeUnit?: string;
  unitNomor?: number;
  tanggalLapor: string;
  tanggalSelesai?: string;
  keluhan: string;
  tindakan?: string;
  teknisi?: string;
  biaya?: number;
  status: StatusPerbaikanAset;
}

export interface Inventaris {
  id: number;
  kode: string;
  nama: string;
  kategori: string;
  organisasi?: string;
  penanggungJawab?: string;
  merkTipe?: string;
  bahan?: string;
  tahunPerolehan?: string;
  hargaBeli?: number;
  jumlah: number;
  kondisi: KondisiAset;
  lokasi: string;
  terakhirInspeksi: string;
  unitItems?: InventarisUnitItem[];
  riwayatPerbaikan?: PerbaikanInventarisItem[];
}

export interface KategoriInventaris {
  id: number;
  nama: string;
  deskripsi: string;
  penanggungJawab: string;
}

export type StatusPeminjamanInventaris = 'Dipinjam' | 'Dikembalikan' | 'Terlambat';

export interface PeminjamanInventaris {
  id: number;
  kodePeminjaman: string;
  inventarisId: number;
  kodeBarang: string;
  namaBarang: string;
  jumlahDipinjam: number;
  namaPeminjam: string;
  ntaPeminjam?: string;
  organisasiPeminjam?: string;
  noTeleponPeminjam?: string;
  keperluan: string;
  tanggalPinjam: string;
  tanggalRencanaKembali: string;
  tanggalKembali?: string;
  kondisiKembali?: KondisiAset;
  petugasSerah?: string;
  catatan?: string;
  agendaId?: number;
  agendaNama?: string;
  rencanaId?: number;
  status: StatusPeminjamanInventaris;
}

export type VisibilitasAgenda = 'semua' | 'anggota' | 'organisasi';

export interface Agenda {
  id: number;
  kode?: string;
  nama: string;
  tanggal: string;
  waktu?: string;
  lokasi: string;
  kuota: number;
  terdaftar: number;
  catatan?: string;
  notulensiSingkat?: string;
  pendaftaranDitutup?: boolean;
  tingkatKegiatan?: 'Ambalan' | 'Kwartir';
  ambalanPenyelenggara?: string;
  visibilitas?: VisibilitasAgenda;
  organisasiTarget?: string[];
  sesiDaftar?: string[];
  status: 'Pendaftaran Dibuka' | 'Akan Datang' | 'Berlangsung' | 'Selesai';
}

export type KategoriRencanaKegiatan = 'organisasi' | 'partisipasi';

export type StatusRencanaKegiatan =
  | 'Direncanakan'
  | 'Berjalan'
  | 'Menunggu Verifikasi'
  | 'Terverifikasi'
  | 'Ditolak';

export interface RencanaKegiatan {
  id: number;
  kategori: KategoriRencanaKegiatan;
  organisasiNama: string;
  tahunRencana: number;
  judul: string;
  deskripsi?: string;
  tanggalRencana: string;
  tanggalSelesai?: string;
  lokasi?: string;
  targetPeserta?: number;
  anggaranEstimasi?: number;
  agendaId?: number;
  status: StatusRencanaKegiatan;
  buktiFotoUrl?: string;
  buktiKeterangan?: string;
  buktiTanggalPelaksanaan?: string;
  buktiJumlahHadir?: number;
  buktiTautan?: string;
  buktiSubmittedAt?: string;
  catatanVerifikasi?: string;
  verifiedBy?: string;
  verifiedAt?: string;
  poinDiberikan?: number;
  createdAt: string;
  updatedAt?: string;
}

export interface PesertaAgenda {
  id: number;
  kodeTiket: string;
  nama: string;
  nta: string;
  acara: string;
  sangga: string;
  checkin: boolean;
  waktuCheckin: string;
  sesiCheckin?: Record<string, string>;
  kategoriPeserta?: 'Anggota' | 'Pembina' | 'Tamu';
  jabatanTamu?: string;
  instansiTamu?: string;
  statusKehadiran?: 'Hadir' | 'Izin' | 'Belum Hadir';
  keteranganIzin?: string;
}

export interface CheckInResult {
  success: boolean;
  pesertaId?: number;
  testedCode?: string;
  nama?: string;
  waktu?: string;
  nta?: string;
  organisasi?: string;
  jabatan?: string;
  acara?: string;
  sessionName?: string;
  foto?: string;
  ktaFotoAdjust?: KtaFotoAdjust;
  kodeTiket?: string;
}

export interface PengaturanAgenda {
  autoGenerateQR: boolean;
  wajibVerifikasiNTA: boolean;
  templateKartu: 'Cokelat Klasik Pramuka' | 'Putih Minimalis' | 'Krem Eksekutif';
  gasWebAppUrl: string;
  namaGugusDepan: string;
  namaAdmin: string;
  jabatanAdmin: string;
  emailAdmin?: string;
  themeMode?: 'dark' | 'light';
  formulirAnggotaAktif?: boolean;
  publicFormBaseUrl?: string;
  memberAppAktif?: boolean;
  memberAgendaSelfRegister?: boolean;
  memberAppPengumuman?: string;
  memberAppName?: string;
  memberAppTagline?: string;
  memberAppLogoUrl?: string;
  orgAppName?: string;
  orgAppTagline?: string;
  memberLoginTitle?: string;
  memberLoginSubtitle?: string;
  memberLoginBannerText?: string;
  memberLoginFooter?: string;
  memberLoginTheme?: 'dark' | 'light' | 'auto';
  memberAllowCredentialLogin?: boolean;
  memberAllowGoogleLogin?: boolean;
  memberShowRegisterButton?: boolean;
  memberShowDownloadButton?: boolean;
  memberMaintenanceMessage?: string;
  downloadUrlAndroidApk?: string;
  downloadUrlWindows?: string;
  downloadUrlMacos?: string;
  downloadUrlIos?: string;
}

export type StatusIuranAnggota = 'Lunas' | 'Menunggu Verifikasi' | 'Belum Lunas';
export type MetodePembayaranKeuangan = 'Tunai' | 'Transfer Bank' | 'QRIS' | 'Lainnya';

export interface IuranAnggota {
  id: number;
  nta: string;
  namaAnggota: string;
  organisasi: string;
  periode: string;
  nominal: number;
  tanggalBayar?: string;
  metodePembayaran: MetodePembayaranKeuangan;
  status: StatusIuranAnggota;
  catatan?: string;
}

export type StatusAnggaranKegiatan = 'Direncanakan' | 'Berjalan' | 'Selesai' | 'Melebihi Pagu';

export interface AnggaranKegiatan {
  id: number;
  kodeAnggaran: string;
  namaKegiatan: string;
  sumberDana: string;
  paguAnggaran: number;
  realisasi: number;
  tanggal: string;
  penanggungJawab: string;
  status: StatusAnggaranKegiatan;
  rincian?: string;
}

export type JenisTransaksiKeuangan = 'Pemasukan' | 'Pengeluaran';
export type KategoriKeuangan =
  | 'Kas Organisasi'
  | 'Iuran & Kontribusi'
  | 'Donasi & Sponsor'
  | 'Subsidi / Hibah'
  | 'Operasional Sekretariat'
  | 'Perlengkapan & Aset'
  | 'Konsumsi & Transport'
  | 'Keuangan Lainnya';

export interface TransaksiKeuangan {
  id: number;
  kodeTransaksi: string;
  tanggal: string;
  jenis: JenisTransaksiKeuangan;
  kategori: KategoriKeuangan;
  organisasiTerkait?: string;
  uraian: string;
  nominal: number;
  metode: MetodePembayaranKeuangan;
  penanggungJawab: string;
  buktiRef?: string;
  iuranId?: number;
}

export type BeritaKategori = 'Kegiatan' | 'Pengumuman' | 'Prestasi' | 'Bakti Sosial';

export interface BeritaItem {
  id: number;
  judul: string;
  kategori: BeritaKategori;
  ringkasan: string;
  isi: string;
  tanggal: string;
  penulis: string;
  gambar?: string;
  unggulan?: boolean;
  sumber?: 'Kwartir' | 'Ambalan';
  ambalan?: string;
  pangkalan?: string;
  authorUid?: string;
}

export type MemberActivityCategory = 'ambalan' | 'kwartir' | 'umum' | 'ambalan_unit';

export type MemberActivityType =
  | 'daily_login'
  | 'read_berita'
  | 'share_berita'
  | 'register_agenda'
  | 'checkin_agenda'
  | 'kegiatan_ambalan'
  | 'kegiatan_kwartir'
  | 'publish_berita_ambalan'
  | 'complete_profile'
  | 'admin_bonus';

export interface MemberActivityLogEntry {
  id: string;
  type: MemberActivityType;
  label: string;
  points: number;
  timestamp: string;
  refId?: string;
  category?: MemberActivityCategory;
}

export interface MemberActivityBreakdown {
  dailyVisits?: number;
  beritaReadCount?: number;
  beritaShareCount?: number;
  beritaPublishedCount?: number;
  agendaJoinCount?: number;
  ambalanActivityPoints?: number;
  kwartirActivityPoints?: number;
  ambalanBonusPoints?: number;
  kwartirBonusPoints?: number;
  ambalanUnitBonusPoints?: number;
  bonusPoints?: number;
}

export interface MemberAccountProfile {
  uid: string;
  username?: string;
  email: string;
  nama: string;
  photoURL?: string;
  nta?: string;
  anggotaId?: number;
  gender: GenderCode;
  golongan: 'Siaga' | 'Penggalang' | 'Penegak' | 'Pandega';
  tingkatan: 'Calon' | 'Bantara' | 'Laksana' | 'Garuda' | '-';
  ambalan: string;
  pangkalan?: string;
  noTelepon?: string;
  alamatLengkap?: string;
  registeredAt: string;
  updatedAt: string;
  authProvider: 'google' | 'credentials';
  accountRole?: 'anggota' | 'ambalan';
  status?: 'Aktif' | 'Nonaktif';
  activatedAt?: string;
  mustChangePassword?: boolean;
  beritaPublishedCount?: number;
  publishedBeritaIds?: number[];
  activityPoints?: number;
  activityBreakdown?: MemberActivityBreakdown;
  activityStreak?: number;
  lastActiveDate?: string;
  lastActiveAt?: string;
  readBeritaIds?: number[];
  sharedBeritaIds?: number[];
  profileCompletedRewarded?: boolean;
  recentActivities?: MemberActivityLogEntry[];
}

export type AuditLogAction =
  | 'create'
  | 'update'
  | 'delete'
  | 'verify'
  | 'checkin'
  | 'settings'
  | 'backup'
  | 'reset';

export interface AuditLogEntry {
  id: number;
  timestamp: string;
  actor: string;
  actorRole: string;
  action: AuditLogAction;
  entity: string;
  targetId?: string;
  summary: string;
}

export interface SipramukaData {
  pengurus: Pengurus[];
  pembina: Pembina[];
  organisasi: Organisasi[];
  pasbaraAngkatan: PasbaraAngkatan[];
  anggota: Anggota[];
  partisipanKarier: PartisipanKarier[];
  diklat: RiwayatDiklat[];
  inventaris: Inventaris[];
  kategoriInventaris: KategoriInventaris[];
  peminjamanInventaris: PeminjamanInventaris[];
  agenda: Agenda[];
  pesertaAgenda: PesertaAgenda[];
  berita: BeritaItem[];
  suratMenyurat: SuratMenyurat[];
  dokumenKegiatan: DokumenKegiatan[];
  notulensiRapat: NotulensiRapat[];
  iuranAnggota: IuranAnggota[];
  anggaranKegiatan: AnggaranKegiatan[];
  transaksiKeuangan: TransaksiKeuangan[];
  rencanaKegiatan?: RencanaKegiatan[];
  auditLogs?: AuditLogEntry[];
  pengaturanAgenda: PengaturanAgenda;
  lastSyncedAt: string;
}

export interface ToastItem {
  id: number;
  message: string;
  type: 'success' | 'error' | 'info';
}

export type ManagedMenuId =
  | 'administrasi'
  | 'organisasi'
  | 'pengembangan'
  | 'inventaris'
  | 'agenda'
  | 'keuangan'
  | 'kelola-aplikasi';

export type AccountType =
  | 'admin_utama'
  | 'pengelola_administrasi'
  | 'pengelola_keuangan'
  | 'pengelola_data';

export interface UserPermissions {
  canCreate: boolean;
  canEdit: boolean;
  canDelete: boolean;
}

export interface ManagedUserRecord {
  id: string;
  username: string;
  email: string;
  role: string;
  accountType: AccountType;
  permissions: UserPermissions;
  allowedMenus: ManagedMenuId[];
  createdAt?: string;
  updatedAt?: string;
  isEnvAdmin?: boolean;
}

