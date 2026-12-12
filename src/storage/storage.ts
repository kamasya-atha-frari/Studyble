import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  AccountProvider,
  ActiveLiveAnswer,
  ActiveLiveQuestion,
  AmbientChannelKey,
  AmbientMixerState,
  LiveAnswerStatus,
  LiveMessageItem,
  LiveMessageKind,
  LiveVoteChoice,
  QuestionItem,
  RoomCategory,
  SavedAccount,
  StudyMode,
  StudyParticipant,
  StudyProfileState,
  StudyRoom,
} from '../types/studyble';

export const VERIFIED_VOTE_THRESHOLD = 3;
export const GENERAL_ROOM_ID = 'general';

export const ACADEMIC_MAJOR_OPTIONS: ReadonlyArray<string> = [
  'Information Systems Management',
  'Computer Science',
  'Economics',
  'Business',
  'Psychology',
  'Mathematics',
  'Statistics',
  'Visual Communication Design',
];

export function slugifyRoomKey(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
}

/**
 * Deterministic shared room IDs so any two users selecting the same
 * Major, Course, or Interest always connect to the exact same Firebase RTDB node:
 * - General:  rooms/general/participants
 * - Major:    rooms/major-<slug>/participants
 * - Course:   rooms/course-<slug>/participants
 * - Interest: rooms/interest-<slug>/participants
 */
export function getMajorRoomId(majorName: string): string {
  const slug = slugifyRoomKey(majorName) || 'general';
  return `major-${slug}`;
}

export function getCourseRoomId(courseName: string): string {
  const slug = slugifyRoomKey(courseName) || 'course';
  return `course-${slug}`;
}

export function getInterestRoomId(interestName: string): string {
  const slug = slugifyRoomKey(interestName) || 'interest';
  return `interest-${slug}`;
}

const MAJOR_COVER_BY_ID: Record<string, string> = {
  'major-information-systems-management':
    'https://images.unsplash.com/photo-1551288049-bebda4e38f71?auto=format&fit=crop&w=700&q=80',
  'major-computer-science':
    'https://images.unsplash.com/photo-1517694712202-14dd9538aa97?auto=format&fit=crop&w=700&q=80',
  'major-economics':
    'https://images.unsplash.com/photo-1454165804606-c3d57bc86b40?auto=format&fit=crop&w=700&q=80',
  'major-business':
    'https://images.unsplash.com/photo-1507679799987-c73779587ccf?auto=format&fit=crop&w=700&q=80',
  'major-psychology':
    'https://images.unsplash.com/photo-1523240795612-9a054b0db644?auto=format&fit=crop&w=700&q=80',
  'major-mathematics':
    'https://images.unsplash.com/photo-1509228468518-180dd4864904?auto=format&fit=crop&w=700&q=80',
  'major-statistics':
    'https://images.unsplash.com/photo-1543286386-713bdd548da4?auto=format&fit=crop&w=700&q=80',
  'major-visual-communication-design':
    'https://images.unsplash.com/photo-1513364776144-60967b0f800f?auto=format&fit=crop&w=700&q=80',
};

const FALLBACK_MAJOR_COVERS: ReadonlyArray<string> = [
  'https://images.unsplash.com/photo-1523240795612-9a054b0db644?auto=format&fit=crop&w=700&q=80',
  'https://images.unsplash.com/photo-1509228468518-180dd4864904?auto=format&fit=crop&w=700&q=80',
  'https://images.unsplash.com/photo-1454165804606-c3d57bc86b40?auto=format&fit=crop&w=700&q=80',
];

function getMajorCoverUrl(majorName: string, index = 0): string {
  const id = getMajorRoomId(majorName);
  return (
    MAJOR_COVER_BY_ID[id] ??
    FALLBACK_MAJOR_COVERS[index % FALLBACK_MAJOR_COVERS.length]
  );
}

export function buildMajorLiveRoom(majorName: string, index = 0): StudyRoom {
  const cleanMajor = majorName.trim();
  const id = getMajorRoomId(cleanMajor);
  return {
    id,
    title: cleanMajor,
    category: 'General',
    majorName: cleanMajor,
    coverImageUrl: getMajorCoverUrl(cleanMajor, index),
    activeStudents: 0,
    focusMinutes: 25,
    isJoined: false,
    participants: [],
    messages: [],
  };
}

export function buildMajorLiveRooms(extraMajor?: string): StudyRoom[] {
  const majors: string[] = [...ACADEMIC_MAJOR_OPTIONS];
  const cleanExtra = extraMajor?.trim();
  if (
    cleanExtra &&
    !majors.some((m) => m.toLowerCase() === cleanExtra.toLowerCase())
  ) {
    majors.push(cleanExtra);
  }
  return majors.map((major, idx) => buildMajorLiveRoom(major, idx));
}

const KEYS = {
  ROOMS: '@studyble_rooms_v5',
  QUESTIONS: '@studyble_questions_v5',
  PROFILE: '@studyble_profile_v5',
  USERNAME_PROFILES: '@studyble_username_profiles_v1',
  ACTIVE_SESSION: '@studyble_active_session_v1',
  SAVED_ACCOUNTS: '@studyble_saved_accounts_v1',
  BREAK_END_AT: '@studyble_break_end_at_ms_v1',
  DEVICE_USER_ID: '@studyble_device_user_id_v1',
} as const;

export type RegisteredUserProfiles = Record<string, StudyProfileState>;

export interface ActiveSessionState {
  activeUsername: string;
  hasSignedIn: boolean;
}

export function normalizeUsernameKey(username: string): string {
  return username.trim().toLowerCase();
}

const VALID_CATEGORIES: ReadonlyArray<RoomCategory> = [
  'General',
  'Course',
  'Interest',
];

const VALID_STUDY_MODES: ReadonlyArray<StudyMode> = [
  'avatar',
  'desk',
  'face',
];

const AMBIENT_KEYS: ReadonlyArray<AmbientChannelKey> = [
  'rain',
  'keyboard',
  'paper',
  'cafe',
];

export const INITIAL_AMBIENT_MIXER: AmbientMixerState = {
  rain: { active: false, level: 50 },
  keyboard: { active: false, level: 40 },
  paper: { active: false, level: 30 },
  cafe: { active: false, level: 45 },
};

export const STUDY_COMPANION_BOTS: StudyParticipant[] = [
  {
    id: 'bot-companion-1',
    name: 'Study Companion 1',
    studyMode: 'desk',
    level: 5,
    points: 50,
    weeklyHelpfulCount: 0,
    specialistBadge: 'Quiet Companion',
    currentGoal: 'Reviewing lecture notes quietly',
    privateChatEnabled: false,
    avatarEmoji: '☕',
    isBot: true,
  },
  {
    id: 'bot-companion-2',
    name: 'Study Companion 2',
    studyMode: 'avatar',
    level: 4,
    points: 40,
    weeklyHelpfulCount: 0,
    specialistBadge: 'Study Buddy',
    currentGoal: 'Outlining key formulas at a calm, steady pace',
    privateChatEnabled: false,
    avatarEmoji: '🍡',
    isBot: true,
  },
  {
    id: 'bot-companion-3',
    name: 'Study Companion 3',
    studyMode: 'desk',
    level: 6,
    points: 60,
    weeklyHelpfulCount: 0,
    specialistBadge: 'Focus Keeper',
    currentGoal: 'Staying on track for a 25-min focus block',
    privateChatEnabled: false,
    avatarEmoji: '🐱',
    isBot: true,
  },
  {
    id: 'bot-companion-4',
    name: 'Study Companion 4',
    studyMode: 'avatar',
    level: 3,
    points: 30,
    weeklyHelpfulCount: 0,
    specialistBadge: 'Reading Pal',
    currentGoal: 'Reading chapter highlights without distractions',
    privateChatEnabled: false,
    avatarEmoji: '📖',
    isBot: true,
  },
  {
    id: 'bot-companion-5',
    name: 'Study Companion 5',
    studyMode: 'face',
    level: 7,
    points: 70,
    weeklyHelpfulCount: 0,
    specialistBadge: 'Calm Host',
    currentGoal: 'Holding a cozy quiet room whenever peers are offline',
    privateChatEnabled: false,
    avatarEmoji: '🦉',
    isBot: true,
  },
];

export const INITIAL_ROOMS: StudyRoom[] = [
  {
    id: GENERAL_ROOM_ID,
    title: 'General Study Room',
    category: 'General',
    coverImageUrl:
      'https://images.unsplash.com/photo-1456513080510-7bf3a84b82f8?auto=format&fit=crop&w=700&q=80',
    activeStudents: 0,
    focusMinutes: 25,
    isJoined: false,
    participants: [],
    messages: [],
  },
];

export const INITIAL_QUESTIONS: QuestionItem[] = [];

export const INITIAL_PROFILE: StudyProfileState = {
  accountProvider: 'guest',
  accountEmail: '',
  accountLabel: '',
  onboardingCompleted: false,
  studentName: '',
  jurusan: '',
  courses: [],
  interests: [],
  goal: '',
  points: 0,
  completedSessions: 0,
  completedFocusMinutes: 0,
  defaultFocusMinutes: 25,
  studyMode: 'avatar',
  privateChatEnabled: false,
  privateChatMotif: '',
  specialistBadges: [],
  privateChatCooldowns: {},
  dailyVerifiedDate: '',
  dailyVerifiedCount: 0,
  verifiedItemIds: [],
  ambientMixer: INITIAL_AMBIENT_MIXER,
};

const LEGACY_ACADEMIC_TO_ENGLISH: Record<string, string> = {
  'manajemen sistem informasi': 'Information Systems Management',
  'teknik informatika': 'Computer Science',
  'ekonomi & bisnis': 'Economics',
  'economics & business': 'Economics',
  'economic & business': 'Economics',
  bisnis: 'Business',
  psikologi: 'Psychology',
  'matematika & statistika': 'Mathematics',
  'mathematics & statistics': 'Mathematics',
  'mathematic & statistics': 'Mathematics',
  'desain komunikasi visual': 'Visual Communication Design',
  ekonomi: 'Economics',
  manajemen: 'Management',
  matematika: 'Mathematics',
  statistik: 'Statistics',
  statistika: 'Statistics',
  'basis data': 'Database Systems',
  'sistem basis data': 'Database Systems',
  pemrograman: 'Programming',
  'algoritma & struktur data': 'Data Structures & Algorithms',
  'analisis bisnis': 'Business Analysis',
  'jaringan komputer': 'Computer Networks',
  'sistem operasi': 'Operating Systems',
  'pengembangan mobile': 'Mobile Development',
  akuntansi: 'Accounting',
  'keuangan korporat': 'Corporate Finance',
  'psikologi kognitif': 'Cognitive Psychology',
  'metodologi penelitian': 'Research Methods',
  'psikologi pendidikan': 'Educational Psychology',
  'psikologi sosial': 'Social Psychology',
  'kalkulus ii': 'Calculus II',
  'aljabar linear': 'Linear Algebra',
  probabilitas: 'Probability',
  tipografi: 'Typography',
  'ilustrasi digital': 'Digital Illustration',
  'sejarah seni': 'Art History',
};

function translateLegacyAcademicName(value: string): string {
  const trimmed = value.trim();
  if (!trimmed) return trimmed;
  return LEGACY_ACADEMIC_TO_ENGLISH[trimmed.toLowerCase()] ?? trimmed;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function normalizeMessage(raw: unknown, fallbackIndex: number): LiveMessageItem | null {
  if (!isRecord(raw)) return null;
  const text = typeof raw.text === 'string' ? raw.text.trim() : '';
  if (!text) return null;

  const votes =
    typeof raw.votes === 'number' && Number.isFinite(raw.votes)
      ? Math.max(0, Math.floor(raw.votes))
      : 0;

  let kind: LiveMessageKind = 'chat';
  if (raw.kind === 'question' || raw.kind === 'chat') {
    kind = raw.kind;
  } else if (typeof raw.isQuestion === 'boolean') {
    kind = raw.isQuestion ? 'question' : 'chat';
  }

  const status =
    raw.status === 'accepted' || raw.status === 'discarded'
      ? raw.status
      : undefined;

  return {
    id: typeof raw.id === 'string' && raw.id ? raw.id : `m-restored-${fallbackIndex}`,
    senderId:
      typeof raw.senderId === 'string' && raw.senderId.trim()
        ? raw.senderId.trim()
        : undefined,
    sender: typeof raw.sender === 'string' && raw.sender.trim() ? raw.sender.trim() : 'Student',
    text,
    kind,
    votes,
    hasVoted: Boolean(raw.hasVoted),
    verified: status === 'accepted' || votes >= VERIFIED_VOTE_THRESHOLD,
    createdAt: typeof raw.createdAt === 'string' && raw.createdAt ? raw.createdAt : 'Recently',
    createdAtMs:
      typeof raw.createdAtMs === 'number' && Number.isFinite(raw.createdAtMs)
        ? raw.createdAtMs
        : undefined,
    status,
    answerText:
      typeof raw.answerText === 'string' && raw.answerText.trim()
        ? raw.answerText.trim()
        : undefined,
    answererName:
      typeof raw.answererName === 'string' && raw.answererName.trim()
        ? raw.answererName.trim()
        : undefined,
    upVotes:
      typeof raw.upVotes === 'number' && Number.isFinite(raw.upVotes)
        ? Math.max(0, Math.floor(raw.upVotes))
        : undefined,
    downVotes:
      typeof raw.downVotes === 'number' && Number.isFinite(raw.downVotes)
        ? Math.max(0, Math.floor(raw.downVotes))
        : undefined,
    resolutionNote:
      typeof raw.resolutionNote === 'string' && raw.resolutionNote.trim()
        ? raw.resolutionNote.trim()
        : undefined,
  };
}

function normalizeParticipant(
  raw: unknown,
  fallbackIndex: number
): StudyParticipant | null {
  if (!isRecord(raw) || typeof raw.name !== 'string' || !raw.name.trim()) return null;

  const studyMode: StudyMode = VALID_STUDY_MODES.includes(raw.studyMode as StudyMode)
    ? (raw.studyMode as StudyMode)
    : 'avatar';

  const points =
    typeof raw.points === 'number' && Number.isFinite(raw.points)
      ? Math.max(0, Math.floor(raw.points))
      : 0;

  const level =
    typeof raw.level === 'number' && Number.isFinite(raw.level)
      ? Math.max(0, Math.floor(raw.level))
      : Math.floor(points / 10);

  return {
    id: typeof raw.id === 'string' && raw.id ? raw.id : `peer-${fallbackIndex}`,
    name: raw.name.trim(),
    studyMode,
    isCameraOn: Boolean(raw.isCameraOn),
    cameraMode:
      raw.cameraMode === 'front' ||
      raw.cameraMode === 'desk' ||
      raw.cameraMode === 'off'
        ? raw.cameraMode
        : 'off',
    level,
    points,
    weeklyHelpfulCount:
      typeof raw.weeklyHelpfulCount === 'number' && Number.isFinite(raw.weeklyHelpfulCount)
        ? Math.max(0, Math.floor(raw.weeklyHelpfulCount))
        : 0,
    specialistBadge:
      typeof raw.specialistBadge === 'string' && raw.specialistBadge.trim()
        ? raw.specialistBadge.trim()
        : undefined,
    currentGoal:
      typeof raw.currentGoal === 'string' && raw.currentGoal.trim()
        ? raw.currentGoal.trim()
        : 'Focusing quietly on today’s study target',
    privateChatEnabled: Boolean(raw.privateChatEnabled),
    privateChatMotif:
      typeof raw.privateChatMotif === 'string' && raw.privateChatMotif.trim()
        ? raw.privateChatMotif.trim()
        : undefined,
    avatarEmoji:
      typeof raw.avatarEmoji === 'string' && raw.avatarEmoji.trim()
        ? raw.avatarEmoji.trim()
        : '📚',
    major:
      typeof raw.major === 'string' && raw.major.trim()
        ? translateLegacyAcademicName(raw.major)
        : undefined,
    isBot: Boolean(raw.isBot),
    isCurrentUser: Boolean(raw.isCurrentUser),
  };
}

function normalizeRooms(raw: unknown): StudyRoom[] {
  if (!Array.isArray(raw)) return INITIAL_ROOMS;

  const parsed: StudyRoom[] = [];
  const seenIds = new Set<string>();
  for (let i = 0; i < raw.length; i += 1) {
    const item = raw[i];
    if (!isRecord(item) || typeof item.id !== 'string' || typeof item.title !== 'string') {
      continue;
    }

    const translatedTitle = translateLegacyAcademicName(item.title);
    const rawMajorName =
      typeof item.majorName === 'string' && item.majorName.trim()
        ? translateLegacyAcademicName(item.majorName)
        : undefined;
    const isLegacyMajorRoom =
      item.category === 'Major' ||
      item.id === 'room-3' ||
      item.id.startsWith('room-major-') ||
      item.id.startsWith('major-') ||
      Boolean(rawMajorName);

    // Keep all Major rooms inside the 'General' tab/page, each with its own canonical major-* room ID
    const category: RoomCategory = isLegacyMajorRoom
      ? 'General'
      : VALID_CATEGORIES.includes(item.category as RoomCategory)
      ? (item.category as RoomCategory)
      : 'General';

    const majorName = isLegacyMajorRoom
      ? rawMajorName ?? translatedTitle
      : undefined;

    // Canonical shared room IDs across all devices:
    // 'general', 'major-<slug>', 'course-<slug>', 'interest-<slug>'
    const normalizedRoomId = majorName
      ? getMajorRoomId(majorName)
      : category === 'Course'
      ? getCourseRoomId(translatedTitle)
      : category === 'Interest'
      ? getInterestRoomId(translatedTitle)
      : GENERAL_ROOM_ID;

    if (seenIds.has(normalizedRoomId)) {
      continue;
    }
    seenIds.add(normalizedRoomId);

    const rawMessages = Array.isArray(item.messages) ? item.messages : [];
    const messages = rawMessages
      .map((msg, idx) => normalizeMessage(msg, idx))
      .filter((msg): msg is LiveMessageItem => msg !== null);

    const seedMatch = INITIAL_ROOMS.find((seed) => seed.id === normalizedRoomId);
    const rawParticipants = Array.isArray(item.participants) ? item.participants : null;
    const normalizedParticipants = rawParticipants
      ? rawParticipants
          .map((p, idx) => normalizeParticipant(p, idx))
          .filter((p): p is StudyParticipant => p !== null)
      : seedMatch?.participants ?? [];
    // Keep General & Major rooms free of legacy static mock peers so Firebase RTDB counts stay accurate
    const participants =
      normalizedRoomId === GENERAL_ROOM_ID || Boolean(majorName)
        ? []
        : seedMatch &&
          seedMatch.id === 'room-1' &&
          normalizedParticipants.length < seedMatch.participants.length
        ? seedMatch.participants
        : normalizedParticipants;

    const rawActiveQ = isRecord(item.activeLiveQuestion)
      ? item.activeLiveQuestion
      : null;
    const activeLiveQuestion: ActiveLiveQuestion | null =
      rawActiveQ &&
      typeof rawActiveQ.id === 'string' &&
      typeof rawActiveQ.text === 'string' &&
      rawActiveQ.text.trim().length > 0
        ? {
            id: rawActiveQ.id,
            roomId: item.id,
            askerId:
              typeof rawActiveQ.askerId === 'string' && rawActiveQ.askerId.trim()
                ? rawActiveQ.askerId.trim()
                : undefined,
            askerName:
              typeof rawActiveQ.askerName === 'string' &&
              rawActiveQ.askerName.trim()
                ? rawActiveQ.askerName.trim()
                : 'Student',
            text: rawActiveQ.text.trim(),
            createdAt:
              typeof rawActiveQ.createdAt === 'string' && rawActiveQ.createdAt
                ? rawActiveQ.createdAt
                : 'Just now',
          }
        : null;

    const rawActiveA = isRecord(item.activeLiveAnswer)
      ? item.activeLiveAnswer
      : null;
    const validStatuses: ReadonlyArray<LiveAnswerStatus> = [
      'voting',
      'accepted',
      'discarded',
    ];
    const activeLiveAnswer: ActiveLiveAnswer | null =
      rawActiveA &&
      typeof rawActiveA.id === 'string' &&
      typeof rawActiveA.text === 'string' &&
      rawActiveA.text.trim().length > 0
        ? {
            id: rawActiveA.id,
            roomId: item.id,
            questionId:
              typeof rawActiveA.questionId === 'string'
                ? rawActiveA.questionId
                : '',
            questionText:
              typeof rawActiveA.questionText === 'string'
                ? rawActiveA.questionText
                : '',
            askerName:
              typeof rawActiveA.askerName === 'string'
                ? rawActiveA.askerName
                : 'Student',
            answererName:
              typeof rawActiveA.answererName === 'string'
                ? rawActiveA.answererName
                : 'Student',
            answererIsSelf: Boolean(rawActiveA.answererIsSelf),
            text: rawActiveA.text.trim(),
            upVotes:
              typeof rawActiveA.upVotes === 'number' &&
              Number.isFinite(rawActiveA.upVotes)
                ? Math.max(0, Math.floor(rawActiveA.upVotes))
                : 0,
            downVotes:
              typeof rawActiveA.downVotes === 'number' &&
              Number.isFinite(rawActiveA.downVotes)
                ? Math.max(0, Math.floor(rawActiveA.downVotes))
                : 0,
            userVote:
              rawActiveA.userVote === 'up' || rawActiveA.userVote === 'down'
                ? (rawActiveA.userVote as LiveVoteChoice)
                : null,
            voteEndsAtMs:
              typeof rawActiveA.voteEndsAtMs === 'number' &&
              Number.isFinite(rawActiveA.voteEndsAtMs)
                ? rawActiveA.voteEndsAtMs
                : 0,
            status: validStatuses.includes(
              rawActiveA.status as LiveAnswerStatus
            )
              ? (rawActiveA.status as LiveAnswerStatus)
              : 'voting',
            pointAwarded: Boolean(rawActiveA.pointAwarded),
            resolutionNote:
              typeof rawActiveA.resolutionNote === 'string'
                ? rawActiveA.resolutionNote
                : undefined,
          }
        : null;

    parsed.push({
      id: normalizedRoomId,
      title:
        normalizedRoomId === GENERAL_ROOM_ID &&
        (translatedTitle === 'Quiet Exam Prep & Pomodoro' ||
          translatedTitle === 'Quiet Library Desk')
          ? 'General Study Room'
          : majorName ?? translatedTitle,
      category,
      majorName,
      coverImageUrl:
        typeof item.coverImageUrl === 'string' && item.coverImageUrl.trim()
          ? item.coverImageUrl.trim()
          : seedMatch?.coverImageUrl ??
            (majorName ? getMajorCoverUrl(majorName, i) : undefined),
      activeStudents:
        normalizedRoomId === GENERAL_ROOM_ID || Boolean(majorName)
          ? 0
          : typeof item.activeStudents === 'number' &&
            Number.isFinite(item.activeStudents)
          ? Math.max(0, Math.floor(item.activeStudents))
          : 0,
      focusMinutes:
        typeof item.focusMinutes === 'number' && item.focusMinutes > 0
          ? Math.floor(item.focusMinutes)
          : 25,
      isJoined: Boolean(item.isJoined),
      messages,
      participants,
      activeLiveQuestion,
      activeLiveAnswer,
    });
  }

  if (parsed.length === 0) return INITIAL_ROOMS;

  // Ensure the open General room always exists on existing installs
  const result = [...parsed];
  const hasGeneralRoom = result.some((room) => room.id === GENERAL_ROOM_ID);
  if (!hasGeneralRoom) {
    const seedGeneral = INITIAL_ROOMS.find((room) => room.id === GENERAL_ROOM_ID);
    if (seedGeneral) {
      result.unshift({ ...seedGeneral });
    }
  }

  return result;
}

function normalizeCooldowns(raw: unknown): Record<string, number> {
  if (!isRecord(raw)) return {};
  const result: Record<string, number> = {};
  for (const [peerId, timestamp] of Object.entries(raw)) {
    if (typeof timestamp === 'number' && Number.isFinite(timestamp) && timestamp > 0) {
      result[peerId] = timestamp;
    }
  }
  return result;
}

function normalizeAmbientMixer(raw: unknown): AmbientMixerState {
  if (!isRecord(raw)) return INITIAL_AMBIENT_MIXER;

  const normalized: AmbientMixerState = {
    rain: { ...INITIAL_AMBIENT_MIXER.rain },
    keyboard: { ...INITIAL_AMBIENT_MIXER.keyboard },
    paper: { ...INITIAL_AMBIENT_MIXER.paper },
    cafe: { ...INITIAL_AMBIENT_MIXER.cafe },
  };

  for (const key of AMBIENT_KEYS) {
    const channel = raw[key];
    if (isRecord(channel)) {
      const level =
        typeof channel.level === 'number' && Number.isFinite(channel.level)
          ? Math.min(100, Math.max(0, Math.round(channel.level)))
          : normalized[key].level;
      normalized[key] = {
        active: Boolean(channel.active),
        level,
      };
    }
  }

  return normalized;
}

function normalizeProfile(raw: unknown): StudyProfileState {
  if (!isRecord(raw)) return INITIAL_PROFILE;

  const studyMode: StudyMode = VALID_STUDY_MODES.includes(raw.studyMode as StudyMode)
    ? (raw.studyMode as StudyMode)
    : INITIAL_PROFILE.studyMode;

  const specialistBadges = Array.isArray(raw.specialistBadges)
    ? Array.from(
        new Set(
          raw.specialistBadges
            .filter((b): b is string => typeof b === 'string' && b.trim().length > 0)
            .map((b) => b.trim())
        )
      )
    : INITIAL_PROFILE.specialistBadges;

  const completedSessions =
    typeof raw.completedSessions === 'number' && Number.isFinite(raw.completedSessions)
      ? Math.max(0, Math.floor(raw.completedSessions))
      : INITIAL_PROFILE.completedSessions;

  const completedFocusMinutes =
    typeof raw.completedFocusMinutes === 'number' &&
    Number.isFinite(raw.completedFocusMinutes)
      ? Math.max(0, Math.floor(raw.completedFocusMinutes))
      : completedSessions * 25;

  const accountProvider: AccountProvider =
    raw.accountProvider === 'guest' || raw.accountProvider === 'google'
      ? raw.accountProvider
      : INITIAL_PROFILE.accountProvider;

  const normalizeStringList = (
    value: unknown,
    fallback: string[]
  ): string[] => {
    if (!Array.isArray(value)) return fallback;
    return Array.from(
      new Set(
        value
          .filter((item): item is string => typeof item === 'string')
          .map((item) => item.trim())
          .filter((item) => item.length > 0)
      )
    );
  };

  return {
    accountProvider,
    accountEmail:
      typeof raw.accountEmail === 'string'
        ? raw.accountEmail.trim()
        : accountProvider === 'guest'
        ? ''
        : INITIAL_PROFILE.accountEmail,
    accountLabel:
      typeof raw.accountLabel === 'string' && raw.accountLabel.trim()
        ? raw.accountLabel.trim()
        : accountProvider === 'guest'
        ? 'Guest Demo'
        : INITIAL_PROFILE.accountLabel,
    onboardingCompleted: Boolean(raw.onboardingCompleted),
    studentName:
      typeof raw.studentName === 'string' && raw.studentName.trim()
        ? raw.studentName.trim()
        : INITIAL_PROFILE.studentName,
    jurusan:
      typeof raw.jurusan === 'string' && raw.jurusan.trim()
        ? translateLegacyAcademicName(raw.jurusan)
        : INITIAL_PROFILE.jurusan,
    courses: normalizeStringList(raw.courses, INITIAL_PROFILE.courses).map(
      translateLegacyAcademicName
    ),
    interests: normalizeStringList(raw.interests, INITIAL_PROFILE.interests),
    goal:
      typeof raw.goal === 'string' && raw.goal.trim()
        ? raw.goal.trim()
        : INITIAL_PROFILE.goal,
    points:
      typeof raw.points === 'number' && Number.isFinite(raw.points)
        ? Math.max(0, Math.floor(raw.points))
        : INITIAL_PROFILE.points,
    completedSessions,
    completedFocusMinutes,
    defaultFocusMinutes:
      typeof raw.defaultFocusMinutes === 'number' && raw.defaultFocusMinutes > 0
        ? Math.floor(raw.defaultFocusMinutes)
        : INITIAL_PROFILE.defaultFocusMinutes,
    studyMode,
    privateChatEnabled: Boolean(raw.privateChatEnabled),
    privateChatMotif:
      typeof raw.privateChatMotif === 'string' && raw.privateChatMotif.trim()
        ? raw.privateChatMotif.trim()
        : INITIAL_PROFILE.privateChatMotif,
    specialistBadges,
    privateChatCooldowns: normalizeCooldowns(raw.privateChatCooldowns),
    dailyVerifiedDate:
      typeof raw.dailyVerifiedDate === 'string' ? raw.dailyVerifiedDate : '',
    dailyVerifiedCount:
      typeof raw.dailyVerifiedCount === 'number' &&
      Number.isFinite(raw.dailyVerifiedCount)
        ? Math.max(0, Math.floor(raw.dailyVerifiedCount))
        : 0,
    verifiedItemIds: Array.isArray(raw.verifiedItemIds)
      ? Array.from(
          new Set(
            raw.verifiedItemIds.filter(
              (id): id is string => typeof id === 'string' && id.trim().length > 0
            )
          )
        )
      : [],
    ambientMixer: normalizeAmbientMixer(raw.ambientMixer),
  };
}

function normalizeQuestions(raw: unknown): QuestionItem[] {
  if (!Array.isArray(raw)) return INITIAL_QUESTIONS;
  return raw.filter(
    (q): q is QuestionItem =>
      isRecord(q) &&
      typeof q.id === 'string' &&
      typeof q.title === 'string' &&
      Array.isArray(q.answers)
  );
}

function normalizeRegisteredUserProfiles(raw: unknown): RegisteredUserProfiles {
  if (!isRecord(raw)) return {};
  const result: RegisteredUserProfiles = {};
  for (const [rawKey, rawValue] of Object.entries(raw)) {
    if (!isRecord(rawValue)) continue;
    const normalized = normalizeProfile(rawValue);
    const key = normalizeUsernameKey(normalized.studentName || rawKey);
    if (!key) continue;
    result[key] = {
      ...normalized,
      onboardingCompleted: true,
      studyMode: 'avatar',
    };
  }
  return result;
}

function normalizeActiveSession(raw: unknown): ActiveSessionState {
  if (!isRecord(raw)) {
    return { activeUsername: '', hasSignedIn: false };
  }
  const activeUsername =
    typeof raw.activeUsername === 'string' ? raw.activeUsername.trim() : '';
  const hasSignedIn = Boolean(raw.hasSignedIn) && activeUsername.length > 0;
  return {
    activeUsername: hasSignedIn ? activeUsername : '',
    hasSignedIn,
  };
}

export async function loadStudybleData(): Promise<{
  rooms: StudyRoom[];
  questions: QuestionItem[];
  profile: StudyProfileState;
  registeredProfiles: RegisteredUserProfiles;
  activeSession: ActiveSessionState;
}> {
  try {
    const [rawRooms, rawQuestions, rawProfile, rawRegistry, rawSession] =
      await Promise.all([
        AsyncStorage.getItem(KEYS.ROOMS),
        AsyncStorage.getItem(KEYS.QUESTIONS),
        AsyncStorage.getItem(KEYS.PROFILE),
        AsyncStorage.getItem(KEYS.USERNAME_PROFILES),
        AsyncStorage.getItem(KEYS.ACTIVE_SESSION),
      ]);

    const profile = rawProfile
      ? normalizeProfile(JSON.parse(rawProfile))
      : INITIAL_PROFILE;
    const registeredProfiles = rawRegistry
      ? normalizeRegisteredUserProfiles(JSON.parse(rawRegistry))
      : {};

    // Backwards-compatible migration: register an already-completed profile if missing from registry
    if (profile.onboardingCompleted) {
      const profileKey = normalizeUsernameKey(profile.studentName);
      if (profileKey && !registeredProfiles[profileKey]) {
        registeredProfiles[profileKey] = {
          ...profile,
          studyMode: 'avatar',
        };
      }
    }

    const activeSession: ActiveSessionState =
      rawSession !== null
        ? normalizeActiveSession(JSON.parse(rawSession))
        : { activeUsername: '', hasSignedIn: false };

    return {
      rooms: rawRooms ? normalizeRooms(JSON.parse(rawRooms)) : INITIAL_ROOMS,
      questions: rawQuestions
        ? normalizeQuestions(JSON.parse(rawQuestions))
        : INITIAL_QUESTIONS,
      profile,
      registeredProfiles,
      activeSession,
    };
  } catch {
    return {
      rooms: INITIAL_ROOMS,
      questions: INITIAL_QUESTIONS,
      profile: INITIAL_PROFILE,
      registeredProfiles: {},
      activeSession: { activeUsername: '', hasSignedIn: false },
    };
  }
}

export async function saveActiveSession(
  session: ActiveSessionState
): Promise<void> {
  try {
    const normalized: ActiveSessionState = {
      activeUsername: session.hasSignedIn ? session.activeUsername.trim() : '',
      hasSignedIn: Boolean(session.hasSignedIn) && session.activeUsername.trim().length > 0,
    };
    await AsyncStorage.setItem(KEYS.ACTIVE_SESSION, JSON.stringify(normalized));
  } catch {
    // Keep UI responsive if device storage write fails
  }
}

export async function saveRegisteredUserProfiles(
  registry: RegisteredUserProfiles
): Promise<void> {
  try {
    await AsyncStorage.setItem(KEYS.USERNAME_PROFILES, JSON.stringify(registry));
  } catch {
    // Keep UI responsive if device storage write fails
  }
}

export async function getOrCreateDeviceUserId(): Promise<string> {
  // On Web, prefer per-tab sessionStorage so two browser tabs on the same computer
  // get distinct identities for both Firebase presence and LiveKit WebRTC.
  try {
    if (typeof window !== 'undefined' && window.sessionStorage) {
      const tabId = window.sessionStorage.getItem(KEYS.DEVICE_USER_ID);
      if (tabId && tabId.trim().length > 0) {
        return tabId.trim();
      }
      const generatedTabId = `user-${Date.now().toString(36)}-${Math.random()
        .toString(36)
        .slice(2, 10)}`;
      window.sessionStorage.setItem(KEYS.DEVICE_USER_ID, generatedTabId);
      return generatedTabId;
    }
  } catch {
    // Fall through to AsyncStorage if sessionStorage is unavailable
  }

  try {
    const existing = await AsyncStorage.getItem(KEYS.DEVICE_USER_ID);
    if (existing && existing.trim().length > 0) {
      return existing.trim();
    }
    const generated = `user-${Date.now().toString(36)}-${Math.random()
      .toString(36)
      .slice(2, 10)}`;
    await AsyncStorage.setItem(KEYS.DEVICE_USER_ID, generated);
    return generated;
  } catch {
    return `user-${Date.now().toString(36)}-${Math.random()
      .toString(36)
      .slice(2, 10)}`;
  }
}

export async function saveRooms(rooms: StudyRoom[]): Promise<void> {
  try {
    await AsyncStorage.setItem(KEYS.ROOMS, JSON.stringify(rooms));
  } catch {
    // Keep UI responsive if device storage write fails
  }
}

export async function saveQuestions(questions: QuestionItem[]): Promise<void> {
  try {
    await AsyncStorage.setItem(KEYS.QUESTIONS, JSON.stringify(questions));
  } catch {
    // Keep UI responsive if device storage write fails
  }
}

export async function saveProfile(profile: StudyProfileState): Promise<void> {
  try {
    await AsyncStorage.setItem(KEYS.PROFILE, JSON.stringify(profile));
  } catch {
    // Keep UI responsive if device storage write fails
  }
}

export async function loadBreakEndAtMs(): Promise<number | null> {
  try {
    const raw = await AsyncStorage.getItem(KEYS.BREAK_END_AT);
    if (!raw) return null;
    const parsed = Number(raw);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
  } catch {
    return null;
  }
}

export async function saveBreakEndAtMs(endAtMs: number | null): Promise<void> {
  try {
    if (endAtMs === null) {
      await AsyncStorage.removeItem(KEYS.BREAK_END_AT);
    } else {
      await AsyncStorage.setItem(KEYS.BREAK_END_AT, String(endAtMs));
    }
  } catch {
    // Keep UI responsive if device storage write fails
  }
}

function normalizeSavedAccounts(raw: unknown): SavedAccount[] {
  if (!Array.isArray(raw)) return [];
  const list: SavedAccount[] = [];
  const seenEmails = new Set<string>();

  for (const item of raw) {
    if (!isRecord(item)) continue;
    const email =
      typeof item.email === 'string' ? item.email.trim().toLowerCase() : '';
    const password = typeof item.password === 'string' ? item.password : '';
    if (!email || !password || seenEmails.has(email)) continue;
    seenEmails.add(email);

    const provider: AccountProvider =
      item.provider === 'guest' || item.provider === 'google'
        ? item.provider
        : 'google';

    const cleanStringArray = (val: unknown): string[] =>
      Array.isArray(val)
        ? Array.from(
            new Set(
              val
                .filter((s): s is string => typeof s === 'string')
                .map((s) => s.trim())
                .filter((s) => s.length > 0)
            )
          )
        : [];

    list.push({
      email,
      password,
      studentName:
        typeof item.studentName === 'string' && item.studentName.trim()
          ? item.studentName.trim()
          : INITIAL_PROFILE.studentName,
      provider,
      jurusan:
        typeof item.jurusan === 'string' && item.jurusan.trim()
          ? translateLegacyAcademicName(item.jurusan)
          : INITIAL_PROFILE.jurusan,
      courses: cleanStringArray(item.courses).map(translateLegacyAcademicName),
      interests: cleanStringArray(item.interests),
      onboardingCompleted: Boolean(item.onboardingCompleted),
    });
  }

  return list;
}

export async function loadSavedAccounts(): Promise<SavedAccount[]> {
  try {
    const raw = await AsyncStorage.getItem(KEYS.SAVED_ACCOUNTS);
    return raw ? normalizeSavedAccounts(JSON.parse(raw)) : [];
  } catch {
    return [];
  }
}

export async function saveSavedAccounts(accounts: SavedAccount[]): Promise<void> {
  try {
    await AsyncStorage.setItem(KEYS.SAVED_ACCOUNTS, JSON.stringify(accounts));
  } catch {
    // Keep UI responsive if device storage write fails
  }
}

const GENERATED_COVER_BY_CATEGORY: Record<RoomCategory, ReadonlyArray<string>> = {
  General: [
    'https://images.unsplash.com/photo-1456513080510-7bf3a84b82f8?auto=format&fit=crop&w=700&q=80',
  ],
  Course: [
    'https://images.unsplash.com/photo-1517694712202-14dd9538aa97?auto=format&fit=crop&w=700&q=80',
    'https://images.unsplash.com/photo-1509228468518-180dd4864904?auto=format&fit=crop&w=700&q=80',
    'https://images.unsplash.com/photo-1454165804606-c3d57bc86b40?auto=format&fit=crop&w=700&q=80',
  ],
  Interest: [
    'https://images.unsplash.com/photo-1513475382585-d06e58bcb0e0?auto=format&fit=crop&w=700&q=80',
    'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?auto=format&fit=crop&w=700&q=80',
    'https://images.unsplash.com/photo-1513364776144-60967b0f800f?auto=format&fit=crop&w=700&q=80',
    'https://images.unsplash.com/photo-1529156069898-49953e39b3ac?auto=format&fit=crop&w=700&q=80',
  ],
};

function hashTitleIndex(value: string, modulo: number): number {
  let hash = 0;
  for (let i = 0; i < value.length; i += 1) {
    hash = (hash * 31 + value.charCodeAt(i)) % 100000;
  }
  return modulo > 0 ? hash % modulo : 0;
}

function dedupeCleanLabels(values: ReadonlyArray<string>): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const raw of values) {
    const clean = raw.trim();
    if (!clean) continue;
    const key = clean.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(clean);
  }
  return result;
}

function createOrReuseRoomForSelection(
  title: string,
  category: RoomCategory,
  existingPool: StudyRoom[],
  usedIds: Set<string>,
  _indexSeed: number
): StudyRoom {
  const cleanTitle = title.trim();
  const normalizedTitle = cleanTitle.toLowerCase();
  const canonicalId =
    category === 'Course'
      ? getCourseRoomId(cleanTitle)
      : category === 'Interest'
      ? getInterestRoomId(cleanTitle)
      : GENERAL_ROOM_ID;

  // 1. Preserve existing room (messages, votes, archive, cover, joined state)
  const existingMatch = existingPool.find(
    (room) =>
      room.id === canonicalId ||
      (room.category === category &&
        room.title.trim().toLowerCase() === normalizedTitle)
  );
  if (existingMatch) {
    usedIds.add(canonicalId);
    return {
      ...existingMatch,
      id: canonicalId,
      title: cleanTitle,
      category,
      isJoined: true,
      participants: [],
    };
  }

  // 2. Reuse matching curated seed room cover/messages from INITIAL_ROOMS if available
  const seedMatch = INITIAL_ROOMS.find(
    (room) =>
      room.category === category &&
      room.title.trim().toLowerCase() === normalizedTitle
  );
  if (seedMatch && !usedIds.has(canonicalId)) {
    usedIds.add(canonicalId);
    return {
      ...seedMatch,
      id: canonicalId,
      title: cleanTitle,
      category,
      isJoined: true,
      activeStudents: 0,
      participants: [],
    };
  }

  // 3. Provision a fresh deterministic room for this Course or Interest
  usedIds.add(canonicalId);
  const covers = GENERATED_COVER_BY_CATEGORY[category];
  const coverImageUrl = covers[hashTitleIndex(cleanTitle, covers.length)];

  return {
    id: canonicalId,
    title: cleanTitle,
    category,
    coverImageUrl,
    activeStudents: 0,
    focusMinutes: 25,
    isJoined: true,
    participants: [],
    messages: [],
  };
}

export function ensureRoomsForAcademicProfile(
  existingRooms: StudyRoom[],
  selections: {
    jurusan?: string;
    courses: string[];
    interests: string[];
  }
): StudyRoom[] {
  const cleanCourses = dedupeCleanLabels(selections.courses);
  const cleanInterests = dedupeCleanLabels(selections.interests);

  const usedIds = new Set<string>();

  // 1. Keep the shared open General room ('general')
  const existingGeneral = existingRooms.find(
    (room) => room.id === GENERAL_ROOM_ID
  );
  const seedGeneral = INITIAL_ROOMS.find((room) => room.id === GENERAL_ROOM_ID);
  const generalAndMajorRooms: StudyRoom[] = [];
  if (existingGeneral) {
    const unifiedGeneral: StudyRoom = {
      ...existingGeneral,
      id: GENERAL_ROOM_ID,
      category: 'General',
      majorName: undefined,
    };
    usedIds.add(unifiedGeneral.id);
    generalAndMajorRooms.push(unifiedGeneral);
  } else if (seedGeneral) {
    usedIds.add(seedGeneral.id);
    generalAndMajorRooms.push({ ...seedGeneral });
  }

  // 2. Provision ONLY the single Major live room matching the user's selected Major
  //    Uses a consistent normalized ID (`major-<slug>`) so all users with the same major
  //    meet in the exact same Firebase RTDB node (`rooms/major-<slug>/participants`).
  const cleanMajor = selections.jurusan?.trim();
  if (cleanMajor) {
    const majorSeed = buildMajorLiveRoom(cleanMajor, 0);
    const existingMajor = existingRooms.find(
      (room) =>
        room.id === majorSeed.id ||
        (room.majorName &&
          room.majorName.trim().toLowerCase() === cleanMajor.toLowerCase())
    );
    usedIds.add(majorSeed.id);
    if (existingMajor) {
      generalAndMajorRooms.push({
        ...existingMajor,
        id: majorSeed.id,
        title: majorSeed.title,
        category: 'General',
        majorName: cleanMajor,
        coverImageUrl: existingMajor.coverImageUrl ?? majorSeed.coverImageUrl,
        participants: [],
      });
    } else {
      generalAndMajorRooms.push({ ...majorSeed });
    }
  }

  // 3. Strictly align Course rooms with profile.courses while preserving existing room data
  const syncedCourses = cleanCourses.map((course, idx) =>
    createOrReuseRoomForSelection(course, 'Course', existingRooms, usedIds, idx)
  );

  // 4. Strictly align Interest rooms with profile.interests while preserving existing room data
  const syncedInterests = cleanInterests.map((interest, idx) =>
    createOrReuseRoomForSelection(
      interest,
      'Interest',
      existingRooms,
      usedIds,
      idx
    )
  );

  return [...generalAndMajorRooms, ...syncedCourses, ...syncedInterests];
}

export async function resetStudybleData(): Promise<void> {
  try {
    await AsyncStorage.multiRemove([
      KEYS.ROOMS,
      KEYS.QUESTIONS,
      KEYS.PROFILE,
      KEYS.USERNAME_PROFILES,
      KEYS.ACTIVE_SESSION,
      KEYS.SAVED_ACCOUNTS,
      KEYS.BREAK_END_AT,
    ]);
  } catch {
    // Ignore storage reset error and let in-memory state reset cleanly
  }
}
