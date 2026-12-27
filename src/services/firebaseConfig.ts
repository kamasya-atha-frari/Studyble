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

function isPlaceholderValue(value: string): boolean {
  const upper = value.toUpperCase();
  return (
    upper.startsWith('YOUR_') ||
    upper.includes('YOUR_PROJECT_ID') ||
    upper.includes('YOUR_API_KEY') ||
    upper.includes('YOUR_APP_ID') ||
    upper.includes('YOUR_MESSAGING_SENDER_ID')
  );
}

function resolveEnvValue(
  rawValue: string | undefined,
  fallback: string
): string {
  const trimmed = (rawValue ?? '').trim().replace(/^['"]|['"]$/g, '');
  if (!trimmed || isPlaceholderValue(trimmed)) {
    return fallback;
  }
  return trimmed;
}

// Static process.env.EXPO_PUBLIC_* reads so Expo/Metro inlines every key at bundle time
const RAW_ENV = {
  EXPO_PUBLIC_FIREBASE_API_KEY: process.env.EXPO_PUBLIC_FIREBASE_API_KEY,
  EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN:
    process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN,
  EXPO_PUBLIC_FIREBASE_DATABASE_URL:
    process.env.EXPO_PUBLIC_FIREBASE_DATABASE_URL,
  EXPO_PUBLIC_FIREBASE_PROJECT_ID: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID,
  EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET:
    process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET,
  EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID:
    process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  EXPO_PUBLIC_FIREBASE_APP_ID: process.env.EXPO_PUBLIC_FIREBASE_APP_ID,
};

const FIREBASE_CONFIG = {
  apiKey: resolveEnvValue(
    RAW_ENV.EXPO_PUBLIC_FIREBASE_API_KEY,
    DEFAULT_FIREBASE_CONFIG.apiKey
  ),
  authDomain: resolveEnvValue(
    RAW_ENV.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN,
    DEFAULT_FIREBASE_CONFIG.authDomain
  ),
  databaseURL: resolveEnvValue(
    RAW_ENV.EXPO_PUBLIC_FIREBASE_DATABASE_URL,
    DEFAULT_FIREBASE_CONFIG.databaseURL
  ),
  projectId: resolveEnvValue(
    RAW_ENV.EXPO_PUBLIC_FIREBASE_PROJECT_ID,
    DEFAULT_FIREBASE_CONFIG.projectId
  ),
  storageBucket: resolveEnvValue(
    RAW_ENV.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET,
    DEFAULT_FIREBASE_CONFIG.storageBucket
  ),
  messagingSenderId: resolveEnvValue(
    RAW_ENV.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
    DEFAULT_FIREBASE_CONFIG.messagingSenderId
  ),
  appId: resolveEnvValue(
    RAW_ENV.EXPO_PUBLIC_FIREBASE_APP_ID,
    DEFAULT_FIREBASE_CONFIG.appId
  ),
};

let cachedApp: FirebaseApp | null = null;
let cachedDb: Database | null = null;
let hasLoggedConfigWarning = false;

export function getMissingFirebaseEnvKeys(): string[] {
  const missing: string[] = [];
  if (!FIREBASE_CONFIG.apiKey || isPlaceholderValue(FIREBASE_CONFIG.apiKey)) {
    missing.push('EXPO_PUBLIC_FIREBASE_API_KEY');
  }
  if (
    !FIREBASE_CONFIG.projectId ||
    isPlaceholderValue(FIREBASE_CONFIG.projectId)
  ) {
    missing.push('EXPO_PUBLIC_FIREBASE_PROJECT_ID');
  }
  if (
    !FIREBASE_CONFIG.databaseURL ||
    isPlaceholderValue(FIREBASE_CONFIG.databaseURL)
  ) {
    missing.push('EXPO_PUBLIC_FIREBASE_DATABASE_URL');
  }
  return missing;
}

export function isFirebaseConfigured(): boolean {
  const missing = getMissingFirebaseEnvKeys();
  if (missing.length > 0 && !hasLoggedConfigWarning) {
    hasLoggedConfigWarning = true;
    console.warn(
      `[Firebase] Missing or placeholder config keys: ${missing.join(', ')}`
    );
  }
  return missing.length === 0;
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
