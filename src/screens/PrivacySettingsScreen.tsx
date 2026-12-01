import React, { useEffect, useMemo, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SectionCard } from '../components/SectionCard';
import { COLORS, FONTS } from '../theme/tokens';
import { StudyProfileState } from '../types/studyble';
import {
  DAILY_VERIFIED_LIMIT_LOW_LEVEL,
  PRIVATE_HELP_REWARD_POINTS,
  QNA_VERIFIED_ANSWER_POINTS,
  getPeerCooldownRemainingMs,
} from '../utils/progression';

interface PrivacySettingsScreenProps {
  profile: StudyProfileState;
  onUpdateProfile: (next: Partial<StudyProfileState>) => void;
  onBack: () => void;
}

export function PrivacySettingsScreen({
  profile,
  onUpdateProfile,
  onBack,
}: PrivacySettingsScreenProps) {
  const [motifInput, setMotifInput] = useState<string>(profile.privateChatMotif);

  useEffect(() => {
    setMotifInput(profile.privateChatMotif);
  }, [profile.privateChatMotif]);

  const activeCooldownCount = useMemo(() => {
    const now = Date.now();
    return Object.keys(profile.privateChatCooldowns).filter(
      (peerId) =>
        getPeerCooldownRemainingMs(profile.privateChatCooldowns, peerId, now) > 0
    ).length;
  }, [profile.privateChatCooldowns]);

  return (
    <SafeAreaView style={styles.safeArea}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.container}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          <Pressable style={styles.backBtn} onPress={onBack}>
            <Text style={styles.backText}>← Back</Text>
          </Pressable>

          <Text style={styles.screenTitle}>Privacy & Security</Text>
          <Text style={styles.screenSubtitle}>
            Control your Ask private chat availability, camera defaults, and
            local privacy rules
          </Text>

          {/* Ask / Private Chat Availability Toggle */}
          <SectionCard style={styles.card}>
            <Text style={styles.sectionLabel}>
              “ASK” / PRIVATE CHAT AVAILABILITY
            </Text>

            <View style={styles.switchHeaderRow}>
              <View style={styles.switchCopy}>
                <Text style={styles.switchTitle}>
                  {profile.privateChatEnabled
                    ? 'ON · Available for 1-on-1 Peer Help'
                    : 'OFF · Do Not Disturb While Focusing'}
                </Text>
                <Text style={styles.switchSub}>
                  {profile.privateChatEnabled
                    ? 'Peers in your live study room can tap Ask on your card to message you 1-on-1.'
                    : 'Your Ask button stays hidden so you can study quietly without interruptions.'}
                </Text>
              </View>
              <Switch
                value={profile.privateChatEnabled}
                onValueChange={(value) =>
                  onUpdateProfile({ privateChatEnabled: value })
                }
                trackColor={{ false: COLORS.border, true: COLORS.butterYellow }}
                thumbColor={
                  profile.privateChatEnabled ? COLORS.navy : COLORS.surface
                }
              />
            </View>

            {profile.privateChatEnabled ? (
              <View style={styles.motifWrap}>
                <Text style={styles.fieldLabel}>Ask Topic / Motif</Text>
                <TextInput
                  style={styles.input}
                  value={motifInput}
                  onChangeText={setMotifInput}
                  onEndEditing={() =>
                    onUpdateProfile({
                      privateChatMotif:
                        motifInput.trim() || profile.privateChatMotif,
                    })
                  }
                  placeholder="e.g. Ready to help with Statistics & Math"
                  placeholderTextColor={COLORS.textMuted}
                />
                <Text style={styles.motifHint}>
                  Shown as your greeting note when a peer opens a 1-on-1 Ask
                  chat with you.
                </Text>
              </View>
            ) : null}

            {activeCooldownCount > 0 ? (
              <View style={styles.statusPill}>
                <Text style={styles.statusPillText}>
                  ⏳ {activeCooldownCount} peer
                  {activeCooldownCount > 1 ? 's' : ''} currently in 24-hour
                  anti-farming cooldown
                </Text>
              </View>
            ) : null}
          </SectionCard>

          {/* Camera & Live Room Defaults */}
          <SectionCard style={styles.card}>
            <Text style={styles.sectionLabel}>CAMERA & LIVE ROOM DEFAULTS</Text>
            <View style={styles.bulletList}>
              <Text style={styles.bulletItem}>
                • <Text style={styles.bold}>Cameras OFF on Entry:</Text> Every
                live study room starts in Avatar mode with cameras turned off by
                default.
              </Text>
              <Text style={styles.bulletItem}>
                • <Text style={styles.bold}>Turn-On Confirmation Warning:</Text>{' '}
                Whenever cameras are off, tapping Camera or Desk shows a
                heads-up warning prompt (Cancel vs Turn On Camera) before
                requesting permissions or opening the camera feed.
              </Text>
              <Text style={styles.bulletItem}>
                • <Text style={styles.bold}>Desk-Cam Privacy Mode:</Text> Camera
                (Face) stays locked to the front lens, while Desk-Cam defaults
                to the rear lens (pointing at your notes/desk) with a manual
                front/back flip toggle. Turning on Share Screen automatically
                unmounts any active camera.
              </Text>
              <Text style={styles.bulletItem}>
                • <Text style={styles.bold}>Instant Cleanup:</Text> Leaving a
                live room or switching screens immediately stops and unmounts
                active camera and screen-share views.
              </Text>
              <Text style={styles.bulletItem}>
                • <Text style={styles.bold}>Calm Atmosphere:</Text> Online
                participant counts remain hidden across rooms to avoid pressure
                or distraction.
              </Text>
            </View>
          </SectionCard>

          {/* Local AsyncStorage Persistence */}
          <SectionCard style={styles.card}>
            <Text style={styles.sectionLabel}>
              LOCAL STORAGE (ASYNCSTORAGE)
            </Text>
            <Text style={styles.bodyText}>
              Your username, account credentials, major, courses, interests,
              Ask availability preference, joined study rooms, Peer Q&A
              history, earned specialist badges, ambient mixer levels, and
              anti-farming cooldowns are stored locally on your device via
              AsyncStorage.
            </Text>
            <Text style={styles.bodyText}>
              You can clear all stored demo data at any time from Manage Profile
              → Reset Demo Data.
            </Text>
          </SectionCard>

          {/* Anti-Farming Rules */}
          <SectionCard style={styles.card}>
            <Text style={styles.sectionLabel}>
              ANTI-FARMING & FAIRNESS RULES
            </Text>
            <View style={styles.bulletList}>
              <Text style={styles.bulletItem}>
                • <Text style={styles.bold}>24-Hour Peer Cooldown:</Text>{' '}
                Verified Private Chat help (+{PRIVATE_HELP_REWARD_POINTS} pts)
                enforces a 24-hour cooldown per individual peer to prevent point
                farming.
              </Text>
              <Text style={styles.bulletItem}>
                • <Text style={styles.bold}>Once-Per-Person Verification:</Text>{' '}
                Each user can verify a specific answer (+
                {QNA_VERIFIED_ANSWER_POINTS} pt) only once.
              </Text>
              <Text style={styles.bulletItem}>
                • <Text style={styles.bold}>Level 1–10 Daily Cap:</Text> Users
                in Levels 1–10 can earn up to {DAILY_VERIFIED_LIMIT_LOW_LEVEL}{' '}
                verified answers per calendar day.
              </Text>
              <Text style={styles.bulletItem}>
                • <Text style={styles.bold}>Zero Timer Points:</Text> Pomodoro
                focus and break timers are strictly for calm productivity and
                award 0 points.
              </Text>
            </View>
          </SectionCard>
        </ScrollView>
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
  card: {
    gap: 10,
  },
  sectionLabel: {
    fontSize: 11.5,
    fontFamily: FONTS.extraBold,
    letterSpacing: 0.8,
    color: COLORS.sage,
  },
  switchHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 10,
  },
  switchCopy: {
    flex: 1,
    gap: 3,
  },
  switchTitle: {
    fontSize: 13.5,
    fontFamily: FONTS.extraBold,
    color: COLORS.navy,
  },
  switchSub: {
    fontSize: 12,
    fontFamily: FONTS.regular,
    color: COLORS.textMuted,
    lineHeight: 17,
  },
  motifWrap: {
    gap: 6,
    paddingTop: 4,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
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
  motifHint: {
    fontSize: 11.5,
    fontFamily: FONTS.regular,
    color: COLORS.textMuted,
    lineHeight: 16,
  },
  bulletList: {
    gap: 8,
  },
  bulletItem: {
    fontSize: 13,
    fontFamily: FONTS.regular,
    color: COLORS.textPrimary,
    lineHeight: 19,
  },
  bold: {
    fontFamily: FONTS.extraBold,
    color: COLORS.navy,
  },
  bodyText: {
    fontSize: 13,
    fontFamily: FONTS.regular,
    color: COLORS.textPrimary,
    lineHeight: 19,
  },
  statusPill: {
    backgroundColor: COLORS.butterYellowSoft,
    borderWidth: 1,
    borderColor: COLORS.butterYellowBorder,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  statusPillText: {
    fontSize: 12,
    fontFamily: FONTS.bold,
    color: COLORS.accentText,
  },
});
