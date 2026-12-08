import React, { useMemo } from 'react';
import {
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SectionCard } from '../components/SectionCard';
import { COLORS, FONTS } from '../theme/tokens';
import { StudyProfileState } from '../types/studyble';
import {
  DAILY_VERIFIED_LIMIT_LOW_LEVEL,
  POINTS_PER_LEVEL,
  PRIVATE_HELP_REWARD_POINTS,
  QNA_VERIFIED_ANSWER_POINTS,
  getProgressionInfo,
  getTodayVerifiedCount,
  isSubjectToDailyVerifiedCap,
} from '../utils/progression';

interface ProfileFAQScreenProps {
  profile: StudyProfileState;
  onBack: () => void;
}

export function ProfileFAQScreen({
  profile,
  onBack,
}: ProfileFAQScreenProps) {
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

  const faqItems = [
    {
      q: 'How does leveling and rank progression work?',
      a: `Every ${POINTS_PER_LEVEL} points raises your level by +1. Ranks progress across three tiers: 0–9 pts is Learner, 10–100 pts is Helper, and 110+ pts unlocks Pro Helper.`,
    },
    {
      q: 'How do I earn points?',
      a: `Points are awarded only for genuine peer help: +${QNA_VERIFIED_ANSWER_POINTS} pt when your Peer Q&A answer is verified or your live room answer wins the 30-second community vote, and +${PRIVATE_HELP_REWARD_POINTS} pts when a peer marks your Private Chat answer as correct and completes verification. Pomodoro focus and break timers award 0 pts.`,
    },
    {
      q: 'What is the daily verification limit for Levels 1–10?',
      a: `To keep progression fair and prevent point farming, users in Levels 1–10 can earn up to ${DAILY_VERIFIED_LIMIT_LOW_LEVEL} verified answers per calendar day. The counter resets automatically at the start of each new day.`,
    },
    {
      q: 'Why is there a 24-hour cooldown in Private Chat?',
      a: `After completing a verified 1-on-1 help session (+${PRIVATE_HELP_REWARD_POINTS} pts) with a peer, a 24-hour cooldown applies to that specific peer before another verified reward can be earned from them.`,
    },
    {
      q: 'How do live room 30-second answer votes work?',
      a: 'When someone answers a live question in a study room, participants have 30 seconds to Upvote or Downvote. If Upvotes exceed Downvotes, the answer is accepted (+1 pt subject to daily cap). Otherwise, it is discarded (+0 pts) and archived in a muted gray card.',
    },
  ];

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView
        contentContainerStyle={styles.container}
        showsVerticalScrollIndicator={false}
      >
        <Pressable style={styles.backBtn} onPress={onBack}>
          <Text style={styles.backText}>← Back</Text>
        </Pressable>

        <Text style={styles.screenTitle}>FAQ</Text>
        <Text style={styles.screenSubtitle}>
          Leveling, points, and daily verification limits explained
        </Text>

        {/* Live Progress Summary Card */}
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

        {faqItems.map((item) => (
          <SectionCard key={item.q} style={styles.faqCard}>
            <Text style={styles.questionText}>{item.q}</Text>
            <Text style={styles.answerText}>{item.a}</Text>
          </SectionCard>
        ))}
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
  faqCard: {
    gap: 6,
  },
  questionText: {
    fontSize: 14.5,
    fontFamily: FONTS.extraBold,
    color: COLORS.navy,
    lineHeight: 20,
  },
  answerText: {
    fontSize: 13,
    fontFamily: FONTS.regular,
    color: COLORS.textPrimary,
    lineHeight: 19,
  },
});
