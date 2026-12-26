import React, { useState } from 'react';
import {
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  SafeAreaView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { EmptyStateBox } from '../components/EmptyStateBox';
import { SectionCard } from '../components/SectionCard';
import { COLORS, FONTS } from '../theme/tokens';
import { QuestionItem } from '../types/studyble';
import {
  DAILY_VERIFIED_LIMIT_LOW_LEVEL,
  QNA_VERIFIED_ANSWER_POINTS,
  VerificationResult,
} from '../utils/progression';
import {
  CONTENT_MAX_WIDTH,
  useResponsiveLayout,
  webPointerStyle,
} from '../utils/responsive';

interface QuestionDetailScreenProps {
  question: QuestionItem | undefined;
  studentName: string;
  verifiedItemIds: string[];
  onAddAnswer: (questionId: string, body: string) => void;
  onVerifyAnswer: (questionId: string, answerId: string) => VerificationResult;
  onBack: () => void;
}

export function QuestionDetailScreen({
  question,
  studentName,
  verifiedItemIds,
  onAddAnswer,
  onVerifyAnswer,
  onBack,
}: QuestionDetailScreenProps) {
  const { isDesktopWeb } = useResponsiveLayout();
  const [answerText, setAnswerText] = useState<string>('');
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [verifyNotice, setVerifyNotice] = useState<string>('');

  if (!question) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <View
          style={[styles.container, isDesktopWeb && styles.containerDesktop]}
        >
          <Pressable style={[styles.backBtn, webPointerStyle]} onPress={onBack}>
            <Text style={styles.backText}>← Back to Q&A</Text>
          </Pressable>
          <EmptyStateBox
            title="Question not found"
            subtitle="This question may have been removed or reset."
          />
        </View>
      </SafeAreaView>
    );
  }

  const originRoom = question.roomTitle || question.topic || 'General';
  const askerName = question.author || 'Student Member';
  const hasDetail =
    Boolean(question.detail?.trim()) &&
    question.detail.trim() !== question.title.trim();

  const handleReply = () => {
    const clean = answerText.trim();
    if (!clean) {
      setErrorMsg('Please write an answer before posting.');
      return;
    }
    onAddAnswer(question.id, clean);
    setAnswerText('');
    setErrorMsg('');
  };

  const handleVerify = (answerId: string) => {
    const result = onVerifyAnswer(question.id, answerId);
    if (result.awarded) {
      setVerifyNotice(
        `✓ Answer verified! +${QNA_VERIFIED_ANSWER_POINTS} pt awarded.`
      );
    } else if (result.reason === 'already_verified') {
      setVerifyNotice('You already verified this answer (once per person).');
    } else if (result.reason === 'daily_limit') {
      setVerifyNotice(
        `Daily limit reached (${DAILY_VERIFIED_LIMIT_LOW_LEVEL}/${DAILY_VERIFIED_LIMIT_LOW_LEVEL} verified answers today for Lv.1–10).`
      );
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View
          style={[styles.container, isDesktopWeb && styles.containerDesktop]}
        >
          <Pressable style={[styles.backBtn, webPointerStyle]} onPress={onBack}>
            <Text style={styles.backText}>← Back to Q&A</Text>
          </Pressable>

          <SectionCard style={styles.mainCard}>
            <View style={styles.topRow}>
              <View style={styles.roomBadge}>
                <Text style={styles.roomBadgeText} numberOfLines={1}>
                  {originRoom}
                </Text>
              </View>
              {question.createdAt ? (
                <Text style={styles.time}>{question.createdAt}</Text>
              ) : null}
            </View>

            <Text style={styles.askerLine}>Asked by {askerName}</Text>
            <Text style={styles.title}>{question.title}</Text>
            {hasDetail ? (
              <Text style={styles.detail}>{question.detail}</Text>
            ) : null}
            <Text style={styles.meta}>
              {question.answers.length}{' '}
              {question.answers.length === 1 ? 'answer' : 'answers'}
            </Text>
          </SectionCard>

          <Text style={styles.sectionHeading}>Answers</Text>

          {verifyNotice ? (
            <Text style={styles.verifyNotice}>{verifyNotice}</Text>
          ) : null}

          <FlatList
            data={question.answers}
            keyExtractor={(item) => item.id}
            contentContainerStyle={styles.listContent}
            showsVerticalScrollIndicator={false}
            ListEmptyComponent={
              <EmptyStateBox
                title="No answers yet"
                subtitle="Be the first to share a clear answer below."
              />
            }
            renderItem={({ item }) => {
              const itemKey = `qna:${question.id}:${item.id}`;
              const hasVerifiedBySelf =
                verifiedItemIds.includes(itemKey) ||
                Boolean(item.verifiedBy?.includes(studentName));
              const isVerified = Boolean(item.verified) || hasVerifiedBySelf;

              return (
                <SectionCard
                  style={[
                    styles.answerCard,
                    isVerified && styles.answerCardVerified,
                  ]}
                >
                  <View style={styles.answerHeader}>
                    <Text style={styles.author}>{item.author}</Text>
                    <Text style={styles.time}>{item.createdAt}</Text>
                  </View>
                  <Text style={styles.answerBody}>{item.body}</Text>

                  <View style={styles.answerFooter}>
                    {isVerified ? (
                      <View style={styles.verifiedTag}>
                        <Text style={styles.verifiedTagText}>✓ Verified</Text>
                      </View>
                    ) : (
                      <View />
                    )}

                    <Pressable
                      style={[
                        styles.verifyBtn,
                        hasVerifiedBySelf && styles.verifyBtnDisabled,
                      ]}
                      onPress={() => handleVerify(item.id)}
                      disabled={hasVerifiedBySelf}
                    >
                      <Text
                        style={[
                          styles.verifyBtnText,
                          hasVerifiedBySelf && styles.verifyBtnTextDisabled,
                        ]}
                      >
                        {hasVerifiedBySelf ? 'Verified ✓' : 'Verify Answer'}
                      </Text>
                    </Pressable>
                  </View>
                </SectionCard>
              );
            }}
          />

          <SectionCard style={styles.replyBox}>
            <TextInput
              style={styles.input}
              placeholder="Write a clear, helpful answer..."
              placeholderTextColor={COLORS.textMuted}
              value={answerText}
              onChangeText={(text) => {
                setAnswerText(text);
                if (errorMsg) setErrorMsg('');
              }}
              returnKeyType="send"
              onSubmitEditing={handleReply}
            />
            <Pressable style={styles.sendBtn} onPress={handleReply}>
              <Text style={styles.sendBtnText}>Reply</Text>
            </Pressable>
          </SectionCard>
          {errorMsg ? <Text style={styles.errorText}>{errorMsg}</Text> : null}
        </View>
      </KeyboardAvoidingView>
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
    flex: 1,
    width: '100%',
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 12,
  },
  containerDesktop: {
    maxWidth: CONTENT_MAX_WIDTH,
    alignSelf: 'center',
    paddingHorizontal: 24,
  },
  backBtn: {
    alignSelf: 'flex-start',
    marginBottom: 10,
    paddingVertical: 4,
  },
  backText: {
    fontSize: 14,
    fontFamily: FONTS.bold,
    color: COLORS.navy,
  },
  mainCard: {
    gap: 8,
    marginBottom: 14,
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
  roomBadgeText: {
    fontSize: 11,
    fontFamily: FONTS.extraBold,
    color: COLORS.maroon,
  },
  askerLine: {
    fontSize: 12.5,
    fontFamily: FONTS.bold,
    color: COLORS.navy,
  },
  title: {
    fontSize: 18,
    fontFamily: FONTS.extraBold,
    color: COLORS.textPrimary,
    lineHeight: 24,
  },
  detail: {
    fontSize: 14,
    fontFamily: FONTS.regular,
    color: COLORS.textMuted,
    lineHeight: 20,
  },
  meta: {
    fontSize: 12,
    fontFamily: FONTS.bold,
    color: COLORS.textMuted,
    marginTop: 2,
  },
  sectionHeading: {
    fontSize: 15,
    fontFamily: FONTS.extraBold,
    color: COLORS.navy,
    marginBottom: 6,
  },
  verifyNotice: {
    fontSize: 12,
    fontFamily: FONTS.bold,
    color: COLORS.sage,
    marginBottom: 8,
  },
  listContent: {
    gap: 10,
    paddingBottom: 12,
  },
  answerCard: {
    gap: 8,
  },
  answerCardVerified: {
    borderColor: COLORS.babyPinkBorder,
    backgroundColor: '#FFFDFE',
  },
  answerHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  author: {
    fontSize: 13,
    fontFamily: FONTS.bold,
    color: COLORS.navy,
  },
  time: {
    fontSize: 12,
    fontFamily: FONTS.regular,
    color: COLORS.textMuted,
  },
  answerBody: {
    fontSize: 14,
    fontFamily: FONTS.regular,
    color: COLORS.textPrimary,
    lineHeight: 20,
  },
  answerFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  verifiedTag: {
    backgroundColor: COLORS.babyPink,
    borderWidth: 1,
    borderColor: COLORS.babyPinkBorder,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  verifiedTagText: {
    fontSize: 11,
    fontFamily: FONTS.extraBold,
    color: COLORS.maroon,
  },
  verifyBtn: {
    backgroundColor: COLORS.butterYellow,
    borderWidth: 1,
    borderColor: COLORS.butterYellowBorder,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 8,
  },
  verifyBtnDisabled: {
    backgroundColor: COLORS.surfaceSoft,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  verifyBtnText: {
    fontSize: 11,
    fontFamily: FONTS.extraBold,
    color: COLORS.accentText,
  },
  verifyBtnTextDisabled: {
    color: COLORS.textMuted,
  },
  replyBox: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
    padding: 10,
  },
  input: {
    flex: 1,
    backgroundColor: COLORS.surfaceSoft,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 14,
    fontFamily: FONTS.regular,
    color: COLORS.textPrimary,
  },
  sendBtn: {
    backgroundColor: COLORS.butterYellow,
    borderWidth: 1,
    borderColor: COLORS.butterYellowBorder,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 10,
  },
  sendBtnText: {
    color: COLORS.accentText,
    fontFamily: FONTS.extraBold,
    fontSize: 13,
  },
  errorText: {
    color: COLORS.danger,
    fontSize: 12,
    fontFamily: FONTS.semiBold,
    marginTop: 6,
  },
});
