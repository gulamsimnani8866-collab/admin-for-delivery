import { initializeApp, getApps, getApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getDatabase } from 'firebase/database';

export const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || "AIzaSyAgaNERpbmajCclrr5wKfBil02nBS5L1mQ",
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || "delivery-report-admin.firebaseapp.com",
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || "delivery-report-admin",
  databaseURL: import.meta.env.VITE_FIREBASE_DATABASE_URL || "https://delivery-report-admin-default-rtdb.firebaseio.com",
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || "delivery-report-admin.firebasestorage.app",
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || "438736861562",
  appId: import.meta.env.VITE_FIREBASE_APP_ID || "1:438736861562:web:2ebdd49167018974dafec3",
  measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID || "G-H492ZWDCBH"
};

// Initialize Primary Firebase App
export const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApp();
export const auth = getAuth(app);
export const db = getDatabase(app);

// Secondary Firebase App for Admin to register new users without ending active Admin Auth Session
const SECONDARY_APP_NAME = 'SecondaryUserCreationApp';
export const secondaryApp = getApps().find(a => a.name === SECONDARY_APP_NAME) || initializeApp(firebaseConfig, SECONDARY_APP_NAME);
export const secondaryAuth = getAuth(secondaryApp);
