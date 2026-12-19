export { auth, db, googleProvider, firebaseConfig, ALLOWED_UIDS } from '../firebase';

export const FIRESTORE_COLLECTIONS = {
  pengurus: 'pengurus',
  pembina: 'pembina',
  organisasi: 'organisasi',
  pasbaraAngkatan: 'pasbaraAngkatan',
  anggota: 'anggota',
  partisipanKarier: 'partisipanKarier',
  diklat: 'diklat',
  inventaris: 'inventaris',
  kategoriInventaris: 'kategoriInventaris',
  peminjamanInventaris: 'peminjamanInventaris',
  agenda: 'agenda',
  pesertaAgenda: 'pesertaAgenda',
  berita: 'berita',
  memberAccounts: 'memberAccounts',
  suratMenyurat: 'suratMenyurat',
  dokumenKegiatan: 'dokumenKegiatan',
  notulensiRapat: 'notulensiRapat',
  iuranAnggota: 'iuranAnggota',
  anggaranKegiatan: 'anggaranKegiatan',
  transaksiKeuangan: 'transaksiKeuangan',
  pengaturan: 'pengaturan',
} as const;

export const DATA_COLLECTION_KEYS = [
  'pengurus',
  'pembina',
  'organisasi',
  'pasbaraAngkatan',
  'anggota',
  'partisipanKarier',
  'diklat',
  'inventaris',
  'kategoriInventaris',
  'peminjamanInventaris',
  'agenda',
  'pesertaAgenda',
  'berita',
  'suratMenyurat',
  'dokumenKegiatan',
  'notulensiRapat',
  'iuranAnggota',
  'anggaranKegiatan',
  'transaksiKeuangan',
] as const;

export type DataCollectionKey = (typeof DATA_COLLECTION_KEYS)[number];
