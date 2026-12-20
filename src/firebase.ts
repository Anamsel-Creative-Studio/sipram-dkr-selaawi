import { getApp, getApps, initializeApp, type FirebaseOptions } from 'firebase/app';
import { getAnalytics, isSupported, type Analytics } from 'firebase/analytics';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';

interface AppletFirebaseConfig extends FirebaseOptions {
  firestoreDatabaseId?: string;
}

const readEnv = (value: unknown): string =>
  typeof value === 'string' ? value.trim() : '';

const envConfig = {
  apiKey: readEnv(import.meta.env.VITE_FIREBASE_API_KEY),
  authDomain: readEnv(import.meta.env.VITE_FIREBASE_AUTH_DOMAIN),
  projectId: readEnv(import.meta.env.VITE_FIREBASE_PROJECT_ID),
  storageBucket: readEnv(import.meta.env.VITE_FIREBASE_STORAGE_BUCKET),
  messagingSenderId: readEnv(import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID),
  appId: readEnv(import.meta.env.VITE_FIREBASE_APP_ID),
  measurementId: readEnv(import.meta.env.VITE_FIREBASE_MEASUREMENT_ID),
};
const envDatabaseId = readEnv(import.meta.env.VITE_FIREBASE_DATABASE_ID);

// Fallback ke firebase-applet-config.json hanya dipakai jika VITE_FIREBASE_API_KEY kosong
const appletConfigModules = import.meta.glob<AppletFirebaseConfig>(
  '/firebase-applet-config.json',
  { eager: true, import: 'default' }
);
const localAppletConfig = envConfig.apiKey
  ? undefined
  : Object.values(appletConfigModules)[0];

export const firebaseConfig: FirebaseOptions = {
  apiKey: envConfig.apiKey || readEnv(localAppletConfig?.apiKey),
  authDomain: envConfig.authDomain || readEnv(localAppletConfig?.authDomain),
  projectId: envConfig.projectId || readEnv(localAppletConfig?.projectId),
  storageBucket: envConfig.storageBucket || readEnv(localAppletConfig?.storageBucket),
  messagingSenderId:
    envConfig.messagingSenderId || readEnv(localAppletConfig?.messagingSenderId),
  appId: envConfig.appId || readEnv(localAppletConfig?.appId),
  ...(envConfig.measurementId || readEnv(localAppletConfig?.measurementId)
    ? {
        measurementId:
          envConfig.measurementId || readEnv(localAppletConfig?.measurementId),
      }
    : {}),
};

export const isFirebaseConfigured = Boolean(
  readEnv(firebaseConfig.apiKey) && readEnv(firebaseConfig.projectId)
);

const resolvedDatabaseId = envConfig.apiKey
  ? envDatabaseId
  : readEnv(localAppletConfig?.firestoreDatabaseId);

export const ALLOWED_UIDS = [
  readEnv(import.meta.env.VITE_UID_ORANG_1),
  readEnv(import.meta.env.VITE_UID_ORANG_2),
].filter((uid) => Boolean(uid) && uid !== 'UID_ORANG_1' && uid !== 'UID_ORANG_2');

export const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);

export let analytics: Analytics | null = null;
export const analyticsReady: Promise<Analytics | null> =
  typeof window !== 'undefined' && Boolean(readEnv(firebaseConfig.measurementId))
    ? isSupported()
        .then((supported) => {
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
