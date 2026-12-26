import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
  ViewStyle,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { getSharedRoomId } from '../services/liveRoomPresence';
import { COLORS, FONTS } from '../theme/tokens';
import { StudyRoom } from '../types/studyble';
import {
  AMBIENT_BOT_COUNT,
  getAmbientStudyBotsForRoom,
} from '../utils/ambientBots';
import { useResponsiveLayout, webPointerStyle } from '../utils/responsive';

type IoniconsName = React.ComponentProps<typeof Ionicons>['name'];

const WEB_BACKDROP_BLUR: ViewStyle | undefined =
  Platform.OS === 'web'
    ? ({
        backdropFilter: 'blur(10px)',
        WebkitBackdropFilter: 'blur(10px)',
      } as unknown as ViewStyle)
    : undefined;

export interface RoomPreviewData {
  room: StudyRoom;
  subtitle: string;
  categoryLabel: string;
  iconName: IoniconsName;
  badgeBg: string;
  badgeIconColor: string;
  liveCount: number;
  realCount: number;
  liveUnit: 'studying' | 'live';
}

interface RoomPreviewSheetProps {
  preview: RoomPreviewData | null;
  onClose: () => void;
  onJoinRoom: (roomId: string) => void;
}

export function RoomPreviewSheet({
  preview,
  onClose,
  onJoinRoom,
}: RoomPreviewSheetProps) {
  const insets = useSafeAreaInsets();
  const { isDesktopWeb } = useResponsiveLayout();
  const [renderedPreview, setRenderedPreview] =
    useState<RoomPreviewData | null>(preview);
  const [modalVisible, setModalVisible] = useState<boolean>(Boolean(preview));

  const backdropOpacity = useRef(new Animated.Value(0)).current;
  const sheetTranslateY = useRef(new Animated.Value(380)).current;
  const closingRef = useRef<boolean>(false);

  useEffect(() => {
    if (preview) {
      closingRef.current = false;
      setRenderedPreview(preview);
      setModalVisible(true);
      backdropOpacity.setValue(0);
      sheetTranslateY.setValue(380);

      Animated.parallel([
        Animated.timing(backdropOpacity, {
          toValue: 1,
          duration: 220,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.spring(sheetTranslateY, {
          toValue: 0,
          damping: 22,
          stiffness: 210,
          mass: 0.9,
          useNativeDriver: true,
        }),
      ]).start();
    } else if (modalVisible && !closingRef.current) {
      closingRef.current = true;
      Animated.parallel([
        Animated.timing(backdropOpacity, {
          toValue: 0,
          duration: 180,
          easing: Easing.in(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(sheetTranslateY, {
          toValue: 380,
          duration: 200,
          easing: Easing.in(Easing.cubic),
          useNativeDriver: true,
        }),
      ]).start(() => {
        closingRef.current = false;
        setModalVisible(false);
        setRenderedPreview(null);
      });
    }
  }, [preview, modalVisible, backdropOpacity, sheetTranslateY]);

  const previewCompanions = useMemo(() => {
    if (!renderedPreview) return [];
    const { room } = renderedPreview;
    return getAmbientStudyBotsForRoom({
      sharedRoomId: getSharedRoomId(room),
      roomTitle: room.title,
      category: room.category,
      majorName: room.majorName,
      count: AMBIENT_BOT_COUNT,
    });
  }, [renderedPreview]);

  if (!modalVisible || !renderedPreview) {
    return null;
  }

  const {
    room,
    subtitle,
    categoryLabel,
    iconName,
    badgeBg,
    badgeIconColor,
    liveCount,
    realCount,
    liveUnit,
  } = renderedPreview;

  const liveBadgeText =
    liveUnit === 'live'
      ? `${liveCount} live`
      : liveCount === 1
      ? '1 studying'
      : `${liveCount} studying`;

  const handleDismiss = () => {
    if (closingRef.current) return;
    onClose();
  };

  const handleJoinPress = () => {
    const targetRoomId = room.id;
    onClose();
    onJoinRoom(targetRoomId);
  };

  return (
    <Modal
      visible={modalVisible}
      transparent
      animationType="none"
      statusBarTranslucent
      onRequestClose={handleDismiss}
    >
      <View style={styles.modalRoot}>
        {/* Blurred & Dimmed Backdrop (tap outside to dismiss) */}
        <Animated.View
          style={[styles.backdropWrap, { opacity: backdropOpacity }]}
        >
          {Platform.OS === 'web' ? (
            <View style={[styles.webBackdropFill, WEB_BACKDROP_BLUR]} />
          ) : (
            <>
              <BlurView
                intensity={28}
                tint="dark"
                style={StyleSheet.absoluteFill}
              />
              <View style={styles.nativeBackdropScrim} />
            </>
          )}
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={handleDismiss}
            accessibilityRole="button"
            accessibilityLabel="Close room preview"
          />
        </Animated.View>

        {/* Slide-Up Bottom Sheet */}
        <Animated.View
          style={[
            styles.sheetCard,
            isDesktopWeb && styles.sheetCardDesktop,
            {
              paddingBottom: Math.max(insets.bottom, 18) + 8,
              transform: [{ translateY: sheetTranslateY }],
            },
          ]}
        >
          {/* Top Drag Handle Pill */}
          <View style={styles.handleWrap}>
            <View style={styles.dragHandle} />
          </View>

          {/* Room Header: Icon Badge + Title + Category + Live Count */}
          <View style={styles.headerRow}>
            <View
              style={[
                styles.iconBadge,
                { backgroundColor: badgeBg },
              ]}
            >
              <Ionicons name={iconName} size={32} color={badgeIconColor} />
            </View>

            <View style={styles.headerMeta}>
              <View style={styles.badgeLine}>
                <View style={styles.categoryPill}>
                  <Text style={styles.categoryPillText}>{categoryLabel}</Text>
                </View>
                <View style={styles.liveCountPill}>
                  <View style={styles.liveDot} />
                  <Text style={styles.liveCountText}>{liveBadgeText}</Text>
                </View>
              </View>

              <Text style={styles.roomTitle} numberOfLines={2}>
                {room.title}
              </Text>
              <Text style={styles.roomSubtitle} numberOfLines={2}>
                {subtitle}
              </Text>
            </View>
          </View>

          {/* Active Peers / Companions Preview Box */}
          <View style={styles.peersCard}>
            <View style={styles.peersTopRow}>
              <Text style={styles.peersEyebrow}>AT THE STUDY TABLE</Text>
              <Text style={styles.peersMeta}>
                {realCount > 0
                  ? `${realCount} online now`
                  : 'Calm focus companions'}
              </Text>
            </View>

            <View style={styles.avatarPreviewRow}>
              {previewCompanions.map((peer) => (
                <View key={peer.id} style={styles.peerAvatarChip}>
                  <View style={styles.peerAvatarCircle}>
                    <Text style={styles.peerAvatarEmoji}>
                      {peer.avatarEmoji}
                    </Text>
                  </View>
                  <Text style={styles.peerGoalLabel} numberOfLines={1}>
                    {peer.currentGoal}
                  </Text>
                </View>
              ))}
            </View>

            <Text style={styles.peersNote}>
              {realCount > 0
                ? `${realCount} ${
                    realCount === 1 ? 'peer is' : 'peers are'
                  } studying live in this room right now. Cameras stay off by default when you join.`
                : 'Quiet table right now — 5 friendly study companions will keep you company until peers join. Cameras stay off by default.'}
            </Text>
          </View>

          {/* Actions: Primary Rich Maroon JOIN LIVE ROOM + Subtle Cancel */}
          <View style={styles.actionsWrap}>
            <Pressable
              style={({ pressed }) => [
                styles.joinBtn,
                webPointerStyle,
                pressed && styles.btnPressed,
              ]}
              onPress={handleJoinPress}
              accessibilityRole="button"
              accessibilityLabel={`Join ${room.title}`}
            >
              <Text style={styles.joinBtnText}>JOIN LIVE ROOM</Text>
              <Ionicons name="arrow-forward" size={17} color="#FFFDF7" />
            </Pressable>

            <Pressable
              style={({ pressed }) => [
                styles.cancelBtn,
                webPointerStyle,
                pressed && styles.cancelBtnPressed,
              ]}
              onPress={handleDismiss}
              accessibilityRole="button"
              accessibilityLabel="Cancel"
            >
              <Text style={styles.cancelBtnText}>Cancel</Text>
            </Pressable>
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  modalRoot: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  backdropWrap: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  webBackdropFill: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(38, 10, 18, 0.46)',
  },
  nativeBackdropScrim: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(38, 10, 18, 0.36)',
  },
  sheetCard: {
    width: '100%',
    backgroundColor: '#FFFDF7',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderTopWidth: 1.5,
    borderLeftWidth: 1,
    borderRightWidth: 1,
    borderColor: '#F6C9D3',
    paddingHorizontal: 20,
    paddingTop: 10,
    gap: 16,
    shadowColor: '#240810',
    shadowOpacity: 0.22,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: -6 },
    elevation: 18,
  },
  sheetCardDesktop: {
    maxWidth: 540,
    alignSelf: 'center',
  },
  handleWrap: {
    alignItems: 'center',
    paddingBottom: 2,
  },
  dragHandle: {
    width: 44,
    height: 5,
    borderRadius: 999,
    backgroundColor: '#E5CBD2',
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  iconBadge: {
    width: 68,
    height: 68,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(90, 17, 32, 0.12)',
    flexShrink: 0,
  },
  headerMeta: {
    flex: 1,
    gap: 4,
  },
  badgeLine: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
  },
  categoryPill: {
    backgroundColor: '#F6C9D3',
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 2.5,
  },
  categoryPillText: {
    fontSize: 10.5,
    fontFamily: FONTS.extraBold,
    color: '#5A1120',
    letterSpacing: 0.3,
  },
  liveCountPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#F5DF7A',
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 2.5,
  },
  liveDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#5A1120',
  },
  liveCountText: {
    fontSize: 10.5,
    fontFamily: FONTS.extraBold,
    color: '#5A1120',
  },
  roomTitle: {
    fontSize: 19,
    fontFamily: FONTS.extraBold,
    color: '#5A1120',
    lineHeight: 24,
  },
  roomSubtitle: {
    fontSize: 12.5,
    fontFamily: FONTS.medium,
    color: COLORS.textMuted,
    lineHeight: 17,
  },
  peersCard: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#F6C9D3',
    borderRadius: 18,
    padding: 14,
    gap: 10,
  },
  peersTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  peersEyebrow: {
    fontSize: 10.5,
    fontFamily: FONTS.extraBold,
    letterSpacing: 0.9,
    color: '#5A1120',
  },
  peersMeta: {
    fontSize: 11,
    fontFamily: FONTS.bold,
    color: COLORS.textMuted,
  },
  avatarPreviewRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 6,
  },
  peerAvatarChip: {
    flex: 1,
    alignItems: 'center',
    gap: 4,
  },
  peerAvatarCircle: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: 'rgba(246, 201, 211, 0.4)',
    borderWidth: 1.5,
    borderColor: '#F6C9D3',
    alignItems: 'center',
    justifyContent: 'center',
  },
  peerAvatarEmoji: {
    fontSize: 20,
  },
  peerGoalLabel: {
    fontSize: 9.5,
    fontFamily: FONTS.semiBold,
    color: COLORS.textMuted,
    textAlign: 'center',
    width: '100%',
  },
  peersNote: {
    fontSize: 11.5,
    fontFamily: FONTS.regular,
    color: COLORS.textMuted,
    lineHeight: 16.5,
  },
  actionsWrap: {
    gap: 8,
  },
  joinBtn: {
    width: '100%',
    minHeight: 52,
    borderRadius: 16,
    backgroundColor: '#5A1120',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 20,
    paddingVertical: 14,
    shadowColor: '#5A1120',
    shadowOpacity: 0.22,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3,
  },
  joinBtnText: {
    fontSize: 14.5,
    fontFamily: FONTS.extraBold,
    letterSpacing: 1,
    color: '#FFFDF7',
  },
  btnPressed: {
    opacity: 0.9,
    transform: [{ scale: 0.985 }],
  },
  cancelBtn: {
    width: '100%',
    paddingVertical: 10,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelBtnPressed: {
    opacity: 0.65,
  },
  cancelBtnText: {
    fontSize: 13.5,
    fontFamily: FONTS.bold,
    color: COLORS.textMuted,
  },
});
