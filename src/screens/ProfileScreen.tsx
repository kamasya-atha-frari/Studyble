import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { AmbientMixerBar, getAmbientSummary } from '../components/AmbientMixerBar';
import { ProQuizModal } from '../components/ProQuizModal';
import { SectionCard } from '../components/SectionCard';
import { StudyReceiptModal } from '../components/StudyReceiptModal';
import { COLORS } from '../theme/tokens';
import { StudyProfileState } from '../types/studyble';
import {
  DAILY_VERIFIED_LIMIT_LOW_LEVEL,
  PRIVATE_HELP_REWARD_POINTS,
  QNA_VERIFIED_ANSWER_POINTS,
  getPeerCooldownRemainingMs,
  getProgressionInfo,
  getTodayVerifiedCount,
  isSubjectToDailyVerifiedCap,
} from '../utils/progression';

interface ProfileScreenProps {
  profile: StudyProfileState;
  joinedRoomsCount: number;
  questionsCount: number;
  onUpdateProfile: (next: Partial<StudyProfileState>) => void;
  onSignOutToGuest: () => void;
  onSignInAccount: (email: string, displayName: string) => void;
  onUnlockBadge: (badgeName: string) => void;
  onResetAll: () => void;
}

const FOCUS_OPTIONS = [15, 25, 45, 50];

function parseTagList(raw: string): string[] {
  return Array.from(
    new Set(
      raw
        .split(',')
        .map((item) => item.trim())
        .filter((item) => item.length > 0)
    )
  );
}

export function ProfileScreen({
  profile,
  joinedRoomsCount,
  questionsCount,
  onUpdateProfile,
  onSignOutToGuest,
  onSignInAccount,
  onUnlockBadge,
  onResetAll,
}: ProfileScreenProps) {
  const [nameInput, setNameInput] = useState<string>(profile.studentName);
  const [emailInput, setEmailInput] = useState<string>(profile.accountEmail);
  const [jurusanInput, setJurusanInput] = useState<string>(profile.jurusan);
  const [coursesInput, setCoursesInput] = useState<string>(
    profile.courses.join(', ')
  );
  const [interestsInput, setInterestsInput] = useState<string>(
    profile.interests.join(', ')
  );
  const [goalInput, setGoalInput] = useState<string>(profile.goal);
  const [motifInput, setMotifInput] = useState<string>(profile.privateChatMotif);

  const [quizVisible, setQuizVisible] = useState<boolean>(false);
  const [receiptVisible, setReceiptVisible] = useState<boolean>(false);
  const [mixerExpanded, setMixerExpanded] = useState<boolean>(false);

  const [signOutConfirmVisible, setSignOutConfirmVisible] =
    useState<boolean>(false);
  const [signInModalVisible, setSignInModalVisible] = useState<boolean>(false);
  const [signInEmailDraft, setSignInEmailDraft] = useState<string>(
    profile.accountEmail || 'student.member@studyble.edu'
  );
  const [signInNameDraft, setSignInNameDraft] = useState<string>(
    profile.accountProvider === 'guest' ? 'Student Member' : profile.studentName
  );
  const [signInError, setSignInError] = useState<string>('');

  const [savedNotice, setSavedNotice] = useState<string>('');
  const [accountNotice, setAccountNotice] = useState<string>('');
  const [errorMsg, setErrorMsg] = useState<string>('');

  const savedTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const accountTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (savedTimerRef.current) clearTimeout(savedTimerRef.current);
      if (accountTimerRef.current) clearTimeout(accountTimerRef.current);
    };
  }, []);

  useEffect(() => {
    setNameInput(profile.studentName);
    setEmailInput(profile.accountEmail);
    setJurusanInput(profile.jurusan);
    setCoursesInput(profile.courses.join(', '));
    setInterestsInput(profile.interests.join(', '));
    setGoalInput(profile.goal);
    setMotifInput(profile.privateChatMotif);
  }, [
    profile.studentName,
    profile.accountEmail,
    profile.jurusan,
    profile.courses,
    profile.interests,
    profile.goal,
    profile.privateChatMotif,
  ]);

  const isGuestAccount = profile.accountProvider === 'guest';

  const progression = useMemo(
    () => getProgressionInfo(profile.points),
    [profile.points]
  );

  const todayVerifiedCount = useMemo(
    () =>
      getTodayVerifiedCount(
        profile.dailyVerifiedDate,
        profile.dailyVerifiedCount
      ),
    [profile.dailyVerifiedDate, profile.dailyVerifiedCount]
  );
  const hasDailyCap = isSubjectToDailyVerifiedCap(progression.level);

  const activeCooldownCount = useMemo(() => {
    const now = Date.now();
    return Object.keys(profile.privateChatCooldowns).filter(
      (peerId) =>
        getPeerCooldownRemainingMs(profile.privateChatCooldowns, peerId, now) > 0
    ).length;
  }, [profile.privateChatCooldowns]);

  const showSavedNotice = (message: string) => {
    if (savedTimerRef.current) clearTimeout(savedTimerRef.current);
    setSavedNotice(message);
    savedTimerRef.current = setTimeout(() => {
      savedTimerRef.current = null;
      setSavedNotice('');
    }, 2400);
  };

  const showAccountNotice = (message: string) => {
    if (accountTimerRef.current) clearTimeout(accountTimerRef.current);
    setAccountNotice(message);
    accountTimerRef.current = setTimeout(() => {
      accountTimerRef.current = null;
      setAccountNotice('');
    }, 3000);
  };

  const handleSaveProfile = () => {
    const cleanName = nameInput.trim();
    const cleanJurusan = jurusanInput.trim();
    const cleanGoal = goalInput.trim();
    const cleanEmail = emailInput.trim();

    if (!cleanName || !cleanJurusan || !cleanGoal) {
      setErrorMsg('Please fill in your username, major, and study goal.');
      return;
    }

    if (!isGuestAccount && cleanEmail && !cleanEmail.includes('@')) {
      setErrorMsg('Please enter a valid account email address.');
      return;
    }

    onUpdateProfile({
      studentName: cleanName,
      accountEmail: isGuestAccount ? '' : cleanEmail || profile.accountEmail,
      jurusan: cleanJurusan,
      courses: parseTagList(coursesInput),
      interests: parseTagList(interestsInput),
      goal: cleanGoal,
      privateChatMotif: motifInput.trim() || profile.privateChatMotif,
    });
    setErrorMsg('');
    showSavedNotice('Account & academic details saved locally.');
  };

  const handleConfirmSignOut = () => {
    setSignOutConfirmVisible(false);
    onSignOutToGuest();
    showAccountNotice('Signed out. Switched to Guest Demo account.');
  };

  const handleOpenSignIn = () => {
    setSignInEmailDraft(profile.accountEmail || 'student.member@studyble.edu');
    setSignInNameDraft(
      profile.studentName === 'Guest Student'
        ? 'Student Member'
        : profile.studentName
    );
    setSignInError('');
    setSignInModalVisible(true);
  };

  const handleSubmitSignIn = () => {
    const cleanEmail = signInEmailDraft.trim();
    const cleanName = signInNameDraft.trim();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      setSignInError('Please enter a valid Google account email.');
      return;
    }
    if (!cleanName) {
      setSignInError('Please enter your username.');
      return;
    }
    onSignInAccount(cleanEmail, cleanName);
    setSignInModalVisible(false);
    setSignInError('');
    showAccountNotice(`Signed in with Google (${cleanEmail}).`);
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.container}>
        <Text style={styles.headerTitle}>Profile & Privacy</Text>
        <Text style={styles.headerSubtitle}>
          Manage your account, academic info, privacy controls & progression
        </Text>

        {/* Hero Progression Card */}
        <SectionCard style={styles.heroCard}>
          <View style={styles.heroTopRow}>
            <Text style={styles.rankBadge}>
              {progression.rankTitle.toUpperCase()} · LEVEL {progression.level}
            </Text>
            <Text style={styles.pointsChip}>{profile.points} pts</Text>
          </View>

          <Text style={styles.studentName}>{profile.studentName}</Text>
          <Text style={styles.jurusanText}>{profile.jurusan}</Text>
          <Text style={styles.accountHeroMeta}>
            {isGuestAccount
              ? 'Guest Demo Account (local only)'
              : `${profile.accountLabel} · ${profile.accountEmail}`}
          </Text>
          <Text style={styles.goalPreview}>“{profile.goal}”</Text>

          {/* Level Progress Bar */}
          <View style={styles.progressSection}>
            <View style={styles.progressMetaRow}>
              <Text style={styles.progressLabel}>
                {progression.pointsInCurrentLevel}/10 pts to Level{' '}
                {progression.level + 1}
              </Text>
              <Text style={styles.progressHint}>{progression.nextRankHint}</Text>
            </View>
            <View style={styles.progressTrack}>
              <View
                style={[
                  styles.progressFill,
                  { width: `${progression.progressPercent}%` },
                ]}
              />
            </View>
            <Text style={styles.tierLegend}>
              0–9 pts: Learner · 10–100 pts: Helper · 110+ pts: Pro Helper
            </Text>
          </View>

          <View style={styles.statsRow}>
            <View style={styles.statBox}>
              <Text style={styles.statValue}>
                {profile.completedFocusMinutes}m
              </Text>
              <Text style={styles.statLabel}>Focus Time</Text>
            </View>
            <View style={styles.statBox}>
              <Text style={styles.statValue}>{profile.completedSessions}</Text>
              <Text style={styles.statLabel}>Sessions</Text>
            </View>
            <View style={styles.statBox}>
              <Text style={styles.statValue}>{joinedRoomsCount}</Text>
              <Text style={styles.statLabel}>Rooms</Text>
            </View>
            <View style={styles.statBox}>
              <Text style={styles.statValue}>{questionsCount}</Text>
              <Text style={styles.statLabel}>Q&A</Text>
            </View>
          </View>

          <Pressable
            style={styles.receiptLaunchBtn}
            onPress={() => setReceiptVisible(true)}
            accessibilityRole="button"
            accessibilityLabel="Open Study Receipt"
          >
            <Text style={styles.receiptLaunchText}>🧾 Study Receipt</Text>
          </Pressable>
        </SectionCard>

        {/* Account & Academic Profile Section */}
        <SectionCard style={styles.settingCard}>
          <View style={styles.sectionHeaderRow}>
            <Text style={styles.sectionLabel}>ACCOUNT & ACADEMIC PROFILE</Text>
            <View
              style={[
                styles.accountStatusPill,
                isGuestAccount && styles.accountStatusPillGuest,
              ]}
            >
              <Text
                style={[
                  styles.accountStatusText,
                  isGuestAccount && styles.accountStatusTextGuest,
                ]}
              >
                {isGuestAccount ? 'Guest Demo' : 'Google Connected'}
              </Text>
            </View>
          </View>

          <View style={styles.accountBanner}>
            <View style={styles.accountBannerCopy}>
              <Text style={styles.accountBannerTitle}>
                {isGuestAccount
                  ? 'Using Guest / Demo Account'
                  : profile.accountLabel}
              </Text>
              <Text style={styles.accountBannerSub} numberOfLines={1}>
                {isGuestAccount
                  ? 'Sign in with a Google account label to personalize your academic profile.'
                  : profile.accountEmail}
              </Text>
            </View>

            {isGuestAccount ? (
              <Pressable
                style={styles.signInBtn}
                onPress={handleOpenSignIn}
                accessibilityRole="button"
                accessibilityLabel="Sign in with Google account"
              >
                <Text style={styles.signInBtnText}>Sign In</Text>
              </Pressable>
            ) : (
              <Pressable
                style={styles.signOutBtn}
                onPress={() => setSignOutConfirmVisible(true)}
                accessibilityRole="button"
                accessibilityLabel="Sign out and switch to Guest Demo account"
              >
                <Text style={styles.signOutBtnText}>Sign Out</Text>
              </Pressable>
            )}
          </View>

          {accountNotice ? (
            <Text style={styles.noticeText}>{accountNotice}</Text>
          ) : null}

          {!isGuestAccount ? (
            <>
              <Text style={styles.fieldLabel}>Account Email</Text>
              <TextInput
                style={styles.input}
                value={emailInput}
                onChangeText={(text) => {
                  setEmailInput(text);
                  if (errorMsg) setErrorMsg('');
                }}
                placeholder="name@university.edu"
                placeholderTextColor={COLORS.textMuted}
                keyboardType="email-address"
                autoCapitalize="none"
              />
            </>
          ) : null}

          <Text style={styles.fieldLabel}>Username</Text>
          <TextInput
            style={styles.input}
            value={nameInput}
            onChangeText={(text) => {
              setNameInput(text);
              if (errorMsg) setErrorMsg('');
            }}
            placeholder="Your username"
            placeholderTextColor={COLORS.textMuted}
          />

          <Text style={styles.fieldLabel}>Major</Text>
          <TextInput
            style={styles.input}
            value={jurusanInput}
            onChangeText={(text) => {
              setJurusanInput(text);
              if (errorMsg) setErrorMsg('');
            }}
            placeholder="e.g. Information Systems Management"
            placeholderTextColor={COLORS.textMuted}
          />

          <Text style={styles.fieldLabel}>
            Specialization / Courses (comma-separated)
          </Text>
          <TextInput
            style={styles.input}
            value={coursesInput}
            onChangeText={setCoursesInput}
            placeholder="e.g. Statistics, Data Structures, Calculus II"
            placeholderTextColor={COLORS.textMuted}
          />
          {profile.courses.length > 0 ? (
            <View style={styles.tagsWrap}>
              {profile.courses.map((course) => (
                <View key={course} style={styles.tagPill}>
                  <Text style={styles.tagPillText}>{course}</Text>
                </View>
              ))}
            </View>
          ) : null}

          <Text style={styles.fieldLabel}>Interests (comma-separated)</Text>
          <TextInput
            style={styles.input}
            value={interestsInput}
            onChangeText={setInterestsInput}
            placeholder="e.g. Study Habits, UI Design, Reading"
            placeholderTextColor={COLORS.textMuted}
          />
          {profile.interests.length > 0 ? (
            <View style={styles.tagsWrap}>
              {profile.interests.map((interest) => (
                <View key={interest} style={styles.interestPill}>
                  <Text style={styles.interestPillText}>{interest}</Text>
                </View>
              ))}
            </View>
          ) : null}

          <Text style={styles.fieldLabel}>Current Study Goal</Text>
          <TextInput
            style={[styles.input, styles.multilineInput]}
            value={goalInput}
            onChangeText={(text) => {
              setGoalInput(text);
              if (errorMsg) setErrorMsg('');
            }}
            placeholder="What do you want to finish today?"
            placeholderTextColor={COLORS.textMuted}
            multiline
          />

          <Pressable style={styles.saveBtn} onPress={handleSaveProfile}>
            <Text style={styles.saveBtnText}>Save Account & Profile</Text>
          </Pressable>

          {errorMsg ? <Text style={styles.errorText}>{errorMsg}</Text> : null}
          {savedNotice ? (
            <Text style={styles.noticeText}>{savedNotice}</Text>
          ) : null}
        </SectionCard>

        {/* Privacy & Ask Controls */}
        <SectionCard style={styles.settingCard}>
          <Text style={styles.sectionLabel}>PRIVACY CONTROLS</Text>

          <View style={styles.switchHeaderRow}>
            <View style={styles.switchCopy}>
              <Text style={styles.switchTitle}>
                “Ask” / Private Chat Availability
              </Text>
              <Text style={styles.switchStatusText}>
                {profile.privateChatEnabled
                  ? 'ON — Peers can send you 1-on-1 Ask study questions'
                  : 'OFF — Quiet study mode (Ask button hidden)'}
              </Text>
            </View>
            <Switch
              value={profile.privateChatEnabled}
              onValueChange={(value) =>
                onUpdateProfile({ privateChatEnabled: value })
              }
              trackColor={{ false: COLORS.border, true: COLORS.sage }}
              thumbColor={COLORS.surface}
            />
          </View>

          {profile.privateChatEnabled ? (
            <>
              <Text style={styles.fieldLabel}>Ask Topic / Motif</Text>
              <TextInput
                style={styles.input}
                value={motifInput}
                onChangeText={setMotifInput}
                onEndEditing={() =>
                  onUpdateProfile({
                    privateChatMotif:
                      motifInput.trim() || profile.privateChatMotif,
                  })
                }
                placeholder="e.g. Ready to help with Statistics & Math"
                placeholderTextColor={COLORS.textMuted}
              />
            </>
          ) : null}

          {activeCooldownCount > 0 ? (
            <View style={styles.cooldownSummaryPill}>
              <Text style={styles.cooldownSummaryText}>
                ⏳ {activeCooldownCount} peer
                {activeCooldownCount > 1 ? 's' : ''} currently in 24h
                anti-farming cooldown
              </Text>
            </View>
          ) : null}

          <View style={styles.privacyDefaultsBox}>
            <Text style={styles.privacyDefaultsHeading}>
              Camera & Room Privacy Defaults
            </Text>
            <Text style={styles.privacyBullet}>
              • Cameras always start <Text style={styles.ruleBold}>OFF</Text>{' '}
              (Avatar mode) when entering any live room and turn off immediately
              when leaving or switching screens.
            </Text>
            <Text style={styles.privacyBullet}>
              • A confirmation warning appears before turning on{' '}
              <Text style={styles.ruleBold}>Camera</Text> (front-only Face) or{' '}
              <Text style={styles.ruleBold}>Desk</Text> (rear default with
              front/back flip).
            </Text>
            <Text style={styles.privacyBullet}>
              • Online participant counts stay hidden across rooms to preserve a
              calm, distraction-free study space.
            </Text>
          </View>
        </SectionCard>

        {/* Specialist "Pro At" Certification Badges */}
        <SectionCard style={styles.settingCard}>
          <View style={styles.sectionHeaderRow}>
            <Text style={styles.sectionLabel}>SPECIALIST BADGES (“PRO AT”)</Text>
            <Pressable
              style={styles.quizBtn}
              onPress={() => setQuizVisible(true)}
            >
              <Text style={styles.quizBtnText}>Take Mini-Quiz</Text>
            </Pressable>
          </View>

          <Text style={styles.storageHint}>
            Score at least 4/5 in a short Statistics or Math quiz to earn a
            specialist badge shown on your profile and live room card.
          </Text>

          {profile.specialistBadges.length > 0 ? (
            <View style={styles.badgesWrap}>
              {profile.specialistBadges.map((badge) => (
                <View key={badge} style={styles.badgePill}>
                  <Text style={styles.badgePillText}>✦ {badge}</Text>
                </View>
              ))}
            </View>
          ) : (
            <View style={styles.noBadgeBox}>
              <Text style={styles.noBadgeText}>
                No specialist badges unlocked yet — try the Statistics or Math
                mini-quiz!
              </Text>
            </View>
          )}
        </SectionCard>

        {/* Default Focus Duration */}
        <SectionCard style={styles.settingCard}>
          <Text style={styles.sectionLabel}>DEFAULT FOCUS DURATION</Text>
          <View style={styles.optionsRow}>
            {FOCUS_OPTIONS.map((mins) => {
              const active = profile.defaultFocusMinutes === mins;
              return (
                <Pressable
                  key={mins}
                  style={[styles.optionBtn, active && styles.optionBtnActive]}
                  onPress={() =>
                    onUpdateProfile({ defaultFocusMinutes: mins })
                  }
                >
                  <Text
                    style={[
                      styles.optionText,
                      active && styles.optionTextActive,
                    ]}
                  >
                    {mins} min
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </SectionCard>

        {/* Ambient Sound Preferences */}
        <SectionCard style={styles.settingCard}>
          <View style={styles.sectionHeaderRow}>
            <Text style={styles.sectionLabel}>AMBIENT SOUND MIXER</Text>
            <Pressable
              style={styles.quizBtn}
              onPress={() => setMixerExpanded((prev) => !prev)}
            >
              <Text style={styles.quizBtnText}>
                {mixerExpanded ? 'Hide Mixer' : 'Adjust Mix'}
              </Text>
            </Pressable>
          </View>
          <Text style={styles.storageHint}>
            Current mix: {getAmbientSummary(profile.ambientMixer)} (persisted
            automatically across live rooms).
          </Text>
          <AmbientMixerBar
            mixer={profile.ambientMixer}
            expanded={mixerExpanded}
            onToggleExpand={() => setMixerExpanded((prev) => !prev)}
            onChange={(ambientMixer) => onUpdateProfile({ ambientMixer })}
          />
        </SectionCard>

        {/* Privacy Summary, FAQ & Anti-Farming Rules */}
        <SectionCard style={styles.settingCard}>
          <Text style={styles.sectionLabel}>PRIVACY FAQ & RULES</Text>

          <View style={styles.rulesList}>
            <Text style={styles.ruleItem}>
              • <Text style={styles.ruleBold}>Local Storage (AsyncStorage):</Text>{' '}
              Your account profile, rooms, Peer Q&A history, specialist badges,
              ambient mix, and cooldowns are saved locally on your device via
              AsyncStorage.
            </Text>
            <Text style={styles.ruleItem}>
              • <Text style={styles.ruleBold}>Camera & Screen Privacy:</Text>{' '}
              Cameras default to OFF and require explicit confirmation before
              turning on; leaving a live room unmounts camera and screen-share
              immediately.
            </Text>
            <Text style={styles.ruleItem}>
              • <Text style={styles.ruleBold}>Verified Completion:</Text> In
              Private Chat, “Complete Verified” appears only after the peer
              replies with an answer and the questioner marks it as correct (+
              {PRIVATE_HELP_REWARD_POINTS} pts, 24h cooldown per peer). Verified
              Q&A answers award +{QNA_VERIFIED_ANSWER_POINTS} pt. Pomodoro
              timers award 0 pts.
            </Text>
            <Text style={styles.ruleItem}>
              • <Text style={styles.ruleBold}>Question Lock & Once-Per-Person:</Text>{' '}
              Each user can verify a given answer only once, and Levels 1–10 are
              capped at {DAILY_VERIFIED_LIMIT_LOW_LEVEL} verified answers per
              calendar day.
            </Text>
          </View>

          {hasDailyCap ? (
            <View style={styles.dailyCapPill}>
              <Text style={styles.dailyCapText}>
                Today’s verified answers (Lv.{progression.level}):{' '}
                {todayVerifiedCount} / {DAILY_VERIFIED_LIMIT_LOW_LEVEL}
              </Text>
            </View>
          ) : null}

          <Pressable style={styles.resetBtn} onPress={onResetAll}>
            <Text style={styles.resetBtnText}>Reset Local Demo Data</Text>
          </Pressable>
        </SectionCard>
      </ScrollView>

      {/* Sign Out Confirmation Modal */}
      <Modal
        visible={signOutConfirmVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setSignOutConfirmVisible(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalEyebrow}>ACCOUNT</Text>
            <Text style={styles.modalTitle}>Sign Out of Studyble?</Text>
            <Text style={styles.modalBody}>
              Signing out returns you to the login screen so you can sign back in
              with your email & password or create a new Google account. Your
              saved credentials remain stored locally on this device.
            </Text>
            <View style={styles.modalActions}>
              <Pressable
                style={styles.modalCancelBtn}
                onPress={() => setSignOutConfirmVisible(false)}
              >
                <Text style={styles.modalCancelText}>Cancel</Text>
              </Pressable>
              <Pressable
                style={styles.modalDangerBtn}
                onPress={handleConfirmSignOut}
              >
                <Text style={styles.modalDangerText}>Sign Out</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      {/* Sign In with Google Account Modal */}
      <Modal
        visible={signInModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setSignInModalVisible(false)}
      >
        <KeyboardAvoidingView
          style={styles.modalBackdrop}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <View style={styles.modalCard}>
            <Text style={styles.modalEyebrow}>SIGN IN</Text>
            <Text style={styles.modalTitle}>Connect Google Account</Text>
            <Text style={styles.modalBody}>
              Enter your Google account email and username to save them locally
              with your study profile.
            </Text>

            <Text style={styles.fieldLabel}>Google Email</Text>
            <TextInput
              style={styles.input}
              value={signInEmailDraft}
              onChangeText={(text) => {
                setSignInEmailDraft(text);
                if (signInError) setSignInError('');
              }}
              placeholder="you@gmail.com"
              placeholderTextColor={COLORS.textMuted}
              keyboardType="email-address"
              autoCapitalize="none"
            />

            <Text style={styles.fieldLabel}>Username</Text>
            <TextInput
              style={styles.input}
              value={signInNameDraft}
              onChangeText={(text) => {
                setSignInNameDraft(text);
                if (signInError) setSignInError('');
              }}
              placeholder="Your username"
              placeholderTextColor={COLORS.textMuted}
            />

            {signInError ? (
              <Text style={styles.errorText}>{signInError}</Text>
            ) : null}

            <View style={styles.modalActions}>
              <Pressable
                style={styles.modalCancelBtn}
                onPress={() => setSignInModalVisible(false)}
              >
                <Text style={styles.modalCancelText}>Cancel</Text>
              </Pressable>
              <Pressable
                style={styles.modalConfirmBtn}
                onPress={handleSubmitSignIn}
              >
                <Text style={styles.modalConfirmText}>Sign In</Text>
              </Pressable>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      <ProQuizModal
        visible={quizVisible}
        unlockedBadges={profile.specialistBadges}
        onClose={() => setQuizVisible(false)}
        onUnlockBadge={onUnlockBadge}
      />

      <StudyReceiptModal
        visible={receiptVisible}
        profile={profile}
        onClose={() => setReceiptVisible(false)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: COLORS.cream,
  },
  container: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 28,
    gap: 12,
  },
  headerTitle: {
    fontSize: 26,
    fontWeight: '800',
    color: COLORS.navy,
  },
  headerSubtitle: {
    fontSize: 13.5,
    color: COLORS.textMuted,
    marginBottom: 4,
  },
  heroCard: {
    backgroundColor: COLORS.navy,
    borderColor: COLORS.navy,
    gap: 6,
  },
  heroTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  rankBadge: {
    fontSize: 12,
    fontWeight: '800',
    color: COLORS.coral,
    letterSpacing: 0.8,
  },
  pointsChip: {
    fontSize: 12,
    fontWeight: '800',
    color: COLORS.cream,
    backgroundColor: COLORS.navySoft,
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 999,
  },
  studentName: {
    fontSize: 22,
    fontWeight: '800',
    color: COLORS.surface,
  },
  jurusanText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#A7D7D2',
  },
  accountHeroMeta: {
    fontSize: 11.5,
    fontWeight: '600',
    color: '#CBD5E1',
  },
  goalPreview: {
    fontSize: 12,
    fontStyle: 'italic',
    color: COLORS.cream,
  },
  progressSection: {
    marginTop: 6,
    marginBottom: 8,
    gap: 5,
  },
  progressMetaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  progressLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.surface,
  },
  progressHint: {
    fontSize: 11,
    color: '#CBD5E1',
  },
  progressTrack: {
    height: 7,
    backgroundColor: COLORS.navySoft,
    borderRadius: 999,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: COLORS.coral,
    borderRadius: 999,
  },
  tierLegend: {
    fontSize: 10,
    color: '#94A3B8',
    fontWeight: '600',
  },
  statsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  statBox: {
    flex: 1,
    backgroundColor: COLORS.navySoft,
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: 'center',
  },
  statValue: {
    fontSize: 18,
    fontWeight: '800',
    color: COLORS.surface,
  },
  statLabel: {
    fontSize: 11,
    color: COLORS.cream,
    marginTop: 2,
  },
  receiptLaunchBtn: {
    marginTop: 8,
    backgroundColor: COLORS.coral,
    paddingVertical: 10,
    borderRadius: 10,
    alignItems: 'center',
  },
  receiptLaunchText: {
    fontSize: 13,
    fontWeight: '800',
    color: COLORS.surface,
  },
  settingCard: {
    gap: 9,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  sectionLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.sage,
    letterSpacing: 0.7,
  },
  accountStatusPill: {
    backgroundColor: COLORS.sageSoft,
    borderWidth: 1,
    borderColor: COLORS.sage,
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 999,
  },
  accountStatusPillGuest: {
    backgroundColor: COLORS.surfaceSoft,
    borderColor: COLORS.border,
  },
  accountStatusText: {
    fontSize: 10.5,
    fontWeight: '800',
    color: COLORS.sage,
  },
  accountStatusTextGuest: {
    color: COLORS.textMuted,
  },
  accountBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    backgroundColor: COLORS.surfaceSoft,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  accountBannerCopy: {
    flex: 1,
    gap: 2,
  },
  accountBannerTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: COLORS.navy,
  },
  accountBannerSub: {
    fontSize: 11.5,
    color: COLORS.textMuted,
  },
  signInBtn: {
    backgroundColor: COLORS.navy,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 9,
  },
  signInBtnText: {
    fontSize: 12,
    fontWeight: '800',
    color: COLORS.surface,
  },
  signOutBtn: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.coral,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 9,
  },
  signOutBtnText: {
    fontSize: 12,
    fontWeight: '800',
    color: COLORS.coral,
  },
  tagsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  tagPill: {
    backgroundColor: COLORS.sageSoft,
    paddingHorizontal: 9,
    paddingVertical: 3.5,
    borderRadius: 999,
  },
  tagPillText: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.sage,
  },
  interestPill: {
    backgroundColor: COLORS.coralSoft,
    paddingHorizontal: 9,
    paddingVertical: 3.5,
    borderRadius: 999,
  },
  interestPillText: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.coral,
  },
  quizBtn: {
    backgroundColor: COLORS.coral,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
  },
  quizBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.surface,
  },
  badgesWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  badgePill: {
    backgroundColor: COLORS.sageSoft,
    borderWidth: 1,
    borderColor: COLORS.sage,
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: 999,
  },
  badgePillText: {
    fontSize: 12,
    fontWeight: '800',
    color: COLORS.sage,
  },
  noBadgeBox: {
    backgroundColor: COLORS.surfaceSoft,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: COLORS.border,
    borderRadius: 10,
    padding: 10,
  },
  noBadgeText: {
    fontSize: 12,
    color: COLORS.textMuted,
  },
  switchHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 10,
  },
  switchCopy: {
    flex: 1,
    gap: 2,
  },
  switchTitle: {
    fontSize: 13.5,
    fontWeight: '800',
    color: COLORS.navy,
  },
  switchStatusText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textMuted,
  },
  privacyDefaultsBox: {
    backgroundColor: COLORS.surfaceSoft,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    padding: 11,
    gap: 5,
    marginTop: 2,
  },
  privacyDefaultsHeading: {
    fontSize: 12,
    fontWeight: '800',
    color: COLORS.navy,
    marginBottom: 2,
  },
  privacyBullet: {
    fontSize: 11.5,
    color: COLORS.textPrimary,
    lineHeight: 17,
  },
  cooldownSummaryPill: {
    backgroundColor: COLORS.surfaceSoft,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 9,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  cooldownSummaryText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textMuted,
  },
  rulesList: {
    gap: 7,
  },
  ruleItem: {
    fontSize: 12,
    color: COLORS.textPrimary,
    lineHeight: 18,
  },
  ruleBold: {
    fontWeight: '800',
    color: COLORS.navy,
  },
  dailyCapPill: {
    backgroundColor: COLORS.sageSoft,
    borderWidth: 1,
    borderColor: COLORS.sage,
    borderRadius: 9,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  dailyCapText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.sage,
  },
  fieldLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.navy,
  },
  input: {
    backgroundColor: COLORS.surfaceSoft,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 14,
    color: COLORS.textPrimary,
  },
  multilineInput: {
    minHeight: 58,
    textAlignVertical: 'top',
  },
  saveBtn: {
    alignSelf: 'flex-start',
    backgroundColor: COLORS.sage,
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 10,
    marginTop: 4,
  },
  saveBtnText: {
    color: COLORS.surface,
    fontWeight: '700',
    fontSize: 13,
  },
  errorText: {
    fontSize: 12,
    color: COLORS.danger,
    fontWeight: '600',
  },
  noticeText: {
    fontSize: 12,
    color: COLORS.success,
    fontWeight: '600',
  },
  optionsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  optionBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surfaceSoft,
    alignItems: 'center',
  },
  optionBtnActive: {
    backgroundColor: COLORS.coral,
    borderColor: COLORS.coral,
  },
  optionText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  optionTextActive: {
    color: COLORS.surface,
  },
  storageHint: {
    fontSize: 13,
    color: COLORS.textMuted,
    lineHeight: 18,
  },
  resetBtn: {
    alignSelf: 'flex-start',
    marginTop: 4,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: COLORS.coral,
  },
  resetBtnText: {
    color: COLORS.coral,
    fontWeight: '700',
    fontSize: 13,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    justifyContent: 'center',
    padding: 20,
  },
  modalCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 18,
    gap: 10,
  },
  modalEyebrow: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.9,
    color: COLORS.sage,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: COLORS.navy,
  },
  modalBody: {
    fontSize: 13,
    color: COLORS.textMuted,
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
    fontWeight: '700',
    color: COLORS.navy,
  },
  modalConfirmBtn: {
    backgroundColor: COLORS.sage,
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 10,
  },
  modalConfirmText: {
    fontSize: 13,
    fontWeight: '800',
    color: COLORS.surface,
  },
  modalDangerBtn: {
    backgroundColor: COLORS.coral,
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 10,
  },
  modalDangerText: {
    fontSize: 13,
    fontWeight: '800',
    color: COLORS.surface,
  },
});
