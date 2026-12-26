import {
  DataSnapshot,
  onDisconnect,
  onValue,
  ref,
  remove,
  serverTimestamp,
  set,
  update,
} from 'firebase/database';
import {
  GENERAL_ROOM_ID,
  getCourseRoomId,
  getInterestRoomId,
  getMajorRoomId,
} from '../storage/storage';
import {
  CameraPresenceMode,
  StudyMode,
  StudyParticipant,
  StudyRoom,
} from '../types/studyble';
import { getRealtimeDb, isFirebaseConfigured } from './firebaseConfig';

export type TimerPresenceStatus = 'focusing' | 'paused' | 'break' | 'idle';

export interface LivePresencePayload {
  userId: string;
  name: string;
  major?: string;
  avatarEmoji: string;
  studyMode: StudyMode;
  isCameraOn: boolean;
  cameraMode: CameraPresenceMode;
  level: number;
  points: number;
  weeklyHelpfulCount: number;
  specialistBadge?: string;
  currentGoal: string;
  privateChatEnabled: boolean;
  privateChatMotif?: string;
  timerStatus: TimerPresenceStatus;
  focusMinutes: number;
}

interface StoredPresenceRecord extends LivePresencePayload {
  joinedAt: number;
  lastSeenAt: number;
}

export type PresenceConnectionState =
  | 'unconfigured'
  | 'connecting'
  | 'connected'
  | 'error';

export interface LiveRoomPresenceSession {
  roomId: string;
  userId: string;
  updatePresence: (next: LivePresencePayload) => Promise<void>;
  leave: () => Promise<void>;
}

const HEARTBEAT_INTERVAL_MS = 25 * 1000;
const STALE_PRESENCE_TTL_MS = 5 * 60 * 1000;

/**
 * Resolves a deterministic, shared public room ID across all devices using the
 * exact same normalized slug rules everywhere:
 * - General:  `rooms/general/participants`
 * - Major:    `rooms/major-<normalized-major-slug>/participants`
 * - Course:   `rooms/course-<normalized-course-slug>/participants`
 * - Interest: `rooms/interest-<normalized-interest-slug>/participants`
 */
export function getSharedRoomId(
  room: Pick<StudyRoom, 'id' | 'title' | 'category' | 'majorName'>
): string {
  if (room.id === GENERAL_ROOM_ID || room.id === 'room-2') {
    return GENERAL_ROOM_ID;
  }
  if (
    room.majorName ||
    room.id.startsWith('major-') ||
    room.id.startsWith('room-major-')
  ) {
    return getMajorRoomId(room.majorName || room.title);
  }
  if (room.category === 'Course') {
    return getCourseRoomId(room.title);
  }
  if (room.category === 'Interest') {
    return getInterestRoomId(room.title);
  }
  return GENERAL_ROOM_ID;
}

function sanitizePresenceForWrite(
  payload: LivePresencePayload,
  joinedAt: number
): Record<string, unknown> {
  return {
    userId: payload.userId,
    name: payload.name.trim() || 'Student Member',
    major: payload.major?.trim() || null,
    avatarEmoji: payload.avatarEmoji || '🧑‍💻',
    studyMode: payload.studyMode,
    isCameraOn: Boolean(payload.isCameraOn),
    cameraMode: payload.isCameraOn ? payload.cameraMode : 'off',
    level: payload.level,
    points: payload.points,
    weeklyHelpfulCount: payload.weeklyHelpfulCount,
    specialistBadge: payload.specialistBadge ?? null,
    currentGoal: payload.currentGoal,
    privateChatEnabled: payload.privateChatEnabled,
    privateChatMotif: payload.privateChatMotif ?? null,
    timerStatus: payload.timerStatus,
    focusMinutes: payload.focusMinutes,
    joinedAt,
    lastSeenAt: Date.now(),
    serverUpdatedAt: serverTimestamp(),
  };
}

function parseParticipantsSnapshot(
  snapshot: DataSnapshot,
  currentUserId: string
): StudyParticipant[] {
  const raw = snapshot.val();
  if (!raw || typeof raw !== 'object') {
    return [];
  }

  // Use Firebase server timestamps when available so clock skew across devices never hides active peers
  let referenceNow = Date.now();
  const rawEntries = Object.entries(raw as Record<string, unknown>);
  for (const [, value] of rawEntries) {
    if (!value || typeof value !== 'object') continue;
    const rec = value as Record<string, unknown>;
    const srvTs =
      typeof rec.serverUpdatedAt === 'number' &&
      Number.isFinite(rec.serverUpdatedAt)
        ? rec.serverUpdatedAt
        : 0;
    if (srvTs > referenceNow) {
      referenceNow = srvTs;
    }
  }

  const participants: StudyParticipant[] = [];

  for (const [key, value] of rawEntries) {
    if (!value || typeof value !== 'object') continue;
    const rec = value as Partial<StoredPresenceRecord> & {
      serverUpdatedAt?: number;
    };
    const userId =
      typeof rec.userId === 'string' && rec.userId.trim()
        ? rec.userId.trim()
        : key;
    const isSelf = userId === currentUserId;

    // Filter out abandoned stale sessions (using serverUpdatedAt when available to avoid clock skew)
    const effectiveLastSeen =
      typeof rec.serverUpdatedAt === 'number' &&
      Number.isFinite(rec.serverUpdatedAt)
        ? rec.serverUpdatedAt
        : typeof rec.lastSeenAt === 'number' && Number.isFinite(rec.lastSeenAt)
        ? rec.lastSeenAt
        : referenceNow;
    if (!isSelf && referenceNow - effectiveLastSeen > STALE_PRESENCE_TTL_MS) {
      continue;
    }

    const studyMode: StudyMode =
      rec.studyMode === 'avatar' ||
      rec.studyMode === 'face' ||
      rec.studyMode === 'desk'
        ? rec.studyMode
        : 'avatar';

    const cameraMode: CameraPresenceMode =
      rec.cameraMode === 'front' || rec.cameraMode === 'desk' || rec.cameraMode === 'off'
        ? rec.cameraMode
        : studyMode === 'face'
        ? 'front'
        : studyMode === 'desk'
        ? 'desk'
        : 'off';

    const isCameraOn =
      typeof rec.isCameraOn === 'boolean'
        ? rec.isCameraOn && cameraMode !== 'off'
        : cameraMode !== 'off';

    participants.push({
      id: userId,
      name:
        typeof rec.name === 'string' && rec.name.trim()
          ? rec.name.trim()
          : 'Student Member',
      major:
        typeof rec.major === 'string' && rec.major.trim()
          ? rec.major.trim()
          : undefined,
      studyMode,
      isCameraOn,
      cameraMode: isCameraOn ? cameraMode : 'off',
      level:
        typeof rec.level === 'number' && Number.isFinite(rec.level)
          ? Math.max(0, Math.floor(rec.level))
          : 0,
      points:
        typeof rec.points === 'number' && Number.isFinite(rec.points)
          ? Math.max(0, Math.floor(rec.points))
          : 0,
      weeklyHelpfulCount:
        typeof rec.weeklyHelpfulCount === 'number' &&
        Number.isFinite(rec.weeklyHelpfulCount)
          ? Math.max(0, Math.floor(rec.weeklyHelpfulCount))
          : 0,
      specialistBadge:
        typeof rec.specialistBadge === 'string' && rec.specialistBadge.trim()
          ? rec.specialistBadge.trim()
          : undefined,
      currentGoal:
        typeof rec.currentGoal === 'string' && rec.currentGoal.trim()
          ? rec.currentGoal.trim()
          : 'Focusing together',
      privateChatEnabled: Boolean(rec.privateChatEnabled),
      privateChatMotif:
        typeof rec.privateChatMotif === 'string' && rec.privateChatMotif.trim()
          ? rec.privateChatMotif.trim()
          : undefined,
      avatarEmoji:
        typeof rec.avatarEmoji === 'string' && rec.avatarEmoji.trim()
          ? rec.avatarEmoji.trim()
          : '🧑‍💻',
      isCurrentUser: isSelf,
    });
  }

  return participants;
}

/**
 * Joins a shared live study room in Firebase Realtime Database with unlimited capacity.
 * - Upserts the user's presence at `rooms/{roomId}/participants/{userId}`.
 * - Registers `onDisconnect().remove()` so force-closes/network drops clean up automatically.
 * - Subscribes in real time to ALL active participants in the room (no seat cap).
 */
export function joinLiveRoomPresence(params: {
  roomId: string;
  initialPayload: LivePresencePayload;
  onParticipantsChange: (participants: StudyParticipant[]) => void;
  onConnectionStateChange?: (
    state: PresenceConnectionState,
    errorMessage?: string
  ) => void;
}): LiveRoomPresenceSession {
  const { roomId, initialPayload, onParticipantsChange, onConnectionStateChange } =
    params;

  if (!isFirebaseConfigured()) {
    onConnectionStateChange?.('unconfigured');
    return {
      roomId,
      userId: initialPayload.userId,
      updatePresence: async () => {},
      leave: async () => {},
    };
  }

  const db = getRealtimeDb();
  if (!db) {
    onConnectionStateChange?.('unconfigured');
    return {
      roomId,
      userId: initialPayload.userId,
      updatePresence: async () => {},
      leave: async () => {},
    };
  }

  onConnectionStateChange?.('connecting');

  const joinedAt = Date.now();
  let latestPayload: LivePresencePayload = initialPayload;
  let isLeft = false;

  const participantsRef = ref(db, `rooms/${roomId}/participants`);
  const userRef = ref(db, `rooms/${roomId}/participants/${initialPayload.userId}`);
  const connectedRef = ref(db, '.info/connected');

  const writePresenceWithDisconnect = async (payload: LivePresencePayload) => {
    if (isLeft) return;
    try {
      await onDisconnect(userRef).remove();
      await set(userRef, sanitizePresenceForWrite(payload, joinedAt));
      onConnectionStateChange?.('connected');
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Unable to sync room presence.';
      onConnectionStateChange?.('error', msg);
    }
  };

  // Re-register onDisconnect + presence whenever Firebase connects/reconnects
  const unsubConnected = onValue(connectedRef, (snap) => {
    if (isLeft) return;
    if (snap.val() === true) {
      void writePresenceWithDisconnect(latestPayload);
    }
  });

  // Subscribe to ALL active participants in this shared room (no participant cap)
  const unsubParticipants = onValue(
    participantsRef,
    (snapshot) => {
      if (isLeft) return;
      const list = parseParticipantsSnapshot(snapshot, latestPayload.userId);
      onParticipantsChange(list);
      onConnectionStateChange?.('connected');
    },
    (error) => {
      if (isLeft) return;
      onConnectionStateChange?.(
        'error',
        error?.message || 'Realtime sync interrupted.'
      );
    }
  );

  // Immediately write initial presence
  void writePresenceWithDisconnect(latestPayload);

  // Keep presence fresh while inside the room
  const heartbeatTimer = setInterval(() => {
    if (isLeft) return;
    void update(userRef, {
      lastSeenAt: Date.now(),
      serverUpdatedAt: serverTimestamp(),
    }).catch(() => {});
  }, HEARTBEAT_INTERVAL_MS);

  const updatePresence = async (next: LivePresencePayload) => {
    latestPayload = next;
    if (isLeft) return;
    try {
      await update(userRef, sanitizePresenceForWrite(next, joinedAt));
    } catch {
      // Ignore transient write failures; next heartbeat/reconnect will re-sync
    }
  };

  const leave = async () => {
    if (isLeft) return;
    isLeft = true;
    clearInterval(heartbeatTimer);
    unsubConnected();
    unsubParticipants();
    try {
      await onDisconnect(userRef).cancel();
    } catch {
      // Ignore cancel errors if already disconnected
    }
    try {
      await remove(userRef);
    } catch {
      // onDisconnect will clean up on the server if offline
    }
  };

  return {
    roomId,
    userId: initialPayload.userId,
    updatePresence,
    leave,
  };
}

function countActiveParticipantsFromRaw(raw: unknown, now: number): number {
  if (!raw || typeof raw !== 'object') return 0;
  let active = 0;
  for (const value of Object.values(raw as Record<string, unknown>)) {
    if (!value || typeof value !== 'object') continue;
    const rec = value as Partial<StoredPresenceRecord>;
    const lastSeenAt =
      typeof rec.lastSeenAt === 'number' && Number.isFinite(rec.lastSeenAt)
        ? rec.lastSeenAt
        : now;
    if (now - lastSeenAt <= STALE_PRESENCE_TTL_MS) {
      active += 1;
    }
  }
  return active;
}

/**
 * Subscribes in real time to the active participant count of each specified room ID
 * (`rooms/{roomId}/participants`), filtering out stale presence entries.
 */
export function subscribeToRoomParticipantCounts(
  roomIds: ReadonlyArray<string>,
  onCountsChange: (counts: Record<string, number>) => void
): () => void {
  const uniqueIds = Array.from(
    new Set(roomIds.map((id) => id.trim()).filter(Boolean))
  );
  if (uniqueIds.length === 0 || !isFirebaseConfigured()) {
    return () => {};
  }

  const db = getRealtimeDb();
  if (!db) {
    return () => {};
  }

  let disposed = false;
  const rawByRoomId: Record<string, unknown> = {};
  const counts: Record<string, number> = {};

  const emitCounts = () => {
    if (disposed) return;
    const now = Date.now();
    for (const id of uniqueIds) {
      counts[id] = countActiveParticipantsFromRaw(rawByRoomId[id], now);
    }
    onCountsChange({ ...counts });
  };

  const unsubscribers = uniqueIds.map((roomId) => {
    const participantsRef = ref(db, `rooms/${roomId}/participants`);
    return onValue(
      participantsRef,
      (snapshot) => {
        rawByRoomId[roomId] = snapshot.val();
        emitCounts();
      },
      () => {
        // Ignore transient read errors on individual rooms
      }
    );
  });

  // Periodically recompute active counts so stale sessions age out smoothly
  const refreshTimer = setInterval(emitCounts, 30 * 1000);

  return () => {
    disposed = true;
    clearInterval(refreshTimer);
    for (const unsub of unsubscribers) {
      unsub();
    }
  };
}
