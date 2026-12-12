import { ACADEMIC_MAJOR_OPTIONS } from '../storage/storage';
import { RoomCategory, StudyMode, StudyParticipant } from '../types/studyble';

export const AMBIENT_BOT_COUNT = 5;
export const BOT_HIDE_REAL_USER_THRESHOLD = 10;

const BOT_PROFILES_POOL: ReadonlyArray<{
  name: string;
  avatarEmoji: string;
  studyMode: StudyMode;
  level: number;
}> = [
  { name: 'Alya Pratiwi', avatarEmoji: '🦊', studyMode: 'desk', level: 6 },
  { name: 'Raka Pratama', avatarEmoji: '🦉', studyMode: 'avatar', level: 5 },
  { name: 'Nadia Putri', avatarEmoji: '🐻', studyMode: 'desk', level: 8 },
  { name: 'Dimas Saputra', avatarEmoji: '🐱', studyMode: 'avatar', level: 4 },
  { name: 'Hana Maulida', avatarEmoji: '🐰', studyMode: 'desk', level: 7 },
  { name: 'Farhan Hakim', avatarEmoji: '🐼', studyMode: 'avatar', level: 3 },
  { name: 'Citra Lestari', avatarEmoji: '🦋', studyMode: 'desk', level: 9 },
  { name: 'Bima Wijaya', avatarEmoji: '🐨', studyMode: 'avatar', level: 5 },
  { name: 'Salsa Ramadhani', avatarEmoji: '🐣', studyMode: 'desk', level: 6 },
  { name: 'Kevin Santoso', avatarEmoji: '🦁', studyMode: 'avatar', level: 4 },
  { name: 'Laras Permata', avatarEmoji: '🐢', studyMode: 'desk', level: 7 },
  { name: 'Tariq Fauzan', avatarEmoji: '🐙', studyMode: 'avatar', level: 5 },
  { name: 'Vina Anggraini', avatarEmoji: '🦊', studyMode: 'desk', level: 8 },
  { name: 'Iqbal Nugroho', avatarEmoji: '🦉', studyMode: 'avatar', level: 3 },
  { name: 'Yasmine Azzahra', avatarEmoji: '🐻', studyMode: 'desk', level: 6 },
  { name: 'Galih Setiawan', avatarEmoji: '🐼', studyMode: 'avatar', level: 4 },
];

const GENERAL_GOALS: ReadonlyArray<string> = [
  'Reviewing lecture notes',
  'Reading chapter 4',
  'Solving practice problems',
  'Summarizing key concepts',
  'Pomodoro focus sprint',
  'Outlining midterm notes',
  'Writing essay draft',
  'Reviewing flashcards',
];

const MAJOR_GOALS: ReadonlyArray<string> = [
  'Reviewing lecture notes',
  'Solving practice problems',
  'Reading chapter 4',
  'Summarizing key concepts',
  'Prepping exam sheet',
  'Working on case study',
  'Organizing study notes',
];

const COURSE_GOALS: ReadonlyArray<string> = [
  'Solving practice problems',
  'Reviewing lecture notes',
  'Reading chapter 4',
  'Practicing quiz sets',
  'Summarizing formulas',
  'Completing problem set',
];

const INTEREST_GOALS: ReadonlyArray<string> = [
  'Working on side project',
  'Deep-dive reading',
  'Sketching new ideas',
  'Reviewing tutorial notes',
  'Quiet creative sprint',
  'Organizing inspiration',
];

/**
 * Deterministic 32-bit FNV-1a hash so every device computes the exact same
 * ambient bot roster for a given room ID.
 */
function hashRoomSeed(input: string): number {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

/**
 * Deterministic Mulberry32 PRNG derived from a 32-bit seed.
 */
function createSeededRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pickUniqueIndices(total: number, count: number, rng: () => number): number[] {
  const pool = Array.from({ length: total }, (_, idx) => idx);
  const picked: number[] = [];
  const limit = Math.min(count, total);
  for (let i = 0; i < limit; i += 1) {
    const pickIdx = Math.floor(rng() * pool.length);
    picked.push(pool[pickIdx]);
    pool.splice(pickIdx, 1);
  }
  return picked;
}

function compactTopicLabel(title: string): string {
  const clean = title.trim();
  if (clean.length <= 14) return clean;
  const firstWords = clean.split(/\s+/).slice(0, 2).join(' ');
  return firstWords.length <= 16 ? firstWords : clean.slice(0, 14).trim();
}

export function getAmbientBotCountForRealUsers(realCount: number): number {
  const safeReal = Number.isFinite(realCount) ? Math.max(0, Math.floor(realCount)) : 0;
  return safeReal < BOT_HIDE_REAL_USER_THRESHOLD ? AMBIENT_BOT_COUNT : 0;
}

export function getDisplayedParticipantCount(realCount: number): number {
  const safeReal = Number.isFinite(realCount) ? Math.max(0, Math.floor(realCount)) : 0;
  return safeReal + getAmbientBotCountForRealUsers(safeReal);
}

/**
 * Generates deterministic, realistic client-side ambient study bots for a room.
 * Bots are NEVER written to Firebase RTDB:
 * - When `realCount < 10`, 5 deterministic bots appear alongside real participants.
 * - When `realCount >= 10`, 0 bots are shown (real participants only).
 */
export function getAmbientStudyBotsForRoom(params: {
  sharedRoomId: string;
  roomTitle: string;
  category: RoomCategory;
  majorName?: string;
  count: number;
}): StudyParticipant[] {
  const { sharedRoomId, roomTitle, category, majorName, count } = params;
  const targetCount = Math.max(0, Math.min(AMBIENT_BOT_COUNT, Math.floor(count)));
  if (targetCount === 0) return [];

  const seed = hashRoomSeed(`studyble-ambient-v1:${sharedRoomId}`);
  const rng = createSeededRng(seed);

  // Pick AMBIENT_BOT_COUNT bots in deterministic order so all users in the room see identical bots.
  const profileIndices = pickUniqueIndices(
    BOT_PROFILES_POOL.length,
    AMBIENT_BOT_COUNT,
    rng
  );
  const majorStartIdx = Math.floor(rng() * ACADEMIC_MAJOR_OPTIONS.length);
  const goalStartIdx = Math.floor(rng() * 17);
  const shortTopic = compactTopicLabel(roomTitle);

  const goalPool = majorName
    ? MAJOR_GOALS
    : category === 'Course'
    ? COURSE_GOALS
    : category === 'Interest'
    ? INTEREST_GOALS
    : GENERAL_GOALS;

  const bots: StudyParticipant[] = [];
  for (let i = 0; i < targetCount; i += 1) {
    const base = BOT_PROFILES_POOL[profileIndices[i]];
    const botMajor =
      majorName?.trim() ||
      ACADEMIC_MAJOR_OPTIONS[(majorStartIdx + i) % ACADEMIC_MAJOR_OPTIONS.length];

    let goalText = goalPool[(goalStartIdx + i) % goalPool.length];
    if (i === 0 && category === 'Course' && shortTopic) {
      goalText = `${shortTopic} notes`;
    } else if (i === 0 && category === 'Interest' && shortTopic) {
      goalText = `Exploring ${shortTopic}`;
    }

    bots.push({
      id: `ambient-bot-${sharedRoomId}-${i + 1}`,
      name: base.name,
      major: botMajor,
      studyMode: base.studyMode,
      level: base.level,
      points: base.level * 10 + ((seed + i * 3) % 9),
      weeklyHelpfulCount: 0,
      currentGoal: goalText,
      privateChatEnabled: false,
      avatarEmoji: base.avatarEmoji,
      isBot: true,
      isCurrentUser: false,
    });
  }

  return bots;
}
