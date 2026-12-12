import React, { useEffect, useRef, useState } from 'react';
import {
  Image,
  Keyboard,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { COLORS, FONTS } from '../theme/tokens';

interface PomodoroDurationModalProps {
  visible: boolean;
  focusMinutes: number;
  secondsLeft: number;
  isRunning: boolean;
  isAlarmFinished?: boolean;
  onSetFocusMinutes: (minutes: number) => void;
  onSetFocusDurationSeconds?: (totalSeconds: number) => void;
  onToggleTimer: () => void;
  onResetTimer: () => void;
  onClose: () => void;
}

type EditingPart = 'minutes' | 'seconds' | null;

const MIN_MINUTES_INPUT = 0;
const MAX_MINUTES_INPUT = 180;
const MIN_SECONDS_INPUT = 0;
const MAX_SECONDS_INPUT = 59;
const POMODORO_ALARM_IMAGE = require('../../assets/pomodoro-alarm.png');

function clampMinutes(value: number): number {
  return Math.max(
    MIN_MINUTES_INPUT,
    Math.min(MAX_MINUTES_INPUT, Math.floor(value))
  );
}

function clampSeconds(value: number): number {
  return Math.max(
    MIN_SECONDS_INPUT,
    Math.min(MAX_SECONDS_INPUT, Math.floor(value))
  );
}

function parseIntegerDraft(raw: string): number | null {
  const digits = raw.replace(/[^0-9]/g, '');
  if (!digits) return null;
  const parsed = parseInt(digits, 10);
  if (!Number.isFinite(parsed)) return null;
  return parsed;
}

export function PomodoroDurationModal({
  visible,
  focusMinutes,
  secondsLeft,
  isRunning,
  isAlarmFinished = false,
  onSetFocusMinutes,
  onSetFocusDurationSeconds,
  onToggleTimer,
  onResetTimer,
  onClose,
}: PomodoroDurationModalProps) {
  const safeSecondsLeft = Math.max(0, secondsLeft);
  const currentMins = Math.floor(safeSecondsLeft / 60);
  const currentSecs = safeSecondsLeft % 60;

  const [editingPart, setEditingPart] = useState<EditingPart>(null);
  const [minutesDraft, setMinutesDraft] = useState<string>(
    String(currentMins).padStart(2, '0')
  );
  const [secondsDraft, setSecondsDraft] = useState<string>(
    String(currentSecs).padStart(2, '0')
  );

  // Refs prevent stale closures when switching directly between MM and SS or tapping Start/Done
  const editingPartRef = useRef<EditingPart>(null);
  const minutesDraftRef = useRef<string>(minutesDraft);
  const secondsDraftRef = useRef<string>(secondsDraft);
  const latestTotalSecondsRef = useRef<number>(safeSecondsLeft);

  useEffect(() => {
    if (!visible) {
      editingPartRef.current = null;
      setEditingPart(null);
    }
  }, [visible]);

  useEffect(() => {
    latestTotalSecondsRef.current = safeSecondsLeft;
    if (editingPartRef.current !== 'minutes') {
      const nextMinStr = String(Math.floor(safeSecondsLeft / 60)).padStart(
        2,
        '0'
      );
      minutesDraftRef.current = nextMinStr;
      setMinutesDraft(nextMinStr);
    }
    if (editingPartRef.current !== 'seconds') {
      const nextSecStr = String(safeSecondsLeft % 60).padStart(2, '0');
      secondsDraftRef.current = nextSecStr;
      setSecondsDraft(nextSecStr);
    }
  }, [safeSecondsLeft]);

  const applyTotalSeconds = (totalSeconds: number) => {
    const clampedTotal = Math.max(
      1,
      Math.min(MAX_MINUTES_INPUT * 60 + MAX_SECONDS_INPUT, Math.round(totalSeconds))
    );
    latestTotalSecondsRef.current = clampedTotal;
    const nextMinStr = String(Math.floor(clampedTotal / 60)).padStart(2, '0');
    const nextSecStr = String(clampedTotal % 60).padStart(2, '0');
    minutesDraftRef.current = nextMinStr;
    secondsDraftRef.current = nextSecStr;
    setMinutesDraft(nextMinStr);
    setSecondsDraft(nextSecStr);

    if (onSetFocusDurationSeconds) {
      onSetFocusDurationSeconds(clampedTotal);
    } else {
      onSetFocusMinutes(Math.max(1, Math.round(clampedTotal / 60)));
    }
  };

  const commitActiveEdit = (targetPart?: 'minutes' | 'seconds'): number => {
    const partToCommit = targetPart ?? editingPartRef.current;
    const baseTotal = Math.max(0, latestTotalSecondsRef.current);
    const baseMins = Math.floor(baseTotal / 60);
    const baseSecs = baseTotal % 60;

    if (!partToCommit) {
      return Math.max(1, baseTotal);
    }

    editingPartRef.current = null;
    setEditingPart(null);

    if (partToCommit === 'minutes') {
      const parsedMins = parseIntegerDraft(minutesDraftRef.current);
      const nextMins =
        parsedMins !== null ? clampMinutes(parsedMins) : baseMins;
      const nextTotal = Math.max(1, nextMins * 60 + baseSecs);
      if (nextTotal !== baseTotal) {
        applyTotalSeconds(nextTotal);
      } else {
        const formatted = String(baseMins).padStart(2, '0');
        minutesDraftRef.current = formatted;
        setMinutesDraft(formatted);
      }
      return nextTotal;
    }

    const parsedSecs = parseIntegerDraft(secondsDraftRef.current);
    const nextSecs = parsedSecs !== null ? clampSeconds(parsedSecs) : baseSecs;
    const nextTotal = Math.max(1, baseMins * 60 + nextSecs);
    if (nextTotal !== baseTotal) {
      applyTotalSeconds(nextTotal);
    } else {
      const formatted = String(baseSecs).padStart(2, '0');
      secondsDraftRef.current = formatted;
      setSecondsDraft(formatted);
    }
    return nextTotal;
  };

  const handleStartEdit = (part: 'minutes' | 'seconds') => {
    if (editingPartRef.current && editingPartRef.current !== part) {
      commitActiveEdit(editingPartRef.current);
    }
    const baseTotal = Math.max(0, latestTotalSecondsRef.current);
    const baseMins = Math.floor(baseTotal / 60);
    const baseSecs = baseTotal % 60;

    if (part === 'minutes') {
      const val = String(baseMins);
      minutesDraftRef.current = val;
      setMinutesDraft(val);
    } else {
      const val = String(baseSecs).padStart(2, '0');
      secondsDraftRef.current = val;
      setSecondsDraft(val);
    }

    editingPartRef.current = part;
    setEditingPart(part);
  };

  const handleStep = (deltaMinutes: number) => {
    const baseTotal = editingPartRef.current
      ? commitActiveEdit(editingPartRef.current)
      : Math.max(0, latestTotalSecondsRef.current);
    Keyboard.dismiss();

    const baseMins = Math.floor(baseTotal / 60);
    const baseSecs = baseTotal % 60;
    const minAllowedMins = baseSecs > 0 ? 0 : 1;
    const nextMins = Math.max(
      minAllowedMins,
      Math.min(MAX_MINUTES_INPUT, baseMins + deltaMinutes)
    );
    const nextTotal = Math.max(1, nextMins * 60 + baseSecs);
    applyTotalSeconds(nextTotal);
  };

  const handleTogglePress = () => {
    if (editingPartRef.current) {
      commitActiveEdit(editingPartRef.current);
      Keyboard.dismiss();
    }
    onToggleTimer();
  };

  const handleResetPress = () => {
    if (editingPartRef.current) {
      editingPartRef.current = null;
      setEditingPart(null);
      Keyboard.dismiss();
    }
    onResetTimer();
  };

  const handleDonePress = () => {
    if (editingPartRef.current) {
      commitActiveEdit(editingPartRef.current);
      Keyboard.dismiss();
    }
    onClose();
  };

  const handleBackdropPress = () => {
    if (editingPartRef.current) {
      commitActiveEdit(editingPartRef.current);
      Keyboard.dismiss();
      return;
    }
    onClose();
  };

  const isRinging = isAlarmFinished || safeSecondsLeft === 0;
  const displayedMins = String(currentMins).padStart(2, '0');
  const displayedSecs = String(currentSecs).padStart(2, '0');
  const minStepLimit = currentSecs > 0 ? 0 : 1;
  const isDecreaseDisabled = !editingPart && currentMins <= minStepLimit;
  const isIncreaseDisabled = !editingPart && currentMins >= MAX_MINUTES_INPUT;

  const subLabel =
    editingPart === 'minutes'
      ? `${MIN_MINUTES_INPUT}–${MAX_MINUTES_INPUT} min`
      : editingPart === 'seconds'
      ? `${MIN_SECONDS_INPUT}–${MAX_SECONDS_INPUT} sec`
      : currentSecs > 0
      ? `${currentMins}m ${displayedSecs}s`
      : `${currentMins || focusMinutes} min`;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={handleDonePress}
    >
      <KeyboardAvoidingView
        style={styles.backdrop}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={handleBackdropPress}
          accessibilityRole="button"
          accessibilityLabel={
            editingPart ? 'Save custom timer duration' : 'Close Pomodoro settings'
          }
        />
        <View style={styles.card}>
          <View style={styles.headerRow}>
            <Image
              source={POMODORO_ALARM_IMAGE}
              resizeMode="contain"
              style={styles.mascot}
            />
            <View style={styles.headerCopy}>
              <Text style={styles.eyebrow}>POMODORO TIMER</Text>
              <Text style={styles.title}>Alarm Clock</Text>
            </View>
          </View>

          <View style={styles.stepperRow}>
            <Pressable
              style={[
                styles.stepBtn,
                isDecreaseDisabled && styles.stepBtnDisabled,
              ]}
              onPress={() => handleStep(-1)}
              disabled={isDecreaseDisabled}
              accessibilityRole="button"
              accessibilityLabel="Decrease focus minutes"
            >
              <Text style={styles.stepBtnText}>-</Text>
            </Pressable>

            <View style={styles.readoutBox}>
              <View style={styles.timeRow}>
                {editingPart === 'minutes' ? (
                  <TextInput
                    style={styles.inlineMinutesInput}
                    value={minutesDraft}
                    onChangeText={(text) => {
                      const clean = text.replace(/[^0-9]/g, '');
                      minutesDraftRef.current = clean;
                      setMinutesDraft(clean);
                    }}
                    keyboardType="number-pad"
                    returnKeyType="done"
                    selectTextOnFocus
                    autoFocus
                    maxLength={3}
                    onSubmitEditing={() => commitActiveEdit('minutes')}
                    onBlur={() => {
                      if (editingPartRef.current === 'minutes') {
                        commitActiveEdit('minutes');
                      }
                    }}
                    placeholder={displayedMins}
                    placeholderTextColor="rgba(255, 253, 249, 0.45)"
                    accessibilityLabel="Edit minutes"
                  />
                ) : (
                  <Pressable
                    style={({ pressed }) => [
                      styles.digitPressable,
                      pressed && styles.digitPressablePressed,
                    ]}
                    onPress={() => handleStartEdit('minutes')}
                    accessibilityRole="button"
                    accessibilityLabel={`Edit minutes, currently ${currentMins}`}
                  >
                    <Text
                      style={[
                        styles.countdownText,
                        isRinging && styles.countdownTextRinging,
                      ]}
                    >
                      {displayedMins}
                    </Text>
                  </Pressable>
                )}

                <Text
                  style={[
                    styles.countdownColon,
                    isRinging && styles.countdownTextRinging,
                  ]}
                >
                  :
                </Text>

                {editingPart === 'seconds' ? (
                  <TextInput
                    style={styles.inlineSecondsInput}
                    value={secondsDraft}
                    onChangeText={(text) => {
                      const clean = text.replace(/[^0-9]/g, '');
                      secondsDraftRef.current = clean;
                      setSecondsDraft(clean);
                    }}
                    keyboardType="number-pad"
                    returnKeyType="done"
                    selectTextOnFocus
                    autoFocus
                    maxLength={2}
                    onSubmitEditing={() => commitActiveEdit('seconds')}
                    onBlur={() => {
                      if (editingPartRef.current === 'seconds') {
                        commitActiveEdit('seconds');
                      }
                    }}
                    placeholder={displayedSecs}
                    placeholderTextColor="rgba(255, 253, 249, 0.45)"
                    accessibilityLabel="Edit seconds"
                  />
                ) : (
                  <Pressable
                    style={({ pressed }) => [
                      styles.digitPressable,
                      pressed && styles.digitPressablePressed,
                    ]}
                    onPress={() => handleStartEdit('seconds')}
                    accessibilityRole="button"
                    accessibilityLabel={`Edit seconds, currently ${currentSecs}`}
                  >
                    <Text
                      style={[
                        styles.countdownText,
                        isRinging && styles.countdownTextRinging,
                      ]}
                    >
                      {displayedSecs}
                    </Text>
                  </Pressable>
                )}
              </View>

              <Text style={styles.minutesSubText}>{subLabel}</Text>
            </View>

            <Pressable
              style={[
                styles.stepBtn,
                isIncreaseDisabled && styles.stepBtnDisabled,
              ]}
              onPress={() => handleStep(1)}
              disabled={isIncreaseDisabled}
              accessibilityRole="button"
              accessibilityLabel="Increase focus minutes"
            >
              <Text style={styles.stepBtnText}>+</Text>
            </Pressable>
          </View>

          <View style={styles.controlsRow}>
            <Pressable
              style={[styles.startBtn, isRunning && styles.pauseBtn]}
              onPress={handleTogglePress}
              accessibilityRole="button"
              accessibilityLabel={isRunning ? 'Pause timer' : 'Start timer'}
            >
              <Text
                style={[
                  styles.startBtnText,
                  isRunning && styles.pauseBtnText,
                ]}
              >
                {isRunning ? 'Pause' : 'Start'}
              </Text>
            </Pressable>

            <Pressable
              style={styles.resetBtn}
              onPress={handleResetPress}
              accessibilityRole="button"
              accessibilityLabel="Reset timer"
            >
              <Text style={styles.resetBtnText}>Reset</Text>
            </Pressable>
          </View>

          <Pressable
            style={styles.doneBtn}
            onPress={handleDonePress}
            accessibilityRole="button"
            accessibilityLabel="Close settings modal"
          >
            <Text style={styles.doneBtnText}>Done</Text>
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.56)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  card: {
    width: '100%',
    maxWidth: 340,
    backgroundColor: COLORS.navy,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: 'rgba(255, 253, 249, 0.16)',
    padding: 18,
    gap: 14,
    shadowColor: '#0F172A',
    shadowOpacity: 0.28,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 8 },
    elevation: 10,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  mascot: {
    width: 46,
    height: 46,
    backgroundColor: 'transparent',
  },
  headerCopy: {
    flex: 1,
    gap: 2,
  },
  eyebrow: {
    fontSize: 10,
    fontFamily: FONTS.extraBold,
    letterSpacing: 1,
    color: COLORS.butterYellow,
  },
  title: {
    fontSize: 18,
    fontFamily: FONTS.extraBold,
    color: COLORS.cream,
  },
  stepperRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    backgroundColor: COLORS.navySoft,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(255, 253, 249, 0.14)',
    paddingHorizontal: 10,
    paddingVertical: 14,
  },
  stepBtn: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: COLORS.navy,
    borderWidth: 1,
    borderColor: 'rgba(255, 253, 249, 0.22)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepBtnDisabled: {
    opacity: 0.38,
  },
  stepBtnText: {
    fontSize: 22,
    fontFamily: FONTS.extraBold,
    color: COLORS.cream,
    lineHeight: 24,
  },
  readoutBox: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  timeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  digitPressable: {
    minWidth: 52,
    paddingHorizontal: 4,
    paddingVertical: 2,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  digitPressablePressed: {
    backgroundColor: 'rgba(255, 253, 249, 0.1)',
  },
  countdownText: {
    fontSize: 34,
    fontFamily: FONTS.extraBold,
    color: COLORS.cream,
    fontVariant: ['tabular-nums'],
    lineHeight: 40,
    textAlign: 'center',
  },
  countdownColon: {
    fontSize: 34,
    fontFamily: FONTS.extraBold,
    color: COLORS.cream,
    lineHeight: 40,
    paddingHorizontal: 1,
  },
  countdownTextRinging: {
    color: COLORS.butterYellow,
  },
  inlineMinutesInput: {
    width: 72,
    minWidth: 64,
    maxWidth: 84,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: COLORS.butterYellow,
    backgroundColor: COLORS.navy,
    fontSize: 30,
    fontFamily: FONTS.extraBold,
    color: COLORS.butterYellow,
    fontVariant: ['tabular-nums'],
    textAlign: 'center',
  },
  inlineSecondsInput: {
    width: 64,
    minWidth: 58,
    maxWidth: 74,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: COLORS.butterYellow,
    backgroundColor: COLORS.navy,
    fontSize: 30,
    fontFamily: FONTS.extraBold,
    color: COLORS.butterYellow,
    fontVariant: ['tabular-nums'],
    textAlign: 'center',
  },
  minutesSubText: {
    fontSize: 12,
    fontFamily: FONTS.bold,
    color: COLORS.babyPink,
  },
  controlsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  startBtn: {
    flex: 1,
    backgroundColor: COLORS.butterYellow,
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: 'center',
  },
  pauseBtn: {
    backgroundColor: COLORS.navySoft,
    borderWidth: 1.5,
    borderColor: COLORS.butterYellow,
  },
  startBtnText: {
    fontSize: 14,
    fontFamily: FONTS.extraBold,
    color: COLORS.accentText,
  },
  pauseBtnText: {
    color: COLORS.butterYellow,
  },
  resetBtn: {
    flex: 1,
    backgroundColor: COLORS.navySoft,
    borderWidth: 1,
    borderColor: 'rgba(255, 253, 249, 0.26)',
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: 'center',
  },
  resetBtnText: {
    fontSize: 14,
    fontFamily: FONTS.bold,
    color: COLORS.cream,
  },
  doneBtn: {
    backgroundColor: COLORS.navySoft,
    borderWidth: 1,
    borderColor: 'rgba(255, 253, 249, 0.22)',
    borderRadius: 12,
    paddingVertical: 10,
    alignItems: 'center',
  },
  doneBtnText: {
    fontSize: 13,
    fontFamily: FONTS.extraBold,
    color: COLORS.cream,
  },
});
