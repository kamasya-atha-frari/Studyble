import React from 'react';
import {
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, FONTS } from '../theme/tokens';
import { StudyProfileState } from '../types/studyble';

export type ProfileSubScreen =
  | 'ManageProfile'
  | 'ProAtCertification'
  | 'StudyReceipt'
  | 'PrivacySettings'
  | 'ProfileFAQ';

interface ProfileScreenProps {
  profile: StudyProfileState;
  onNavigate: (screen: ProfileSubScreen) => void;
}

export function ProfileScreen({
  profile,
  onNavigate,
}: ProfileScreenProps) {
  const badgeCount = profile.specialistBadges.length;

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView
        contentContainerStyle={styles.container}
        showsVerticalScrollIndicator={false}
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

        {/* GROUP 1: ACCOUNT */}
        <View style={styles.folderSection}>
          <Text style={styles.folderHeader}>ACCOUNT</Text>
          <View style={styles.folderCard}>
            <Pressable
              style={({ pressed }) => [
                styles.folderRow,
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
                  Ask private chat, camera defaults & anti-farming rules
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
                  Leveling, points & daily verification limits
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
      </ScrollView>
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
    paddingTop: 22,
    paddingBottom: 34,
    gap: 18,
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
});
