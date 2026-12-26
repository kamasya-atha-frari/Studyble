import React, { useState } from 'react';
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
import {
  PROFILE_MAX_WIDTH,
  useResponsiveLayout,
  webPointerStyle,
} from '../utils/responsive';

interface QuizQuestion {
  id: string;
  prompt: string;
  options: string[];
  correctIndex: number;
}

interface QuizTrack {
  id: 'statistics' | 'math';
  badgeName: string;
  subtitle: string;
  questions: QuizQuestion[];
}

const PASSING_SCORE = 4;

const QUIZ_TRACKS: QuizTrack[] = [
  {
    id: 'statistics',
    badgeName: 'Pro at Statistics',
    subtitle: '5 quick questions on distributions, central tendency & inference',
    questions: [
      {
        id: 'st-1',
        prompt:
          'Which measure of central tendency is least affected by extreme outliers?',
        options: ['Arithmetic Mean', 'Median', 'Range', 'Variance'],
        correctIndex: 1,
      },
      {
        id: 'st-2',
        prompt:
          'In hypothesis testing, if p-value < α (e.g., 0.05), what is the standard decision?',
        options: [
          'Reject the null hypothesis (H0)',
          'Prove H0 is 100% true',
          'Increase sample variance',
          'Discard the alternative hypothesis',
        ],
        correctIndex: 0,
      },
      {
        id: 'st-3',
        prompt: 'Standard deviation is the square root of which metric?',
        options: ['Median', 'Interquartile Range', 'Variance', 'Mode'],
        correctIndex: 2,
      },
      {
        id: 'st-4',
        prompt:
          'For a normal distribution, roughly what percentage of data lies within ±1 standard deviation of the mean?',
        options: ['50%', '68%', '95%', '99.7%'],
        correctIndex: 1,
      },
      {
        id: 'st-5',
        prompt: 'A Pearson correlation coefficient of r = -0.92 indicates:',
        options: [
          'No linear relationship',
          'Weak positive linear relationship',
          'Strong negative linear relationship',
          'Direct causal proof',
        ],
        correctIndex: 2,
      },
    ],
  },
  {
    id: 'math',
    badgeName: 'Pro at Math',
    subtitle: '5 quick questions on calculus, algebra & linear matrices',
    questions: [
      {
        id: 'ma-1',
        prompt: 'What is the derivative of f(x) = x³ with respect to x?',
        options: ['x²', '3x²', '3x³', '2x'],
        correctIndex: 1,
      },
      {
        id: 'ma-2',
        prompt: 'What is the value of log₁₀(1000)?',
        options: ['2', '3', '10', '100'],
        correctIndex: 1,
      },
      {
        id: 'ma-3',
        prompt:
          'What is the determinant of the 2×2 matrix [[3, 2], [1, 4]]?',
        options: ['10', '12', '14', '6'],
        correctIndex: 0,
      },
      {
        id: 'ma-4',
        prompt: 'If 2x - 5 = 11, what is the value of x?',
        options: ['3', '6', '8', '16'],
        correctIndex: 2,
      },
      {
        id: 'ma-5',
        prompt: 'What is the sum of the interior angles of any triangle?',
        options: ['90°', '180°', '270°', '360°'],
        correctIndex: 1,
      },
    ],
  },
];

interface ProAtCertificationScreenProps {
  unlockedBadges: string[];
  onUnlockBadge: (badgeName: string) => void;
  onBack: () => void;
}

export function ProAtCertificationScreen({
  unlockedBadges,
  onUnlockBadge,
  onBack,
}: ProAtCertificationScreenProps) {
  const { isDesktopWeb } = useResponsiveLayout();
  const [selectedTrack, setSelectedTrack] = useState<QuizTrack | null>(null);
  const [questionIndex, setQuestionIndex] = useState<number>(0);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [score, setScore] = useState<number>(0);
  const [finished, setFinished] = useState<boolean>(false);

  const resetQuizState = () => {
    setSelectedTrack(null);
    setQuestionIndex(0);
    setSelectedOption(null);
    setScore(0);
    setFinished(false);
  };

  const handleStartTrack = (track: QuizTrack) => {
    setSelectedTrack(track);
    setQuestionIndex(0);
    setSelectedOption(null);
    setScore(0);
    setFinished(false);
  };

  const handleNext = () => {
    if (!selectedTrack || selectedOption === null) return;
    const currentQ = selectedTrack.questions[questionIndex];
    const nextScore =
      selectedOption === currentQ.correctIndex ? score + 1 : score;

    if (questionIndex + 1 < selectedTrack.questions.length) {
      setScore(nextScore);
      setQuestionIndex((prev) => prev + 1);
      setSelectedOption(null);
    } else {
      setScore(nextScore);
      setFinished(true);
      if (nextScore >= PASSING_SCORE) {
        onUnlockBadge(selectedTrack.badgeName);
      }
    }
  };

  const currentQuestion = selectedTrack
    ? selectedTrack.questions[questionIndex]
    : null;
  const passed = score >= PASSING_SCORE;

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView
        contentContainerStyle={[
          styles.container,
          isDesktopWeb && styles.containerDesktop,
        ]}
        showsVerticalScrollIndicator={false}
      >
        <Pressable
          style={[styles.backBtn, webPointerStyle]}
          onPress={selectedTrack ? resetQuizState : onBack}
        >
          <Text style={styles.backText}>
            {selectedTrack ? '← All Certifications' : '← Back'}
          </Text>
        </Pressable>

        <Text style={styles.screenTitle}>Pro At Certification</Text>
        <Text style={styles.screenSubtitle}>
          Pass a short subject quiz ({PASSING_SCORE}/5) to unlock a verified
          specialist badge
        </Text>

        {/* Earned Badges Overview */}
        <SectionCard style={styles.card}>
          <Text style={styles.sectionLabel}>YOUR EARNED BADGES</Text>
          {unlockedBadges.length > 0 ? (
            <View style={styles.badgesWrap}>
              {unlockedBadges.map((badge) => (
                <View key={badge} style={styles.badgePill}>
                  <Text style={styles.badgePillText}>✦ {badge}</Text>
                </View>
              ))}
            </View>
          ) : (
            <View style={styles.emptyBadgeBox}>
              <Text style={styles.emptyBadgeText}>
                No specialist badges unlocked yet — pick a subject below to take
                a 5-question validation quiz.
              </Text>
            </View>
          )}
        </SectionCard>

        {!selectedTrack ? (
          <SectionCard style={styles.card}>
            <Text style={styles.sectionLabel}>AVAILABLE SUBJECT QUIZZES</Text>
            <View style={styles.trackList}>
              {QUIZ_TRACKS.map((track) => {
                const alreadyUnlocked = unlockedBadges.includes(
                  track.badgeName
                );
                return (
                  <Pressable
                    key={track.id}
                    style={[
                      styles.trackCard,
                      alreadyUnlocked && styles.trackCardUnlocked,
                    ]}
                    onPress={() => handleStartTrack(track)}
                  >
                    <View style={styles.trackTop}>
                      <Text style={styles.trackTitle}>✦ {track.badgeName}</Text>
                      <Text
                        style={[
                          styles.trackStatus,
                          alreadyUnlocked && styles.trackStatusDone,
                        ]}
                      >
                        {alreadyUnlocked ? 'Unlocked ✓' : 'Start Quiz →'}
                      </Text>
                    </View>
                    <Text style={styles.trackSubtitle}>{track.subtitle}</Text>
                  </Pressable>
                );
              })}
            </View>
          </SectionCard>
        ) : finished ? (
          <SectionCard style={styles.resultBox}>
            <Text style={styles.resultEmoji}>{passed ? '🎉' : '📚'}</Text>
            <Text style={styles.resultTitle}>
              {passed
                ? `Badge Unlocked: ${selectedTrack.badgeName}`
                : 'Almost there! Keep practicing'}
            </Text>
            <Text style={styles.resultScore}>
              Your Score: {score} / {selectedTrack.questions.length}
            </Text>
            <Text style={styles.resultHint}>
              {passed
                ? 'Your specialist badge is saved to your profile and shown on your Live Study Room card.'
                : `Score at least ${PASSING_SCORE}/5 to unlock the ${selectedTrack.badgeName} badge.`}
            </Text>

            <View style={styles.resultActions}>
              {!passed ? (
                <Pressable
                  style={styles.retryBtn}
                  onPress={() => handleStartTrack(selectedTrack)}
                >
                  <Text style={styles.retryBtnText}>Try Again</Text>
                </Pressable>
              ) : null}
              <Pressable style={styles.doneBtn} onPress={resetQuizState}>
                <Text style={styles.doneBtnText}>Back to Certifications</Text>
              </Pressable>
            </View>
          </SectionCard>
        ) : currentQuestion ? (
          <SectionCard style={styles.card}>
            <View style={styles.progressRow}>
              <Text style={styles.progressLabel}>
                {selectedTrack.badgeName} · Question {questionIndex + 1} of{' '}
                {selectedTrack.questions.length}
              </Text>
              <Text style={styles.progressHint}>Pass: {PASSING_SCORE}/5</Text>
            </View>

            <Text style={styles.questionPrompt}>{currentQuestion.prompt}</Text>

            <View style={styles.optionsList}>
              {currentQuestion.options.map((option, idx) => {
                const isSelected = selectedOption === idx;
                return (
                  <Pressable
                    key={option}
                    style={[
                      styles.optionItem,
                      isSelected && styles.optionItemSelected,
                    ]}
                    onPress={() => setSelectedOption(idx)}
                  >
                    <Text
                      style={[
                        styles.optionText,
                        isSelected && styles.optionTextSelected,
                      ]}
                    >
                      {option}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <View style={styles.quizFooter}>
              <Pressable style={styles.changeBtn} onPress={resetQuizState}>
                <Text style={styles.changeBtnText}>Change Subject</Text>
              </Pressable>
              <Pressable
                style={[
                  styles.nextBtn,
                  selectedOption === null && styles.nextBtnDisabled,
                ]}
                disabled={selectedOption === null}
                onPress={handleNext}
              >
                <Text style={styles.nextBtnText}>
                  {questionIndex + 1 === selectedTrack.questions.length
                    ? 'Finish Quiz'
                    : 'Next →'}
                </Text>
              </Pressable>
            </View>
          </SectionCard>
        ) : null}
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
  sectionLabel: {
    fontSize: 11.5,
    fontFamily: FONTS.extraBold,
    letterSpacing: 0.8,
    color: COLORS.sage,
  },
  badgesWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  badgePill: {
    backgroundColor: COLORS.butterYellow,
    borderWidth: 1,
    borderColor: COLORS.butterYellowBorder,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 999,
  },
  badgePillText: {
    fontSize: 12,
    fontFamily: FONTS.extraBold,
    color: COLORS.maroon,
  },
  emptyBadgeBox: {
    backgroundColor: COLORS.surfaceSoft,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: COLORS.border,
    borderRadius: 10,
    padding: 12,
  },
  emptyBadgeText: {
    fontSize: 12.5,
    fontFamily: FONTS.regular,
    color: COLORS.textMuted,
    lineHeight: 18,
  },
  trackList: {
    gap: 10,
  },
  trackCard: {
    backgroundColor: COLORS.surfaceSoft,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    padding: 14,
    gap: 4,
  },
  trackCardUnlocked: {
    borderColor: COLORS.babyPinkBorder,
    backgroundColor: COLORS.babyPinkSoft,
  },
  trackTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  trackTitle: {
    fontSize: 15,
    fontFamily: FONTS.extraBold,
    color: COLORS.navy,
  },
  trackStatus: {
    fontSize: 12,
    fontFamily: FONTS.extraBold,
    color: COLORS.navy,
  },
  trackStatusDone: {
    color: COLORS.sage,
  },
  trackSubtitle: {
    fontSize: 12,
    fontFamily: FONTS.regular,
    color: COLORS.textMuted,
  },
  progressRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  progressLabel: {
    flex: 1,
    fontSize: 12,
    fontFamily: FONTS.extraBold,
    color: COLORS.sage,
  },
  progressHint: {
    fontSize: 11,
    fontFamily: FONTS.bold,
    color: COLORS.textMuted,
  },
  questionPrompt: {
    fontSize: 15.5,
    fontFamily: FONTS.bold,
    color: COLORS.navy,
    lineHeight: 22,
  },
  optionsList: {
    gap: 8,
  },
  optionItem: {
    backgroundColor: COLORS.surfaceSoft,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    padding: 12,
  },
  optionItemSelected: {
    backgroundColor: COLORS.babyPink,
    borderColor: COLORS.maroon,
  },
  optionText: {
    fontSize: 13.5,
    fontFamily: FONTS.semiBold,
    color: COLORS.textPrimary,
  },
  optionTextSelected: {
    color: COLORS.maroon,
    fontFamily: FONTS.extraBold,
  },
  quizFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 4,
  },
  changeBtn: {
    paddingVertical: 8,
  },
  changeBtnText: {
    fontSize: 12.5,
    fontFamily: FONTS.bold,
    color: COLORS.textMuted,
  },
  nextBtn: {
    backgroundColor: COLORS.butterYellow,
    borderWidth: 1,
    borderColor: COLORS.butterYellowBorder,
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 10,
  },
  nextBtnDisabled: {
    backgroundColor: COLORS.border,
    borderColor: COLORS.border,
  },
  nextBtnText: {
    fontSize: 13,
    fontFamily: FONTS.extraBold,
    color: COLORS.accentText,
  },
  resultBox: {
    alignItems: 'center',
    paddingVertical: 22,
    gap: 8,
  },
  resultEmoji: {
    fontSize: 38,
    fontFamily: FONTS.regular,
  },
  resultTitle: {
    fontSize: 18,
    fontFamily: FONTS.extraBold,
    color: COLORS.navy,
    textAlign: 'center',
  },
  resultScore: {
    fontSize: 14,
    fontFamily: FONTS.extraBold,
    color: COLORS.sage,
  },
  resultHint: {
    fontSize: 13,
    fontFamily: FONTS.regular,
    color: COLORS.textMuted,
    textAlign: 'center',
    lineHeight: 19,
  },
  resultActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 8,
  },
  retryBtn: {
    backgroundColor: COLORS.surfaceSoft,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 10,
  },
  retryBtnText: {
    fontSize: 13,
    fontFamily: FONTS.bold,
    color: COLORS.navy,
  },
  doneBtn: {
    backgroundColor: COLORS.butterYellow,
    borderWidth: 1,
    borderColor: COLORS.butterYellowBorder,
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 10,
  },
  doneBtnText: {
    fontSize: 13,
    fontFamily: FONTS.extraBold,
    color: COLORS.accentText,
  },
});
