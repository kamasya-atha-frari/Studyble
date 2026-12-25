import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  AppState,
  SafeAreaView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { createAudioPlayer, setAudioModeAsync } from 'expo-audio';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import {
  Poppins_400Regular,
  Poppins_500Medium,
  Poppins_600SemiBold,
  Poppins_700Bold,
  Poppins_800ExtraBold,
  useFonts,
} from '@expo-google-fonts/poppins';
import {
  DefaultTheme,
  NavigationContainer,
  Theme,
  getFocusedRouteNameFromRoute,
} from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { registerNativeAudioAdapter } from './src/audio/ambientAudioEngine';
import {
  BreakAlarmOverlay,
  BreakAlarmOverlayMode,
} from './src/components/BreakAlarmOverlay';
import { BreakGameModal } from './src/components/BreakGameModal';
import { SlidingTabBar } from './src/components/SlidingTabBar';
import { LiveRoomScreen } from './src/screens/LiveRoomScreen';
import { ManageProfileScreen } from './src/screens/ManageProfileScreen';
import {
  OnboardingFlowScreen,
  OnboardingPayload,
  OnboardingStep,
  UsernameActionResult,
} from './src/screens/OnboardingFlowScreen';
import { PrivacySettingsScreen } from './src/screens/PrivacySettingsScreen';
import { ProAtCertificationScreen } from './src/screens/ProAtCertificationScreen';
import { ProfileFAQScreen } from './src/screens/ProfileFAQScreen';
import { ProfileScreen } from './src/screens/ProfileScreen';
import { QnAScreen } from './src/screens/QnAScreen';
import { QuestionDetailScreen } from './src/screens/QuestionDetailScreen';
import { RoomsScreen } from './src/screens/RoomsScreen';
import { StudyReceiptScreen } from './src/screens/StudyReceiptScreen';
import {
  ALREADY_ANSWERED_ERROR,
  LiveAnswerSubmitResult,
  SyncedRoomMessage,
  resolveRoomAnswerInFirebase,
  sendRoomMessageToFirebase,
  submitRoomAnswerToFirebase,
  subscribeToMultipleRoomMessages,
  toggleRoomQuestionVoteInFirebase,
  voteRoomAnswerInFirebase,
} from './src/services/liveRoomMessages';
import { getSharedRoomId } from './src/services/liveRoomPresence';
import {
  mergeQuestionLists,
  publishGlobalQuestion,
  publishQuestionAnswer,
  subscribeToGlobalQuestions,
} from './src/services/qnaSync';
import {
  RemoteUsernameRecord,
  SESSION_HEARTBEAT_INTERVAL_MS,
  checkUsernameAvailability,
  refreshUsernameSessionHeartbeat,
  releaseUsernameSessionLock,
  reserveUsernameInFirebase,
  signInWithUsernameInFirebase,
  syncUserProfileToFirebase,
} from './src/services/usernameRegistry';
import {
  INITIAL_PROFILE,
  INITIAL_QUESTIONS,
  INITIAL_ROOMS,
  RegisteredUserProfiles,
  VERIFIED_VOTE_THRESHOLD,
  ensureRoomsForAcademicProfile,
  getOrCreateDeviceUserId,
  loadBreakEndAtMs,
  loadStudybleData,
  normalizeUsernameKey,
  resetStudybleData,
  saveActiveSession,
  saveBreakEndAtMs,
  saveProfile,
  saveQuestions,
  saveRegisteredUserProfiles,
  saveRooms,
} from './src/storage/storage';
import { COLORS, FONTS } from './src/theme/tokens';
import {
  ActiveLiveAnswer,
  ActiveLiveQuestion,
  AmbientMixerState,
  LiveMessageItem,
  LiveMessageKind,
  LiveVoteChoice,
  QuestionItem,
  StudyMode,
  StudyProfileState,
  StudyRoom,
} from './src/types/studyble';
import {
  DAILY_VERIFIED_LIMIT_LOW_LEVEL,
  PRIVATE_CHAT_COOLDOWN_MS,
  PRIVATE_HELP_REWARD_POINTS,
  QNA_VERIFIED_ANSWER_POINTS,
  VerificationResult,
  getLocalDateKey,
  getPeerCooldownRemainingMs,
  getProgressionInfo,
  getTodayVerifiedCount,
  isSubjectToDailyVerifiedCap,
} from './src/utils/progression';

type RootTabParamList = {
  RoomsTab: undefined;
  QnATab: undefined;
  ProfileTab: undefined;
};

type RoomsStackParamList = {
  RoomsList: undefined;
  LiveRoom: { roomId: string };
};

type QnAStackParamList = {
  QnAList: undefined;
  QuestionDetail: { questionId: string };
};

type ProfileStackParamList = {
  ProfileHome: undefined;
  ManageProfile: undefined;
  ProAtCertification: undefined;
  StudyReceipt: undefined;
  PrivacySettings: undefined;
  ProfileFAQ: undefined;
};

const Tab = createBottomTabNavigator<RootTabParamList>();
const RoomsStack = createNativeStackNavigator<RoomsStackParamList>();
const QnAStack = createNativeStackNavigator<QnAStackParamList>();
const ProfileStack = createNativeStackNavigator<ProfileStackParamList>();

void SplashScreen.preventAutoHideAsync().catch(() => {});

const STUDYBLE_NAV_THEME: Theme = {
  ...DefaultTheme,
  colors: {
    ...DefaultTheme.colors,
    primary: COLORS.maroon,
    background: COLORS.cream,
    card: COLORS.surface,
    text: COLORS.textPrimary,
    border: COLORS.border,
    notification: COLORS.butterYellow,
  },
  fonts: {
    regular: { fontFamily: FONTS.regular, fontWeight: 'normal' },
    medium: { fontFamily: FONTS.medium, fontWeight: 'normal' },
    bold: { fontFamily: FONTS.bold, fontWeight: 'normal' },
    heavy: { fontFamily: FONTS.extraBold, fontWeight: 'normal' },
  },
};

const BREAK_DURATION_SECONDS = 5 * 60;
const BREAK_CUE_SECONDS = 5;
const LIVE_ANSWER_VOTE_DURATION_MS = 30 * 1000;
const BASE_TAB_BAR_STYLE = {
  backgroundColor: COLORS.maroon,
  borderTopColor: COLORS.maroonSoft,
} as const;

function buildProfileFromRemoteRecord(
  record: RemoteUsernameRecord,
  localFallback?: StudyProfileState
): StudyProfileState {
  const base = localFallback ?? INITIAL_PROFILE;
  return {
    ...base,
    accountProvider: 'guest',
    accountEmail: '',
    accountLabel: 'Studyble Member',
    onboardingCompleted: true,
    studentName: record.username,
    jurusan: record.major || base.jurusan,
    courses: record.courses,
    interests: record.interests,
    goal: record.goal || base.goal,
    points: Math.max(record.points, localFallback?.points ?? 0),
    completedSessions: Math.max(
      record.completedSessions,
      localFallback?.completedSessions ?? 0
    ),
    completedFocusMinutes: Math.max(
      record.completedFocusMinutes,
      localFallback?.completedFocusMinutes ?? 0
    ),
    defaultFocusMinutes:
      record.defaultFocusMinutes || base.defaultFocusMinutes || 25,
    privateChatEnabled: record.privateChatEnabled,
    privateChatMotif: record.privateChatMotif || base.privateChatMotif,
    specialistBadges: Array.from(
      new Set([...(localFallback?.specialistBadges ?? []), ...record.specialistBadges])
    ),
    studyMode: 'avatar',
  };
}

function buildQuestionFromLiveMessage(
  room: StudyRoom,
  msg: LiveMessageItem
): QuestionItem {
  return {
    id: msg.id,
    title: msg.text,
    detail: '',
    topic: room.title,
    author: msg.sender,
    roomId: room.id,
    roomTitle: room.title,
    createdAt: msg.createdAt,
    createdAtMs: msg.createdAtMs,
    votes: msg.votes,
    hasVoted: msg.hasVoted,
    verified: msg.verified,
    status: msg.status,
    resolutionNote: msg.resolutionNote,
    answers: msg.answerText
      ? [
          {
            id: `ans-${msg.id}`,
            author: msg.answererName ?? 'Peer',
            body: msg.answerText,
            createdAt: msg.createdAt,
            verified: msg.verified,
          },
        ]
      : [],
  };
}

registerNativeAudioAdapter({
  async createLoopingPlayer(source, initialVolume) {
    const player = createAudioPlayer(source);
    player.loop = true;
    player.volume = initialVolume;
    return {
      play: () => player.play(),
      pause: () => player.pause(),
      setVolume: (vol) => {
        player.volume = vol;
      },
      release: () => {
        try {
          player.loop = false;
          player.pause();
          player.volume = 0;
        } finally {
          player.remove();
        }
      },
    };
  },
});

export default function App() {
  const [fontsLoaded, fontError] = useFonts({
    Poppins_400Regular,
    Poppins_500Medium,
    Poppins_600SemiBold,
    Poppins_700Bold,
    Poppins_800ExtraBold,
  });
  const fontsReady = fontsLoaded || Boolean(fontError);

  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [rooms, setRooms] = useState<StudyRoom[]>(INITIAL_ROOMS);
  const [questions, setQuestions] = useState<QuestionItem[]>(INITIAL_QUESTIONS);
  const [profile, setProfile] = useState<StudyProfileState>(INITIAL_PROFILE);
  const [deviceUserId, setDeviceUserId] = useState<string>('current-user');
  const deviceUserIdRef = useRef<string>(deviceUserId);
  useEffect(() => {
    deviceUserIdRef.current = deviceUserId;
  }, [deviceUserId]);
  const [registeredProfiles, setRegisteredProfiles] =
    useState<RegisteredUserProfiles>({});
  const [remoteMessagesByRoomId, setRemoteMessagesByRoomId] = useState<
    Record<string, SyncedRoomMessage[]>
  >({});
  const [hasConfirmedUsername, setHasConfirmedUsername] =
    useState<boolean>(false);
  const [onboardingInitialStep, setOnboardingInitialStep] =
    useState<OnboardingStep>('welcome');

  const registeredProfilesRef =
    useRef<RegisteredUserProfiles>(registeredProfiles);
  useEffect(() => {
    registeredProfilesRef.current = registeredProfiles;
  }, [registeredProfiles]);

  const remoteGlobalQuestionsRef = useRef<QuestionItem[]>([]);
  const remoteGlobalQuestionIdsRef = useRef<Set<string>>(new Set());

  // Subscribe to global Q&A questions & answers in Firebase RTDB (`qna/questions`)
  useEffect(() => {
    return subscribeToGlobalQuestions((remoteQuestions) => {
      remoteGlobalQuestionsRef.current = remoteQuestions;
      remoteGlobalQuestionIdsRef.current = new Set(
        remoteQuestions.map((q) => q.id)
      );
      setQuestions((prev) => {
        const merged = mergeQuestionLists(prev, remoteQuestions);
        void saveQuestions(merged);
        return merged;
      });
    });
  }, []);

  // Subscribe to Firebase RTDB messages across all of the user's rooms so Peer Q&A stays updated across devices
  const subscribedSharedRoomIdsKey = useMemo(
    () =>
      Array.from(new Set(rooms.map((room) => getSharedRoomId(room))))
        .sort()
        .join('|'),
    [rooms]
  );

  useEffect(() => {
    if (!subscribedSharedRoomIdsKey || !deviceUserId) return;
    const roomIds = subscribedSharedRoomIdsKey.split('|').filter(Boolean);
    return subscribeToMultipleRoomMessages({
      roomIds,
      currentUserId: deviceUserId,
      onAllMessagesChange: (map) => {
        setRemoteMessagesByRoomId(map);
      },
    });
  }, [subscribedSharedRoomIdsKey, deviceUserId]);

  // Unified Peer Q&A list: persisted questions + local room questions + live Firebase RTDB room questions
  const unifiedQuestions = useMemo<QuestionItem[]>(() => {
    const byId = new Map<string, QuestionItem>();

    for (const q of questions) {
      byId.set(q.id, q);
    }

    for (const room of rooms) {
      for (const msg of room.messages) {
        if (msg.kind !== 'question' || byId.has(msg.id)) continue;
        byId.set(msg.id, buildQuestionFromLiveMessage(room, msg));
      }
    }

    // Merge real-time Firebase questions & answers from other devices into Peer Q&A
    const roomBySharedId = new Map<string, StudyRoom>();
    for (const room of rooms) {
      roomBySharedId.set(getSharedRoomId(room), room);
    }

    for (const [sharedId, remoteList] of Object.entries(remoteMessagesByRoomId)) {
      const matchedRoom = roomBySharedId.get(sharedId);
      for (const msg of remoteList) {
        if (msg.kind !== 'question') continue;
        const resolvedRoomTitle =
          msg.roomTitle || matchedRoom?.title || 'Study Room';
        const resolvedRoomId = matchedRoom?.id || sharedId;
        const existing = byId.get(msg.id);

        if (existing) {
          const hasSyncedAnswer =
            Boolean(msg.answerText) &&
            !existing.answers.some((a) => a.body === msg.answerText);
          const nextAnswers =
            hasSyncedAnswer && msg.answerText
              ? [
                  ...existing.answers,
                  {
                    id: msg.answerId || `ans-${msg.id}`,
                    author: msg.answererName || 'Peer',
                    body: msg.answerText,
                    createdAt: msg.createdAt,
                    verified: msg.status === 'accepted',
                  },
                ]
              : existing.answers;
          byId.set(msg.id, {
            ...existing,
            votes: Math.max(existing.votes, msg.votes),
            status: msg.status ?? existing.status,
            verified: msg.verified || existing.verified,
            resolutionNote: msg.resolutionNote ?? existing.resolutionNote,
            answers: nextAnswers,
          });
        } else {
          byId.set(msg.id, {
            id: msg.id,
            title: msg.text,
            detail: '',
            topic: resolvedRoomTitle,
            author: msg.sender,
            roomId: resolvedRoomId,
            roomTitle: resolvedRoomTitle,
            createdAt: msg.createdAt,
            createdAtMs: msg.createdAtMs,
            votes: msg.votes,
            hasVoted: msg.hasVoted,
            verified: msg.verified,
            status: msg.status,
            resolutionNote: msg.resolutionNote,
            answers: msg.answerText
              ? [
                  {
                    id: msg.answerId || `ans-${msg.id}`,
                    author: msg.answererName || 'Peer',
                    body: msg.answerText,
                    createdAt: msg.createdAt,
                    verified: msg.status === 'accepted',
                  },
                ]
              : [],
          });
        }
      }
    }

    return Array.from(byId.values()).sort(
      (a, b) => (b.createdAtMs ?? 0) - (a.createdAtMs ?? 0)
    );
  }, [questions, rooms, remoteMessagesByRoomId]);

  const unifiedQuestionsRef = useRef<QuestionItem[]>(unifiedQuestions);
  unifiedQuestionsRef.current = unifiedQuestions;

  // Shared Pomodoro timer state synced across Home (RoomsScreen) and Join Live (LiveRoomScreen)
  const focusMinutes = Math.max(1, profile.defaultFocusMinutes);
  const [focusDurationSeconds, setFocusDurationSeconds] = useState<number>(
    INITIAL_PROFILE.defaultFocusMinutes * 60
  );
  const [secondsLeft, setSecondsLeft] = useState<number>(
    INITIAL_PROFILE.defaultFocusMinutes * 60
  );
  const [isRunning, setIsRunning] = useState<boolean>(false);
  const [isAlarmFinished, setIsAlarmFinished] = useState<boolean>(false);

  const focusDurationSecondsRef = useRef<number>(focusDurationSeconds);
  useEffect(() => {
    focusDurationSecondsRef.current = focusDurationSeconds;
  }, [focusDurationSeconds]);

  const secondsLeftRef = useRef<number>(secondsLeft);
  useEffect(() => {
    secondsLeftRef.current = secondsLeft;
  }, [secondsLeft]);

  const isAlarmFinishedRef = useRef<boolean>(isAlarmFinished);
  useEffect(() => {
    isAlarmFinishedRef.current = isAlarmFinished;
  }, [isAlarmFinished]);

  // Full-screen BREAK TIME lock (5 -> 1), 5-minute wall-clock break timer, and break-finished alarm ("Small progress is still progress")
  const [breakCueCountdown, setBreakCueCountdown] = useState<number | null>(null);
  const [breakEndAtMs, setBreakEndAtMs] = useState<number | null>(null);
  const [breakSecondsLeft, setBreakSecondsLeft] = useState<number>(0);
  const [isBreakFinished, setIsBreakFinished] = useState<boolean>(false);
  const [breakGameOpen, setBreakGameOpen] = useState<boolean>(false);

  const breakEndAtMsRef = useRef<number | null>(breakEndAtMs);
  useEffect(() => {
    breakEndAtMsRef.current = breakEndAtMs;
  }, [breakEndAtMs]);

  const profileRef = useRef<StudyProfileState>(profile);
  useEffect(() => {
    profileRef.current = profile;
  }, [profile]);

  const roomsRef = useRef<StudyRoom[]>(rooms);
  useEffect(() => {
    roomsRef.current = rooms;
  }, [rooms]);

  useEffect(() => {
    void setAudioModeAsync({
      playsInSilentMode: true,
      interruptionMode: 'mixWithOthers',
    }).catch(() => {});
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      const [data, persistedBreakEndAtMs, resolvedDeviceUserId] =
        await Promise.all([
          loadStudybleData(),
          loadBreakEndAtMs(),
          getOrCreateDeviceUserId(),
        ]);
      if (!active) return;
      setDeviceUserId(resolvedDeviceUserId);
      deviceUserIdRef.current = resolvedDeviceUserId;

      const activeKey = data.activeSession.hasSignedIn
        ? normalizeUsernameKey(data.activeSession.activeUsername)
        : '';
      const sessionMatchedProfile = activeKey
        ? data.registeredProfiles[activeKey]
        : undefined;

      // Always start with camera OFF ('avatar') on app startup
      const loadedProfile: StudyProfileState = {
        ...(sessionMatchedProfile ?? data.profile),
        ...(data.activeSession.hasSignedIn && data.activeSession.activeUsername
          ? {
              studentName:
                sessionMatchedProfile?.studentName ||
                data.activeSession.activeUsername,
              onboardingCompleted: true,
            }
          : {}),
        studyMode: 'avatar',
      };
      const syncedRooms = ensureRoomsForAcademicProfile(data.rooms, {
        jurusan: loadedProfile.jurusan,
        courses: loadedProfile.courses,
        interests: loadedProfile.interests,
      });
      setRooms(syncedRooms);
      roomsRef.current = syncedRooms;
      void saveRooms(syncedRooms);
      const hydratedQuestions = mergeQuestionLists(
        data.questions,
        remoteGlobalQuestionsRef.current
      );
      setQuestions(hydratedQuestions);
      void saveQuestions(hydratedQuestions);
      setProfile(loadedProfile);
      profileRef.current = loadedProfile;
      setRegisteredProfiles(data.registeredProfiles);
      registeredProfilesRef.current = data.registeredProfiles;
      if (Object.keys(data.registeredProfiles).length > 0) {
        void saveRegisteredUserProfiles(data.registeredProfiles);
      }
      if (data.activeSession.hasSignedIn && data.activeSession.activeUsername) {
        setHasConfirmedUsername(true);
        void saveActiveSession(data.activeSession);
        // Reconcile restored session & refresh single-device lock in Firebase RTDB
        void (async () => {
          const signInRes = await signInWithUsernameInFirebase(
            loadedProfile.studentName,
            resolvedDeviceUserId
          );
          if (!active) return;
          if (signInRes.lockedByOtherDevice) {
            // Another device took over after timeout — sign this device out cleanly
            void saveActiveSession({ activeUsername: '', hasSignedIn: false });
            setHasConfirmedUsername(false);
            setOnboardingInitialStep('welcome');
            return;
          }
          if (signInRes.ok && signInRes.record) {
            const reconciled = buildProfileFromRemoteRecord(
              signInRes.record,
              profileRef.current
            );
            profileRef.current = reconciled;
            setProfile(reconciled);
            void saveProfile(reconciled);
            const rKey = normalizeUsernameKey(reconciled.studentName);
            if (rKey) {
              setRegisteredProfiles((prev) => {
                const nextReg: RegisteredUserProfiles = {
                  ...prev,
                  [rKey]: reconciled,
                };
                registeredProfilesRef.current = nextReg;
                void saveRegisteredUserProfiles(nextReg);
                return nextReg;
              });
            }
            setRooms((prev) => {
              const resynced = ensureRoomsForAcademicProfile(prev, {
                jurusan: reconciled.jurusan,
                courses: reconciled.courses,
                interests: reconciled.interests,
              });
              roomsRef.current = resynced;
              void saveRooms(resynced);
              return resynced;
            });
          } else if (signInRes.notFound) {
            void reserveUsernameInFirebase({
              profile: loadedProfile,
              deviceUserId: resolvedDeviceUserId,
            });
          }
        })();
      }
      const initialFocusSec = Math.max(1, loadedProfile.defaultFocusMinutes) * 60;
      focusDurationSecondsRef.current = initialFocusSec;
      secondsLeftRef.current = initialFocusSec;
      setFocusDurationSeconds(initialFocusSec);
      setSecondsLeft(initialFocusSec);
      isAlarmFinishedRef.current = false;
      setIsRunning(false);
      setIsAlarmFinished(false);

      if (persistedBreakEndAtMs !== null) {
        const remaining = Math.ceil((persistedBreakEndAtMs - Date.now()) / 1000);
        if (remaining > 0) {
          setBreakEndAtMs(persistedBreakEndAtMs);
          setBreakSecondsLeft(remaining);
          setIsBreakFinished(false);
        } else {
          // 5-minute break already elapsed while app was closed/backgrounded
          void saveBreakEndAtMs(null);
          setBreakEndAtMs(null);
          setBreakSecondsLeft(0);
          setIsBreakFinished(true);
        }
      }

      setIsLoading(false);
    })();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (fontsReady && !isLoading) {
      void SplashScreen.hideAsync().catch(() => {});
    }
  }, [fontsReady, isLoading]);

  // Keep the active user's profile synced in the username registry whenever points, sessions, badges, or preferences change
  useEffect(() => {
    if (!hasConfirmedUsername || !profile.onboardingCompleted) return;
    const key = normalizeUsernameKey(profile.studentName);
    if (!key) return;
    setRegisteredProfiles((prev) => {
      const next: RegisteredUserProfiles = {
        ...prev,
        [key]: {
          ...profile,
          studyMode: 'avatar',
        },
      };
      registeredProfilesRef.current = next;
      void saveRegisteredUserProfiles(next);
      return next;
    });
  }, [hasConfirmedUsername, profile]);

  const handleEnterLiveRoom = useCallback((roomId: string) => {
    setRooms((prev) => {
      const updated = prev.map((room) => {
        if (room.id !== roomId || room.isJoined) return room;
        return {
          ...room,
          isJoined: true,
          activeStudents: room.activeStudents + 1,
        };
      });
      void saveRooms(updated);
      return updated;
    });
  }, []);

  const handleLeaveRoom = useCallback((roomId: string) => {
    setRooms((prev) => {
      const updated = prev.map((room) => {
        if (room.id !== roomId || !room.isJoined) return room;
        return {
          ...room,
          isJoined: false,
          activeStudents: Math.max(0, room.activeStudents - 1),
        };
      });
      void saveRooms(updated);
      return updated;
    });
  }, []);

  const handleSendLiveMessage = useCallback(
    (
      roomId: string,
      text: string,
      onSyncError?: (errorMessage: string) => void
    ) => {
      const clean = text.trim();
      if (!clean) return;

      const now = Date.now();
      const senderId = deviceUserIdRef.current;
      const msgId = `m-${now}-${Math.random().toString(36).slice(2, 6)}`;
      const senderName = profileRef.current.studentName;
      const targetRoom = roomsRef.current.find((r) => r.id === roomId);
      const originRoomTitle = targetRoom?.title ?? 'Study Room';

      // 1. Optimistically prepend to the active room's messages immediately so the sender
      //    always sees their sent message in the Chat drawer right away (no floating popup for sender).
      setRooms((prev) => {
        const updated = prev.map((room) => {
          if (room.id !== roomId) return room;
          const nextAnswer: ActiveLiveAnswer | null | undefined =
            room.activeLiveAnswer && room.activeLiveAnswer.status !== 'voting'
              ? null
              : room.activeLiveAnswer;

          return {
            ...room,
            activeLiveAnswer: nextAnswer,
            messages: [
              {
                id: msgId,
                senderId,
                sender: senderName,
                text: clean,
                kind: 'question' as LiveMessageKind,
                votes: 0,
                hasVoted: false,
                verified: false,
                createdAt: 'Just now',
                createdAtMs: now,
              },
              ...room.messages,
            ],
          };
        });
        roomsRef.current = updated;
        void saveRooms(updated);
        return updated;
      });

      // 2. Broadcast to Firebase RTDB (`rooms/${sharedRoomId}/messages/${msgId}`) with error surfacing
      const sharedId = targetRoom ? getSharedRoomId(targetRoom) : roomId;
      void sendRoomMessageToFirebase({
        roomId: sharedId,
        roomTitle: originRoomTitle,
        id: msgId,
        senderId,
        sender: senderName,
        text: clean,
        createdAtMs: now,
        onError: onSyncError,
      });

      // Persist linked question in Peer Q&A so tapping it opens its answer thread
      const linkedQuestion: QuestionItem = {
        id: msgId,
        title: clean,
        detail: '',
        topic: originRoomTitle,
        author: senderName,
        roomId,
        roomTitle: originRoomTitle,
        createdAt: 'Just now',
        createdAtMs: now,
        votes: 1,
        hasVoted: true,
        verified: false,
        answers: [],
      };
      setQuestions((prev) => {
        const updated = [linkedQuestion, ...prev];
        void saveQuestions(updated);
        return updated;
      });
      void publishGlobalQuestion(linkedQuestion);
    },
    []
  );

  const handleSubmitLiveAnswer = useCallback(
    async (
      roomId: string,
      questionId: string,
      answerText: string,
      questionMeta?: ActiveLiveQuestion
    ): Promise<LiveAnswerSubmitResult> => {
      const clean = answerText.trim();
      if (!clean) {
        return { ok: false, error: 'Please write an answer before submitting.' };
      }

      const now = Date.now();
      const answerId = `ans-${now}`;
      const answererId = deviceUserIdRef.current;
      const answererName = profileRef.current.studentName;
      const targetRoom = roomsRef.current.find((r) => r.id === roomId);
      const activeQSnapshot =
        questionMeta && questionMeta.id === questionId
          ? questionMeta
          : targetRoom?.activeLiveQuestion?.id === questionId
          ? targetRoom.activeLiveQuestion
          : undefined;
      if (!targetRoom || !activeQSnapshot) {
        return { ok: false, error: 'Question is no longer available.' };
      }

      // Fast local check: block immediately if this question already has an answer
      const existingLocalMsg = targetRoom.messages.find(
        (m) => m.id === questionId
      );
      if (existingLocalMsg?.answerText?.trim()) {
        return {
          ok: false,
          alreadyAnswered: true,
          error: ALREADY_ANSWERED_ERROR,
        };
      }

      // Atomically claim the single-answer lock in Firebase RTDB BEFORE updating local state
      const sharedId = getSharedRoomId(targetRoom);
      const voteEndsAtMs = now + LIVE_ANSWER_VOTE_DURATION_MS;
      const firebaseResult = await submitRoomAnswerToFirebase({
        roomId: sharedId,
        messageId: questionId,
        answerId,
        answerText: clean,
        answererId,
        answererName,
        voteEndsAtMs,
      });

      if (!firebaseResult.ok) {
        return firebaseResult;
      }

      setRooms((prev) => {
        const updated = prev.map((room) => {
          if (room.id !== roomId) return room;
          const activeQ = activeQSnapshot;

          const newAnswer: ActiveLiveAnswer = {
            id: answerId,
            roomId,
            questionId: activeQ.id,
            questionText: activeQ.text,
            askerName: activeQ.askerName,
            answererName,
            answererIsSelf: true,
            text: clean,
            upVotes: 0,
            downVotes: 0,
            userVote: null,
            voteEndsAtMs,
            status: 'voting',
            pointAwarded: false,
          };

          const hasQuestionMsg = room.messages.some((m) => m.id === activeQ.id);
          const nextMessages = hasQuestionMsg
            ? room.messages.map((m) =>
                m.id === activeQ.id
                  ? {
                      ...m,
                      answerText: clean,
                      answererName,
                      createdAtMs: now,
                    }
                  : m
              )
            : [
                {
                  id: activeQ.id,
                  senderId: activeQ.askerId,
                  sender: activeQ.askerName,
                  text: activeQ.text,
                  kind: 'question' as LiveMessageKind,
                  votes: 1,
                  hasVoted: false,
                  verified: false,
                  answerText: clean,
                  answererName,
                  createdAt: 'Just now',
                  createdAtMs: now,
                },
                ...room.messages,
              ];

          return {
            ...room,
            activeLiveQuestion:
              room.activeLiveQuestion?.id === activeQ.id
                ? null
                : room.activeLiveQuestion,
            activeLiveAnswer: newAnswer,
            messages: nextMessages,
          };
        });
        roomsRef.current = updated;
        void saveRooms(updated);
        return updated;
      });

      // Mirror the live answer into the linked Q&A thread and sync globally via Firebase RTDB
      const newAnswerEntry = {
        id: answerId,
        author: answererName,
        body: clean,
        createdAt: 'Just now',
      };
      const existingLiveQ = unifiedQuestionsRef.current.find(
        (q) => q.id === questionId
      );
      const syncedLiveQuestion: QuestionItem = existingLiveQ
        ? {
            ...existingLiveQ,
            createdAtMs: now,
            answers: [...existingLiveQ.answers, newAnswerEntry],
          }
        : {
            id: activeQSnapshot.id,
            title: activeQSnapshot.text,
            detail: '',
            topic: targetRoom.title,
            author: activeQSnapshot.askerName,
            roomId: targetRoom.id,
            roomTitle: targetRoom.title,
            createdAt: activeQSnapshot.createdAt,
            createdAtMs: now,
            votes: 1,
            hasVoted: false,
            answers: [newAnswerEntry],
          };

      setQuestions((prev) => {
        const exists = prev.some((q) => q.id === questionId);
        const updated = exists
          ? prev.map((q) =>
              q.id === questionId
                ? {
                    ...q,
                    createdAtMs: now,
                    answers: [...q.answers, newAnswerEntry],
                  }
                : q
            )
          : [syncedLiveQuestion, ...prev];
        void saveQuestions(updated);
        return updated;
      });
      if (remoteGlobalQuestionIdsRef.current.has(syncedLiveQuestion.id)) {
        void publishQuestionAnswer(
          syncedLiveQuestion.id,
          syncedLiveQuestion.answers
        );
      } else {
        void publishGlobalQuestion(syncedLiveQuestion);
      }

      return { ok: true };
    },
    []
  );

  const handleVoteLiveAnswer = useCallback(
    (
      roomId: string,
      answerId: string,
      choice: LiveVoteChoice,
      questionId?: string
    ) => {
      const targetRoom = roomsRef.current.find((r) => r.id === roomId);
      const targetQuestionId =
        questionId || targetRoom?.activeLiveAnswer?.questionId;
      if (targetRoom && targetQuestionId) {
        const sharedId = getSharedRoomId(targetRoom);
        void voteRoomAnswerInFirebase({
          roomId: sharedId,
          messageId: targetQuestionId,
          voterId: deviceUserIdRef.current,
          choice,
        });
      }

      setRooms((prev) => {
        const updated = prev.map((room) => {
          if (room.id !== roomId) return room;
          const ans = room.activeLiveAnswer;
          if (!ans || ans.id !== answerId || ans.status !== 'voting') {
            return room;
          }

          let upVotes = ans.upVotes;
          let downVotes = ans.downVotes;
          let nextVote: LiveVoteChoice | null = choice;

          if (ans.userVote === choice) {
            // Toggle off existing vote
            if (choice === 'up') upVotes = Math.max(0, upVotes - 1);
            else downVotes = Math.max(0, downVotes - 1);
            nextVote = null;
          } else {
            // Remove previous vote if switching sides
            if (ans.userVote === 'up') upVotes = Math.max(0, upVotes - 1);
            if (ans.userVote === 'down') downVotes = Math.max(0, downVotes - 1);
            // Apply new vote
            if (choice === 'up') upVotes += 1;
            else downVotes += 1;
          }

          return {
            ...room,
            activeLiveAnswer: {
              ...ans,
              upVotes,
              downVotes,
              userVote: nextVote,
            },
          };
        });
        void saveRooms(updated);
        return updated;
      });
    },
    []
  );

  const handleDismissLiveAnswer = useCallback((roomId: string) => {
    setRooms((prev) => {
      const updated = prev.map((room) => {
        if (room.id !== roomId) return room;
        if (!room.activeLiveAnswer || room.activeLiveAnswer.status === 'voting') {
          return room;
        }
        return {
          ...room,
          activeLiveAnswer: null,
        };
      });
      void saveRooms(updated);
      return updated;
    });
  }, []);

  // Resolve any active 30-second live answer vote once its countdown ends
  const hasVotingLiveAnswer = rooms.some(
    (r) => r.activeLiveAnswer?.status === 'voting'
  );

  useEffect(() => {
    if (!hasVotingLiveAnswer) return;

    const resolveExpiredVotes = () => {
      const now = Date.now();
      const currentRooms = roomsRef.current;
      const currentProfile = profileRef.current;
      const level = getProgressionInfo(currentProfile.points).level;
      let runningTodayCount = getTodayVerifiedCount(
        currentProfile.dailyVerifiedDate,
        currentProfile.dailyVerifiedCount
      );

      let changed = false;
      let pointsDelta = 0;
      const newlyVerifiedKeys: string[] = [];

      const updatedRooms = currentRooms.map((room) => {
        const ans = room.activeLiveAnswer;
        if (!ans || ans.status !== 'voting' || now < ans.voteEndsAtMs) {
          return room;
        }

        changed = true;
        const isAccepted = ans.upVotes > ans.downVotes;

        if (!isAccepted) {
          // Downvoted / Discarded: keep visible in history with grayed-out style & +0 pts
          const discardedNote = 'Downvoted · Discarded (+0 pts)';
          const hasQuestionMsg = room.messages.some(
            (m) => m.id === ans.questionId
          );
          const nextMessages = hasQuestionMsg
            ? room.messages.map((m) =>
                m.id === ans.questionId
                  ? {
                      ...m,
                      status: 'discarded' as const,
                      verified: false,
                      answerText: ans.text,
                      answererName: ans.answererName,
                      upVotes: ans.upVotes,
                      downVotes: ans.downVotes,
                      resolutionNote: discardedNote,
                      createdAtMs: now,
                    }
                  : m
              )
            : [
                {
                  id: ans.questionId || `m-discarded-${ans.id}`,
                  sender: ans.askerName,
                  text: ans.questionText,
                  kind: 'question' as LiveMessageKind,
                  votes: ans.upVotes,
                  hasVoted: false,
                  verified: false,
                  status: 'discarded' as const,
                  answerText: ans.text,
                  answererName: ans.answererName,
                  upVotes: ans.upVotes,
                  downVotes: ans.downVotes,
                  resolutionNote: discardedNote,
                  createdAt: 'Just now',
                  createdAtMs: now,
                },
                ...room.messages,
              ];

          void resolveRoomAnswerInFirebase({
            roomId: getSharedRoomId(room),
            messageId: ans.questionId,
            status: 'discarded',
            upVotes: ans.upVotes,
            downVotes: ans.downVotes,
            resolutionNote: discardedNote,
          });

          return {
            ...room,
            activeLiveAnswer: {
              ...ans,
              status: 'discarded' as const,
              pointAwarded: false,
              resolutionNote: discardedNote,
            },
            messages: nextMessages,
          };
        }

        // Accepted (upVotes > downVotes): keep in history & archive, award +1 pt subject to daily cap
        const itemKey = `live-answer:${room.id}:${ans.id}`;
        const alreadyVerified =
          currentProfile.verifiedItemIds.includes(itemKey) ||
          newlyVerifiedKeys.includes(itemKey);
        const cappedForToday =
          isSubjectToDailyVerifiedCap(level) &&
          runningTodayCount >= DAILY_VERIFIED_LIMIT_LOW_LEVEL;

        let pointAwarded = false;
        let resolutionNote = 'Accepted · Ready to use';

        if (ans.answererIsSelf && !alreadyVerified && !cappedForToday) {
          pointAwarded = true;
          pointsDelta += QNA_VERIFIED_ANSWER_POINTS;
          runningTodayCount += 1;
          newlyVerifiedKeys.push(itemKey);
          resolutionNote = `Accepted · Ready to use (+${QNA_VERIFIED_ANSWER_POINTS} pt)`;
        } else if (ans.answererIsSelf && cappedForToday) {
          resolutionNote = `Accepted · Daily verified limit (${DAILY_VERIFIED_LIMIT_LOW_LEVEL}/${DAILY_VERIFIED_LIMIT_LOW_LEVEL} for Lv.1–10) reached (+0 pts)`;
        }

        const hasQuestionMsg = room.messages.some(
          (m) => m.id === ans.questionId
        );
        const nextMessages = hasQuestionMsg
          ? room.messages.map((m) =>
              m.id === ans.questionId
                ? {
                    ...m,
                    status: 'accepted' as const,
                    verified: true,
                    votes: Math.max(VERIFIED_VOTE_THRESHOLD, ans.upVotes),
                    answerText: ans.text,
                    answererName: ans.answererName,
                    upVotes: ans.upVotes,
                    downVotes: ans.downVotes,
                    resolutionNote,
                    createdAtMs: now,
                  }
                : m
            )
          : [
              {
                id: ans.questionId || `m-verified-${ans.id}`,
                sender: ans.askerName,
                text: ans.questionText,
                kind: 'question' as LiveMessageKind,
                votes: Math.max(VERIFIED_VOTE_THRESHOLD, ans.upVotes),
                hasVoted: true,
                verified: true,
                status: 'accepted' as const,
                answerText: ans.text,
                answererName: ans.answererName,
                upVotes: ans.upVotes,
                downVotes: ans.downVotes,
                resolutionNote,
                createdAt: 'Verified',
                createdAtMs: now,
              },
              ...room.messages,
            ];

        void resolveRoomAnswerInFirebase({
          roomId: getSharedRoomId(room),
          messageId: ans.questionId,
          status: 'accepted',
          upVotes: ans.upVotes,
          downVotes: ans.downVotes,
          resolutionNote,
        });

        return {
          ...room,
          activeLiveAnswer: {
            ...ans,
            status: 'accepted' as const,
            pointAwarded,
            resolutionNote,
          },
          messages: nextMessages,
        };
      });

      if (!changed) return;

      roomsRef.current = updatedRooms;
      setRooms(updatedRooms);
      void saveRooms(updatedRooms);

      // Sync accepted/discarded live vote resolutions onto linked Peer Q&A questions
      const resolvedByQuestionId = new Map<
        string,
        { status: 'accepted' | 'discarded'; verified: boolean; resolutionNote?: string; answerId: string }
      >();
      for (const room of updatedRooms) {
        const ans = room.activeLiveAnswer;
        if (ans && ans.status !== 'voting' && ans.questionId) {
          resolvedByQuestionId.set(ans.questionId, {
            status: ans.status,
            verified: ans.status === 'accepted',
            resolutionNote: ans.resolutionNote,
            answerId: ans.id,
          });
        }
      }
      if (resolvedByQuestionId.size > 0) {
        setQuestions((prev) => {
          let qChanged = false;
          const nextQs = prev.map((q) => {
            const res = resolvedByQuestionId.get(q.id);
            if (!res) return q;
            qChanged = true;
            return {
              ...q,
              status: res.status,
              verified: res.verified,
              resolutionNote: res.resolutionNote,
              answers: q.answers.map((a) =>
                a.id === res.answerId ? { ...a, verified: res.verified } : a
              ),
            };
          });
          if (qChanged) {
            void saveQuestions(nextQs);
          }
          return qChanged ? nextQs : prev;
        });
      }

      if (pointsDelta > 0 || newlyVerifiedKeys.length > 0) {
        const todayKey = getLocalDateKey();
        const prevToday = getTodayVerifiedCount(
          currentProfile.dailyVerifiedDate,
          currentProfile.dailyVerifiedCount
        );
        const nextProfile: StudyProfileState = {
          ...currentProfile,
          points: currentProfile.points + pointsDelta,
          dailyVerifiedDate: todayKey,
          dailyVerifiedCount: prevToday + newlyVerifiedKeys.length,
          verifiedItemIds: Array.from(
            new Set([...currentProfile.verifiedItemIds, ...newlyVerifiedKeys])
          ),
        };
        profileRef.current = nextProfile;
        setProfile(nextProfile);
        void saveProfile(nextProfile);
      }
    };

    resolveExpiredVotes();
    const intervalId = setInterval(resolveExpiredVotes, 500);
    return () => clearInterval(intervalId);
  }, [hasVotingLiveAnswer]);

  const handleToggleLiveVote = useCallback((roomId: string, messageId: string) => {
    const targetRoom = roomsRef.current.find((r) => r.id === roomId);
    if (targetRoom) {
      void toggleRoomQuestionVoteInFirebase({
        roomId: getSharedRoomId(targetRoom),
        messageId,
        voterId: deviceUserIdRef.current,
      });
    }

    setRooms((prev) => {
      const updated = prev.map((room) => {
        if (room.id !== roomId) return room;
        return {
          ...room,
          messages: room.messages.map((msg) => {
            if (msg.id !== messageId) return msg;
            const nextVoted = !msg.hasVoted;
            const nextVotes = Math.max(0, msg.votes + (nextVoted ? 1 : -1));
            return {
              ...msg,
              hasVoted: nextVoted,
              votes: nextVotes,
              verified: nextVotes >= VERIFIED_VOTE_THRESHOLD,
            };
          }),
        };
      });
      void saveRooms(updated);
      return updated;
    });
  }, []);

  const handleSessionComplete = useCallback((minutes: number) => {
    const earnedMinutes = Math.max(1, Math.floor(minutes));
    setProfile((prev) => {
      const updatedProfile: StudyProfileState = {
        ...prev,
        completedSessions: prev.completedSessions + 1,
        completedFocusMinutes: prev.completedFocusMinutes + earnedMinutes,
      };
      void saveProfile(updatedProfile);
      return updatedProfile;
    });
  }, []);

  // Shared Pomodoro countdown interval
  useEffect(() => {
    if (!isRunning) return;
    const id = setInterval(() => {
      setSecondsLeft((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => clearInterval(id);
  }, [isRunning]);

  // Trigger full-screen locked BREAK TIME 5 -> 1 countdown when focus timer hits 00:00 (0 points)
  useEffect(() => {
    if (!isRunning || secondsLeft > 0) return;
    setIsRunning(false);
    setIsAlarmFinished(true);
    setIsBreakFinished(false);
    setBreakGameOpen(false);
    setBreakCueCountdown(BREAK_CUE_SECONDS);
    handleSessionComplete(focusMinutes);
  }, [isRunning, secondsLeft, focusMinutes, handleSessionComplete]);

  // Tick locked BREAK TIME 5 -> 1 countdown every 1 second
  const isBreakCueActive = breakCueCountdown !== null && breakCueCountdown > 0;
  useEffect(() => {
    if (!isBreakCueActive) return;
    const intervalId = setInterval(() => {
      setBreakCueCountdown((prev) => {
        if (prev === null) return null;
        if (prev <= 1) {
          clearInterval(intervalId);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(intervalId);
  }, [isBreakCueActive]);

  // Transition automatically to BreakGameModal + wall-clock 5-minute break timer once 5 -> 1 finishes
  useEffect(() => {
    if (breakCueCountdown !== 0) return;
    const endAtMs = Date.now() + BREAK_DURATION_SECONDS * 1000;
    setBreakCueCountdown(null);
    const resetSec = Math.max(1, focusDurationSecondsRef.current);
    isAlarmFinishedRef.current = false;
    setIsAlarmFinished(false);
    secondsLeftRef.current = resetSec;
    setSecondsLeft(resetSec);
    setBreakEndAtMs(endAtMs);
    setBreakSecondsLeft(BREAK_DURATION_SECONDS);
    setIsBreakFinished(false);
    setBreakGameOpen(true);
    void saveBreakEndAtMs(endAtMs);
  }, [breakCueCountdown, focusMinutes]);

  const syncBreakTimerWithWallClock = useCallback(() => {
    const targetEndAt = breakEndAtMsRef.current;
    if (targetEndAt === null) return;
    const remaining = Math.ceil((targetEndAt - Date.now()) / 1000);
    if (remaining <= 0) {
      breakEndAtMsRef.current = null;
      setBreakEndAtMs(null);
      setBreakSecondsLeft(0);
      setBreakGameOpen(false);
      setIsBreakFinished(true);
      void saveBreakEndAtMs(null);
    } else {
      setBreakSecondsLeft(remaining);
    }
  }, []);

  // Tick 5-minute break timer against real wall clock while active
  useEffect(() => {
    if (breakEndAtMs === null) return;
    syncBreakTimerWithWallClock();
    const intervalId = setInterval(syncBreakTimerWithWallClock, 1000);
    return () => clearInterval(intervalId);
  }, [breakEndAtMs, syncBreakTimerWithWallClock]);

  // Recalculate remaining break time immediately when returning to Expo Go from another app
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (nextAppState) => {
      if (nextAppState === 'active') {
        syncBreakTimerWithWallClock();
      }
    });
    return () => subscription.remove();
  }, [syncBreakTimerWithWallClock]);

  const handleCloseBreakGame = useCallback(() => {
    setBreakGameOpen(false);
  }, []);

  const handleOpenBreakGame = useCallback(() => {
    setBreakGameOpen(true);
  }, []);

  const handleDismissBreakAlarm = useCallback(() => {
    setIsBreakFinished(false);
    isAlarmFinishedRef.current = false;
    setIsAlarmFinished(false);
    setIsRunning(false);
    const resetSec = Math.max(1, focusDurationSecondsRef.current);
    secondsLeftRef.current = resetSec;
    setSecondsLeft(resetSec);
  }, []);

  const handleStartNextFocusAfterBreak = useCallback(() => {
    setIsBreakFinished(false);
    isAlarmFinishedRef.current = false;
    setIsAlarmFinished(false);
    const resetSec = Math.max(1, focusDurationSecondsRef.current);
    secondsLeftRef.current = resetSec;
    setSecondsLeft(resetSec);
    setIsRunning(true);
  }, []);

  const handleSetFocusDurationSeconds = useCallback((totalSeconds: number) => {
    const clampedSeconds = Math.max(
      1,
      Math.min(180 * 60 + 59, Math.round(totalSeconds))
    );
    const approxMinutes = Math.max(
      1,
      Math.min(180, Math.round(clampedSeconds / 60))
    );
    focusDurationSecondsRef.current = clampedSeconds;
    secondsLeftRef.current = clampedSeconds;
    isAlarmFinishedRef.current = false;
    setFocusDurationSeconds(clampedSeconds);
    setSecondsLeft(clampedSeconds);
    setIsRunning(false);
    setIsAlarmFinished(false);
    setBreakCueCountdown(null);
    setProfile((prev) => {
      if (prev.defaultFocusMinutes === approxMinutes) return prev;
      const updated: StudyProfileState = {
        ...prev,
        defaultFocusMinutes: approxMinutes,
      };
      void saveProfile(updated);
      return updated;
    });
  }, []);

  const handleSetFocusMinutes = useCallback((mins: number) => {
    const clamped = Math.max(1, Math.min(180, Math.round(mins)));
    const nextSeconds = clamped * 60;
    focusDurationSecondsRef.current = nextSeconds;
    secondsLeftRef.current = nextSeconds;
    isAlarmFinishedRef.current = false;
    setFocusDurationSeconds(nextSeconds);
    setProfile((prev) => {
      const updated: StudyProfileState = {
        ...prev,
        defaultFocusMinutes: clamped,
      };
      void saveProfile(updated);
      return updated;
    });
    setIsRunning(false);
    setIsAlarmFinished(false);
    setBreakCueCountdown(null);
    setSecondsLeft(nextSeconds);
  }, []);

  const handleToggleTimer = useCallback(() => {
    if (breakCueCountdown !== null) return;

    if (isAlarmFinishedRef.current) {
      isAlarmFinishedRef.current = false;
      setIsAlarmFinished(false);
      setIsRunning(false);
      const resetSec = Math.max(1, focusDurationSecondsRef.current);
      secondsLeftRef.current = resetSec;
      setSecondsLeft(resetSec);
      return;
    }

    if (secondsLeftRef.current <= 0) {
      const resetSec = Math.max(1, focusDurationSecondsRef.current);
      secondsLeftRef.current = resetSec;
      setSecondsLeft(resetSec);
      setIsRunning(true);
      return;
    }

    setIsRunning((prev) => !prev);
  }, [breakCueCountdown]);

  const handleResetTimer = useCallback(() => {
    if (breakCueCountdown !== null) return;
    setIsRunning(false);
    isAlarmFinishedRef.current = false;
    setIsAlarmFinished(false);
    const resetSec = Math.max(1, focusDurationSecondsRef.current);
    secondsLeftRef.current = resetSec;
    setSecondsLeft(resetSec);
  }, [breakCueCountdown]);

  const handleUpdateAmbientMixer = useCallback((ambientMixer: AmbientMixerState) => {
    setProfile((prev) => {
      const updated: StudyProfileState = { ...prev, ambientMixer };
      void saveProfile(updated);
      return updated;
    });
  }, []);

  const handleChangeStudyMode = useCallback((studyMode: StudyMode) => {
    setProfile((prev) => {
      if (prev.studyMode === studyMode) return prev;
      const updated: StudyProfileState = { ...prev, studyMode };
      void saveProfile(updated);
      return updated;
    });
  }, []);

  const handleCompletePrivateHelp = useCallback(
    (peerId: string, answerId: string): VerificationResult => {
      const now = Date.now();
      const current = profileRef.current;
      const itemKey = `private:${peerId}:${answerId}`;
      const todayKey = getLocalDateKey();
      const todayCount = getTodayVerifiedCount(
        current.dailyVerifiedDate,
        current.dailyVerifiedCount
      );

      // Once-per-person verification guard
      if (current.verifiedItemIds.includes(itemKey)) {
        return {
          awarded: false,
          reason: 'already_verified',
          remainingMs: 0,
          todayCount,
        };
      }

      const remainingMs = getPeerCooldownRemainingMs(
        current.privateChatCooldowns,
        peerId,
        now
      );

      if (remainingMs > 0) {
        return {
          awarded: false,
          reason: 'cooldown',
          remainingMs,
          todayCount,
        };
      }

      // Daily verified answer limit (max 2/day) for Levels 1-10
      const level = getProgressionInfo(current.points).level;
      if (
        isSubjectToDailyVerifiedCap(level) &&
        todayCount >= DAILY_VERIFIED_LIMIT_LOW_LEVEL
      ) {
        return {
          awarded: false,
          reason: 'daily_limit',
          remainingMs: 0,
          todayCount,
        };
      }

      const nextTodayCount = todayCount + 1;
      const updatedProfile: StudyProfileState = {
        ...current,
        points: current.points + PRIVATE_HELP_REWARD_POINTS,
        privateChatCooldowns: {
          ...current.privateChatCooldowns,
          [peerId]: now,
        },
        dailyVerifiedDate: todayKey,
        dailyVerifiedCount: nextTodayCount,
        verifiedItemIds: [...current.verifiedItemIds, itemKey],
      };
      profileRef.current = updatedProfile;
      setProfile(updatedProfile);
      void saveProfile(updatedProfile);

      return {
        awarded: true,
        reason: 'ok',
        remainingMs: PRIVATE_CHAT_COOLDOWN_MS,
        todayCount: nextTodayCount,
      };
    },
    []
  );

  const handleVerifyAnswer = useCallback(
    (questionId: string, answerId: string): VerificationResult => {
      const current = profileRef.current;
      const itemKey = `qna:${questionId}:${answerId}`;
      const todayKey = getLocalDateKey();
      const todayCount = getTodayVerifiedCount(
        current.dailyVerifiedDate,
        current.dailyVerifiedCount
      );

      if (current.verifiedItemIds.includes(itemKey)) {
        return {
          awarded: false,
          reason: 'already_verified',
          remainingMs: 0,
          todayCount,
        };
      }

      const level = getProgressionInfo(current.points).level;
      if (
        isSubjectToDailyVerifiedCap(level) &&
        todayCount >= DAILY_VERIFIED_LIMIT_LOW_LEVEL
      ) {
        return {
          awarded: false,
          reason: 'daily_limit',
          remainingMs: 0,
          todayCount,
        };
      }

      const nextTodayCount = todayCount + 1;
      const updatedProfile: StudyProfileState = {
        ...current,
        points: current.points + QNA_VERIFIED_ANSWER_POINTS,
        dailyVerifiedDate: todayKey,
        dailyVerifiedCount: nextTodayCount,
        verifiedItemIds: [...current.verifiedItemIds, itemKey],
      };
      profileRef.current = updatedProfile;
      setProfile(updatedProfile);
      void saveProfile(updatedProfile);

      const applyVerifyToQuestion = (q: QuestionItem): QuestionItem => ({
        ...q,
        verified: true,
        answers: q.answers.map((a) => {
          if (a.id !== answerId) return a;
          const existingVerifiers = a.verifiedBy ?? [];
          const nextVerifiers = existingVerifiers.includes(current.studentName)
            ? existingVerifiers
            : [...existingVerifiers, current.studentName];
          return {
            ...a,
            verified: true,
            verifiedBy: nextVerifiers,
          };
        }),
      });

      const baseVerifiedQ = unifiedQuestionsRef.current.find(
        (q) => q.id === questionId
      );
      const syncedVerifiedQuestion = baseVerifiedQ
        ? applyVerifyToQuestion(baseVerifiedQ)
        : null;

      setQuestions((prev) => {
        const exists = prev.some((q) => q.id === questionId);
        const sourceList = exists
          ? prev
          : baseVerifiedQ
          ? [baseVerifiedQ, ...prev]
          : prev;
        const updated = sourceList.map((q) =>
          q.id === questionId ? applyVerifyToQuestion(q) : q
        );
        void saveQuestions(updated);
        return updated;
      });
      if (syncedVerifiedQuestion) {
        if (remoteGlobalQuestionIdsRef.current.has(syncedVerifiedQuestion.id)) {
          void publishQuestionAnswer(
            syncedVerifiedQuestion.id,
            syncedVerifiedQuestion.answers
          );
        } else {
          void publishGlobalQuestion(syncedVerifiedQuestion);
        }
      }

      return {
        awarded: true,
        reason: 'ok',
        remainingMs: 0,
        todayCount: nextTodayCount,
      };
    },
    []
  );

  const handleUnlockBadge = useCallback((badgeName: string) => {
    setProfile((prev) => {
      if (prev.specialistBadges.includes(badgeName)) return prev;
      const updated: StudyProfileState = {
        ...prev,
        specialistBadges: [badgeName, ...prev.specialistBadges],
      };
      void saveProfile(updated);
      return updated;
    });
  }, []);

  const handleAddQuestion = useCallback(
    (title: string, detail: string, topic: string) => {
      const cleanTitle = title.trim();
      if (!cleanTitle) return;
      const cleanDetail = detail.trim();
      const cleanTopic = topic.trim() || 'General';
      const now = Date.now();
      const newQuestion: QuestionItem = {
        id: `q-${now}`,
        title: cleanTitle,
        detail: cleanDetail,
        topic: cleanTopic,
        roomTitle: cleanTopic,
        author: profileRef.current.studentName,
        createdAt: 'Just now',
        createdAtMs: now,
        votes: 1,
        hasVoted: true,
        answers: [],
      };
      setQuestions((prev) => {
        const updated = [newQuestion, ...prev];
        void saveQuestions(updated);
        return updated;
      });
      void publishGlobalQuestion(newQuestion);

      setProfile((prev) => {
        const updatedProfile = { ...prev, points: prev.points + 1 };
        void saveProfile(updatedProfile);
        return updatedProfile;
      });
    },
    []
  );

  const handleToggleVote = useCallback((questionId: string) => {
    setQuestions((prev) => {
      const updated = prev.map((q) => {
        if (q.id !== questionId) return q;
        const nextVoted = !q.hasVoted;
        return {
          ...q,
          hasVoted: nextVoted,
          votes: Math.max(0, q.votes + (nextVoted ? 1 : -1)),
        };
      });
      void saveQuestions(updated);
      return updated;
    });
  }, []);

  const handleAddAnswer = useCallback((questionId: string, body: string) => {
    const clean = body.trim();
    if (!clean) return;

    const newAnswer = {
      id: `a-${Date.now()}`,
      author: profileRef.current.studentName,
      body: clean,
      createdAt: 'Just now',
    };

    const baseAnsweredQ = unifiedQuestionsRef.current.find(
      (q) => q.id === questionId
    );
    const syncedAnsweredQuestion: QuestionItem | null = baseAnsweredQ
      ? {
          ...baseAnsweredQ,
          answers: [...baseAnsweredQ.answers, newAnswer],
        }
      : null;

    setQuestions((prev) => {
      const exists = prev.some((q) => q.id === questionId);
      const sourceList = exists
        ? prev
        : baseAnsweredQ
        ? [baseAnsweredQ, ...prev]
        : prev;
      const updated = sourceList.map((q) =>
        q.id === questionId ? { ...q, answers: [...q.answers, newAnswer] } : q
      );
      void saveQuestions(updated);
      return updated;
    });
    if (syncedAnsweredQuestion) {
      if (remoteGlobalQuestionIdsRef.current.has(syncedAnsweredQuestion.id)) {
        void publishQuestionAnswer(
          syncedAnsweredQuestion.id,
          syncedAnsweredQuestion.answers
        );
      } else {
        void publishGlobalQuestion(syncedAnsweredQuestion);
      }
    }

    setProfile((prev) => {
      const updatedProfile = { ...prev, points: prev.points + 3 };
      void saveProfile(updatedProfile);
      return updatedProfile;
    });
  }, []);

  const handleUpdateProfile = useCallback((next: Partial<StudyProfileState>) => {
    if (typeof next.defaultFocusMinutes === 'number') {
      const clamped = Math.max(1, Math.min(180, Math.round(next.defaultFocusMinutes)));
      const nextSec = clamped * 60;
      focusDurationSecondsRef.current = nextSec;
      secondsLeftRef.current = nextSec;
      isAlarmFinishedRef.current = false;
      setFocusDurationSeconds(nextSec);
      setIsRunning(false);
      setIsAlarmFinished(false);
      setSecondsLeft(nextSec);
    }
    const previousKey = normalizeUsernameKey(profileRef.current.studentName);
    const mergedProfile: StudyProfileState = {
      ...profileRef.current,
      ...next,
    };
    const nextKey = normalizeUsernameKey(mergedProfile.studentName);
    profileRef.current = mergedProfile;
    setProfile(mergedProfile);
    void saveProfile(mergedProfile);

    if (nextKey) {
      setRegisteredProfiles((prev) => {
        const updatedRegistry: RegisteredUserProfiles = { ...prev };
        if (previousKey && previousKey !== nextKey) {
          delete updatedRegistry[previousKey];
        }
        updatedRegistry[nextKey] = {
          ...mergedProfile,
          studyMode: 'avatar',
        };
        registeredProfilesRef.current = updatedRegistry;
        void saveRegisteredUserProfiles(updatedRegistry);
        return updatedRegistry;
      });
    }

    if (
      next.jurusan !== undefined ||
      next.courses !== undefined ||
      next.interests !== undefined
    ) {
      setRooms((prev) => {
        const synced = ensureRoomsForAcademicProfile(prev, {
          jurusan: mergedProfile.jurusan,
          courses: mergedProfile.courses,
          interests: mergedProfile.interests,
        });
        roomsRef.current = synced;
        void saveRooms(synced);
        return synced;
      });
    }
  }, []);

  // Keep the signed-in user's Firebase RTDB `usernames/$normalizedUsername` record
  // and local username registry synced whenever academic preferences, points, or sessions change
  const lastSyncedProfileSigRef = useRef<string>('');
  const syncableProfileSig = useMemo(
    () =>
      JSON.stringify({
        username: profile.studentName.trim(),
        major: profile.jurusan.trim(),
        courses: profile.courses,
        interests: profile.interests,
        goal: profile.goal.trim(),
        points: profile.points,
        completedSessions: profile.completedSessions,
        completedFocusMinutes: profile.completedFocusMinutes,
        defaultFocusMinutes: profile.defaultFocusMinutes,
        privateChatEnabled: profile.privateChatEnabled,
        privateChatMotif: profile.privateChatMotif.trim(),
        specialistBadges: profile.specialistBadges,
      }),
    [
      profile.studentName,
      profile.jurusan,
      profile.courses,
      profile.interests,
      profile.goal,
      profile.points,
      profile.completedSessions,
      profile.completedFocusMinutes,
      profile.defaultFocusMinutes,
      profile.privateChatEnabled,
      profile.privateChatMotif,
      profile.specialistBadges,
    ]
  );

  useEffect(() => {
    if (isLoading || !hasConfirmedUsername) {
      lastSyncedProfileSigRef.current = '';
      return;
    }
    const cleanName = profile.studentName.trim();
    if (!cleanName) return;

    // On initial sign-in/hydration pass, record the baseline signature without an extra write
    if (!lastSyncedProfileSigRef.current) {
      lastSyncedProfileSigRef.current = syncableProfileSig;
      return;
    }
    if (lastSyncedProfileSigRef.current === syncableProfileSig) {
      return;
    }
    lastSyncedProfileSigRef.current = syncableProfileSig;

    const key = normalizeUsernameKey(cleanName);
    if (key) {
      const nextReg: RegisteredUserProfiles = {
        ...registeredProfilesRef.current,
        [key]: { ...profile, studyMode: 'avatar' },
      };
      registeredProfilesRef.current = nextReg;
      setRegisteredProfiles(nextReg);
      void saveRegisteredUserProfiles(nextReg);
    }

    void syncUserProfileToFirebase({
      profile,
      deviceUserId: deviceUserIdRef.current,
    });
  }, [isLoading, hasConfirmedUsername, syncableProfileSig, profile]);

  // Periodic single-device session heartbeat (every 60s + on foreground) while signed in
  useEffect(() => {
    if (isLoading || !hasConfirmedUsername) return;
    const cleanName = profile.studentName.trim();
    if (!cleanName || !deviceUserId) return;

    let active = true;
    const sendHeartbeat = async () => {
      const res = await refreshUsernameSessionHeartbeat(cleanName, deviceUserId);
      if (!active) return;
      if (res.lostLock) {
        lastSyncedProfileSigRef.current = '';
        void saveActiveSession({ activeUsername: '', hasSignedIn: false });
        setIsRunning(false);
        setIsAlarmFinished(false);
        setOnboardingInitialStep('welcome');
        setHasConfirmedUsername(false);
      }
    };

    void sendHeartbeat();
    const interval = setInterval(() => {
      void sendHeartbeat();
    }, SESSION_HEARTBEAT_INTERVAL_MS);

    const appStateSub = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') {
        void sendHeartbeat();
      }
    });

    return () => {
      active = false;
      clearInterval(interval);
      appStateSub.remove();
    };
  }, [isLoading, hasConfirmedUsername, profile.studentName, deviceUserId]);

  const handleCheckNewUsername = useCallback(
    async (enteredUsername: string): Promise<UsernameActionResult> => {
      const clean = enteredUsername.trim();
      const key = normalizeUsernameKey(clean);
      if (!key) {
        return { ok: false, error: 'Please enter a username to continue.' };
      }

      const availability = await checkUsernameAvailability(clean);
      if (availability.error) {
        return { ok: false, error: availability.error };
      }
      if (!availability.available || Boolean(registeredProfilesRef.current[key])) {
        return {
          ok: false,
          alreadyTaken: true,
          error:
            'Username is already taken. Please choose a different username.',
        };
      }
      return { ok: true };
    },
    []
  );

  const handleSignInExistingUser = useCallback(
    async (enteredUsername: string): Promise<UsernameActionResult> => {
      const clean = enteredUsername.trim();
      const key = normalizeUsernameKey(clean);
      if (!key) {
        return { ok: false, error: 'Please enter a username to continue.' };
      }

      const localProfile = registeredProfilesRef.current[key];
      const currentDeviceId = deviceUserIdRef.current;

      // Atomically claim the single-device active session lock in Firebase RTDB
      const signInResult = await signInWithUsernameInFirebase(
        clean,
        currentDeviceId
      );

      if (signInResult.lockedByOtherDevice) {
        return {
          ok: false,
          error:
            signInResult.error ||
            'This account is already signed in on another device. Sign out on that device first.',
        };
      }

      if (!signInResult.ok && !signInResult.notFound) {
        return {
          ok: false,
          error:
            signInResult.error ||
            'Could not sign in right now. Please try again.',
        };
      }

      if (signInResult.notFound && !localProfile) {
        return {
          ok: false,
          error: 'Username not found. Create a new username instead.',
        };
      }

      const restoredProfile: StudyProfileState = signInResult.record
        ? buildProfileFromRemoteRecord(signInResult.record, localProfile)
        : {
            ...localProfile!,
            onboardingCompleted: true,
            studyMode: 'avatar',
          };

      // Backfill legacy local-only profile to Firebase RTDB so it is globally reserved & locked
      if (signInResult.notFound && localProfile) {
        const reserveRes = await reserveUsernameInFirebase({
          profile: restoredProfile,
          deviceUserId: currentDeviceId,
        });
        if (!reserveRes.ok) {
          return {
            ok: false,
            error:
              reserveRes.error ||
              'This account is already signed in on another device. Sign out on that device first.',
          };
        }
      }

      profileRef.current = restoredProfile;
      setProfile(restoredProfile);
      void saveProfile(restoredProfile);

      const nextReg: RegisteredUserProfiles = {
        ...registeredProfilesRef.current,
        [normalizeUsernameKey(restoredProfile.studentName)]: restoredProfile,
      };
      registeredProfilesRef.current = nextReg;
      setRegisteredProfiles(nextReg);
      void saveRegisteredUserProfiles(nextReg);

      void saveActiveSession({
        activeUsername: restoredProfile.studentName,
        hasSignedIn: true,
      });

      const restoredSec = Math.max(1, restoredProfile.defaultFocusMinutes) * 60;
      focusDurationSecondsRef.current = restoredSec;
      secondsLeftRef.current = restoredSec;
      isAlarmFinishedRef.current = false;
      setFocusDurationSeconds(restoredSec);
      setIsRunning(false);
      setIsAlarmFinished(false);
      setSecondsLeft(restoredSec);

      setRooms((prev) => {
        const synced = ensureRoomsForAcademicProfile(prev, {
          jurusan: restoredProfile.jurusan,
          courses: restoredProfile.courses,
          interests: restoredProfile.interests,
        });
        roomsRef.current = synced;
        void saveRooms(synced);
        return synced;
      });

      setHasConfirmedUsername(true);
      return { ok: true };
    },
    []
  );

  const handleCompleteNewUserSetup = useCallback(
    async ({
      studentName,
      jurusan,
      courses,
      interests,
    }: OnboardingPayload): Promise<UsernameActionResult> => {
      const cleanName = studentName.trim();
      if (!cleanName) {
        return { ok: false, error: 'Please enter a username to continue.' };
      }
      const cleanMajor = jurusan.trim() || INITIAL_PROFILE.jurusan;
      const key = normalizeUsernameKey(cleanName);

      if (registeredProfilesRef.current[key]) {
        return {
          ok: false,
          alreadyTaken: true,
          error:
            'Username is already taken. Please choose a different username.',
        };
      }

      const newUserProfile: StudyProfileState = {
        ...INITIAL_PROFILE,
        accountProvider: 'guest',
        accountEmail: '',
        accountLabel: 'Studyble Member',
        onboardingCompleted: true,
        studentName: cleanName,
        jurusan: cleanMajor,
        courses,
        interests,
        points: 0,
        completedSessions: 0,
        completedFocusMinutes: 0,
        specialistBadges: [],
        privateChatCooldowns: {},
        dailyVerifiedDate: '',
        dailyVerifiedCount: 0,
        verifiedItemIds: [],
        studyMode: 'avatar',
      };

      const reserveResult = await reserveUsernameInFirebase({
        profile: newUserProfile,
        deviceUserId: deviceUserIdRef.current,
      });
      if (!reserveResult.ok) {
        return {
          ok: false,
          alreadyTaken: reserveResult.alreadyTaken,
          error:
            reserveResult.error ||
            'Username is already taken. Please choose a different username.',
        };
      }

      profileRef.current = newUserProfile;
      setProfile(newUserProfile);
      void saveProfile(newUserProfile);

      setRegisteredProfiles((prev) => {
        const updatedRegistry: RegisteredUserProfiles = {
          ...prev,
          [key]: newUserProfile,
        };
        registeredProfilesRef.current = updatedRegistry;
        void saveRegisteredUserProfiles(updatedRegistry);
        return updatedRegistry;
      });

      void saveActiveSession({
        activeUsername: cleanName,
        hasSignedIn: true,
      });

      const newUserSec = Math.max(1, newUserProfile.defaultFocusMinutes) * 60;
      focusDurationSecondsRef.current = newUserSec;
      secondsLeftRef.current = newUserSec;
      isAlarmFinishedRef.current = false;
      setFocusDurationSeconds(newUserSec);
      setIsRunning(false);
      setIsAlarmFinished(false);
      setSecondsLeft(newUserSec);

      // Provision and align live study rooms for the new user's selected Major, Courses & Interests
      setRooms((prev) => {
        const synced = ensureRoomsForAcademicProfile(prev, {
          jurusan: cleanMajor,
          courses,
          interests,
        });
        roomsRef.current = synced;
        void saveRooms(synced);
        return synced;
      });

      setHasConfirmedUsername(true);
      return { ok: true };
    },
    []
  );

  const handleSignOut = useCallback(async () => {
    const activeUsername = profileRef.current.studentName.trim();
    const currentDeviceId = deviceUserIdRef.current;
    lastSyncedProfileSigRef.current = '';
    if (activeUsername) {
      await releaseUsernameSessionLock(activeUsername, currentDeviceId);
    }
    await saveActiveSession({ activeUsername: '', hasSignedIn: false });
    setIsRunning(false);
    setIsAlarmFinished(false);
    setOnboardingInitialStep('welcome');
    setHasConfirmedUsername(false);
  }, []);

  const handleUpdateGoal = useCallback(
    (nextGoal: string) => {
      const clean = nextGoal.trim().slice(0, 20);
      if (!clean) return;
      handleUpdateProfile({ goal: clean });
    },
    [handleUpdateProfile]
  );

  const handleResetAll = useCallback(async () => {
    const activeUsername = profileRef.current.studentName.trim();
    if (activeUsername) {
      await releaseUsernameSessionLock(activeUsername, deviceUserIdRef.current);
    }
    lastSyncedProfileSigRef.current = '';
    await resetStudybleData();
    const initialSyncedRooms = ensureRoomsForAcademicProfile(INITIAL_ROOMS, {
      jurusan: INITIAL_PROFILE.jurusan,
      courses: INITIAL_PROFILE.courses,
      interests: INITIAL_PROFILE.interests,
    });
    setHasConfirmedUsername(false);
    setOnboardingInitialStep('welcome');
    setRegisteredProfiles({});
    registeredProfilesRef.current = {};
    setRooms(initialSyncedRooms);
    roomsRef.current = initialSyncedRooms;
    setQuestions(
      mergeQuestionLists(INITIAL_QUESTIONS, remoteGlobalQuestionsRef.current)
    );
    setProfile(INITIAL_PROFILE);
    profileRef.current = INITIAL_PROFILE;
    setIsRunning(false);
    setIsAlarmFinished(false);
    setBreakCueCountdown(null);
    setBreakEndAtMs(null);
    setBreakSecondsLeft(0);
    setIsBreakFinished(false);
    setBreakGameOpen(false);
    const resetDefaultSec = INITIAL_PROFILE.defaultFocusMinutes * 60;
    focusDurationSecondsRef.current = resetDefaultSec;
    secondsLeftRef.current = resetDefaultSec;
    isAlarmFinishedRef.current = false;
    setFocusDurationSeconds(resetDefaultSec);
    setSecondsLeft(resetDefaultSec);
  }, []);

  if (!fontsReady) {
    return null;
  }

  if (isLoading) {
    return (
      <SafeAreaView style={styles.loadingContainer}>
        <StatusBar style="dark" />
        <ActivityIndicator size="large" color={COLORS.navy} />
        <Text style={styles.loadingText}>Loading Studyble...</Text>
      </SafeAreaView>
    );
  }

  if (!hasConfirmedUsername) {
    return (
      <View style={styles.root}>
        <StatusBar style="dark" />
        <OnboardingFlowScreen
          initialStep={onboardingInitialStep}
          initialUsername=""
          onCheckNewUsername={handleCheckNewUsername}
          onSignInExistingUser={handleSignInExistingUser}
          onCompleteNewUserSetup={handleCompleteNewUserSetup}
        />
      </View>
    );
  }

  const breakOverlayMode: BreakAlarmOverlayMode =
    breakCueCountdown !== null && breakCueCountdown > 0
      ? 'break-cue'
      : isBreakFinished
      ? 'back-to-study'
      : null;

  return (
    <SafeAreaProvider>
      <View style={styles.root}>
        <NavigationContainer theme={STUDYBLE_NAV_THEME}>
          <StatusBar style="dark" />
          <Tab.Navigator
            tabBar={(props) => <SlidingTabBar {...props} />}
            screenOptions={{
              headerShown: false,
              tabBarActiveTintColor: COLORS.maroon,
              tabBarInactiveTintColor: COLORS.babyPink,
              tabBarActiveBackgroundColor: COLORS.butterYellow,
              tabBarStyle: BASE_TAB_BAR_STYLE,
              tabBarLabelStyle: {
                fontFamily: FONTS.extraBold,
                fontSize: 12,
              },
            }}
          >
          <Tab.Screen
            name="RoomsTab"
            options={({ route }) => {
              const focusedRoute =
                getFocusedRouteNameFromRoute(route) ?? 'RoomsList';
              const isInLiveRoom = focusedRoute === 'LiveRoom';
              return {
                title: 'Study Rooms',
                tabBarStyle: isInLiveRoom
                  ? { display: 'none' }
                  : BASE_TAB_BAR_STYLE,
              };
            }}
          >
            {() => (
              <RoomsStack.Navigator screenOptions={{ headerShown: false }}>
                <RoomsStack.Screen name="RoomsList">
                  {({ navigation }) => (
                    <RoomsScreen
                      rooms={rooms}
                      profile={profile}
                      onEnterLiveRoom={(roomId) => {
                        handleEnterLiveRoom(roomId);
                        navigation.navigate('LiveRoom', { roomId });
                      }}
                      onOpenManageProfile={() =>
                        navigation
                          .getParent()
                          ?.navigate('ProfileTab', { screen: 'ManageProfile' })
                      }
                      focusMinutes={focusMinutes}
                      secondsLeft={secondsLeft}
                      isRunning={isRunning}
                      isAlarmFinished={isAlarmFinished}
                      onSetFocusMinutes={handleSetFocusMinutes}
                      onSetFocusDurationSeconds={handleSetFocusDurationSeconds}
                      onToggleTimer={handleToggleTimer}
                      onResetTimer={handleResetTimer}
                    />
                  )}
                </RoomsStack.Screen>
                <RoomsStack.Screen name="LiveRoom">
                  {({ navigation, route }) => (
                    <LiveRoomScreen
                      room={rooms.find((r) => r.id === route.params.roomId)}
                      profile={profile}
                      deviceUserId={deviceUserId}
                      onLeaveRoom={(roomId) => {
                        handleLeaveRoom(roomId);
                        navigation.goBack();
                      }}
                      onSendLiveMessage={handleSendLiveMessage}
                      onToggleLiveVote={handleToggleLiveVote}
                      onSubmitLiveAnswer={handleSubmitLiveAnswer}
                      onVoteLiveAnswer={handleVoteLiveAnswer}
                      onDismissLiveAnswer={handleDismissLiveAnswer}
                      onChangeStudyMode={handleChangeStudyMode}
                      onUpdateGoal={handleUpdateGoal}
                      onCompletePrivateHelp={handleCompletePrivateHelp}
                      onUpdateAmbientMixer={handleUpdateAmbientMixer}
                      focusMinutes={focusMinutes}
                      secondsLeft={secondsLeft}
                      breakSecondsLeft={
                        breakEndAtMs !== null ? breakSecondsLeft : null
                      }
                      isRunning={isRunning}
                      isAlarmFinished={isAlarmFinished}
                      isBreakOverlayActive={breakOverlayMode !== null}
                      onSetFocusMinutes={handleSetFocusMinutes}
                      onSetFocusDurationSeconds={handleSetFocusDurationSeconds}
                      onToggleTimer={handleToggleTimer}
                      onResetTimer={handleResetTimer}
                      onOpenBreakGame={handleOpenBreakGame}
                    />
                  )}
                </RoomsStack.Screen>
              </RoomsStack.Navigator>
            )}
          </Tab.Screen>

          <Tab.Screen name="QnATab" options={{ title: 'Q&A' }}>
            {() => (
              <QnAStack.Navigator screenOptions={{ headerShown: false }}>
                <QnAStack.Screen name="QnAList">
                  {({ navigation }) => (
                    <QnAScreen
                      questions={unifiedQuestions}
                      onOpenQuestion={(questionId) =>
                        navigation.navigate('QuestionDetail', { questionId })
                      }
                      onAddQuestion={handleAddQuestion}
                    />
                  )}
                </QnAStack.Screen>
                <QnAStack.Screen name="QuestionDetail">
                  {({ navigation, route }) => (
                    <QuestionDetailScreen
                      question={unifiedQuestions.find(
                        (q) => q.id === route.params.questionId
                      )}
                      studentName={profile.studentName}
                      verifiedItemIds={profile.verifiedItemIds}
                      onAddAnswer={handleAddAnswer}
                      onVerifyAnswer={handleVerifyAnswer}
                      onBack={() => navigation.goBack()}
                    />
                  )}
                </QnAStack.Screen>
              </QnAStack.Navigator>
            )}
          </Tab.Screen>

          <Tab.Screen name="ProfileTab" options={{ title: 'Profile' }}>
            {() => (
              <ProfileStack.Navigator screenOptions={{ headerShown: false }}>
                <ProfileStack.Screen name="ProfileHome">
                  {({ navigation }) => (
                    <ProfileScreen
                      profile={profile}
                      onNavigate={(screen) => navigation.navigate(screen)}
                      onSignOut={handleSignOut}
                      onResetAll={handleResetAll}
                    />
                  )}
                </ProfileStack.Screen>
                <ProfileStack.Screen name="ManageProfile">
                  {({ navigation }) => (
                    <ManageProfileScreen
                      profile={profile}
                      onUpdateProfile={handleUpdateProfile}
                      onResetAll={handleResetAll}
                      onBack={() => navigation.goBack()}
                    />
                  )}
                </ProfileStack.Screen>
                <ProfileStack.Screen name="ProAtCertification">
                  {({ navigation }) => (
                    <ProAtCertificationScreen
                      unlockedBadges={profile.specialistBadges}
                      onUnlockBadge={handleUnlockBadge}
                      onBack={() => navigation.goBack()}
                    />
                  )}
                </ProfileStack.Screen>
                <ProfileStack.Screen name="StudyReceipt">
                  {({ navigation }) => (
                    <StudyReceiptScreen
                      profile={profile}
                      joinedRoomsCount={rooms.filter((r) => r.isJoined).length}
                      questionsCount={unifiedQuestions.length}
                      onBack={() => navigation.goBack()}
                    />
                  )}
                </ProfileStack.Screen>
                <ProfileStack.Screen name="PrivacySettings">
                  {({ navigation }) => (
                    <PrivacySettingsScreen
                      profile={profile}
                      onUpdateProfile={handleUpdateProfile}
                      onBack={() => navigation.goBack()}
                    />
                  )}
                </ProfileStack.Screen>
                <ProfileStack.Screen name="ProfileFAQ">
                  {({ navigation }) => (
                    <ProfileFAQScreen
                      profile={profile}
                      onBack={() => navigation.goBack()}
                    />
                  )}
                </ProfileStack.Screen>
              </ProfileStack.Navigator>
            )}
          </Tab.Screen>
        </Tab.Navigator>
      </NavigationContainer>

      <BreakGameModal
        visible={breakGameOpen && breakOverlayMode === null}
        breakSecondsLeft={breakEndAtMs !== null ? breakSecondsLeft : null}
        onClose={handleCloseBreakGame}
      />

        <BreakAlarmOverlay
          mode={breakOverlayMode}
          countdown={breakCueCountdown}
          onStartNextFocus={handleStartNextFocusAfterBreak}
          onDismiss={handleDismissBreakAlarm}
        />
      </View>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  loadingContainer: {
    flex: 1,
    backgroundColor: COLORS.cream,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 10,
  },
  loadingText: {
    fontSize: 14,
    fontFamily: FONTS.semiBold,
    color: COLORS.navy,
  },
});
