export type RoomCategory = 'General' | 'Course' | 'Interest';

export type LiveMessageKind = 'question' | 'chat';

export type LiveVoteChoice = 'up' | 'down';

export type LiveAnswerStatus = 'voting' | 'accepted' | 'discarded';

export interface ActiveLiveQuestion {
  id: string;
  roomId: string;
  askerId?: string;
  askerName: string;
  text: string;
  createdAt: string;
}

export interface ActiveLiveAnswer {
  id: string;
  roomId: string;
  questionId: string;
  questionText: string;
  askerName: string;
  answererName: string;
  answererIsSelf: boolean;
  text: string;
  upVotes: number;
  downVotes: number;
  userVote: LiveVoteChoice | null;
  voteEndsAtMs: number;
  status: LiveAnswerStatus;
  pointAwarded: boolean;
  resolutionNote?: string;
}

export type StudyMode = 'avatar' | 'desk' | 'face';

export type CameraPresenceMode = 'front' | 'desk' | 'off';

export type AccountProvider = 'google' | 'guest';

export type RankTitle = 'Learner' | 'Helper' | 'Pro Helper';

export type AmbientChannelKey = 'rain' | 'keyboard' | 'paper' | 'cafe';

export interface AmbientChannelState {
  active: boolean;
  level: number;
}

export type AmbientMixerState = Record<AmbientChannelKey, AmbientChannelState>;

export interface StudyParticipant {
  id: string;
  name: string;
  major?: string;
  studyMode: StudyMode;
  isCameraOn?: boolean;
  cameraMode?: CameraPresenceMode;
  level: number;
  points: number;
  weeklyHelpfulCount: number;
  specialistBadge?: string;
  currentGoal: string;
  privateChatEnabled: boolean;
  privateChatMotif?: string;
  avatarEmoji: string;
  isBot?: boolean;
  isCurrentUser?: boolean;
}

export interface LiveMessageItem {
  id: string;
  senderId?: string;
  sender: string;
  text: string;
  kind: LiveMessageKind;
  votes: number;
  hasVoted: boolean;
  verified: boolean;
  createdAt: string;
  createdAtMs?: number;
  status?: 'accepted' | 'discarded';
  answerText?: string;
  answererName?: string;
  answeringBy?: string | null;
  answeringName?: string | null;
  answeringAt?: number | null;
  upVotes?: number;
  downVotes?: number;
  resolutionNote?: string;
}

export interface StudyRoom {
  id: string;
  title: string;
  category: RoomCategory;
  majorName?: string;
  coverImageUrl?: string;
  activeStudents: number;
  focusMinutes: number;
  isJoined: boolean;
  messages: LiveMessageItem[];
  participants: StudyParticipant[];
  activeLiveQuestion?: ActiveLiveQuestion | null;
  activeLiveAnswer?: ActiveLiveAnswer | null;
}

export interface AnswerItem {
  id: string;
  author: string;
  body: string;
  createdAt: string;
  verified?: boolean;
  verifiedBy?: string[];
}

export interface QuestionItem {
  id: string;
  title: string;
  detail: string;
  topic: string;
  author?: string;
  roomId?: string;
  roomTitle?: string;
  createdAt?: string;
  createdAtMs?: number;
  votes: number;
  hasVoted: boolean;
  verified?: boolean;
  status?: 'accepted' | 'discarded';
  resolutionNote?: string;
  answers: AnswerItem[];
}

export interface SavedAccount {
  email: string;
  password: string;
  studentName: string;
  provider: AccountProvider;
  jurusan: string;
  courses: string[];
  interests: string[];
  onboardingCompleted: boolean;
}

export interface StudyProfileState {
  accountProvider: AccountProvider;
  accountEmail: string;
  accountLabel: string;
  onboardingCompleted: boolean;
  studentName: string;
  jurusan: string;
  courses: string[];
  interests: string[];
  goal: string;
  points: number;
  completedSessions: number;
  completedFocusMinutes: number;
  defaultFocusMinutes: number;
  studyMode: StudyMode;
  privateChatEnabled: boolean;
  privateChatMotif: string;
  specialistBadges: string[];
  privateChatCooldowns: Record<string, number>;
  dailyVerifiedDate: string;
  dailyVerifiedCount: number;
  verifiedItemIds: string[];
  ambientMixer: AmbientMixerState;
}
