import { deleteDoc, doc, getDoc, setDoc } from 'firebase/firestore';
import { db, FIRESTORE_COLLECTIONS } from '../lib/firebase';
import { MemberAccountProfile } from '../types/sipramuka';
import { sanitizeFirestoreValue } from './firestoreSync';

export async function fetchMemberAccount(uid: string): Promise<MemberAccountProfile | null> {
  const snap = await getDoc(doc(db, FIRESTORE_COLLECTIONS.memberAccounts, uid));
  if (!snap.exists()) return null;
  return snap.data() as MemberAccountProfile;
}

export async function saveMemberAccount(profile: MemberAccountProfile): Promise<void> {
  await setDoc(
    doc(db, FIRESTORE_COLLECTIONS.memberAccounts, profile.uid),
    sanitizeFirestoreValue(profile as unknown as Record<string, unknown>),
    { merge: true }
  );
}

export async function deleteMemberAccount(uid: string): Promise<void> {
  await deleteDoc(doc(db, FIRESTORE_COLLECTIONS.memberAccounts, uid));
}

export function mapFirebaseAuthError(err: unknown): string {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code || '')
      : '';
  const message = err instanceof Error ? err.message : '';

  if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
    return 'Proses masuk Google dibatalkan sebelum selesai.';
  }
  if (code === 'auth/popup-blocked') {
    return 'Pop-up Google diblokir oleh browser. Izinkan pop-up untuk situs ini lalu coba lagi.';
  }
  if (code === 'auth/operation-not-allowed') {
    return 'Provider Google Sign-In belum diaktifkan di Firebase Console (Authentication -> Sign-in method -> Google).';
  }
  if (code === 'auth/unauthorized-domain') {
    const host = typeof window !== 'undefined' ? window.location.hostname : 'domain ini';
    return `Domain "${host}" belum terdaftar di Authorized Domains pada Firebase Authentication Console.`;
  }
  if (code === 'auth/network-request-failed') {
    return 'Koneksi internet bermasalah saat menghubungi Google. Periksa jaringan Anda lalu coba lagi.';
  }
  if (code === 'auth/account-exists-with-different-credential') {
    return 'Email ini sudah terdaftar menggunakan metode masuk lain.';
  }
  return message || 'Gagal melakukan autentikasi Google. Silakan coba lagi.';
}
