import {
  get,
  onDisconnect,
  ref,
  runTransaction,
  serverTimestamp,
  update,
} from 'firebase/database';
import { StudyProfileState } from '../types/studyble';
import { getRealtimeDb, isFirebaseConfigured } from './firebaseConfig';

const USERNAMES_ROOT_PATH = 'usernames';
const INVALID_RTDB_KEY_REGEX = /[.#$\[\]\/]/;

/**
 * A lock held by another device expires automatically if no heartbeat has been
 * recorded within this window (10 minutes), preventing permanent lockouts on crash.
 */
export const SESSION_LOCK_TIMEOUT_MS = 10 * 60 * 1000;
export const SESSION_HEARTBEAT_INTERVAL_MS = 60 * 1000;

export const ALREADY_SIGNED_IN_ERROR =
  'This account is already signed in on another device. Sign out on that device first.';

export interface RemoteUsernameRecord {
  username: string;
  normalizedUsername: string;
  deviceUserId: string;
  activeDeviceId: string | null;
  lastActiveMs: number;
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

function isLockedByAnotherDevice(
  raw: Record<string, unknown>,
  myDeviceId: string,
  nowMs: number
): boolean {
  const activeDeviceId =
    typeof raw.activeDeviceId === 'string' && raw.activeDeviceId.trim().length > 0
      ? raw.activeDeviceId.trim()
      : null;

  if (!activeDeviceId || activeDeviceId === myDeviceId) {
    return false;
  }

  const lastActiveMs =
    typeof raw.lastActiveMs === 'number' && Number.isFinite(raw.lastActiveMs)
      ? raw.lastActiveMs
      : 0;

  // If lastActiveMs is recent (within SESSION_LOCK_TIMEOUT_MS), the other device holds the lock
  if (lastActiveMs > 0 && nowMs - lastActiveMs >= SESSION_LOCK_TIMEOUT_MS) {
    return false;
  }

  return true;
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
  const activeDeviceId =
    typeof rec.activeDeviceId === 'string' && rec.activeDeviceId.trim().length > 0
      ? rec.activeDeviceId.trim()
      : null;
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
    activeDeviceId,
    lastActiveMs,
    major:
      typeof rec.major === 'string' && rec.major.trim().length > 0
        ? rec.major.trim()
        : 'Information Systems Management',
    courses: sanitizeStringArray(rec.courses),
    interests: sanitizeStringArray(rec.interests),
    goal:
      typeof rec.goal === 'string' && rec.goal.trim().length > 0
        ? rec.goal.trim()
        : 'Finish 2 focus sessions & summarize lecture notes today',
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
      typeof rec.privateChatMotif === 'string' &&
      rec.privateChatMotif.trim().length > 0
        ? rec.privateChatMotif.trim()
        : 'Open to study discussions',
    specialistBadges: sanitizeStringArray(rec.specialistBadges),
    createdAtMs,
    updatedAtMs,
  };
}

function buildRecordPayload(
  profile: StudyProfileState,
  deviceUserId: string,
  createdAtMs: number,
  activeDeviceId: string | null,
  lastActiveMs: number
): RemoteUsernameRecord {
  const cleanUsername = profile.studentName.trim();
  const normalizedUsername = normalizeRegistryUsername(cleanUsername);
  return {
    username: cleanUsername,
    normalizedUsername,
    deviceUserId: deviceUserId.trim() || 'device-unknown',
    activeDeviceId,
    lastActiveMs,
    major: profile.jurusan.trim() || 'Information Systems Management',
    courses: sanitizeStringArray(profile.courses),
    interests: sanitizeStringArray(profile.interests),
    goal:
      profile.goal.trim() ||
      'Finish 2 focus sessions & summarize lecture notes today',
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
    privateChatMotif:
      profile.privateChatMotif.trim() || 'Open to study discussions',
    specialistBadges: sanitizeStringArray(profile.specialistBadges),
    createdAtMs,
    updatedAtMs: Date.now(),
  };
}

function registerDisconnectCleanup(normalizedUsername: string): void {
  try {
    const db = getRealtimeDb();
    if (!db) return;
    const userRef = ref(db, `${USERNAMES_ROOT_PATH}/${normalizedUsername}`);
    void onDisconnect(userRef)
      .update({
        disconnectedAtMs: serverTimestamp(),
      })
      .catch(() => {
        // Ignore if onDisconnect is unavailable in this environment
      });
  } catch {
    // Ignore if onDisconnect is unsupported
  }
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
 * (`usernames/${normalizedUsername}`).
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
 * and immediately acquires the single-device active session lock (`activeDeviceId`, `lastActiveMs`).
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
  const payload = buildRecordPayload(
    params.profile,
    cleanDeviceId,
    now,
    cleanDeviceId,
    now
  );

  try {
    const txResult = await runTransaction(userRef, (current) => {
      if (current !== null) {
        // Abort transaction without modifying existing user's record
        return;
      }
      return {
        ...payload,
        disconnectedAtMs: null,
        serverCreatedAt: serverTimestamp(),
      };
    });

    if (!txResult.committed) {
      return {
        ok: false,
        alreadyTaken: true,
        error: 'Username is already taken. Please choose a different username.',
      };
    }

    registerDisconnectCleanup(normalized);
    console.log(`[UsernameRegistry] reserved & locked -> ${path}`);
    return { ok: true };
  } catch (err) {
    const formatted = formatRegistryError(err, path);
    console.error('[UsernameRegistry] reserve FAILED:', formatted);
    return { ok: false, error: formatted };
  }
}

/**
 * Atomically signs into an existing username via `runTransaction`, enforcing
 * a single-device active session lock:
 * - Blocks sign-in if another device currently holds a non-stale lock (`activeDeviceId !== deviceUserId`
 *   and `lastActiveMs` within `SESSION_LOCK_TIMEOUT_MS`).
 * - Claims `activeDeviceId = deviceUserId` and `lastActiveMs = Date.now()` when unlocked,
 *   already owned by this device, or stale past timeout.
 */
export async function signInWithUsernameInFirebase(
  username: string,
  deviceUserId: string
): Promise<{
  ok: boolean;
  notFound?: boolean;
  lockedByOtherDevice?: boolean;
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
    // Pre-fetch from server so we avoid RTDB's speculative-null abort pitfall
    const preSnap = await get(userRef);
    if (!preSnap.exists()) {
      return {
        ok: false,
        notFound: true,
        error: 'Username not found. Create a new username instead.',
      };
    }

    const preVal = preSnap.val();
    if (!preVal || typeof preVal !== 'object') {
      return {
        ok: false,
        notFound: true,
        error: 'Username not found. Create a new username instead.',
      };
    }

    const preRecord = preVal as Record<string, unknown>;
    const now = Date.now();
    if (isLockedByAnotherDevice(preRecord, cleanDeviceId, now)) {
      return {
        ok: false,
        lockedByOtherDevice: true,
        error: ALREADY_SIGNED_IN_ERROR,
      };
    }

    let abortedAsLocked = false;
    const txResult = await runTransaction(userRef, (current) => {
      const base =
        current && typeof current === 'object'
          ? (current as Record<string, unknown>)
          : preRecord;

      const checkNow = Date.now();
      if (isLockedByAnotherDevice(base, cleanDeviceId, checkNow)) {
        abortedAsLocked = true;
        return;
      }

      abortedAsLocked = false;
      return {
        ...base,
        activeDeviceId: cleanDeviceId,
        lastActiveMs: checkNow,
        disconnectedAtMs: null,
        updatedAtMs: checkNow,
      };
    });

    if (!txResult.committed || abortedAsLocked) {
      return {
        ok: false,
        lockedByOtherDevice: true,
        error: ALREADY_SIGNED_IN_ERROR,
      };
    }

    const parsed = parseRemoteUsernameRecord(txResult.snapshot.val(), normalized);
    registerDisconnectCleanup(normalized);
    console.log(`[UsernameRegistry] signed in & locked -> ${path} (${cleanDeviceId})`);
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
 * Releases the single-device active session lock (`activeDeviceId: null`) in Firebase RTDB
 * when the user explicitly taps Sign Out / Switch Username.
 */
export async function releaseUsernameSessionLock(
  username: string,
  deviceUserId: string
): Promise<{ ok: boolean; error?: string }> {
  const formatError = validateUsernameFormat(username);
  if (formatError || !isFirebaseConfigured()) {
    return { ok: true };
  }
  const db = getRealtimeDb();
  if (!db) {
    return { ok: true };
  }

  const normalized = normalizeRegistryUsername(username);
  const cleanDeviceId = deviceUserId.trim() || 'device-unknown';
  const path = `${USERNAMES_ROOT_PATH}/${normalized}`;
  const userRef = ref(db, path);

  try {
    try {
      await onDisconnect(userRef).cancel();
    } catch {
      // Ignore if onDisconnect cancel is unsupported
    }

    const preSnap = await get(userRef);
    if (!preSnap.exists()) {
      return { ok: true };
    }
    const preVal = preSnap.val();
    if (!preVal || typeof preVal !== 'object') {
      return { ok: true };
    }
    const preRecord = preVal as Record<string, unknown>;
    const existingOwner =
      typeof preRecord.activeDeviceId === 'string'
        ? preRecord.activeDeviceId.trim()
        : null;

    if (existingOwner && existingOwner !== cleanDeviceId) {
      // Do not unlock another device's active session
      return { ok: true };
    }

    await runTransaction(userRef, (current) => {
      const base =
        current && typeof current === 'object'
          ? (current as Record<string, unknown>)
          : preRecord;
      const owner =
        typeof base.activeDeviceId === 'string'
          ? base.activeDeviceId.trim()
          : null;
      if (owner && owner !== cleanDeviceId) {
        return;
      }
      return {
        ...base,
        activeDeviceId: null,
        lastActiveMs: Date.now(),
        disconnectedAtMs: null,
      };
    });

    console.log(`[UsernameRegistry] lock released -> ${path}`);
    return { ok: true };
  } catch (err) {
    const formatted = formatRegistryError(err, path);
    console.warn('[UsernameRegistry] releaseLock FAILED:', formatted);
    return { ok: false, error: formatted };
  }
}

/**
 * Periodically refreshes `lastActiveMs` (and preserves `activeDeviceId = deviceUserId`)
 * while the signed-in app is open so the active device holds its single-device lock.
 */
export async function refreshUsernameSessionHeartbeat(
  username: string,
  deviceUserId: string
): Promise<{ ok: boolean; lostLock?: boolean; error?: string }> {
  const formatError = validateUsernameFormat(username);
  if (formatError || !isFirebaseConfigured()) {
    return { ok: false };
  }
  const db = getRealtimeDb();
  if (!db) {
    return { ok: false };
  }

  const normalized = normalizeRegistryUsername(username);
  const cleanDeviceId = deviceUserId.trim() || 'device-unknown';
  const path = `${USERNAMES_ROOT_PATH}/${normalized}`;
  const userRef = ref(db, path);

  try {
    const preSnap = await get(userRef);
    if (!preSnap.exists()) {
      return { ok: false };
    }
    const preVal = preSnap.val();
    if (!preVal || typeof preVal !== 'object') {
      return { ok: false };
    }
    const preRecord = preVal as Record<string, unknown>;
    const now = Date.now();
    if (isLockedByAnotherDevice(preRecord, cleanDeviceId, now)) {
      return { ok: false, lostLock: true };
    }

    let lostLock = false;
    const txResult = await runTransaction(userRef, (current) => {
      const base =
        current && typeof current === 'object'
          ? (current as Record<string, unknown>)
          : preRecord;
      const checkNow = Date.now();
      if (isLockedByAnotherDevice(base, cleanDeviceId, checkNow)) {
        lostLock = true;
        return;
      }
      lostLock = false;
      return {
        ...base,
        activeDeviceId: cleanDeviceId,
        lastActiveMs: checkNow,
        disconnectedAtMs: null,
      };
    });

    if (!txResult.committed || lostLock) {
      return { ok: false, lostLock: true };
    }

    registerDisconnectCleanup(normalized);
    return { ok: true };
  } catch (err) {
    const formatted = formatRegistryError(err, path);
    console.warn('[UsernameRegistry] heartbeat FAILED:', formatted);
    return { ok: false, error: formatted };
  }
}

/**
 * Syncs profile changes (Major, Courses, Interests, Goal, Points, Sessions, etc.)
 * to the user's `usernames/${normalizedUsername}` record in Firebase RTDB
 * while preserving the current single-device session lock.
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

    if (
      existing?.activeDeviceId &&
      existing.activeDeviceId !== cleanDeviceId &&
      Date.now() - existing.lastActiveMs < SESSION_LOCK_TIMEOUT_MS
    ) {
      return { ok: false, error: ALREADY_SIGNED_IN_ERROR };
    }

    const now = Date.now();
    const createdAtMs = existing?.createdAtMs ?? now;
    const payload = buildRecordPayload(
      params.profile,
      existing?.deviceUserId || cleanDeviceId,
      createdAtMs,
      existing?.activeDeviceId ?? cleanDeviceId,
      now
    );

    await update(userRef, {
      ...payload,
      disconnectedAtMs: null,
      serverUpdatedAt: serverTimestamp(),
    });
    return { ok: true };
  } catch (err) {
    const formatted = formatRegistryError(err, path);
    console.warn('[UsernameRegistry] sync FAILED:', formatted);
    return { ok: false, error: formatted };
  }
}
