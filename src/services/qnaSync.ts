import {
  DataSnapshot,
  onValue,
  ref,
  serverTimestamp,
  set,
} from 'firebase/database';
import { AnswerItem, QuestionItem } from '../types/studyble';
import { getRealtimeDb, isFirebaseConfigured } from './firebaseConfig';

const QNA_QUESTIONS_PATH = 'qna/questions';

interface SanitizedAnswerPayload {
  id: string;
  author: string;
  body: string;
  createdAt: string;
  verified: boolean;
  verifiedBy: string[];
}

interface SanitizedQuestionPayload {
  id: string;
  title: string;
  detail: string;
  topic: string;
  author: string;
  roomId: string | null;
  roomTitle: string;
  createdAt: string;
  createdAtMs: number;
  votes: number;
  verified: boolean;
  status: 'accepted' | 'discarded' | null;
  resolutionNote: string | null;
  answers: SanitizedAnswerPayload[];
  updatedAtMs: number;
}

function formatQnaSyncError(err: unknown, path: string): string {
  const raw =
    err instanceof Error
      ? err.message
      : typeof err === 'string'
      ? err
      : 'Firebase Q&A sync failed.';
  if (
    raw.toLowerCase().includes('permission_denied') ||
    raw.toLowerCase().includes('permission denied')
  ) {
    return `PERMISSION_DENIED on ${path} — publish database.rules.json in Firebase Console → Realtime Database → Rules.`;
  }
  return `${raw} (${path})`;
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

function sanitizeAnswerForWrite(answer: AnswerItem): SanitizedAnswerPayload {
  return {
    id: answer.id.trim() || `a-${Date.now()}`,
    author: answer.author?.trim() || 'Student Member',
    body: answer.body.trim(),
    createdAt: answer.createdAt?.trim() || 'Just now',
    verified: Boolean(answer.verified),
    verifiedBy: Array.isArray(answer.verifiedBy)
      ? answer.verifiedBy
          .filter((name): name is string => typeof name === 'string')
          .map((name) => name.trim())
          .filter(Boolean)
      : [],
  };
}

function sanitizeQuestionForWrite(
  question: QuestionItem
): SanitizedQuestionPayload {
  const cleanTopic = question.topic?.trim() || 'General';
  const createdAtMs =
    typeof question.createdAtMs === 'number' &&
    Number.isFinite(question.createdAtMs)
      ? question.createdAtMs
      : Date.now();
  const status =
    question.status === 'accepted' || question.status === 'discarded'
      ? question.status
      : null;

  return {
    id: question.id.trim(),
    title: question.title.trim(),
    detail: question.detail?.trim() ?? '',
    topic: cleanTopic,
    author: question.author?.trim() || 'Student Member',
    roomId: question.roomId?.trim() || null,
    roomTitle: question.roomTitle?.trim() || cleanTopic,
    createdAt: question.createdAt?.trim() || 'Just now',
    createdAtMs,
    votes:
      typeof question.votes === 'number' && Number.isFinite(question.votes)
        ? Math.max(0, Math.floor(question.votes))
        : 0,
    verified: Boolean(question.verified),
    status,
    resolutionNote: question.resolutionNote?.trim() || null,
    answers: Array.isArray(question.answers)
      ? question.answers
          .filter((ans) => Boolean(ans && typeof ans.body === 'string' && ans.body.trim()))
          .map(sanitizeAnswerForWrite)
      : [],
    updatedAtMs: Date.now(),
  };
}

function parseAnswersList(rawAnswers: unknown): AnswerItem[] {
  if (!rawAnswers) return [];
  const entries = Array.isArray(rawAnswers)
    ? rawAnswers
    : typeof rawAnswers === 'object'
    ? Object.values(rawAnswers as Record<string, unknown>)
    : [];

  const parsed: AnswerItem[] = [];
  const seenIds = new Set<string>();

  for (const item of entries) {
    if (!item || typeof item !== 'object') continue;
    const rec = item as Partial<AnswerItem>;
    const body = typeof rec.body === 'string' ? rec.body.trim() : '';
    if (!body) continue;

    const id =
      typeof rec.id === 'string' && rec.id.trim().length > 0
        ? rec.id.trim()
        : `a-remote-${parsed.length}`;
    if (seenIds.has(id)) continue;
    seenIds.add(id);

    const verifiedByRaw = Array.isArray(rec.verifiedBy)
      ? rec.verifiedBy
      : rec.verifiedBy && typeof rec.verifiedBy === 'object'
      ? Object.values(rec.verifiedBy as Record<string, unknown>)
      : [];
    const verifiedBy = verifiedByRaw
      .filter((v): v is string => typeof v === 'string')
      .map((v) => v.trim())
      .filter(Boolean);

    parsed.push({
      id,
      author:
        typeof rec.author === 'string' && rec.author.trim().length > 0
          ? rec.author.trim()
          : 'Student Member',
      body,
      createdAt:
        typeof rec.createdAt === 'string' && rec.createdAt.trim().length > 0
          ? rec.createdAt.trim()
          : 'Just now',
      verified: Boolean(rec.verified),
      ...(verifiedBy.length > 0 ? { verifiedBy } : {}),
    });
  }

  return parsed;
}

function parseGlobalQuestionsSnapshot(snapshot: DataSnapshot): QuestionItem[] {
  const raw = snapshot.val();
  if (!raw || typeof raw !== 'object') {
    return [];
  }

  const parsed: QuestionItem[] = [];
  for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
    if (!value || typeof value !== 'object') continue;
    const rec = value as Partial<SanitizedQuestionPayload>;
    const title = typeof rec.title === 'string' ? rec.title.trim() : '';
    if (!title) continue;

    const id =
      typeof rec.id === 'string' && rec.id.trim().length > 0
        ? rec.id.trim()
        : key;
    const topic =
      typeof rec.topic === 'string' && rec.topic.trim().length > 0
        ? rec.topic.trim()
        : 'General';
    const createdAtMs =
      typeof rec.createdAtMs === 'number' && Number.isFinite(rec.createdAtMs)
        ? rec.createdAtMs
        : undefined;
    const createdAt =
      createdAtMs !== undefined
        ? formatRelativeTime(createdAtMs)
        : typeof rec.createdAt === 'string' && rec.createdAt.trim().length > 0
        ? rec.createdAt.trim()
        : 'Just now';

    const status =
      rec.status === 'accepted' || rec.status === 'discarded'
        ? rec.status
        : undefined;
    const answers = parseAnswersList(rec.answers);
    const hasVerifiedAnswer = answers.some((a) => a.verified);

    parsed.push({
      id,
      title,
      detail: typeof rec.detail === 'string' ? rec.detail.trim() : '',
      topic,
      author:
        typeof rec.author === 'string' && rec.author.trim().length > 0
          ? rec.author.trim()
          : 'Student Member',
      ...(typeof rec.roomId === 'string' && rec.roomId.trim().length > 0
        ? { roomId: rec.roomId.trim() }
        : {}),
      roomTitle:
        typeof rec.roomTitle === 'string' && rec.roomTitle.trim().length > 0
          ? rec.roomTitle.trim()
          : topic,
      createdAt,
      ...(createdAtMs !== undefined ? { createdAtMs } : {}),
      votes:
        typeof rec.votes === 'number' && Number.isFinite(rec.votes)
          ? Math.max(0, Math.floor(rec.votes))
          : 0,
      hasVoted: false,
      verified: Boolean(rec.verified) || hasVerifiedAnswer,
      ...(status ? { status } : {}),
      ...(typeof rec.resolutionNote === 'string' &&
      rec.resolutionNote.trim().length > 0
        ? { resolutionNote: rec.resolutionNote.trim() }
        : {}),
      answers,
    });
  }

  return parsed.sort((a, b) => (b.createdAtMs ?? 0) - (a.createdAtMs ?? 0));
}

function mergeAnswerArrays(
  localAnswers: AnswerItem[],
  remoteAnswers: AnswerItem[]
): AnswerItem[] {
  const byId = new Map<string, AnswerItem>();

  for (const ans of remoteAnswers) {
    byId.set(ans.id, ans);
  }

  for (const localAns of localAnswers) {
    const existing = byId.get(localAns.id);
    if (!existing) {
      byId.set(localAns.id, localAns);
    } else {
      const mergedVerifiers = Array.from(
        new Set([
          ...(existing.verifiedBy ?? []),
          ...(localAns.verifiedBy ?? []),
        ])
      );
      byId.set(localAns.id, {
        ...existing,
        verified: Boolean(existing.verified || localAns.verified),
        ...(mergedVerifiers.length > 0 ? { verifiedBy: mergedVerifiers } : {}),
      });
    }
  }

  return Array.from(byId.values());
}

/**
 * Merges incoming Firebase global Q&A items with local cached items,
 * deduplicating by `id`, merging `answers` by `answer.id`, and sorting newest-first.
 */
export function mergeQuestionLists(
  localList: QuestionItem[],
  remoteList: QuestionItem[]
): QuestionItem[] {
  const byId = new Map<string, QuestionItem>();

  for (const localQ of localList) {
    byId.set(localQ.id, localQ);
  }

  for (const remoteQ of remoteList) {
    const localQ = byId.get(remoteQ.id);
    if (!localQ) {
      byId.set(remoteQ.id, remoteQ);
    } else {
      const mergedAnswers = mergeAnswerArrays(localQ.answers, remoteQ.answers);
      byId.set(remoteQ.id, {
        ...localQ,
        ...remoteQ,
        // Preserve per-device local vote flag while taking the highest synced vote count
        hasVoted: localQ.hasVoted,
        votes: Math.max(localQ.votes, remoteQ.votes),
        verified:
          Boolean(localQ.verified || remoteQ.verified) ||
          mergedAnswers.some((a) => a.verified),
        status: remoteQ.status ?? localQ.status,
        resolutionNote: remoteQ.resolutionNote ?? localQ.resolutionNote,
        answers: mergedAnswers,
      });
    }
  }

  return Array.from(byId.values()).sort(
    (a, b) => (b.createdAtMs ?? 0) - (a.createdAtMs ?? 0)
  );
}

/**
 * Writes or updates a global Q&A question at `qna/questions/${question.id}`
 * in Firebase Realtime Database (sanitizing all `undefined` fields).
 */
export async function publishGlobalQuestion(
  question: QuestionItem
): Promise<{ ok: boolean; error?: string }> {
  if (!isFirebaseConfigured()) {
    return { ok: false, error: 'Firebase is not configured.' };
  }
  const db = getRealtimeDb();
  if (!db) {
    return { ok: false, error: 'Firebase Realtime Database unavailable.' };
  }
  const cleanId = question.id.trim();
  if (!cleanId || !question.title.trim()) {
    return { ok: false, error: 'Invalid question payload.' };
  }

  const path = `${QNA_QUESTIONS_PATH}/${cleanId}`;
  const questionRef = ref(db, path);
  try {
    await set(questionRef, {
      ...sanitizeQuestionForWrite(question),
      serverUpdatedAt: serverTimestamp(),
    });
    console.log(`[QnASync] question write OK -> ${path}`);
    return { ok: true };
  } catch (err) {
    const formatted = formatQnaSyncError(err, path);
    console.error('[QnASync] question write FAILED:', formatted);
    return { ok: false, error: formatted };
  }
}

/**
 * Updates `qna/questions/${questionId}/answers` in Firebase Realtime Database
 * so newly posted or verified answers appear across all accounts in real time.
 */
export async function publishQuestionAnswer(
  questionId: string,
  answers: AnswerItem[]
): Promise<{ ok: boolean; error?: string }> {
  if (!isFirebaseConfigured()) {
    return { ok: false, error: 'Firebase is not configured.' };
  }
  const db = getRealtimeDb();
  if (!db) {
    return { ok: false, error: 'Firebase Realtime Database unavailable.' };
  }
  const cleanId = questionId.trim();
  if (!cleanId) {
    return { ok: false, error: 'Invalid questionId.' };
  }

  const sanitizedAnswers = answers
    .filter((ans) => Boolean(ans && typeof ans.body === 'string' && ans.body.trim()))
    .map(sanitizeAnswerForWrite);

  const path = `${QNA_QUESTIONS_PATH}/${cleanId}/answers`;
  const answersRef = ref(db, path);
  try {
    await set(answersRef, sanitizedAnswers);
    console.log(`[QnASync] answers write OK -> ${path}`);
    return { ok: true };
  } catch (err) {
    const formatted = formatQnaSyncError(err, path);
    console.error('[QnASync] answers write FAILED:', formatted);
    return { ok: false, error: formatted };
  }
}

/**
 * Subscribes in real time via `onValue` to `qna/questions` in Firebase RTDB
 * so all connected users receive global Q&A questions and answers live.
 */
export function subscribeToGlobalQuestions(
  onQuestionsChange: (questions: QuestionItem[]) => void,
  onError?: (errorMessage: string) => void
): () => void {
  if (!isFirebaseConfigured()) {
    return () => {};
  }
  const db = getRealtimeDb();
  if (!db) {
    return () => {};
  }

  const questionsRef = ref(db, QNA_QUESTIONS_PATH);
  console.log(`[QnASync] subscribing -> ${QNA_QUESTIONS_PATH}`);
  const unsub = onValue(
    questionsRef,
    (snapshot) => {
      onError?.('');
      onQuestionsChange(parseGlobalQuestionsSnapshot(snapshot));
    },
    (error) => {
      const formatted = formatQnaSyncError(error, QNA_QUESTIONS_PATH);
      console.error('[QnASync] subscription FAILED:', formatted);
      onError?.(formatted);
    }
  );

  return () => {
    unsub();
  };
}
