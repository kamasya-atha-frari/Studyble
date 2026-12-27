import React, { useMemo, useRef, useState } from 'react';
import {
  Animated,
  KeyboardAvoidingView,
  LayoutChangeEvent,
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
import { Ionicons } from '@expo/vector-icons';
import { EmptyStateBox } from '../components/EmptyStateBox';
import { FrostedScrollHeader } from '../components/FrostedScrollHeader';
import { SectionCard } from '../components/SectionCard';
import { COLORS, FONTS } from '../theme/tokens';
import { AnswerItem, QuestionItem } from '../types/studyble';
import {
  CONTENT_MAX_WIDTH,
  useResponsiveLayout,
  webPointerStyle,
} from '../utils/responsive';
import { useTabFocusEntrance } from '../utils/useTabFocusEntrance';

interface QnAScreenProps {
  questions: QuestionItem[];
  onOpenQuestion: (questionId: string) => void;
  onAddQuestion: (title: string, detail: string, topic: string) => void;
}

const QUICK_TOPICS: ReadonlyArray<string> = [
  'General',
  'Statistics',
  'Programming',
  'Mathematics',
  'Study Habit',
];

function getTopAnswer(item: QuestionItem): AnswerItem | undefined {
  if (item.answers.length === 0) return undefined;
  return item.answers.find((ans) => Boolean(ans.verified)) ?? item.answers[0];
}

function scoreQuestionMatch(item: QuestionItem, rawQuery: string): number {
  const query = rawQuery.trim().toLowerCase();
  if (!query) return 1;

  const titleText = (item.title || '').toLowerCase();
  const detailText = (item.detail || '').toLowerCase();
  const topicText = `${item.roomTitle || ''} ${item.topic || ''}`.toLowerCase();
  const answersText = item.answers
    .map((ans) => ans.body.toLowerCase())
    .join(' ');
  const combined = `${titleText} ${detailText} ${topicText} ${answersText}`;

  // Exact full-phrase match gets the highest priority
  if (titleText.includes(query)) return 100;
  if (answersText.includes(query)) return 85;
  if (topicText.includes(query) || detailText.includes(query)) return 70;

  // Multi-word fuzzy / token matching across question, answers, and topic/room
  const tokens = query
    .split(/\s+/)
    .map((t) => t.replace(/[^a-z0-9]/g, ''))
    .filter((t) => t.length >= 2);
  if (tokens.length === 0) {
    return combined.includes(query) ? 50 : 0;
  }

  let matchedCount = 0;
  let score = 0;
  for (const token of tokens) {
    if (titleText.includes(token)) {
      matchedCount += 1;
      score += 20;
    } else if (answersText.includes(token)) {
      matchedCount += 1;
      score += 15;
    } else if (topicText.includes(token) || detailText.includes(token)) {
      matchedCount += 1;
      score += 10;
    }
  }

  if (matchedCount === 0) return 0;
  // Require all tokens for 1–2 word queries, or at least half of tokens for longer queries
  const minRequired = tokens.length <= 2 ? tokens.length : Math.ceil(tokens.length * 0.5);
  if (matchedCount < minRequired) return 0;

  // Slight boost if question already has an accepted/verified answer
  const hasVerifiedAnswer =
    item.status === 'accepted' ||
    Boolean(item.verified) ||
    item.answers.some((a) => Boolean(a.verified));
  return score + (hasVerifiedAnswer ? 5 : 0);
}

export function QnAScreen({
  questions,
  onOpenQuestion,
  onAddQuestion,
}: QnAScreenProps) {
  const { isDesktopWeb } = useResponsiveLayout();
  const scrollY = useRef(new Animated.Value(0)).current;
  const entranceStyle = useTabFocusEntrance();
  const [headerHeight, setHeaderHeight] = useState<number>(138);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [askModalVisible, setAskModalVisible] = useState<boolean>(false);
  const [questionDraft, setQuestionDraft] = useState<string>('');
  const [detailDraft, setDetailDraft] = useState<string>('');
  const [topicDraft, setTopicDraft] = useState<string>('General');
  const [formError, setFormError] = useState<string>('');

  const trimmedQuery = searchQuery.trim();

  const filteredQuestions = useMemo(() => {
    if (!trimmedQuery) {
      return questions;
    }
    return questions
      .map((item) => ({ item, score: scoreQuestionMatch(item, trimmedQuery) }))
      .filter((entry) => entry.score > 0)
      .sort((a, b) => {
        if (b.score !== a.score) return b.score - a.score;
        return (b.item.createdAtMs ?? 0) - (a.item.createdAtMs ?? 0);
      })
      .map((entry) => entry.item);
  }, [questions, trimmedQuery]);

  const handleOpenAskModal = (prefillTitle?: string) => {
    setQuestionDraft(prefillTitle ?? '');
    setDetailDraft('');
    setTopicDraft('General');
    setFormError('');
    setAskModalVisible(true);
  };

  const handleCloseAskModal = () => {
    setAskModalVisible(false);
    setFormError('');
  };

  const handleSubmitQuestion = () => {
    const cleanTitle = questionDraft.trim();
    if (!cleanTitle) {
      setFormError('Please enter your question before posting.');
      return;
    }
    const cleanDetail = detailDraft.trim();
    const cleanTopic = topicDraft.trim() || 'General';
    onAddQuestion(cleanTitle, cleanDetail, cleanTopic);
    setAskModalVisible(false);
    setQuestionDraft('');
    setDetailDraft('');
    setTopicDraft('General');
    setFormError('');
    setSearchQuery('');
  };

  const handleHeaderLayout = (event: LayoutChangeEvent) => {
    const nextH = Math.ceil(event.nativeEvent.layout.height);
    if (nextH > 0 && nextH !== headerHeight) {
      setHeaderHeight(nextH);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.flex}>
        <Animated.View
          style={[
            styles.container,
            isDesktopWeb && styles.containerDesktop,
            entranceStyle,
          ]}
        >
          <Animated.FlatList
            data={filteredQuestions}
            keyExtractor={(item) => item.id}
            contentContainerStyle={[
              styles.listContent,
              { paddingTop: headerHeight + 8 },
            ]}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            scrollEventThrottle={16}
            onScroll={Animated.event(
              [{ nativeEvent: { contentOffset: { y: scrollY } } }],
              { useNativeDriver: true }
            )}
            ListHeaderComponent={
              trimmedQuery.length > 0 && filteredQuestions.length > 0 ? (
                <View style={styles.matchBanner}>
                  <Text style={styles.matchBannerText}>
                    Found {filteredQuestions.length} similar{' '}
                    {filteredQuestions.length === 1 ? 'question' : 'questions'}{' '}
                    — tap to view answers
                  </Text>
                </View>
              ) : undefined
            }
            ListEmptyComponent={
              trimmedQuery.length > 0 ? (
                <EmptyStateBox
                  title="No matching questions found"
                  subtitle={`We couldn't find an existing answer for "${trimmedQuery}". Ask the community to get help from peers.`}
                  actionLabel="Ask This Question"
                  onAction={() => handleOpenAskModal(trimmedQuery)}
                />
              ) : (
                <EmptyStateBox
                  title="No questions yet"
                  subtitle="Tap Ask above or post a question in any live study room to start the discussion."
                  actionLabel="Ask a Question"
                  onAction={() => handleOpenAskModal()}
                />
              )
            }
            renderItem={({ item }) => {
              const isDiscarded = item.status === 'discarded';
              const isAccepted =
                !isDiscarded &&
                (item.status === 'accepted' ||
                  Boolean(item.verified) ||
                  item.answers.some((a) => Boolean(a.verified)));

              const originRoom = item.roomTitle || item.topic || 'General';
              const askerName = item.author || 'Student Member';
              const answerCount = item.answers.length;
              const topAnswer = getTopAnswer(item);

              return (
                <Pressable
                  onPress={() => onOpenQuestion(item.id)}
                  style={({ pressed }) => [
                    webPointerStyle,
                    pressed && styles.cardPressed,
                  ]}
                  accessibilityRole="button"
                  accessibilityLabel={`Open question from ${askerName} in ${originRoom}`}
                >
                  <SectionCard
                    style={[
                      styles.questionCard,
                      isAccepted && styles.acceptedCard,
                      isDiscarded && styles.discardedCard,
                    ]}
                  >
                    {/* Origin Room + Time */}
                    <View style={styles.topRow}>
                      <View
                        style={[
                          styles.roomBadge,
                          isDiscarded && styles.roomBadgeDiscarded,
                        ]}
                      >
                        <Text
                          style={[
                            styles.roomBadgeText,
                            isDiscarded && styles.discardedMutedText,
                          ]}
                          numberOfLines={1}
                        >
                          {originRoom}
                        </Text>
                      </View>
                      {item.createdAt ? (
                        <Text style={styles.timeText}>{item.createdAt}</Text>
                      ) : null}
                    </View>

                    {/* Asker + Optional Status Pill */}
                    <View style={styles.askerRow}>
                      <Text
                        style={[
                          styles.askerText,
                          isDiscarded && styles.discardedMutedText,
                        ]}
                        numberOfLines={1}
                      >
                        Asked by {askerName}
                      </Text>

                      {isAccepted ? (
                        <View style={styles.acceptedPill}>
                          <Text style={styles.acceptedPillText}>✓ Accepted</Text>
                        </View>
                      ) : isDiscarded ? (
                        <View style={styles.discardedPill}>
                          <Text style={styles.discardedPillText}>Downvoted</Text>
                        </View>
                      ) : null}
                    </View>

                    {/* Question Text */}
                    <Text
                      style={[
                        styles.questionTitle,
                        isDiscarded && styles.discardedMutedText,
                      ]}
                    >
                      {item.title}
                    </Text>

                    {/* Top / Accepted Answer Preview directly on the card */}
                    {topAnswer ? (
                      <View
                        style={[
                          styles.answerPreviewBox,
                          isDiscarded && styles.answerPreviewBoxDiscarded,
                        ]}
                      >
                        <Text
                          style={[
                            styles.answerPreviewLabel,
                            isDiscarded && styles.discardedMutedText,
                          ]}
                          numberOfLines={1}
                        >
                          {topAnswer.verified
                            ? `✓ Accepted Answer · ${topAnswer.author}`
                            : `Answer · ${topAnswer.author}`}
                        </Text>
                        <Text
                          style={[
                            styles.answerPreviewBody,
                            isDiscarded && styles.discardedMutedText,
                          ]}
                          numberOfLines={2}
                        >
                          {topAnswer.body}
                        </Text>
                      </View>
                    ) : null}

                    {/* Footer: Answer Count & Open Thread Cue */}
                    <View style={styles.cardFooter}>
                      <Text
                        style={[
                          styles.answerCountText,
                          isDiscarded && styles.discardedMutedText,
                        ]}
                      >
                        {answerCount}{' '}
                        {answerCount === 1 ? 'answer' : 'answers'}
                      </Text>
                      <Text
                        style={[
                          styles.openThreadText,
                          isDiscarded && styles.discardedMutedText,
                        ]}
                      >
                        View Answers →
                      </Text>
                    </View>
                  </SectionCard>
                </Pressable>
              );
            }}
          />
        </Animated.View>

        {/* Sticky Translucent Blurred Header + Live Search Bar positioned over scrolling cards */}
        <FrostedScrollHeader
          scrollY={scrollY}
          onLayout={handleHeaderLayout}
          contentStyle={[
            styles.stickyHeaderInner,
            isDesktopWeb && styles.containerDesktop,
          ]}
        >
          {/* Header Row: Title + Dedicated Ask Button */}
          <View style={styles.headerRow}>
            <View style={styles.headerCopy}>
              <Text style={styles.headerTitle}>Q&A</Text>
              <Text style={styles.headerSubtitle}>
                Search past answers or ask the study community
              </Text>
            </View>
            <Pressable
              style={({ pressed }) => [
                styles.askBtn,
                webPointerStyle,
                pressed && styles.askBtnPressed,
              ]}
              onPress={() => handleOpenAskModal()}
              accessibilityRole="button"
              accessibilityLabel="Ask a new question"
            >
              <Ionicons
                name="add-circle-outline"
                size={16}
                color={COLORS.maroon}
              />
              <Text style={styles.askBtnText}>Ask</Text>
            </Pressable>
          </View>

          {/* Live Search Bar */}
          <View style={styles.searchBar}>
            <Ionicons
              name="search-outline"
              size={18}
              color={COLORS.maroon}
              style={styles.searchIcon}
            />
            <TextInput
              style={styles.searchInput}
              value={searchQuery}
              onChangeText={setSearchQuery}
              placeholder="Search questions or answers..."
              placeholderTextColor={COLORS.textMuted}
              returnKeyType="search"
              autoCorrect={false}
              accessibilityLabel="Search questions or answers"
            />
            {searchQuery.length > 0 ? (
              <Pressable
                style={[styles.clearBtn, webPointerStyle]}
                onPress={() => setSearchQuery('')}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel="Clear search"
              >
                <Text style={styles.clearBtnText}>✕</Text>
              </Pressable>
            ) : null}
          </View>
        </FrostedScrollHeader>
      </View>

      {/* Ask New Question Modal */}
      <Modal
        visible={askModalVisible}
        transparent
        animationType="fade"
        onRequestClose={handleCloseAskModal}
      >
        <KeyboardAvoidingView
          style={styles.modalBackdrop}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={handleCloseAskModal}
            accessibilityRole="button"
            accessibilityLabel="Close ask question modal"
          />
          <View
            style={[styles.modalCard, isDesktopWeb && styles.modalCardDesktop]}
          >
            <Text style={styles.modalEyebrow}>Q&A</Text>
            <Text style={styles.modalTitle}>Ask a Question</Text>

            <Text style={styles.modalLabel}>Your Question</Text>
            <TextInput
              style={[styles.modalInput, styles.modalQuestionInput]}
              value={questionDraft}
              onChangeText={(text) => {
                setQuestionDraft(text);
                if (formError) setFormError('');
              }}
              placeholder="What concept or problem do you need help with?"
              placeholderTextColor={COLORS.textMuted}
              multiline
              autoFocus
              maxLength={220}
            />
            {formError ? (
              <Text style={styles.modalError}>{formError}</Text>
            ) : null}

            <Text style={styles.modalLabel}>Topic or Course (optional)</Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.topicChipRow}
            >
              {QUICK_TOPICS.map((preset) => {
                const active =
                  topicDraft.trim().toLowerCase() === preset.toLowerCase();
                return (
                  <Pressable
                    key={preset}
                    style={[
                      styles.topicChip,
                      webPointerStyle,
                      active && styles.topicChipActive,
                    ]}
                    onPress={() => setTopicDraft(preset)}
                  >
                    <Text
                      style={[
                        styles.topicChipText,
                        active && styles.topicChipTextActive,
                      ]}
                    >
                      {preset}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
            <TextInput
              style={styles.modalInput}
              value={topicDraft}
              onChangeText={setTopicDraft}
              placeholder="e.g. Statistics, Calculus II, Study Habit..."
              placeholderTextColor={COLORS.textMuted}
              maxLength={40}
            />

            <Text style={styles.modalLabel}>Extra Context (optional)</Text>
            <TextInput
              style={[styles.modalInput, styles.modalDetailInput]}
              value={detailDraft}
              onChangeText={setDetailDraft}
              placeholder="Add any formulas, steps you tried, or notes..."
              placeholderTextColor={COLORS.textMuted}
              multiline
              maxLength={400}
            />

            <View style={styles.modalActions}>
              <Pressable
                style={[styles.modalCancelBtn, webPointerStyle]}
                onPress={handleCloseAskModal}
              >
                <Text style={styles.modalCancelText}>Cancel</Text>
              </Pressable>
              <Pressable
                style={[styles.modalSubmitBtn, webPointerStyle]}
                onPress={handleSubmitQuestion}
              >
                <Text style={styles.modalSubmitText}>Post Question</Text>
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
  stickyHeaderInner: {
    width: '100%',
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 8,
  },
  container: {
    flex: 1,
    width: '100%',
    paddingHorizontal: 16,
  },
  containerDesktop: {
    maxWidth: CONTENT_MAX_WIDTH,
    alignSelf: 'center',
    paddingHorizontal: 24,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    marginBottom: 12,
  },
  headerCopy: {
    flex: 1,
  },
  headerTitle: {
    fontSize: 26,
    fontFamily: FONTS.extraBold,
    color: COLORS.maroon,
  },
  headerSubtitle: {
    fontSize: 13,
    fontFamily: FONTS.regular,
    color: COLORS.textMuted,
  },
  askBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: COLORS.butterYellow,
    borderWidth: 1,
    borderColor: COLORS.butterYellowBorder,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 8,
    shadowColor: '#0F172A',
    shadowOpacity: 0.08,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  askBtnPressed: {
    opacity: 0.9,
    transform: [{ scale: 0.97 }],
  },
  askBtnText: {
    fontSize: 13,
    fontFamily: FONTS.extraBold,
    color: COLORS.maroon,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.babyPinkBorder,
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: Platform.OS === 'ios' ? 10 : 4,
    marginBottom: 2,
    gap: 8,
  },
  searchIcon: {
    opacity: 0.85,
  },
  searchInput: {
    flex: 1,
    fontSize: 13.5,
    fontFamily: FONTS.regular,
    color: COLORS.navy,
    paddingVertical: 4,
  },
  clearBtn: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: COLORS.babyPinkSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  clearBtnText: {
    fontSize: 12,
    fontFamily: FONTS.extraBold,
    color: COLORS.maroon,
  },
  matchBanner: {
    backgroundColor: COLORS.babyPinkSoft,
    borderWidth: 1,
    borderColor: COLORS.babyPinkBorder,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 7,
    marginBottom: 10,
  },
  matchBannerText: {
    fontSize: 11.5,
    fontFamily: FONTS.bold,
    color: COLORS.maroon,
  },
  listContent: {
    gap: 10,
    paddingBottom: 116,
  },
  cardPressed: {
    opacity: 0.92,
    transform: [{ scale: 0.99 }],
  },
  questionCard: {
    gap: 8,
  },
  acceptedCard: {
    borderColor: COLORS.babyPinkBorder,
    backgroundColor: '#FFFDFE',
  },
  discardedCard: {
    backgroundColor: '#E5E7EB',
    borderColor: '#D1D5DB',
  },
  discardedMutedText: {
    color: '#6B7280',
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  roomBadge: {
    flexShrink: 1,
    backgroundColor: COLORS.babyPink,
    borderWidth: 1,
    borderColor: COLORS.babyPinkBorder,
    paddingHorizontal: 10,
    paddingVertical: 3.5,
    borderRadius: 999,
  },
  roomBadgeDiscarded: {
    backgroundColor: '#D1D5DB',
    borderColor: '#9CA3AF',
  },
  roomBadgeText: {
    fontSize: 11,
    fontFamily: FONTS.extraBold,
    color: COLORS.maroon,
  },
  timeText: {
    fontSize: 11,
    fontFamily: FONTS.regular,
    color: COLORS.textMuted,
  },
  askerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  askerText: {
    flex: 1,
    fontSize: 12.5,
    fontFamily: FONTS.bold,
    color: COLORS.navy,
  },
  acceptedPill: {
    backgroundColor: COLORS.butterYellow,
    borderWidth: 1,
    borderColor: COLORS.butterYellowBorder,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
  },
  acceptedPillText: {
    fontSize: 10,
    fontFamily: FONTS.extraBold,
    color: COLORS.maroon,
  },
  discardedPill: {
    backgroundColor: '#D1D5DB',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
  },
  discardedPillText: {
    fontSize: 10,
    fontFamily: FONTS.extraBold,
    color: '#4B5563',
  },
  questionTitle: {
    fontSize: 15.5,
    fontFamily: FONTS.bold,
    color: COLORS.textPrimary,
    lineHeight: 22,
  },
  answerPreviewBox: {
    backgroundColor: COLORS.butterYellowSoft,
    borderWidth: 1,
    borderColor: COLORS.butterYellowBorder,
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 8,
    gap: 2,
  },
  answerPreviewBoxDiscarded: {
    backgroundColor: '#D1D5DB',
    borderColor: '#9CA3AF',
  },
  answerPreviewLabel: {
    fontSize: 10.5,
    fontFamily: FONTS.extraBold,
    color: COLORS.maroon,
  },
  answerPreviewBody: {
    fontSize: 12.5,
    fontFamily: FONTS.regular,
    color: COLORS.textPrimary,
    lineHeight: 17.5,
  },
  cardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  answerCountText: {
    fontSize: 12,
    fontFamily: FONTS.bold,
    color: COLORS.textMuted,
  },
  openThreadText: {
    fontSize: 12.5,
    fontFamily: FONTS.extraBold,
    color: COLORS.navy,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.56)',
    justifyContent: 'center',
    padding: 20,
  },
  modalCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: COLORS.babyPinkBorder,
    padding: 18,
    gap: 8,
  },
  modalCardDesktop: {
    width: '100%',
    maxWidth: 560,
    alignSelf: 'center',
  },
  modalEyebrow: {
    fontSize: 10,
    fontFamily: FONTS.extraBold,
    letterSpacing: 1,
    color: COLORS.maroon,
    textAlign: 'center',
  },
  modalTitle: {
    fontSize: 20,
    fontFamily: FONTS.extraBold,
    color: COLORS.maroon,
    textAlign: 'center',
    marginBottom: 4,
  },
  modalLabel: {
    fontSize: 12,
    fontFamily: FONTS.bold,
    color: COLORS.navy,
    marginTop: 2,
  },
  modalInput: {
    backgroundColor: COLORS.surfaceSoft,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13.5,
    fontFamily: FONTS.regular,
    color: COLORS.navy,
  },
  modalQuestionInput: {
    minHeight: 74,
    textAlignVertical: 'top',
  },
  modalDetailInput: {
    minHeight: 62,
    textAlignVertical: 'top',
  },
  modalError: {
    fontSize: 12,
    fontFamily: FONTS.semiBold,
    color: COLORS.danger,
  },
  topicChipRow: {
    flexDirection: 'row',
    gap: 6,
    paddingVertical: 2,
  },
  topicChip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: COLORS.babyPinkSoft,
    borderWidth: 1,
    borderColor: COLORS.babyPinkBorder,
  },
  topicChipActive: {
    backgroundColor: COLORS.butterYellow,
    borderColor: COLORS.butterYellowBorder,
  },
  topicChipText: {
    fontSize: 11.5,
    fontFamily: FONTS.bold,
    color: COLORS.maroon,
  },
  topicChipTextActive: {
    fontFamily: FONTS.extraBold,
    color: COLORS.maroon,
  },
  modalActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
    marginTop: 8,
  },
  modalCancelBtn: {
    backgroundColor: COLORS.surfaceSoft,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 12,
  },
  modalCancelText: {
    fontSize: 13,
    fontFamily: FONTS.bold,
    color: COLORS.navy,
  },
  modalSubmitBtn: {
    backgroundColor: COLORS.butterYellow,
    borderWidth: 1,
    borderColor: COLORS.butterYellowBorder,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 12,
  },
  modalSubmitText: {
    fontSize: 13,
    fontFamily: FONTS.extraBold,
    color: COLORS.maroon,
  },
});
