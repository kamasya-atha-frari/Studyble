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
import { getPeerCooldownRemainingMs } from '../utils/progression';
import {
  PROFILE_MAX_WIDTH,
  useResponsiveLayout,
  webPointerStyle,
} from '../utils/responsive';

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
  const { isDesktopWeb } = useResponsiveLayout();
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
          contentContainerStyle={[
            styles.container,
            isDesktopWeb && styles.containerDesktop,
          ]}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          <Pressable style={[styles.backBtn, webPointerStyle]} onPress={onBack}>
            <Text style={styles.backText}>← Back</Text>
          </Pressable>

          <Text style={styles.screenTitle}>Privacy & Security</Text>
          <Text style={styles.screenSubtitle}>
            Manage your Ask private chat availability and peer help settings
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
  statusPill: {
    backgroundColor: COLORS.babyPink,
    borderWidth: 1,
    borderColor: COLORS.babyPinkBorder,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  statusPillText: {
    fontSize: 12,
    fontFamily: FONTS.bold,
    color: COLORS.maroon,
  },
});
