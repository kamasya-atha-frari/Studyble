import {
  DataSnapshot,
  get,
  onValue,
  ref,
  runTransaction,
  serverTimestamp,
  set,
  update,
} from 'firebase/database';
import {
  LiveAnswerStatus,
  LiveMessageItem,
  LiveMessageKind,
  LiveVoteChoice,
} from '../types/studyble';
import { getRealtimeDb, isFirebaseConfigured } from './firebaseConfig';

/**
 * Guarantees identical Firebase RTDB path normalization for both writes (`set`/`update`)
 * and `onValue` listeners across all devices (e.g. "General" / "room-2" -> "general").
 */
export function normalizeMessageRoomId(roomId: string): string {
  const clean = roomId
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '');
  if (!clean || clean === 'general' || clean === 'room-2') {
    return 'general';
  }
  return clean;
}

function formatFirebaseMessageError(err: unknown, path: string): string {
  const raw =
    err instanceof Error
      ? err.message
      : typeof err === 'string'
      ? err
      : 'Firebase sync failed.';
  if (
    raw.toLowerCase().includes('permission_denied') ||
    raw.toLowerCase().includes('permission denied')
  ) {
    return `PERMISSION_DENIED on ${path} — publish database.rules.json in Firebase Console → Realtime Database → Rules.`;
  }
  return `${raw} (${path})`;
}

export interface StoredAnswerPayload {
  id: string;
  text: string;
  answererId: string;
  answererName: string;
  answeredAtMs: number;
  voteEndsAtMs: number;
}

export interface StoredRoomMessageRecord {
  id: string;
  roomId?: string;
  roomTitle?: string;
  senderId: string;
  sender: string;
  text: string;
  kind?: LiveMessageKind;
  isQuestion?: boolean;
  votes?: number;
  questionVotes?: Record<string, boolean>;
  createdAtMs: number;
  answer?: StoredAnswerPayload | null;
  answerId?: string | null;
  answerText?: string | null;
  answererId?: string | null;
  answererName?: string | null;
  answeredAtMs?: number | null;
  voteEndsAtMs?: number | null;
  status?: LiveAnswerStatus | null;
  upVotes?: number;
  downVotes?: number;
  answerVotes?: Record<string, LiveVoteChoice>;
  resolutionNote?: string | null;
}

export interface SyncedRoomMessage extends LiveMessageItem {
  roomId: string;
  roomTitle?: string;
  answerId?: string;
  answererId?: string;
  answeredAtMs?: number;
  voteEndsAtMs?: number;
  liveAnswerStatus?: LiveAnswerStatus;
  userAnswerVote?: LiveVoteChoice | null;
}

function formatRelativeTime(createdAtMs: number): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - createdAtMs) / 1000));
  if (diffSec < 45) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDays = Math.floor(diffHr / 24);
  return `${diffDays}d ago`;
}

function parseRoomMessagesSnapshot(
  snapshot: DataSnapshot,
  roomId: string,
  currentUserId: string
): SyncedRoomMessage[] {
  const raw = snapshot.val();
  if (!raw || typeof raw !== 'object') {
    return [];
  }

  const parsed: SyncedRoomMessage[] = [];
  for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
    if (!value || typeof value !== 'object') continue;
    const rec = value as Partial<StoredRoomMessageRecord>;
    const text = typeof rec.text === 'string' ? rec.text.trim() : '';
    if (!text) continue;

    const id =
      typeof rec.id === 'string' && rec.id.trim().length > 0
        ? rec.id.trim()
        : key;
    const senderId =
      typeof rec.senderId === 'string' && rec.senderId.trim().length > 0
        ? rec.senderId.trim()
        : '';
    const sender =
      typeof rec.sender === 'string' && rec.sender.trim().length > 0
        ? rec.sender.trim()
        : 'Student';
    const kind: LiveMessageKind =
      rec.kind === 'chat' && rec.isQuestion !== true ? 'chat' : 'question';
    const createdAtMs =
      typeof rec.createdAtMs === 'number' && Number.isFinite(rec.createdAtMs)
        ? rec.createdAtMs
        : Date.now();

    const nestedAns =
      rec.answer && typeof rec.answer === 'object' ? rec.answer : undefined;
    const answerTextRaw =
      typeof rec.answerText === 'string' && rec.answerText.trim()
        ? rec.answerText.trim()
        : typeof nestedAns?.text === 'string' && nestedAns.text.trim()
        ? nestedAns.text.trim()
        : undefined;
    const answererName =
      typeof rec.answererName === 'string' && rec.answererName.trim()
        ? rec.answererName.trim()
        : typeof nestedAns?.answererName === 'string' &&
          nestedAns.answererName.trim()
        ? nestedAns.answererName.trim()
        : undefined;
    const answererId =
      typeof rec.answererId === 'string' && rec.answererId.trim()
        ? rec.answererId.trim()
        : typeof nestedAns?.answererId === 'string' && nestedAns.answererId.trim()
        ? nestedAns.answererId.trim()
        : undefined;
    const answerId =
      typeof rec.answerId === 'string' && rec.answerId.trim()
        ? rec.answerId.trim()
        : typeof nestedAns?.id === 'string' && nestedAns.id.trim()
        ? nestedAns.id.trim()
        : answerTextRaw
        ? `ans-${id}`
        : undefined;
    const answeredAtMs =
      typeof rec.answeredAtMs === 'number' && Number.isFinite(rec.answeredAtMs)
        ? rec.answeredAtMs
        : typeof nestedAns?.answeredAtMs === 'number' &&
          Number.isFinite(nestedAns.answeredAtMs)
        ? nestedAns.answeredAtMs
        : undefined;
    const voteEndsAtMs =
      typeof rec.voteEndsAtMs === 'number' && Number.isFinite(rec.voteEndsAtMs)
        ? rec.voteEndsAtMs
        : typeof nestedAns?.voteEndsAtMs === 'number' &&
          Number.isFinite(nestedAns.voteEndsAtMs)
        ? nestedAns.voteEndsAtMs
        : undefined;

    // Recompute upVotes/downVotes cleanly from answerVotes map when present
    const answerVotesMap =
      rec.answerVotes && typeof rec.answerVotes === 'object'
        ? (rec.answerVotes as Record<string, LiveVoteChoice>)
        : null;
    let upVotes =
      typeof rec.upVotes === 'number' && Number.isFinite(rec.upVotes)
        ? Math.max(0, Math.floor(rec.upVotes))
        : 0;
    let downVotes =
      typeof rec.downVotes === 'number' && Number.isFinite(rec.downVotes)
        ? Math.max(0, Math.floor(rec.downVotes))
        : 0;
    let userAnswerVote: LiveVoteChoice | null = null;
    if (answerVotesMap) {
      let computedUp = 0;
      let computedDown = 0;
      for (const [uid, choice] of Object.entries(answerVotesMap)) {
        if (choice === 'up') computedUp += 1;
        else if (choice === 'down') computedDown += 1;
        if (uid === currentUserId && (choice === 'up' || choice === 'down')) {
          userAnswerVote = choice;
        }
      }
      upVotes = computedUp;
      downVotes = computedDown;
    }

    const liveAnswerStatus: LiveAnswerStatus | undefined =
      rec.status === 'voting' ||
      rec.status === 'accepted' ||
      rec.status === 'discarded'
        ? rec.status
        : answerTextRaw
        ? 'accepted'
        : undefined;

    const questionVotesMap =
      rec.questionVotes && typeof rec.questionVotes === 'object'
        ? (rec.questionVotes as Record<string, boolean>)
        : null;
    const votes = questionVotesMap
      ? Object.values(questionVotesMap).filter(Boolean).length
      : typeof rec.votes === 'number' && Number.isFinite(rec.votes)
      ? Math.max(0, Math.floor(rec.votes))
      : 0;
    const hasVoted = questionVotesMap
      ? Boolean(questionVotesMap[currentUserId])
      : false;

    const status =
      liveAnswerStatus === 'accepted' || liveAnswerStatus === 'discarded'
        ? liveAnswerStatus
        : undefined;

    parsed.push({
      id,
      roomId:
        typeof rec.roomId === 'string' && rec.roomId.trim()
          ? rec.roomId.trim()
          : roomId,
      roomTitle:
        typeof rec.roomTitle === 'string' && rec.roomTitle.trim()
          ? rec.roomTitle.trim()
          : undefined,
      senderId,
      sender,
      text,
      kind,
      votes,
      hasVoted,
      verified: status === 'accepted',
      status,
      createdAt: formatRelativeTime(createdAtMs),
      createdAtMs,
      answerId,
      answerText: answerTextRaw,
      answererId,
      answererName,
      answeredAtMs,
      voteEndsAtMs,
      liveAnswerStatus,
      upVotes,
      downVotes,
      userAnswerVote,
      resolutionNote:
        typeof rec.resolutionNote === 'string' && rec.resolutionNote.trim()
          ? rec.resolutionNote.trim()
          : undefined,
    });
  }

  return parsed.sort((a, b) => (b.createdAtMs ?? 0) - (a.createdAtMs ?? 0));
}

/**
 * Broadcasts a live question/message to Firebase Realtime Database under
 * `rooms/{sharedRoomId}/messages/{messageId}` with full sender & room metadata.
 */
export async function sendRoomMessageToFirebase(params: {
  roomId: string;
  roomTitle: string;
  id: string;
  senderId: string;
  sender: string;
  text: string;
  createdAtMs: number;
  onError?: (errorMessage: string) => void;
}): Promise<{ ok: boolean; error?: string }> {
  if (!isFirebaseConfigured()) {
    const msg = 'Firebase is not configured (.env credentials missing).';
    params.onError?.(msg);
    return { ok: false, error: msg };
  }
  const db = getRealtimeDb();
  if (!db) {
    const msg = 'Firebase Realtime Database instance unavailable.';
    params.onError?.(msg);
    return { ok: false, error: msg };
  }

  const normalizedRoomId = normalizeMessageRoomId(params.roomId);
  const path = `rooms/${normalizedRoomId}/messages/${params.id}`;
  const messageRef = ref(db, path);
  try {
    await set(messageRef, {
      id: params.id,
      roomId: normalizedRoomId,
      roomTitle: params.roomTitle,
      senderId: params.senderId,
      sender: params.sender.trim() || 'Student Member',
      text: params.text.trim(),
      kind: 'question',
      isQuestion: true,
      votes: 0,
      upVotes: 0,
      downVotes: 0,
      createdAtMs: params.createdAtMs,
      serverCreatedAt: serverTimestamp(),
    });
    console.log(`[LiveMessages] write OK -> ${path}`);
    return { ok: true };
  } catch (err) {
    const formatted = formatFirebaseMessageError(err, path);
    console.error('[LiveMessages] write FAILED:', formatted);
    params.onError?.(formatted);
    return { ok: false, error: formatted };
  }
}

export const ALREADY_ANSWERED_ERROR =
  'This question has already been answered by someone else.';

export interface LiveAnswerSubmitResult {
  ok: boolean;
  alreadyAnswered?: boolean;
  error?: string;
}

function recordAlreadyHasAnswer(rec: Record<string, unknown>): boolean {
  if (typeof rec.answerText === 'string' && rec.answerText.trim().length > 0) {
    return true;
  }
  if (typeof rec.answerId === 'string' && rec.answerId.trim().length > 0) {
    return true;
  }
  if (rec.answer && typeof rec.answer === 'object') {
    const nested = rec.answer as Record<string, unknown>;
    if (typeof nested.text === 'string' && nested.text.trim().length > 0) {
      return true;
    }
    if (typeof nested.id === 'string' && nested.id.trim().length > 0) {
      return true;
    }
  }
  return false;
}

/**
 * Atomically submits the ONLY allowed answer + 30-second voting deadline onto
 * `rooms/{sharedRoomId}/messages/{messageId}` via Firebase `runTransaction`.
 * If another participant has already answered this question, aborts without
 * overwriting and returns `{ ok: false, alreadyAnswered: true }`.
 */
export async function submitRoomAnswerToFirebase(params: {
  roomId: string;
  messageId: string;
  answerId: string;
  answerText: string;
  answererId: string;
  answererName: string;
  voteEndsAtMs: number;
}): Promise<LiveAnswerSubmitResult> {
  if (!isFirebaseConfigured()) {
    return { ok: true };
  }
  const db = getRealtimeDb();
  if (!db) {
    return { ok: true };
  }

  const now = Date.now();
  const cleanAnswer = params.answerText.trim();
  const cleanName = params.answererName.trim() || 'Student Member';
  const normalizedRoomId = normalizeMessageRoomId(params.roomId);
  const path = `rooms/${normalizedRoomId}/messages/${params.messageId}`;
  const messageRef = ref(db, path);

  try {
    // Pre-fetch from server so we avoid RTDB's speculative-null abort pitfall
    const preSnap = await get(messageRef);
    const preVal = preSnap.exists() ? preSnap.val() : null;
    const preRecord =
      preVal && typeof preVal === 'object'
        ? (preVal as Record<string, unknown>)
        : null;

    if (preRecord && recordAlreadyHasAnswer(preRecord)) {
      return {
        ok: false,
        alreadyAnswered: true,
        error: ALREADY_ANSWERED_ERROR,
      };
    }

    const answerPayload = {
      answer: {
        id: params.answerId,
        text: cleanAnswer,
        answererId: params.answererId,
        answererName: cleanName,
        answeredAtMs: now,
        voteEndsAtMs: params.voteEndsAtMs,
      },
      answerId: params.answerId,
      answerText: cleanAnswer,
      answererId: params.answererId,
      answererName: cleanName,
      answeredAtMs: now,
      voteEndsAtMs: params.voteEndsAtMs,
      status: 'voting' as const,
      upVotes: 0,
      downVotes: 0,
      answerVotes: null,
      resolutionNote: null,
    };

    let abortedAlreadyAnswered = false;
    const txResult = await runTransaction(messageRef, (current) => {
      const base =
        current && typeof current === 'object'
          ? (current as Record<string, unknown>)
          : preRecord;

      if (!base) {
        // Question node does not exist on server yet — abort cleanly
        return;
      }

      if (recordAlreadyHasAnswer(base)) {
        abortedAlreadyAnswered = true;
        return;
      }

      abortedAlreadyAnswered = false;
      return {
        ...base,
        ...answerPayload,
      };
    });

    if (abortedAlreadyAnswered) {
      return {
        ok: false,
        alreadyAnswered: true,
        error: ALREADY_ANSWERED_ERROR,
      };
    }

    if (!txResult.committed) {
      // Re-check snapshot to distinguish an already-answered race from another failure
      const postVal = txResult.snapshot?.val();
      if (
        postVal &&
        typeof postVal === 'object' &&
        recordAlreadyHasAnswer(postVal as Record<string, unknown>)
      ) {
        return {
          ok: false,
          alreadyAnswered: true,
          error: ALREADY_ANSWERED_ERROR,
        };
      }
      return {
        ok: false,
        error: 'Could not submit your answer. Please try again.',
      };
    }

    console.log(`[LiveMessages] atomic single-answer lock claimed -> ${path}`);
    return { ok: true };
  } catch (err) {
    const formatted = formatFirebaseMessageError(err, path);
    console.error('[LiveMessages] Failed to sync live answer:', formatted);
    return { ok: false, error: formatted };
  }
}

/**
 * Atomically records or toggles a participant's helpful/not-helpful vote during
 * the 30-second live answer vote window on `rooms/{sharedRoomId}/messages/{messageId}`.
 */
export async function voteRoomAnswerInFirebase(params: {
  roomId: string;
  messageId: string;
  voterId: string;
  choice: LiveVoteChoice;
}): Promise<void> {
  if (!isFirebaseConfigured()) return;
  const db = getRealtimeDb();
  if (!db) return;

  const normalizedRoomId = normalizeMessageRoomId(params.roomId);
  const messageRef = ref(
    db,
    `rooms/${normalizedRoomId}/messages/${params.messageId}`
  );
  try {
    await runTransaction(messageRef, (current) => {
      if (!current || typeof current !== 'object') return current;
      const rec = current as Record<string, unknown>;
      if (rec.status !== 'voting') return current;

      const existingVotes =
        rec.answerVotes && typeof rec.answerVotes === 'object'
          ? { ...(rec.answerVotes as Record<string, LiveVoteChoice>) }
          : {};

      if (existingVotes[params.voterId] === params.choice) {
        delete existingVotes[params.voterId];
      } else {
        existingVotes[params.voterId] = params.choice;
      }

      let upVotes = 0;
      let downVotes = 0;
      for (const vote of Object.values(existingVotes)) {
        if (vote === 'up') upVotes += 1;
        else if (vote === 'down') downVotes += 1;
      }

      return {
        ...rec,
        answerVotes: Object.keys(existingVotes).length > 0 ? existingVotes : null,
        upVotes,
        downVotes,
      };
    });
  } catch (err) {
    console.warn('[LiveMessages] Failed to sync live answer vote:', err);
  }
}

/**
 * Finalizes a live answer's 30-second vote outcome (`accepted` or `discarded`)
 * on `rooms/{sharedRoomId}/messages/{messageId}` across all devices.
 */
export async function resolveRoomAnswerInFirebase(params: {
  roomId: string;
  messageId: string;
  status: 'accepted' | 'discarded';
  upVotes: number;
  downVotes: number;
  resolutionNote: string;
}): Promise<void> {
  if (!isFirebaseConfigured()) return;
  const db = getRealtimeDb();
  if (!db) return;

  const normalizedRoomId = normalizeMessageRoomId(params.roomId);
  const messageRef = ref(
    db,
    `rooms/${normalizedRoomId}/messages/${params.messageId}`
  );
  try {
    await update(messageRef, {
      status: params.status,
      upVotes: params.upVotes,
      downVotes: params.downVotes,
      resolutionNote: params.resolutionNote,
    });
  } catch (err) {
    console.warn('[LiveMessages] Failed to resolve live answer:', err);
  }
}

/**
 * Toggles a participant's upvote on a question in the live chat list.
 */
export async function toggleRoomQuestionVoteInFirebase(params: {
  roomId: string;
  messageId: string;
  voterId: string;
}): Promise<void> {
  if (!isFirebaseConfigured()) return;
  const db = getRealtimeDb();
  if (!db) return;

  const normalizedRoomId = normalizeMessageRoomId(params.roomId);
  const messageRef = ref(
    db,
    `rooms/${normalizedRoomId}/messages/${params.messageId}`
  );
  try {
    await runTransaction(messageRef, (current) => {
      if (!current || typeof current !== 'object') return current;
      const rec = current as Record<string, unknown>;
      const existing =
        rec.questionVotes && typeof rec.questionVotes === 'object'
          ? { ...(rec.questionVotes as Record<string, boolean>) }
          : {};
      if (existing[params.voterId]) {
        delete existing[params.voterId];
      } else {
        existing[params.voterId] = true;
      }
      const votes = Object.values(existing).filter(Boolean).length;
      return {
        ...rec,
        questionVotes: Object.keys(existing).length > 0 ? existing : null,
        votes,
      };
    });
  } catch (err) {
    console.warn('[LiveMessages] Failed to toggle question vote:', err);
  }
}

/**
 * Subscribes in real time to `rooms/{roomId}/messages` so all connected peers
 * receive newly broadcast questions, answers, and votes immediately.
 */
export function subscribeToRoomMessages(params: {
  roomId: string;
  currentUserId: string;
  onMessagesChange: (messages: SyncedRoomMessage[]) => void;
  onError?: (errorMessage: string) => void;
}): () => void {
  const { roomId, currentUserId, onMessagesChange, onError } = params;
  if (!isFirebaseConfigured() || !roomId) {
    return () => {};
  }

  const db = getRealtimeDb();
  if (!db) {
    return () => {};
  }

  const normalizedRoomId = normalizeMessageRoomId(roomId);
  const path = `rooms/${normalizedRoomId}/messages`;
  const messagesRef = ref(db, path);
  console.log(`[LiveMessages] subscribing -> ${path}`);
  const unsub = onValue(
    messagesRef,
    (snapshot) => {
      onError?.('');
      onMessagesChange(
        parseRoomMessagesSnapshot(snapshot, normalizedRoomId, currentUserId)
      );
    },
    (error) => {
      const formatted = formatFirebaseMessageError(error, path);
      console.error('[LiveMessages] subscription FAILED:', formatted);
      onError?.(formatted);
    }
  );

  return () => {
    unsub();
  };
}

/**
 * Subscribes to `rooms/{sharedRoomId}/messages` across multiple rooms so Peer Q&A
 * automatically mirrors questions & answers posted across devices.
 */
export function subscribeToMultipleRoomMessages(params: {
  roomIds: ReadonlyArray<string>;
  currentUserId: string;
  onAllMessagesChange: (messagesByRoomId: Record<string, SyncedRoomMessage[]>) => void;
}): () => void {
  const { roomIds, currentUserId, onAllMessagesChange } = params;
  const uniqueIds = Array.from(
    new Set(
      roomIds
        .map((id) => (id.trim() ? normalizeMessageRoomId(id) : ''))
        .filter(Boolean)
    )
  );
  if (uniqueIds.length === 0 || !isFirebaseConfigured()) {
    return () => {};
  }

  const db = getRealtimeDb();
  if (!db) {
    return () => {};
  }

  let disposed = false;
  const map: Record<string, SyncedRoomMessage[]> = {};

  const unsubscribers = uniqueIds.map((normalizedRoomId) => {
    const messagesRef = ref(db, `rooms/${normalizedRoomId}/messages`);
    return onValue(
      messagesRef,
      (snapshot) => {
        if (disposed) return;
        map[normalizedRoomId] = parseRoomMessagesSnapshot(
          snapshot,
          normalizedRoomId,
          currentUserId
        );
        onAllMessagesChange({ ...map });
      },
      (error) => {
        console.warn(
          `[LiveMessages] multi-room sub error on rooms/${normalizedRoomId}/messages:`,
          error?.message
        );
      }
    );
  });

  return () => {
    disposed = true;
    for (const unsub of unsubscribers) {
      unsub();
    }
  };
}
