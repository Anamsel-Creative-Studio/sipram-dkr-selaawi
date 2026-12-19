import { getApp, getApps, initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';

export const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || 'AIzaSyDUoiEyu8GS3oOrPUB4SXE_Lg0Td5Z9jeY',
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || 'sipram-dkr-selaawi.firebaseapp.com',
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || 'sipram-dkr-selaawi',
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || 'sipram-dkr-selaawi.firebasestorage.app',
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '274735944265',
  appId: import.meta.env.VITE_FIREBASE_APP_ID || '1:274735944265:web:21e2a9e3a434f704162598',
  measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID || 'G-4QVZH34ER0',
};

export const ALLOWED_UIDS = [
  import.meta.env.VITE_UID_ORANG_1 || 'UID_ORANG_1',
  import.meta.env.VITE_UID_ORANG_2 || 'UID_ORANG_2',
];

const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);

export const db = getFirestore(app);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });
