import React, { useMemo, useRef, useState } from 'react';
import {
  Animated,
  LayoutChangeEvent,
  Modal,
  Pressable,
  SafeAreaView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { FrostedScrollHeader } from '../components/FrostedScrollHeader';
import { SectionCard } from '../components/SectionCard';
import { COLORS, FONTS } from '../theme/tokens';
import { StudyProfileState } from '../types/studyble';
import {
  DAILY_VERIFIED_LIMIT_LOW_LEVEL,
  POINTS_PER_LEVEL,
  getProgressionInfo,
  getTodayVerifiedCount,
  isSubjectToDailyVerifiedCap,
} from '../utils/progression';
import {
  PROFILE_MAX_WIDTH,
  useResponsiveLayout,
  webPointerStyle,
} from '../utils/responsive';
import { useTabFocusEntrance } from '../utils/useTabFocusEntrance';

export type ProfileSubScreen =
  | 'ManageProfile'
  | 'ProAtCertification'
  | 'StudyReceipt'
  | 'PrivacySettings'
  | 'ProfileFAQ';

interface ProfileScreenProps {
  profile: StudyProfileState;
  onNavigate: (screen: ProfileSubScreen) => void;
  onSignOut: () => void;
  onResetAll: () => void;
}

export function ProfileScreen({
  profile,
  onNavigate,
  onSignOut,
  onResetAll,
}: ProfileScreenProps) {
  const { isDesktopWeb } = useResponsiveLayout();
  const scrollY = useRef(new Animated.Value(0)).current;
  const entranceStyle = useTabFocusEntrance();
  const [headerHeight, setHeaderHeight] = useState<number>(52);
  const [resetConfirmVisible, setResetConfirmVisible] =
    useState<boolean>(false);
  const badgeCount = profile.specialistBadges.length;

  const handleHeaderLayout = (event: LayoutChangeEvent) => {
    const nextH = Math.ceil(event.nativeEvent.layout.height);
    if (nextH > 0 && nextH !== headerHeight) {
      setHeaderHeight(nextH);
    }
  };

  const compactUserOpacity = scrollY.interpolate({
    inputRange: [110, 165],
    outputRange: [0, 1],
    extrapolate: 'clamp',
  });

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

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.flex}>
        <Animated.ScrollView
          style={styles.flex}
          contentContainerStyle={[
            styles.container,
            isDesktopWeb && styles.containerDesktop,
            { paddingTop: headerHeight + 12 },
          ]}
          showsVerticalScrollIndicator={false}
          scrollEventThrottle={16}
          onScroll={Animated.event(
            [{ nativeEvent: { contentOffset: { y: scrollY } } }],
            { useNativeDriver: true }
          )}
        >
          <Animated.View
            style={[
              styles.contentInner,
              isDesktopWeb && styles.contentInnerDesktop,
              entranceStyle,
            ]}
          >
        {/* Centered Circular Ring Avatar With ONLY Username Underneath */}
        <View style={styles.profileHeader}>
          <View style={styles.avatarOuterRing}>
            <View style={styles.avatarInnerCircle}>
              <Text style={styles.avatarEmoji}>🧑‍💻</Text>
            </View>
          </View>

          <Text style={styles.usernameTitle}>{profile.studentName}</Text>
        </View>

        {/* Rank / Level & Points Progress Card (right above ACCOUNT) */}
        <SectionCard style={styles.summaryCard}>
          <View style={styles.summaryTopRow}>
            <Text style={styles.rankText}>
              {progression.rankTitle.toUpperCase()} · LEVEL {progression.level}
            </Text>
            <Text style={styles.pointsPill}>{profile.points} pts</Text>
          </View>

          <View style={styles.progressTrack}>
            <View
              style={[
                styles.progressFill,
                { width: `${progression.progressPercent}%` },
              ]}
            />
          </View>

          <Text style={styles.progressMeta}>
            {progression.pointsInCurrentLevel}/{POINTS_PER_LEVEL} pts to Level{' '}
            {progression.level + 1} · {progression.nextRankHint}
          </Text>

          {hasDailyCap ? (
            <View style={styles.dailyCapPill}>
              <Text style={styles.dailyCapText}>
                Today’s verified answers (Lv.{progression.level}):{' '}
                {todayVerifiedCount} / {DAILY_VERIFIED_LIMIT_LOW_LEVEL}
              </Text>
            </View>
          ) : null}
        </SectionCard>

        {/* GROUP 1: ACCOUNT */}
        <View style={styles.folderSection}>
          <Text style={styles.folderHeader}>ACCOUNT</Text>
          <View style={styles.folderCard}>
            <Pressable
              style={({ pressed }) => [
                styles.folderRow,
                webPointerStyle,
                pressed && styles.folderRowPressed,
              ]}
              onPress={() => onNavigate('ManageProfile')}
              accessibilityRole="button"
              accessibilityLabel="Open Manage Profile"
            >
              <View style={[styles.rowIconWrap, styles.iconWrapPink]}>
                <Ionicons name="person-outline" size={18} color={COLORS.maroon} />
              </View>
              <View style={styles.rowCopy}>
                <Text style={styles.rowTitle}>Manage Profile</Text>
                <Text style={styles.rowSubtitle} numberOfLines={1}>
                  Username, major, courses, interests & study goal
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

        {/* GROUP 2: STUDY & BADGES */}
        <View style={styles.folderSection}>
          <Text style={styles.folderHeader}>STUDY & BADGES</Text>
          <View style={styles.folderCard}>
            <Pressable
              style={({ pressed }) => [
                styles.folderRow,
                webPointerStyle,
                pressed && styles.folderRowPressed,
              ]}
              onPress={() => onNavigate('StudyReceipt')}
              accessibilityRole="button"
              accessibilityLabel="Open Study Receipt"
            >
              <View style={[styles.rowIconWrap, styles.iconWrapButter]}>
                <Ionicons
                  name="receipt-outline"
                  size={18}
                  color={COLORS.navy}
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

            <Pressable
              style={({ pressed }) => [
                styles.folderRow,
                webPointerStyle,
                pressed && styles.folderRowPressed,
              ]}
              onPress={() => onNavigate('ProAtCertification')}
              accessibilityRole="button"
              accessibilityLabel="Open Pro At Certification"
            >
              <View style={[styles.rowIconWrap, styles.iconWrapPink]}>
                <Ionicons name="ribbon-outline" size={18} color={COLORS.maroon} />
              </View>
              <View style={styles.rowCopy}>
                <Text style={styles.rowTitle}>Pro At Certification</Text>
                <Text style={styles.rowSubtitle} numberOfLines={1}>
                  {badgeCount > 0
                    ? `${badgeCount} specialist badge${badgeCount > 1 ? 's' : ''} earned`
                    : 'Take a subject quiz to unlock specialist badges'}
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

        {/* GROUP 3: PRIVACY & FAQ */}
        <View style={styles.folderSection}>
          <Text style={styles.folderHeader}>PRIVACY & HELP</Text>
          <View style={styles.folderCard}>
            <Pressable
              style={({ pressed }) => [
                styles.folderRow,
                webPointerStyle,
                pressed && styles.folderRowPressed,
              ]}
              onPress={() => onNavigate('PrivacySettings')}
              accessibilityRole="button"
              accessibilityLabel="Open Privacy and Security"
            >
              <View style={[styles.rowIconWrap, styles.iconWrapButter]}>
                <Ionicons
                  name="shield-checkmark-outline"
                  size={18}
                  color={COLORS.navy}
                />
              </View>
              <View style={styles.rowCopy}>
                <Text style={styles.rowTitle}>Privacy & Security</Text>
                <Text style={styles.rowSubtitle} numberOfLines={1}>
                  Manage your Ask private chat availability
                </Text>
              </View>
              <Ionicons
                name="chevron-forward"
                size={18}
                color={COLORS.textMuted}
              />
            </Pressable>

            <View style={styles.rowHairline} />

            <Pressable
              style={({ pressed }) => [
                styles.folderRow,
                webPointerStyle,
                pressed && styles.folderRowPressed,
              ]}
              onPress={() => onNavigate('ProfileFAQ')}
              accessibilityRole="button"
              accessibilityLabel="Open FAQ"
            >
              <View style={[styles.rowIconWrap, styles.iconWrapPink]}>
                <Ionicons
                  name="help-circle-outline"
                  size={18}
                  color={COLORS.maroon}
                />
              </View>
              <View style={styles.rowCopy}>
                <Text style={styles.rowTitle}>FAQ</Text>
                <Text style={styles.rowSubtitle} numberOfLines={1}>
                  Leveling, points, cooldowns & fairness rules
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

        {/* GROUP 4: SESSION & DATA ACTIONS */}
        <View style={styles.folderSection}>
          <Text style={styles.folderHeader}>SESSION & DATA</Text>
          <SectionCard style={styles.sessionCard}>
            <View style={styles.sessionActionsRow}>
              <Pressable
                style={({ pressed }) => [
                  styles.signOutBtn,
                  webPointerStyle,
                  pressed && styles.actionBtnPressed,
                ]}
                onPress={onSignOut}
                accessibilityRole="button"
                accessibilityLabel="Sign Out or Switch Username"
              >
                <Ionicons
                  name="log-out-outline"
                  size={16}
                  color={COLORS.maroon}
                />
                <Text style={styles.signOutBtnText}>
                  Sign Out / Switch Username
                </Text>
              </Pressable>

              <Pressable
                style={({ pressed }) => [
                  styles.resetBtn,
                  webPointerStyle,
                  pressed && styles.actionBtnPressed,
                ]}
                onPress={() => setResetConfirmVisible(true)}
                accessibilityRole="button"
                accessibilityLabel="Reset Demo Data"
              >
                <Ionicons
                  name="refresh-outline"
                  size={16}
                  color={COLORS.danger}
                />
                <Text style={styles.resetBtnText}>Reset Demo Data</Text>
              </Pressable>
            </View>
          </SectionCard>
        </View>
        </Animated.View>
        </Animated.ScrollView>

        {/* Sticky Frosted Translucent Header positioned over scrolling content */}
        <FrostedScrollHeader
          scrollY={scrollY}
          onLayout={handleHeaderLayout}
          contentStyle={[
            styles.stickyHeaderInner,
            isDesktopWeb && styles.contentInnerDesktop,
          ]}
        >
          <Text style={styles.stickyHeaderTitle}>Profile</Text>
          {profile.studentName ? (
            <Animated.Text
              style={[
                styles.stickyUsernamePill,
                { opacity: compactUserOpacity },
              ]}
              numberOfLines={1}
            >
              @{profile.studentName}
            </Animated.Text>
          ) : null}
        </FrostedScrollHeader>
      </View>

      {/* Reset Demo Data Confirmation Modal */}
      <Modal
        visible={resetConfirmVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setResetConfirmVisible(false)}
      >
        <View style={styles.modalBackdrop}>
          <View
            style={[styles.modalCard, isDesktopWeb && styles.modalCardDesktop]}
          >
            <Text style={styles.modalEyebrow}>LOCAL STORAGE</Text>
            <Text style={styles.modalTitle}>Reset Local Demo Data?</Text>
            <Text style={styles.modalBody}>
              This resets rooms, Q&A, and local profile cache back to default
              demo values and returns to the Studyble welcome screen.
            </Text>
            <View style={styles.modalActions}>
              <Pressable
                style={[styles.modalCancelBtn, webPointerStyle]}
                onPress={() => setResetConfirmVisible(false)}
              >
                <Text style={styles.modalCancelText}>Cancel</Text>
              </Pressable>
              <Pressable
                style={[styles.modalDangerBtn, webPointerStyle]}
                onPress={() => {
                  setResetConfirmVisible(false);
                  onResetAll();
                }}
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
  stickyHeaderInner: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 11,
  },
  stickyHeaderTitle: {
    fontSize: 17,
    fontFamily: FONTS.extraBold,
    color: COLORS.maroon,
    letterSpacing: -0.2,
  },
  stickyUsernamePill: {
    fontSize: 12,
    fontFamily: FONTS.bold,
    color: COLORS.maroon,
    backgroundColor: COLORS.babyPink,
    paddingHorizontal: 9,
    paddingVertical: 2,
    borderRadius: 999,
    overflow: 'hidden',
  },
  container: {
    flexGrow: 1,
    paddingHorizontal: 16,
    paddingBottom: 110,
  },
  containerDesktop: {
    paddingHorizontal: 24,
  },
  contentInner: {
    width: '100%',
    gap: 18,
  },
  contentInnerDesktop: {
    maxWidth: PROFILE_MAX_WIDTH,
    alignSelf: 'center',
  },
  profileHeader: {
    alignSelf: 'center',
    width: '100%',
    alignItems: 'center',
    gap: 10,
    paddingBottom: 6,
  },
  avatarOuterRing: {
    width: 104,
    height: 104,
    borderRadius: 999,
    borderWidth: 3,
    borderColor: COLORS.maroon,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.butterYellow,
  },
  avatarInnerCircle: {
    width: 88,
    height: 88,
    borderRadius: 999,
    backgroundColor: COLORS.babyPinkSoft,
    borderWidth: 2,
    borderColor: COLORS.babyPink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarEmoji: {
    fontSize: 42,
    fontFamily: FONTS.regular,
  },
  usernameTitle: {
    fontSize: 22,
    fontFamily: FONTS.extraBold,
    color: COLORS.navy,
    textAlign: 'center',
  },
  summaryCard: {
    backgroundColor: COLORS.navy,
    borderColor: COLORS.navy,
    gap: 8,
  },
  summaryTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  rankText: {
    fontSize: 12,
    fontFamily: FONTS.extraBold,
    letterSpacing: 0.8,
    color: COLORS.butterYellow,
  },
  pointsPill: {
    fontSize: 12,
    fontFamily: FONTS.extraBold,
    color: COLORS.maroon,
    backgroundColor: COLORS.babyPink,
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 999,
    overflow: 'hidden',
  },
  progressTrack: {
    height: 7,
    backgroundColor: COLORS.maroonSoft,
    borderRadius: 999,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: COLORS.butterYellow,
    borderRadius: 999,
  },
  progressMeta: {
    fontSize: 11.5,
    fontFamily: FONTS.semiBold,
    color: COLORS.babyPink,
  },
  dailyCapPill: {
    backgroundColor: COLORS.maroonSoft,
    borderWidth: 1,
    borderColor: COLORS.babyPinkBorder,
    borderRadius: 9,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  dailyCapText: {
    fontSize: 11.5,
    fontFamily: FONTS.bold,
    color: COLORS.babyPink,
  },
  folderSection: {
    gap: 7,
  },
  folderHeader: {
    fontSize: 11.5,
    fontFamily: FONTS.extraBold,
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
    paddingVertical: 14,
  },
  folderRowPressed: {
    backgroundColor: COLORS.surfaceSoft,
  },
  rowIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconWrapButter: {
    backgroundColor: COLORS.butterYellow,
    borderWidth: 1,
    borderColor: COLORS.butterYellowBorder,
  },
  iconWrapPink: {
    backgroundColor: COLORS.babyPink,
    borderWidth: 1,
    borderColor: COLORS.babyPinkBorder,
  },
  rowCopy: {
    flex: 1,
    gap: 2,
  },
  rowTitle: {
    fontSize: 15,
    fontFamily: FONTS.bold,
    color: COLORS.navy,
  },
  rowSubtitle: {
    fontSize: 12,
    fontFamily: FONTS.regular,
    color: COLORS.textMuted,
  },
  rowHairline: {
    height: 1,
    backgroundColor: COLORS.border,
    marginLeft: 62,
  },
  sessionCard: {
    gap: 10,
  },
  sessionActionsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  signOutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    flexGrow: 1,
    backgroundColor: COLORS.babyPinkSoft,
    borderWidth: 1,
    borderColor: COLORS.maroon,
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderRadius: 12,
  },
  signOutBtnText: {
    fontSize: 13,
    fontFamily: FONTS.extraBold,
    color: COLORS.maroon,
  },
  resetBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    flexGrow: 1,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.danger,
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderRadius: 12,
  },
  resetBtnText: {
    fontSize: 13,
    fontFamily: FONTS.bold,
    color: COLORS.danger,
  },
  actionBtnPressed: {
    opacity: 0.85,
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
  modalCardDesktop: {
    width: '100%',
    maxWidth: 460,
    alignSelf: 'center',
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
