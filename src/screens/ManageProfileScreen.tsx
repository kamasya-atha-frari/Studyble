import React, { useEffect, useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { AmbientMixerBar } from '../components/AmbientMixerBar';
import { SectionCard } from '../components/SectionCard';
import { COLORS, FONTS } from '../theme/tokens';
import { StudyProfileState } from '../types/studyble';

interface ManageProfileScreenProps {
  profile: StudyProfileState;
  onUpdateProfile: (next: Partial<StudyProfileState>) => void;
  onSignOutToGuest: () => void;
  onSignInAccount: (email: string, displayName: string) => void;
  onResetAll: () => void;
  onBack: () => void;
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

export function ManageProfileScreen({
  profile,
  onUpdateProfile,
  onSignOutToGuest,
  onSignInAccount,
  onResetAll,
  onBack,
}: ManageProfileScreenProps) {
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
  }, [
    profile.studentName,
    profile.accountEmail,
    profile.jurusan,
    profile.courses,
    profile.interests,
    profile.goal,
  ]);

  const isGuestAccount = profile.accountProvider === 'guest';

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
    });
    setErrorMsg('');
    showSavedNotice('Account & academic profile saved locally.');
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

  const handleConfirmSignOut = () => {
    setSignOutConfirmVisible(false);
    onSignOutToGuest();
  };

  const handleConfirmReset = () => {
    setResetConfirmVisible(false);
    onResetAll();
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.container}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          <Pressable style={styles.backBtn} onPress={onBack}>
            <Text style={styles.backText}>← Back</Text>
          </Pressable>

          <Text style={styles.screenTitle}>Manage Profile</Text>
          <Text style={styles.screenSubtitle}>
            Update your username, account email, academic details & preferences
          </Text>

          {/* Account Status & Email */}
          <SectionCard style={styles.card}>
            <View style={styles.sectionHeaderRow}>
              <Text style={styles.sectionLabel}>ACCOUNT</Text>
              <View
                style={[
                  styles.statusPill,
                  isGuestAccount && styles.statusPillGuest,
                ]}
              >
                <Text
                  style={[
                    styles.statusPillText,
                    isGuestAccount && styles.statusPillTextGuest,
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
                    ? 'Sign in with a Google email to personalize your profile.'
                    : profile.accountEmail}
                </Text>
              </View>

              {isGuestAccount ? (
                <Pressable style={styles.signInBtn} onPress={handleOpenSignIn}>
                  <Text style={styles.signInBtnText}>Sign In</Text>
                </Pressable>
              ) : (
                <Pressable
                  style={styles.signOutBtn}
                  onPress={() => setSignOutConfirmVisible(true)}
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
          </SectionCard>

          {/* Academic Profile */}
          <SectionCard style={styles.card}>
            <Text style={styles.sectionLabel}>ACADEMIC PROFILE</Text>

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

            <Text style={styles.fieldLabel}>Courses (comma-separated)</Text>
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

          {/* Focus Timer & Ambient Sound */}
          <SectionCard style={styles.card}>
            <Text style={styles.sectionLabel}>FOCUS TIMER & AMBIENT MIX</Text>
            <Text style={styles.fieldLabel}>Default Focus Duration</Text>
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

            <Text style={styles.fieldLabel}>Ambient Sound Mixer</Text>
            <AmbientMixerBar
              mixer={profile.ambientMixer}
              expanded={mixerExpanded}
              onToggleExpand={() => setMixerExpanded((prev) => !prev)}
              onChange={(ambientMixer) => onUpdateProfile({ ambientMixer })}
            />
          </SectionCard>

          {/* Reset Demo Data */}
          <SectionCard style={styles.card}>
            <Text style={styles.sectionLabel}>LOCAL DATA</Text>
            <Text style={styles.helperText}>
              Resetting demo data clears local AsyncStorage and restarts the
              Studyble onboarding flow.
            </Text>
            <Pressable
              style={styles.resetBtn}
              onPress={() => setResetConfirmVisible(true)}
            >
              <Text style={styles.resetBtnText}>Reset Demo Data</Text>
            </Pressable>
          </SectionCard>
        </ScrollView>
      </KeyboardAvoidingView>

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

      {/* Sign In with Google Modal */}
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
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 32,
    gap: 12,
  },
  backBtn: {
    alignSelf: 'flex-start',
    paddingVertical: 4,
  },
  backText: {
    fontSize: 14,
    fontFamily: FONTS.bold,
    color: COLORS.navy,
  },
  screenTitle: {
    fontSize: 24,
    fontFamily: FONTS.extraBold,
    color: COLORS.navy,
  },
  screenSubtitle: {
    fontSize: 13,
    fontFamily: FONTS.regular,
    color: COLORS.textMuted,
    marginBottom: 4,
  },
  card: {
    gap: 10,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  sectionLabel: {
    fontSize: 11.5,
    fontFamily: FONTS.extraBold,
    letterSpacing: 0.8,
    color: COLORS.sage,
  },
  statusPill: {
    backgroundColor: COLORS.sageSoft,
    borderWidth: 1,
    borderColor: COLORS.sage,
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 999,
  },
  statusPillGuest: {
    backgroundColor: COLORS.surfaceSoft,
    borderColor: COLORS.border,
  },
  statusPillText: {
    fontSize: 10.5,
    fontFamily: FONTS.extraBold,
    color: COLORS.sage,
  },
  statusPillTextGuest: {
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
    fontFamily: FONTS.extraBold,
    color: COLORS.navy,
  },
  accountBannerSub: {
    fontSize: 11.5,
    fontFamily: FONTS.regular,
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
    fontFamily: FONTS.extraBold,
    color: COLORS.surface,
  },
  signOutBtn: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.danger,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 9,
  },
  signOutBtnText: {
    fontSize: 12,
    fontFamily: FONTS.extraBold,
    color: COLORS.danger,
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
    paddingVertical: 9,
    fontSize: 14,
    fontFamily: FONTS.regular,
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
    fontFamily: FONTS.bold,
    color: COLORS.sage,
  },
  interestPill: {
    backgroundColor: COLORS.butterYellowSoft,
    borderWidth: 1,
    borderColor: COLORS.butterYellowBorder,
    paddingHorizontal: 9,
    paddingVertical: 3.5,
    borderRadius: 999,
  },
  interestPillText: {
    fontSize: 11,
    fontFamily: FONTS.bold,
    color: COLORS.accentText,
  },
  saveBtn: {
    alignSelf: 'flex-start',
    backgroundColor: COLORS.butterYellow,
    borderWidth: 1,
    borderColor: COLORS.butterYellowBorder,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 10,
    marginTop: 2,
  },
  saveBtnText: {
    color: COLORS.accentText,
    fontFamily: FONTS.extraBold,
    fontSize: 13,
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
    backgroundColor: COLORS.surfaceSoft,
    alignItems: 'center',
  },
  optionBtnActive: {
    backgroundColor: COLORS.butterYellow,
    borderColor: COLORS.butterYellowBorder,
  },
  optionText: {
    fontSize: 12,
    fontFamily: FONTS.bold,
    color: COLORS.textPrimary,
  },
  optionTextActive: {
    color: COLORS.accentText,
  },
  helperText: {
    fontSize: 12.5,
    fontFamily: FONTS.regular,
    color: COLORS.textMuted,
    lineHeight: 18,
  },
  resetBtn: {
    alignSelf: 'flex-start',
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 9,
    borderWidth: 1,
    borderColor: COLORS.danger,
  },
  resetBtnText: {
    fontSize: 13,
    fontFamily: FONTS.bold,
    color: COLORS.danger,
  },
  errorText: {
    fontSize: 12,
    color: COLORS.danger,
    fontFamily: FONTS.semiBold,
  },
  noticeText: {
    fontSize: 12,
    color: COLORS.success,
    fontFamily: FONTS.semiBold,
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
    fontFamily: FONTS.extraBold,
    letterSpacing: 0.9,
    color: COLORS.sage,
  },
  modalTitle: {
    fontSize: 18,
    fontFamily: FONTS.extraBold,
    color: COLORS.navy,
  },
  modalBody: {
    fontSize: 13,
    fontFamily: FONTS.regular,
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
  modalDangerBtn: {
    backgroundColor: COLORS.danger,
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 10,
  },
  modalDangerText: {
    fontSize: 13,
    fontFamily: FONTS.extraBold,
    color: COLORS.surface,
  },
});
