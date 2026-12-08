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

const KEYS = {
  ROOMS: '@studyble_rooms_v5',
  QUESTIONS: '@studyble_questions_v5',
  PROFILE: '@studyble_profile_v5',
  USERNAME_PROFILES: '@studyble_username_profiles_v1',
  SAVED_ACCOUNTS: '@studyble_saved_accounts_v1',
  BREAK_END_AT: '@studyble_break_end_at_ms_v1',
} as const;

export type RegisteredUserProfiles = Record<string, StudyProfileState>;

export function normalizeUsernameKey(username: string): string {
  return username.trim().toLowerCase();
}

const VALID_CATEGORIES: ReadonlyArray<RoomCategory> = [
  'General',
  'Major',
  'Course',
  'Interest',
];

const VALID_STUDY_MODES: ReadonlyArray<StudyMode> = [
  'avatar',
  'desk',
  'face',
  'screen',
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
    id: 'bot-kopi',
    name: 'Kopi Bot',
    studyMode: 'desk',
    level: 5,
    points: 50,
    weeklyHelpfulCount: 0,
    specialistBadge: 'Quiet Companion',
    currentGoal: 'Sipping warm coffee & reviewing neat notes beside you',
    privateChatEnabled: false,
    avatarEmoji: '☕',
    isBot: true,
  },
  {
    id: 'bot-mochi',
    name: 'Mochi Notes',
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
    id: 'bot-neko',
    name: 'Neko Desk',
    studyMode: 'desk',
    level: 6,
    points: 60,
    weeklyHelpfulCount: 0,
    specialistBadge: 'Focus Keeper',
    currentGoal: 'Keeping the desk lamp glowing for your 25-min block',
    privateChatEnabled: false,
    avatarEmoji: '🐱',
    isBot: true,
  },
  {
    id: 'bot-bubu',
    name: 'Bubu Pages',
    studyMode: 'avatar',
    level: 3,
    points: 30,
    weeklyHelpfulCount: 0,
    specialistBadge: 'Reading Pal',
    currentGoal: 'Flipping through chapter highlights without distractions',
    privateChatEnabled: false,
    avatarEmoji: '📖',
    isBot: true,
  },
  {
    id: 'bot-owl',
    name: 'Lofi Owl',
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

const LARGE_ROOM_PEER_COUNT = 99; // 99 peers + current user = 100 participants (7 slides of 16)

const SEED_FIRST_NAMES = [
  'Alya', 'Bima', 'Citra', 'Dimas', 'Eka', 'Farhan', 'Gita', 'Hana',
  'Iqbal', 'Jihan', 'Kamil', 'Laras', 'Maulana', 'Nayla', 'Omar', 'Putri',
  'Qori', 'Rafi', 'Siti', 'Tariq', 'Umar', 'Vina', 'Wildan', 'Yasmine',
  'Zahra', 'Arif', 'Bella', 'Chandra', 'Dewi', 'Edo', 'Fika', 'Galih',
];

const SEED_LAST_NAMES = [
  'Pratiwi', 'Santoso', 'Wijaya', 'Hidayat', 'Kusuma', 'Saputra', 'Lestari',
  'Nugroho', 'Ramadhani', 'Maulida', 'Fauzan', 'Permata', 'Hakim', 'Azzahra',
  'Setiawan', 'Anggraini', 'Purnama', 'Syahputra',
];

const SEED_STUDY_GOALS = [
  'Binary trees', 'DP practice', 'SQL joins', 'Calc limits', 'Stats notes',
  'Graph BFS/DFS', 'OS threads', 'Sorting quiz', 'Linear alg', 'UI wireframe',
  'ER diagram', 'Big-O proofs', 'Micro econ', 'Essay draft', 'Flashcards',
  'Regex drills', 'Git workflow', 'API design', 'Bayes theorem', 'Case study',
];

const SEED_EMOJIS = [
  '🦊', '🐻', '🐰', '🦉', '🦋', '🐼', '🐱', '🐨',
  '🐣', '🦁', '🐸', '🐙', '🦄', '🐝', '🐢', '🐳',
];

const SEED_MODES: ReadonlyArray<StudyMode> = ['avatar', 'desk', 'face'];
const SEED_BADGES: ReadonlyArray<string | undefined> = [
  undefined,
  undefined,
  'Pro at Math',
  undefined,
  'Pro at Statistics',
  undefined,
];

function buildLargeRoomPeers(
  basePeers: StudyParticipant[],
  targetCount: number
): StudyParticipant[] {
  const result = [...basePeers];
  for (let i = basePeers.length; i < targetCount; i += 1) {
    const first = SEED_FIRST_NAMES[i % SEED_FIRST_NAMES.length];
    const last =
      SEED_LAST_NAMES[(Math.floor(i / 2) + i * 3) % SEED_LAST_NAMES.length];
    const level = (i % 13) + 1;
    const points = level * 10 + ((i * 3) % 9);
    const privateChatEnabled = i % 3 === 0;
    const badge = SEED_BADGES[i % SEED_BADGES.length];
    const goal = SEED_STUDY_GOALS[i % SEED_STUDY_GOALS.length];
    result.push({
      id: `peer-r1-${i + 1}`,
      name: `${first} ${last}`,
      studyMode: SEED_MODES[i % SEED_MODES.length],
      level,
      points,
      weeklyHelpfulCount: i % 5 === 0 ? (i % 6) + 1 : 0,
      specialistBadge: badge,
      currentGoal: goal,
      privateChatEnabled,
      privateChatMotif: privateChatEnabled
        ? `Open to discuss ${goal}`
        : undefined,
      avatarEmoji: SEED_EMOJIS[i % SEED_EMOJIS.length],
    });
  }
  return result;
}

const ROOM_1_BASE_PEERS: StudyParticipant[] = [
  {
    id: 'peer-nadia',
    name: 'Nadia Putri',
    studyMode: 'desk',
    level: 11,
    points: 118,
    weeklyHelpfulCount: 15,
    specialistBadge: 'Pro at Statistics',
    currentGoal: 'Binary tree proofs',
    privateChatEnabled: true,
    privateChatMotif: 'Happy to walk through recursion or Statistics questions',
    avatarEmoji: '🦊',
  },
  {
    id: 'peer-raka',
    name: 'Raka Pratama',
    studyMode: 'face',
    level: 8,
    points: 84,
    weeklyHelpfulCount: 11,
    specialistBadge: 'Pro at Math',
    currentGoal: 'DP & recurrences',
    privateChatEnabled: true,
    privateChatMotif: 'Open for Math & Big-O complexity help',
    avatarEmoji: '🐻',
  },
  {
    id: 'peer-dina',
    name: 'Dina Kartika',
    studyMode: 'avatar',
    level: 5,
    points: 52,
    weeklyHelpfulCount: 7,
    currentGoal: 'Hash Map vs BST',
    privateChatEnabled: true,
    privateChatMotif: 'Let us compare data structure notes together',
    avatarEmoji: '🐰',
  },
  {
    id: 'peer-bagas',
    name: 'Bagas Mahendra',
    studyMode: 'desk',
    level: 3,
    points: 34,
    weeklyHelpfulCount: 4,
    currentGoal: 'Dijkstra trace',
    privateChatEnabled: false,
    avatarEmoji: '🦉',
  },
  {
    id: 'peer-clara',
    name: 'Clara Wijaya',
    studyMode: 'avatar',
    level: 6,
    points: 63,
    weeklyHelpfulCount: 9,
    specialistBadge: 'Pro at Math',
    currentGoal: 'Graph cheat-sheet',
    privateChatEnabled: true,
    privateChatMotif: 'Can help with discrete math & graph proofs',
    avatarEmoji: '🦋',
  },
  {
    id: 'peer-ilham',
    name: 'Ilham Ramadhan',
    studyMode: 'face',
    level: 1,
    points: 14,
    weeklyHelpfulCount: 2,
    currentGoal: 'Linked list drills',
    privateChatEnabled: false,
    avatarEmoji: '🐼',
  },
];

export const INITIAL_ROOMS: StudyRoom[] = [
  {
    id: 'room-1',
    title: 'Algorithm & Data Structures Focus',
    category: 'Course',
    activeStudents: LARGE_ROOM_PEER_COUNT,
    focusMinutes: 25,
    isJoined: false,
    participants: buildLargeRoomPeers(ROOM_1_BASE_PEERS, LARGE_ROOM_PEER_COUNT),
    messages: [
      {
        id: 'm-1',
        sender: 'Nadia Putri',
        text: 'Is binary search worst-case time complexity always O(log n)?',
        kind: 'question',
        votes: 5,
        hasVoted: false,
        verified: true,
        status: 'accepted',
        answererName: 'Raka Pratama',
        answerText: 'Yes — each step halves the sorted search range, so worst-case complexity is always O(log n).',
        upVotes: 5,
        downVotes: 0,
        resolutionNote: 'Accepted · Ready to use (+1 pt)',
        createdAt: '6m ago',
        createdAtMs: 1700000001000,
      },
      {
        id: 'm-2',
        sender: 'Dina Kartika',
        text: 'When is a Hash Map better than a Balanced BST for fast lookups?',
        kind: 'question',
        votes: 2,
        hasVoted: false,
        verified: false,
        createdAt: '3m ago',
        createdAtMs: 1700000002000,
      },
    ],
  },
  {
    id: 'room-2',
    title: 'Quiet Exam Prep & Pomodoro',
    category: 'General',
    activeStudents: 22,
    focusMinutes: 50,
    isJoined: false,
    participants: [
      {
        id: 'peer-tari',
        name: 'Tari Wulandari',
        studyMode: 'desk',
        level: 12,
        points: 124,
        weeklyHelpfulCount: 14,
        specialistBadge: 'Pro at Statistics',
        currentGoal: 'Summarizing hypothesis testing & p-value interpretations',
        privateChatEnabled: true,
        privateChatMotif: 'Ready to help with Statistics & exam prep notes',
        avatarEmoji: '🐱',
      },
      {
        id: 'peer-fajar',
        name: 'Fajar Nugroho',
        studyMode: 'avatar',
        level: 4,
        points: 46,
        weeklyHelpfulCount: 6,
        currentGoal: '50-minute uninterrupted reading block for Chapter 3',
        privateChatEnabled: true,
        privateChatMotif: 'Open for quick study accountability check-ins',
        avatarEmoji: '🐨',
      },
      {
        id: 'peer-salsa',
        name: 'Salsa Azzahra',
        studyMode: 'face',
        level: 7,
        points: 75,
        weeklyHelpfulCount: 10,
        specialistBadge: 'Pro at Math',
        currentGoal: 'Working through calculus integration practice set',
        privateChatEnabled: true,
        privateChatMotif: 'Ask me about derivatives & integrals',
        avatarEmoji: '🐣',
      },
      {
        id: 'peer-kevin',
        name: 'Kevin Santoso',
        studyMode: 'desk',
        level: 2,
        points: 22,
        weeklyHelpfulCount: 3,
        currentGoal: 'Reviewing flashcards for microeconomics midterm',
        privateChatEnabled: false,
        avatarEmoji: '🦁',
      },
    ],
    messages: [
      {
        id: 'm-4',
        sender: 'Tari Wulandari',
        text: 'Any quick tips for separating definitions from theorems during exam prep?',
        kind: 'question',
        votes: 4,
        hasVoted: false,
        verified: true,
        createdAt: '5m ago',
      },
      {
        id: 'm-5',
        sender: 'Fajar Nugroho',
        text: 'Joining a 50-minute focus block while summarizing Chapter 3.',
        kind: 'chat',
        votes: 1,
        hasVoted: false,
        verified: false,
        createdAt: '2m ago',
      },
    ],
  },
  {
    id: 'room-3',
    title: 'Mobile & Systems Sprint Room',
    category: 'Major',
    activeStudents: 9,
    focusMinutes: 25,
    isJoined: false,
    participants: [
      {
        id: 'peer-bima',
        name: 'Bima Aditya',
        studyMode: 'face',
        level: 9,
        points: 92,
        weeklyHelpfulCount: 12,
        specialistBadge: 'Pro at Statistics',
        currentGoal: 'Designing clean AsyncStorage state persistence in Expo',
        privateChatEnabled: true,
        privateChatMotif: 'Happy to help debug React Native & TypeScript',
        avatarEmoji: '🦝',
      },
      {
        id: 'peer-alya',
        name: 'Alya Kirana',
        studyMode: 'desk',
        level: 5,
        points: 54,
        weeklyHelpfulCount: 8,
        specialistBadge: 'Pro at Math',
        currentGoal: 'Finalizing ERD normalization and API contract docs',
        privateChatEnabled: true,
        privateChatMotif: 'Open for database modeling & Math review',
        avatarEmoji: '🦢',
      },
      {
        id: 'peer-reza',
        name: 'Reza Kurnia',
        studyMode: 'avatar',
        level: 2,
        points: 21,
        weeklyHelpfulCount: 3,
        currentGoal: 'Building responsive card grids for mobile sprint',
        privateChatEnabled: false,
        avatarEmoji: '🐸',
      },
    ],
    messages: [
      {
        id: 'm-6',
        sender: 'Bima Aditya',
        text: 'Why should React Native state updates stay immutable?',
        kind: 'question',
        votes: 2,
        hasVoted: false,
        verified: false,
        createdAt: '3m ago',
      },
    ],
  },
  {
    id: 'room-major-mathematics',
    title: 'Mathematics',
    category: 'Major',
    coverImageUrl:
      'https://images.unsplash.com/photo-1509228468518-180dd4864904?auto=format&fit=crop&w=700&q=80',
    activeStudents: 7,
    focusMinutes: 25,
    isJoined: false,
    participants: [
      {
        id: 'peer-math-1',
        name: 'Salsa Azzahra',
        studyMode: 'desk',
        level: 7,
        points: 75,
        weeklyHelpfulCount: 10,
        specialistBadge: 'Pro at Math',
        currentGoal: 'Linear Algebra eigenvalues & vector space proofs',
        privateChatEnabled: true,
        privateChatMotif: 'Happy to review Calculus & Linear Algebra proofs',
        avatarEmoji: '🐣',
      },
      {
        id: 'peer-math-2',
        name: 'Alya Kirana',
        studyMode: 'avatar',
        level: 5,
        points: 54,
        weeklyHelpfulCount: 7,
        specialistBadge: 'Pro at Math',
        currentGoal: 'Discrete Mathematics graph theory exercises',
        privateChatEnabled: true,
        privateChatMotif: 'Open for Discrete Math & logic drills',
        avatarEmoji: '🦢',
      },
    ],
    messages: [],
  },
  {
    id: 'room-major-statistics',
    title: 'Statistics',
    category: 'Major',
    coverImageUrl:
      'https://images.unsplash.com/photo-1454165804606-c3d57bc86b40?auto=format&fit=crop&w=700&q=80',
    activeStudents: 8,
    focusMinutes: 25,
    isJoined: false,
    participants: [
      {
        id: 'peer-stats-1',
        name: 'Tari Wulandari',
        studyMode: 'desk',
        level: 12,
        points: 124,
        weeklyHelpfulCount: 14,
        specialistBadge: 'Pro at Statistics',
        currentGoal: 'Regression Analysis residual diagnostics & ANOVA',
        privateChatEnabled: true,
        privateChatMotif: 'Ready to help with Probability Theory & Regression',
        avatarEmoji: '🐱',
      },
      {
        id: 'peer-stats-2',
        name: 'Nadia Putri',
        studyMode: 'avatar',
        level: 8,
        points: 84,
        weeklyHelpfulCount: 11,
        specialistBadge: 'Pro at Statistics',
        currentGoal: 'Applied Statistics confidence interval practice set',
        privateChatEnabled: true,
        privateChatMotif: 'Happy to discuss distributions & hypothesis tests',
        avatarEmoji: '🦊',
      },
    ],
    messages: [],
  },
  {
    id: 'room-major-economics',
    title: 'Economics',
    category: 'Major',
    coverImageUrl:
      'https://images.unsplash.com/photo-1454165804606-c3d57bc86b40?auto=format&fit=crop&w=700&q=80',
    activeStudents: 7,
    focusMinutes: 25,
    isJoined: false,
    participants: [
      {
        id: 'peer-econ-1',
        name: 'Kevin Santoso',
        studyMode: 'desk',
        level: 5,
        points: 52,
        weeklyHelpfulCount: 8,
        currentGoal: 'Microeconomics elasticity & market equilibrium notes',
        privateChatEnabled: true,
        privateChatMotif: 'Happy to review Microeconomics & Macroeconomics',
        avatarEmoji: '🦁',
      },
      {
        id: 'peer-econ-2',
        name: 'Dina Kartika',
        studyMode: 'avatar',
        level: 6,
        points: 64,
        weeklyHelpfulCount: 9,
        specialistBadge: 'Pro at Statistics',
        currentGoal: 'Econometrics OLS regression assumptions & lab sheet',
        privateChatEnabled: true,
        privateChatMotif: 'Open for Econometrics & regression questions',
        avatarEmoji: '🦋',
      },
    ],
    messages: [],
  },
  {
    id: 'room-major-business',
    title: 'Business',
    category: 'Major',
    coverImageUrl:
      'https://images.unsplash.com/photo-1498050108023-c5249f4df085?auto=format&fit=crop&w=700&q=80',
    activeStudents: 8,
    focusMinutes: 25,
    isJoined: false,
    participants: [
      {
        id: 'peer-biz-1',
        name: 'Fajar Nugroho',
        studyMode: 'desk',
        level: 6,
        points: 61,
        weeklyHelpfulCount: 9,
        currentGoal: 'Marketing strategy case study & positioning canvas',
        privateChatEnabled: true,
        privateChatMotif: 'Ready to discuss Management & Marketing frameworks',
        avatarEmoji: '🐨',
      },
      {
        id: 'peer-biz-2',
        name: 'Hana Salma',
        studyMode: 'avatar',
        level: 4,
        points: 44,
        weeklyHelpfulCount: 6,
        currentGoal: 'Entrepreneurship pitch deck & financial projections',
        privateChatEnabled: true,
        privateChatMotif: 'Happy to brainstorm Entrepreneurship & business plans',
        avatarEmoji: '🐻',
      },
    ],
    messages: [],
  },
  {
    id: 'room-interest-art',
    title: 'Art',
    category: 'Interest',
    coverImageUrl:
      'https://images.unsplash.com/photo-1513364776144-60967b0f800f?auto=format&fit=crop&w=700&q=80',
    activeStudents: 8,
    focusMinutes: 25,
    isJoined: false,
    participants: [
      {
        id: 'peer-art-1',
        name: 'Alya Pratiwi',
        studyMode: 'desk',
        level: 4,
        points: 42,
        weeklyHelpfulCount: 5,
        currentGoal: 'Sketching anatomy studies',
        privateChatEnabled: true,
        privateChatMotif: 'Open for digital art & color palette chats',
        avatarEmoji: '🎨',
      },
      {
        id: 'peer-art-2',
        name: 'Vina Lestari',
        studyMode: 'avatar',
        level: 3,
        points: 31,
        weeklyHelpfulCount: 2,
        currentGoal: 'Watercolor shading practice',
        privateChatEnabled: false,
        avatarEmoji: '🦋',
      },
    ],
    messages: [],
  },
  {
    id: 'room-interest-food',
    title: 'Food & Drink',
    category: 'Interest',
    coverImageUrl:
      'https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?auto=format&fit=crop&w=700&q=80',
    activeStudents: 6,
    focusMinutes: 25,
    isJoined: false,
    participants: [
      {
        id: 'peer-food-1',
        name: 'Hana Maulida',
        studyMode: 'avatar',
        level: 5,
        points: 55,
        weeklyHelpfulCount: 6,
        currentGoal: 'Brewing notes & nutrition reading',
        privateChatEnabled: true,
        privateChatMotif: 'Love swapping coffee & meal-prep ideas',
        avatarEmoji: '☕',
      },
    ],
    messages: [],
  },
  {
    id: 'room-interest-sports',
    title: 'Sports & Gym',
    category: 'Interest',
    coverImageUrl:
      'https://images.unsplash.com/photo-1517836357463-d25dfeac3438?auto=format&fit=crop&w=700&q=80',
    activeStudents: 9,
    focusMinutes: 25,
    isJoined: false,
    participants: [
      {
        id: 'peer-sports-1',
        name: 'Dimas Santoso',
        studyMode: 'face',
        level: 6,
        points: 64,
        weeklyHelpfulCount: 7,
        currentGoal: 'Sports science & training log',
        privateChatEnabled: true,
        privateChatMotif: 'Happy to share workout routine tips',
        avatarEmoji: '🏃',
      },
    ],
    messages: [],
  },
  {
    id: 'room-interest-social',
    title: 'Social Impact',
    category: 'Interest',
    coverImageUrl:
      'https://images.unsplash.com/photo-1529156069898-49953e39b3ac?auto=format&fit=crop&w=700&q=80',
    activeStudents: 7,
    focusMinutes: 25,
    isJoined: false,
    participants: [
      {
        id: 'peer-social-1',
        name: 'Nayla Azzahra',
        studyMode: 'avatar',
        level: 7,
        points: 72,
        weeklyHelpfulCount: 9,
        currentGoal: 'Community project proposal',
        privateChatEnabled: true,
        privateChatMotif: 'Open for campus volunteer & social impact ideas',
        avatarEmoji: '🌱',
      },
    ],
    messages: [],
  },
];

export const INITIAL_QUESTIONS: QuestionItem[] = [
  {
    id: 'q-1',
    title: 'When should we use useEffect vs useMemo in React Native?',
    detail: 'Sometimes it is tricky to separate side effects from derived calculations in state.',
    topic: 'Mobile Dev',
    author: 'Nadia Kusuma',
    roomId: 'room-3',
    roomTitle: 'Data Structures & Algorithms',
    createdAt: '18m ago',
    createdAtMs: Date.now() - 18 * 60 * 1000,
    votes: 6,
    hasVoted: false,
    answers: [
      {
        id: 'a-1',
        author: 'Raka Pratama',
        body: 'Use useMemo to cache expensive derived values during render; use useEffect to synchronize with external side effects like timers, subscriptions, or storage.',
        createdAt: '10m ago',
      },
    ],
  },
  {
    id: 'q-2',
    title: 'How do you stay focused during a 25-minute Pomodoro without checking notifications?',
    detail: 'Usually I get distracted around minute 10 and switch apps.',
    topic: 'Study Habit',
    author: 'Dimas Arya',
    roomId: 'room-2',
    roomTitle: 'Quiet Library Desk',
    createdAt: '32m ago',
    createdAtMs: Date.now() - 32 * 60 * 1000,
    votes: 4,
    hasVoted: false,
    answers: [],
  },
];

export const INITIAL_PROFILE: StudyProfileState = {
  accountProvider: 'google',
  accountEmail: 'student.member@studyble.edu',
  accountLabel: 'Google Account',
  onboardingCompleted: false,
  studentName: 'Student Member',
  jurusan: 'Information Systems Management',
  courses: ['Statistics', 'Data Structures', 'Calculus II'],
  interests: ['Study Habits', 'UI Design', 'Reading'],
  goal: 'Finish 2 focus sessions & summarize lecture notes today',
  points: 12,
  completedSessions: 3,
  completedFocusMinutes: 75,
  defaultFocusMinutes: 25,
  studyMode: 'avatar',
  privateChatEnabled: false,
  privateChatMotif: 'Ready to help with Statistics & Math fundamentals',
  specialistBadges: [],
  privateChatCooldowns: {},
  dailyVerifiedDate: '',
  dailyVerifiedCount: 0,
  verifiedItemIds: [],
  ambientMixer: INITIAL_AMBIENT_MIXER,
};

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
    isBot: Boolean(raw.isBot),
    isCurrentUser: Boolean(raw.isCurrentUser),
  };
}

function normalizeRooms(raw: unknown): StudyRoom[] {
  if (!Array.isArray(raw)) return INITIAL_ROOMS;

  const parsed: StudyRoom[] = [];
  for (let i = 0; i < raw.length; i += 1) {
    const item = raw[i];
    if (!isRecord(item) || typeof item.id !== 'string' || typeof item.title !== 'string') {
      continue;
    }

    const category: RoomCategory = VALID_CATEGORIES.includes(item.category as RoomCategory)
      ? (item.category as RoomCategory)
      : 'General';

    const rawMessages = Array.isArray(item.messages) ? item.messages : [];
    const messages = rawMessages
      .map((msg, idx) => normalizeMessage(msg, idx))
      .filter((msg): msg is LiveMessageItem => msg !== null);

    const seedMatch = INITIAL_ROOMS.find((seed) => seed.id === item.id);
    const rawParticipants = Array.isArray(item.participants) ? item.participants : null;
    const normalizedParticipants = rawParticipants
      ? rawParticipants
          .map((p, idx) => normalizeParticipant(p, idx))
          .filter((p): p is StudyParticipant => p !== null)
      : seedMatch?.participants ?? [];
    // Upgrade room-1 automatically when older cached storage had fewer than the 100-participant seed
    const participants =
      seedMatch &&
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
      id: item.id,
      title: translateLegacyAcademicName(item.title),
      category,
      coverImageUrl:
        typeof item.coverImageUrl === 'string' && item.coverImageUrl.trim()
          ? item.coverImageUrl.trim()
          : seedMatch?.coverImageUrl,
      activeStudents:
        typeof item.activeStudents === 'number' && Number.isFinite(item.activeStudents)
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

  let merged = [...parsed];

  // Ensure standalone Major rooms are available on existing installs
  const standaloneMajorSeedIds = [
    'room-major-mathematics',
    'room-major-statistics',
    'room-major-economics',
    'room-major-business',
  ];
  for (const seedId of standaloneMajorSeedIds) {
    const seedRoom = INITIAL_ROOMS.find((room) => room.id === seedId);
    if (!seedRoom) continue;
    const alreadyExists = merged.some(
      (room) =>
        room.category === 'Major' &&
        room.title.trim().toLowerCase() === seedRoom.title.toLowerCase()
    );
    if (!alreadyExists) {
      merged.push(seedRoom);
    }
  }

  return merged;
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

export async function loadStudybleData(): Promise<{
  rooms: StudyRoom[];
  questions: QuestionItem[];
  profile: StudyProfileState;
  registeredProfiles: RegisteredUserProfiles;
}> {
  try {
    const [rawRooms, rawQuestions, rawProfile, rawRegistry] = await Promise.all([
      AsyncStorage.getItem(KEYS.ROOMS),
      AsyncStorage.getItem(KEYS.QUESTIONS),
      AsyncStorage.getItem(KEYS.PROFILE),
      AsyncStorage.getItem(KEYS.USERNAME_PROFILES),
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

    return {
      rooms: rawRooms ? normalizeRooms(JSON.parse(rawRooms)) : INITIAL_ROOMS,
      questions: rawQuestions
        ? normalizeQuestions(JSON.parse(rawQuestions))
        : INITIAL_QUESTIONS,
      profile,
      registeredProfiles,
    };
  } catch {
    return {
      rooms: INITIAL_ROOMS,
      questions: INITIAL_QUESTIONS,
      profile: INITIAL_PROFILE,
      registeredProfiles: {},
    };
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
  Major: [
    'https://images.unsplash.com/photo-1498050108023-c5249f4df085?auto=format&fit=crop&w=700&q=80',
    'https://images.unsplash.com/photo-1523050854058-8df90110c9f1?auto=format&fit=crop&w=700&q=80',
    'https://images.unsplash.com/photo-1434030216411-0b793f4b4173?auto=format&fit=crop&w=700&q=80',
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

function slugifyRoomKey(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 36);
}

function hashTitleIndex(value: string, modulo: number): number {
  let hash = 0;
  for (let i = 0; i < value.length; i += 1) {
    hash = (hash * 31 + value.charCodeAt(i)) % 100000;
  }
  return modulo > 0 ? hash % modulo : 0;
}

function buildStarterPeersForRoom(
  title: string,
  category: RoomCategory
): StudyParticipant[] {
  const slug = slugifyRoomKey(title) || 'room';
  const topicGoal =
    category === 'Interest'
      ? `Exploring ${title} together`
      : `Reviewing ${title} practice notes`;

  return [
    {
      id: `peer-${slug}-1`,
      name: 'Nadia Putri',
      studyMode: 'desk',
      level: 8,
      points: 84,
      weeklyHelpfulCount: 11,
      specialistBadge: 'Pro at Statistics',
      currentGoal: topicGoal,
      privateChatEnabled: true,
      privateChatMotif: `Happy to discuss ${title} questions`,
      avatarEmoji: '🦊',
    },
    {
      id: `peer-${slug}-2`,
      name: 'Raka Pratama',
      studyMode: 'avatar',
      level: 5,
      points: 52,
      weeklyHelpfulCount: 6,
      currentGoal: `25-minute focus sprint on ${title}`,
      privateChatEnabled: true,
      privateChatMotif: `Open for ${title} study check-ins`,
      avatarEmoji: '🦉',
    },
    {
      id: `peer-${slug}-3`,
      name: 'Hana Salma',
      studyMode: 'face',
      level: 4,
      points: 41,
      weeklyHelpfulCount: 4,
      currentGoal: `Organizing ${title} summary sheet`,
      privateChatEnabled: false,
      avatarEmoji: '🐻',
    },
  ];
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
  indexSeed: number
): StudyRoom {
  const normalizedTitle = title.trim().toLowerCase();

  // 1. Preserve existing room (messages, votes, archive, participants, cover, joined state)
  const existingMatch = existingPool.find(
    (room) =>
      room.category === category &&
      room.title.trim().toLowerCase() === normalizedTitle
  );
  if (existingMatch) {
    usedIds.add(existingMatch.id);
    if (existingMatch.isJoined) {
      return { ...existingMatch };
    }
    return {
      ...existingMatch,
      isJoined: true,
      activeStudents: existingMatch.activeStudents + 1,
    };
  }

  // 2. Reuse matching curated seed room from INITIAL_ROOMS if available
  const seedMatch = INITIAL_ROOMS.find(
    (room) =>
      room.category === category &&
      room.title.trim().toLowerCase() === normalizedTitle
  );
  if (seedMatch && !usedIds.has(seedMatch.id)) {
    usedIds.add(seedMatch.id);
    return {
      ...seedMatch,
      isJoined: true,
      activeStudents: seedMatch.isJoined
        ? seedMatch.activeStudents
        : seedMatch.activeStudents + 1,
    };
  }

  // 3. Provision a fresh room for this course / interest / major
  const slug = slugifyRoomKey(title) || `custom-${indexSeed + 1}`;
  const candidateId = `room-${category.toLowerCase()}-${slug}`;
  const uniqueId = usedIds.has(candidateId)
    ? `${candidateId}-${Date.now()}-${indexSeed}`
    : candidateId;
  usedIds.add(uniqueId);

  const covers = GENERATED_COVER_BY_CATEGORY[category];
  const coverImageUrl = covers[hashTitleIndex(title, covers.length)];
  const starterPeers = buildStarterPeersForRoom(title, category);

  return {
    id: uniqueId,
    title: title.trim(),
    category,
    coverImageUrl,
    activeStudents: starterPeers.length + 1,
    focusMinutes: 25,
    isJoined: true,
    participants: starterPeers,
    messages: [],
  };
}

export function ensureRoomsForAcademicProfile(
  existingRooms: StudyRoom[],
  selections: {
    jurusan: string;
    courses: string[];
    interests: string[];
  }
): StudyRoom[] {
  const cleanMajor = selections.jurusan.trim();
  const cleanCourses = dedupeCleanLabels(selections.courses);
  const cleanInterests = dedupeCleanLabels(selections.interests);

  const usedIds = new Set<string>();

  // Keep all General rooms intact
  const generalRooms = existingRooms
    .filter((room) => room.category === 'General')
    .map((room) => {
      usedIds.add(room.id);
      return { ...room };
    });

  // Keep existing Major rooms and ensure the selected Major room exists and is joined
  const existingMajors = existingRooms.filter(
    (room) => room.category === 'Major'
  );
  const syncedMajors: StudyRoom[] = [];
  if (cleanMajor) {
    const selectedMajorRoom = createOrReuseRoomForSelection(
      cleanMajor,
      'Major',
      existingMajors,
      usedIds,
      0
    );
    syncedMajors.push(selectedMajorRoom);
  }
  for (const room of existingMajors) {
    if (usedIds.has(room.id)) continue;
    usedIds.add(room.id);
    syncedMajors.push({ ...room });
  }

  // Strictly align Course rooms with profile.courses while preserving existing room data
  const syncedCourses = cleanCourses.map((course, idx) =>
    createOrReuseRoomForSelection(course, 'Course', existingRooms, usedIds, idx)
  );

  // Strictly align Interest rooms with profile.interests while preserving existing room data
  const syncedInterests = cleanInterests.map((interest, idx) =>
    createOrReuseRoomForSelection(
      interest,
      'Interest',
      existingRooms,
      usedIds,
      idx
    )
  );

  return [
    ...generalRooms,
    ...syncedMajors,
    ...syncedCourses,
    ...syncedInterests,
  ];
}

export async function resetStudybleData(): Promise<void> {
  const initialSyncedRooms = ensureRoomsForAcademicProfile(INITIAL_ROOMS, {
    jurusan: INITIAL_PROFILE.jurusan,
    courses: INITIAL_PROFILE.courses,
    interests: INITIAL_PROFILE.interests,
  });
  try {
    await Promise.all([
      AsyncStorage.setItem(KEYS.ROOMS, JSON.stringify(initialSyncedRooms)),
      AsyncStorage.setItem(KEYS.QUESTIONS, JSON.stringify(INITIAL_QUESTIONS)),
      AsyncStorage.setItem(KEYS.PROFILE, JSON.stringify(INITIAL_PROFILE)),
      AsyncStorage.setItem(KEYS.USERNAME_PROFILES, JSON.stringify({})),
      AsyncStorage.setItem(KEYS.SAVED_ACCOUNTS, JSON.stringify([])),
      AsyncStorage.removeItem(KEYS.BREAK_END_AT),
    ]);
  } catch {
    // Ignore storage reset error and let in-memory state reset cleanly
  }
}
