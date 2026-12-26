import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Easing,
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
import { Picker } from '@react-native-picker/picker';
import { SectionCard } from '../components/SectionCard';
import { validateUsernameFormat } from '../services/usernameRegistry';
import { ACADEMIC_MAJOR_OPTIONS } from '../storage/storage';
import { COLORS, FONTS } from '../theme/tokens';
import {
  ONBOARDING_MAX_WIDTH,
  useResponsiveLayout,
  webPointerStyle,
} from '../utils/responsive';

export type OnboardingStep = 'welcome' | 'major' | 'courses' | 'interests';
export type WelcomeEntryMode = 'signup' | 'signin';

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
  onCheckNewUsername: (username: string) => Promise<UsernameActionResult>;
  onSignInExistingUser: (username: string) => Promise<UsernameActionResult>;
  onCompleteNewUserSetup: (
    payload: OnboardingPayload
  ) => Promise<UsernameActionResult>;
}

const MAJOR_OPTIONS: ReadonlyArray<string> = ACADEMIC_MAJOR_OPTIONS;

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

export function OnboardingFlowScreen({
  initialStep = 'welcome',
  initialUsername = '',
  onCheckNewUsername,
  onSignInExistingUser,
  onCompleteNewUserSetup,
}: OnboardingFlowScreenProps) {
  const { isDesktopWeb } = useResponsiveLayout();
  const [step, setStep] = useState<OnboardingStep>(initialStep);
  const [entryMode, setEntryMode] = useState<WelcomeEntryMode>(
    initialUsername.trim().length > 0 ? 'signin' : 'signup'
  );

  // Entrance animation for the opening welcome view
  const heroOpacity = useRef(new Animated.Value(0)).current;
  const heroScale = useRef(new Animated.Value(0.95)).current;

  // Step 1: Username entry (Create New Username vs Sign In With Existing Username)
  const [username, setUsername] = useState<string>(initialUsername.trim());
  const [usernameError, setUsernameError] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  // Academic setup for new usernames: Major -> Courses -> Interests
  const [selectedMajor, setSelectedMajor] = useState<string>(MAJOR_OPTIONS[0]);
  const [selectedCourses, setSelectedCourses] = useState<string[]>([]);
  const [customCourse, setCustomCourse] = useState<string>('');
  const [courseError, setCourseError] = useState<string>('');

  const [selectedInterests, setSelectedInterests] = useState<string[]>([]);
  const [customInterest, setCustomInterest] = useState<string>('');
  const [interestError, setInterestError] = useState<string>('');

  useEffect(() => {
    setStep(initialStep);
  }, [initialStep]);

  useEffect(() => {
    const trimmed = initialUsername.trim();
    setUsername(trimmed);
    setEntryMode(trimmed.length > 0 ? 'signin' : 'signup');
    setUsernameError('');
  }, [initialUsername]);

  useEffect(() => {
    if (step !== 'welcome') return;
    heroOpacity.setValue(0);
    heroScale.setValue(0.95);

    Animated.parallel([
      Animated.timing(heroOpacity, {
        toValue: 1,
        duration: 420,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.spring(heroScale, {
        toValue: 1,
        friction: 7,
        tension: 95,
        useNativeDriver: true,
      }),
    ]).start();
  }, [step, heroOpacity, heroScale]);

  const availableCourses = useMemo(() => {
    const majorCourses = COURSES_BY_MAJOR[selectedMajor] ?? CORE_COURSES;
    return Array.from(
      new Set([...majorCourses, ...CORE_COURSES, ...selectedCourses])
    );
  }, [selectedMajor, selectedCourses]);

  const availableInterests = useMemo(
    () => Array.from(new Set([...INTEREST_OPTIONS, ...selectedInterests])),
    [selectedInterests]
  );

  const handleSubmitUsername = async () => {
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
      if (entryMode === 'signin') {
        const result = await onSignInExistingUser(clean);
        if (!result.ok) {
          setUsernameError(
            result.error ||
              'Username not found. Create a new username instead.'
          );
        }
        return;
      }

      // Create New Username mode: verify uniqueness in Firebase RTDB before onboarding
      const result = await onCheckNewUsername(clean);
      if (!result.ok) {
        setUsernameError(
          result.error ||
            'Username is already taken. Please choose another username.'
        );
        return;
      }

      setUsername(clean);
      setSelectedMajor(MAJOR_OPTIONS[0]);
      setSelectedCourses([]);
      setCustomCourse('');
      setCourseError('');
      setSelectedInterests([]);
      setCustomInterest('');
      setInterestError('');
      setStep('major');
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
    if (courseError) setCourseError('');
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
    if (courseError) setCourseError('');
  };

  const handleContinueFromCourses = () => {
    if (selectedCourses.length === 0) {
      setCourseError('Please select at least 1 course to continue.');
      return;
    }
    setCourseError('');
    setInterestError('');
    setStep('interests');
  };

  const toggleInterest = (interest: string) => {
    setSelectedInterests((prev) =>
      prev.includes(interest)
        ? prev.filter((item) => item !== interest)
        : [...prev, interest]
    );
    if (interestError) setInterestError('');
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
    if (interestError) setInterestError('');
  };

  const handleFinishNewUserSetup = async () => {
    if (isSubmitting) return;
    const cleanName = username.trim();
    if (!cleanName) {
      setStep('welcome');
      setEntryMode('signup');
      setUsernameError('Please enter a username to continue.');
      return;
    }
    if (selectedInterests.length === 0) {
      setInterestError('Please select at least 1 interest to continue.');
      return;
    }

    setInterestError('');
    setIsSubmitting(true);
    try {
      const result = await onCompleteNewUserSetup({
        studentName: cleanName,
        jurusan: selectedMajor.trim() || MAJOR_OPTIONS[0],
        courses: selectedCourses,
        interests: selectedInterests,
      });
      if (!result.ok) {
        if (result.alreadyTaken) {
          setStep('welcome');
          setEntryMode('signup');
          setUsernameError(
            result.error ||
              'Username is already taken. Please choose another username.'
          );
        } else {
          setInterestError(
            result.error || 'Could not save your profile. Please try again.'
          );
        }
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  // STEP 1: Clean "studyble" Opening / Username Entry View
  if (step === 'welcome') {
    return (
      <SafeAreaView style={styles.safeArea}>
        <KeyboardAvoidingView
          style={styles.flex}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          <ScrollView
            contentContainerStyle={styles.welcomeScrollContent}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            <DismissKeyboardContainer
              style={[
                styles.welcomeInner,
                isDesktopWeb && styles.desktopCenterWrap,
              ]}
            >
              <Animated.View
                style={[
                  styles.heroHeader,
                  {
                    opacity: heroOpacity,
                    transform: [{ scale: heroScale }],
                  },
                ]}
              >
                <View style={styles.splashBadge}>
                  <Text style={styles.splashBadgeText}>STUDY CO-WORKING</Text>
                </View>
                <Text style={styles.splashWordmark}>studyble</Text>
                <Text style={styles.splashTagline}>
                  Calm virtual study rooms, shared focus blocks & friendly peer
                  Q&A
                </Text>
              </Animated.View>

              <SectionCard style={styles.card}>
                <View style={styles.modeSwitchRow}>
                  <Pressable
                    style={[
                      styles.modeTabBtn,
                      webPointerStyle,
                      entryMode === 'signup' && styles.modeTabBtnActive,
                    ]}
                    onPress={() => {
                      if (isSubmitting) return;
                      setEntryMode('signup');
                      setUsernameError('');
                    }}
                    accessibilityRole="tab"
                    accessibilityState={{ selected: entryMode === 'signup' }}
                  >
                    <Text
                      style={[
                        styles.modeTabText,
                        entryMode === 'signup' && styles.modeTabTextActive,
                      ]}
                    >
                      Create Username
                    </Text>
                  </Pressable>
                  <Pressable
                    style={[
                      styles.modeTabBtn,
                      webPointerStyle,
                      entryMode === 'signin' && styles.modeTabBtnActive,
                    ]}
                    onPress={() => {
                      if (isSubmitting) return;
                      setEntryMode('signin');
                      setUsernameError('');
                    }}
                    accessibilityRole="tab"
                    accessibilityState={{ selected: entryMode === 'signin' }}
                  >
                    <Text
                      style={[
                        styles.modeTabText,
                        entryMode === 'signin' && styles.modeTabTextActive,
                      ]}
                    >
                      Sign In
                    </Text>
                  </Pressable>
                </View>

                <Text style={styles.sectionEyebrow}>
                  {entryMode === 'signup' ? 'NEW ACCOUNT' : 'RETURNING MEMBER'}
                </Text>
                <Text style={styles.cardTitle}>
                  {entryMode === 'signup'
                    ? 'Create a unique username'
                    : 'Sign in with username'}
                </Text>
                <Text style={styles.helperText}>
                  {entryMode === 'signup'
                    ? 'Pick a unique username to reserve your Studyble profile, then select your Major, Courses, and Interests.'
                    : 'Enter your existing Studyble username to restore your saved profile and jump straight into Study Rooms.'}
                </Text>

                <Text style={styles.fieldLabel}>Username</Text>
                <TextInput
                  style={[styles.input, usernameError ? styles.inputError : null]}
                  value={username}
                  onChangeText={(text) => {
                    setUsername(text);
                    if (usernameError) setUsernameError('');
                  }}
                  placeholder={
                    entryMode === 'signup'
                      ? 'Enter a unique username'
                      : 'Enter your username'
                  }
                  placeholderTextColor={COLORS.textMuted}
                  autoCapitalize="none"
                  autoCorrect={false}
                  editable={!isSubmitting}
                  returnKeyType="done"
                  onSubmitEditing={() => void handleSubmitUsername()}
                  accessibilityLabel="Username"
                />

                {usernameError ? (
                  <Text style={styles.errorText}>{usernameError}</Text>
                ) : null}

                <Pressable
                  style={({ pressed }) => [
                    styles.primaryButterBtn,
                    webPointerStyle,
                    isSubmitting && styles.btnDisabled,
                    pressed && !isSubmitting && styles.btnPressed,
                  ]}
                  onPress={() => void handleSubmitUsername()}
                  disabled={isSubmitting}
                  accessibilityRole="button"
                  accessibilityLabel={
                    entryMode === 'signup' ? 'Create Username' : 'Sign In'
                  }
                >
                  {isSubmitting ? (
                    <View style={styles.btnLoadingRow}>
                      <ActivityIndicator size="small" color={COLORS.maroon} />
                      <Text style={styles.primaryButterBtnText}>
                        {entryMode === 'signup'
                          ? 'Checking username...'
                          : 'Signing in...'}
                      </Text>
                    </View>
                  ) : (
                    <Text style={styles.primaryButterBtnText}>
                      {entryMode === 'signup'
                        ? 'Create Username →'
                        : 'Sign In →'}
                    </Text>
                  )}
                </Pressable>
              </SectionCard>
            </DismissKeyboardContainer>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    );
  }

  // STEP 2 (New User): Major Selection
  if (step === 'major') {
    return (
      <SafeAreaView style={styles.safeArea}>
        <KeyboardAvoidingView
          style={styles.flex}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          <ScrollView
            contentContainerStyle={styles.scrollContent}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            <DismissKeyboardContainer
              style={[
                styles.stepInner,
                isDesktopWeb && styles.desktopCenterWrap,
              ]}
            >
              <Pressable
                style={styles.backLink}
                onPress={() => setStep('welcome')}
              >
                <Text style={styles.backLinkText}>← Back to Username</Text>
              </Pressable>

              <View style={styles.brandHeader}>
                <Text style={styles.stepPill}>STEP 1 OF 3</Text>
                <Text style={styles.pageTitle}>Choose Your Major</Text>
                <Text style={styles.pageSubtitle}>
                  Hi {username.trim()}! Pick your major to highlight your Major
                  live room inside General and get matching course suggestions
                </Text>
              </View>

              <SectionCard style={styles.card}>
                <Text style={styles.sectionEyebrow}>ACADEMIC MAJOR</Text>
                <Text style={styles.helperText}>
                  Select your study program from the list below:
                </Text>

                <View style={styles.pickerContainer}>
                  <Picker
                    selectedValue={selectedMajor}
                    onValueChange={(value) => setSelectedMajor(String(value))}
                    style={styles.picker}
                    dropdownIconColor={COLORS.maroon}
                  >
                    {MAJOR_OPTIONS.map((major) => (
                      <Picker.Item
                        key={major}
                        label={major}
                        value={major}
                        color={COLORS.maroon}
                      />
                    ))}
                  </Picker>
                </View>

                <View style={styles.selectedPreviewPill}>
                  <Text style={styles.selectedPreviewText}>
                    Selected Major: {selectedMajor}
                  </Text>
                </View>

                <Pressable
                  style={({ pressed }) => [
                    styles.primaryButterBtn,
                    pressed && styles.btnPressed,
                  ]}
                  onPress={() => {
                    setCourseError('');
                    setStep('courses');
                  }}
                >
                  <Text style={styles.primaryButterBtnText}>
                    Continue to Courses →
                  </Text>
                </Pressable>
              </SectionCard>
            </DismissKeyboardContainer>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    );
  }

  // STEP 3 (New User): Course Selection
  if (step === 'courses') {
    return (
      <SafeAreaView style={styles.safeArea}>
        <KeyboardAvoidingView
          style={styles.flex}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          <ScrollView
            contentContainerStyle={styles.scrollContent}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            <DismissKeyboardContainer
              style={[
                styles.stepInner,
                isDesktopWeb && styles.desktopCenterWrap,
              ]}
            >
              <Pressable
                style={styles.backLink}
                onPress={() => setStep('major')}
              >
                <Text style={styles.backLinkText}>← Back to Major</Text>
              </Pressable>

              <View style={styles.brandHeader}>
                <Text style={styles.stepPill}>STEP 2 OF 3</Text>
                <Text style={styles.pageTitle}>Choose Your Courses</Text>
                <Text style={styles.pageSubtitle}>
                  Tap the courses you are studying for {selectedMajor}
                </Text>
              </View>

              <SectionCard style={styles.card}>
                <View style={styles.sectionHeaderRow}>
                  <Text style={styles.sectionEyebrow}>COURSE SELECTION</Text>
                  <Text style={styles.selectionCountText}>
                    {selectedCourses.length} selected
                  </Text>
                </View>
                <Text style={styles.helperText}>
                  Select at least 1 course below to create your live Course
                  study rooms:
                </Text>

                <View style={styles.courseButtonsGrid}>
                  {availableCourses.map((course) => {
                    const selected = selectedCourses.includes(course);
                    return (
                      <Pressable
                        key={course}
                        style={({ pressed }) => [
                          styles.courseButton,
                          selected && styles.courseButtonSelected,
                          pressed && styles.courseButtonPressed,
                        ]}
                        onPress={() => toggleCourse(course)}
                        accessibilityRole="button"
                        accessibilityState={{ selected }}
                        accessibilityLabel={
                          selected
                            ? `${course}, selected`
                            : `${course}, not selected`
                        }
                      >
                        <Text
                          style={[
                            styles.courseButtonText,
                            selected && styles.courseButtonTextSelected,
                          ]}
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
                    style={styles.addChipBtn}
                    onPress={handleAddCustomCourse}
                  >
                    <Text style={styles.addChipBtnText}>+ Add</Text>
                  </Pressable>
                </View>

                {courseError ? (
                  <Text style={styles.errorText}>{courseError}</Text>
                ) : null}

                <Pressable
                  style={({ pressed }) => [
                    styles.primaryButterBtn,
                    pressed && styles.btnPressed,
                  ]}
                  onPress={handleContinueFromCourses}
                >
                  <Text style={styles.primaryButterBtnText}>
                    Continue to Interests →
                  </Text>
                </Pressable>
              </SectionCard>
            </DismissKeyboardContainer>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    );
  }

  // STEP 4 (New User): Interest Selection
  return (
    <SafeAreaView style={styles.safeArea}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <DismissKeyboardContainer style={styles.stepInner}>
            <Pressable
              style={styles.backLink}
              onPress={() => setStep('courses')}
            >
              <Text style={styles.backLinkText}>← Back to Courses</Text>
            </Pressable>

            <View style={styles.brandHeader}>
              <Text style={styles.stepPill}>STEP 3 OF 3</Text>
              <Text style={styles.pageTitle}>Choose Your Interests</Text>
              <Text style={styles.pageSubtitle}>
                Pick the topics and interest groups you want to explore
              </Text>
            </View>

            <SectionCard style={styles.card}>
              <View style={styles.sectionHeaderRow}>
                <Text style={styles.sectionEyebrow}>INTERESTS</Text>
                <Text style={styles.selectionCountText}>
                  {selectedInterests.length} selected
                </Text>
              </View>
              <Text style={styles.helperText}>
                Select at least 1 interest below or add your own:
              </Text>

              <View style={styles.chipsWrap}>
                {availableInterests.map((interest) => {
                  const active = selectedInterests.includes(interest);
                  return (
                    <Pressable
                      key={interest}
                      style={[
                        styles.selectChip,
                        active && styles.selectChipActive,
                      ]}
                      onPress={() => toggleInterest(interest)}
                      accessibilityRole="button"
                      accessibilityState={{ selected: active }}
                    >
                      <Text
                        style={[
                          styles.selectChipText,
                          active && styles.selectChipTextActive,
                        ]}
                      >
                        {active ? `✓ ${interest}` : interest}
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
                  style={styles.addChipBtn}
                  onPress={handleAddCustomInterest}
                >
                  <Text style={styles.addChipBtnText}>+ Add</Text>
                </Pressable>
              </View>

              {interestError ? (
                <Text style={styles.errorText}>{interestError}</Text>
              ) : null}

              <Pressable
                style={({ pressed }) => [
                  styles.primaryButterBtn,
                  isSubmitting && styles.btnDisabled,
                  pressed && !isSubmitting && styles.btnPressed,
                ]}
                onPress={() => void handleFinishNewUserSetup()}
                disabled={isSubmitting}
              >
                {isSubmitting ? (
                  <View style={styles.btnLoadingRow}>
                    <ActivityIndicator size="small" color={COLORS.maroon} />
                    <Text style={styles.primaryButterBtnText}>
                      Reserving username...
                    </Text>
                  </View>
                ) : (
                  <Text style={styles.primaryButterBtnText}>
                    Enter Study Rooms →
                  </Text>
                )}
              </Pressable>
            </SectionCard>
          </DismissKeyboardContainer>
        </ScrollView>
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
    backgroundColor: COLORS.cream,
  },
  welcomeScrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: 18,
    paddingTop: 24,
    paddingBottom: 24,
  },
  welcomeInner: {
    flexGrow: 1,
    justifyContent: 'center',
    gap: 20,
  },
  stepInner: {
    flexGrow: 1,
    gap: 14,
  },
  desktopCenterWrap: {
    width: '100%',
    maxWidth: ONBOARDING_MAX_WIDTH,
    alignSelf: 'center',
  },
  heroHeader: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  splashBadge: {
    backgroundColor: COLORS.babyPink,
    borderWidth: 1,
    borderColor: COLORS.babyPinkBorder,
    paddingHorizontal: 14,
    paddingVertical: 5,
    borderRadius: 999,
  },
  splashBadgeText: {
    fontSize: 10.5,
    fontFamily: FONTS.extraBold,
    letterSpacing: 1.4,
    color: COLORS.maroon,
  },
  splashWordmark: {
    fontSize: 48,
    fontFamily: FONTS.extraBold,
    letterSpacing: -1.2,
    color: COLORS.maroon,
  },
  splashTagline: {
    fontSize: 13.5,
    fontFamily: FONTS.semiBold,
    color: COLORS.textMuted,
    textAlign: 'center',
    maxWidth: 290,
    lineHeight: 20,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: 16,
    paddingTop: 18,
    paddingBottom: 24,
  },
  backLink: {
    alignSelf: 'flex-start',
    paddingVertical: 4,
  },
  backLinkText: {
    fontSize: 13.5,
    fontFamily: FONTS.bold,
    color: COLORS.maroon,
  },
  brandHeader: {
    alignItems: 'center',
    gap: 5,
    marginBottom: 4,
  },
  stepPill: {
    fontSize: 10.5,
    fontFamily: FONTS.extraBold,
    letterSpacing: 1,
    color: COLORS.butterYellow,
    backgroundColor: COLORS.maroon,
    borderWidth: 1,
    borderColor: COLORS.maroon,
    paddingHorizontal: 12,
    paddingVertical: 3.5,
    borderRadius: 999,
    overflow: 'hidden',
  },
  pageTitle: {
    fontSize: 24,
    fontFamily: FONTS.extraBold,
    color: COLORS.maroon,
    textAlign: 'center',
  },
  pageSubtitle: {
    fontSize: 13,
    fontFamily: FONTS.regular,
    color: COLORS.textMuted,
    textAlign: 'center',
    lineHeight: 19,
    maxWidth: 320,
  },
  card: {
    gap: 11,
  },
  modeSwitchRow: {
    flexDirection: 'row',
    backgroundColor: COLORS.babyPinkSoft,
    borderWidth: 1,
    borderColor: COLORS.babyPinkBorder,
    borderRadius: 12,
    padding: 3,
    gap: 4,
    marginBottom: 2,
  },
  modeTabBtn: {
    flex: 1,
    paddingVertical: 9,
    paddingHorizontal: 10,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modeTabBtnActive: {
    backgroundColor: COLORS.maroon,
  },
  modeTabText: {
    fontSize: 12.5,
    fontFamily: FONTS.bold,
    color: COLORS.maroon,
  },
  modeTabTextActive: {
    color: COLORS.butterYellow,
    fontFamily: FONTS.extraBold,
  },
  btnLoadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  btnDisabled: {
    opacity: 0.72,
  },
  cardTitle: {
    fontSize: 19,
    fontFamily: FONTS.extraBold,
    color: COLORS.maroon,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  sectionEyebrow: {
    fontSize: 11,
    fontFamily: FONTS.extraBold,
    letterSpacing: 0.9,
    color: COLORS.sage,
  },
  selectionCountText: {
    fontSize: 11.5,
    fontFamily: FONTS.extraBold,
    color: COLORS.maroon,
  },
  helperText: {
    fontSize: 12.5,
    fontFamily: FONTS.regular,
    color: COLORS.textMuted,
    lineHeight: 18,
  },
  fieldLabel: {
    fontSize: 12,
    fontFamily: FONTS.bold,
    color: COLORS.maroon,
  },
  input: {
    backgroundColor: COLORS.surfaceSoft,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    fontFamily: FONTS.regular,
    color: COLORS.textPrimary,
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
  pickerContainer: {
    backgroundColor: COLORS.cream,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    overflow: 'hidden',
  },
  picker: {
    color: COLORS.maroon,
  },
  selectedPreviewPill: {
    backgroundColor: COLORS.babyPink,
    borderWidth: 1,
    borderColor: COLORS.babyPinkBorder,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  selectedPreviewText: {
    fontSize: 12.5,
    fontFamily: FONTS.bold,
    color: COLORS.maroon,
  },
  courseButtonsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    paddingVertical: 2,
  },
  courseButton: {
    minWidth: '47%',
    flexGrow: 1,
    paddingVertical: 13,
    paddingHorizontal: 14,
    borderRadius: 14,
    backgroundColor: COLORS.babyPinkSoft,
    borderWidth: 1.5,
    borderColor: COLORS.babyPinkBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  courseButtonSelected: {
    backgroundColor: COLORS.maroon,
    borderColor: COLORS.maroon,
  },
  courseButtonPressed: {
    opacity: 0.9,
    transform: [{ scale: 0.98 }],
  },
  courseButtonText: {
    fontSize: 13.5,
    fontFamily: FONTS.extraBold,
    color: COLORS.maroon,
    textAlign: 'center',
  },
  courseButtonTextSelected: {
    color: COLORS.butterYellow,
  },
  chipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  selectChip: {
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: COLORS.babyPinkSoft,
    borderWidth: 1,
    borderColor: COLORS.babyPinkBorder,
  },
  selectChipActive: {
    backgroundColor: COLORS.butterYellow,
    borderColor: COLORS.butterYellowBorder,
  },
  selectChipText: {
    fontSize: 12.5,
    fontFamily: FONTS.bold,
    color: COLORS.maroon,
  },
  selectChipTextActive: {
    color: COLORS.maroon,
  },
  customInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 2,
  },
  customInput: {
    flex: 1,
  },
  addChipBtn: {
    backgroundColor: COLORS.maroon,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 10,
  },
  addChipBtnText: {
    fontSize: 12.5,
    fontFamily: FONTS.extraBold,
    color: COLORS.surface,
  },
  primaryButterBtn: {
    backgroundColor: COLORS.butterYellow,
    borderWidth: 1,
    borderColor: COLORS.butterYellowBorder,
    borderRadius: 12,
    paddingVertical: 13,
    alignItems: 'center',
    marginTop: 4,
  },
  primaryButterBtnText: {
    fontSize: 14,
    fontFamily: FONTS.extraBold,
    color: COLORS.maroon,
  },
  btnPressed: {
    opacity: 0.9,
    transform: [{ scale: 0.985 }],
  },
});
