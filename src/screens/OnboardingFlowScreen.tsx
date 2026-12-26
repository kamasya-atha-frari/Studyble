import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Easing,
  Image,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleProp,
  StyleSheet,
  Text,
  TextInput,
  TouchableWithoutFeedback,
  View,
  ViewStyle,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { validateUsernameFormat } from '../services/usernameRegistry';
import { ACADEMIC_MAJOR_OPTIONS } from '../storage/storage';
import { COLORS, FONTS } from '../theme/tokens';
import {
  ONBOARDING_MAX_WIDTH,
  useResponsiveLayout,
  webPointerStyle,
} from '../utils/responsive';

const MASCOT_IMAGE = require('../../assets/pomodoro-alarm.png');

export type OnboardingStep =
  | 'welcome'
  | 'signin'
  | 'intro'
  | 'major'
  | 'courses'
  | 'interests'
  | 'ready';

export interface OnboardingPayload {
  studentName: string;
  jurusan: string;
  courses: string[];
  interests: string[];
}

export interface UsernameActionResult {
  ok: boolean;
  error?: string;
  alreadyTaken?: boolean;
}

interface OnboardingFlowScreenProps {
  initialStep?: OnboardingStep;
  initialUsername?: string;
  isSplashVisible?: boolean;
  onCheckNewUsername: (username: string) => Promise<UsernameActionResult>;
  onSignInExistingUser: (username: string) => Promise<UsernameActionResult>;
  onCompleteNewUserSetup: (
    payload: OnboardingPayload
  ) => Promise<UsernameActionResult>;
}

type IoniconsName = React.ComponentProps<typeof Ionicons>['name'];

const MAJOR_OPTIONS: ReadonlyArray<string> = ACADEMIC_MAJOR_OPTIONS;

const MAJOR_ICONS: Record<string, IoniconsName> = {
  'Information Systems Management': 'hardware-chip-outline',
  'Computer Science': 'code-slash-outline',
  Economics: 'trending-up-outline',
  Business: 'briefcase-outline',
  Psychology: 'heart-outline',
  Mathematics: 'calculator-outline',
  Statistics: 'stats-chart-outline',
  'Visual Communication Design': 'color-palette-outline',
};

const COURSES_BY_MAJOR: Record<string, ReadonlyArray<string>> = {
  'Information Systems Management': [
    'Management',
    'Statistics',
    'Database Systems',
    'Programming',
    'Business Analysis',
    'Economics',
    'Mathematics',
  ],
  'Computer Science': [
    'Programming',
    'Database Systems',
    'Data Structures & Algorithms',
    'Mathematics',
    'Statistics',
    'Computer Networks',
    'Operating Systems',
  ],
  Economics: [
    'Microeconomics',
    'Macroeconomics',
    'Econometrics',
    'Statistics',
    'Mathematics',
    'Public Finance',
    'International Economics',
  ],
  Business: [
    'Management',
    'Marketing',
    'Entrepreneurship',
    'Accounting',
    'Corporate Finance',
    'Business Analysis',
    'Statistics',
  ],
  Psychology: [
    'Cognitive Psychology',
    'Statistics',
    'Research Methods',
    'Educational Psychology',
    'Management',
    'Social Psychology',
  ],
  Mathematics: [
    'Calculus',
    'Linear Algebra',
    'Discrete Mathematics',
    'Differential Equations',
    'Real Analysis',
    'Probability',
    'Programming',
  ],
  Statistics: [
    'Probability Theory',
    'Regression Analysis',
    'Applied Statistics',
    'Statistical Inference',
    'Data Analysis',
    'Linear Algebra',
    'Programming',
  ],
  'Visual Communication Design': [
    'UI/UX Design',
    'Typography',
    'Branding',
    'Management',
    'Digital Illustration',
    'Art History',
  ],
};

const CORE_COURSES: ReadonlyArray<string> = [
  'Economics',
  'Management',
  'Mathematics',
  'Statistics',
  'Database Systems',
  'Programming',
];

const INTEREST_OPTIONS: ReadonlyArray<string> = [
  'Art',
  'Food & Drink',
  'Sports & Gym',
  'Social Impact',
  'Reading',
  'Music',
  'UI Design',
  'Study Habits',
  'Coding',
  'Photography',
];

const INTEREST_ICONS: Record<string, IoniconsName> = {
  Art: 'color-palette-outline',
  'Food & Drink': 'cafe-outline',
  'Sports & Gym': 'fitness-outline',
  'Social Impact': 'people-outline',
  Reading: 'book-outline',
  Music: 'musical-notes-outline',
  'UI Design': 'layers-outline',
  'Study Habits': 'timer-outline',
  Coding: 'code-slash-outline',
  Photography: 'camera-outline',
};

function getCourseIcon(course: string): IoniconsName {
  const lower = course.toLowerCase();
  if (lower.includes('stat') || lower.includes('probab') || lower.includes('regress') || lower.includes('analy')) {
    return 'stats-chart-outline';
  }
  if (lower.includes('math') || lower.includes('calc') || lower.includes('algebra') || lower.includes('equat')) {
    return 'calculator-outline';
  }
  if (lower.includes('program') || lower.includes('algorithm') || lower.includes('cod')) {
    return 'code-slash-outline';
  }
  if (lower.includes('database') || lower.includes('data')) {
    return 'server-outline';
  }
  if (lower.includes('account')) {
    return 'receipt-outline';
  }
  if (lower.includes('financ')) {
    return 'wallet-outline';
  }
  if (lower.includes('econ')) {
    return 'trending-up-outline';
  }
  if (lower.includes('entrepreneur')) {
    return 'rocket-outline';
  }
  if (lower.includes('market') || lower.includes('brand')) {
    return 'megaphone-outline';
  }
  if (lower.includes('management')) {
    return 'people-outline';
  }
  if (lower.includes('psych')) {
    return 'heart-outline';
  }
  if (lower.includes('design') || lower.includes('typo') || lower.includes('art') || lower.includes('illustra')) {
    return 'color-palette-outline';
  }
  if (lower.includes('network') || lower.includes('operating')) {
    return 'hardware-chip-outline';
  }
  return 'school-outline';
}

function DismissKeyboardContainer({
  children,
  style,
}: {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  if (Platform.OS === 'web') {
    return <View style={style}>{children}</View>;
  }
  return (
    <TouchableWithoutFeedback onPress={Keyboard.dismiss} accessible={false}>
      <View style={style}>{children}</View>
    </TouchableWithoutFeedback>
  );
}

/**
 * Lightweight typewriter hook supporting single messages or multi-phase sequences.
 */
function useTypewriterSequence(
  messages: ReadonlyArray<string>,
  activeKey: string,
  charDelayMs = 26,
  pauseBetweenMs = 680
): { text: string; isComplete: boolean; phaseIndex: number } {
  const [phaseIndex, setPhaseIndex] = useState<number>(0);
  const [displayed, setDisplayed] = useState<string>('');
  const [isComplete, setIsComplete] = useState<boolean>(false);

  const messagesSig = messages.join('\u0000');

  useEffect(() => {
    let cancelled = false;
    let timerId: ReturnType<typeof setTimeout> | null = null;
    const list = messagesSig.split('\u0000').filter((s) => s.length > 0);
    if (list.length === 0) {
      setDisplayed('');
      setIsComplete(true);
      return undefined;
    }

    setPhaseIndex(0);
    setDisplayed('');
    setIsComplete(false);

    let pIdx = 0;
    let cIdx = 0;

    const tick = () => {
      if (cancelled) return;
      const current = list[pIdx] ?? '';
      if (cIdx < current.length) {
        cIdx += 1;
        setDisplayed(current.slice(0, cIdx));
        timerId = setTimeout(tick, charDelayMs);
        return;
      }

      if (pIdx + 1 < list.length) {
        timerId = setTimeout(() => {
          if (cancelled) return;
          pIdx += 1;
          cIdx = 0;
          setPhaseIndex(pIdx);
          setDisplayed('');
          tick();
        }, pauseBetweenMs);
        return;
      }

      setIsComplete(true);
    };

    timerId = setTimeout(tick, 110);

    return () => {
      cancelled = true;
      if (timerId) clearTimeout(timerId);
    };
  }, [messagesSig, activeKey, charDelayMs, pauseBetweenMs]);

  return { text: displayed, isComplete, phaseIndex };
}

export function OnboardingFlowScreen({
  initialStep = 'welcome',
  initialUsername = '',
  isSplashVisible = false,
  onCheckNewUsername,
  onSignInExistingUser,
  onCompleteNewUserSetup,
}: OnboardingFlowScreenProps) {
  const { isDesktopWeb } = useResponsiveLayout();
  const [step, setStep] = useState<OnboardingStep>(initialStep);

  // Username & submission state
  const [username, setUsername] = useState<string>(initialUsername.trim());
  const [usernameError, setUsernameError] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  // Academic onboarding selections (01/03 Major, 02/03 Courses, 03/03 Interests)
  const [selectedMajor, setSelectedMajor] = useState<string>('');
  const [selectedCourses, setSelectedCourses] = useState<string[]>([]);
  const [customCourse, setCustomCourse] = useState<string>('');

  const [selectedInterests, setSelectedInterests] = useState<string[]>([]);
  const [customInterest, setCustomInterest] = useState<string>('');

  // Mascot animations
  const mascotFloatAnim = useRef(new Animated.Value(0)).current;
  const mascotPopAnim = useRef(new Animated.Value(1)).current;
  const progressAnim = useRef(new Animated.Value(1 / 3)).current;

  useEffect(() => {
    setStep(initialStep);
  }, [initialStep]);

  useEffect(() => {
    const trimmed = initialUsername.trim();
    setUsername(trimmed);
    setUsernameError('');
  }, [initialUsername]);

  // Gentle floating bob for hero mascot views (Welcome, Intro, Ready, Sign In)
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(mascotFloatAnim, {
          toValue: -7,
          duration: 1350,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(mascotFloatAnim, {
          toValue: 0,
          duration: 1350,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [mascotFloatAnim]);

  // Subtle mascot pop on every step transition
  useEffect(() => {
    mascotPopAnim.setValue(0.86);
    Animated.spring(mascotPopAnim, {
      toValue: 1,
      friction: 5,
      tension: 135,
      useNativeDriver: true,
    }).start();
  }, [step, mascotPopAnim]);

  // Smooth Rich Maroon progress bar animation for 01/03, 02/03, 03/03
  const questionnaireStepIndex =
    step === 'major' ? 1 : step === 'courses' ? 2 : step === 'interests' ? 3 : 0;

  useEffect(() => {
    if (questionnaireStepIndex === 0) return;
    Animated.timing(progressAnim, {
      toValue: questionnaireStepIndex / 3,
      duration: 320,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    }).start();
  }, [questionnaireStepIndex, progressAnim]);

  // Typewriter sequences per screen
  const welcomeTagline = useTypewriterSequence(
    !isSplashVisible ? ['Study together. Help peers. Stay focused.'] : [],
    step === 'welcome' && !isSplashVisible ? 'welcome-active' : 'inactive-welcome',
    28
  );

  const introSpeech = useTypewriterSequence(
    ['Hi there!', 'Just 3 quick questions before we set up your study rooms!'],
    step === 'intro' ? 'intro' : 'inactive-intro',
    26,
    650
  );

  const stepPromptText =
    step === 'major'
      ? "What's your major?"
      : step === 'courses'
      ? 'Which courses are you taking?'
      : step === 'interests'
      ? 'What are your interests?'
      : '';

  const stepSpeech = useTypewriterSequence(
    [stepPromptText],
    `step-${step}`,
    24
  );

  const readySpeech = useTypewriterSequence(
    [
      "Finally, you're here! I saved you a comfy study spot. Ready to study together?",
    ],
    step === 'ready' ? 'ready' : 'inactive-ready',
    22
  );

  const signInSpeech = useTypewriterSequence(
    ['Welcome back! Enter your username to jump right into your study rooms.'],
    step === 'signin' ? 'signin' : 'inactive-signin',
    22
  );

  const availableCourses = useMemo(() => {
    const majorCourses = selectedMajor
      ? COURSES_BY_MAJOR[selectedMajor] ?? CORE_COURSES
      : CORE_COURSES;
    return Array.from(
      new Set([...majorCourses, ...CORE_COURSES, ...selectedCourses])
    );
  }, [selectedMajor, selectedCourses]);

  const availableInterests = useMemo(
    () => Array.from(new Set([...INTEREST_OPTIONS, ...selectedInterests])),
    [selectedInterests]
  );

  const handleStartNewUserFlow = () => {
    setUsername('');
    setUsernameError('');
    setSelectedMajor('');
    setSelectedCourses([]);
    setCustomCourse('');
    setSelectedInterests([]);
    setCustomInterest('');
    setStep('intro');
  };

  const handleOpenSignIn = () => {
    setUsernameError('');
    setStep('signin');
  };

  const handleSubmitSignIn = async () => {
    if (isSubmitting) return;
    const clean = username.trim();
    const formatError = validateUsernameFormat(clean);
    if (formatError) {
      setUsernameError(formatError);
      return;
    }

    setUsernameError('');
    setIsSubmitting(true);
    try {
      const result = await onSignInExistingUser(clean);
      if (!result.ok) {
        setUsernameError(
          result.error ||
            'Username not found. Tap back and choose GET STARTED to create a new account.'
        );
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const toggleCourse = (course: string) => {
    setSelectedCourses((prev) =>
      prev.includes(course)
        ? prev.filter((item) => item !== course)
        : [...prev, course]
    );
  };

  const handleAddCustomCourse = () => {
    const clean = customCourse.trim();
    if (!clean) return;
    if (
      !selectedCourses.some((c) => c.toLowerCase() === clean.toLowerCase())
    ) {
      setSelectedCourses((prev) => [...prev, clean]);
    }
    setCustomCourse('');
  };

  const toggleInterest = (interest: string) => {
    setSelectedInterests((prev) =>
      prev.includes(interest)
        ? prev.filter((item) => item !== interest)
        : [...prev, interest]
    );
  };

  const handleAddCustomInterest = () => {
    const clean = customInterest.trim();
    if (!clean) return;
    if (
      !selectedInterests.some((i) => i.toLowerCase() === clean.toLowerCase())
    ) {
      setSelectedInterests((prev) => [...prev, clean]);
    }
    setCustomInterest('');
  };

  const handleFinishReadySetup = async () => {
    if (isSubmitting) return;
    const cleanName = username.trim();
    const formatError = validateUsernameFormat(cleanName);
    if (formatError) {
      setUsernameError(formatError);
      return;
    }

    setUsernameError('');
    setIsSubmitting(true);
    try {
      // Verify username availability cleanly before committing full setup
      const checkRes = await onCheckNewUsername(cleanName);
      if (!checkRes.ok) {
        setUsernameError(
          checkRes.error ||
            'Username is already taken. Please choose another username.'
        );
        return;
      }

      const result = await onCompleteNewUserSetup({
        studentName: cleanName,
        jurusan: selectedMajor.trim() || MAJOR_OPTIONS[0],
        courses: selectedCourses,
        interests: selectedInterests,
      });

      if (!result.ok) {
        setUsernameError(
          result.error ||
            (result.alreadyTaken
              ? 'Username is already taken. Please choose another username.'
              : 'Could not save your profile. Please try again.')
        );
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  // =========================================================================
  // SCREEN 1: WELCOME SCREEN (Warm Cream #FFFDF7, Mascot, Typewriter Tagline)
  // =========================================================================
  if (step === 'welcome') {
    return (
      <SafeAreaView style={styles.safeArea}>
        <View
          style={[
            styles.screenWrap,
            isDesktopWeb && styles.desktopCenterWrap,
          ]}
        >
          <View style={styles.welcomeCenter}>
            <View style={styles.welcomeMascotCircle}>
              <Animated.Image
                source={MASCOT_IMAGE}
                resizeMode="contain"
                style={[
                  styles.heroMascot,
                  {
                    transform: [
                      { translateY: mascotFloatAnim },
                      { scale: mascotPopAnim },
                    ],
                  },
                ]}
              />
            </View>

            <Text style={styles.welcomeWordmark}>studyble</Text>

            <View style={styles.taglineSlot}>
              <Text style={styles.welcomeTagline}>
                {welcomeTagline.text}
                {!welcomeTagline.isComplete ? (
                  <Text style={styles.typeCursor}>|</Text>
                ) : null}
              </Text>
            </View>
          </View>

          <View style={styles.welcomeFooter}>
            <Pressable
              style={({ pressed }) => [
                styles.primaryMaroonBtn,
                webPointerStyle,
                pressed && styles.btnPressed,
              ]}
              onPress={handleStartNewUserFlow}
              accessibilityRole="button"
              accessibilityLabel="Get Started"
            >
              <Text style={styles.primaryMaroonBtnText}>GET STARTED</Text>
            </Pressable>

            <Pressable
              style={({ pressed }) => [
                styles.secondaryOutlineBtn,
                webPointerStyle,
                pressed && styles.btnPressed,
              ]}
              onPress={handleOpenSignIn}
              accessibilityRole="button"
              accessibilityLabel="I already have an account"
            >
              <Text style={styles.secondaryOutlineBtnText}>
                I ALREADY HAVE AN ACCOUNT
              </Text>
            </Pressable>
          </View>
        </View>
      </SafeAreaView>
    );
  }

  // =========================================================================
  // SCREEN 1B: RETURNING USER SIGN-IN SCREEN
  // =========================================================================
  if (step === 'signin') {
    const canSignIn = username.trim().length > 0 && !isSubmitting;
    return (
      <SafeAreaView style={styles.safeArea}>
        <KeyboardAvoidingView
          style={styles.flex}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          <View
            style={[
              styles.topNavBar,
              isDesktopWeb && styles.desktopCenterWrap,
            ]}
          >
            <Pressable
              style={[styles.backIconBtn, webPointerStyle]}
              onPress={() => {
                setUsernameError('');
                setStep('welcome');
              }}
              hitSlop={10}
              accessibilityRole="button"
              accessibilityLabel="Back to Welcome"
            >
              <Ionicons name="arrow-back" size={22} color="#5A1120" />
            </Pressable>
            <Text style={styles.topNavTitle}>Sign In</Text>
            <View style={styles.topNavSpacer} />
          </View>

          <ScrollView
            contentContainerStyle={styles.centerScrollContent}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            <DismissKeyboardContainer
              style={[
                styles.speechCenterBlock,
                isDesktopWeb && styles.desktopCenterWrap,
              ]}
            >
              {/* Speech Bubble Above Mascot */}
              <View style={styles.speechBubbleWrap}>
                <View style={styles.speechBubble}>
                  <Text style={styles.speechBubbleText}>
                    {signInSpeech.text}
                    {!signInSpeech.isComplete ? (
                      <Text style={styles.typeCursor}>|</Text>
                    ) : null}
                  </Text>
                </View>
                <View style={styles.speechTailDown} />
              </View>

              <View style={styles.readyMascotCircle}>
                <Animated.Image
                  source={MASCOT_IMAGE}
                  resizeMode="contain"
                  style={[
                    styles.mediumMascot,
                    {
                      transform: [
                        { translateY: mascotFloatAnim },
                        { scale: mascotPopAnim },
                      ],
                    },
                  ]}
                />
              </View>

              <View style={styles.usernameCard}>
                <Text style={styles.fieldLabel}>USERNAME</Text>
                <TextInput
                  style={[
                    styles.input,
                    usernameError ? styles.inputError : null,
                  ]}
                  value={username}
                  onChangeText={(text) => {
                    setUsername(text);
                    if (usernameError) setUsernameError('');
                  }}
                  placeholder="Enter your username"
                  placeholderTextColor={COLORS.textMuted}
                  autoCapitalize="none"
                  autoCorrect={false}
                  editable={!isSubmitting}
                  returnKeyType="done"
                  onSubmitEditing={() => void handleSubmitSignIn()}
                  accessibilityLabel="Username"
                />
                {usernameError ? (
                  <Text style={styles.errorText}>{usernameError}</Text>
                ) : null}
              </View>
            </DismissKeyboardContainer>
          </ScrollView>

          <View style={styles.stickyFooterOuter}>
            <View
              style={[
                styles.stickyFooterInner,
                isDesktopWeb && styles.desktopCenterWrap,
              ]}
            >
              <Pressable
                style={({ pressed }) => [
                  styles.primaryMaroonBtn,
                  !canSignIn && styles.primaryMaroonBtnDisabled,
                  webPointerStyle,
                  pressed && canSignIn && styles.btnPressed,
                ]}
                onPress={() => void handleSubmitSignIn()}
                disabled={!canSignIn}
                accessibilityRole="button"
                accessibilityLabel="Sign In"
              >
                {isSubmitting ? (
                  <View style={styles.btnLoadingRow}>
                    <ActivityIndicator size="small" color="#FFFDF7" />
                    <Text style={styles.primaryMaroonBtnText}>SIGNING IN...</Text>
                  </View>
                ) : (
                  <Text
                    style={[
                      styles.primaryMaroonBtnText,
                      !canSignIn && styles.primaryMaroonBtnTextDisabled,
                    ]}
                  >
                    SIGN IN
                  </Text>
                )}
              </Pressable>
            </View>
          </View>
        </KeyboardAvoidingView>
      </SafeAreaView>
    );
  }

  // =========================================================================
  // SCREEN 2: MASCOT SPEECH-BUBBLE INTRO ("Hi there!" -> "Just 3 quick...")
  // =========================================================================
  if (step === 'intro') {
    return (
      <SafeAreaView style={styles.safeArea}>
        <View
          style={[
            styles.screenWrap,
            isDesktopWeb && styles.desktopCenterWrap,
          ]}
        >
          <View style={styles.topNavBarCompact}>
            <Pressable
              style={[styles.backIconBtn, webPointerStyle]}
              onPress={() => setStep('welcome')}
              hitSlop={10}
              accessibilityRole="button"
              accessibilityLabel="Back to Welcome"
            >
              <Ionicons name="arrow-back" size={22} color="#5A1120" />
            </Pressable>
          </View>

          <View style={styles.introCenter}>
            <View style={styles.speechBubbleWrap}>
              <View style={styles.speechBubble}>
                {introSpeech.phaseIndex === 1 ? (
                  <Text style={styles.speechGreetingBadge}>Hi there!</Text>
                ) : null}
                <Text style={styles.speechBubbleText}>
                  {introSpeech.text}
                  {!introSpeech.isComplete ? (
                    <Text style={styles.typeCursor}>|</Text>
                  ) : null}
                </Text>
              </View>
              <View style={styles.speechTailDown} />
            </View>

            <View style={styles.introMascotCircle}>
              <Animated.Image
                source={MASCOT_IMAGE}
                resizeMode="contain"
                style={[
                  styles.heroMascot,
                  {
                    transform: [
                      { translateY: mascotFloatAnim },
                      { scale: mascotPopAnim },
                    ],
                  },
                ]}
              />
            </View>
          </View>

          <View style={styles.welcomeFooter}>
            <Pressable
              style={({ pressed }) => [
                styles.primaryMaroonBtn,
                webPointerStyle,
                pressed && styles.btnPressed,
              ]}
              onPress={() => setStep('major')}
              accessibilityRole="button"
              accessibilityLabel="Continue"
            >
              <Text style={styles.primaryMaroonBtnText}>CONTINUE</Text>
            </Pressable>
          </View>
        </View>
      </SafeAreaView>
    );
  }

  // =========================================================================
  // SCREENS 3A–3C: STEP-BY-STEP PROGRESS ONBOARDING (01/03, 02/03, 03/03)
  // =========================================================================
  if (step === 'major' || step === 'courses' || step === 'interests') {
    const stepCounterLabel =
      step === 'major' ? '01/03' : step === 'courses' ? '02/03' : '03/03';

    const canContinue =
      step === 'major'
        ? selectedMajor.trim().length > 0
        : step === 'courses'
        ? selectedCourses.length > 0
        : selectedInterests.length > 0;

    const handleStepBack = () => {
      if (step === 'major') {
        setStep('intro');
      } else if (step === 'courses') {
        setStep('major');
      } else {
        setStep('courses');
      }
    };

    const handleStepContinue = () => {
      if (!canContinue) return;
      if (step === 'major') {
        setStep('courses');
      } else if (step === 'courses') {
        setStep('interests');
      } else {
        setUsernameError('');
        setStep('ready');
      }
    };

    const progressWidthInterpolated = progressAnim.interpolate({
      inputRange: [0, 1],
      outputRange: ['0%', '100%'],
    });

    return (
      <SafeAreaView style={styles.safeArea}>
        <KeyboardAvoidingView
          style={styles.flex}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          {/* Top Progress Bar Row */}
          <View
            style={[
              styles.progressHeader,
              isDesktopWeb && styles.desktopCenterWrap,
            ]}
          >
            <Pressable
              style={[styles.backIconBtn, webPointerStyle]}
              onPress={handleStepBack}
              hitSlop={10}
              accessibilityRole="button"
              accessibilityLabel="Go back"
            >
              <Ionicons name="arrow-back" size={22} color="#5A1120" />
            </Pressable>

            <View style={styles.progressTrack}>
              <Animated.View
                style={[
                  styles.progressFill,
                  { width: progressWidthInterpolated },
                ]}
              />
            </View>

            <Text style={styles.stepCounterText}>{stepCounterLabel}</Text>
          </View>

          <ScrollView
            style={styles.flex}
            contentContainerStyle={styles.stepScrollContent}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            <DismissKeyboardContainer
              style={[
                styles.stepInnerWrap,
                isDesktopWeb && styles.desktopCenterWrap,
              ]}
            >
              {/* Small Mascot Top-Left + Rounded Speech Bubble Prompt */}
              <View style={styles.mascotPromptRow}>
                <Animated.View
                  style={[
                    styles.smallMascotWrap,
                    { transform: [{ scale: mascotPopAnim }] },
                  ]}
                >
                  <Image
                    source={MASCOT_IMAGE}
                    resizeMode="contain"
                    style={styles.smallMascot}
                  />
                </Animated.View>

                <View style={styles.inlineBubbleWrap}>
                  <View style={styles.speechTailLeft} />
                  <View style={styles.inlineSpeechBubble}>
                    <Text style={styles.inlineSpeechText}>
                      {stepSpeech.text}
                      {!stepSpeech.isComplete ? (
                        <Text style={styles.typeCursor}>|</Text>
                      ) : null}
                    </Text>
                  </View>
                </View>
              </View>

              {/* STEP 01/03: MAJOR */}
              {step === 'major' ? (
                <View style={styles.optionsList}>
                  {MAJOR_OPTIONS.map((major) => {
                    const selected = selectedMajor === major;
                    const iconName =
                      MAJOR_ICONS[major] ?? 'school-outline';
                    return (
                      <Pressable
                        key={major}
                        style={({ pressed }) => [
                          styles.optionCard,
                          selected && styles.optionCardSelected,
                          webPointerStyle,
                          pressed && styles.optionCardPressed,
                        ]}
                        onPress={() => setSelectedMajor(major)}
                        accessibilityRole="radio"
                        accessibilityState={{ selected }}
                        accessibilityLabel={major}
                      >
                        <View
                          style={[
                            styles.optionIconBox,
                            selected && styles.optionIconBoxSelected,
                          ]}
                        >
                          <Ionicons
                            name={iconName}
                            size={20}
                            color={selected ? '#FFFDF7' : '#5A1120'}
                          />
                        </View>
                        <Text
                          style={[
                            styles.optionCardText,
                            selected && styles.optionCardTextSelected,
                          ]}
                        >
                          {major}
                        </Text>
                        <View
                          style={[
                            styles.checkCircle,
                            selected && styles.checkCircleSelected,
                          ]}
                        >
                          {selected ? (
                            <Ionicons
                              name="checkmark"
                              size={14}
                              color="#FFFDF7"
                            />
                          ) : null}
                        </View>
                      </Pressable>
                    );
                  })}
                </View>
              ) : null}

              {/* STEP 02/03: COURSES */}
              {step === 'courses' ? (
                <View style={styles.multiSection}>
                  <View style={styles.multiMetaRow}>
                    <Text style={styles.multiHintText}>
                      Pick 1 or more courses for {selectedMajor || 'your major'}
                    </Text>
                    <View style={styles.countPill}>
                      <Text style={styles.countPillText}>
                        {selectedCourses.length} selected
                      </Text>
                    </View>
                  </View>

                  <View style={styles.multiCardsGrid}>
                    {availableCourses.map((course) => {
                      const selected = selectedCourses.includes(course);
                      const iconName = getCourseIcon(course);
                      return (
                        <Pressable
                          key={course}
                          style={({ pressed }) => [
                            styles.multiOptionCard,
                            selected && styles.optionCardSelected,
                            webPointerStyle,
                            pressed && styles.optionCardPressed,
                          ]}
                          onPress={() => toggleCourse(course)}
                          accessibilityRole="checkbox"
                          accessibilityState={{ checked: selected }}
                          accessibilityLabel={course}
                        >
                          <View style={styles.multiCardTopRow}>
                            <View
                              style={[
                                styles.optionIconBoxSmall,
                                selected && styles.optionIconBoxSelected,
                              ]}
                            >
                              <Ionicons
                                name={iconName}
                                size={17}
                                color={selected ? '#FFFDF7' : '#5A1120'}
                              />
                            </View>
                            <View
                              style={[
                                styles.checkCircleSmall,
                                selected && styles.checkCircleSelected,
                              ]}
                            >
                              {selected ? (
                                <Ionicons
                                  name="checkmark"
                                  size={12}
                                  color="#FFFDF7"
                                />
                              ) : null}
                            </View>
                          </View>
                          <Text
                            style={[
                              styles.multiCardText,
                              selected && styles.optionCardTextSelected,
                            ]}
                            numberOfLines={2}
                          >
                            {course}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>

                  <View style={styles.customInputRow}>
                    <TextInput
                      style={[styles.input, styles.customInput]}
                      value={customCourse}
                      onChangeText={setCustomCourse}
                      placeholder="Add another course..."
                      placeholderTextColor={COLORS.textMuted}
                      returnKeyType="done"
                      onSubmitEditing={handleAddCustomCourse}
                    />
                    <Pressable
                      style={[styles.addBtn, webPointerStyle]}
                      onPress={handleAddCustomCourse}
                      accessibilityRole="button"
                      accessibilityLabel="Add custom course"
                    >
                      <Text style={styles.addBtnText}>+ Add</Text>
                    </Pressable>
                  </View>
                </View>
              ) : null}

              {/* STEP 03/03: INTERESTS */}
              {step === 'interests' ? (
                <View style={styles.multiSection}>
                  <View style={styles.multiMetaRow}>
                    <Text style={styles.multiHintText}>
                      Pick 1 or more topics you enjoy
                    </Text>
                    <View style={styles.countPill}>
                      <Text style={styles.countPillText}>
                        {selectedInterests.length} selected
                      </Text>
                    </View>
                  </View>

                  <View style={styles.multiCardsGrid}>
                    {availableInterests.map((interest) => {
                      const selected = selectedInterests.includes(interest);
                      const iconName =
                        INTEREST_ICONS[interest] ?? 'sparkles-outline';
                      return (
                        <Pressable
                          key={interest}
                          style={({ pressed }) => [
                            styles.multiOptionCard,
                            selected && styles.optionCardSelected,
                            webPointerStyle,
                            pressed && styles.optionCardPressed,
                          ]}
                          onPress={() => toggleInterest(interest)}
                          accessibilityRole="checkbox"
                          accessibilityState={{ checked: selected }}
                          accessibilityLabel={interest}
                        >
                          <View style={styles.multiCardTopRow}>
                            <View
                              style={[
                                styles.optionIconBoxSmall,
                                selected && styles.optionIconBoxSelected,
                              ]}
                            >
                              <Ionicons
                                name={iconName}
                                size={17}
                                color={selected ? '#FFFDF7' : '#5A1120'}
                              />
                            </View>
                            <View
                              style={[
                                styles.checkCircleSmall,
                                selected && styles.checkCircleSelected,
                              ]}
                            >
                              {selected ? (
                                <Ionicons
                                  name="checkmark"
                                  size={12}
                                  color="#FFFDF7"
                                />
                              ) : null}
                            </View>
                          </View>
                          <Text
                            style={[
                              styles.multiCardText,
                              selected && styles.optionCardTextSelected,
                            ]}
                            numberOfLines={2}
                          >
                            {interest}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>

                  <View style={styles.customInputRow}>
                    <TextInput
                      style={[styles.input, styles.customInput]}
                      value={customInterest}
                      onChangeText={setCustomInterest}
                      placeholder="Add a custom interest..."
                      placeholderTextColor={COLORS.textMuted}
                      returnKeyType="done"
                      onSubmitEditing={handleAddCustomInterest}
                    />
                    <Pressable
                      style={[styles.addBtn, webPointerStyle]}
                      onPress={handleAddCustomInterest}
                      accessibilityRole="button"
                      accessibilityLabel="Add custom interest"
                    >
                      <Text style={styles.addBtnText}>+ Add</Text>
                    </Pressable>
                  </View>
                </View>
              ) : null}
            </DismissKeyboardContainer>
          </ScrollView>

          {/* Bottom Sticky CONTINUE Button */}
          <View style={styles.stickyFooterOuter}>
            <View
              style={[
                styles.stickyFooterInner,
                isDesktopWeb && styles.desktopCenterWrap,
              ]}
            >
              <Pressable
                style={({ pressed }) => [
                  styles.primaryMaroonBtn,
                  !canContinue && styles.primaryMaroonBtnDisabled,
                  webPointerStyle,
                  pressed && canContinue && styles.btnPressed,
                ]}
                onPress={handleStepContinue}
                disabled={!canContinue}
                accessibilityRole="button"
                accessibilityLabel="Continue"
                accessibilityState={{ disabled: !canContinue }}
              >
                <Text
                  style={[
                    styles.primaryMaroonBtnText,
                    !canContinue && styles.primaryMaroonBtnTextDisabled,
                  ]}
                >
                  CONTINUE
                </Text>
              </Pressable>
            </View>
          </View>
        </KeyboardAvoidingView>
      </SafeAreaView>
    );
  }

  // =========================================================================
  // SCREEN 4: FINAL READY SCREEN ("Finally, you're here!" + "LET'S GO")
  // =========================================================================
  const canLaunch = username.trim().length > 0 && !isSubmitting;

  return (
    <SafeAreaView style={styles.safeArea}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <View
          style={[
            styles.topNavBar,
            isDesktopWeb && styles.desktopCenterWrap,
          ]}
        >
          <Pressable
            style={[styles.backIconBtn, webPointerStyle]}
            onPress={() => setStep('interests')}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel="Back to Interests"
          >
            <Ionicons name="arrow-back" size={22} color="#5A1120" />
          </Pressable>
          <Text style={styles.topNavTitle}>All Set</Text>
          <View style={styles.topNavSpacer} />
        </View>

        <ScrollView
          contentContainerStyle={styles.centerScrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <DismissKeyboardContainer
            style={[
              styles.speechCenterBlock,
              isDesktopWeb && styles.desktopCenterWrap,
            ]}
          >
            <View style={styles.speechBubbleWrap}>
              <View style={styles.speechBubble}>
                <Text style={styles.speechBubbleText}>
                  {readySpeech.text}
                  {!readySpeech.isComplete ? (
                    <Text style={styles.typeCursor}>|</Text>
                  ) : null}
                </Text>
              </View>
              <View style={styles.speechTailDown} />
            </View>

            <View style={styles.readyMascotCircle}>
              <Animated.Image
                source={MASCOT_IMAGE}
                resizeMode="contain"
                style={[
                  styles.mediumMascot,
                  {
                    transform: [
                      { translateY: mascotFloatAnim },
                      { scale: mascotPopAnim },
                    ],
                  },
                ]}
              />
            </View>

            {/* Compact Summary Chips */}
            <View style={styles.summaryPillRow}>
              <View style={styles.summaryPill}>
                <Ionicons name="school-outline" size={13} color="#5A1120" />
                <Text style={styles.summaryPillText} numberOfLines={1}>
                  {selectedMajor || MAJOR_OPTIONS[0]}
                </Text>
              </View>
              <View style={styles.summaryPill}>
                <Ionicons name="book-outline" size={13} color="#5A1120" />
                <Text style={styles.summaryPillText}>
                  {selectedCourses.length}{' '}
                  {selectedCourses.length === 1 ? 'course' : 'courses'}
                </Text>
              </View>
              <View style={styles.summaryPill}>
                <Ionicons name="sparkles-outline" size={13} color="#5A1120" />
                <Text style={styles.summaryPillText}>
                  {selectedInterests.length}{' '}
                  {selectedInterests.length === 1 ? 'interest' : 'interests'}
                </Text>
              </View>
            </View>

            {/* Unique Username Input before entering Study Rooms */}
            <View style={styles.usernameCard}>
              <Text style={styles.fieldLabel}>CHOOSE YOUR USERNAME</Text>
              <TextInput
                style={[
                  styles.input,
                  usernameError ? styles.inputError : null,
                ]}
                value={username}
                onChangeText={(text) => {
                  setUsername(text);
                  if (usernameError) setUsernameError('');
                }}
                placeholder="Enter a unique username"
                placeholderTextColor={COLORS.textMuted}
                autoCapitalize="none"
                autoCorrect={false}
                editable={!isSubmitting}
                returnKeyType="done"
                onSubmitEditing={() => void handleFinishReadySetup()}
                accessibilityLabel="Choose your unique username"
              />
              {usernameError ? (
                <Text style={styles.errorText}>{usernameError}</Text>
              ) : (
                <Text style={styles.usernameHintText}>
                  Your username saves your study rooms, points, and progress.
                </Text>
              )}
            </View>
          </DismissKeyboardContainer>
        </ScrollView>

        <View style={styles.stickyFooterOuter}>
          <View
            style={[
              styles.stickyFooterInner,
              isDesktopWeb && styles.desktopCenterWrap,
            ]}
          >
            <Pressable
              style={({ pressed }) => [
                styles.primaryMaroonBtn,
                !canLaunch && styles.primaryMaroonBtnDisabled,
                webPointerStyle,
                pressed && canLaunch && styles.btnPressed,
              ]}
              onPress={() => void handleFinishReadySetup()}
              disabled={!canLaunch}
              accessibilityRole="button"
              accessibilityLabel="Let's go"
            >
              {isSubmitting ? (
                <View style={styles.btnLoadingRow}>
                  <ActivityIndicator size="small" color="#FFFDF7" />
                  <Text style={styles.primaryMaroonBtnText}>
                    SETTING UP ROOMS...
                  </Text>
                </View>
              ) : (
                <Text
                  style={[
                    styles.primaryMaroonBtnText,
                    !canLaunch && styles.primaryMaroonBtnTextDisabled,
                  ]}
                >
                  LET&apos;S GO
                </Text>
              )}
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  safeArea: {
    flex: 1,
    backgroundColor: '#FFFDF7',
  },
  screenWrap: {
    flex: 1,
    width: '100%',
    paddingHorizontal: 22,
    paddingTop: 12,
    paddingBottom: 24,
    justifyContent: 'space-between',
  },
  desktopCenterWrap: {
    width: '100%',
    maxWidth: ONBOARDING_MAX_WIDTH,
    alignSelf: 'center',
  },
  // Welcome Screen
  welcomeCenter: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    paddingBottom: 16,
  },
  welcomeMascotCircle: {
    width: 176,
    height: 176,
    borderRadius: 88,
    backgroundColor: '#5A1120',
    borderWidth: 2,
    borderColor: '#5A1120',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
    shadowColor: '#5A1120',
    shadowOpacity: 0.18,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 5 },
    elevation: 4,
  },
  heroMascot: {
    width: 142,
    height: 142,
    backgroundColor: 'transparent',
  },
  welcomeWordmark: {
    fontSize: 44,
    fontFamily: FONTS.extraBold,
    letterSpacing: -1.1,
    color: '#5A1120',
  },
  taglineSlot: {
    minHeight: 46,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 12,
  },
  welcomeTagline: {
    fontSize: 15,
    fontFamily: FONTS.semiBold,
    color: COLORS.textMuted,
    textAlign: 'center',
    lineHeight: 22,
    maxWidth: 310,
  },
  typeCursor: {
    color: '#5A1120',
    fontFamily: FONTS.extraBold,
  },
  welcomeFooter: {
    width: '100%',
    gap: 12,
    paddingTop: 8,
  },
  primaryMaroonBtn: {
    width: '100%',
    minHeight: 52,
    backgroundColor: '#5A1120',
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
    paddingVertical: 14,
    shadowColor: '#5A1120',
    shadowOpacity: 0.2,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3,
  },
  primaryMaroonBtnDisabled: {
    backgroundColor: '#E8DCE0',
    shadowOpacity: 0,
    elevation: 0,
  },
  primaryMaroonBtnText: {
    fontSize: 14.5,
    fontFamily: FONTS.extraBold,
    letterSpacing: 1.1,
    color: '#FFFDF7',
  },
  primaryMaroonBtnTextDisabled: {
    color: '#9E858C',
  },
  secondaryOutlineBtn: {
    width: '100%',
    minHeight: 52,
    backgroundColor: '#FFFDF7',
    borderWidth: 2,
    borderColor: '#5A1120',
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
    paddingVertical: 14,
  },
  secondaryOutlineBtnText: {
    fontSize: 13.5,
    fontFamily: FONTS.extraBold,
    letterSpacing: 0.8,
    color: '#5A1120',
  },
  btnPressed: {
    opacity: 0.9,
    transform: [{ scale: 0.985 }],
  },
  btnLoadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  // Top Nav Bar (Sign In / Ready / Intro)
  topNavBar: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingTop: 10,
    paddingBottom: 6,
  },
  topNavBarCompact: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    paddingBottom: 4,
  },
  backIconBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: 'rgba(246, 201, 211, 0.35)',
    borderWidth: 1,
    borderColor: '#F6C9D3',
    alignItems: 'center',
    justifyContent: 'center',
  },
  topNavTitle: {
    fontSize: 16,
    fontFamily: FONTS.extraBold,
    color: '#5A1120',
  },
  topNavSpacer: {
    width: 40,
  },
  // Speech Bubble + Centered Mascot (Intro / Sign In / Ready)
  introCenter: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 18,
    paddingHorizontal: 8,
  },
  centerScrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: 22,
    paddingTop: 12,
    paddingBottom: 24,
  },
  speechCenterBlock: {
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 16,
  },
  speechBubbleWrap: {
    width: '100%',
    maxWidth: 360,
    alignItems: 'center',
  },
  speechBubble: {
    width: '100%',
    backgroundColor: '#FFFFFF',
    borderWidth: 2,
    borderColor: '#F6C9D3',
    borderRadius: 22,
    paddingHorizontal: 20,
    paddingVertical: 16,
    alignItems: 'center',
    gap: 4,
    shadowColor: '#5A1120',
    shadowOpacity: 0.07,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
  speechGreetingBadge: {
    fontSize: 12,
    fontFamily: FONTS.extraBold,
    color: '#5A1120',
    backgroundColor: '#F6C9D3',
    paddingHorizontal: 10,
    paddingVertical: 2,
    borderRadius: 999,
    overflow: 'hidden',
    marginBottom: 4,
  },
  speechBubbleText: {
    fontSize: 16,
    fontFamily: FONTS.bold,
    color: '#5A1120',
    textAlign: 'center',
    lineHeight: 23,
    minHeight: 24,
  },
  speechTailDown: {
    width: 14,
    height: 14,
    backgroundColor: '#FFFFFF',
    borderRightWidth: 2,
    borderBottomWidth: 2,
    borderColor: '#F6C9D3',
    transform: [{ rotate: '45deg' }],
    marginTop: -8,
  },
  introMascotCircle: {
    width: 172,
    height: 172,
    borderRadius: 86,
    backgroundColor: '#5A1120',
    borderWidth: 2,
    borderColor: '#5A1120',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#5A1120',
    shadowOpacity: 0.18,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 5 },
    elevation: 4,
  },
  readyMascotCircle: {
    width: 146,
    height: 146,
    borderRadius: 73,
    backgroundColor: '#5A1120',
    borderWidth: 2,
    borderColor: '#5A1120',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#5A1120',
    shadowOpacity: 0.18,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 4,
  },
  mediumMascot: {
    width: 122,
    height: 122,
    backgroundColor: 'transparent',
  },
  summaryPillRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 8,
    width: '100%',
  },
  summaryPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#F6C9D3',
    borderRadius: 999,
    paddingHorizontal: 11,
    paddingVertical: 5,
    maxWidth: '100%',
  },
  summaryPillText: {
    fontSize: 11.5,
    fontFamily: FONTS.bold,
    color: '#5A1120',
    flexShrink: 1,
  },
  usernameCard: {
    width: '100%',
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#F6C9D3',
    borderRadius: 18,
    padding: 16,
    gap: 8,
    shadowColor: '#5A1120',
    shadowOpacity: 0.05,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 1,
  },
  fieldLabel: {
    fontSize: 11,
    fontFamily: FONTS.extraBold,
    letterSpacing: 1,
    color: '#5A1120',
  },
  input: {
    backgroundColor: '#FFFDF7',
    borderWidth: 1.5,
    borderColor: '#E8CDD4',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontSize: 14.5,
    fontFamily: FONTS.medium,
    color: '#5A1120',
  },
  inputError: {
    borderColor: COLORS.danger,
  },
  errorText: {
    fontSize: 12,
    fontFamily: FONTS.bold,
    color: COLORS.danger,
    lineHeight: 17,
  },
  usernameHintText: {
    fontSize: 11.5,
    fontFamily: FONTS.regular,
    color: COLORS.textMuted,
    lineHeight: 16,
  },
  // Step-by-Step Progress Bar (01/03, 02/03, 03/03)
  progressHeader: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 18,
    paddingTop: 10,
    paddingBottom: 10,
  },
  progressTrack: {
    flex: 1,
    height: 10,
    borderRadius: 999,
    backgroundColor: 'rgba(246, 201, 211, 0.5)',
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 999,
    backgroundColor: '#5A1120',
  },
  stepCounterText: {
    fontSize: 13,
    fontFamily: FONTS.extraBold,
    color: '#5A1120',
    fontVariant: ['tabular-nums'],
    minWidth: 42,
    textAlign: 'right',
  },
  stepScrollContent: {
    flexGrow: 1,
    paddingHorizontal: 18,
    paddingTop: 6,
    paddingBottom: 24,
  },
  stepInnerWrap: {
    width: '100%',
    gap: 16,
  },
  mascotPromptRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 2,
  },
  smallMascotWrap: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: '#5A1120',
    borderWidth: 1.5,
    borderColor: '#5A1120',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  smallMascot: {
    width: 56,
    height: 56,
    backgroundColor: 'transparent',
  },
  inlineBubbleWrap: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
  },
  speechTailLeft: {
    width: 11,
    height: 11,
    backgroundColor: '#FFFFFF',
    borderLeftWidth: 1.8,
    borderBottomWidth: 1.8,
    borderColor: '#F6C9D3',
    transform: [{ rotate: '45deg' }],
    marginRight: -6,
    zIndex: 1,
  },
  inlineSpeechBubble: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderWidth: 1.8,
    borderColor: '#F6C9D3',
    borderRadius: 18,
    paddingHorizontal: 16,
    paddingVertical: 13,
    shadowColor: '#5A1120',
    shadowOpacity: 0.05,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 1,
  },
  inlineSpeechText: {
    fontSize: 15.5,
    fontFamily: FONTS.extraBold,
    color: '#5A1120',
    lineHeight: 21,
  },
  // Major Single-Select Cards
  optionsList: {
    gap: 10,
  },
  optionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#ECD7DD',
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 13,
    shadowColor: '#5A1120',
    shadowOpacity: 0.03,
    shadowRadius: 5,
    shadowOffset: { width: 0, height: 2 },
    elevation: 1,
  },
  optionCardSelected: {
    backgroundColor: '#FDEFF3',
    borderWidth: 2,
    borderColor: '#5A1120',
  },
  optionCardPressed: {
    opacity: 0.9,
    transform: [{ scale: 0.99 }],
  },
  optionIconBox: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: '#F6C9D3',
    alignItems: 'center',
    justifyContent: 'center',
  },
  optionIconBoxSmall: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: '#F6C9D3',
    alignItems: 'center',
    justifyContent: 'center',
  },
  optionIconBoxSelected: {
    backgroundColor: '#5A1120',
  },
  optionCardText: {
    flex: 1,
    fontSize: 14,
    fontFamily: FONTS.bold,
    color: '#5A1120',
  },
  optionCardTextSelected: {
    fontFamily: FONTS.extraBold,
    color: '#5A1120',
  },
  checkCircle: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 1.8,
    borderColor: '#DEC4CC',
    backgroundColor: '#FFFDF7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkCircleSmall: {
    width: 21,
    height: 21,
    borderRadius: 11,
    borderWidth: 1.6,
    borderColor: '#DEC4CC',
    backgroundColor: '#FFFDF7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkCircleSelected: {
    backgroundColor: '#5A1120',
    borderColor: '#5A1120',
  },
  // Courses & Interests Multi-Select Grid
  multiSection: {
    gap: 12,
  },
  multiMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  multiHintText: {
    flex: 1,
    fontSize: 12.5,
    fontFamily: FONTS.medium,
    color: COLORS.textMuted,
  },
  countPill: {
    backgroundColor: '#F6C9D3',
    paddingHorizontal: 10,
    paddingVertical: 3.5,
    borderRadius: 999,
  },
  countPillText: {
    fontSize: 11,
    fontFamily: FONTS.extraBold,
    color: '#5A1120',
  },
  multiCardsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  multiOptionCard: {
    width: '48%',
    flexGrow: 1,
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#ECD7DD',
    borderRadius: 16,
    padding: 12,
    gap: 10,
    shadowColor: '#5A1120',
    shadowOpacity: 0.03,
    shadowRadius: 5,
    shadowOffset: { width: 0, height: 2 },
    elevation: 1,
  },
  multiCardTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  multiCardText: {
    fontSize: 13.5,
    fontFamily: FONTS.bold,
    color: '#5A1120',
    lineHeight: 18,
  },
  customInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 4,
  },
  customInput: {
    flex: 1,
  },
  addBtn: {
    backgroundColor: '#5A1120',
    paddingHorizontal: 15,
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addBtnText: {
    fontSize: 13,
    fontFamily: FONTS.extraBold,
    color: '#FFFDF7',
  },
  // Sticky Bottom Footer
  stickyFooterOuter: {
    backgroundColor: '#FFFDF7',
    borderTopWidth: 1,
    borderTopColor: 'rgba(246, 201, 211, 0.65)',
    paddingHorizontal: 18,
    paddingTop: 12,
    paddingBottom: 16,
  },
  stickyFooterInner: {
    width: '100%',
  },
});
