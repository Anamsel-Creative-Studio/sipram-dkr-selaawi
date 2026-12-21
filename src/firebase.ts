import { getApp, getApps, initializeApp, type FirebaseOptions } from 'firebase/app';
import type { Analytics } from 'firebase/analytics';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import appletConfig from '../firebase-applet-config.json';

const readEnv = (value: unknown): string =>
  typeof value === 'string' ? value.trim() : '';

const measurementId =
  readEnv(import.meta.env.VITE_FIREBASE_MEASUREMENT_ID) ||
  readEnv(appletConfig.measurementId);

export const firebaseConfig: FirebaseOptions = {
  apiKey:
    readEnv(import.meta.env.VITE_FIREBASE_API_KEY) || readEnv(appletConfig.apiKey),
  authDomain:
    readEnv(import.meta.env.VITE_FIREBASE_AUTH_DOMAIN) || readEnv(appletConfig.authDomain),
  projectId:
    readEnv(import.meta.env.VITE_FIREBASE_PROJECT_ID) || readEnv(appletConfig.projectId),
  storageBucket:
    readEnv(import.meta.env.VITE_FIREBASE_STORAGE_BUCKET) ||
    readEnv(appletConfig.storageBucket),
  messagingSenderId:
    readEnv(import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID) ||
    readEnv(appletConfig.messagingSenderId),
  appId: readEnv(import.meta.env.VITE_FIREBASE_APP_ID) || readEnv(appletConfig.appId),
  ...(measurementId ? { measurementId } : {}),
};

export const isFirebaseConfigured = Boolean(
  readEnv(firebaseConfig.apiKey) && readEnv(firebaseConfig.projectId)
);

const hasEnvFirebaseKey = Boolean(readEnv(import.meta.env.VITE_FIREBASE_API_KEY));
const envDatabaseId = readEnv(import.meta.env.VITE_FIREBASE_DATABASE_ID);
const resolvedDatabaseId = hasEnvFirebaseKey
  ? envDatabaseId ||
    (readEnv(firebaseConfig.projectId) === readEnv(appletConfig.projectId)
      ? readEnv(appletConfig.firestoreDatabaseId)
      : '')
  : envDatabaseId || readEnv(appletConfig.firestoreDatabaseId);

export const ALLOWED_UIDS = [
  readEnv(import.meta.env.VITE_UID_ORANG_1),
  readEnv(import.meta.env.VITE_UID_ORANG_2),
].filter((uid) => Boolean(uid) && uid !== 'UID_ORANG_1' && uid !== 'UID_ORANG_2');

export const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);

export let analytics: Analytics | null = null;
export const analyticsReady: Promise<Analytics | null> =
  typeof window !== 'undefined' && Boolean(readEnv(firebaseConfig.measurementId))
    ? import('firebase/analytics')
        .then(async ({ getAnalytics, isSupported }) => {
          const supported = await isSupported();
          if (!supported) return null;
          analytics = getAnalytics(app);
          return analytics;
        })
        .catch(() => null)
    : Promise.resolve(null);

export const db = resolvedDatabaseId
  ? getFirestore(app, resolvedDatabaseId)
  : getFirestore(app);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });
