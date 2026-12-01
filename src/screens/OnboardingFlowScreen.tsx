import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Picker } from '@react-native-picker/picker';
import { SectionCard } from '../components/SectionCard';
import { COLORS, FONTS } from '../theme/tokens';
import { SavedAccount } from '../types/studyble';

export type OnboardingStep =
  | 'splash'
  | 'auth'
  | 'signup'
  | 'major'
  | 'courses'
  | 'interests';

interface OnboardingFlowScreenProps {
  initialStep?: OnboardingStep;
  savedAccounts: SavedAccount[];
  onSaveAccountCredentials: (payload: {
    email: string;
    password: string;
    studentName: string;
  }) => void;
  onCompleteAcademicSetup: (payload: {
    email: string;
    studentName: string;
    jurusan: string;
    courses: string[];
    interests: string[];
  }) => void;
  onLoginExistingAccount: (account: SavedAccount) => void;
}

const MIN_PASSWORD_LENGTH = 6;
const HAS_UPPERCASE_REGEX = /[A-Z]/;
const COURSE_SELECTED_ORANGE = '#FF6B58';

const DEMO_GOOGLE_ACCOUNTS: ReadonlyArray<{
  name: string;
  email: string;
}> = [
  { name: 'Aisyah Rahman', email: 'aisyah.rahman@gmail.com' },
  { name: 'Bima Pratama', email: 'bima.pratama@gmail.com' },
  { name: 'Nadia Putri', email: 'nadia.putri@gmail.com' },
];

const MAJOR_OPTIONS: ReadonlyArray<string> = [
  'Information Systems Management',
  'Computer Science',
  'Economics & Business',
  'Psychology',
  'Mathematics & Statistics',
  'Visual Communication Design',
];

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
  'Economics & Business': [
    'Economics',
    'Management',
    'Accounting',
    'Statistics',
    'Mathematics',
    'Corporate Finance',
    'Database Systems',
  ],
  Psychology: [
    'Cognitive Psychology',
    'Statistics',
    'Research Methods',
    'Educational Psychology',
    'Management',
    'Social Psychology',
  ],
  'Mathematics & Statistics': [
    'Mathematics',
    'Statistics',
    'Calculus II',
    'Linear Algebra',
    'Probability',
    'Programming',
    'Economics',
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

export function OnboardingFlowScreen({
  initialStep = 'splash',
  savedAccounts,
  onSaveAccountCredentials,
  onCompleteAcademicSetup,
  onLoginExistingAccount,
}: OnboardingFlowScreenProps) {
  const [step, setStep] = useState<OnboardingStep>(initialStep);

  // Splash animation
  const splashOpacity = useRef(new Animated.Value(0)).current;
  const splashScale = useRef(new Animated.Value(0.92)).current;

  // Step 2: Existing Email/Password Login on Auth Screen
  const [loginEmail, setLoginEmail] = useState<string>('');
  const [loginPassword, setLoginPassword] = useState<string>('');
  const [showLoginPassword, setShowLoginPassword] = useState<boolean>(false);
  const [loginError, setLoginError] = useState<string>('');

  // Step 3: Sign Up with Google Screen (Email + Create Password + Confirm Password)
  const [pendingName, setPendingName] = useState<string>(
    DEMO_GOOGLE_ACCOUNTS[0].name
  );
  const [pendingEmail, setPendingEmail] = useState<string>(
    DEMO_GOOGLE_ACCOUNTS[0].email
  );
  const [newPassword, setNewPassword] = useState<string>('');
  const [confirmPassword, setConfirmPassword] = useState<string>('');
  const [showNewPassword, setShowNewPassword] = useState<boolean>(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState<boolean>(false);
  const [signupError, setSignupError] = useState<string>('');

  // Step 4-6: Major (Jurusan) -> Course -> Interest
  const [selectedMajor, setSelectedMajor] = useState<string>(MAJOR_OPTIONS[0]);
  const [majorError, setMajorError] = useState<string>('');

  const [selectedCourses, setSelectedCourses] = useState<string[]>([]);
  const [customCourse, setCustomCourse] = useState<string>('');
  const [courseError, setCourseError] = useState<string>('');

  const [selectedInterests, setSelectedInterests] = useState<string[]>([]);
  const [customInterest, setCustomInterest] = useState<string>('');
  const [interestError, setInterestError] = useState<string>('');

  useEffect(() => {
    setStep(initialStep);
  }, [initialStep]);

  // Animate brand splash and gently transition into Auth
  useEffect(() => {
    if (step !== 'splash') return;
    splashOpacity.setValue(0);
    splashScale.setValue(0.92);

    Animated.parallel([
      Animated.timing(splashOpacity, {
        toValue: 1,
        duration: 550,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.spring(splashScale, {
        toValue: 1,
        friction: 7,
        tension: 90,
        useNativeDriver: true,
      }),
    ]).start();

    const timer = setTimeout(() => {
      setStep((prev) => (prev === 'splash' ? 'auth' : prev));
    }, 1800);

    return () => clearTimeout(timer);
  }, [step, splashOpacity, splashScale]);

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

  const handleStartGoogleSignUp = () => {
    const unusedDemo =
      DEMO_GOOGLE_ACCOUNTS.find(
        (demo) => !savedAccounts.some((acc) => acc.email === demo.email)
      ) ?? DEMO_GOOGLE_ACCOUNTS[0];

    setPendingName(unusedDemo.name);
    setPendingEmail(unusedDemo.email);
    setNewPassword('');
    setConfirmPassword('');
    setShowNewPassword(false);
    setShowConfirmPassword(false);
    setSignupError('');
    setSelectedCourses([]);
    setSelectedInterests([]);
    setStep('signup');
  };

  const handleEmailLogin = () => {
    const cleanEmail = loginEmail.trim().toLowerCase();
    const rawPass = loginPassword;

    if (!cleanEmail || !cleanEmail.includes('@')) {
      setLoginError('Please enter a valid email address.');
      return;
    }
    if (!rawPass) {
      setLoginError('Please enter your password.');
      return;
    }

    const matched = savedAccounts.find((acc) => acc.email === cleanEmail);
    if (!matched) {
      setLoginError(
        'No account found for this email. Tap Sign up with Google above to create one.'
      );
      return;
    }
    if (matched.password !== rawPass) {
      setLoginError('Incorrect password. Please check your password and try again.');
      return;
    }

    setLoginError('');
    if (!matched.onboardingCompleted) {
      setPendingEmail(matched.email);
      setPendingName(matched.studentName);
      setSelectedMajor(matched.jurusan || MAJOR_OPTIONS[0]);
      setSelectedCourses(matched.courses);
      setSelectedInterests(matched.interests);
      setStep('major');
      return;
    }

    onLoginExistingAccount(matched);
  };

  const handleSubmitGoogleSignUp = () => {
    const cleanName = pendingName.trim();
    const cleanEmail = pendingEmail.trim().toLowerCase();

    if (!cleanName) {
      setSignupError('Please enter your username.');
      return;
    }
    if (!cleanEmail || !cleanEmail.includes('@') || !cleanEmail.includes('.')) {
      setSignupError('Please enter a valid Google email address.');
      return;
    }
    const existing = savedAccounts.find((acc) => acc.email === cleanEmail);
    if (existing) {
      setSignupError(
        'This email already has an account. Go back to log in with your email & password, or pick another email.'
      );
      setLoginEmail(cleanEmail);
      return;
    }
    if (
      newPassword.length < MIN_PASSWORD_LENGTH ||
      !HAS_UPPERCASE_REGEX.test(newPassword)
    ) {
      setSignupError(
        `Password must be at least ${MIN_PASSWORD_LENGTH} characters and include at least 1 uppercase letter (A–Z).`
      );
      return;
    }
    if (newPassword !== confirmPassword) {
      setSignupError('Passwords do not match. Please re-enter to confirm.');
      return;
    }

    setSignupError('');
    setPendingName(cleanName);
    setPendingEmail(cleanEmail);
    onSaveAccountCredentials({
      email: cleanEmail,
      password: newPassword,
      studentName: cleanName,
    });
    setMajorError('');
    setStep('major');
  };

  const handleContinueFromMajor = () => {
    if (!selectedMajor.trim()) {
      setMajorError('Please select your major.');
      return;
    }
    setMajorError('');
    setCourseError('');
    setStep('courses');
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
    if (!selectedCourses.includes(clean)) {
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
    if (!selectedInterests.includes(clean)) {
      setSelectedInterests((prev) => [...prev, clean]);
    }
    setCustomInterest('');
    if (interestError) setInterestError('');
  };

  const handleFinishAcademicSetup = () => {
    if (selectedInterests.length === 0) {
      setInterestError('Please select at least 1 interest to continue.');
      return;
    }

    setInterestError('');
    onCompleteAcademicSetup({
      email: pendingEmail,
      studentName: pendingName,
      jurusan: selectedMajor,
      courses: selectedCourses,
      interests: selectedInterests,
    });
  };

  // STEP 1: Brand Splash Screen ("studyble")
  if (step === 'splash') {
    return (
      <SafeAreaView style={styles.splashSafeArea}>
        <Pressable
          style={styles.splashPressable}
          onPress={() => setStep('auth')}
          accessibilityRole="button"
          accessibilityLabel="Continue from studyble splash screen"
        >
          <Animated.View
            style={[
              styles.splashContent,
              {
                opacity: splashOpacity,
                transform: [{ scale: splashScale }],
              },
            ]}
          >
            <View style={styles.splashBadge}>
              <Text style={styles.splashBadgeText}>CO-WORKING STUDY SPACE</Text>
            </View>
            <Text style={styles.splashWordmark}>studyble</Text>
            <Text style={styles.splashTagline}>
              Calm focus tables, peer Q&A, and study accountability
            </Text>

            <View style={styles.splashContinuePill}>
              <Text style={styles.splashContinueText}>Get Started →</Text>
            </View>
          </Animated.View>
        </Pressable>
      </SafeAreaView>
    );
  }

  // STEP 2: Account Creation (Google) & Existing Email/Password Login on the SAME Screen
  if (step === 'auth') {
    return (
      <SafeAreaView style={styles.safeArea}>
        <KeyboardAvoidingView
          style={styles.flex}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <ScrollView
            contentContainerStyle={styles.scrollContent}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            <View style={styles.brandHeader}>
              <Text style={styles.brandWordmarkSmall}>studyble</Text>
              <Text style={styles.pageTitle}>Welcome to Studyble</Text>
              <Text style={styles.pageSubtitle}>
                Create an account with Google or log in with your email & password
              </Text>
            </View>

            {/* Google Account Creation CTA — navigates directly to Sign-Up screen */}
            <SectionCard style={styles.card}>
              <Text style={styles.sectionEyebrow}>NEW ACCOUNT</Text>
              <Pressable
                style={({ pressed }) => [
                  styles.googleBtn,
                  pressed && styles.btnPressed,
                ]}
                onPress={handleStartGoogleSignUp}
                accessibilityRole="button"
                accessibilityLabel="Sign up with Google"
              >
                <View style={styles.googleIconBox}>
                  <Text style={styles.googleIconText}>G</Text>
                </View>
                <Text style={styles.googleBtnText}>Sign up with Google</Text>
              </Pressable>
            </SectionCard>

            {/* Divider */}
            <View style={styles.dividerRow}>
              <View style={styles.dividerLine} />
              <Text style={styles.dividerText}>or log in with email</Text>
              <View style={styles.dividerLine} />
            </View>

            {/* Existing Email & Password Login Card */}
            <SectionCard style={styles.card}>
              <Text style={styles.sectionEyebrow}>EXISTING ACCOUNT LOGIN</Text>

              {savedAccounts.length > 0 ? (
                <View style={styles.savedQuickWrap}>
                  <Text style={styles.savedQuickLabel}>Saved accounts:</Text>
                  <View style={styles.chipsWrap}>
                    {savedAccounts.map((acc) => (
                      <Pressable
                        key={acc.email}
                        style={styles.savedAccountChip}
                        onPress={() => {
                          setLoginEmail(acc.email);
                          setLoginError('');
                        }}
                      >
                        <Text style={styles.savedAccountChipText}>
                          {acc.email}
                        </Text>
                      </Pressable>
                    ))}
                  </View>
                </View>
              ) : null}

              <Text style={styles.fieldLabel}>Email</Text>
              <TextInput
                style={styles.input}
                value={loginEmail}
                onChangeText={(text) => {
                  setLoginEmail(text);
                  if (loginError) setLoginError('');
                }}
                placeholder="you@gmail.com"
                placeholderTextColor={COLORS.textMuted}
                keyboardType="email-address"
                autoCapitalize="none"
              />

              <Text style={styles.fieldLabel}>Password</Text>
              <View style={styles.passwordInputRow}>
                <TextInput
                  style={[styles.input, styles.passwordInput]}
                  value={loginPassword}
                  onChangeText={(text) => {
                    setLoginPassword(text);
                    if (loginError) setLoginError('');
                  }}
                  placeholder="Enter your password"
                  placeholderTextColor={COLORS.textMuted}
                  secureTextEntry={!showLoginPassword}
                  autoCapitalize="none"
                  returnKeyType="done"
                  onSubmitEditing={handleEmailLogin}
                />
                <Pressable
                  style={styles.toggleSecretBtn}
                  onPress={() => setShowLoginPassword((prev) => !prev)}
                  hitSlop={6}
                  accessibilityRole="button"
                  accessibilityLabel={
                    showLoginPassword ? 'Hide password' : 'Show password'
                  }
                >
                  <Ionicons
                    name={showLoginPassword ? 'eye-off-outline' : 'eye-outline'}
                    size={20}
                    color={COLORS.navy}
                  />
                </Pressable>
              </View>

              {loginError ? (
                <Text style={styles.errorText}>{loginError}</Text>
              ) : null}

              <Pressable
                style={({ pressed }) => [
                  styles.primaryNavyBtn,
                  pressed && styles.btnPressed,
                ]}
                onPress={handleEmailLogin}
              >
                <Text style={styles.primaryBtnText}>Log In</Text>
              </Pressable>
            </SectionCard>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    );
  }

  // STEP 3: Sign Up with Google Screen (Email + Create Password + Confirm Password)
  if (step === 'signup') {
    const cleanEmail = pendingEmail.trim();
    const emailOk = cleanEmail.includes('@') && cleanEmail.includes('.');
    const lengthOk = newPassword.length >= MIN_PASSWORD_LENGTH;
    const uppercaseOk = HAS_UPPERCASE_REGEX.test(newPassword);
    const matchOk =
      confirmPassword.length > 0 && newPassword === confirmPassword;

    return (
      <SafeAreaView style={styles.safeArea}>
        <KeyboardAvoidingView
          style={styles.flex}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <ScrollView
            contentContainerStyle={styles.scrollContent}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            <Pressable
              style={styles.backLink}
              onPress={() => setStep('auth')}
            >
              <Text style={styles.backLinkText}>← Back to Login</Text>
            </Pressable>

            <View style={styles.brandHeader}>
              <Text style={styles.stepPill}>STEP 1 OF 4</Text>
              <Text style={styles.pageTitle}>Sign Up with Google</Text>
              <Text style={styles.pageSubtitle}>
                Confirm your Google email and create a password for your Studyble
                account
              </Text>
            </View>

            <SectionCard style={styles.card}>
              <Text style={styles.sectionEyebrow}>GOOGLE ACCOUNT</Text>
              <View style={styles.chipsWrap}>
                {DEMO_GOOGLE_ACCOUNTS.map((demo) => {
                  const selected =
                    pendingEmail.trim().toLowerCase() === demo.email;
                  return (
                    <Pressable
                      key={demo.email}
                      style={[
                        styles.demoGoogleChip,
                        selected && styles.demoGoogleChipActive,
                      ]}
                      onPress={() => {
                        setPendingName(demo.name);
                        setPendingEmail(demo.email);
                        if (signupError) setSignupError('');
                      }}
                    >
                      <Text
                        style={[
                          styles.demoGoogleChipText,
                          selected && styles.demoGoogleChipTextActive,
                        ]}
                      >
                        {demo.email}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <Text style={styles.fieldLabel}>Username</Text>
              <TextInput
                style={styles.input}
                value={pendingName}
                onChangeText={(text) => {
                  setPendingName(text);
                  if (signupError) setSignupError('');
                }}
                placeholder="Your username"
                placeholderTextColor={COLORS.textMuted}
              />

              <Text style={styles.fieldLabel}>Email</Text>
              <TextInput
                style={styles.input}
                value={pendingEmail}
                onChangeText={(text) => {
                  setPendingEmail(text);
                  if (signupError) setSignupError('');
                }}
                placeholder="you@gmail.com"
                placeholderTextColor={COLORS.textMuted}
                keyboardType="email-address"
                autoCapitalize="none"
              />

              <Text style={styles.fieldLabel}>Create Password</Text>
              <View style={styles.passwordInputRow}>
                <TextInput
                  style={[styles.input, styles.passwordInput]}
                  value={newPassword}
                  onChangeText={(text) => {
                    setNewPassword(text);
                    if (signupError) setSignupError('');
                  }}
                  placeholder="Min. 6 chars & 1 uppercase (A–Z)"
                  placeholderTextColor={COLORS.textMuted}
                  secureTextEntry={!showNewPassword}
                  autoCapitalize="none"
                />
                <Pressable
                  style={styles.toggleSecretBtn}
                  onPress={() => setShowNewPassword((prev) => !prev)}
                  hitSlop={6}
                  accessibilityRole="button"
                  accessibilityLabel={
                    showNewPassword ? 'Hide password' : 'Show password'
                  }
                >
                  <Ionicons
                    name={showNewPassword ? 'eye-off-outline' : 'eye-outline'}
                    size={20}
                    color={COLORS.navy}
                  />
                </Pressable>
              </View>

              <Text style={styles.fieldLabel}>Confirm Password</Text>
              <View style={styles.passwordInputRow}>
                <TextInput
                  style={[styles.input, styles.passwordInput]}
                  value={confirmPassword}
                  onChangeText={(text) => {
                    setConfirmPassword(text);
                    if (signupError) setSignupError('');
                  }}
                  placeholder="Re-enter your password"
                  placeholderTextColor={COLORS.textMuted}
                  secureTextEntry={!showConfirmPassword}
                  autoCapitalize="none"
                  returnKeyType="done"
                  onSubmitEditing={handleSubmitGoogleSignUp}
                />
                <Pressable
                  style={styles.toggleSecretBtn}
                  onPress={() => setShowConfirmPassword((prev) => !prev)}
                  hitSlop={6}
                  accessibilityRole="button"
                  accessibilityLabel={
                    showConfirmPassword
                      ? 'Hide confirm password'
                      : 'Show confirm password'
                  }
                >
                  <Ionicons
                    name={
                      showConfirmPassword ? 'eye-off-outline' : 'eye-outline'
                    }
                    size={20}
                    color={COLORS.navy}
                  />
                </Pressable>
              </View>

              <View style={styles.checklistWrap}>
                <Text
                  style={[
                    styles.checkItem,
                    emailOk && styles.checkItemPassed,
                  ]}
                >
                  {emailOk ? '✓' : '○'} Valid Google email address
                </Text>
                <Text
                  style={[
                    styles.checkItem,
                    lengthOk && styles.checkItemPassed,
                  ]}
                >
                  {lengthOk ? '✓' : '○'} At least {MIN_PASSWORD_LENGTH}{' '}
                  characters
                </Text>
                <Text
                  style={[
                    styles.checkItem,
                    uppercaseOk && styles.checkItemPassed,
                  ]}
                >
                  {uppercaseOk ? '✓' : '○'} At least 1 uppercase letter (A–Z)
                </Text>
                <Text
                  style={[
                    styles.checkItem,
                    matchOk && styles.checkItemPassed,
                  ]}
                >
                  {matchOk ? '✓' : '○'} Passwords match
                </Text>
              </View>

              {signupError ? (
                <Text style={styles.errorText}>{signupError}</Text>
              ) : null}

              <Pressable
                style={({ pressed }) => [
                  styles.primarySageBtn,
                  pressed && styles.btnPressed,
                ]}
                onPress={handleSubmitGoogleSignUp}
              >
                <Text style={styles.primaryButterBtnText}>
                  Create Account & Continue →
                </Text>
              </Pressable>
            </SectionCard>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    );
  }

  // STEP 4: Major Selection Screen (Step 2 of 4)
  if (step === 'major') {
    return (
      <SafeAreaView style={styles.safeArea}>
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          <Pressable
            style={styles.backLink}
            onPress={() => setStep('signup')}
          >
            <Text style={styles.backLinkText}>← Back to Sign Up</Text>
          </Pressable>

          <View style={styles.brandHeader}>
            <Text style={styles.stepPill}>STEP 2 OF 4</Text>
            <Text style={styles.pageTitle}>Choose Your Major</Text>
            <Text style={styles.pageSubtitle}>
              Select your current major so we can set up your live study room
              and recommend matching courses
            </Text>
          </View>

          <SectionCard style={styles.card}>
            <Text style={styles.sectionEyebrow}>ACADEMIC MAJOR</Text>
            <Text style={styles.helperText}>
              Pick your study program from the list below:
            </Text>

            <View style={styles.pickerContainer}>
              <Picker
                selectedValue={selectedMajor}
                onValueChange={(value) => {
                  setSelectedMajor(String(value));
                  if (majorError) setMajorError('');
                }}
                style={styles.picker}
                dropdownIconColor={COLORS.navy}
              >
                {MAJOR_OPTIONS.map((major) => (
                  <Picker.Item
                    key={major}
                    label={major}
                    value={major}
                    color={COLORS.navy}
                  />
                ))}
              </Picker>
            </View>

            <View style={styles.selectedPreviewPill}>
              <Text style={styles.selectedPreviewText}>
                Selected Major: {selectedMajor}
              </Text>
            </View>

            {majorError ? (
              <Text style={styles.errorText}>{majorError}</Text>
            ) : null}

            <Pressable
              style={({ pressed }) => [
                styles.primaryNavyBtn,
                pressed && styles.btnPressed,
              ]}
              onPress={handleContinueFromMajor}
            >
              <Text style={styles.primaryBtnText}>Continue to Courses →</Text>
            </Pressable>
          </SectionCard>
        </ScrollView>
      </SafeAreaView>
    );
  }

  // STEP 5: Course Selection Screen Matching Major Step Structure (Cream -> Orange Buttons)
  if (step === 'courses') {
    return (
      <SafeAreaView style={styles.safeArea}>
        <KeyboardAvoidingView
          style={styles.flex}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <ScrollView
            contentContainerStyle={styles.scrollContent}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            <Pressable
              style={styles.backLink}
              onPress={() => setStep('major')}
            >
              <Text style={styles.backLinkText}>← Back to Major</Text>
            </Pressable>

            <View style={styles.brandHeader}>
              <Text style={styles.stepPill}>STEP 3 OF 4</Text>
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
                Select at least one course below (tap to toggle):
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
                  styles.primaryNavyBtn,
                  pressed && styles.btnPressed,
                ]}
                onPress={handleContinueFromCourses}
              >
                <Text style={styles.primaryBtnText}>
                  Continue to Interests →
                </Text>
              </Pressable>
            </SectionCard>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    );
  }

  // STEP 6: Interest Selection Screen (Step 4 of 4)
  return (
    <SafeAreaView style={styles.safeArea}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <Pressable
            style={styles.backLink}
            onPress={() => setStep('courses')}
          >
            <Text style={styles.backLinkText}>← Back to Courses</Text>
          </Pressable>

          <View style={styles.brandHeader}>
            <Text style={styles.stepPill}>STEP 4 OF 4</Text>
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
              Select at least one interest below or add your own:
            </Text>

            <View style={styles.chipsWrap}>
              {availableInterests.map((interest) => {
                const active = selectedInterests.includes(interest);
                return (
                  <Pressable
                    key={interest}
                    style={[
                      styles.selectChip,
                      active && styles.selectChipCoralActive,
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
                styles.finishBtn,
                pressed && styles.btnPressed,
              ]}
              onPress={handleFinishAcademicSetup}
            >
              <Text style={styles.primaryButterBtnText}>
                Enter Study Room →
              </Text>
            </Pressable>
          </SectionCard>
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
  splashSafeArea: {
    flex: 1,
    backgroundColor: COLORS.cream,
  },
  splashPressable: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 28,
  },
  splashContent: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  splashBadge: {
    backgroundColor: COLORS.butterYellow,
    borderWidth: 1,
    borderColor: COLORS.butterYellowBorder,
    paddingHorizontal: 14,
    paddingVertical: 5,
    borderRadius: 999,
  },
  splashBadgeText: {
    fontSize: 10.5,
    fontFamily: FONTS.extraBold,
    letterSpacing: 1.4,
    color: COLORS.accentText,
  },
  splashWordmark: {
    fontSize: 48,
    fontFamily: FONTS.extraBold,
    letterSpacing: -1.2,
    color: COLORS.navy,
  },
  splashTagline: {
    fontSize: 14,
    fontFamily: FONTS.semiBold,
    color: COLORS.textMuted,
    textAlign: 'center',
    maxWidth: 270,
    lineHeight: 20,
  },
  splashContinuePill: {
    marginTop: 18,
    backgroundColor: COLORS.navy,
    paddingHorizontal: 22,
    paddingVertical: 11,
    borderRadius: 999,
  },
  splashContinueText: {
    fontSize: 13.5,
    fontFamily: FONTS.extraBold,
    color: COLORS.cream,
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 18,
    paddingBottom: 32,
    gap: 14,
  },
  backLink: {
    alignSelf: 'flex-start',
    paddingVertical: 4,
  },
  backLinkText: {
    fontSize: 13.5,
    fontFamily: FONTS.bold,
    color: COLORS.navy,
  },
  brandHeader: {
    alignItems: 'center',
    gap: 5,
    marginBottom: 4,
  },
  brandWordmarkSmall: {
    fontSize: 20,
    fontFamily: FONTS.extraBold,
    letterSpacing: -0.4,
    color: COLORS.sage,
  },
  stepPill: {
    fontSize: 10.5,
    fontFamily: FONTS.extraBold,
    letterSpacing: 1,
    color: COLORS.accentText,
    backgroundColor: COLORS.butterYellow,
    borderWidth: 1,
    borderColor: COLORS.butterYellowBorder,
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 999,
    overflow: 'hidden',
  },
  pageTitle: {
    fontSize: 24,
    fontFamily: FONTS.extraBold,
    color: COLORS.navy,
    textAlign: 'center',
  },
  pageSubtitle: {
    fontSize: 13,
    fontFamily: FONTS.regular,
    color: COLORS.textMuted,
    textAlign: 'center',
    lineHeight: 18,
    maxWidth: 320,
  },
  card: {
    gap: 11,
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
    color: COURSE_SELECTED_ORANGE,
  },
  helperText: {
    fontSize: 12.5,
    fontFamily: FONTS.regular,
    color: COLORS.textMuted,
    lineHeight: 18,
  },
  googleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    backgroundColor: COLORS.surface,
    borderWidth: 1.5,
    borderColor: COLORS.navy,
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 14,
  },
  googleIconBox: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: COLORS.butterYellow,
    borderWidth: 1,
    borderColor: COLORS.butterYellowBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  googleIconText: {
    fontSize: 13,
    fontFamily: FONTS.extraBold,
    color: COLORS.accentText,
  },
  googleBtnText: {
    fontSize: 14.5,
    fontFamily: FONTS.extraBold,
    color: COLORS.navy,
  },
  demoGoogleChip: {
    backgroundColor: COLORS.cream,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  demoGoogleChipActive: {
    backgroundColor: COLORS.butterYellowSoft,
    borderColor: COLORS.butterYellowBorder,
  },
  demoGoogleChipText: {
    fontSize: 11.5,
    fontFamily: FONTS.bold,
    color: COLORS.textMuted,
  },
  demoGoogleChipTextActive: {
    color: COLORS.accentText,
  },
  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 6,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: COLORS.border,
  },
  dividerText: {
    fontSize: 12,
    fontFamily: FONTS.bold,
    color: COLORS.textMuted,
  },
  savedQuickWrap: {
    gap: 6,
  },
  savedQuickLabel: {
    fontSize: 11.5,
    fontFamily: FONTS.bold,
    color: COLORS.textMuted,
  },
  savedAccountChip: {
    backgroundColor: COLORS.sageSoft,
    borderWidth: 1,
    borderColor: COLORS.sage,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  savedAccountChipText: {
    fontSize: 11.5,
    fontFamily: FONTS.bold,
    color: COLORS.sage,
  },
  fieldLabel: {
    fontSize: 12,
    fontFamily: FONTS.bold,
    color: COLORS.navy,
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
  passwordInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  passwordInput: {
    flex: 1,
  },
  toggleSecretBtn: {
    width: 44,
    height: 44,
    borderRadius: 10,
    backgroundColor: COLORS.surfaceSoft,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  accountSummaryBox: {
    backgroundColor: COLORS.sageSoft,
    borderWidth: 1,
    borderColor: COLORS.sage,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 2,
  },
  accountSummaryName: {
    fontSize: 14,
    fontFamily: FONTS.extraBold,
    color: COLORS.navy,
  },
  accountSummaryEmail: {
    fontSize: 12,
    fontFamily: FONTS.semiBold,
    color: COLORS.sage,
  },
  checklistWrap: {
    gap: 4,
    paddingVertical: 2,
  },
  checkItem: {
    fontSize: 12,
    fontFamily: FONTS.semiBold,
    color: COLORS.textMuted,
  },
  checkItemPassed: {
    color: COLORS.sage,
    fontFamily: FONTS.bold,
  },
  pickerContainer: {
    backgroundColor: COLORS.cream,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    overflow: 'hidden',
  },
  picker: {
    color: COLORS.navy,
  },
  selectedPreviewPill: {
    backgroundColor: COLORS.butterYellowSoft,
    borderWidth: 1,
    borderColor: COLORS.butterYellowBorder,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  selectedPreviewText: {
    fontSize: 12.5,
    fontFamily: FONTS.bold,
    color: COLORS.accentText,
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
    backgroundColor: COLORS.cream,
    borderWidth: 1.5,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  courseButtonSelected: {
    backgroundColor: COURSE_SELECTED_ORANGE,
    borderColor: COURSE_SELECTED_ORANGE,
  },
  courseButtonPressed: {
    opacity: 0.9,
    transform: [{ scale: 0.98 }],
  },
  courseButtonText: {
    fontSize: 13.5,
    fontFamily: FONTS.extraBold,
    color: COLORS.navy,
    textAlign: 'center',
  },
  courseButtonTextSelected: {
    color: '#FFFFFF',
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
    backgroundColor: COLORS.cream,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  selectChipCoralActive: {
    backgroundColor: COLORS.butterYellow,
    borderColor: COLORS.butterYellowBorder,
  },
  selectChipText: {
    fontSize: 12.5,
    fontFamily: FONTS.bold,
    color: COLORS.navy,
  },
  selectChipTextActive: {
    color: COLORS.accentText,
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
    backgroundColor: COLORS.navy,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 10,
  },
  addChipBtnText: {
    fontSize: 12.5,
    fontFamily: FONTS.extraBold,
    color: COLORS.surface,
  },
  primaryNavyBtn: {
    backgroundColor: COLORS.navy,
    borderRadius: 12,
    paddingVertical: 13,
    alignItems: 'center',
    marginTop: 4,
  },
  primaryCoralBtn: {
    backgroundColor: COLORS.butterYellow,
    borderWidth: 1,
    borderColor: COLORS.butterYellowBorder,
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
    marginTop: 4,
  },
  primarySageBtn: {
    backgroundColor: COLORS.butterYellow,
    borderWidth: 1,
    borderColor: COLORS.butterYellowBorder,
    borderRadius: 12,
    paddingVertical: 13,
    alignItems: 'center',
    marginTop: 4,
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
  finishBtn: {
    marginTop: 4,
  },
  primaryBtnText: {
    fontSize: 14,
    fontFamily: FONTS.extraBold,
    color: COLORS.surface,
  },
  primaryButterBtnText: {
    fontSize: 14,
    fontFamily: FONTS.extraBold,
    color: COLORS.accentText,
  },
  btnPressed: {
    opacity: 0.9,
    transform: [{ scale: 0.985 }],
  },
  errorText: {
    fontSize: 12,
    fontFamily: FONTS.bold,
    color: COLORS.danger,
  },
});
