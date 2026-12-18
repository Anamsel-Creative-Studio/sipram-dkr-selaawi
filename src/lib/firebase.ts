import { getApp, getApps, initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import { Firestore, getFirestore, initializeFirestore } from 'firebase/firestore';

export const firebaseConfig = {
  apiKey: 'AIzaSyA7yI5mmFaYEYrbBD2IOpwSy7iKGQ4vWiw',
  authDomain: 'gen-lang-client-0372098692.firebaseapp.com',
  projectId: 'gen-lang-client-0372098692',
  storageBucket: 'gen-lang-client-0372098692.firebasestorage.app',
  messagingSenderId: '767206763876',
  appId: '1:767206763876:web:550816f8900a315b865e71',
  measurementId: '',
};

const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);

let firestoreInstance: Firestore;
try {
  firestoreInstance = initializeFirestore(app, {
    ignoreUndefinedProperties: true,
  });
} catch {
  firestoreInstance = getFirestore(app);
}

export const db = firestoreInstance;
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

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
