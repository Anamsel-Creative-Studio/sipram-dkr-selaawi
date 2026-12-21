import { MENU_STRUCTURE } from '../data/seedData';
import { AccountType, MenuId, SipramukaData, SubmenuId } from '../types/sipramuka';
import {
  ACCOUNT_TYPE_LABELS,
  DEFAULT_MENUS_BY_ROLE,
  MANAGED_MENU_OPTIONS,
} from './accessControl';
import { buildPublicMemberFormUrl, buildPublicWebsiteUrl } from './publicRouteUtils';

export type GuideIconKey =
  | 'book-open'
  | 'globe'
  | 'layout-dashboard'
  | 'file-text'
  | 'building-2'
  | 'medal'
  | 'tent'
  | 'calendar-days'
  | 'wallet'
  | 'smartphone'
  | 'layers'
  | 'shield-check'
  | 'qr-code'
  | 'users'
  | 'check-circle'
  | 'clipboard-check'
  | 'bell'
  | 'lock'
  | 'printer'
  | 'camera'
  | 'sparkles';

export type GuideVisualKind =
  | 'cover'
  | 'ecosystem'
  | 'dashboard'
  | 'administrasi'
  | 'organisasi'
  | 'pengembangan'
  | 'inventaris'
  | 'agenda'
  | 'keuangan'
  | 'kelola-aplikasi'
  | 'fitur-terpadu'
  | 'peran'
  | 'auto';

export interface GuideSubFeature {
  id: string;
  label: string;
  description: string;
  howItWorks: string;
  iconKey: GuideIconKey;
  highlight?: string;
  menuId?: MenuId;
  submenuId?: SubmenuId;
}

export interface GuideWorkflowStep {
  title: string;
  detail: string;
  iconKey: GuideIconKey;
}

export interface GuideMetricItem {
  label: string;
  value: string | number;
}

export interface GuidePortalLink {
  label: string;
  url: string;
  audience: string;
  summary: string;
  iconKey: GuideIconKey;
}

export interface GuideRoleRow {
  role: string;
  scope: string;
  capabilities: string;
}

export interface GuidePhotoSnapshot {
  id: string;
  src: string;
  title: string;
  caption: string;
  sourceLabel: string;
}

export interface GuideChapter {
  id: string;
  numberLabel: string;
  category: 'Pembuka' | 'Ekosistem' | 'Modul Admin' | 'Fitur Terpadu' | 'Peran & Akses';
  iconKey: GuideIconKey;
  visualKind: GuideVisualKind;
  title: string;
  subtitle: string;
  summary: string;
  howItWorksIntro: string;
  keyHighlights: string[];
  menuId?: MenuId;
  defaultSubmenuId?: SubmenuId;
  audience: string;
  metrics?: GuideMetricItem[];
  subFeatures?: GuideSubFeature[];
  workflows?: GuideWorkflowStep[];
  portalLinks?: GuidePortalLink[];
  roleMatrix?: GuideRoleRow[];
  photos?: GuidePhotoSnapshot[];
  isAutoDiscovered?: boolean;
}

export interface AppGuideBook {
  title: string;
  gugusDepan: string;
  totalChapters: number;
  totalMenuModules: number;
  totalSubmenus: number;
  totalRecords: number;
  generatedDateLabel: string;
  galleryPhotos: GuidePhotoSnapshot[];
  chapters: GuideChapter[];
}

const MENU_ICON_MAP: Partial<Record<MenuId, GuideIconKey>> = {
  dashboard: 'layout-dashboard',
  administrasi: 'file-text',
  organisasi: 'building-2',
  pengembangan: 'medal',
  inventaris: 'tent',
  agenda: 'calendar-days',
  keuangan: 'wallet',
  'kelola-aplikasi': 'smartphone',
};

const MENU_VISUAL_MAP: Partial<Record<MenuId, GuideVisualKind>> = {
  dashboard: 'dashboard',
  administrasi: 'administrasi',
  organisasi: 'organisasi',
  pengembangan: 'pengembangan',
  inventaris: 'inventaris',
  agenda: 'agenda',
  keuangan: 'keuangan',
  'kelola-aplikasi': 'kelola-aplikasi',
};

const MENU_NARRATIVES: Partial<
  Record<
    MenuId,
    {
      subtitle: string;
      summary: string;
      howItWorksIntro: string;
      keyHighlights: string[];
      audience: string;
      workflows: GuideWorkflowStep[];
    }
  >
> = {
  dashboard: {
    subtitle: 'Pusat ringkasan statistik, sebaran anggota, dan kontrol cepat gugus depan',
    summary:
      'Menyajikan gambaran menyeluruh kondisi organisasi secara real-time: komposisi Putra/Putri, daftar pengurus, peta satuan Ambalan/Saka/Sako, berita utama, serta Generator Laporan Resmi 1-klik.',
    howItWorksIntro:
      'Setiap kali anggota baru terdaftar, transaksi dicatat, atau agenda dibuat, agregator Dashboard langsung menghitung ulang metrik dan grafik sebaran tanpa perlu refresh manual.',
    keyHighlights: [
      'Statistik keanggotaan, agenda, keuangan, dan inventaris tersinkron otomatis dari Cloud Firestore.',
      'Visualisasi persentase Putra (Pa) dan Putri (Pi) per Ambalan/Saka untuk evaluasi pemerataan pembinaan.',
      'Generator Laporan Resmi A4 menyusun rekap periodik siap cetak atau PDF hanya dalam sekali klik.',
    ],
    audience: 'Admin Utama & Seluruh Pengelola',
    workflows: [
      {
        title: 'Pantau Kesehatan Data Harian',
        detail:
          'Buka Ringkasan Utama untuk melihat jumlah anggota aktif, agenda terdekat, rasio Pa/Pi, dan aktivitas terbaru seluruh satuan.',
        iconKey: 'layout-dashboard',
      },
      {
        title: 'Tinjau Sebaran Satuan & Pengurus',
        detail:
          'Gunakan submenu Pengurus, Ambalan, dan Saka/Sako untuk memastikan struktur kepemimpinan tiap pangkalan tetap mutakhir.',
        iconKey: 'users',
      },
      {
        title: 'Cetak Laporan Periodik Gudep',
        detail:
          'Tekan tombol Laporan Resmi pada Dashboard untuk merangkum data anggota, kegiatan, dan kas menjadi dokumen A4 siap arsip.',
        iconKey: 'printer',
      },
    ],
  },
  administrasi: {
    subtitle: 'Arsip persuratan resmi, E-Proposal & LPJ kegiatan, dan notulensi rapat',
    summary:
      'Mengelola surat masuk dan surat keluar dengan kode QR verifikasi keaslian otomatis, pengajuan proposal/LPJ bertahap, serta notulensi rapat lengkap dengan daftar hadir dan keputusan.',
    howItWorksIntro:
      'Setiap surat keluar atau dokumen kegiatan memperoleh tautan unik ?verif= berbentuk QR Code. Saat pihak luar memindai QR tersebut, portal memvalidasi keaslian nomor surat langsung dari database.',
    keyHighlights: [
      'Surat dengan sifat "Rahasia" tetap dapat diverifikasi keaslian nomornya, sementara perihal dan pengirim otomatis disamarkan di halaman publik.',
      'Proposal dan LPJ memiliki alur status terpantau (Diajukan, Revisi, Disetujui) beserta catatan peninjau.',
      'Notulensi Rapat merekam daftar hadir anggota/pembina beserta tindak lanjut tiap keputusan.',
    ],
    audience: 'Admin Utama & Pengelola Administrasi',
    workflows: [
      {
        title: 'Catat & Terbitkan QR Verifikasi Surat',
        detail:
          'Input nomor surat, tujuan/pengirim, lampiran PDF, dan tingkat kerahasiaan. Sistem otomatis menghasilkan QR keaslian dokumen.',
        iconKey: 'qr-code',
      },
      {
        title: 'Ajukan & Verifikasi Proposal/LPJ',
        detail:
          'Panitia atau pengurus mengunggah rancangan proposal beserta RAB; Kamabigus/Admin memberi catatan revisi atau persetujuan.',
        iconKey: 'file-text',
      },
      {
        title: 'Dokumentasikan Notulensi Rapat',
        detail:
          'Catat agenda pembahasan, hasil keputusan, dan centang kehadiran peserta rapat sebagai arsip resmi organisasi.',
        iconKey: 'clipboard-check',
      },
    ],
  },
  organisasi: {
    subtitle: 'Manajemen pangkalan, Ambalan/Racana, Pembina, Anggota, dan Pasbara 14',
    summary:
      'Menghimpun struktur satuan organisasi, profil gugus depan, pembina aktif, direktori anggota lengkap beserta NTA, KTA Digital QR, serta riwayat angkatan Pasbara 14.',
    howItWorksIntro:
      'Data satuan dan anggota menjadi fondasi identitas seluruh WebApp: menentukan siapa yang dapat melihat agenda internal, siapa pemilik KTA QR, dan satuan asal saat meminjam inventaris.',
    keyHighlights: [
      'Calon anggota yang mendaftar lewat formulir publik masuk antrean verifikasi sebelum resmi berstatus Terverifikasi.',
      'Setiap anggota memiliki Kartu Tanda Anggota (KTA) digital lengkap dengan QR Code unik untuk check-in kegiatan.',
      'Profil Pembina dan Angkatan Pasbara 14 terhubung rapi beserta pangkalan dan masa baktinya.',
    ],
    audience: 'Admin Utama & Pengelola Anggota',
    workflows: [
      {
        title: 'Petakan Satuan & Pembina Gudep',
        detail:
          'Daftarkan Ambalan, Racana, Saka, dan Pembina agar setiap anggota baru maupun akun organisasi terikat pada unit yang benar.',
        iconKey: 'building-2',
      },
      {
        title: 'Verifikasi Pendaftar Baru',
        detail:
          'Tinjau data calon anggota dari formulir publik atau Aplikasi Anggota, lengkapi NTA, lalu sahkan keanggotaannya.',
        iconKey: 'check-circle',
      },
      {
        title: 'Terbitkan KTA Digital Ber-QR',
        detail:
          'Sesuaikan posisi foto dan pilih desain kartu pada menu KTA agar anggota dapat mengunduh KTA siap cetak langsung dari ponsel.',
        iconKey: 'qr-code',
      },
    ],
  },
  pengembangan: {
    subtitle: 'Riwayat Diklat/Kursus serta Pengujian SKU, SKK & TKK Digital Berjenjang',
    summary:
      'Mencatat sertifikat/piagam kursus anggota serta menyelenggarakan pengujian butir SKU secara digital per item oleh Pembina/Admin hingga pelantikan kenaikan tingkat 1-klik.',
    howItWorksIntro:
      'Pembina atau pengurus organisasi tidak lagi mencentang manual di kertas: setiap butir SKU diuji individual dengan status Lulus atau Perbaikan beserta catatan penguji dan tanggal pengesahan.',
    keyHighlights: [
      'Progres pengisian butir SKU dihitung otomatis hingga 100% dan langsung terlihat oleh anggota di Aplikasi Anggota.',
      'Tombol Lantik 1-klik otomatis menandai kandidat Selesai sekaligus memperbarui tingkatan pada profil anggota.',
      'Riwayat Diklat menyimpan nomor piagam serta kode QR verifikasi untuk pengecekan keaslian sertifikat.',
    ],
    audience: 'Admin Utama, Pembina & Pengurus Organisasi',
    workflows: [
      {
        title: 'Daftarkan Kandidat SKU / Garuda',
        detail:
          'Pilih anggota yang akan menempuh kenaikan tingkat (mis. Bantara, Laksana, atau Pramuka Garuda) pada submenu Karier.',
        iconKey: 'medal',
      },
      {
        title: 'Uji & Nilai Butir Secara Digital',
        detail:
          'Perluas panel Uji Butir SKU, lalu tandai tiap poin dengan Luluskan atau Perbaikan dilengkapi catatan pembimbing.',
        iconKey: 'clipboard-check',
      },
      {
        title: 'Pelantikan & Cetak Piagam QR',
        detail:
          'Setelah 100% butir lulus, klik Lantik untuk menaikkan tingkat anggota secara otomatis dan terbitkan sertifikat ber-QR.',
        iconKey: 'sparkles',
      },
    ],
  },
  inventaris: {
    subtitle: 'Pendataan perlengkapan sanggar, inspeksi kondisi per unit, dan peminjaman',
    summary:
      'Mengelola aset per unit dengan kode unik, riwayat perbaikan, serta sistem peminjaman terintegrasi yang otomatis mendeteksi bentrok stok pada tanggal agenda atau rencana kegiatan.',
    howItWorksIntro:
      'Berbeda dari pencatatan stok biasa, peminjaman inventaris memeriksa rentang tanggal pinjam terhadap agenda dan Rencana Kegiatan lain agar barang yang sama tidak terpesan ganda di tanggal bentrok.',
    keyHighlights: [
      'Pelacakan kondisi per nomor unit (Baik, Perlu Perbaikan, Rusak) memudahkan audit perlengkapan pasca-kemah.',
      'Booking perlengkapan langsung dari formulir Agenda atau Rencana Kegiatan Organisasi.',
      'Peringatan bentrok jadwal otomatis muncul bila stok tersisa pada tanggal kegiatan tidak mencukupi.',
    ],
    audience: 'Admin Utama & Pengelola Inventaris',
    workflows: [
      {
        title: 'Daftarkan Aset & Kategori Sanggar',
        detail:
          'Catat perlengkapan seperti tenda, kompas, dan perlengkapan P3K beserta kode barang, foto barang, dan jumlah unit.',
        iconKey: 'tent',
      },
      {
        title: 'Tinjau Kondisi Fisik Berkala',
        detail:
          'Periksa kondisi tiap unit pada Tinjau Aset dan pindahkan barang bermasalah ke daftar Perbaikan Inventaris.',
        iconKey: 'clipboard-check',
      },
      {
        title: 'Kelola Peminjaman & Pengembalian',
        detail:
          'Catat peminjam, organisasi, dan tanggal kembali; saat barang dikembalikan, kondisi fisik dan stok otomatis diperbarui.',
        iconKey: 'check-circle',
      },
    ],
  },
  agenda: {
    subtitle: 'Perencanaan acara, kontrol hak akses lihat, presensi QR multi-sesi & buku tamu',
    summary:
      'Mengatur agenda kegiatan dengan kontrol visibilitas (Publik, Khusus Anggota, atau Internal Organisasi), presensi peserta berbasis tiket QR per sesi, buku tamu Pembina/Tamu, serta verifikasi Rencana Kegiatan 1 tahun.',
    howItWorksIntro:
      'Setiap agenda memiliki pengaturan siapa yang boleh melihatnya dan dapat dipecah menjadi beberapa sesi check-in (mis. Registrasi Awal, Materi, Api Unggun) sehingga kehadiran per sesi terekam akurat.',
    keyHighlights: [
      'Visibilitas 3-tingkat mencegah kegiatan internal satuan tampil di Website Publik atau dilihat akun organisasi lain.',
      'Cek-In QR mendukung pemindaian kamera langsung terhadap KTA Anggota maupun kode tiket acara.',
      'Buku Tamu mencatat kehadiran Pembina dan tamu undangan lengkap dengan jabatan dan instansinya.',
    ],
    audience: 'Admin Utama & Pengelola Kegiatan',
    workflows: [
      {
        title: 'Buat Agenda & Atur Hak Lihat',
        detail:
          'Pilih visibilitas Publik, Khusus Anggota, atau Organisasi Tertentu, lalu tambahkan sesi kegiatan dan kebutuhan inventaris.',
        iconKey: 'lock',
      },
      {
        title: 'Pindai QR Peserta Per Sesi',
        detail:
          'Buka menu Cek In QR, pilih agenda dan sesi aktif, lalu arahkan kamera ke KTA atau tiket peserta untuk presensi instan.',
        iconKey: 'qr-code',
      },
      {
        title: 'Verifikasi Rencana Kegiatan Organisasi',
        detail:
          'Tinjau bukti pelaksanaan (tanggal nyata, jumlah hadir, laporan, dan tautan medsos) sebelum menyetujui pencairan poin organisasi.',
        iconKey: 'shield-check',
      },
    ],
  },
  keuangan: {
    subtitle: 'Pencatatan iuran anggota, anggaran kegiatan, kas organisasi & laporan PDF',
    summary:
      'Mengawal transparansi kas masuk/keluar, status pelunasan iuran per periode, serapan anggaran kegiatan (RAB vs realisasi), serta cetak laporan keuangan resmi berkop gugus depan.',
    howItWorksIntro:
      'Seluruh arus uang masuk dari iuran anggota, donasi, dan subsidi disandingkan dengan realisasi anggaran kegiatan untuk menghasilkan saldo kas aktual sekaligus rekam jejak di Log Audit.',
    keyHighlights: [
      'Status iuran anggota (Lunas, Menunggu Verifikasi, Belum Lunas) langsung terlihat di Aplikasi Anggota.',
      'Pemantauan RAB otomatis memberi tanda apabila realisasi pengeluaran mendekati atau melebihi pagu anggaran.',
      'Ekspor Laporan Keuangan PDF format A4 siap ditandatangani Bendahara dan Kamabigus.',
    ],
    audience: 'Admin Utama & Pengelola Keuangan',
    workflows: [
      {
        title: 'Kelola Tagihan & Pelunasan Iuran',
        detail:
          'Buat catatan iuran periode tertentu dan verifikasi pembayaran Tunai, Transfer Bank, atau QRIS dari anggota.',
        iconKey: 'wallet',
      },
      {
        title: 'Pantau RAB & Realisasi Acara',
        detail:
          'Tetapkan pagu anggaran tiap agenda dan catat realisasi belanjanya agar serapan dana selalu terkendali.',
        iconKey: 'clipboard-check',
      },
      {
        title: 'Catat Kas & Cetak Laporan A4',
        detail:
          'Tambahkan transaksi kas umum dan klik Laporan Keuangan untuk menghasilkan rekap resmi siap cetak.',
        iconKey: 'printer',
      },
    ],
  },
  'kelola-aplikasi': {
    subtitle: 'Pusat kontrol Aplikasi Anggota, Aplikasi Organisasi, Website Publik & User',
    summary:
      'Menghubungkan portal mobile anggota & organisasi, mengelola publikasi Website Publik Mandiri, mengatur akun pengguna portal, menyiarkan pengumuman/push H-1, serta memantau pratinjau langsung.',
    howItWorksIntro:
      'Menu ini menjadi jembatan antara database pusat dan seluruh antarmuka luar: mengatur berita bergambar, tautan portal yang dapat disalin, tampilan layar pratinjau, hingga pengiriman notifikasi push ke perangkat.',
    keyHighlights: [
      'Pratinjau langsung Aplikasi Anggota & Aplikasi Organisasi dalam mode Desktop, Tablet, dan Ponsel.',
      'Berita dan pengumuman yang diterbitkan langsung menyebar ke Website Publik dan Beranda Anggota.',
      'Broadcast Notifikasi Push & Pengingat H-1 Agenda berjalan lewat Service Worker tanpa aplikasi pihak ketiga.',
    ],
    audience: 'Admin Utama & Pengelola Aplikasi',
    workflows: [
      {
        title: 'Publikasikan Berita & Dokumentasi',
        detail:
          'Unggah foto kegiatan dan berita agar langsung muncul di Website Publik, Aplikasi Anggota, dan Aplikasi Organisasi.',
        iconKey: 'camera',
      },
      {
        title: 'Kelola Akun Pengguna Portal',
        detail:
          'Buat atau reset kata sandi akun login anggota dan akun organisasi di submenu Kelola User.',
        iconKey: 'users',
      },
      {
        title: 'Kirim Pengingat H-1 & Broadcast',
        detail:
          'Gunakan panel Notifikasi Push di Pengaturan Aplikasi untuk mengirim pengingat agenda otomatis ke perangkat terdaftar.',
        iconKey: 'bell',
      },
    ],
  },
};

const SUBMENU_DETAILS: Record<
  string,
  { description: string; howItWorks: string; iconKey: GuideIconKey }
> = {
  ringkasan: {
    description: 'Statistik utama keanggotaan, agenda terdekat, grafik sebaran, dan generator laporan.',
    howItWorks: 'Menghimpun hitungan langsung dari seluruh koleksi data untuk ringkasan eksekutif.',
    iconKey: 'layout-dashboard',
  },
  pengurus: {
    description: 'Daftar pengurus inti, jabatan, masa bakti, dan profil pengelola aktif.',
    howItWorks: 'Mengelola struktur Dewan Kerja atau pengurus harian lengkap dengan identitas NTA.',
    iconKey: 'users',
  },
  ambalan: {
    description: 'Direktori Ambalan/Racana putra & putri beserta struktur pengelolaannya.',
    howItWorks: 'Menampilkan pengelompokan anggota dan pembina khusus pada satuan Ambalan/Racana.',
    iconKey: 'building-2',
  },
  'saka-sako': {
    description: 'Data Satuan Karya (Saka) dan Satuan Komunitas (Sako) yang aktif bermitra.',
    howItWorks: 'Memantau jumlah anggota, pangkalan mitra, serta pembina setiap Saka/Sako.',
    iconKey: 'layers',
  },
  'presentase-papi': {
    description: 'Analisis perbandingan jumlah anggota Putra (Pa) dan Putri (Pi) per satuan.',
    howItWorks: 'Menghitung rasio otomatis dari seluruh anggota aktif pada tiap Ambalan dan Saka.',
    iconKey: 'users',
  },
  'surat-menyurat': {
    description: 'Arsip surat masuk/keluar, lampiran PDF, sifat kerahasiaan, dan QR verifikasi.',
    howItWorks: 'Menyematkan link ?verif= pada setiap surat serta menyamarkan isi surat Rahasia.',
    iconKey: 'file-text',
  },
  'e-proposal-lpj': {
    description: 'Pengajuan proposal acara dan laporan pertanggungjawaban (LPJ) terstruktur.',
    howItWorks: 'Melacak status persetujuan (Diajukan -> Revisi -> Disetujui) beserta estimasi biaya.',
    iconKey: 'clipboard-check',
  },
  'notulensi-rapat': {
    description: 'Catatan hasil rapat, daftar hadir peserta, dan dokumentasi keputusan.',
    howItWorks: 'Menggabungkan agenda bahasan, hasil musyawarah, tindak lanjut, dan presensi rapat.',
    iconKey: 'book-open',
  },
  ambacana: {
    description: 'Profil resmi Ambalan, Racana, dan unit organisasi beserta pembina penanggung jawab.',
    howItWorks: 'Menghubungkan kode satuan, pangkalan, rekening unit, dan logo organisasi.',
    iconKey: 'building-2',
  },
  pembina: {
    description: 'Data lengkap Pembina Gudep, sertifikasi kursus pembina, dan riwayat pembinaan.',
    howItWorks: 'Menyimpan identitas Pembina yang juga dipakai untuk buku tamu dan penguji SKU.',
    iconKey: 'shield-check',
  },
  'kelola-anggota': {
    description: 'Database anggota aktif, calon anggota baru, cetak KTA QR, dan pembaruan NTA.',
    howItWorks: 'Memverifikasi pendaftar publik dan menghasilkan KTA virtual dengan QR Code unik.',
    iconKey: 'qr-code',
  },
  'pasbara-14': {
    description: 'Manajemen angkatan, alumni, dan keanggotaan khusus Pasbara 14.',
    howItWorks: 'Mengelompokkan anggota berdasarkan tahun masuk, komandan, dan panitia angkatan.',
    iconKey: 'users',
  },
  diklat: {
    description: 'Riwayat kursus/pelatihan (KMD, KML, LPK, dll.) beserta nomor piagam terverifikasi.',
    howItWorks: 'Setiap piagam diklat terhubung ke portal verifikasi QR untuk mengecek keaslian sertifikat.',
    iconKey: 'medal',
  },
  'karier-prestasi': {
    description: 'Pelacakan SKU/SKK/TKK, pengujian butir digital oleh pembina, dan pelantikan.',
    howItWorks: 'Pembina menilai butir satu per satu hingga progres 100%, lalu melantik dalam 1 klik.',
    iconKey: 'sparkles',
  },
  'kelola-inventaris': {
    description: 'Inventarisasi barang sanggar lengkap dengan kode barang, foto, jumlah, dan unit.',
    howItWorks: 'Mencatat stok master serta spesifikasi tiap perlengkapan yang siap dipinjam.',
    iconKey: 'tent',
  },
  'kelola-kategori': {
    description: 'Pengaturan pengelompokan kategori perlengkapan dan aset sanggar.',
    howItWorks: 'Mempermudah penyaringan dan pelaporan inventaris berdasarkan jenis perlengkapan.',
    iconKey: 'layers',
  },
  'tinjau-aset': {
    description: 'Pencatatan hasil inspeksi fisik kondisi setiap unit perlengkapan.',
    howItWorks: 'Mencatat kondisi tiap nomor seri unit (Baik, Rusak Ringan, Rusak Berat).',
    iconKey: 'clipboard-check',
  },
  'perbaikan-inventaris': {
    description: 'Pelacakan aset yang sedang diperbaiki atau membutuhkan pemeliharaan.',
    howItWorks: 'Menahan sementara unit yang rusak agar tidak ikut terhitung siap pinjam.',
    iconKey: 'tent',
  },
  'peminjaman-inventaris': {
    description: 'Sirkulasi peminjaman, pengembalian, denda/keterlambatan, dan booking agenda.',
    howItWorks: 'Memvalidasi bentrok tanggal pinjam agar stok pada tanggal kegiatan tetap aman.',
    iconKey: 'check-circle',
  },
  'daftar-acara': {
    description: 'Buat dan kelola agenda, kontrol visibilitas, multi-sesi, serta verifikasi rencana.',
    howItWorks: 'Mengatur hak lihat (Publik/Anggota/Internal), sesi check-in, dan bukti rencana kerja.',
    iconKey: 'calendar-days',
  },
  'peserta-kegiatan': {
    description: 'Kelola daftar peserta terdaftar, izin berhalangan, dan buku tamu Pembina/Tamu.',
    howItWorks: 'Memantau status registrasi peserta per agenda sekaligus mencatat tamu kehormatan.',
    iconKey: 'users',
  },
  'cek-in-qr': {
    description: 'Pemindai kamera QR KTA/tiket real-time per sesi kegiatan beserta log check-in.',
    howItWorks: 'Kamera membaca NTA/kode tiket, mencocokkan sesi aktif, lalu mencatat jam kehadiran.',
    iconKey: 'qr-code',
  },
  'iuran-anggota': {
    description: 'Tagihan, pembayaran, dan status iuran kas anggota per periode.',
    howItWorks: 'Mengubah status pelunasan anggota dan otomatis tersinkron ke Aplikasi Anggota.',
    iconKey: 'wallet',
  },
  'anggaran-kegiatan': {
    description: 'Rencana anggaran biaya (RAB) dan realisasi pengeluaran tiap kegiatan.',
    howItWorks: 'Membandingkan pagu rencana dengan realisasi pengeluaran aktual per kegiatan.',
    iconKey: 'clipboard-check',
  },
  'kas-organisasi': {
    description: 'Buku kas umum pemasukan dan pengeluaran organisasi secara transparan.',
    howItWorks: 'Menghitung total pemasukan, pengeluaran, dan saldo akhir sekaligus ekspor PDF.',
    iconKey: 'printer',
  },
  'aplikasi-anggota': {
    description: 'Pratinjau & manajemen konten khusus portal PWA Aplikasi Anggota.',
    howItWorks: 'Menampilkan simulasi interaktif portal ponsel anggota dalam berbagai ukuran layar.',
    iconKey: 'smartphone',
  },
  'aplikasi-organisasi': {
    description: 'Pratinjau & kontrol operasional portal PWA Aplikasi Organisasi/Ambalan.',
    howItWorks: 'Meninjau bagaimana pengurus satuan mengakses anggota, Rencana Kegiatan, dan SKU.',
    iconKey: 'building-2',
  },
  website: {
    description: 'Kelola tampilan Website Publik Mandiri, tautan bagikan, dan berita eksternal.',
    howItWorks: 'Mengatur halaman profil publik dan menyinkronkan artikel berita tanpa perlu login.',
    iconKey: 'globe',
  },
  'website-aplikasi': {
    description: 'Kelola tampilan Website Publik Mandiri, tautan bagikan, dan berita eksternal.',
    howItWorks: 'Mengatur halaman profil publik dan menyinkronkan artikel berita tanpa perlu login.',
    iconKey: 'globe',
  },
  'kelola-user': {
    description: 'Buat, atur kata sandi, dan kelola akun login portal Anggota & Organisasi.',
    howItWorks: 'Menghubungkan email/username ke profil anggota atau organisasi dengan sandi terenkripsi.',
    iconKey: 'users',
  },
  'pengaturan-aplikasi': {
    description: 'Konfigurasi nama aplikasi, logo, pengumuman beranda, dan notifikasi push.',
    howItWorks: 'Mengubah branding portal luar serta mengirim siaran pengingat agenda H-1 via PWA.',
    iconKey: 'bell',
  },
  pengaturan: {
    description: 'Pusat pengaturan gugus depan, tema, hak akses RBAC, audit log, cadangan data, dan panduan.',
    howItWorks: 'Mengendalikan seluruh konfigurasi inti, cadangan JSON/Cloud, keamanan akun, dan Buku Panduan.',
    iconKey: 'shield-check',
  },
};

function getCountsForMenu(menuId: MenuId, data: SipramukaData): GuideMetricItem[] {
  switch (menuId) {
    case 'dashboard':
      return [
        { label: 'Anggota Terdaftar', value: data.anggota.length },
        { label: 'Pengurus Aktif', value: data.pengurus.length },
        { label: 'Organisasi / Unit', value: data.organisasi.length },
        { label: 'Berita Publik', value: data.berita?.length ?? 0 },
      ];
    case 'administrasi':
      return [
        { label: 'Surat Masuk/Keluar', value: data.suratMenyurat.length },
        { label: 'E-Proposal & LPJ', value: data.dokumenKegiatan.length },
        { label: 'Notulensi Rapat', value: data.notulensiRapat.length },
      ];
    case 'organisasi':
      return [
        { label: 'Satuan / Organisasi', value: data.organisasi.length },
        { label: 'Pembina', value: data.pembina.length },
        { label: 'Anggota', value: data.anggota.length },
        { label: 'Angkatan Pasbara', value: data.pasbaraAngkatan?.length ?? 0 },
      ];
    case 'pengembangan':
      return [
        { label: 'Riwayat Diklat', value: data.diklat.length },
        { label: 'Kandidat SKU / Karier', value: data.partisipanKarier.length },
      ];
    case 'inventaris':
      return [
        { label: 'Jenis Barang', value: data.inventaris.length },
        { label: 'Kategori Aset', value: data.kategoriInventaris.length },
        { label: 'Catatan Peminjaman', value: data.peminjamanInventaris.length },
      ];
    case 'agenda':
      return [
        { label: 'Total Agenda', value: data.agenda.length },
        { label: 'Peserta & Tamu', value: data.pesertaAgenda.length },
        { label: 'Rencana Organisasi', value: data.rencanaKegiatan?.length ?? 0 },
        { label: 'Catatan Audit', value: data.auditLogs?.length ?? 0 },
      ];
    case 'keuangan':
      return [
        { label: 'Catatan Iuran', value: data.iuranAnggota.length },
        { label: 'Pos Anggaran', value: data.anggaranKegiatan.length },
        { label: 'Transaksi Kas', value: data.transaksiKeuangan.length },
      ];
    case 'kelola-aplikasi':
      return [
        {
          label: 'Status App Anggota',
          value: data.pengaturanAgenda.memberAppAktif !== false ? 'Aktif' : 'Nonaktif',
        },
        {
          label: 'Formulir Publik',
          value: data.pengaturanAgenda.formulirAnggotaAktif !== false ? 'Terbuka' : 'Ditutup',
        },
        { label: 'Artikel Berita', value: data.berita?.length ?? 0 },
      ];
    default:
      return [];
  }
}

function buildOrigin(): string {
  if (typeof window !== 'undefined' && window.location?.origin) {
    return window.location.origin.replace(/\/+$/, '');
  }
  return 'https://siap-garut-psi.vercel.app';
}

function collectWebAppPhotos(data: SipramukaData): GuidePhotoSnapshot[] {
  const seen = new Set<string>();
  const list: GuidePhotoSnapshot[] = [];

  const pushPhoto = (
    id: string,
    rawSrc: string | undefined,
    title: string,
    caption: string,
    sourceLabel: string
  ) => {
    const src = (rawSrc || '').trim();
    if (!src || seen.has(src)) return;
    seen.add(src);
    list.push({ id, src, title, caption, sourceLabel });
  };

  (data.berita || []).forEach((b) => {
    pushPhoto(
      `berita-${b.id}`,
      b.gambar,
      b.judul,
      b.ringkasan || `${b.kategori} · ${b.tanggal}`,
      `Berita · ${b.kategori}`
    );
  });

  (data.pengurus || []).slice(0, 4).forEach((pg) => {
    if (pg.foto) {
      pushPhoto(
        `pg-${pg.id}`,
        pg.foto,
        pg.nama,
        `${pg.jabatan} · ${pg.unit}`,
        'Foto Pengurus'
      );
    }
  });

  (data.organisasi || []).forEach((org) => {
    if (org.logo) {
      pushPhoto(
        `org-${org.id}`,
        org.logo,
        org.nama,
        `${org.jenis} · ${org.pangkalan}`,
        'Logo Satuan'
      );
    }
  });

  (data.anggota || []).slice(0, 6).forEach((ang) => {
    if (ang.foto) {
      pushPhoto(
        `ang-${ang.id}`,
        ang.foto,
        ang.nama,
        `${ang.golongan} ${ang.tingkatan} · ${ang.ambalan}`,
        'Foto Anggota'
      );
    }
  });

  (data.pembina || []).slice(0, 4).forEach((pmb) => {
    if (pmb.foto) {
      pushPhoto(
        `pmb-${pmb.id}`,
        pmb.foto,
        pmb.nama,
        pmb.jabatan || pmb.unit || 'Pembina Gugus Depan',
        'Foto Pembina'
      );
    }
  });

  return list;
}

export function buildAppGuideBook(data: SipramukaData): AppGuideBook {
  const origin = buildOrigin();
  const gugusDepan = data.pengaturanAgenda.namaGugusDepan || 'DKR Selaawi';
  const appName = data.pengaturanAgenda.memberAppName || 'SIPRAM';
  const totalSubmenus = MENU_STRUCTURE.reduce((sum, m) => sum + m.submenus.length, 0);
  const totalRecords =
    data.pengurus.length +
    data.pembina.length +
    data.organisasi.length +
    data.anggota.length +
    data.partisipanKarier.length +
    data.diklat.length +
    data.inventaris.length +
    data.agenda.length +
    data.pesertaAgenda.length +
    data.suratMenyurat.length +
    data.transaksiKeuangan.length +
    (data.berita?.length ?? 0) +
    (data.rencanaKegiatan?.length ?? 0);

  const galleryPhotos = collectWebAppPhotos(data);
  const beritaPhotos = galleryPhotos.filter((p) => p.id.startsWith('berita-'));
  const defaultShowcasePhotos =
    beritaPhotos.length > 0 ? beritaPhotos.slice(0, 3) : galleryPhotos.slice(0, 3);

  const pickPhotosForMenu = (menuId: MenuId): GuidePhotoSnapshot[] => {
    if (menuId === 'organisasi' || menuId === 'dashboard') {
      const orgAndMember = galleryPhotos.filter(
        (p) =>
          p.id.startsWith('org-') ||
          p.id.startsWith('ang-') ||
          p.id.startsWith('pmb-') ||
          p.id.startsWith('pg-')
      );
      if (orgAndMember.length >= 2) {
        return [...orgAndMember.slice(0, 2), ...defaultShowcasePhotos].slice(0, 3);
      }
    }
    return defaultShowcasePhotos;
  };

  const dynamicModuleChapters: GuideChapter[] = MENU_STRUCTURE.map((menu, idx) => {
    const narrative = MENU_NARRATIVES[menu.id];
    const isKnown = Boolean(narrative);
    const iconKey = MENU_ICON_MAP[menu.id] || 'layers';
    const visualKind = MENU_VISUAL_MAP[menu.id] || 'auto';

    return {
      id: `modul-${menu.id}`,
      numberLabel: String(idx + 3).padStart(2, '0'),
      category: 'Modul Admin',
      iconKey,
      visualKind,
      title: `Modul ${menu.code}: ${menu.label}`,
      subtitle:
        narrative?.subtitle ||
        `Pengelolaan data dan fitur pada menu ${menu.label} (${menu.submenus.length} sub-menu aktif).`,
      summary:
        narrative?.summary ||
        `Modul ${menu.label} terdeteksi otomatis dari struktur aplikasi dan menyediakan ${menu.submenus.length} submenu operasional yang langsung terhubung ke Cloud Firestore.`,
      howItWorksIntro:
        narrative?.howItWorksIntro ||
        `Setiap entri pada modul ${menu.label} disimpan ke Cloud Firestore, dicatat ke Log Audit otomatis, dan dapat diakses sesuai izin pengelola.`,
      keyHighlights:
        narrative?.keyHighlights ||
        menu.submenus.slice(0, 3).map(
          (sub) => `Mendukung pengelolaan ${sub.label} secara terstruktur dan tersinkron langsung.`
        ),
      menuId: menu.id,
      defaultSubmenuId: menu.submenus[0]?.id,
      audience: narrative?.audience || 'Admin Utama & Pengelola Terkait',
      metrics: getCountsForMenu(menu.id, data),
      subFeatures: menu.submenus.map((sub) => {
        const subMeta = SUBMENU_DETAILS[sub.id];
        return {
          id: sub.id,
          label: sub.label,
          description:
            subMeta?.description ||
            `Submenu ${sub.label} di bawah modul ${menu.label} untuk pengelolaan data langsung.`,
          howItWorks:
            subMeta?.howItWorks ||
            `Kelola, saring, dan perbarui data ${sub.label} langsung dengan umpan balik penyimpanan otomatis.`,
          iconKey: subMeta?.iconKey || iconKey,
          menuId: menu.id,
          submenuId: sub.id,
        };
      }),
      workflows:
        narrative?.workflows ||
        menu.submenus.slice(0, 3).map((sub) => ({
          title: `Kelola ${sub.label}`,
          detail: `Buka submenu ${sub.label} pada menu ${menu.label} untuk menambah, mengubah, atau meninjau catatan secara real-time.`,
          iconKey,
        })),
      photos: pickPhotosForMenu(menu.id),
      isAutoDiscovered: !isKnown,
    };
  });

  const featureChapterNumber = String(MENU_STRUCTURE.length + 3).padStart(2, '0');
  const roleChapterNumber = String(MENU_STRUCTURE.length + 4).padStart(2, '0');

  const chapters: GuideChapter[] = [
    {
      id: 'sampul',
      numberLabel: '01',
      category: 'Pembuka',
      iconKey: 'book-open',
      visualKind: 'cover',
      title: `Mengenal ${appName} — ${gugusDepan}`,
      subtitle: 'Sistem Informasi Manajemen Organisasi, Keanggotaan & Kegiatan Gerakan Pramuka Terpadu',
      summary:
        'Buku panduan hidup ini disusun secara otomatis dari struktur fitur dan basis data aktif WebApp. Setiap kali menu, portal, atau fitur baru ditambahkan ke aplikasi, daftar isi, metrik langsung, dan panduan alur kerja di buku ini ikut terbarui tanpa penyuntingan manual.',
      howItWorksIntro:
        'Seluruh halaman WebApp berjalan di atas satu sumber data Cloud Firestore. Admin Utama mengatur master data, Pengurus Organisasi menjalankan operasional satuan, Anggota mengakses layanan mandiri, dan masyarakat melihat berita terbuka.',
      keyHighlights: [
        'Terdiri dari Portal Admin, Aplikasi Anggota, Aplikasi Organisasi, Website Publik, dan Cek QR dalam satu ekosistem.',
        'Daftar bab, metrik real-time, dan galeri foto dokumentasi buku ini tersinkron otomatis dari aplikasi.',
        'Siap digunakan untuk sosialisasi ke Kwartir, Kamabigus, Pembina, dan Dewan Ambalan lewat Mode Presentasi.',
      ],
      audience: 'Pimpinan Kwartir, Pembina, Pengurus, Organisasi & Anggota',
      metrics: [
        { label: 'Modul Utama Aktif', value: MENU_STRUCTURE.length },
        { label: 'Total Halaman / Submenu', value: totalSubmenus },
        { label: 'Portal Terintegrasi', value: 5 },
        { label: 'Total Entri Database', value: totalRecords },
      ],
      workflows: [
        {
          title: 'Satu Basis Data Cloud Real-Time',
          detail:
            'Seluruh perubahan di Portal Admin, Aplikasi Organisasi, dan Aplikasi Anggota tersinkron langsung ke Cloud Firestore dan tercatat di riwayat audit.',
          iconKey: 'layers',
        },
        {
          title: 'Akses Multi-Perangkat & PWA Siap Pasang',
          detail:
            'Mendukung tampilan desktop, tablet, dan ponsel sebagai Progressive Web App (PWA) lengkap dengan notifikasi push Service Worker.',
          iconKey: 'smartphone',
        },
        {
          title: 'Presentasi Beranimasi & Cetak PDF',
          detail:
            'Jalankan Mode Presentasi Layar Penuh dengan animasi transisi dan putar otomatis (Auto-Play) atau cetak seluruh bab sebagai dokumen PDF.',
          iconKey: 'printer',
        },
      ],
      photos: defaultShowcasePhotos,
    },
    {
      id: 'ekosistem-portal',
      numberLabel: '02',
      category: 'Ekosistem',
      iconKey: 'globe',
      visualKind: 'ecosystem',
      title: 'Peta Ekosistem: 4 Portal & Website Publik',
      subtitle: 'Gerbang akses terpisah sesuai peran pengguna — dari masyarakat umum hingga Admin Utama',
      summary:
        'WebApp dirancang dalam lima antarmuka terhubung agar setiap pihak cukup melihat menu yang relevan, dengan tetap menjaga keamanan data internal organisasi.',
      howItWorksIntro:
        'Setiap portal memakai parameter URL khusus di domain yang sama (?app=anggota, ?app=organisasi, ?website=1, ?form=anggota, ?verif=...) sehingga pengelolaan tetap terpusat di satu aplikasi.',
      keyHighlights: [
        'Portal Admin & Pengelola menjadi pusat kendali dan verifikasi semua pengajuan dari portal luar.',
        'Aplikasi Anggota & Aplikasi Organisasi berjalan nyaman di ponsel seperti aplikasi native (PWA).',
        'Website Publik & Cek QR (?verif=) terbuka untuk masyarakat umum dan instansi tanpa wajib login.',
      ],
      audience: 'Seluruh Ekosistem Pengguna',
      portalLinks: [
        {
          label: 'Portal Admin Utama & Pengelola',
          url: `${origin}/`,
          audience: 'Admin Utama & Staf Pengelola',
          summary:
            'Kendali penuh atas seluruh modul manajemen, hak akses RBAC, log audit, cadangan data, dan pelaporan PDF resmi.',
          iconKey: 'shield-check',
        },
        {
          label: 'Aplikasi Anggota (PWA Mobile)',
          url: `${origin}/?app=anggota`,
          audience: 'Anggota Pramuka Terdaftar',
          summary:
            'KTA Digital ber-QR, pendaftaran agenda terbuka, tiket presensi multi-sesi, sertifikat PNG ber-QR, progres SKU digital, tagihan iuran, dan papan peringkat.',
          iconKey: 'smartphone',
        },
        {
          label: 'Aplikasi Organisasi / Ambalan (PWA)',
          url: `${origin}/?app=organisasi`,
          audience: 'Pengurus Ambalan / Racana / Saka',
          summary:
            'Kelola anggota satuan, buat agenda internal organisasi, Rencana Kegiatan 1 tahun beserta reservasi inventaris, uji butir SKU, buku tamu, dan pemindai QR.',
          iconKey: 'building-2',
        },
        {
          label: 'Website Publik Mandiri',
          url: buildPublicWebsiteUrl(data.pengaturanAgenda.publicFormBaseUrl),
          audience: 'Masyarakat Umum, Orang Tua & Tamu',
          summary:
            'Portal informasi publik tanpa login berisi berita kegiatan, profil gugus depan, daftar organisasi, agenda terbuka, publikasi resmi, dan pendaftaran anggota baru.',
          iconKey: 'globe',
        },
        {
          label: 'Formulir Pendaftaran Anggota & Cek QR',
          url: buildPublicMemberFormUrl(data.pengaturanAgenda.publicFormBaseUrl),
          audience: 'Calon Anggota & Pihak Eksternal',
          summary:
            'Formulir pendaftaran anggota mandiri serta portal validasi keaslian sertifikat, piagam, surat resmi, dan KTA lewat pemindaian QR (?verif=).',
          iconKey: 'qr-code',
        },
      ],
      photos: defaultShowcasePhotos,
    },
    ...dynamicModuleChapters,
    {
      id: 'fitur-terpadu',
      numberLabel: featureChapterNumber,
      category: 'Fitur Terpadu',
      iconKey: 'layers',
      visualKind: 'fitur-terpadu',
      title: 'Arsitektur Fitur Unggulan & Cara Kerja Lintas Portal',
      subtitle: 'Mekanisme cerdas yang mengotomatiskan validasi poin, keamanan data, inventaris, dan presensi',
      summary:
        'Selain modul CRUD standar, sistem dibekali mekanisme cerdas lintas portal yang menjaga akurasi poin, mencegah bentrok aset, mempermudah administrasi, dan melindungi data sensitif.',
      howItWorksIntro:
        'Setiap fitur terpadu bekerja otomatis dengan aturan validasi di latar belakang: mulai dari penyaringan visibilitas agenda, pengecekan bukti foto/medsos anti-farming poin, hingga pendeteksian bentrok tanggal inventaris.',
      keyHighlights: [
        'Pengawasan otomatis mencegah kecurangan poin (farming) dan penyalahgunaan data agenda internal.',
        'Semua dokumen resmi (KTA, Surat, Piagam Diklat) terhubung langsung ke pemindai verifikasi QR publik.',
        'Seluruh tindakan penting dicatat ke Log Audit yang tidak bisa dihapus maupun dimanipulasi.',
      ],
      audience: 'Admin, Pembina & Pengurus Organisasi',
      metrics: [
        { label: 'Agenda Aktif & Terjadwal', value: data.agenda.length },
        { label: 'Rencana Organisasi', value: data.rencanaKegiatan?.length ?? 0 },
        { label: 'Log Audit Tercatat', value: data.auditLogs?.length ?? 0 },
      ],
      subFeatures: [
        {
          id: 'visibilitas-agenda',
          label: 'Visibilitas Agenda 3-Tingkat',
          description:
            'Menentukan siapa saja yang berhak melihat suatu agenda agar kegiatan internal satuan tidak bocor ke pihak luar.',
          howItWorks:
            'Publik (semua portal & website), Khusus Anggota (sembunyi di website), atau Internal Organisasi (hanya satuan terkait & Admin).',
          iconKey: 'lock',
        },
        {
          id: 'rencana-anti-farming',
          label: 'Rencana Kegiatan 1 Tahun & Anti-Farming Poin',
          description:
            'Organisasi merancang program tahunan dan menyinkronkan kegiatan partisipasi langsung ke agenda dashboard.',
          howItWorks:
            'Poin hanya cair setelah bukti pelaksanaan asli (tanggal nyata, hadir, laporan >=20 huruf, link Instagram/FB/TikTok) diverifikasi Admin.',
          iconKey: 'shield-check',
        },
        {
          id: 'sku-berjenjang',
          label: 'Pengujian SKU/SKK Digital Berjenjang',
          description:
            'Pengujian syarat kecakapan dilakukan per butir oleh Pembina/Organisasi sampai pelantikan tingkat berikutnya.',
          howItWorks:
            'Klik Luluskan atau Perbaikan + catatan pada tiap butir SKU; saat 100%, tombol Lantik menaikkan tingkat di profil anggota.',
          iconKey: 'medal',
        },
        {
          id: 'qr-verifikasi',
          label: 'Validasi Keaslian QR & Cetak Laporan Resmi',
          description:
            'Memberikan jaminan keaslian dokumen kepegawaian, surat resmi, piagam diklat, dan kartu anggota.',
          howItWorks:
            'QR membuka rute ?verif= untuk mengecek nomor asli di database, sedangkan laporan A4 dapat dicetak PDF kapan saja.',
          iconKey: 'qr-code',
        },
        {
          id: 'presensi-multi-sesi',
          label: 'Presensi Multi-Sesi & Buku Tamu Pembina',
          description:
            'Mendukung kegiatan multi-hari seperti PERSAMI agar presensi upacara, materi, dan api unggun terpisah rapi.',
          howItWorks:
            'Panitia memilih sesi aktif sebelum memindai QR peserta; Pembina & tamu undangan dicatat khusus melalui Buku Tamu.',
          iconKey: 'calendar-days',
        },
        {
          id: 'booking-inventaris-push',
          label: 'Reservasi Inventaris Anti-Bentrok & Push Notif',
          description:
            'Mengamankan ketersediaan alat sanggar sekaligus memastikan pengingat kegiatan sampai ke ponsel anggota.',
          howItWorks:
            'Booking alat memeriksa stok tersisa pada tanggal tumpang-tindih; Push H-1 disiarkan otomatis lewat Service Worker.',
          iconKey: 'bell',
        },
      ],
      workflows: [
        {
          title: 'Log Audit Append-Only',
          detail:
            'Setiap aksi tambah, ubah, hapus, verifikasi, presensi, dan cadangan mencatat aktor, peran, entitas, dan waktu yang tidak dapat diubah atau dihapus.',
          iconKey: 'shield-check',
        },
        {
          title: 'Redaksi Otomatis Surat Rahasia',
          detail:
            'Ketika dokumen dengan sifat Rahasia dicek melalui verifikasi QR publik, nomor dan status keasliannya tetap sah namun perihal dan pengirim disamarkan.',
          iconKey: 'lock',
        },
      ],
      photos: defaultShowcasePhotos,
    },
    {
      id: 'matriks-peran',
      numberLabel: roleChapterNumber,
      category: 'Peran & Akses',
      iconKey: 'shield-check',
      visualKind: 'peran',
      title: 'Matriks Peran & Pembagian Wewenang',
      subtitle: 'Kontrol akses berbasis peran (RBAC) antar Admin Utama, Pengelola Terbatas, Organisasi, dan Anggota',
      summary:
        'Sistem menerapkan kontrol akses berbasis peran (RBAC) sehingga tiap pengelola hanya dapat membuka menu yang diizinkan serta izin Tambah/Ubah/Hapus dapat disesuaikan per akun.',
      howItWorksIntro:
        'Admin Utama mengatur akun pengelola di tab Akses & Pengguna. Saat pengelola masuk, sidebar otomatis hanya menampilkan menu yang diizinkan, dan tombol Tambah/Edit/Hapus mengikuti izin CRUD miliknya.',
      keyHighlights: [
        'Memisahkan kendali strategis (Admin Utama) dari staf operasional (Administrasi, Keuangan, Pengelola Data).',
        'Setiap pengelola terbatas tidak bisa mengakses tab Pengaturan Sistem maupun mereset database.',
        'Akun Organisasi dan Anggota memiliki portal PWA masing-masing yang terisolasi dari panel admin.',
      ],
      audience: 'Admin Utama & Tim Pengelola',
      roleMatrix: [
        ...(Object.keys(ACCOUNT_TYPE_LABELS) as AccountType[]).map((roleKey) => {
          const defaultMenus = DEFAULT_MENUS_BY_ROLE[roleKey] || [];
          const menuLabels = defaultMenus
            .map((id) => MANAGED_MENU_OPTIONS.find((m) => m.id === id)?.label.replace(/^Menu\s+/, '') || id)
            .join(', ');
          const capabilityMap: Record<AccountType, string> = {
            admin_utama:
              'Akses penuh ke seluruh modul termasuk Dashboard, Pengaturan, Kelola User, cadangan/reset data, log audit, dan pratinjau portal.',
            pengelola_administrasi:
              'Mengelola persuratan, proposal/LPJ, notulensi rapat, keanggotaan, pengembangan, dan agenda sesuai izin Tambah/Ubah/Hapus akun.',
            pengelola_keuangan:
              'Mengelola arus kas organisasi, iuran anggota, anggaran kegiatan, aset sanggar, serta mencetak laporan PDF keuangan.',
            pengelola_data:
              'Memperbarui data organisasi, anggota, diklat, dan agenda kegiatan sesuai daftar modul dan izin CRUD yang ditetapkan Admin Utama.',
          };
          return {
            role: ACCOUNT_TYPE_LABELS[roleKey],
            scope:
              roleKey === 'admin_utama'
                ? `Seluruh ${MENU_STRUCTURE.length} Modul & Pengaturan Sistem`
                : menuLabels || 'Menu Sesuai Penugasan Admin',
            capabilities:
              capabilityMap[roleKey] ||
              'Akses operasional terbatas sesuai menu dan hak Create/Edit/Delete yang ditetapkan Admin Utama.',
          };
        }),
        {
          role: 'Akun Organisasi & Anggota (Portal PWA)',
          scope: 'Aplikasi Organisasi / Aplikasi Anggota',
          capabilities:
            'Organisasi mengelola anggota unit, agenda internal, dan rencana kerja 1 tahun; Anggota mengakses KTA QR, agenda, progres SKU, iuran, dan berita.',
        },
      ],
      photos: defaultShowcasePhotos,
    },
  ];

  const todayFormatted = (() => {
    try {
      return new Intl.DateTimeFormat('id-ID', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      }).format(new Date());
    } catch {
      return new Date().toISOString().split('T')[0];
    }
  })();

  return {
    title: `Buku Panduan Resmi ${appName}`,
    gugusDepan,
    totalChapters: chapters.length,
    totalMenuModules: MENU_STRUCTURE.length,
    totalSubmenus,
    totalRecords,
    generatedDateLabel: todayFormatted,
    galleryPhotos,
    chapters,
  };
}
