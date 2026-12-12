import { FirebaseApp, getApp, getApps, initializeApp } from 'firebase/app';
import { Database, getDatabase } from 'firebase/database';

const DEFAULT_FIREBASE_CONFIG = {
  apiKey: 'AIzaSyBKeuROJRlfJgcjpI-aBAEQnwZ__kZFvDM',
  authDomain: 'studyble-app.firebaseapp.com',
  databaseURL:
    'https://studyble-app-default-rtdb.europe-west1.firebasedatabase.app',
  projectId: 'studyble-app',
  storageBucket: 'studyble-app.firebasestorage.app',
  messagingSenderId: '301568070446',
  appId: '1:301568070446:web:17e5b2bed8d098bdd6e0bf',
} as const;

const FIREBASE_CONFIG = {
  apiKey:
    process.env.EXPO_PUBLIC_FIREBASE_API_KEY?.trim() ||
    DEFAULT_FIREBASE_CONFIG.apiKey,
  authDomain:
    process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN?.trim() ||
    DEFAULT_FIREBASE_CONFIG.authDomain,
  databaseURL:
    process.env.EXPO_PUBLIC_FIREBASE_DATABASE_URL?.trim() ||
    DEFAULT_FIREBASE_CONFIG.databaseURL,
  projectId:
    process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID?.trim() ||
    DEFAULT_FIREBASE_CONFIG.projectId,
  storageBucket:
    process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET?.trim() ||
    DEFAULT_FIREBASE_CONFIG.storageBucket,
  messagingSenderId:
    process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID?.trim() ||
    DEFAULT_FIREBASE_CONFIG.messagingSenderId,
  appId:
    process.env.EXPO_PUBLIC_FIREBASE_APP_ID?.trim() ||
    DEFAULT_FIREBASE_CONFIG.appId,
};

let cachedApp: FirebaseApp | null = null;
let cachedDb: Database | null = null;

export function isFirebaseConfigured(): boolean {
  return Boolean(
    FIREBASE_CONFIG.apiKey &&
      FIREBASE_CONFIG.projectId &&
      FIREBASE_CONFIG.databaseURL &&
      !FIREBASE_CONFIG.apiKey.startsWith('YOUR_') &&
      !FIREBASE_CONFIG.databaseURL.includes('YOUR_PROJECT_ID')
  );
}

export function getFirebaseApp(): FirebaseApp | null {
  if (!isFirebaseConfigured()) {
    return null;
  }
  if (cachedApp) {
    return cachedApp;
  }
  cachedApp =
    getApps().length > 0 ? getApp() : initializeApp(FIREBASE_CONFIG);
  return cachedApp;
}

export function getRealtimeDb(): Database | null {
  if (!isFirebaseConfigured()) {
    return null;
  }
  if (cachedDb) {
    return cachedDb;
  }
  const app = getFirebaseApp();
  if (!app) {
    return null;
  }
  cachedDb = getDatabase(app, FIREBASE_CONFIG.databaseURL);
  return cachedDb;
}
