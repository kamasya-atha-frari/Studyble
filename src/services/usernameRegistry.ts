import {
  get,
  ref,
  runTransaction,
  serverTimestamp,
  update,
} from 'firebase/database';
import { StudyProfileState } from '../types/studyble';
import { getRealtimeDb, isFirebaseConfigured } from './firebaseConfig';

const USERNAMES_ROOT_PATH = 'usernames';
const INVALID_RTDB_KEY_REGEX = /[.#$\[\]\/]/;

export const USERNAME_TAKEN_ERROR =
  'Username is already taken. Please choose another username.';

export interface RemoteUsernameRecord {
  username: string;
  normalizedUsername: string;
  deviceUserId: string;
  major: string;
  courses: string[];
  interests: string[];
  goal: string;
  points: number;
  completedSessions: number;
  completedFocusMinutes: number;
  defaultFocusMinutes: number;
  privateChatEnabled: boolean;
  privateChatMotif: string;
  specialistBadges: string[];
  createdAtMs: number;
  updatedAtMs: number;
  lastActiveMs: number;
}

export function normalizeRegistryUsername(username: string): string {
  return username.trim().toLowerCase();
}

export function validateUsernameFormat(username: string): string | null {
  const trimmed = username.trim();
  if (!trimmed) {
    return 'Please enter a username to continue.';
  }
  if (trimmed.length < 2) {
    return 'Username must be at least 2 characters long.';
  }
  if (trimmed.length > 32) {
    return 'Username must be 32 characters or fewer.';
  }
  if (INVALID_RTDB_KEY_REGEX.test(trimmed)) {
    return 'Username cannot contain . # $ [ ] or / characters.';
  }
  return null;
}

function formatRegistryError(err: unknown, path: string): string {
  const raw =
    err instanceof Error
      ? err.message
      : typeof err === 'string'
      ? err
      : 'Firebase username registry request failed.';
  if (
    raw.toLowerCase().includes('permission_denied') ||
    raw.toLowerCase().includes('permission denied')
  ) {
    return `PERMISSION_DENIED on ${path} — publish database.rules.json in Firebase Console → Realtime Database → Rules.`;
  }
  return raw;
}

function sanitizeStringArray(values: unknown): string[] {
  const list = Array.isArray(values)
    ? values
    : values && typeof values === 'object'
    ? Object.values(values as Record<string, unknown>)
    : [];
  const seen = new Set<string>();
  const clean: string[] = [];
  for (const item of list) {
    if (typeof item !== 'string') continue;
    const trimmed = item.trim();
    if (!trimmed) continue;
    const key = trimmed.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    clean.push(trimmed);
  }
  return clean;
}

function parseRemoteUsernameRecord(
  raw: unknown,
  normalizedKey: string
): RemoteUsernameRecord | null {
  if (!raw || typeof raw !== 'object') return null;
  const rec = raw as Record<string, unknown>;
  const username =
    typeof rec.username === 'string' && rec.username.trim().length > 0
      ? rec.username.trim()
      : '';
  if (!username) return null;

  const createdAtMs =
    typeof rec.createdAtMs === 'number' && Number.isFinite(rec.createdAtMs)
      ? rec.createdAtMs
      : Date.now();
  const updatedAtMs =
    typeof rec.updatedAtMs === 'number' && Number.isFinite(rec.updatedAtMs)
      ? rec.updatedAtMs
      : createdAtMs;
  const lastActiveMs =
    typeof rec.lastActiveMs === 'number' && Number.isFinite(rec.lastActiveMs)
      ? rec.lastActiveMs
      : updatedAtMs;

  return {
    username,
    normalizedUsername:
      typeof rec.normalizedUsername === 'string' &&
      rec.normalizedUsername.trim().length > 0
        ? rec.normalizedUsername.trim().toLowerCase()
        : normalizedKey,
    deviceUserId:
      typeof rec.deviceUserId === 'string' && rec.deviceUserId.trim().length > 0
        ? rec.deviceUserId.trim()
        : '',
    major:
      typeof rec.major === 'string' && rec.major.trim().length > 0
        ? rec.major.trim()
        : 'Information Systems Management',
    courses: sanitizeStringArray(rec.courses),
    interests: sanitizeStringArray(rec.interests),
    goal: typeof rec.goal === 'string' ? rec.goal.trim() : '',
    points:
      typeof rec.points === 'number' && Number.isFinite(rec.points)
        ? Math.max(0, Math.floor(rec.points))
        : 0,
    completedSessions:
      typeof rec.completedSessions === 'number' &&
      Number.isFinite(rec.completedSessions)
        ? Math.max(0, Math.floor(rec.completedSessions))
        : 0,
    completedFocusMinutes:
      typeof rec.completedFocusMinutes === 'number' &&
      Number.isFinite(rec.completedFocusMinutes)
        ? Math.max(0, Math.floor(rec.completedFocusMinutes))
        : 0,
    defaultFocusMinutes:
      typeof rec.defaultFocusMinutes === 'number' &&
      Number.isFinite(rec.defaultFocusMinutes)
        ? Math.max(1, Math.min(180, Math.floor(rec.defaultFocusMinutes)))
        : 25,
    privateChatEnabled: Boolean(rec.privateChatEnabled),
    privateChatMotif:
      typeof rec.privateChatMotif === 'string' ? rec.privateChatMotif.trim() : '',
    specialistBadges: sanitizeStringArray(rec.specialistBadges),
    createdAtMs,
    updatedAtMs,
    lastActiveMs,
  };
}

function buildRecordPayload(
  profile: StudyProfileState,
  deviceUserId: string,
  createdAtMs: number
): RemoteUsernameRecord {
  const cleanUsername = profile.studentName.trim();
  const normalizedUsername = normalizeRegistryUsername(cleanUsername);
  const now = Date.now();
  return {
    username: cleanUsername,
    normalizedUsername,
    deviceUserId: deviceUserId.trim() || 'device-unknown',
    major: profile.jurusan.trim() || 'Information Systems Management',
    courses: sanitizeStringArray(profile.courses),
    interests: sanitizeStringArray(profile.interests),
    goal: profile.goal.trim(),
    points: Math.max(0, Math.floor(profile.points || 0)),
    completedSessions: Math.max(0, Math.floor(profile.completedSessions || 0)),
    completedFocusMinutes: Math.max(
      0,
      Math.floor(profile.completedFocusMinutes || 0)
    ),
    defaultFocusMinutes: Math.max(
      1,
      Math.min(180, Math.floor(profile.defaultFocusMinutes || 25))
    ),
    privateChatEnabled: Boolean(profile.privateChatEnabled),
    privateChatMotif: profile.privateChatMotif.trim(),
    specialistBadges: sanitizeStringArray(profile.specialistBadges),
    createdAtMs,
    updatedAtMs: now,
    lastActiveMs: now,
  };
}

/**
 * Fetches an existing username profile record from Firebase RTDB at
 * `usernames/${normalizedUsername}`.
 */
export async function fetchUsernameRecord(username: string): Promise<{
  exists: boolean;
  record: RemoteUsernameRecord | null;
  error?: string;
}> {
  const formatError = validateUsernameFormat(username);
  if (formatError) {
    return { exists: false, record: null, error: formatError };
  }
  if (!isFirebaseConfigured()) {
    return { exists: false, record: null };
  }
  const db = getRealtimeDb();
  if (!db) {
    return { exists: false, record: null };
  }

  const normalized = normalizeRegistryUsername(username);
  const path = `${USERNAMES_ROOT_PATH}/${normalized}`;
  try {
    const snapshot = await get(ref(db, path));
    if (!snapshot.exists()) {
      return { exists: false, record: null };
    }
    const parsed = parseRemoteUsernameRecord(snapshot.val(), normalized);
    return { exists: Boolean(parsed), record: parsed };
  } catch (err) {
    const formatted = formatRegistryError(err, path);
    console.error('[UsernameRegistry] fetch FAILED:', formatted);
    return { exists: false, record: null, error: formatted };
  }
}

/**
 * Checks whether a username is globally available in Firebase RTDB
 * (`usernames/${normalizedUsername}`) for brand-new account registration (Sign Up).
 */
export async function checkUsernameAvailability(username: string): Promise<{
  available: boolean;
  existingRecord: RemoteUsernameRecord | null;
  error?: string;
}> {
  const result = await fetchUsernameRecord(username);
  if (result.error) {
    return {
      available: false,
      existingRecord: null,
      error: result.error,
    };
  }
  return {
    available: !result.exists,
    existingRecord: result.record,
  };
}

/**
 * Atomically reserves a brand-new username at `usernames/${normalizedUsername}`
 * during Sign Up so two users can never overwrite an existing owner's profile.
 */
export async function reserveUsernameInFirebase(params: {
  profile: StudyProfileState;
  deviceUserId: string;
}): Promise<{ ok: boolean; alreadyTaken?: boolean; error?: string }> {
  const formatError = validateUsernameFormat(params.profile.studentName);
  if (formatError) {
    return { ok: false, error: formatError };
  }
  if (!isFirebaseConfigured()) {
    return { ok: true };
  }
  const db = getRealtimeDb();
  if (!db) {
    return { ok: true };
  }

  const normalized = normalizeRegistryUsername(params.profile.studentName);
  const cleanDeviceId = params.deviceUserId.trim() || 'device-unknown';
  const path = `${USERNAMES_ROOT_PATH}/${normalized}`;
  const userRef = ref(db, path);
  const now = Date.now();
  const payload = buildRecordPayload(params.profile, cleanDeviceId, now);

  try {
    const txResult = await runTransaction(userRef, (current) => {
      if (current !== null) {
        // Abort transaction without modifying existing owner's record
        return;
      }
      return {
        ...payload,
        serverCreatedAt: serverTimestamp(),
      };
    });

    if (!txResult.committed) {
      return {
        ok: false,
        alreadyTaken: true,
        error: USERNAME_TAKEN_ERROR,
      };
    }

    console.log(`[UsernameRegistry] reserved -> ${path}`);
    return { ok: true };
  } catch (err) {
    const formatted = formatRegistryError(err, path);
    console.error('[UsernameRegistry] reserve FAILED:', formatted);
    return { ok: false, error: formatted };
  }
}

/**
 * Signs a returning user into their existing username at `usernames/${normalizedUsername}`
 * without any single-device lock so switching between Web and APK works seamlessly
 * even without signing out first.
 */
export async function signInWithUsernameInFirebase(
  username: string,
  deviceUserId: string
): Promise<{
  ok: boolean;
  notFound?: boolean;
  record?: RemoteUsernameRecord | null;
  error?: string;
}> {
  const formatError = validateUsernameFormat(username);
  if (formatError) {
    return { ok: false, error: formatError };
  }
  if (!isFirebaseConfigured()) {
    return { ok: false, notFound: true };
  }
  const db = getRealtimeDb();
  if (!db) {
    return { ok: false, notFound: true };
  }

  const normalized = normalizeRegistryUsername(username);
  const cleanDeviceId = deviceUserId.trim() || 'device-unknown';
  const path = `${USERNAMES_ROOT_PATH}/${normalized}`;
  const userRef = ref(db, path);

  try {
    const snap = await get(userRef);
    if (!snap.exists()) {
      return {
        ok: false,
        notFound: true,
        error: 'Username not found. Create a new username instead.',
      };
    }

    const parsed = parseRemoteUsernameRecord(snap.val(), normalized);
    if (!parsed) {
      return {
        ok: false,
        notFound: true,
        error: 'Username not found. Create a new username instead.',
      };
    }

    // Touch lastActiveMs without ever blocking or overwriting user profile data
    const now = Date.now();
    void update(userRef, {
      lastActiveMs: now,
      activeDeviceId: null,
      lastDeviceUserId: cleanDeviceId,
      serverUpdatedAt: serverTimestamp(),
    }).catch(() => {});

    console.log(`[UsernameRegistry] signed in -> ${path}`);
    return {
      ok: true,
      record: parsed,
    };
  } catch (err) {
    const formatted = formatRegistryError(err, path);
    console.error('[UsernameRegistry] signIn FAILED:', formatted);
    return { ok: false, error: formatted };
  }
}

/**
 * Syncs profile changes (Major, Courses, Interests, Goal, Points, Sessions, etc.)
 * to the user's `usernames/${normalizedUsername}` record in Firebase RTDB.
 */
export async function syncUserProfileToFirebase(params: {
  profile: StudyProfileState;
  deviceUserId: string;
}): Promise<{ ok: boolean; error?: string }> {
  const formatError = validateUsernameFormat(params.profile.studentName);
  if (formatError) {
    return { ok: false, error: formatError };
  }
  if (!isFirebaseConfigured()) {
    return { ok: false, error: 'Firebase is not configured.' };
  }
  const db = getRealtimeDb();
  if (!db) {
    return { ok: false, error: 'Firebase Realtime Database unavailable.' };
  }

  const normalized = normalizeRegistryUsername(params.profile.studentName);
  const cleanDeviceId = params.deviceUserId.trim() || 'device-unknown';
  const path = `${USERNAMES_ROOT_PATH}/${normalized}`;
  const userRef = ref(db, path);

  try {
    const snapshot = await get(userRef);
    const existing = snapshot.exists()
      ? parseRemoteUsernameRecord(snapshot.val(), normalized)
      : null;

    const now = Date.now();
    const createdAtMs = existing?.createdAtMs ?? now;
    const payload = buildRecordPayload(
      params.profile,
      existing?.deviceUserId || cleanDeviceId,
      createdAtMs
    );

    await update(userRef, {
      ...payload,
      serverUpdatedAt: serverTimestamp(),
    });
    return { ok: true };
  } catch (err) {
    const formatted = formatRegistryError(err, path);
    console.warn('[UsernameRegistry] sync FAILED:', formatted);
    return { ok: false, error: formatted };
  }
}
