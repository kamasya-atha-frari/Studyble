import React, { useMemo, useState } from 'react';
import {
  Pressable,
  SafeAreaView,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { COLORS, FONTS } from '../theme/tokens';
import { StudyProfileState } from '../types/studyble';
import { getProgressionInfo } from '../utils/progression';

interface StudyReceiptScreenProps {
  profile: StudyProfileState;
  joinedRoomsCount: number;
  questionsCount: number;
  onBack: () => void;
}

export function StudyReceiptScreen({
  profile,
  joinedRoomsCount,
  questionsCount,
  onBack,
}: StudyReceiptScreenProps) {
  const [shareFeedback, setShareFeedback] = useState<string>('');

  const progression = useMemo(
    () => getProgressionInfo(profile.points),
    [profile.points]
  );

  const dateStamp = useMemo(() => {
    return new Date().toLocaleDateString('en-US', {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  }, []);

  const buildShareText = () => {
    const badgesText =
      profile.specialistBadges.length > 0
        ? profile.specialistBadges.join(', ')
        : 'None yet';

    const lines = [
      '☕ STUDYBLE — STUDY RECEIPT',
      `Date: ${dateStamp}`,
      '------------------------------',
      `Username: ${profile.studentName}`,
      `Major: ${profile.jurusan}`,
      `Role & Level: ${progression.rankTitle} (Level ${progression.level})`,
      `Completed Focus: ${profile.completedFocusMinutes} min (${profile.completedSessions} sessions)`,
      `Joined Rooms: ${joinedRoomsCount} · Peer Q&A: ${questionsCount}`,
      `Current Goal: ${profile.goal}`,
      `Pro At Badges: ${badgesText}`,
      '------------------------------',
      `TOTAL POINTS: ${profile.points} pts`,
      'Keep showing up calmly, one focus block at a time.',
    ];
    return lines.join('\n');
  };

  const handleShare = async () => {
    try {
      const result = await Share.share({
        title: 'Studyble Study Receipt',
        message: buildShareText(),
      });
      if (result.action === Share.sharedAction) {
        setShareFeedback('Study Receipt shared!');
      } else {
        setShareFeedback('Share sheet closed.');
      }
    } catch {
      setShareFeedback('Unable to open share sheet on this device.');
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView
        contentContainerStyle={styles.container}
        showsVerticalScrollIndicator={false}
      >
        <Pressable style={styles.backBtn} onPress={onBack}>
          <Text style={styles.backText}>← Back</Text>
        </Pressable>

        <View style={styles.receiptPaper}>
          <View style={styles.header}>
            <Text style={styles.brandMark}>☕ STUDYBLE CO-WORKING</Text>
            <Text style={styles.receiptTitle}>STUDY RECEIPT</Text>
            <Text style={styles.dateText}>{dateStamp}</Text>
          </View>

          <View style={styles.dashedDivider} />

          <View style={styles.rowList}>
            <View style={styles.kvRow}>
              <Text style={styles.kvLabel}>USERNAME</Text>
              <Text style={styles.kvValue}>{profile.studentName}</Text>
            </View>
            <View style={styles.kvRow}>
              <Text style={styles.kvLabel}>MAJOR</Text>
              <Text style={styles.kvValue}>{profile.jurusan}</Text>
            </View>
            <View style={styles.kvRow}>
              <Text style={styles.kvLabel}>ROLE & LEVEL</Text>
              <Text style={styles.kvValue}>
                {progression.rankTitle} · Lv.{progression.level}
              </Text>
            </View>
          </View>

          <View style={styles.dashedDivider} />

          <View style={styles.rowList}>
            <View style={styles.kvRow}>
              <Text style={styles.kvLabel}>FOCUS MINUTES</Text>
              <Text style={styles.kvValue}>
                {profile.completedFocusMinutes} min ({profile.completedSessions}{' '}
                {profile.completedSessions === 1 ? 'session' : 'sessions'})
              </Text>
            </View>
            <View style={styles.kvRow}>
              <Text style={styles.kvLabel}>JOINED ROOMS</Text>
              <Text style={styles.kvValue}>{joinedRoomsCount}</Text>
            </View>
            <View style={styles.kvRow}>
              <Text style={styles.kvLabel}>PEER Q&A THREADS</Text>
              <Text style={styles.kvValue}>{questionsCount}</Text>
            </View>
            <View style={styles.goalBlock}>
              <Text style={styles.kvLabel}>CURRENT STUDY GOAL</Text>
              <Text style={styles.goalValue}>{profile.goal}</Text>
            </View>
            <View style={styles.goalBlock}>
              <Text style={styles.kvLabel}>EARNED “PRO AT” BADGES</Text>
              {profile.specialistBadges.length > 0 ? (
                <View style={styles.badgesWrap}>
                  {profile.specialistBadges.map((badge) => (
                    <View key={badge} style={styles.badgePill}>
                      <Text style={styles.badgePillText}>✦ {badge}</Text>
                    </View>
                  ))}
                </View>
              ) : (
                <Text style={styles.mutedValue}>
                  None unlocked yet (score 4/5 in Pro At Certification)
                </Text>
              )}
            </View>
          </View>

          <View style={styles.solidDivider} />

          <View style={styles.totalRow}>
            <Text style={styles.totalLabel}>TOTAL POINTS</Text>
            <Text style={styles.totalValue}>{profile.points} PTS</Text>
          </View>

          <View style={styles.stampContainer}>
            <View style={styles.stampBox}>
              <Text style={styles.stampText}>WELL DONE ✦</Text>
            </View>
          </View>

          <Text style={styles.footerQuote}>
            “Small, steady study blocks build lasting mastery.”
          </Text>
        </View>

        {shareFeedback ? (
          <Text style={styles.feedbackText}>{shareFeedback}</Text>
        ) : null}

        <Pressable style={styles.shareBtn} onPress={handleShare}>
          <Text style={styles.shareBtnText}>Share Study Receipt</Text>
        </Pressable>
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
  receiptPaper: {
    backgroundColor: COLORS.surface,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 20,
    gap: 12,
  },
  header: {
    alignItems: 'center',
    gap: 3,
  },
  brandMark: {
    fontSize: 11,
    fontFamily: FONTS.bold,
    letterSpacing: 1.2,
    color: COLORS.sage,
  },
  receiptTitle: {
    fontSize: 21,
    fontFamily: FONTS.extraBold,
    letterSpacing: 1.5,
    color: COLORS.navy,
  },
  dateText: {
    fontSize: 11,
    color: COLORS.textMuted,
    fontFamily: FONTS.semiBold,
  },
  dashedDivider: {
    borderBottomWidth: 1,
    borderStyle: 'dashed',
    borderColor: COLORS.border,
  },
  solidDivider: {
    borderBottomWidth: 2,
    borderColor: COLORS.navy,
  },
  rowList: {
    gap: 9,
  },
  kvRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 12,
  },
  kvLabel: {
    fontSize: 11,
    fontFamily: FONTS.bold,
    letterSpacing: 0.6,
    color: COLORS.textMuted,
  },
  kvValue: {
    fontSize: 13,
    fontFamily: FONTS.bold,
    color: COLORS.navy,
    textAlign: 'right',
    flexShrink: 1,
  },
  goalBlock: {
    gap: 4,
  },
  goalValue: {
    fontSize: 13,
    fontFamily: FONTS.regular,
    color: COLORS.textPrimary,
    lineHeight: 18,
    backgroundColor: COLORS.surfaceSoft,
    borderRadius: 8,
    padding: 9,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  badgesWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 2,
  },
  badgePill: {
    backgroundColor: COLORS.butterYellowSoft,
    borderWidth: 1,
    borderColor: COLORS.butterYellowBorder,
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 999,
  },
  badgePillText: {
    fontSize: 11,
    fontFamily: FONTS.bold,
    color: COLORS.accentText,
  },
  mutedValue: {
    fontSize: 12,
    fontFamily: FONTS.regular,
    color: COLORS.textMuted,
    fontStyle: 'italic',
  },
  totalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  totalLabel: {
    fontSize: 13,
    fontFamily: FONTS.extraBold,
    letterSpacing: 0.8,
    color: COLORS.navy,
  },
  totalValue: {
    fontSize: 20,
    fontFamily: FONTS.extraBold,
    color: COLORS.sage,
  },
  stampContainer: {
    alignItems: 'center',
    marginTop: 2,
  },
  stampBox: {
    borderWidth: 2,
    borderColor: COLORS.butterYellowBorder,
    backgroundColor: COLORS.butterYellowSoft,
    borderRadius: 8,
    paddingHorizontal: 14,
    paddingVertical: 4,
    transform: [{ rotate: '-2deg' }],
  },
  stampText: {
    fontSize: 12,
    fontFamily: FONTS.extraBold,
    letterSpacing: 1.4,
    color: COLORS.accentText,
  },
  footerQuote: {
    fontSize: 12,
    fontFamily: FONTS.regular,
    fontStyle: 'italic',
    color: COLORS.textMuted,
    textAlign: 'center',
  },
  feedbackText: {
    fontSize: 12,
    fontFamily: FONTS.bold,
    color: COLORS.sage,
    textAlign: 'center',
  },
  shareBtn: {
    backgroundColor: COLORS.butterYellow,
    borderWidth: 1,
    borderColor: COLORS.butterYellowBorder,
    paddingVertical: 13,
    borderRadius: 12,
    alignItems: 'center',
  },
  shareBtnText: {
    fontSize: 14,
    fontFamily: FONTS.extraBold,
    color: COLORS.accentText,
  },
});
