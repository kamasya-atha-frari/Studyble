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
import { SectionCard } from '../components/SectionCard';
import { ACADEMIC_MAJOR_OPTIONS } from '../storage/storage';
import { COLORS, FONTS } from '../theme/tokens';
import { StudyProfileState } from '../types/studyble';
import {
  PROFILE_MAX_WIDTH,
  useResponsiveLayout,
  webPointerStyle,
} from '../utils/responsive';

interface ManageProfileScreenProps {
  profile: StudyProfileState;
  onUpdateProfile: (next: Partial<StudyProfileState>) => void;
  onResetAll: () => void;
  onBack: () => void;
}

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
  onResetAll,
  onBack,
}: ManageProfileScreenProps) {
  const { isDesktopWeb } = useResponsiveLayout();
  const [majorInput, setMajorInput] = useState<string>(profile.jurusan);
  const [coursesInput, setCoursesInput] = useState<string>(
    profile.courses.join(', ')
  );
  const [interestsInput, setInterestsInput] = useState<string>(
    profile.interests.join(', ')
  );
  const [goalInput, setGoalInput] = useState<string>(profile.goal);

  const [resetConfirmVisible, setResetConfirmVisible] =
    useState<boolean>(false);
  const [savedNotice, setSavedNotice] = useState<string>('');
  const [errorMsg, setErrorMsg] = useState<string>('');

  const savedTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (savedTimerRef.current) clearTimeout(savedTimerRef.current);
    };
  }, []);

  useEffect(() => {
    setMajorInput(profile.jurusan);
    setCoursesInput(profile.courses.join(', '));
    setInterestsInput(profile.interests.join(', '));
    setGoalInput(profile.goal);
  }, [
    profile.jurusan,
    profile.courses,
    profile.interests,
    profile.goal,
  ]);

  const showSavedNotice = (message: string) => {
    if (savedTimerRef.current) clearTimeout(savedTimerRef.current);
    setSavedNotice(message);
    savedTimerRef.current = setTimeout(() => {
      savedTimerRef.current = null;
      setSavedNotice('');
    }, 2400);
  };

  const handleSaveProfile = () => {
    const cleanMajor = majorInput.trim();
    const cleanGoal = goalInput.trim();

    if (!cleanMajor) {
      setErrorMsg('Please fill in your major.');
      return;
    }

    onUpdateProfile({
      jurusan: cleanMajor,
      courses: parseTagList(coursesInput),
      interests: parseTagList(interestsInput),
      goal: cleanGoal,
    });
    setErrorMsg('');
    showSavedNotice('Profile & academic preferences saved and synced.');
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
          contentContainerStyle={[
            styles.container,
            isDesktopWeb && styles.containerDesktop,
          ]}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          <Pressable style={[styles.backBtn, webPointerStyle]} onPress={onBack}>
            <Text style={styles.backText}>← Back</Text>
          </Pressable>

          <Text style={styles.screenTitle}>Manage Profile</Text>
          <Text style={styles.screenSubtitle}>
            View your unique username and update your major, courses, interests
            & study goal
          </Text>

          {/* Account / Profile Identity */}
          <SectionCard style={styles.card}>
            <View style={styles.accountHeaderRow}>
              <Text style={styles.sectionLabel}>ACCOUNT</Text>
              <View style={styles.lockedBadge}>
                <Text style={styles.lockedBadgeText}>UNIQUE USERNAME</Text>
              </View>
            </View>

            <Text style={styles.fieldLabel}>Username</Text>
            <View style={styles.lockedUsernameBox}>
              <Text style={styles.lockedUsernameText}>
                {profile.studentName}
              </Text>
              <Text style={styles.lockedSubLabel}>Locked</Text>
            </View>
            <Text style={styles.helperText}>
              Your username is globally unique and locked to your profile so
              nobody else can claim it.
            </Text>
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
              placeholder="e.g. Mathematics, Statistics, Computer Science"
              placeholderTextColor={COLORS.textMuted}
            />
            <View style={styles.tagsWrap}>
              {ACADEMIC_MAJOR_OPTIONS.map((majorOption) => {
                const isSelected =
                  majorInput.trim().toLowerCase() === majorOption.toLowerCase();
                return (
                  <Pressable
                    key={majorOption}
                    style={[
                      styles.majorChip,
                      isSelected && styles.majorChipActive,
                    ]}
                    onPress={() => {
                      setMajorInput(majorOption);
                      if (errorMsg) setErrorMsg('');
                    }}
                    accessibilityRole="button"
                    accessibilityState={{ selected: isSelected }}
                  >
                    <Text
                      style={[
                        styles.majorChipText,
                        isSelected && styles.majorChipTextActive,
                      ]}
                    >
                      {majorOption}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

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
              <Text style={styles.saveBtnText}>Save Profile</Text>
            </Pressable>

            {errorMsg ? <Text style={styles.errorText}>{errorMsg}</Text> : null}
            {savedNotice ? (
              <Text style={styles.noticeText}>{savedNotice}</Text>
            ) : null}
          </SectionCard>

          {/* Reset Demo Data */}
          <SectionCard style={styles.card}>
            <Text style={styles.sectionLabel}>LOCAL DATA</Text>
            <Text style={styles.helperText}>
              Resetting demo data clears local AsyncStorage and returns to the
              Studyble welcome screen.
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
              This resets rooms, Q&A, and profile progress back to default
              demo values and returns to the Studyble welcome screen.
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
    width: '100%',
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 32,
    gap: 12,
  },
  containerDesktop: {
    maxWidth: PROFILE_MAX_WIDTH,
    alignSelf: 'center',
    paddingHorizontal: 24,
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
  accountHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  lockedBadge: {
    backgroundColor: COLORS.babyPink,
    borderWidth: 1,
    borderColor: COLORS.babyPinkBorder,
    paddingHorizontal: 8,
    paddingVertical: 2.5,
    borderRadius: 999,
  },
  lockedBadgeText: {
    fontSize: 9.5,
    fontFamily: FONTS.extraBold,
    letterSpacing: 0.6,
    color: COLORS.maroon,
  },
  lockedUsernameBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: COLORS.cream,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 11,
  },
  lockedUsernameText: {
    fontSize: 15,
    fontFamily: FONTS.extraBold,
    color: COLORS.maroon,
  },
  lockedSubLabel: {
    fontSize: 11,
    fontFamily: FONTS.bold,
    color: COLORS.textMuted,
  },
  sectionLabel: {
    fontSize: 11.5,
    fontFamily: FONTS.extraBold,
    letterSpacing: 0.8,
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
  majorChip: {
    backgroundColor: COLORS.babyPinkSoft,
    borderWidth: 1,
    borderColor: COLORS.babyPinkBorder,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  majorChipActive: {
    backgroundColor: COLORS.butterYellow,
    borderColor: COLORS.butterYellowBorder,
  },
  majorChipText: {
    fontSize: 11,
    fontFamily: FONTS.bold,
    color: COLORS.maroon,
  },
  majorChipTextActive: {
    color: COLORS.maroon,
    fontFamily: FONTS.extraBold,
  },
  tagPill: {
    backgroundColor: COLORS.babyPink,
    borderWidth: 1,
    borderColor: COLORS.babyPinkBorder,
    paddingHorizontal: 9,
    paddingVertical: 3.5,
    borderRadius: 999,
  },
  tagPillText: {
    fontSize: 11,
    fontFamily: FONTS.bold,
    color: COLORS.maroon,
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
