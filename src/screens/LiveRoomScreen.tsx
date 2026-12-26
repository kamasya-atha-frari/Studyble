import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  AppState,
  FlatList,
  KeyboardAvoidingView,
  LayoutChangeEvent,
  Modal,
  Platform,
  Pressable,
  SafeAreaView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useIsFocused, useNavigation } from '@react-navigation/native';
import {
  activateKeepAwakeAsync,
  deactivateKeepAwake,
} from 'expo-keep-awake';
import { AmbientAudioEngine } from '../audio/ambientAudioEngine';
import { AmbientMixerBar, getAmbientSummary } from '../components/AmbientMixerBar';
import {
  ContainerBounds,
  DraggablePomodoroClock,
} from '../components/DraggablePomodoroClock';
import { EmptyStateBox } from '../components/EmptyStateBox';
import { PomodoroDurationModal } from '../components/PomodoroDurationModal';
import { PrivateChatModal } from '../components/PrivateChatModal';
import { SectionCard } from '../components/SectionCard';
import { StudyParticipantCard } from '../components/StudyParticipantCard';
import { isFirebaseConfigured } from '../services/firebaseConfig';
import {
  LiveKitConnectionState,
  LiveKitDiagnostics,
  LiveKitVideoSession,
  LiveRoomVideoTracksMap,
  connectLiveKitVideoRoom,
  ensureLiveKitCameraPermission,
  formatLiveKitDiagnostics,
  isLiveKitConfigured,
  isWebRTCRuntimeAvailable,
} from '../services/liveKitVideo';
import {
  ALREADY_ANSWERED_ERROR,
  ALREADY_ANSWERING_ERROR,
  LiveAnswerSubmitResult,
  SyncedRoomMessage,
  claimRoomAnswerLock,
  isClaimedByAnotherUser,
  releaseRoomAnswerLock,
  resolveRoomAnswerInFirebase,
  subscribeToRoomMessages,
} from '../services/liveRoomMessages';
import {
  LivePresencePayload,
  LiveRoomPresenceSession,
  PresenceConnectionState,
  TimerPresenceStatus,
  getSharedRoomId,
  joinLiveRoomPresence,
} from '../services/liveRoomPresence';
import {
  GENERAL_ROOM_ID,
  VERIFIED_VOTE_THRESHOLD,
} from '../storage/storage';
import { COLORS, FONTS } from '../theme/tokens';
import {
  ActiveLiveAnswer,
  ActiveLiveQuestion,
  AmbientMixerState,
  CameraPresenceMode,
  LiveMessageItem,
  LiveMessageKind,
  LiveVoteChoice,
  StudyMode,
  StudyParticipant,
  StudyProfileState,
  StudyRoom,
} from '../types/studyble';
import {
  getAmbientBotCountForRealUsers,
  getAmbientStudyBotsForRoom,
} from '../utils/ambientBots';
import {
  VerificationResult,
  getPeerCooldownRemainingMs,
  getProgressionInfo,
  sortParticipantsByWeeklyContribution,
} from '../utils/progression';
import {
  LIVE_ROOM_MAX_WIDTH,
  useResponsiveLayout,
  webPointerStyle,
} from '../utils/responsive';

interface LiveRoomScreenProps {
  room: StudyRoom | undefined;
  profile: StudyProfileState;
  deviceUserId: string;
  onLeaveRoom: (roomId: string) => void;
  onSendLiveMessage: (
    roomId: string,
    text: string,
    onSyncError?: (errorMessage: string) => void
  ) => void;
  onToggleLiveVote: (roomId: string, messageId: string) => void;
  onSubmitLiveAnswer: (
    roomId: string,
    questionId: string,
    answerText: string,
    questionMeta?: ActiveLiveQuestion
  ) => Promise<LiveAnswerSubmitResult>;
  onVoteLiveAnswer: (
    roomId: string,
    answerId: string,
    choice: LiveVoteChoice,
    questionId?: string
  ) => void;
  onDismissLiveAnswer: (roomId: string) => void;
  onChangeStudyMode: (mode: StudyMode) => void;
  onUpdateGoal: (nextGoal: string) => void;
  onCompletePrivateHelp: (peerId: string, answerId: string) => VerificationResult;
  onUpdateAmbientMixer: (next: AmbientMixerState) => void;
  focusMinutes: number;
  secondsLeft: number;
  breakSecondsLeft: number | null;
  isRunning: boolean;
  isAlarmFinished: boolean;
  isBreakOverlayActive: boolean;
  onSetFocusMinutes: (minutes: number) => void;
  onSetFocusDurationSeconds?: (totalSeconds: number) => void;
  onToggleTimer: () => void;
  onResetTimer: () => void;
  onOpenBreakGame: () => void;
}

type LiveViewTab = 'grid' | 'live';
type CameraMode = 'face' | 'desk';

const LIVE_CAMERA_KEEP_AWAKE_TAG = 'studyble-live-camera';

export function LiveRoomScreen({
  room,
  profile,
  deviceUserId,
  onLeaveRoom,
  onSendLiveMessage,
  onToggleLiveVote,
  onSubmitLiveAnswer,
  onVoteLiveAnswer,
  onDismissLiveAnswer,
  onChangeStudyMode,
  onUpdateGoal,
  onCompletePrivateHelp,
  onUpdateAmbientMixer,
  focusMinutes,
  secondsLeft,
  breakSecondsLeft,
  isRunning,
  isAlarmFinished,
  isBreakOverlayActive,
  onSetFocusMinutes,
  onSetFocusDurationSeconds,
  onToggleTimer,
  onResetTimer,
  onOpenBreakGame,
}: LiveRoomScreenProps) {
  const { width, height, isDesktopOrTablet, isDesktopWeb, liveRoomColumns } =
    useResponsiveLayout();
  const isFocused = useIsFocused();
  const navigation = useNavigation();

  const audioEngineRef = useRef<AmbientAudioEngine | null>(null);
  const presenceSessionRef = useRef<LiveRoomPresenceSession | null>(null);
  const liveKitSessionRef = useRef<LiveKitVideoSession | null>(null);
  const ambientMixerRef = useRef<AmbientMixerState>(profile.ambientMixer);
  useEffect(() => {
    ambientMixerRef.current = profile.ambientMixer;
  }, [profile.ambientMixer]);

  const [activeView, setActiveView] = useState<LiveViewTab>('grid');
  const [isSeated, setIsSeated] = useState<boolean>(true);
  const [isAppActive, setIsAppActive] = useState<boolean>(
    AppState.currentState === 'active'
  );
  const [liveParticipants, setLiveParticipants] = useState<StudyParticipant[]>(
    []
  );
  const [remoteRoomMessages, setRemoteRoomMessages] = useState<
    SyncedRoomMessage[]
  >([]);
  const [messagesSyncError, setMessagesSyncError] = useState<string>('');
  const [dismissedQuestionIds, setDismissedQuestionIds] = useState<
    Record<string, boolean>
  >({});
  const [dismissedAnswerIds, setDismissedAnswerIds] = useState<
    Record<string, boolean>
  >({});
  const enteredRoomAtMsRef = useRef<number>(Date.now());
  const [presenceState, setPresenceState] = useState<PresenceConnectionState>(
    isFirebaseConfigured() ? 'connecting' : 'unconfigured'
  );
  const [presenceError, setPresenceError] = useState<string>('');
  const [videoTracksByUserId, setVideoTracksByUserId] =
    useState<LiveRoomVideoTracksMap>({});
  const [tracksVersion, setTracksVersion] = useState<number>(0);
  const [liveKitSessionVersion, setLiveKitSessionVersion] = useState<number>(0);
  const [cameraRetryNonce, setCameraRetryNonce] = useState<number>(0);
  const [liveKitState, setLiveKitState] = useState<LiveKitConnectionState>(
    isLiveKitConfigured() ? 'connecting' : 'unconfigured'
  );
  const [liveKitError, setLiveKitError] = useState<string>('');
  const [liveKitDiagnostics, setLiveKitDiagnostics] =
    useState<LiveKitDiagnostics>({
      connectionState: isLiveKitConfigured() ? 'connecting' : 'unconfigured',
      roomName: GENERAL_ROOM_ID,
      remoteParticipantsCount: 0,
      remoteVideoPubsCount: 0,
      lastError: '',
    });
  const [deskFacing, setDeskFacing] = useState<'front' | 'back'>('back');
  const [activeChatPeer, setActiveChatPeer] = useState<StudyParticipant | null>(
    null
  );
  const [mixerExpanded, setMixerExpanded] = useState<boolean>(false);
  const [clockSettingsOpen, setClockSettingsOpen] = useState<boolean>(false);

  // Camera confirmation gate (OFF -> ON requires confirmation; Face <-> Desk seamless when ON)
  const [cameraConfirmed, setCameraConfirmed] = useState<boolean>(false);
  const [pendingCameraMode, setPendingCameraMode] = useState<CameraMode | null>(
    null
  );

  const [messageText, setMessageText] = useState<string>('');
  const [inputError, setInputError] = useState<string>('');

  // Room-scoped live question answering & 30s answer voting countdown
  const [isAnsweringLiveQ, setIsAnsweringLiveQ] = useState<boolean>(false);
  const [liveAnswerDraft, setLiveAnswerDraft] = useState<string>('');
  const [liveAnswerError, setLiveAnswerError] = useState<string>('');
  const [isSubmittingLiveAnswer, setIsSubmittingLiveAnswer] =
    useState<boolean>(false);
  const [isClaimingAnswerId, setIsClaimingAnswerId] = useState<string | null>(
    null
  );
  const claimedLockRef = useRef<{ roomId: string; messageId: string } | null>(
    null
  );
  const [answeringChatQuestionId, setAnsweringChatQuestionId] = useState<
    string | null
  >(null);
  const [chatAnswerDraft, setChatAnswerDraft] = useState<string>('');
  const [chatAnswerError, setChatAnswerError] = useState<string>('');
  const [answerLockNotice, setAnswerLockNotice] = useState<string>('');
  const answerLockTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [voteSecondsLeft, setVoteSecondsLeft] = useState<number>(0);
  const [stageBounds, setStageBounds] = useState<ContainerBounds>({
    width: Math.max(240, width - 16),
    height: Math.max(260, height - 180),
  });

  const handleMainStageLayout = (event: LayoutChangeEvent) => {
    const { width: w, height: h } = event.nativeEvent.layout;
    if (w <= 0 || h <= 0) return;
    setStageBounds((prev) =>
      prev.width === w && prev.height === h ? prev : { width: w, height: h }
    );
  };

  // Close local sub-modals if a full-screen break/alarm overlay takes over
  useEffect(() => {
    if (isBreakOverlayActive) {
      setActiveChatPeer(null);
      setPendingCameraMode(null);
      setClockSettingsOpen(false);
    }
  }, [isBreakOverlayActive]);

  const releaseActiveClaimLock = useCallback(() => {
    const activeClaim = claimedLockRef.current;
    if (!activeClaim) return;
    claimedLockRef.current = null;
    void releaseRoomAnswerLock(
      activeClaim.roomId,
      activeClaim.messageId,
      deviceUserId
    );
  }, [deviceUserId]);

  useEffect(() => {
    return () => {
      releaseActiveClaimLock();
    };
  }, [releaseActiveClaimLock]);

  // Track foreground/background transitions so active presence & camera hardware recover cleanly
  const prevAppStateRef = useRef<string>(AppState.currentState ?? 'active');
  useEffect(() => {
    const sub = AppState.addEventListener('change', (nextState) => {
      const prevState = prevAppStateRef.current;
      prevAppStateRef.current = nextState;
      const nowActive = nextState === 'active';
      setIsAppActive(nowActive);

      if (!nowActive) {
        // Immediately release hardware camera & any typing claim lock when backgrounded/screen-locked
        void liveKitSessionRef.current?.setCameraState('off');
        releaseActiveClaimLock();
        setIsAnsweringLiveQ(false);
        setAnsweringChatQuestionId(null);
      } else if (prevState !== 'active') {
        // Clear any stale camera error on returning to foreground
        setLiveKitError('');
        setLiveKitDiagnostics((prev) => ({
          ...prev,
          lastError: '',
        }));
      }
    });
    return () => sub.remove();
  }, [releaseActiveClaimLock]);

  // Immediately dispose audio, leave presence, disconnect LiveKit video, release keep-awake, and force camera OFF on navigation blur or back-swipe removal
  useEffect(() => {
    const cleanupRoomMedia = () => {
      releaseActiveClaimLock();
      void deactivateKeepAwake(LIVE_CAMERA_KEEP_AWAKE_TAG).catch(() => {});
      audioEngineRef.current?.dispose();
      audioEngineRef.current = null;
      void presenceSessionRef.current?.leave();
      presenceSessionRef.current = null;
      void liveKitSessionRef.current?.disconnect();
      liveKitSessionRef.current = null;
      setVideoTracksByUserId({});
      setCameraConfirmed(false);
      setPendingCameraMode(null);
      setDeskFacing('back');
      onChangeStudyMode('avatar');
    };
    const unsubBlur = navigation.addListener('blur', cleanupRoomMedia);
    const unsubBeforeRemove = navigation.addListener(
      'beforeRemove',
      cleanupRoomMedia
    );
    return () => {
      unsubBlur();
      unsubBeforeRemove();
    };
  }, [navigation, onChangeStudyMode, releaseActiveClaimLock]);

  // Keep camera OFF on initial room entry and whenever losing focus or unmounting
  useEffect(() => {
    setCameraConfirmed(false);
    setPendingCameraMode(null);
    onChangeStudyMode('avatar');
    return () => {
      setCameraConfirmed(false);
      setPendingCameraMode(null);
      onChangeStudyMode('avatar');
    };
  }, [room?.id, onChangeStudyMode]);

  useEffect(() => {
    if (!isFocused) {
      setCameraConfirmed(false);
      setPendingCameraMode(null);
      onChangeStudyMode('avatar');
    }
  }, [isFocused, onChangeStudyMode]);

  useEffect(() => {
    if (profile.studyMode === 'avatar') {
      setCameraConfirmed(false);
      setPendingCameraMode(null);
    }
  }, [profile.studyMode]);

  // Only run ambient audio while inside a live room and focused; dispose immediately on blur/unmount
  useEffect(() => {
    if (!room?.id || !isFocused) {
      audioEngineRef.current?.dispose();
      audioEngineRef.current = null;
      return;
    }

    const engine = new AmbientAudioEngine();
    audioEngineRef.current = engine;
    engine.syncMixer(ambientMixerRef.current);

    return () => {
      engine.dispose();
      if (audioEngineRef.current === engine) {
        audioEngineRef.current = null;
      }
    };
  }, [isFocused, room?.id]);

  // Sync live mixer volume/toggle updates while focused inside the room
  useEffect(() => {
    if (!room?.id || !isFocused || !audioEngineRef.current) return;
    audioEngineRef.current.syncMixer(profile.ambientMixer);
  }, [profile.ambientMixer, isFocused, room?.id]);

  useEffect(() => {
    setIsSeated(true);
    setActiveView('grid');
    setMixerExpanded(false);
    setClockSettingsOpen(false);
    setIsAnsweringLiveQ(false);
    setLiveAnswerDraft('');
    setLiveAnswerError('');
    setIsSubmittingLiveAnswer(false);
    setAnsweringChatQuestionId(null);
    setChatAnswerDraft('');
    setChatAnswerError('');
    setAnswerLockNotice('');
    setLiveParticipants([]);
    setRemoteRoomMessages([]);
    setMessagesSyncError('');
    setDismissedQuestionIds({});
    setDismissedAnswerIds({});
    enteredRoomAtMsRef.current = Date.now();
    setPresenceError('');
    setVideoTracksByUserId({});
    setLiveKitError('');
    setDeskFacing('back');
  }, [room?.id]);

  const isOnBreak = breakSecondsLeft !== null && breakSecondsLeft > 0;
  const isAlarmRinging = isAlarmFinished || secondsLeft === 0;
  const isCameraOn =
    cameraConfirmed &&
    (profile.studyMode === 'face' || profile.studyMode === 'desk');
  const cameraMode: CameraPresenceMode = isCameraOn
    ? profile.studyMode === 'desk'
      ? 'desk'
      : 'front'
    : 'off';

  // Keep the screen awake while streaming camera on a focused screen so Android/iOS never sleeps mid-session
  useEffect(() => {
    if (isCameraOn && isFocused && isAppActive) {
      void activateKeepAwakeAsync(LIVE_CAMERA_KEEP_AWAKE_TAG).catch(() => {});
    } else {
      void deactivateKeepAwake(LIVE_CAMERA_KEEP_AWAKE_TAG).catch(() => {});
    }
    return () => {
      void deactivateKeepAwake(LIVE_CAMERA_KEEP_AWAKE_TAG).catch(() => {});
    };
  }, [isCameraOn, isFocused, isAppActive]);
  const timerStatus: TimerPresenceStatus = isOnBreak
    ? 'break'
    : isRunning
    ? 'focusing'
    : isAlarmFinished
    ? 'idle'
    : 'paused';

  const progression = useMemo(
    () => getProgressionInfo(profile.points),
    [profile.points]
  );

  const sharedRoomId = useMemo(
    () => (room ? getSharedRoomId(room) : GENERAL_ROOM_ID),
    [room]
  );

  // Derive active/recently-resolved Firebase-synced live answer so ALL peers (including the asker)
  // see the floating LIVE ANSWER card and 30-second community vote in real time.
  const resolvedFirebaseAnswer = useMemo<ActiveLiveAnswer | null>(() => {
    if (!room) return null;
    const candidate = remoteRoomMessages.find((msg) => {
      if (!msg.answerText || !msg.liveAnswerStatus) return false;
      const ansId = msg.answerId || `ans-${msg.id}`;
      if (dismissedAnswerIds[ansId]) return false;
      if (msg.liveAnswerStatus === 'voting') {
        return true;
      }
      return (
        (msg.answeredAtMs ?? msg.createdAtMs ?? 0) >=
        enteredRoomAtMsRef.current - 60 * 1000
      );
    });
    if (!candidate || !candidate.answerText) return null;
    const ansId = candidate.answerId || `ans-${candidate.id}`;
    return {
      id: ansId,
      roomId: room.id,
      questionId: candidate.id,
      questionText: candidate.text,
      askerName: candidate.sender,
      answererName: candidate.answererName || 'Peer',
      answererIsSelf: candidate.answererId === deviceUserId,
      text: candidate.answerText,
      upVotes: candidate.upVotes ?? 0,
      downVotes: candidate.downVotes ?? 0,
      userVote: candidate.userAnswerVote ?? null,
      voteEndsAtMs: candidate.voteEndsAtMs ?? 0,
      status: candidate.liveAnswerStatus ?? 'accepted',
      pointAwarded: false,
      resolutionNote: candidate.resolutionNote,
    };
  }, [room, remoteRoomMessages, dismissedAnswerIds, deviceUserId]);

  const activeDisplayedAnswer = useMemo<ActiveLiveAnswer | null>(() => {
    if (resolvedFirebaseAnswer) {
      if (
        room?.activeLiveAnswer &&
        room.activeLiveAnswer.questionId === resolvedFirebaseAnswer.questionId
      ) {
        return {
          ...resolvedFirebaseAnswer,
          pointAwarded: room.activeLiveAnswer.pointAwarded,
          resolutionNote:
            resolvedFirebaseAnswer.resolutionNote ??
            room.activeLiveAnswer.resolutionNote,
        };
      }
      return resolvedFirebaseAnswer;
    }
    return room?.activeLiveAnswer ?? null;
  }, [resolvedFirebaseAnswer, room?.activeLiveAnswer]);

  // Tick local 30-second countdown display and finalize expired Firebase votes cleanly
  const activeAnswerVoteEnd =
    activeDisplayedAnswer?.status === 'voting'
      ? activeDisplayedAnswer.voteEndsAtMs
      : null;

  useEffect(() => {
    if (activeAnswerVoteEnd === null || !activeDisplayedAnswer) {
      setVoteSecondsLeft(0);
      return;
    }

    let resolvedTriggered = false;
    const updateRemaining = () => {
      const remaining = Math.max(
        0,
        Math.ceil((activeAnswerVoteEnd - Date.now()) / 1000)
      );
      setVoteSecondsLeft(remaining);
      if (remaining === 0 && !resolvedTriggered && resolvedFirebaseAnswer) {
        resolvedTriggered = true;
        const isAccepted =
          resolvedFirebaseAnswer.upVotes > resolvedFirebaseAnswer.downVotes;
        void resolveRoomAnswerInFirebase({
          roomId: sharedRoomId,
          messageId: resolvedFirebaseAnswer.questionId,
          status: isAccepted ? 'accepted' : 'discarded',
          upVotes: resolvedFirebaseAnswer.upVotes,
          downVotes: resolvedFirebaseAnswer.downVotes,
          resolutionNote: isAccepted
            ? 'Accepted · Ready to use'
            : 'Downvoted · Discarded (+0 pts)',
        });
      }
    };

    updateRemaining();
    const intervalId = setInterval(updateRemaining, 250);
    return () => clearInterval(intervalId);
  }, [
    activeAnswerVoteEnd,
    activeDisplayedAnswer,
    resolvedFirebaseAnswer,
    sharedRoomId,
  ]);

  const currentPresencePayload = useMemo<LivePresencePayload>(
    () => ({
      userId: deviceUserId,
      name: profile.studentName,
      major: profile.jurusan,
      avatarEmoji: '🧑‍💻',
      studyMode: profile.studyMode,
      isCameraOn,
      cameraMode,
      level: progression.level,
      points: profile.points,
      weeklyHelpfulCount: 0,
      specialistBadge: profile.specialistBadges[0],
      currentGoal: profile.goal,
      privateChatEnabled: profile.privateChatEnabled,
      privateChatMotif: profile.privateChatMotif,
      timerStatus,
      focusMinutes,
    }),
    [
      deviceUserId,
      profile,
      isCameraOn,
      cameraMode,
      progression.level,
      timerStatus,
      focusMinutes,
    ]
  );

  const latestPresencePayloadRef = useRef<LivePresencePayload>(
    currentPresencePayload
  );
  latestPresencePayloadRef.current = currentPresencePayload;

  // Real-time presence lifecycle: join shared room on enter, clean up on leave/blur/background/unmount
  useEffect(() => {
    if (
      !room ||
      !isFocused ||
      !isAppActive ||
      !deviceUserId ||
      deviceUserId === 'current-user'
    ) {
      return;
    }

    const session = joinLiveRoomPresence({
      roomId: sharedRoomId,
      initialPayload: latestPresencePayloadRef.current,
      onParticipantsChange: (participants) => {
        setLiveParticipants(participants);
      },
      onConnectionStateChange: (nextState, errMsg) => {
        setPresenceState(nextState);
        setPresenceError(errMsg ?? '');
      },
    });

    presenceSessionRef.current = session;

    return () => {
      if (presenceSessionRef.current === session) {
        presenceSessionRef.current = null;
      }
      void session.leave();
    };
  }, [room?.id, sharedRoomId, isFocused, isAppActive, deviceUserId]);

  // Push live updates (study mode, camera state, goal, timer status, username, level) to Firebase presence while active
  useEffect(() => {
    if (!presenceSessionRef.current) return;
    void presenceSessionRef.current.updatePresence(currentPresencePayload);
  }, [currentPresencePayload]);

  // Real-time LiveKit WebRTC room lifecycle (camera stays OFF by default until user confirms)
  // Uses the exact same `roomName: sharedRoomId` and unique `identity: deviceUserId` as Firebase RTDB.
  useEffect(() => {
    if (
      !room ||
      !isFocused ||
      !isAppActive ||
      !deviceUserId ||
      deviceUserId === 'current-user'
    ) {
      return;
    }

    const lkSession = connectLiveKitVideoRoom({
      roomName: sharedRoomId,
      identity: deviceUserId,
      name: latestPresencePayloadRef.current.name,
      onTracksChange: (tracks) => {
        setVideoTracksByUserId({ ...tracks });
        setTracksVersion((v) => v + 1);
      },
      onConnectionStateChange: (nextState, errMsg) => {
        setLiveKitState(nextState);
        setLiveKitError(errMsg ?? '');
        if (nextState === 'error' && errMsg) {
          console.error('[LiveRoomScreen] LiveKit error:', errMsg);
          if (Platform.OS !== 'web') {
            Alert.alert('Live Video Error', errMsg);
          }
        }
      },
      onDiagnosticsChange: (diag) => {
        setLiveKitDiagnostics(diag);
      },
    });

    liveKitSessionRef.current = lkSession;
    setLiveKitSessionVersion((v) => v + 1);

    return () => {
      if (liveKitSessionRef.current === lkSession) {
        liveKitSessionRef.current = null;
      }
      void lkSession.disconnect();
      setVideoTracksByUserId({});
    };
  }, [room?.id, sharedRoomId, isFocused, isAppActive, deviceUserId]);

  // Sync confirmed Front / Desk / Off camera state & Desk lens facing to LiveKit WebRTC
  // Also re-syncs automatically whenever LiveKit reconnects after returning from background/lock screen.
  useEffect(() => {
    if (!liveKitSessionRef.current || !isAppActive) return;
    if (cameraMode !== 'off') {
      void liveKitSessionRef.current.recoverAfterForeground(
        cameraMode,
        deskFacing
      );
    } else {
      void liveKitSessionRef.current.setCameraState('off', deskFacing);
    }
  }, [
    cameraMode,
    deskFacing,
    isAppActive,
    liveKitSessionVersion,
    cameraRetryNonce,
  ]);

  const handleFlipDeskCamera = () => {
    setDeskFacing((prev) => (prev === 'back' ? 'front' : 'back'));
  };

  const currentUserParticipant = useMemo<StudyParticipant>(
    () => ({
      id: deviceUserId,
      name: profile.studentName,
      major: profile.jurusan,
      studyMode: profile.studyMode,
      isCameraOn,
      cameraMode,
      level: progression.level,
      points: profile.points,
      weeklyHelpfulCount: 0,
      specialistBadge: profile.specialistBadges[0],
      currentGoal: profile.goal,
      privateChatEnabled: profile.privateChatEnabled,
      privateChatMotif: profile.privateChatMotif,
      avatarEmoji: '🧑‍💻',
      isCurrentUser: true,
    }),
    [deviceUserId, profile, isCameraOn, cameraMode, progression.level]
  );

  const firebaseEnabled = isFirebaseConfigured();
  const useLiveKitVideo = isLiveKitConfigured() && isWebRTCRuntimeAvailable();

  const { displayedParticipants, topContributorIds } = useMemo(() => {
    // Compute real active participants from Firebase RTDB (or local fallback if unconfigured)
    let realParticipants: StudyParticipant[];
    let topIds: Set<string>;

    if (firebaseEnabled) {
      const firebaseRemotePeers = sortParticipantsByWeeklyContribution(
        liveParticipants.filter((peer) => peer.id !== deviceUserId)
      );
      const existingPeerIds = new Set<string>([
        deviceUserId,
        ...firebaseRemotePeers.map((p) => p.id),
      ]);

      // Ensure EVERY active LiveKit remote video peer also appears in the grid
      // even if their Firebase presence entry is still syncing
      const liveKitOnlyPeers: StudyParticipant[] = [];
      for (const [identity, trackRef] of Object.entries(videoTracksByUserId)) {
        if (!identity || existingPeerIds.has(identity)) continue;
        existingPeerIds.add(identity);
        liveKitOnlyPeers.push({
          id: identity,
          name: trackRef.participant.name?.trim() || 'Study Peer',
          studyMode: 'face',
          isCameraOn: true,
          cameraMode: 'front',
          level: 0,
          points: 0,
          weeklyHelpfulCount: 0,
          currentGoal: 'Focusing together',
          privateChatEnabled: false,
          avatarEmoji: '🧑‍💻',
          isCurrentUser: false,
        });
      }

      const remotePeers = [...firebaseRemotePeers, ...liveKitOnlyPeers];
      topIds = new Set(
        remotePeers
          .filter((peer) => peer.weeklyHelpfulCount > 0)
          .slice(0, 2)
          .map((peer) => peer.id)
      );
      realParticipants = isSeated
        ? [currentUserParticipant, ...remotePeers]
        : remotePeers;
    } else {
      const sortedPeers = sortParticipantsByWeeklyContribution(
        room?.participants ?? []
      );
      topIds = new Set(
        sortedPeers
          .filter((peer) => peer.weeklyHelpfulCount > 0)
          .slice(0, 2)
          .map((peer) => peer.id)
      );
      realParticipants = isSeated
        ? [currentUserParticipant, ...sortedPeers]
        : sortedPeers;
    }

    // Show 5 deterministic client-side ambient bots whenever realCount < 10;
    // automatically hide all bots as soon as 10 or more real users are in the room.
    // Bots are never written to Firebase RTDB.
    const realCount = realParticipants.length;
    const neededBots = getAmbientBotCountForRealUsers(realCount);
    const ambientBots =
      neededBots > 0 && room
        ? getAmbientStudyBotsForRoom({
            sharedRoomId,
            roomTitle: room.title,
            category: room.category,
            majorName: room.majorName,
            count: neededBots,
          })
        : [];

    return {
      displayedParticipants: [...realParticipants, ...ambientBots],
      topContributorIds: topIds,
    };
  }, [
    firebaseEnabled,
    liveParticipants,
    videoTracksByUserId,
    deviceUserId,
    isSeated,
    currentUserParticipant,
    room,
    sharedRoomId,
  ]);

  // Subscribe in real time to Firebase RTDB room messages (`rooms/$sharedRoomId/messages`)
  // so live questions broadcast by other peers immediately appear on this screen.
  useEffect(() => {
    if (!room || !isFocused || !isAppActive || !deviceUserId) {
      return;
    }

    const unsubscribe = subscribeToRoomMessages({
      roomId: sharedRoomId,
      currentUserId: deviceUserId,
      onMessagesChange: (messages) => {
        setRemoteRoomMessages(messages);
      },
      onError: (errMsg) => {
        setMessagesSyncError(errMsg);
      },
    });

    return () => {
      unsubscribe();
    };
  }, [room?.id, sharedRoomId, isFocused, isAppActive, deviceUserId]);

  // Merge real-time Firebase messages + local room messages for the Chat drawer/history
  const newestLiveMessages = useMemo<LiveMessageItem[]>(() => {
    if (!room) return [];
    const byId = new Map<string, LiveMessageItem>();
    for (const localMsg of room.messages) {
      if (localMsg.kind === 'question') {
        byId.set(localMsg.id, localMsg);
      }
    }
    for (const remoteMsg of remoteRoomMessages) {
      if (remoteMsg.kind !== 'question') continue;
      const existing = byId.get(remoteMsg.id);
      if (existing) {
        byId.set(remoteMsg.id, {
          ...existing,
          senderId: remoteMsg.senderId ?? existing.senderId,
          answerText: remoteMsg.answerText ?? existing.answerText,
          answererName: remoteMsg.answererName ?? existing.answererName,
          answeringBy: remoteMsg.answeringBy ?? null,
          answeringName: remoteMsg.answeringName ?? null,
          answeringAt: remoteMsg.answeringAt ?? null,
          createdAt: remoteMsg.createdAt || existing.createdAt,
        });
      } else {
        byId.set(remoteMsg.id, remoteMsg);
      }
    }
    return Array.from(byId.values()).sort(
      (a, b) => (b.createdAtMs ?? 0) - (a.createdAtMs ?? 0)
    );
  }, [room, remoteRoomMessages]);

  // Floating LIVE QUESTION popup ONLY appears for OTHER participants' unanswered questions
  // (never on the sender's own screen: strictly excludes `senderId === deviceUserId`).
  const incomingLiveQuestion = useMemo<ActiveLiveQuestion | null>(() => {
    if (!room) return null;

    const freshestPeerQuestion = remoteRoomMessages.find((msg) => {
      if (msg.kind !== 'question') return false;
      if (!msg.senderId || msg.senderId === deviceUserId) return false;
      if (msg.answerText) return false;
      if (dismissedQuestionIds[msg.id]) return false;
      if ((msg.createdAtMs ?? 0) < enteredRoomAtMsRef.current - 60 * 1000) {
        return false;
      }
      return true;
    });

    if (freshestPeerQuestion) {
      return {
        id: freshestPeerQuestion.id,
        roomId: room.id,
        askerId: freshestPeerQuestion.senderId,
        askerName: freshestPeerQuestion.sender,
        text: freshestPeerQuestion.text,
        createdAt: freshestPeerQuestion.createdAt,
      };
    }

    const localActive = room.activeLiveQuestion;
    if (
      localActive &&
      localActive.askerId &&
      localActive.askerId !== deviceUserId &&
      !dismissedQuestionIds[localActive.id]
    ) {
      return localActive;
    }

    return null;
  }, [room, remoteRoomMessages, deviceUserId, dismissedQuestionIds]);

  // Real-time claim status for the currently displayed floating question
  const incomingQuestionClaimInfo = useMemo(() => {
    if (!incomingLiveQuestion) {
      return { isClaimedByOther: false, claimedByName: '' };
    }
    const matched = remoteRoomMessages.find(
      (m) => m.id === incomingLiveQuestion.id
    );
    if (!matched) {
      return { isClaimedByOther: false, claimedByName: '' };
    }
    const claimedByOther = isClaimedByAnotherUser(matched, deviceUserId);
    return {
      isClaimedByOther: claimedByOther,
      claimedByName: claimedByOther ? matched.answeringName || '' : '',
    };
  }, [incomingLiveQuestion, remoteRoomMessages, deviceUserId]);

  // Reset answer composer whenever the visible incoming live question is cleared, changed, or claimed by another user
  const activeIncomingQuestionId = incomingLiveQuestion?.id ?? null;
  useEffect(() => {
    if (!activeIncomingQuestionId || incomingQuestionClaimInfo.isClaimedByOther) {
      setIsAnsweringLiveQ(false);
      setLiveAnswerDraft('');
      setLiveAnswerError('');
    }
  }, [activeIncomingQuestionId, incomingQuestionClaimInfo.isClaimedByOther]);

  // Immediately close inline chat answer composer if another peer claims or answers that question in real time
  useEffect(() => {
    if (!answeringChatQuestionId) return;
    const matchedMsg = newestLiveMessages.find(
      (m) => m.id === answeringChatQuestionId
    );
    if (
      matchedMsg?.answerText?.trim() ||
      (matchedMsg && isClaimedByAnotherUser(matchedMsg, deviceUserId))
    ) {
      setAnsweringChatQuestionId(null);
      setChatAnswerDraft('');
      setChatAnswerError('');
    }
  }, [answeringChatQuestionId, newestLiveMessages, deviceUserId]);

  useEffect(() => {
    return () => {
      if (answerLockTimerRef.current) {
        clearTimeout(answerLockTimerRef.current);
      }
    };
  }, []);

  const showAnswerLockAlert = (message: string) => {
    if (answerLockTimerRef.current) {
      clearTimeout(answerLockTimerRef.current);
    }
    setAnswerLockNotice(message);
    answerLockTimerRef.current = setTimeout(() => {
      answerLockTimerRef.current = null;
      setAnswerLockNotice('');
    }, 4500);
    if (Platform.OS !== 'web') {
      Alert.alert('Question Already Answered', message);
    }
  };

  if (!room) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.container}>
          <EmptyStateBox
            title="Live room unavailable"
            subtitle="This study room could not be found. Return to Study Rooms to pick another active table."
          />
        </View>
      </SafeAreaView>
    );
  }

  const gridColumns = liveRoomColumns;
  const gridGap = isDesktopOrTablet ? 10 : 8;
  const pageWidth = isDesktopOrTablet
    ? Math.min(LIVE_ROOM_MAX_WIDTH, Math.max(320, width - 32))
    : Math.max(288, width - 20);
  const gridCellWidth = Math.floor(
    (pageWidth - gridGap * (gridColumns - 1)) / gridColumns
  );
  const useCompactTile = gridCellWidth < 165;

  const handleLeave = () => {
    releaseActiveClaimLock();
    void deactivateKeepAwake(LIVE_CAMERA_KEEP_AWAKE_TAG).catch(() => {});
    audioEngineRef.current?.dispose();
    audioEngineRef.current = null;
    void presenceSessionRef.current?.leave();
    presenceSessionRef.current = null;
    void liveKitSessionRef.current?.disconnect();
    liveKitSessionRef.current = null;
    setVideoTracksByUserId({});
    setCameraConfirmed(false);
    setPendingCameraMode(null);
    setDeskFacing('back');
    onChangeStudyMode('avatar');
    onLeaveRoom(room.id);
  };

  const handleToggleCameraTool = (targetMode: CameraMode) => {
    setMixerExpanded(false);

    // Clear stale LiveKit camera error whenever the user taps Camera/Desk to retry or toggle
    setLiveKitError('');
    setLiveKitDiagnostics((prev) => ({
      ...prev,
      lastError: '',
    }));

    // Tapping the currently active camera tool turns it OFF back to avatar
    // (unless the camera previously errored, in which case re-tap cleanly retries turning it ON)
    if (isCameraOn && profile.studyMode === targetMode) {
      if (liveKitState === 'error' || Boolean(liveKitError)) {
        setCameraRetryNonce((n) => n + 1);
        return;
      }
      setCameraConfirmed(false);
      setPendingCameraMode(null);
      onChangeStudyMode('avatar');
      return;
    }

    // If a camera is already ON, switch seamlessly between Camera (face) <-> Desk without re-prompting
    if (isCameraOn) {
      setPendingCameraMode(null);
      onChangeStudyMode(targetMode);
      return;
    }

    // Turning camera ON from OFF ('avatar') always shows confirmation gate first
    setPendingCameraMode(targetMode);
  };

  const handleConfirmCameraOn = async () => {
    if (!pendingCameraMode) return;
    const targetMode = pendingCameraMode;
    setPendingCameraMode(null);

    // Clear any prior error state before enabling the camera
    setLiveKitError('');
    setLiveKitDiagnostics((prev) => ({
      ...prev,
      lastError: '',
    }));

    // Ensure camera permission is explicitly granted on Android/iOS BEFORE enabling LiveKit camera
    if (Platform.OS !== 'web') {
      const perm = await ensureLiveKitCameraPermission();
      if (!perm.granted) {
        const msg =
          perm.error ||
          'Camera permission is required to turn on your live study camera.';
        setLiveKitError(msg);
        setLiveKitDiagnostics((prev) => ({
          ...prev,
          connectionState: 'error',
          lastError: msg,
        }));
        Alert.alert('Camera Permission Required', msg);
        return;
      }
    }

    if (targetMode === 'desk') {
      setDeskFacing('back');
    }
    setCameraConfirmed(true);
    onChangeStudyMode(targetMode);
  };

  const handleCancelCameraPrompt = () => {
    setPendingCameraMode(null);
  };

  const handleSend = () => {
    const clean = messageText.trim();
    if (!clean) {
      setInputError('Please enter a question before sending.');
      return;
    }

    setMessagesSyncError('');
    onSendLiveMessage(room.id, clean, (errMsg) => {
      setMessagesSyncError(errMsg);
      if (Platform.OS !== 'web') {
        Alert.alert('Live Chat Sync Error', errMsg);
      }
    });
    setMessageText('');
    setInputError('');
    // Stay in the Chat drawer so the sender immediately sees their sent message at the top of the list
  };

  const handleClaimFloatingQuestion = async () => {
    const activeQ = incomingLiveQuestion;
    if (!activeQ || isClaimingAnswerId) return;

    if (incomingQuestionClaimInfo.isClaimedByOther) {
      showAnswerLockAlert(ALREADY_ANSWERING_ERROR);
      return;
    }

    releaseActiveClaimLock();
    setIsClaimingAnswerId(activeQ.id);
    setLiveAnswerError('');
    try {
      const claimRes = await claimRoomAnswerLock(
        sharedRoomId,
        activeQ.id,
        deviceUserId,
        profile.studentName
      );
      if (!claimRes.ok) {
        showAnswerLockAlert(
          claimRes.error ||
            (claimRes.alreadyAnswered
              ? ALREADY_ANSWERED_ERROR
              : ALREADY_ANSWERING_ERROR)
        );
        return;
      }

      claimedLockRef.current = {
        roomId: sharedRoomId,
        messageId: activeQ.id,
      };
      setIsAnsweringLiveQ(true);
      setLiveAnswerError('');
    } finally {
      setIsClaimingAnswerId(null);
    }
  };

  const handleCancelFloatingQuestion = () => {
    releaseActiveClaimLock();
    setIsAnsweringLiveQ(false);
    setLiveAnswerDraft('');
    setLiveAnswerError('');
  };

  const handleClaimChatCardAnswer = async (item: LiveMessageItem) => {
    if (isClaimingAnswerId) return;

    if (item.answerText?.trim()) {
      showAnswerLockAlert(ALREADY_ANSWERED_ERROR);
      return;
    }
    if (isClaimedByAnotherUser(item, deviceUserId)) {
      showAnswerLockAlert(ALREADY_ANSWERING_ERROR);
      return;
    }

    releaseActiveClaimLock();
    setIsClaimingAnswerId(item.id);
    setChatAnswerError('');
    try {
      const claimRes = await claimRoomAnswerLock(
        sharedRoomId,
        item.id,
        deviceUserId,
        profile.studentName
      );
      if (!claimRes.ok) {
        showAnswerLockAlert(
          claimRes.error ||
            (claimRes.alreadyAnswered
              ? ALREADY_ANSWERED_ERROR
              : ALREADY_ANSWERING_ERROR)
        );
        return;
      }

      claimedLockRef.current = {
        roomId: sharedRoomId,
        messageId: item.id,
      };
      setAnsweringChatQuestionId(item.id);
      setChatAnswerDraft('');
      setChatAnswerError('');
    } finally {
      setIsClaimingAnswerId(null);
    }
  };

  const handleCancelChatCardAnswer = () => {
    releaseActiveClaimLock();
    setAnsweringChatQuestionId(null);
    setChatAnswerDraft('');
    setChatAnswerError('');
  };

  const handleSubmitAnswerBubble = async () => {
    if (isSubmittingLiveAnswer) return;
    const activeQ = incomingLiveQuestion;
    if (!activeQ) return;
    const clean = liveAnswerDraft.trim();
    if (!clean) {
      setLiveAnswerError('Please write an answer before submitting.');
      return;
    }

    // Immediate real-time check before calling transaction
    const existingRemote = remoteRoomMessages.find((m) => m.id === activeQ.id);
    if (existingRemote?.answerText?.trim()) {
      claimedLockRef.current = null;
      setIsAnsweringLiveQ(false);
      setLiveAnswerDraft('');
      setLiveAnswerError('');
      setDismissedQuestionIds((prev) => ({ ...prev, [activeQ.id]: true }));
      showAnswerLockAlert(ALREADY_ANSWERED_ERROR);
      return;
    }

    setIsSubmittingLiveAnswer(true);
    setLiveAnswerError('');
    try {
      const result = await onSubmitLiveAnswer(
        room.id,
        activeQ.id,
        clean,
        activeQ
      );
      if (!result.ok) {
        if (result.alreadyAnswered || result.alreadyClaimed) {
          claimedLockRef.current = null;
          setIsAnsweringLiveQ(false);
          setLiveAnswerDraft('');
          setLiveAnswerError('');
          if (result.alreadyAnswered) {
            setDismissedQuestionIds((prev) => ({ ...prev, [activeQ.id]: true }));
          }
          showAnswerLockAlert(
            result.error ||
              (result.alreadyClaimed
                ? ALREADY_ANSWERING_ERROR
                : ALREADY_ANSWERED_ERROR)
          );
        } else {
          setLiveAnswerError(
            result.error || 'Could not submit your answer. Please try again.'
          );
        }
        return;
      }

      claimedLockRef.current = null;
      setDismissedQuestionIds((prev) => ({ ...prev, [activeQ.id]: true }));
      setIsAnsweringLiveQ(false);
      setLiveAnswerDraft('');
      setLiveAnswerError('');
    } finally {
      setIsSubmittingLiveAnswer(false);
    }
  };

  const handleSubmitChatCardAnswer = async (item: LiveMessageItem) => {
    if (isSubmittingLiveAnswer) return;
    const clean = chatAnswerDraft.trim();
    if (!clean) {
      setChatAnswerError('Please write an answer before submitting.');
      return;
    }

    if (item.answerText?.trim()) {
      claimedLockRef.current = null;
      setAnsweringChatQuestionId(null);
      setChatAnswerDraft('');
      setChatAnswerError('');
      showAnswerLockAlert(ALREADY_ANSWERED_ERROR);
      return;
    }

    setIsSubmittingLiveAnswer(true);
    setChatAnswerError('');
    try {
      const result = await onSubmitLiveAnswer(room.id, item.id, clean, {
        id: item.id,
        roomId: room.id,
        askerId: item.senderId,
        askerName: item.sender,
        text: item.text,
        createdAt: item.createdAt,
      });

      if (!result.ok) {
        if (result.alreadyAnswered || result.alreadyClaimed) {
          claimedLockRef.current = null;
          setAnsweringChatQuestionId(null);
          setChatAnswerDraft('');
          setChatAnswerError('');
          showAnswerLockAlert(
            result.error ||
              (result.alreadyClaimed
                ? ALREADY_ANSWERING_ERROR
                : ALREADY_ANSWERED_ERROR)
          );
        } else {
          setChatAnswerError(
            result.error || 'Could not submit your answer. Please try again.'
          );
        }
        return;
      }

      claimedLockRef.current = null;
      setAnsweringChatQuestionId(null);
      setChatAnswerDraft('');
      setChatAnswerError('');
    } finally {
      setIsSubmittingLiveAnswer(false);
    }
  };

  const displaySeconds =
    isOnBreak && breakSecondsLeft !== null ? breakSecondsLeft : secondsLeft;
  const ambientSummary = getAmbientSummary(profile.ambientMixer);
  const hasAmbientOn = ambientSummary !== 'Off';
  const isChatOpen = activeView !== 'grid';
  const isFaceActive = isCameraOn && profile.studyMode === 'face';
  const isDeskActive = isCameraOn && profile.studyMode === 'desk';

  // Diagnostic check: log whenever a Firebase remote peer reports isCameraOn=true
  // so we can immediately verify whether their identity matches an active LiveKit track.
  useEffect(() => {
    if (!isFocused || liveParticipants.length === 0) return;
    const remoteCameraPeers = liveParticipants.filter(
      (p) => p.id !== deviceUserId && p.isCameraOn
    );
    if (remoteCameraPeers.length === 0) return;
    const lkIdentities = Object.keys(videoTracksByUserId);
    console.log(
      `[LiveKit] Firebase vs LiveKit camera match room=${sharedRoomId}:`,
      JSON.stringify({
        localIdentity: deviceUserId,
        firebasePeersWithCamOn: remoteCameraPeers.map((p) => ({
          id: p.id,
          name: p.name,
          cameraMode: p.cameraMode,
          hasDirectLiveKitTrack: Boolean(videoTracksByUserId[p.id]),
        })),
        activeLiveKitTrackIdentities: lkIdentities,
      })
    );
  }, [isFocused, liveParticipants, videoTracksByUserId, deviceUserId, sharedRoomId]);

  const resolveVideoTrackForParticipant = (participant: StudyParticipant) => {
    // 1. Primary exact identity match (`participant.identity === Firebase userId`)
    const direct = videoTracksByUserId[participant.id];
    if (direct) return direct;

    // 2. Fallback match by normalized display name (only for non-bot remote peers)
    if (!participant.isCurrentUser && !participant.isBot) {
      const targetName = participant.name.trim().toLowerCase();
      if (targetName) {
        for (const [identity, ref] of Object.entries(videoTracksByUserId)) {
          if (identity === deviceUserId) continue;
          const lkName = (ref.participant.name ?? '').trim().toLowerCase();
          if (lkName && lkName === targetName) {
            return ref;
          }
        }
      }
    }
    return undefined;
  };

  const liveKitDiagText = useMemo(
    () =>
      formatLiveKitDiagnostics({
        ...liveKitDiagnostics,
        roomName: liveKitDiagnostics.roomName || sharedRoomId,
      }),
    [liveKitDiagnostics, sharedRoomId]
  );

  const renderParticipantTile = ({ item }: { item: StudyParticipant }) => {
    const cooldownMs = getPeerCooldownRemainingMs(
      profile.privateChatCooldowns,
      item.id
    );
    const matchedTrackRef = resolveVideoTrackForParticipant(item);
    return (
      <View style={[styles.gridTileWrap, { width: gridCellWidth }]}>
        <StudyParticipantCard
          participant={item}
          roomTitle={room.title}
          compact={useCompactTile}
          isScreenFocused={isFocused}
          isTopContributor={topContributorIds.has(item.id)}
          isOnCooldown={cooldownMs > 0}
          isCameraConfirmed={item.isCurrentUser ? cameraConfirmed : undefined}
          useLiveKitVideo={item.isCurrentUser ? useLiveKitVideo : undefined}
          videoTrackRef={matchedTrackRef}
          liveKitStatusText={liveKitDiagText}
          deskFacing={item.isCurrentUser ? deskFacing : undefined}
          onFlipDeskCamera={item.isCurrentUser ? handleFlipDeskCamera : undefined}
          onAskPrivateChat={(peer) => setActiveChatPeer(peer)}
          onUpdateGoal={item.isCurrentUser ? onUpdateGoal : undefined}
        />
      </View>
    );
  };

  const renderMessageCard = ({ item }: { item: LiveMessageItem }) => {
    const isDiscarded = item.status === 'discarded';
    const hasAnswer = Boolean(item.answerText && item.answerText.trim().length > 0);
    const isClaimedByOther =
      !hasAnswer && !isDiscarded && isClaimedByAnotherUser(item, deviceUserId);
    const isClaimingThisCard = isClaimingAnswerId === item.id;
    const isAccepted =
      !isDiscarded &&
      (item.status === 'accepted' ||
        item.verified ||
        item.votes >= VERIFIED_VOTE_THRESHOLD);
    const isVoteLocked = isAccepted && item.hasVoted;
    const canAnswerInChat =
      !hasAnswer &&
      !isDiscarded &&
      !isClaimedByOther &&
      item.senderId !== deviceUserId;
    const isComposingChatAnswer =
      canAnswerInChat && answeringChatQuestionId === item.id;

    return (
      <SectionCard
        style={[
          styles.msgCard,
          isAccepted && styles.verifiedCard,
          isDiscarded && styles.discardedCard,
        ]}
      >
        <View style={styles.msgHeader}>
          <View style={styles.msgMetaLeft}>
            <Text
              style={[
                styles.senderText,
                isDiscarded && styles.discardedMutedText,
              ]}
            >
              {item.sender}
            </Text>
            {hasAnswer ? (
              <View
                style={[
                  styles.answeredBadge,
                  isDiscarded && styles.discardedBadge,
                ]}
              >
                <Text
                  style={[
                    styles.answeredBadgeText,
                    isDiscarded && styles.discardedBadgeText,
                  ]}
                >
                  Answered
                </Text>
              </View>
            ) : isClaimedByOther ? (
              <View style={styles.answeringPill}>
                <Text style={styles.answeringPillText}>Answering...</Text>
              </View>
            ) : null}
            {isAccepted ? (
              <View style={styles.verifiedBadge}>
                <Text style={styles.verifiedBadgeText}>✓ Accepted</Text>
              </View>
            ) : isDiscarded ? (
              <View style={styles.discardedBadge}>
                <Text style={styles.discardedBadgeText}>Downvoted</Text>
              </View>
            ) : null}
          </View>
          <Text style={styles.timeText}>{item.createdAt}</Text>
        </View>

        <Text
          style={[styles.msgBody, isDiscarded && styles.discardedMutedText]}
        >
          {item.text}
        </Text>

        {hasAnswer && item.answerText ? (
          <View
            style={[
              styles.answerBoxInCard,
              isDiscarded && styles.answerBoxDiscarded,
            ]}
          >
            <Text
              style={[
                styles.answerAuthorText,
                isDiscarded && styles.discardedMutedText,
              ]}
            >
              Answer · {item.answererName ?? 'Peer'}
            </Text>
            <Text
              style={[
                styles.answerBodyText,
                isDiscarded && styles.discardedMutedText,
              ]}
            >
              {item.answerText}
            </Text>
          </View>
        ) : isComposingChatAnswer ? (
          <View style={styles.liveAnswerComposer}>
            <View style={styles.liveAnswerInputRow}>
              <TextInput
                style={styles.liveAnswerInput}
                value={chatAnswerDraft}
                onChangeText={(text) => {
                  setChatAnswerDraft(text);
                  if (chatAnswerError) setChatAnswerError('');
                }}
                placeholder="Write the single answer for the group..."
                placeholderTextColor={COLORS.textMuted}
                editable={!isSubmittingLiveAnswer}
                autoFocus
                returnKeyType="send"
                onSubmitEditing={() => void handleSubmitChatCardAnswer(item)}
              />
              <Pressable
                style={[
                  styles.liveAnswerSubmitBtn,
                  webPointerStyle,
                  isSubmittingLiveAnswer && styles.disabledBtn,
                ]}
                onPress={() => void handleSubmitChatCardAnswer(item)}
                disabled={isSubmittingLiveAnswer}
              >
                <Text style={styles.liveAnswerSubmitText}>
                  {isSubmittingLiveAnswer ? '...' : 'Submit'}
                </Text>
              </Pressable>
            </View>
            {chatAnswerError ? (
              <Text style={styles.errorText}>{chatAnswerError}</Text>
            ) : null}
          </View>
        ) : null}

        <View style={styles.msgFooter}>
          <Text
            style={[
              styles.verifyHint,
              isDiscarded && styles.discardedMutedText,
            ]}
          >
            {item.resolutionNote ??
              (isDiscarded
                ? 'Downvoted · Discarded (+0 pts)'
                : isAccepted
                  ? 'Accepted · Archived in Q&A'
                  : hasAnswer
                    ? 'Answered · Single-answer locked'
                    : isClaimedByOther
                      ? item.answeringName
                        ? `${item.answeringName} is answering...`
                        : 'Someone is answering...'
                      : 'Open live question')}
          </Text>
          <View style={styles.msgFooterActions}>
            {canAnswerInChat ? (
              <Pressable
                style={[
                  isComposingChatAnswer
                    ? styles.answerCancelBtn
                    : styles.answerClaimBtn,
                  webPointerStyle,
                  isClaimingThisCard && styles.disabledBtn,
                ]}
                disabled={isClaimingThisCard}
                onPress={() => {
                  if (isComposingChatAnswer) {
                    handleCancelChatCardAnswer();
                  } else {
                    void handleClaimChatCardAnswer(item);
                  }
                }}
              >
                <Text
                  style={
                    isComposingChatAnswer
                      ? styles.answerCancelBtnText
                      : styles.answerClaimBtnText
                  }
                >
                  {isClaimingThisCard
                    ? '...'
                    : isComposingChatAnswer
                    ? 'Cancel'
                    : 'Answer'}
                </Text>
              </Pressable>
            ) : null}
            {!isDiscarded ? (
              <Pressable
                style={[
                  styles.voteBtn,
                  webPointerStyle,
                  item.hasVoted && styles.voteBtnActive,
                  isVoteLocked && styles.voteBtnLocked,
                ]}
                onPress={() => onToggleLiveVote(room.id, item.id)}
                disabled={isVoteLocked}
              >
                <Text
                  style={[
                    styles.voteText,
                    item.hasVoted && styles.voteTextActive,
                    isVoteLocked && styles.voteTextLocked,
                  ]}
                >
                  {isVoteLocked
                    ? `✓ Accepted (${item.votes})`
                    : `▲ ${item.hasVoted ? 'Upvoted' : 'Upvote'} (${item.votes})`}
                </Text>
              </Pressable>
            ) : (
              <Text style={styles.discardedTally}>
                ▲ {item.upVotes ?? 0} · ▼ {item.downVotes ?? 0}
              </Text>
            )}
          </View>
        </View>
      </SectionCard>
    );
  };

  const hasFloatingLiveBubble = Boolean(
    incomingLiveQuestion || activeDisplayedAnswer
  );

  return (
    <SafeAreaView style={styles.safeArea}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={[styles.container, isDesktopWeb && styles.containerDesktop]}>
          {/* Minimal Top Header: Leave, Room Title, Rank & Level (no points, no participant count) */}
          <View style={styles.minimalTopBar}>
            <Pressable
              style={[styles.leaveBtn, webPointerStyle]}
              onPress={handleLeave}
            >
              <Text style={styles.leaveBtnText}>← Leave</Text>
            </Pressable>

            <View style={styles.topTitleBlock}>
              <Text style={styles.roomTitle} numberOfLines={1}>
                {room.title}
              </Text>
              <Text style={styles.roomSubMeta} numberOfLines={1}>
                ● LIVE ·{' '}
                {room.majorName
                  ? 'Major Room'
                  : room.category === 'General'
                  ? 'General Room'
                  : `${room.category} Room`}
              </Text>
            </View>

            <View style={styles.rankBadge}>
              <Text style={styles.rankBadgeText} numberOfLines={1}>
                {progression.rankTitle} Lv.{progression.level}
              </Text>
            </View>
          </View>

          {/* Main Content Stage: Compact 4x4 Participant Grid OR Chat & Q&A */}
          <View style={styles.mainStage} onLayout={handleMainStageLayout}>
            {answerLockNotice ? (
              <View style={styles.answerLockNoticeBanner}>
                <Text style={styles.answerLockNoticeText}>
                  {answerLockNotice}
                </Text>
              </View>
            ) : null}
            <View
              style={[
                styles.flex,
                hasFloatingLiveBubble && styles.blurredStageContent,
              ]}
            >
              {activeView === 'grid' ? (
                <View style={styles.gridStageCenter}>
                  {presenceState === 'unconfigured' ? (
                    <View style={[styles.syncBanner, { width: pageWidth }]}>
                      <Text style={styles.syncBannerText}>
                        Room #{sharedRoomId} · Add Firebase credentials in .env to sync devices in real time
                      </Text>
                    </View>
                  ) : presenceState === 'error' ? (
                    <View style={[styles.syncBanner, { width: pageWidth }]}>
                      <Text style={styles.syncBannerText}>
                        Realtime sync reconnecting… {presenceError}
                      </Text>
                    </View>
                  ) : messagesSyncError ? (
                    <View style={[styles.syncBanner, { width: pageWidth }]}>
                      <Text style={styles.syncBannerText}>
                        Live chat sync error: {messagesSyncError}
                      </Text>
                    </View>
                  ) : liveKitState === 'error' && liveKitError ? (
                    <View style={[styles.syncBanner, { width: pageWidth }]}>
                      <Text style={styles.syncBannerText}>
                        Live video error: {liveKitError}
                      </Text>
                    </View>
                  ) : liveKitState === 'unconfigured' && isCameraOn ? (
                    <View style={[styles.syncBanner, { width: pageWidth }]}>
                      <Text style={styles.syncBannerText}>
                        LiveKit credentials missing in build · Local camera preview only
                      </Text>
                    </View>
                  ) : isCameraOn && liveKitState === 'unsupported-runtime' ? (
                    <View style={[styles.syncBanner, { width: pageWidth }]}>
                      <Text style={styles.syncBannerText}>
                        Local preview only in Expo Go · Use EAS APK or Web browser to stream live video
                      </Text>
                    </View>
                  ) : null}

                  <View style={[styles.gridFrame, { width: pageWidth }]}>
                    <FlatList
                      key={`grid-cols-${gridColumns}`}
                      data={displayedParticipants}
                      extraData={{
                        tracksVersion,
                        videoTracksByUserId,
                        studyMode: profile.studyMode,
                        jurusan: profile.jurusan,
                        cameraConfirmed,
                        deskFacing,
                        liveKitDiagText,
                        isFocused,
                        roomTitle: room.title,
                        gridCellWidth,
                      }}
                      numColumns={gridColumns}
                      keyExtractor={(item) => item.id}
                      renderItem={renderParticipantTile}
                      columnWrapperStyle={[styles.gridRow, { gap: gridGap }]}
                      contentContainerStyle={[
                        styles.gridPageContent,
                        { gap: gridGap },
                      ]}
                      showsVerticalScrollIndicator={false}
                      initialNumToRender={16}
                      maxToRenderPerBatch={16}
                      windowSize={9}
                      removeClippedSubviews={false}
                    />
                  </View>
                </View>
              ) : (
                <View style={styles.flex}>
                  {messagesSyncError ? (
                    <View style={styles.syncBanner}>
                      <Text style={styles.syncBannerText}>
                        Live chat sync error: {messagesSyncError}
                      </Text>
                    </View>
                  ) : null}
                  <FlatList
                    data={newestLiveMessages}
                    extraData={{
                      answeringChatQuestionId,
                      isClaimingAnswerId,
                      isSubmittingLiveAnswer,
                      remoteRoomMessages,
                    }}
                    keyExtractor={(item) => item.id}
                    contentContainerStyle={styles.listContent}
                    showsVerticalScrollIndicator={false}
                    ListEmptyComponent={
                      <EmptyStateBox
                        title="No questions yet"
                        subtitle="Post a study question below to share it with everyone in this live room."
                      />
                    }
                    renderItem={renderMessageCard}
                  />

                  {/* Direct Question Input Box Only (no Ask / Public Chat toggle) */}
                  <SectionCard style={styles.inputCard}>
                    <View style={styles.sendRow}>
                      <TextInput
                        style={[
                          styles.input,
                          inputError ? styles.inputErrorBorder : null,
                        ]}
                        placeholder="Ask a public question..."
                        placeholderTextColor={COLORS.textMuted}
                        value={messageText}
                        onChangeText={(text) => {
                          setMessageText(text);
                          if (inputError) setInputError('');
                        }}
                        onSubmitEditing={handleSend}
                        returnKeyType="send"
                      />
                      <Pressable
                        style={[styles.sendBtn, webPointerStyle]}
                        onPress={handleSend}
                      >
                        <Text style={styles.sendBtnText}>Send</Text>
                      </Pressable>
                    </View>

                    {inputError ? (
                      <Text style={styles.errorText}>{inputError}</Text>
                    ) : null}
                  </SectionCard>
                </View>
              )}
            </View>

            {/* Self-Contained Floating Pomodoro Alarm Clock (1x Tap: Open Settings or Dismiss Ringing Alarm) */}
            <DraggablePomodoroClock
              size={78}
              zIndex={15}
              initialCorner="bottom-right"
              containerBounds={stageBounds}
              isRunning={isRunning}
              isAlarmRinging={isAlarmRinging}
              onPress={() => {
                if (isOnBreak) {
                  onOpenBreakGame();
                  return;
                }
                if (isAlarmFinished) {
                  onToggleTimer();
                  return;
                }
                setMixerExpanded(false);
                setClockSettingsOpen(true);
              }}
              accessibilityLabel={
                isOnBreak
                  ? 'Break timer active. Tap to open break mini-game.'
                  : isAlarmFinished
                  ? 'Pomodoro alarm ringing. Tap to dismiss.'
                  : 'Pomodoro alarm clock. Tap to open timer settings, or drag to move.'
              }
            />

            {/* Frosted Blur Backdrop + Clean Floating Rounded Cards (no cloud decorations) */}
            {hasFloatingLiveBubble ? (
              <View
                style={[StyleSheet.absoluteFill, styles.floatingOverlayLayer]}
                pointerEvents="auto"
              >
                <View style={styles.floatingCardStack}>
                  {/* Floating Question Card (shown ONLY for other peers' unanswered questions) */}
                  {incomingLiveQuestion ? (
                    <View style={styles.floatingCard}>
                      <View style={styles.liveBubbleTopRow}>
                        <Text
                          style={styles.liveQuestionEyebrow}
                          numberOfLines={1}
                        >
                          LIVE QUESTION · {incomingLiveQuestion.askerName}
                        </Text>
                        {incomingQuestionClaimInfo.isClaimedByOther ? (
                          <View style={styles.answeringPill}>
                            <Text style={styles.answeringPillText}>
                              Answering...
                            </Text>
                          </View>
                        ) : !isAnsweringLiveQ ? (
                          <Pressable
                            style={[
                              styles.answerClaimBtn,
                              webPointerStyle,
                              isClaimingAnswerId === incomingLiveQuestion.id &&
                                styles.disabledBtn,
                            ]}
                            disabled={
                              isClaimingAnswerId === incomingLiveQuestion.id
                            }
                            onPress={() => void handleClaimFloatingQuestion()}
                          >
                            <Text style={styles.answerClaimBtnText}>
                              {isClaimingAnswerId === incomingLiveQuestion.id
                                ? '...'
                                : 'Answer'}
                            </Text>
                          </Pressable>
                        ) : (
                          <Pressable
                            style={[styles.answerCancelBtn, webPointerStyle]}
                            onPress={handleCancelFloatingQuestion}
                          >
                            <Text style={styles.answerCancelBtnText}>
                              Cancel
                            </Text>
                          </Pressable>
                        )}
                      </View>

                      <Text style={styles.liveQuestionText}>
                        {incomingLiveQuestion.text}
                      </Text>

                      {isAnsweringLiveQ &&
                      !incomingQuestionClaimInfo.isClaimedByOther ? (
                        <View style={styles.liveAnswerComposer}>
                          <View style={styles.liveAnswerInputRow}>
                            <TextInput
                              style={styles.liveAnswerInput}
                              value={liveAnswerDraft}
                              onChangeText={(text) => {
                                setLiveAnswerDraft(text);
                                if (liveAnswerError) setLiveAnswerError('');
                              }}
                              placeholder="Write your answer for the group..."
                              placeholderTextColor={COLORS.textMuted}
                              editable={!isSubmittingLiveAnswer}
                              autoFocus
                              returnKeyType="send"
                              onSubmitEditing={() =>
                                void handleSubmitAnswerBubble()
                              }
                            />
                            <Pressable
                              style={[
                                styles.liveAnswerSubmitBtn,
                                isSubmittingLiveAnswer && styles.disabledBtn,
                              ]}
                              onPress={() => void handleSubmitAnswerBubble()}
                              disabled={isSubmittingLiveAnswer}
                            >
                              <Text style={styles.liveAnswerSubmitText}>
                                {isSubmittingLiveAnswer ? '...' : 'Submit'}
                              </Text>
                            </Pressable>
                          </View>
                          {liveAnswerError ? (
                            <Text style={styles.errorText}>
                              {liveAnswerError}
                            </Text>
                          ) : null}
                        </View>
                      ) : (
                        <Text style={styles.floatingHintText}>
                          {incomingQuestionClaimInfo.isClaimedByOther
                            ? incomingQuestionClaimInfo.claimedByName
                              ? `${incomingQuestionClaimInfo.claimedByName} is currently typing an answer...`
                              : 'Someone else is currently answering this question...'
                            : 'Tap Answer to help your study group with this question.'}
                        </Text>
                      )}
                    </View>
                  ) : null}

                  {/* Floating Answer Card + 30-Second Community Vote (synced across all devices) */}
                  {activeDisplayedAnswer ? (
                    <View
                      style={[
                        styles.floatingCard,
                        activeDisplayedAnswer.status === 'accepted' &&
                        styles.floatingCardAccepted,
                        activeDisplayedAnswer.status === 'discarded' &&
                        styles.floatingCardDiscarded,
                      ]}
                    >
                      <View style={styles.liveBubbleTopRow}>
                        <Text
                          style={[
                            styles.liveAnswerEyebrow,
                            activeDisplayedAnswer.status === 'discarded' &&
                            styles.discardedMutedText,
                          ]}
                          numberOfLines={1}
                        >
                          LIVE ANSWER · {activeDisplayedAnswer.answererName}
                        </Text>

                        {activeDisplayedAnswer.status === 'voting' ? (
                          <View style={styles.voteTimerPill}>
                            <Text style={styles.voteTimerText}>
                              ⏱ {voteSecondsLeft}s
                            </Text>
                          </View>
                        ) : (
                          <Pressable
                            style={styles.dismissBubbleBtn}
                            onPress={() => {
                              setDismissedAnswerIds((prev) => ({
                                ...prev,
                                [activeDisplayedAnswer.id]: true,
                              }));
                              onDismissLiveAnswer(room.id);
                            }}
                            hitSlop={6}
                            accessibilityRole="button"
                            accessibilityLabel="Close answer card"
                          >
                            <Text style={styles.dismissBubbleText}>Close</Text>
                          </Pressable>
                        )}
                      </View>

                      <Text
                        style={styles.liveAnswerQuestionRef}
                        numberOfLines={2}
                      >
                        Question: {activeDisplayedAnswer.questionText}
                      </Text>

                      <Text
                        style={[
                          styles.liveAnswerText,
                          activeDisplayedAnswer.status === 'discarded' &&
                          styles.discardedMutedText,
                        ]}
                      >
                        {activeDisplayedAnswer.text}
                      </Text>

                      {activeDisplayedAnswer.status === 'voting' ? (
                        <>
                          <Text style={styles.floatingHintText}>
                            Vote within {voteSecondsLeft}s — more upvotes accepts this answer (+1 pt).
                          </Text>
                          <View style={styles.voteActionRow}>
                            <Pressable
                              style={[
                                styles.voteChoiceBtn,
                                webPointerStyle,
                                activeDisplayedAnswer.userVote === 'up' &&
                                styles.voteChoiceUpActive,
                              ]}
                              onPress={() =>
                                onVoteLiveAnswer(
                                  room.id,
                                  activeDisplayedAnswer.id,
                                  'up',
                                  activeDisplayedAnswer.questionId
                                )
                              }
                            >
                              <Text
                                style={[
                                  styles.voteChoiceText,
                                  activeDisplayedAnswer.userVote === 'up' &&
                                  styles.voteChoiceTextActive,
                                ]}
                              >
                                ▲ Upvote ({activeDisplayedAnswer.upVotes})
                              </Text>
                            </Pressable>

                            <Pressable
                              style={[
                                styles.voteChoiceBtn,
                                webPointerStyle,
                                activeDisplayedAnswer.userVote === 'down' &&
                                styles.voteChoiceDownActive,
                              ]}
                              onPress={() =>
                                onVoteLiveAnswer(
                                  room.id,
                                  activeDisplayedAnswer.id,
                                  'down',
                                  activeDisplayedAnswer.questionId
                                )
                              }
                            >
                              <Text
                                style={[
                                  styles.voteChoiceText,
                                  activeDisplayedAnswer.userVote === 'down' &&
                                  styles.voteChoiceTextActive,
                                ]}
                              >
                                ▼ Downvote ({activeDisplayedAnswer.downVotes})
                              </Text>
                            </Pressable>
                          </View>
                        </>
                      ) : (
                        <View
                          style={[
                            styles.resolutionBanner,
                            activeDisplayedAnswer.status === 'discarded' &&
                            styles.resolutionBannerDiscarded,
                          ]}
                        >
                          <Text
                            style={[
                              styles.resolutionText,
                              activeDisplayedAnswer.status === 'discarded' &&
                              styles.resolutionTextDiscarded,
                            ]}
                          >
                            {activeDisplayedAnswer.resolutionNote ??
                              (activeDisplayedAnswer.status === 'accepted'
                                ? 'Accepted · Ready to use (+1 pt)'
                                : 'Downvoted · Discarded (+0 pts)')}
                          </Text>
                          <Text style={styles.resolutionTally}>
                            ▲ {activeDisplayedAnswer.upVotes} · ▼{' '}
                            {activeDisplayedAnswer.downVotes}
                          </Text>
                        </View>
                      )}
                    </View>
                  ) : null}
                </View>
              </View>
            ) : null}
          </View>

          {/* Expandable Ambient Sound Mixer right above Bottom Dock */}
          {mixerExpanded ? (
            <View style={styles.mixerPopoverWrap}>
              <AmbientMixerBar
                mixer={profile.ambientMixer}
                expanded={mixerExpanded}
                onToggleExpand={() => setMixerExpanded((prev) => !prev)}
                onChange={onUpdateAmbientMixer}
              />
            </View>
          ) : null}

          {/* Compact Centered Bottom Tools Bar: Camera, Desk, Ambient, Chat */}
          <View
            style={[
              styles.bottomDock,
              isDesktopOrTablet && styles.bottomDockDesktop,
            ]}
          >
            {/* 1. Camera (Front Face) */}
            <Pressable
              style={[
                styles.dockItem,
                webPointerStyle,
                isFaceActive && styles.dockItemActive,
              ]}
              onPress={() => handleToggleCameraTool('face')}
              accessibilityRole="button"
              accessibilityLabel={
                isFaceActive ? 'Turn off front camera' : 'Turn on front camera'
              }
            >
              <Text style={styles.dockIcon}>📷</Text>
              <Text
                style={[
                  styles.dockLabel,
                  isFaceActive && styles.dockLabelActive,
                ]}
                numberOfLines={1}
              >
                Camera
              </Text>
            </Pressable>

            {/* 2. Desk Camera */}
            <Pressable
              style={[
                styles.dockItem,
                webPointerStyle,
                isDeskActive && styles.dockItemActive,
              ]}
              onPress={() => handleToggleCameraTool('desk')}
              accessibilityRole="button"
              accessibilityLabel={
                isDeskActive ? 'Turn off desk camera' : 'Turn on desk camera'
              }
            >
              <Text style={styles.dockIcon}>💡</Text>
              <Text
                style={[
                  styles.dockLabel,
                  isDeskActive && styles.dockLabelActive,
                ]}
                numberOfLines={1}
              >
                Desk
              </Text>
            </Pressable>

            {/* 3. Ambient Sound Mixer */}
            <Pressable
              style={[
                styles.dockItem,
                webPointerStyle,
                (mixerExpanded || hasAmbientOn) && styles.dockItemActive,
              ]}
              onPress={() => setMixerExpanded((prev) => !prev)}
              accessibilityRole="button"
              accessibilityLabel="Toggle ambient sound mixer"
            >
              <Text style={styles.dockIcon}>🎧</Text>
              <Text
                style={[
                  styles.dockLabel,
                  (mixerExpanded || hasAmbientOn) && styles.dockLabelActive,
                ]}
                numberOfLines={1}
              >
                {hasAmbientOn ? 'Sound' : 'Ambient'}
              </Text>
            </Pressable>

            {/* 4. Live Questions Chat */}
            <Pressable
              style={[
                styles.dockItem,
                webPointerStyle,
                isChatOpen && styles.dockItemActive,
              ]}
              onPress={() => {
                setMixerExpanded(false);
                setActiveView((prev) => (prev === 'grid' ? 'live' : 'grid'));
              }}
              accessibilityRole="button"
              accessibilityLabel={
                isChatOpen
                  ? 'Close live question input'
                  : 'Open live question input'
              }
            >
              <Text style={styles.dockIcon}>💬</Text>
              <Text
                style={[
                  styles.dockLabel,
                  isChatOpen && styles.dockLabelActive,
                ]}
                numberOfLines={1}
              >
                Chat
              </Text>
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>

      {/* Universal Camera Turn-On Confirmation Gate Modal (OFF -> ON) */}
      <Modal
        visible={pendingCameraMode !== null}
        transparent
        animationType="fade"
        onRequestClose={handleCancelCameraPrompt}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalEyebrow}>CAMERA HEADS-UP</Text>
            <Text style={styles.modalTitle}>Ready to turn on your camera?</Text>
            <Text style={styles.modalBody}>
              {pendingCameraMode === 'desk'
                ? 'Turning on Desk mode activates your camera (starting with the rear lens) in the live study room. Take a moment to get ready or adjust your space before continuing.'
                : 'Turning on Face mode activates your front-facing camera in the live study room. Take a moment to get ready—for example, put on your hijab or adjust your desk—before continuing.'}
            </Text>

            <View style={styles.modalActions}>
              <Pressable
                style={styles.modalCancelBtn}
                onPress={handleCancelCameraPrompt}
              >
                <Text style={styles.modalCancelText}>Cancel</Text>
              </Pressable>
              <Pressable
                style={styles.modalConfirmBtn}
                onPress={handleConfirmCameraOn}
              >
                <Text style={styles.modalConfirmText}>Turn On Camera</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      <PomodoroDurationModal
        visible={clockSettingsOpen}
        focusMinutes={focusMinutes}
        secondsLeft={displaySeconds}
        isRunning={isRunning}
        isAlarmFinished={isAlarmFinished}
        onSetFocusMinutes={onSetFocusMinutes}
        onSetFocusDurationSeconds={onSetFocusDurationSeconds}
        onToggleTimer={onToggleTimer}
        onResetTimer={onResetTimer}
        onClose={() => setClockSettingsOpen(false)}
      />

      <PrivateChatModal
        visible={activeChatPeer !== null}
        peer={activeChatPeer}
        studentName={profile.studentName}
        cooldownRemainingMs={
          activeChatPeer
            ? getPeerCooldownRemainingMs(
              profile.privateChatCooldowns,
              activeChatPeer.id
            )
            : 0
        }
        verifiedItemIds={profile.verifiedItemIds}
        onClose={() => setActiveChatPeer(null)}
        onCompleteVerifiedSession={onCompletePrivateHelp}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  safeArea: {
    flex: 1,
    backgroundColor: COLORS.cream,
  },
  container: {
    flex: 1,
    width: '100%',
    paddingHorizontal: 10,
    paddingTop: 8,
    paddingBottom: 8,
    gap: 8,
  },
  containerDesktop: {
    maxWidth: LIVE_ROOM_MAX_WIDTH + 32,
    alignSelf: 'center',
    paddingHorizontal: 16,
  },
  minimalTopBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    backgroundColor: COLORS.navy,
    borderRadius: 14,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  leaveBtn: {
    paddingVertical: 5,
    paddingHorizontal: 9,
    borderRadius: 8,
    backgroundColor: COLORS.navySoft,
    borderWidth: 1,
    borderColor: 'rgba(255, 253, 249, 0.16)',
  },
  leaveBtnText: {
    fontSize: 11,
    fontFamily: FONTS.bold,
    color: COLORS.cream,
  },
  topTitleBlock: {
    flex: 1,
    alignItems: 'center',
    gap: 1,
  },
  roomTitle: {
    fontSize: 13,
    fontFamily: FONTS.extraBold,
    color: COLORS.surface,
  },
  roomSubMeta: {
    fontSize: 10,
    fontFamily: FONTS.bold,
    color: COLORS.butterYellow,
  },
  rankBadge: {
    backgroundColor: COLORS.maroonSoft,
    borderWidth: 1,
    borderColor: COLORS.babyPinkBorder,
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 8,
    maxWidth: 112,
  },
  rankBadgeText: {
    fontSize: 10,
    fontFamily: FONTS.extraBold,
    color: COLORS.babyPink,
  },
  mainStage: {
    flex: 1,
    position: 'relative',
  },
  blurredStageContent: {
    opacity: 0.25,
  },
  floatingOverlayLayer: {
    backgroundColor: 'rgba(244, 239, 228, 0.72)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 14,
    zIndex: 20,
    elevation: 20,
    borderRadius: 14,
  },
  floatingCardStack: {
    width: '100%',
    maxWidth: 420,
    gap: 12,
  },
  floatingCard: {
    width: '100%',
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 14,
    gap: 8,
    shadowColor: '#0F172A',
    shadowOpacity: 0.16,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 6 },
    elevation: 8,
  },
  floatingCardAccepted: {
    backgroundColor: '#F6FCFA',
    borderColor: COLORS.sage,
  },
  floatingCardDiscarded: {
    backgroundColor: '#E5E7EB',
    borderColor: '#D1D5DB',
  },
  floatingHintText: {
    fontSize: 11.5,
    fontFamily: FONTS.regular,
    color: COLORS.textMuted,
    lineHeight: 16,
  },
  liveBubbleTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  liveQuestionEyebrow: {
    flex: 1,
    fontSize: 10,
    fontFamily: FONTS.extraBold,
    letterSpacing: 0.7,
    color: COLORS.coral,
  },
  liveQuestionText: {
    fontSize: 15,
    fontFamily: FONTS.extraBold,
    color: COLORS.navy,
    lineHeight: 21,
  },
  answerClaimBtn: {
    backgroundColor: COLORS.butterYellow,
    borderWidth: 1,
    borderColor: COLORS.butterYellowBorder,
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 10,
  },
  answerClaimBtnText: {
    fontSize: 12,
    fontFamily: FONTS.extraBold,
    color: COLORS.accentText,
  },
  answerCancelBtn: {
    backgroundColor: COLORS.surfaceSoft,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: 10,
  },
  answerCancelBtnText: {
    fontSize: 11,
    fontFamily: FONTS.bold,
    color: COLORS.textMuted,
  },
  liveAnswerComposer: {
    gap: 5,
    marginTop: 2,
  },
  liveAnswerInputRow: {
    flexDirection: 'row',
    gap: 6,
    alignItems: 'center',
  },
  liveAnswerInput: {
    flex: 1,
    backgroundColor: COLORS.surfaceSoft,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 13,
    fontFamily: FONTS.regular,
    color: COLORS.navy,
  },
  liveAnswerSubmitBtn: {
    backgroundColor: COLORS.butterYellow,
    borderWidth: 1,
    borderColor: COLORS.butterYellowBorder,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 10,
  },
  liveAnswerSubmitText: {
    fontSize: 12,
    fontFamily: FONTS.extraBold,
    color: COLORS.accentText,
  },
  liveAnswerEyebrow: {
    flex: 1,
    fontSize: 10,
    fontFamily: FONTS.extraBold,
    letterSpacing: 0.7,
    color: COLORS.sage,
  },
  voteTimerPill: {
    backgroundColor: COLORS.navy,
    paddingHorizontal: 10,
    paddingVertical: 3.5,
    borderRadius: 999,
  },
  voteTimerText: {
    fontSize: 11.5,
    fontFamily: FONTS.extraBold,
    color: COLORS.cream,
    fontVariant: ['tabular-nums'],
  },
  dismissBubbleBtn: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    backgroundColor: COLORS.surfaceSoft,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  dismissBubbleText: {
    fontSize: 11,
    fontFamily: FONTS.extraBold,
    color: COLORS.navy,
  },
  liveAnswerQuestionRef: {
    fontSize: 11.5,
    fontFamily: FONTS.semiBold,
    color: COLORS.textMuted,
  },
  liveAnswerText: {
    fontSize: 15,
    fontFamily: FONTS.extraBold,
    color: COLORS.navy,
    lineHeight: 21,
  },
  voteActionRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 2,
  },
  voteChoiceBtn: {
    flex: 1,
    backgroundColor: COLORS.surfaceSoft,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingVertical: 8.5,
    borderRadius: 10,
    alignItems: 'center',
  },
  voteChoiceUpActive: {
    backgroundColor: COLORS.sage,
    borderColor: COLORS.sage,
  },
  voteChoiceDownActive: {
    backgroundColor: COLORS.danger,
    borderColor: COLORS.danger,
  },
  voteChoiceText: {
    fontSize: 12,
    fontFamily: FONTS.extraBold,
    color: COLORS.navy,
  },
  voteChoiceTextActive: {
    color: COLORS.surface,
  },
  resolutionBanner: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.sageSoft,
    borderRadius: 10,
    paddingHorizontal: 11,
    paddingVertical: 7,
    marginTop: 2,
  },
  resolutionBannerDiscarded: {
    backgroundColor: '#D1D5DB',
  },
  resolutionText: {
    flex: 1,
    fontSize: 12,
    fontFamily: FONTS.extraBold,
    color: COLORS.sage,
  },
  resolutionTextDiscarded: {
    color: '#4B5563',
  },
  resolutionTally: {
    fontSize: 11.5,
    fontFamily: FONTS.bold,
    color: COLORS.navy,
    fontVariant: ['tabular-nums'],
  },
  gridStageCenter: {
    flex: 1,
    alignItems: 'center',
  },
  gridFrame: {
    flex: 1,
  },
  syncBanner: {
    backgroundColor: COLORS.butterYellowSoft,
    borderWidth: 1,
    borderColor: COLORS.butterYellowBorder,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 6,
    marginBottom: 6,
  },
  syncBannerText: {
    fontSize: 11,
    fontFamily: FONTS.bold,
    color: COLORS.maroon,
    textAlign: 'center',
  },
  gridPageContent: {
    gap: 6,
    paddingVertical: 2,
    paddingBottom: 84,
  },
  gridRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: 6,
  },
  gridTileWrap: {
    flexShrink: 0,
  },
  chatHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 8,
  },
  segmentedBar: {
    flex: 1,
    flexDirection: 'row',
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    padding: 3,
    gap: 4,
  },
  segmentTab: {
    flex: 1,
    paddingVertical: 7,
    paddingHorizontal: 6,
    borderRadius: 7,
    alignItems: 'center',
  },
  segmentTabActive: {
    backgroundColor: COLORS.butterYellow,
  },
  segmentTabArchiveActive: {
    backgroundColor: COLORS.butterYellow,
  },
  segmentTabText: {
    fontSize: 11,
    fontFamily: FONTS.bold,
    color: COLORS.textMuted,
  },
  segmentTabTextActive: {
    color: COLORS.accentText,
  },
  backToGridBtn: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 10,
    paddingVertical: 9,
    borderRadius: 10,
  },
  backToGridText: {
    fontSize: 11,
    fontFamily: FONTS.extraBold,
    color: COLORS.navy,
  },
  listContent: {
    gap: 9,
    paddingBottom: 10,
  },
  msgCard: {
    gap: 8,
    padding: 13,
  },
  verifiedCard: {
    borderColor: COLORS.sage,
    backgroundColor: '#FAFDFC',
  },
  discardedCard: {
    backgroundColor: '#E5E7EB',
    borderColor: '#D1D5DB',
  },
  discardedMutedText: {
    color: '#6B7280',
  },
  discardedBadge: {
    backgroundColor: '#D1D5DB',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 999,
  },
  discardedBadgeText: {
    fontSize: 10,
    fontFamily: FONTS.extraBold,
    color: '#4B5563',
  },
  answeredBadge: {
    backgroundColor: COLORS.babyPink,
    borderWidth: 1,
    borderColor: COLORS.babyPinkBorder,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 999,
  },
  answeredBadgeText: {
    fontSize: 10,
    fontFamily: FONTS.extraBold,
    color: COLORS.maroon,
  },
  answeringPill: {
    backgroundColor: COLORS.butterYellowSoft,
    borderWidth: 1,
    borderColor: COLORS.butterYellowBorder,
    paddingHorizontal: 8,
    paddingVertical: 2.5,
    borderRadius: 999,
  },
  answeringPillText: {
    fontSize: 10,
    fontFamily: FONTS.bold,
    color: COLORS.maroon,
  },
  msgFooterActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  disabledBtn: {
    opacity: 0.6,
  },
  answerLockNoticeBanner: {
    backgroundColor: COLORS.maroon,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginBottom: 8,
    zIndex: 25,
  },
  answerLockNoticeText: {
    fontSize: 12,
    fontFamily: FONTS.bold,
    color: COLORS.butterYellow,
    textAlign: 'center',
  },
  answerBoxInCard: {
    backgroundColor: COLORS.surfaceSoft,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
    gap: 3,
  },
  answerBoxDiscarded: {
    backgroundColor: '#D1D5DB',
    borderColor: '#9CA3AF',
  },
  answerAuthorText: {
    fontSize: 11,
    fontFamily: FONTS.extraBold,
    color: COLORS.sage,
  },
  answerBodyText: {
    fontSize: 13,
    fontFamily: FONTS.regular,
    color: COLORS.navy,
    lineHeight: 18,
  },
  discardedTally: {
    fontSize: 11,
    fontFamily: FONTS.bold,
    color: '#6B7280',
    fontVariant: ['tabular-nums'],
  },
  msgHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  msgMetaLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
    flex: 1,
  },
  senderText: {
    fontSize: 13,
    fontFamily: FONTS.extraBold,
    color: COLORS.navy,
  },
  kindBadge: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 999,
  },
  kindQuestion: {
    backgroundColor: COLORS.butterYellowSoft,
    borderWidth: 1,
    borderColor: COLORS.butterYellowBorder,
  },
  kindChat: {
    backgroundColor: COLORS.surfaceSoft,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  kindBadgeText: {
    fontSize: 10,
    fontFamily: FONTS.bold,
  },
  kindQuestionText: {
    color: COLORS.accentText,
  },
  kindChatText: {
    color: COLORS.textMuted,
  },
  verifiedBadge: {
    backgroundColor: COLORS.sageSoft,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 999,
  },
  verifiedBadgeText: {
    fontSize: 10,
    fontFamily: FONTS.extraBold,
    color: COLORS.sage,
  },
  timeText: {
    fontSize: 11,
    fontFamily: FONTS.regular,
    color: COLORS.textMuted,
  },
  msgBody: {
    fontSize: 14,
    fontFamily: FONTS.regular,
    color: COLORS.textPrimary,
    lineHeight: 20,
  },
  msgFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  verifyHint: {
    fontSize: 11,
    color: COLORS.textMuted,
    fontFamily: FONTS.medium,
  },
  voteBtn: {
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: 8,
    backgroundColor: COLORS.surfaceSoft,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  voteBtnActive: {
    backgroundColor: COLORS.butterYellow,
    borderColor: COLORS.butterYellowBorder,
  },
  voteBtnLocked: {
    backgroundColor: COLORS.surfaceSoft,
    borderColor: COLORS.border,
  },
  voteText: {
    fontSize: 12,
    fontFamily: FONTS.bold,
    color: COLORS.navy,
  },
  voteTextActive: {
    color: COLORS.accentText,
  },
  voteTextLocked: {
    color: COLORS.textMuted,
  },
  inputCard: {
    padding: 10,
    gap: 8,
    marginTop: 6,
  },
  modeRow: {
    flexDirection: 'row',
    gap: 8,
  },
  modeChip: {
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: 8,
    backgroundColor: COLORS.surfaceSoft,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  modeChipActive: {
    backgroundColor: COLORS.butterYellow,
    borderColor: COLORS.butterYellowBorder,
  },
  modeText: {
    fontSize: 12,
    fontFamily: FONTS.bold,
    color: COLORS.textPrimary,
  },
  modeTextActive: {
    color: COLORS.accentText,
  },
  sendRow: {
    flexDirection: 'row',
    gap: 8,
  },
  input: {
    flex: 1,
    backgroundColor: COLORS.surfaceSoft,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 14,
    fontFamily: FONTS.regular,
    color: COLORS.textPrimary,
  },
  inputErrorBorder: {
    borderColor: COLORS.danger,
  },
  sendBtn: {
    backgroundColor: COLORS.butterYellow,
    borderWidth: 1,
    borderColor: COLORS.butterYellowBorder,
    paddingHorizontal: 16,
    justifyContent: 'center',
    borderRadius: 10,
  },
  sendBtnText: {
    color: COLORS.accentText,
    fontFamily: FONTS.extraBold,
    fontSize: 13,
  },
  errorText: {
    fontSize: 12,
    fontFamily: FONTS.semiBold,
    color: COLORS.danger,
  },
  mixerPopoverWrap: {
    marginBottom: -2,
  },
  bottomDock: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    alignSelf: 'center',
    width: '100%',
    maxWidth: 420,
    gap: 8,
    backgroundColor: COLORS.navy,
    borderRadius: 18,
    paddingHorizontal: 8,
    paddingVertical: 7,
  },
  bottomDockDesktop: {
    maxWidth: 480,
    paddingHorizontal: 10,
  },
  dockItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 56,
    minHeight: 46,
    paddingVertical: 7,
    paddingHorizontal: 8,
    borderRadius: 12,
    backgroundColor: COLORS.navySoft,
    gap: 2,
  },
  dockItemActive: {
    backgroundColor: COLORS.butterYellow,
  },
  dockIcon: {
    fontSize: 13.5,
    fontFamily: FONTS.regular,
  },
  dockLabel: {
    fontSize: 8.5,
    fontFamily: FONTS.bold,
    color: COLORS.babyPink,
  },
  dockLabelActive: {
    color: COLORS.maroon,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(30, 41, 59, 0.55)',
    justifyContent: 'center',
    padding: 20,
  },
  modalCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 18,
    gap: 10,
  },
  modalEyebrow: {
    fontSize: 10,
    fontFamily: FONTS.extraBold,
    letterSpacing: 0.9,
    color: COLORS.coral,
  },
  modalTitle: {
    fontSize: 18,
    fontFamily: FONTS.extraBold,
    color: COLORS.navy,
  },
  modalBody: {
    fontSize: 13,
    fontFamily: FONTS.regular,
    color: COLORS.textPrimary,
    lineHeight: 19,
  },
  modalActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
    marginTop: 6,
  },
  modalCancelBtn: {
    backgroundColor: COLORS.surfaceSoft,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 10,
  },
  modalCancelText: {
    fontSize: 13,
    fontFamily: FONTS.bold,
    color: COLORS.navy,
  },
  modalConfirmBtn: {
    backgroundColor: COLORS.butterYellow,
    borderWidth: 1,
    borderColor: COLORS.butterYellowBorder,
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 10,
  },
  modalConfirmText: {
    fontSize: 13,
    fontFamily: FONTS.extraBold,
    color: COLORS.accentText,
  },
});
