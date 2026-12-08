import React from 'react';
import {
  FlatList,
  Pressable,
  SafeAreaView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { EmptyStateBox } from '../components/EmptyStateBox';
import { SectionCard } from '../components/SectionCard';
import { COLORS, FONTS } from '../theme/tokens';
import { QuestionItem } from '../types/studyble';

interface QnAScreenProps {
  questions: QuestionItem[];
  onOpenQuestion: (questionId: string) => void;
}

export function QnAScreen({
  questions,
  onOpenQuestion,
}: QnAScreenProps) {
  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.container}>
        <Text style={styles.headerTitle}>Peer Q&A</Text>
        <Text style={styles.headerSubtitle}>
          Questions from live study rooms — tap any card to view or post answers
        </Text>

        <FlatList
          data={questions}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          ListEmptyComponent={
            <EmptyStateBox
              title="No questions yet"
              subtitle="Questions posted in any live study room appear here automatically."
            />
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

            return (
              <Pressable
                onPress={() => onOpenQuestion(item.id)}
                style={({ pressed }) => [pressed && styles.cardPressed]}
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
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: COLORS.cream,
  },
  container: {
    flex: 1,
    paddingHorizontal: 16,
    paddingTop: 12,
  },
  headerTitle: {
    fontSize: 26,
    fontFamily: FONTS.extraBold,
    color: COLORS.navy,
  },
  headerSubtitle: {
    fontSize: 13.5,
    fontFamily: FONTS.regular,
    color: COLORS.textMuted,
    marginBottom: 14,
  },
  listContent: {
    gap: 10,
    paddingBottom: 24,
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
});
