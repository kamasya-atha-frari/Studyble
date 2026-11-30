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
import { Ionicons } from '@expo/vector-icons';
import { AmbientMixerBar, getAmbientSummary } from '../components/AmbientMixerBar';
import { ProQuizModal } from '../components/ProQuizModal';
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

type FolderItemKey =
  | 'academic'
  | 'privateChat'
  | 'studyPrefs'
  | 'progress'
  | 'badges'
  | 'privacyDefaults'
  | 'faqRules';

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
  const [majorInput, setMajorInput] = useState<string>(profile.jurusan);
  const [coursesInput, setCoursesInput] = useState<string>(
    profile.courses.join(', ')
  );
  const [interestsInput, setInterestsInput] = useState<string>(
    profile.interests.join(', ')
  );
  const [goalInput, setGoalInput] = useState<string>(profile.goal);
  const [motifInput, setMotifInput] = useState<string>(profile.privateChatMotif);

  const [expandedItems, setExpandedItems] = useState<
    Record<FolderItemKey, boolean>
  >({
    academic: false,
    privateChat: false,
    studyPrefs: false,
    progress: false,
    badges: false,
    privacyDefaults: false,
    faqRules: false,
  });

  const [quizVisible, setQuizVisible] = useState<boolean>(false);
  const [receiptVisible, setReceiptVisible] = useState<boolean>(false);
  const [mixerExpanded, setMixerExpanded] = useState<boolean>(false);

  const [signOutConfirmVisible, setSignOutConfirmVisible] =
    useState<boolean>(false);
  const [resetConfirmVisible, setResetConfirmVisible] =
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
    setMajorInput(profile.jurusan);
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

  const toggleFolderItem = (key: FolderItemKey) => {
    setExpandedItems((prev) => ({
      ...prev,
      [key]: !prev[key],
    }));
  };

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
    const cleanMajor = majorInput.trim();
    const cleanGoal = goalInput.trim();
    const cleanEmail = emailInput.trim();

    if (!cleanName || !cleanMajor || !cleanGoal) {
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
      jurusan: cleanMajor,
      courses: parseTagList(coursesInput),
      interests: parseTagList(interestsInput),
      goal: cleanGoal,
      privateChatMotif: motifInput.trim() || profile.privateChatMotif,
    });
    setErrorMsg('');
    showSavedNotice('Account & academic profile saved locally.');
  };

  const handleConfirmSignOut = () => {
    setSignOutConfirmVisible(false);
    onSignOutToGuest();
    showAccountNotice('Signed out cleanly.');
  };

  const handleConfirmReset = () => {
    setResetConfirmVisible(false);
    onResetAll();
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
    showAccountNotice(`Signed in as ${cleanName} (${cleanEmail}).`);
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView
        contentContainerStyle={styles.container}
        showsVerticalScrollIndicator={false}
      >
        {/* Centered Circular Avatar With Only Username Below */}
        <View style={styles.profileHeader}>
          <View style={styles.avatarOuterRing}>
            <View style={styles.avatarInnerCircle}>
              <Text style={styles.avatarEmoji}>🧑‍💻</Text>
            </View>
          </View>

          <Text style={styles.usernameTitle}>{profile.studentName}</Text>

          {accountNotice ? (
            <Text style={styles.topNoticeText}>{accountNotice}</Text>
          ) : null}
        </View>

        {/* FOLDER 1: ACCOUNT */}
        <View style={styles.folderSection}>
          <Text style={styles.folderHeader}>ACCOUNT</Text>
          <View style={styles.folderCard}>
            {/* Row 1: Manage Profile (Email, Username, Major, Courses, Interests) */}
            <Pressable
              style={({ pressed }) => [
                styles.folderRow,
                pressed && styles.folderRowPressed,
              ]}
              onPress={() => toggleFolderItem('academic')}
              accessibilityRole="button"
              accessibilityLabel="Toggle Manage Profile settings"
            >
              <View style={[styles.rowIconWrap, styles.iconWrapSage]}>
                <Ionicons name="person-outline" size={18} color={COLORS.sage} />
              </View>
              <View style={styles.rowCopy}>
                <Text style={styles.rowTitle}>Manage Profile</Text>
                <Text style={styles.rowSubtitle} numberOfLines={1}>
                  {isGuestAccount
                    ? 'Guest Demo'
                    : profile.accountEmail || 'Account email'}{' '}
                  · {profile.jurusan}
                </Text>
              </View>
              <Ionicons
                name={
                  expandedItems.academic ? 'chevron-down' : 'chevron-forward'
                }
                size={18}
                color={COLORS.textMuted}
              />
            </Pressable>

            {expandedItems.academic ? (
              <View style={styles.folderDrawer}>
                <View style={styles.infoBanner}>
                  <Text style={styles.infoBannerText}>
                    {isGuestAccount
                      ? 'Account: Guest Demo (local only)'
                      : `Account: ${profile.accountLabel} (${profile.accountEmail})`}
                  </Text>
                </View>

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
                  value={majorInput}
                  onChangeText={(text) => {
                    setMajorInput(text);
                    if (errorMsg) setErrorMsg('');
                  }}
                  placeholder="e.g. Information Systems Management"
                  placeholderTextColor={COLORS.textMuted}
                />

                <Text style={styles.fieldLabel}>
                  Courses (comma-separated)
                </Text>
                <TextInput
                  style={styles.input}
                  value={coursesInput}
                  onChangeText={setCoursesInput}
                  placeholder="e.g. Statistics, Management, Database Systems"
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

                <Text style={styles.fieldLabel}>
                  Interests (comma-separated)
                </Text>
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

                {errorMsg ? (
                  <Text style={styles.errorText}>{errorMsg}</Text>
                ) : null}
                {savedNotice ? (
                  <Text style={styles.noticeText}>{savedNotice}</Text>
                ) : null}
              </View>
            ) : null}

            <View style={styles.rowHairline} />

            {/* Row 2: Ask / Private Chat Availability */}
            <Pressable
              style={({ pressed }) => [
                styles.folderRow,
                pressed && styles.folderRowPressed,
              ]}
              onPress={() => toggleFolderItem('privateChat')}
              accessibilityRole="button"
              accessibilityLabel="Toggle Ask and private chat availability"
            >
              <View style={[styles.rowIconWrap, styles.iconWrapCoral]}>
                <Ionicons
                  name="chatbubble-ellipses-outline"
                  size={18}
                  color={COLORS.coral}
                />
              </View>
              <View style={styles.rowCopy}>
                <Text style={styles.rowTitle}>“Ask” Private Chat</Text>
                <Text style={styles.rowSubtitle} numberOfLines={1}>
                  {profile.privateChatEnabled
                    ? 'ON · Peers can send 1-on-1 study questions'
                    : 'OFF · Quiet study mode'}
                </Text>
              </View>
              <View
                style={[
                  styles.statusChip,
                  profile.privateChatEnabled && styles.statusChipOn,
                ]}
              >
                <Text
                  style={[
                    styles.statusChipText,
                    profile.privateChatEnabled && styles.statusChipTextOn,
                  ]}
                >
                  {profile.privateChatEnabled ? 'ON' : 'OFF'}
                </Text>
              </View>
              <Ionicons
                name={
                  expandedItems.privateChat ? 'chevron-down' : 'chevron-forward'
                }
                size={18}
                color={COLORS.textMuted}
              />
            </Pressable>

            {expandedItems.privateChat ? (
              <View style={styles.folderDrawer}>
                <View style={styles.switchHeaderRow}>
                  <View style={styles.switchCopy}>
                    <Text style={styles.switchTitle}>
                      Allow Peer “Ask” Messages
                    </Text>
                    <Text style={styles.switchStatusText}>
                      {profile.privateChatEnabled
                        ? 'Your Ask button is visible to study room peers.'
                        : 'Your Ask button is hidden while studying.'}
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
                  <View style={styles.infoBanner}>
                    <Text style={styles.infoBannerText}>
                      ⏳ {activeCooldownCount} peer
                      {activeCooldownCount > 1 ? 's' : ''} currently in 24h
                      anti-farming cooldown
                    </Text>
                  </View>
                ) : null}
              </View>
            ) : null}

            <View style={styles.rowHairline} />

            {/* Row 3: Focus Timer & Ambient Sound Preferences */}
            <Pressable
              style={({ pressed }) => [
                styles.folderRow,
                pressed && styles.folderRowPressed,
              ]}
              onPress={() => toggleFolderItem('studyPrefs')}
              accessibilityRole="button"
              accessibilityLabel="Toggle focus timer and ambient sound preferences"
            >
              <View style={[styles.rowIconWrap, styles.iconWrapNavy]}>
                <Ionicons name="timer-outline" size={18} color={COLORS.navy} />
              </View>
              <View style={styles.rowCopy}>
                <Text style={styles.rowTitle}>Focus Timer & Ambient Mix</Text>
                <Text style={styles.rowSubtitle} numberOfLines={1}>
                  {profile.defaultFocusMinutes} min · Sound:{' '}
                  {getAmbientSummary(profile.ambientMixer)}
                </Text>
              </View>
              <Ionicons
                name={
                  expandedItems.studyPrefs ? 'chevron-down' : 'chevron-forward'
                }
                size={18}
                color={COLORS.textMuted}
              />
            </Pressable>

            {expandedItems.studyPrefs ? (
              <View style={styles.folderDrawer}>
                <Text style={styles.fieldLabel}>Default Focus Duration</Text>
                <View style={styles.optionsRow}>
                  {FOCUS_OPTIONS.map((mins) => {
                    const active = profile.defaultFocusMinutes === mins;
                    return (
                      <Pressable
                        key={mins}
                        style={[
                          styles.optionBtn,
                          active && styles.optionBtnActive,
                        ]}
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

                <Text style={styles.fieldLabel}>Ambient Sound Mixer</Text>
                <AmbientMixerBar
                  mixer={profile.ambientMixer}
                  expanded={mixerExpanded}
                  onToggleExpand={() => setMixerExpanded((prev) => !prev)}
                  onChange={(ambientMixer) =>
                    onUpdateProfile({ ambientMixer })
                  }
                />
              </View>
            ) : null}

            <View style={styles.rowHairline} />

            {/* Row 4: Sign Out / Sign In */}
            <Pressable
              style={({ pressed }) => [
                styles.folderRow,
                pressed && styles.folderRowPressed,
              ]}
              onPress={
                isGuestAccount
                  ? handleOpenSignIn
                  : () => setSignOutConfirmVisible(true)
              }
              accessibilityRole="button"
              accessibilityLabel={
                isGuestAccount
                  ? 'Sign in with Google account'
                  : 'Sign out of Studyble'
              }
            >
              <View
                style={[
                  styles.rowIconWrap,
                  isGuestAccount ? styles.iconWrapSage : styles.iconWrapCoral,
                ]}
              >
                <Ionicons
                  name={isGuestAccount ? 'log-in-outline' : 'log-out-outline'}
                  size={18}
                  color={isGuestAccount ? COLORS.sage : COLORS.coral}
                />
              </View>
              <View style={styles.rowCopy}>
                <Text
                  style={[
                    styles.rowTitle,
                    !isGuestAccount && styles.rowTitleDanger,
                  ]}
                >
                  {isGuestAccount ? 'Sign In with Google' : 'Sign Out'}
                </Text>
                <Text style={styles.rowSubtitle} numberOfLines={1}>
                  {isGuestAccount
                    ? 'Connect an email to personalize your account'
                    : 'Return to login screen (keeps saved accounts)'}
                </Text>
              </View>
              <Ionicons
                name="chevron-forward"
                size={18}
                color={COLORS.textMuted}
              />
            </Pressable>

            <View style={styles.rowHairline} />

            {/* Row 5: Reset Demo Data */}
            <Pressable
              style={({ pressed }) => [
                styles.folderRow,
                pressed && styles.folderRowPressed,
              ]}
              onPress={() => setResetConfirmVisible(true)}
              accessibilityRole="button"
              accessibilityLabel="Reset local demo data"
            >
              <View style={[styles.rowIconWrap, styles.iconWrapNeutral]}>
                <Ionicons
                  name="refresh-outline"
                  size={18}
                  color={COLORS.textMuted}
                />
              </View>
              <View style={styles.rowCopy}>
                <Text style={styles.rowTitle}>Reset Demo Data</Text>
                <Text style={styles.rowSubtitle} numberOfLines={1}>
                  Clear local AsyncStorage & replay onboarding
                </Text>
              </View>
              <Ionicons
                name="chevron-forward"
                size={18}
                color={COLORS.textMuted}
              />
            </Pressable>
          </View>
        </View>

        {/* FOLDER 2: STUDY & BADGES */}
        <View style={styles.folderSection}>
          <Text style={styles.folderHeader}>STUDY & BADGES</Text>
          <View style={styles.folderCard}>
            {/* Row 1: Level & Study Stats */}
            <Pressable
              style={({ pressed }) => [
                styles.folderRow,
                pressed && styles.folderRowPressed,
              ]}
              onPress={() => toggleFolderItem('progress')}
              accessibilityRole="button"
              accessibilityLabel="Toggle Level and Study Stats"
            >
              <View style={[styles.rowIconWrap, styles.iconWrapNavy]}>
                <Ionicons
                  name="stats-chart-outline"
                  size={18}
                  color={COLORS.navy}
                />
              </View>
              <View style={styles.rowCopy}>
                <Text style={styles.rowTitle}>Level & Study Stats</Text>
                <Text style={styles.rowSubtitle} numberOfLines={1}>
                  {progression.rankTitle} · Level {progression.level} ·{' '}
                  {profile.points} pts
                </Text>
              </View>
              <Ionicons
                name={
                  expandedItems.progress ? 'chevron-down' : 'chevron-forward'
                }
                size={18}
                color={COLORS.textMuted}
              />
            </Pressable>

            {expandedItems.progress ? (
              <View style={styles.folderDrawer}>
                <View style={styles.rankBadgePill}>
                  <Text style={styles.rankBadgeText}>
                    {progression.rankTitle} · Level {progression.level} ·{' '}
                    {profile.points} pts
                  </Text>
                </View>

                <View style={styles.progressStripWrap}>
                  <View style={styles.progressTrack}>
                    <View
                      style={[
                        styles.progressFill,
                        { width: `${progression.progressPercent}%` },
                      ]}
                    />
                  </View>
                  <Text style={styles.progressCaption}>
                    {progression.pointsInCurrentLevel}/10 pts to Level{' '}
                    {progression.level + 1} · {progression.nextRankHint}
                  </Text>
                </View>

                <View style={styles.statsRow}>
                  <View style={styles.statCell}>
                    <Text style={styles.statValue}>
                      {profile.completedFocusMinutes}m
                    </Text>
                    <Text style={styles.statLabel}>Focus</Text>
                  </View>
                  <View style={styles.statDivider} />
                  <View style={styles.statCell}>
                    <Text style={styles.statValue}>
                      {profile.completedSessions}
                    </Text>
                    <Text style={styles.statLabel}>Sessions</Text>
                  </View>
                  <View style={styles.statDivider} />
                  <View style={styles.statCell}>
                    <Text style={styles.statValue}>{joinedRoomsCount}</Text>
                    <Text style={styles.statLabel}>Rooms</Text>
                  </View>
                  <View style={styles.statDivider} />
                  <View style={styles.statCell}>
                    <Text style={styles.statValue}>{questionsCount}</Text>
                    <Text style={styles.statLabel}>Q&A</Text>
                  </View>
                </View>
              </View>
            ) : null}

            <View style={styles.rowHairline} />

            {/* Row 2: Study Receipt */}
            <Pressable
              style={({ pressed }) => [
                styles.folderRow,
                pressed && styles.folderRowPressed,
              ]}
              onPress={() => setReceiptVisible(true)}
              accessibilityRole="button"
              accessibilityLabel="Open Study Receipt"
            >
              <View style={[styles.rowIconWrap, styles.iconWrapCoral]}>
                <Ionicons
                  name="receipt-outline"
                  size={18}
                  color={COLORS.coral}
                />
              </View>
              <View style={styles.rowCopy}>
                <Text style={styles.rowTitle}>Study Receipt</Text>
                <Text style={styles.rowSubtitle} numberOfLines={1}>
                  View & share your focus summary card
                </Text>
              </View>
              <Ionicons
                name="chevron-forward"
                size={18}
                color={COLORS.textMuted}
              />
            </Pressable>

            <View style={styles.rowHairline} />

            {/* Row 2: Pro At Certification & Badges */}
            <Pressable
              style={({ pressed }) => [
                styles.folderRow,
                pressed && styles.folderRowPressed,
              ]}
              onPress={() => toggleFolderItem('badges')}
              accessibilityRole="button"
              accessibilityLabel="Toggle Pro At certification and badges"
            >
              <View style={[styles.rowIconWrap, styles.iconWrapSage]}>
                <Ionicons name="ribbon-outline" size={18} color={COLORS.sage} />
              </View>
              <View style={styles.rowCopy}>
                <Text style={styles.rowTitle}>“Pro At” Badges & Quiz</Text>
                <Text style={styles.rowSubtitle} numberOfLines={1}>
                  {profile.specialistBadges.length > 0
                    ? `${profile.specialistBadges.length} specialist badge${
                        profile.specialistBadges.length > 1 ? 's' : ''
                      } earned`
                    : 'Take a short quiz to earn a specialist badge'}
                </Text>
              </View>
              <Ionicons
                name={expandedItems.badges ? 'chevron-down' : 'chevron-forward'}
                size={18}
                color={COLORS.textMuted}
              />
            </Pressable>

            {expandedItems.badges ? (
              <View style={styles.folderDrawer}>
                <Text style={styles.drawerHint}>
                  Score at least 4/5 in a Statistics or Math mini-quiz to unlock
                  a verified specialist badge shown on your live room card.
                </Text>

                {profile.specialistBadges.length > 0 ? (
                  <View style={styles.tagsWrap}>
                    {profile.specialistBadges.map((badge) => (
                      <View key={badge} style={styles.badgePill}>
                        <Text style={styles.badgePillText}>✦ {badge}</Text>
                      </View>
                    ))}
                  </View>
                ) : (
                  <View style={styles.emptyBadgeBox}>
                    <Text style={styles.emptyBadgeText}>
                      No specialist badges unlocked yet.
                    </Text>
                  </View>
                )}

                <Pressable
                  style={styles.quizLaunchBtn}
                  onPress={() => setQuizVisible(true)}
                >
                  <Text style={styles.quizLaunchBtnText}>
                    Take Certification Mini-Quiz →
                  </Text>
                </Pressable>
              </View>
            ) : null}
          </View>
        </View>

        {/* FOLDER 3: PRIVACY & FAQ */}
        <View style={styles.folderSection}>
          <Text style={styles.folderHeader}>PRIVACY & FAQ</Text>
          <View style={styles.folderCard}>
            {/* Row 1: Privacy & Camera Defaults */}
            <Pressable
              style={({ pressed }) => [
                styles.folderRow,
                pressed && styles.folderRowPressed,
              ]}
              onPress={() => toggleFolderItem('privacyDefaults')}
              accessibilityRole="button"
              accessibilityLabel="Toggle Privacy and Camera Defaults"
            >
              <View style={[styles.rowIconWrap, styles.iconWrapNavy]}>
                <Ionicons
                  name="shield-checkmark-outline"
                  size={18}
                  color={COLORS.navy}
                />
              </View>
              <View style={styles.rowCopy}>
                <Text style={styles.rowTitle}>Privacy & Camera Defaults</Text>
                <Text style={styles.rowSubtitle} numberOfLines={1}>
                  Camera OFF by default · Local AsyncStorage
                </Text>
              </View>
              <Ionicons
                name={
                  expandedItems.privacyDefaults
                    ? 'chevron-down'
                    : 'chevron-forward'
                }
                size={18}
                color={COLORS.textMuted}
              />
            </Pressable>

            {expandedItems.privacyDefaults ? (
              <View style={styles.folderDrawer}>
                <Text style={styles.ruleItem}>
                  • <Text style={styles.ruleBold}>Local Storage:</Text> Your
                  account profile, study rooms, Peer Q&A history, badges,
                  ambient mix, and cooldowns are saved locally on your device
                  via AsyncStorage.
                </Text>
                <Text style={styles.ruleItem}>
                  • <Text style={styles.ruleBold}>Cameras OFF by Default:</Text>{' '}
                  Cameras always start OFF (Avatar mode) in every live room and
                  require a confirmation prompt before turning on.
                </Text>
                <Text style={styles.ruleItem}>
                  • <Text style={styles.ruleBold}>Lens & Cleanup Safety:</Text>{' '}
                  Camera (Face) uses the front lens only; Desk defaults to rear
                  with manual flip; Share Screen turns cameras off; leaving a
                  room or losing focus immediately unmounts active streams.
                </Text>
                <Text style={styles.ruleItem}>
                  • <Text style={styles.ruleBold}>Calm Study Rooms:</Text>{' '}
                  Online participant counts stay hidden across rooms so you can
                  focus without distraction.
                </Text>
              </View>
            ) : null}

            <View style={styles.rowHairline} />

            {/* Row 2: Leveling, Points & Daily Verification FAQ */}
            <Pressable
              style={({ pressed }) => [
                styles.folderRow,
                pressed && styles.folderRowPressed,
              ]}
              onPress={() => toggleFolderItem('faqRules')}
              accessibilityRole="button"
              accessibilityLabel="Toggle Leveling, Points, and Daily Verification FAQ"
            >
              <View style={[styles.rowIconWrap, styles.iconWrapSage]}>
                <Ionicons
                  name="help-circle-outline"
                  size={18}
                  color={COLORS.sage}
                />
              </View>
              <View style={styles.rowCopy}>
                <Text style={styles.rowTitle}>
                  Leveling, Points & Verification FAQ
                </Text>
                <Text style={styles.rowSubtitle} numberOfLines={1}>
                  Rank tiers, anti-farming rules & daily limits
                </Text>
              </View>
              <Ionicons
                name={
                  expandedItems.faqRules ? 'chevron-down' : 'chevron-forward'
                }
                size={18}
                color={COLORS.textMuted}
              />
            </Pressable>

            {expandedItems.faqRules ? (
              <View style={styles.folderDrawer}>
                <Text style={styles.ruleItem}>
                  • <Text style={styles.ruleBold}>Rank & Level Tiers:</Text>{' '}
                  Every 10 points raises your level by 1 (0–9 pts: Learner ·
                  10–100 pts: Helper · 110+ pts: Pro Helper).
                </Text>
                <Text style={styles.ruleItem}>
                  • <Text style={styles.ruleBold}>How Points Are Earned:</Text>{' '}
                  Verified Private Chat help awards +
                  {PRIVATE_HELP_REWARD_POINTS} pts (24h cooldown per peer).
                  Verified Peer Q&A and accepted live answers award +
                  {QNA_VERIFIED_ANSWER_POINTS} pt. Pomodoro timers award 0 pts.
                </Text>
                <Text style={styles.ruleItem}>
                  • <Text style={styles.ruleBold}>Anti-Farming Guard:</Text>{' '}
                  Each user can verify a specific answer only once, and Levels
                  1–10 are capped at {DAILY_VERIFIED_LIMIT_LOW_LEVEL} verified
                  answers per calendar day.
                </Text>

                {hasDailyCap ? (
                  <View style={styles.dailyCapPill}>
                    <Text style={styles.dailyCapText}>
                      Today’s verified answers (Lv.{progression.level}):{' '}
                      {todayVerifiedCount} / {DAILY_VERIFIED_LIMIT_LOW_LEVEL}
                    </Text>
                  </View>
                ) : null}
              </View>
            ) : null}
          </View>
        </View>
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

      {/* Reset Demo Data Confirmation Modal */}
      <Modal
        visible={resetConfirmVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setResetConfirmVisible(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalEyebrow}>LOCAL STORAGE</Text>
            <Text style={styles.modalTitle}>Reset Local Demo Data?</Text>
            <Text style={styles.modalBody}>
              This resets rooms, Peer Q&A, saved accounts, and profile progress
              back to default demo values and restarts the Studyble onboarding
              flow.
            </Text>
            <View style={styles.modalActions}>
              <Pressable
                style={styles.modalCancelBtn}
                onPress={() => setResetConfirmVisible(false)}
              >
                <Text style={styles.modalCancelText}>Cancel</Text>
              </Pressable>
              <Pressable
                style={styles.modalDangerBtn}
                onPress={handleConfirmReset}
              >
                <Text style={styles.modalDangerText}>Reset Data</Text>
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
    paddingTop: 18,
    paddingBottom: 34,
    gap: 18,
  },
  profileHeader: {
    alignSelf: 'center',
    width: '100%',
    alignItems: 'center',
    gap: 6,
    paddingBottom: 4,
  },
  avatarOuterRing: {
    width: 104,
    height: 104,
    borderRadius: 999,
    borderWidth: 2.5,
    borderColor: COLORS.coral,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'transparent',
    marginBottom: 4,
  },
  avatarInnerCircle: {
    width: 90,
    height: 90,
    borderRadius: 999,
    backgroundColor: COLORS.surface,
    borderWidth: 1.5,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarEmoji: {
    fontSize: 42,
  },
  usernameTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: COLORS.navy,
    textAlign: 'center',
  },
  rankBadgePill: {
    alignSelf: 'center',
    backgroundColor: COLORS.navy,
    paddingHorizontal: 13,
    paddingVertical: 4.5,
    borderRadius: 999,
  },
  rankBadgeText: {
    fontSize: 11.5,
    fontWeight: '800',
    color: COLORS.cream,
    textAlign: 'center',
  },
  progressStripWrap: {
    width: '100%',
    alignItems: 'center',
    gap: 5,
  },
  progressTrack: {
    width: '100%',
    height: 6,
    backgroundColor: COLORS.border,
    borderRadius: 999,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: COLORS.coral,
    borderRadius: 999,
  },
  progressCaption: {
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.textMuted,
    textAlign: 'center',
  },
  statsRow: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 16,
    paddingVertical: 11,
    paddingHorizontal: 8,
    marginTop: 8,
  },
  statCell: {
    flex: 1,
    alignItems: 'center',
    gap: 2,
  },
  statDivider: {
    width: 1,
    height: 24,
    backgroundColor: COLORS.border,
  },
  statValue: {
    fontSize: 16,
    fontWeight: '800',
    color: COLORS.navy,
    textAlign: 'center',
  },
  statLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.textMuted,
    textAlign: 'center',
  },
  topNoticeText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.success,
    textAlign: 'center',
    marginTop: 2,
  },
  folderSection: {
    gap: 7,
  },
  folderHeader: {
    fontSize: 11.5,
    fontWeight: '800',
    letterSpacing: 1,
    color: COLORS.textMuted,
    paddingHorizontal: 6,
  },
  folderCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: COLORS.border,
    overflow: 'hidden',
  },
  folderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 13,
  },
  folderRowPressed: {
    backgroundColor: COLORS.surfaceSoft,
  },
  rowIconWrap: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconWrapSage: {
    backgroundColor: COLORS.sageSoft,
  },
  iconWrapCoral: {
    backgroundColor: COLORS.coralSoft,
  },
  iconWrapNavy: {
    backgroundColor: '#E8EEF5',
  },
  iconWrapNeutral: {
    backgroundColor: COLORS.surfaceSoft,
  },
  rowCopy: {
    flex: 1,
    gap: 2,
  },
  rowTitle: {
    fontSize: 14.5,
    fontWeight: '700',
    color: COLORS.navy,
  },
  rowTitleDanger: {
    color: COLORS.coral,
  },
  rowSubtitle: {
    fontSize: 12,
    color: COLORS.textMuted,
  },
  rowHairline: {
    height: 1,
    backgroundColor: COLORS.border,
    marginLeft: 60,
  },
  statusChip: {
    paddingHorizontal: 8,
    paddingVertical: 2.5,
    borderRadius: 999,
    backgroundColor: COLORS.surfaceSoft,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  statusChipOn: {
    backgroundColor: COLORS.sageSoft,
    borderColor: COLORS.sage,
  },
  statusChipText: {
    fontSize: 10.5,
    fontWeight: '800',
    color: COLORS.textMuted,
  },
  statusChipTextOn: {
    color: COLORS.sage,
  },
  folderDrawer: {
    backgroundColor: COLORS.surfaceSoft,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    paddingHorizontal: 14,
    paddingVertical: 13,
    gap: 9,
  },
  drawerHint: {
    fontSize: 12.5,
    color: COLORS.textMuted,
    lineHeight: 18,
  },
  fieldLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.navy,
  },
  input: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 14,
    color: COLORS.textPrimary,
  },
  multilineInput: {
    minHeight: 56,
    textAlignVertical: 'top',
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
  emptyBadgeBox: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: COLORS.border,
    borderRadius: 10,
    padding: 10,
  },
  emptyBadgeText: {
    fontSize: 12,
    color: COLORS.textMuted,
  },
  saveBtn: {
    alignSelf: 'flex-start',
    backgroundColor: COLORS.sage,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 10,
    marginTop: 2,
  },
  saveBtnText: {
    color: COLORS.surface,
    fontWeight: '800',
    fontSize: 13,
  },
  quizLaunchBtn: {
    backgroundColor: COLORS.coral,
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 10,
    alignItems: 'center',
  },
  quizLaunchBtnText: {
    fontSize: 13,
    fontWeight: '800',
    color: COLORS.surface,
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
    color: COLORS.textMuted,
    lineHeight: 17,
  },
  infoBanner: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 9,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  infoBannerText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textMuted,
  },
  optionsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  optionBtn: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surface,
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
  ruleItem: {
    fontSize: 12.5,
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
    marginTop: 2,
  },
  dailyCapText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.sage,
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
