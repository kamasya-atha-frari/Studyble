import React, { useMemo, useState } from 'react';
import {
  LayoutAnimation,
  Platform,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  UIManager,
  View,
} from 'react-native';
import { COLORS, FONTS } from '../theme/tokens';
import { StudyProfileState } from '../types/studyble';
import {
  DAILY_VERIFIED_LIMIT_LOW_LEVEL,
  POINTS_PER_LEVEL,
  PRIVATE_HELP_REWARD_POINTS,
  QNA_VERIFIED_ANSWER_POINTS,
} from '../utils/progression';
import {
  PROFILE_MAX_WIDTH,
  useResponsiveLayout,
  webPointerStyle,
} from '../utils/responsive';

if (
  Platform.OS === 'android' &&
  UIManager.setLayoutAnimationEnabledExperimental
) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

interface ProfileFAQScreenProps {
  profile: StudyProfileState;
  onBack: () => void;
}

interface FAQItem {
  id: string;
  q: string;
  a: string;
}

export function ProfileFAQScreen({
  onBack,
}: ProfileFAQScreenProps) {
  const { isDesktopWeb } = useResponsiveLayout();
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});

  const faqItems: ReadonlyArray<FAQItem> = useMemo(
    () => [
      {
        id: 'study-rooms',
        q: 'How do Live Study Rooms work?',
        a: 'Studyble matches you into personalized live rooms based on your profile: the open General Room (all majors), your dedicated Major Room, your enrolled Course rooms, and your Interest rooms. Cameras start off by default for a calm co-studying space.',
      },
      {
        id: 'leveling',
        q: 'How does leveling and rank progression work?',
        a: `Every ${POINTS_PER_LEVEL} points raises your level by +1. Ranks progress across three tiers: 0–9 pts is Learner, 10–100 pts is Helper, and 110+ pts unlocks Pro Helper.`,
      },
      {
        id: 'earning-points',
        q: 'How do I earn points?',
        a: `Points are awarded only for genuine peer help: +${QNA_VERIFIED_ANSWER_POINTS} pt when your Q&A answer is verified or your live room answer wins the 30-second community vote, and +${PRIVATE_HELP_REWARD_POINTS} pts when a peer marks your Private Chat answer as correct and completes verification.`,
      },
      {
        id: 'pro-at-badges',
        q: 'How do I unlock Pro At specialist badges?',
        a: 'Open Profile → Pro At Certification and pass a quick subject validation quiz. Earned badges appear on your profile and live study room card so peers know which subjects you can help with.',
      },
      {
        id: 'live-votes',
        q: 'How do live room 30-second answer votes work?',
        a: 'When someone answers a live question in a study room, participants have 30 seconds to Upvote or Downvote. If Upvotes exceed Downvotes, the answer is accepted (+1 pt subject to daily cap) and archived in Q&A. Otherwise, it is discarded (+0 pts).',
      },
      {
        id: 'private-chat-cooldown',
        q: 'Is there a cooldown for Private Chat points?',
        a: `Verified Private Chat help (+${PRIVATE_HELP_REWARD_POINTS} pts) enforces a 24-hour cooldown per individual peer to prevent point farming.`,
      },
      {
        id: 'verify-once',
        q: 'How many times can I verify an answer?',
        a: `Each user can verify a specific answer (+${QNA_VERIFIED_ANSWER_POINTS} pt) only once (Once-Per-Person Verification).`,
      },
      {
        id: 'daily-cap',
        q: 'Is there a daily limit on verified answers?',
        a: `Users in Levels 1–10 can earn up to ${DAILY_VERIFIED_LIMIT_LOW_LEVEL} verified answers per calendar day (Level 1–10 Daily Cap).`,
      },
      {
        id: 'timer-points',
        q: 'Do Pomodoro focus or break timers award points?',
        a: 'No—Pomodoro focus and break timers are strictly for calm productivity and award 0 points.',
      },
    ],
    []
  );

  const handleToggleItem = (id: string) => {
    if (Platform.OS !== 'web') {
      LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    }
    setExpandedIds((prev) => ({
      ...prev,
      [id]: !prev[id],
    }));
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView
        contentContainerStyle={[
          styles.container,
          isDesktopWeb && styles.containerDesktop,
        ]}
        showsVerticalScrollIndicator={false}
      >
        <Pressable style={[styles.backBtn, webPointerStyle]} onPress={onBack}>
          <Text style={styles.backText}>← Back</Text>
        </Pressable>

        <Text style={styles.screenTitle}>FAQ</Text>
        <Text style={styles.screenSubtitle}>
          Tap any question below to view how Studyble, points, and fairness
          rules work
        </Text>

        {/* Expandable Accordion FAQ Cards */}
        <View style={styles.accordionList}>
          {faqItems.map((item) => {
            const expanded = Boolean(expandedIds[item.id]);
            return (
              <View
                key={item.id}
                style={[
                  styles.accordionCard,
                  expanded && styles.accordionCardExpanded,
                ]}
              >
                <Pressable
                  style={({ pressed }) => [
                    styles.accordionHeader,
                    pressed && styles.accordionHeaderPressed,
                  ]}
                  onPress={() => handleToggleItem(item.id)}
                  accessibilityRole="button"
                  accessibilityState={{ expanded }}
                  accessibilityLabel={item.q}
                >
                  <Text style={styles.questionText}>{item.q}</Text>
                  <View
                    style={[
                      styles.toggleBadge,
                      expanded && styles.toggleBadgeExpanded,
                    ]}
                  >
                    <Text
                      style={[
                        styles.toggleSymbol,
                        expanded && styles.toggleSymbolExpanded,
                      ]}
                    >
                      {expanded ? '−' : '+'}
                    </Text>
                  </View>
                </Pressable>

                {expanded ? (
                  <View style={styles.accordionBody}>
                    <Text style={styles.answerText}>{item.a}</Text>
                  </View>
                ) : null}
              </View>
            );
          })}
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
    width: '100%',
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 112,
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
    color: COLORS.maroon,
  },
  screenSubtitle: {
    fontSize: 13,
    fontFamily: FONTS.regular,
    color: COLORS.textMuted,
    marginBottom: 4,
  },
  accordionList: {
    gap: 10,
  },
  accordionCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    overflow: 'hidden',
    shadowColor: '#0F172A',
    shadowOpacity: 0.05,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 2,
  },
  accordionCardExpanded: {
    borderColor: COLORS.babyPinkBorder,
  },
  accordionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingHorizontal: 15,
    paddingVertical: 14,
  },
  accordionHeaderPressed: {
    backgroundColor: COLORS.surfaceSoft,
  },
  questionText: {
    flex: 1,
    fontSize: 14.5,
    fontFamily: FONTS.bold,
    color: COLORS.navy,
    lineHeight: 20,
  },
  toggleBadge: {
    width: 28,
    height: 28,
    borderRadius: 999,
    backgroundColor: COLORS.babyPinkSoft,
    borderWidth: 1,
    borderColor: COLORS.babyPinkBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  toggleBadgeExpanded: {
    backgroundColor: COLORS.butterYellow,
    borderColor: COLORS.butterYellowBorder,
  },
  toggleSymbol: {
    fontSize: 17,
    fontFamily: FONTS.extraBold,
    color: COLORS.maroon,
    lineHeight: 19,
  },
  toggleSymbolExpanded: {
    color: COLORS.maroon,
  },
  accordionBody: {
    paddingHorizontal: 15,
    paddingBottom: 15,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    backgroundColor: '#FFFDFB',
  },
  answerText: {
    fontSize: 13.5,
    fontFamily: FONTS.regular,
    color: COLORS.textPrimary,
    lineHeight: 20,
  },
});
