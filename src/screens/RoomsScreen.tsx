import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  LayoutChangeEvent,
  Pressable,
  SafeAreaView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useIsFocused } from '@react-navigation/native';
import {
  ContainerBounds,
  DraggablePomodoroClock,
} from '../components/DraggablePomodoroClock';
import { FrostedScrollHeader } from '../components/FrostedScrollHeader';
import { PomodoroDurationModal } from '../components/PomodoroDurationModal';
import {
  RoomPreviewData,
  RoomPreviewSheet,
} from '../components/RoomPreviewSheet';
import { isFirebaseConfigured } from '../services/firebaseConfig';
import {
  getSharedRoomId,
  subscribeToRoomParticipantCounts,
} from '../services/liveRoomPresence';
import {
  GENERAL_ROOM_ID,
  getCourseRoomId,
  getInterestRoomId,
  getMajorRoomId,
} from '../storage/storage';
import { COLORS, FONTS } from '../theme/tokens';
import { StudyProfileState, StudyRoom } from '../types/studyble';
import { getDisplayedParticipantCount } from '../utils/ambientBots';
import {
  PROFILE_MAX_WIDTH,
  useResponsiveLayout,
  webPointerStyle,
} from '../utils/responsive';
import { useTabFocusEntrance } from '../utils/useTabFocusEntrance';

interface RoomsScreenProps {
  rooms: StudyRoom[];
  profile: StudyProfileState;
  onEnterLiveRoom: (roomId: string) => void;
  onOpenManageProfile?: () => void;
  focusMinutes: number;
  secondsLeft: number;
  isRunning: boolean;
  isAlarmFinished: boolean;
  onSetFocusMinutes: (minutes: number) => void;
  onSetFocusDurationSeconds?: (totalSeconds: number) => void;
  onToggleTimer: () => void;
  onResetTimer: () => void;
}

type IoniconsName = React.ComponentProps<typeof Ionicons>['name'];

interface RoomCardTheme {
  cardBg: string;
  cardBorder: string;
  tileBg: string;
  tileBorder: string;
  iconName: IoniconsName;
  iconColor: string;
  titleColor: string;
  subtitleColor: string;
  livePillBg: string;
  livePillBorder: string;
  liveDotColor: string;
  liveTextColor: string;
  avatarBg: string;
  avatarBorder: string;
  arrowBg: string;
  arrowBorder: string;
  arrowColor: string;
  decorFill: string;
  decorRing: string;
  variantIndex: number;
}

interface DecorativeShapeSpec {
  size: number;
  top?: number;
  bottom?: number;
  left?: number;
  right?: number;
  variant: 'fill' | 'ring';
}

const DECORATIVE_SHAPE_VARIANTS: ReadonlyArray<
  ReadonlyArray<DecorativeShapeSpec>
> = [
    [
      { size: 92, top: -36, right: -22, variant: 'fill' },
      { size: 54, bottom: -20, left: 104, variant: 'ring' },
    ],
    [
      { size: 84, bottom: -32, right: 34, variant: 'ring' },
      { size: 64, top: -24, right: -16, variant: 'fill' },
    ],
    [
      { size: 78, top: -30, left: 96, variant: 'fill' },
      { size: 72, bottom: -32, right: -18, variant: 'ring' },
    ],
    [
      { size: 88, bottom: -34, right: -24, variant: 'fill' },
      { size: 46, top: -12, right: 56, variant: 'ring' },
    ],
  ];

const MINI_AVATAR_EMOJIS: ReadonlyArray<string> = [
  '🦊',
  '🦉',
  '🐻',
  '🐱',
  '🐰',
  '🐼',
  '🦋',
  '🐨',
];

const FALLBACK_ROOM_ICONS: ReadonlyArray<IoniconsName> = [
  'school-outline',
  'bulb-outline',
  'compass-outline',
  'planet-outline',
  'layers-outline',
  'sparkles-outline',
  'library-outline',
  'prism-outline',
];

function hashRoomId(value: string): number {
  let hash = 2166136261;
  for (let i = 0; i < value.length; i += 1) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function getMiniAvatarsForRoom(roomId: string): string[] {
  const hash = hashRoomId(roomId);
  return [
    MINI_AVATAR_EMOJIS[hash % MINI_AVATAR_EMOJIS.length],
    MINI_AVATAR_EMOJIS[(hash + 3) % MINI_AVATAR_EMOJIS.length],
    MINI_AVATAR_EMOJIS[(hash + 5) % MINI_AVATAR_EMOJIS.length],
  ];
}

function getUniqueRoomIcon(room: StudyRoom): IoniconsName {
  const title = room.title.trim().toLowerCase();

  if (title.includes('entrepreneur') || title.includes('startup')) {
    return 'rocket-outline';
  }
  if (
    title.includes('management') ||
    title.includes('leader') ||
    title.includes('human resource') ||
    title.includes('social impact')
  ) {
    return 'people-outline';
  }
  if (title.includes('market') || title.includes('brand')) {
    return 'megaphone-outline';
  }
  if (
    title.includes('stat') ||
    title.includes('probab') ||
    title.includes('regress') ||
    title.includes('analy')
  ) {
    return 'stats-chart-outline';
  }
  if (
    title.includes('math') ||
    title.includes('calc') ||
    title.includes('algebra') ||
    title.includes('equat') ||
    title.includes('discrete')
  ) {
    return 'calculator-outline';
  }
  if (
    title.includes('program') ||
    title.includes('cod') ||
    title.includes('algorithm') ||
    title.includes('software') ||
    title.includes('mobile')
  ) {
    return 'code-slash-outline';
  }
  if (title.includes('database') || title.includes('sql') || title.includes('data')) {
    return 'server-outline';
  }
  if (
    title.includes('computer') ||
    title.includes('network') ||
    title.includes('operating') ||
    title.includes('information system')
  ) {
    return 'hardware-chip-outline';
  }
  if (title.includes('account')) {
    return 'receipt-outline';
  }
  if (title.includes('financ') || title.includes('invest')) {
    return 'wallet-outline';
  }
  if (title.includes('econ')) {
    return 'trending-up-outline';
  }
  if (title.includes('psych') || title.includes('cognit') || title.includes('mind')) {
    return 'heart-outline';
  }
  if (
    title.includes('design') ||
    title.includes('art') ||
    title.includes('ui') ||
    title.includes('ux') ||
    title.includes('typo') ||
    title.includes('illustra')
  ) {
    return 'color-palette-outline';
  }
  if (title.includes('photo') || title.includes('film') || title.includes('camera')) {
    return 'camera-outline';
  }
  if (title.includes('music') || title.includes('song') || title.includes('audio')) {
    return 'musical-notes-outline';
  }
  if (
    title.includes('cafe') ||
    title.includes('coffee') ||
    title.includes('food') ||
    title.includes('drink')
  ) {
    return 'cafe-outline';
  }
  if (
    title.includes('sport') ||
    title.includes('gym') ||
    title.includes('fit') ||
    title.includes('health')
  ) {
    return 'fitness-outline';
  }
  if (
    title.includes('habit') ||
    title.includes('focus') ||
    title.includes('pomodoro')
  ) {
    return 'timer-outline';
  }
  if (title.includes('research') || title.includes('science') || title.includes('lab')) {
    return 'flask-outline';
  }
  if (
    title.includes('book') ||
    title.includes('read') ||
    title.includes('general') ||
    title.includes('history')
  ) {
    return 'book-outline';
  }
  if (
    title.includes('business') ||
    Boolean(room.majorName) ||
    room.id.startsWith('major-')
  ) {
    return 'briefcase-outline';
  }

  const hash = hashRoomId(`${room.id}:${title}`);
  return FALLBACK_ROOM_ICONS[hash % FALLBACK_ROOM_ICONS.length];
}

function getRoomCardTheme(room: StudyRoom): RoomCardTheme {
  const iconName = getUniqueRoomIcon(room);
  const variantIndex = hashRoomId(room.id) % DECORATIVE_SHAPE_VARIANTS.length;
  const isMajor = Boolean(room.majorName) || room.id.startsWith('major-');

  // General & Major -> uniform deep maroon (#5A1120) card with blush pink tile & butter yellow pill/arrow
  if (isMajor || room.category === 'General') {
    return {
      cardBg: '#5A1120',
      cardBorder: '#470D19',
      tileBg: '#F6C9D3',
      tileBorder: 'rgba(246, 201, 211, 0.42)',
      iconName,
      iconColor: '#5A1120',
      titleColor: '#FFFDF7',
      subtitleColor: '#F6C9D3',
      livePillBg: '#F5DF7A',
      livePillBorder: 'rgba(245, 223, 122, 0.45)',
      liveDotColor: '#5A1120',
      liveTextColor: '#5A1120',
      avatarBg: '#F6C9D3',
      avatarBorder: '#5A1120',
      arrowBg: '#F5DF7A',
      arrowBorder: 'rgba(90, 17, 32, 0.22)',
      arrowColor: '#5A1120',
      decorFill: 'rgba(246, 201, 211, 0.09)',
      decorRing: 'rgba(245, 223, 122, 0.18)',
      variantIndex,
    };
  }

  // Courses -> uniform soft blush pink (#F6C9D3) card with butter yellow tile/pill & deep maroon arrow
  if (room.category === 'Course') {
    return {
      cardBg: '#F6C9D3',
      cardBorder: '#E5A8B8',
      tileBg: '#F5DF7A',
      tileBorder: 'rgba(90, 17, 32, 0.14)',
      iconName,
      iconColor: '#5A1120',
      titleColor: '#5A1120',
      subtitleColor: 'rgba(90, 17, 32, 0.78)',
      livePillBg: '#F5DF7A',
      livePillBorder: 'rgba(90, 17, 32, 0.16)',
      liveDotColor: '#5A1120',
      liveTextColor: '#5A1120',
      avatarBg: '#F5DF7A',
      avatarBorder: '#F6C9D3',
      arrowBg: '#5A1120',
      arrowBorder: 'rgba(90, 17, 32, 0.25)',
      arrowColor: '#F5DF7A',
      decorFill: 'rgba(90, 17, 32, 0.06)',
      decorRing: 'rgba(90, 17, 32, 0.12)',
      variantIndex,
    };
  }

  // Interests -> uniform butter yellow (#F5DF7A) card with rich maroon (#5A1120) icon tile (#F6C9D3 icon), soft blush pink pill & deep maroon arrow
  return {
    cardBg: '#F5DF7A',
    cardBorder: '#DFC557',
    tileBg: '#5A1120',
    tileBorder: 'rgba(90, 17, 32, 0.25)',
    iconName,
    iconColor: '#F6C9D3',
    titleColor: '#5A1120',
    subtitleColor: 'rgba(90, 17, 32, 0.78)',
    livePillBg: '#F6C9D3',
    livePillBorder: 'rgba(90, 17, 32, 0.16)',
    liveDotColor: '#5A1120',
    liveTextColor: '#5A1120',
    avatarBg: '#F6C9D3',
    avatarBorder: '#F5DF7A',
    arrowBg: '#5A1120',
    arrowBorder: 'rgba(90, 17, 32, 0.25)',
    arrowColor: '#F6C9D3',
    decorFill: 'rgba(90, 17, 32, 0.06)',
    decorRing: 'rgba(90, 17, 32, 0.12)',
    variantIndex,
  };
}

export function RoomsScreen({
  rooms,
  profile,
  onEnterLiveRoom,
  onOpenManageProfile,
  focusMinutes,
  secondsLeft,
  isRunning,
  isAlarmFinished,
  onSetFocusMinutes,
  onSetFocusDurationSeconds,
  onToggleTimer,
  onResetTimer,
}: RoomsScreenProps) {
  const {
    width: windowWidth,
    height: windowHeight,
    isDesktopWeb,
  } = useResponsiveLayout();
  const isFocused = useIsFocused();
  const [liveCountBySharedId, setLiveCountBySharedId] = useState<
    Record<string, number>
  >({});
  const [clockSettingsOpen, setClockSettingsOpen] = useState<boolean>(false);
  const [previewRoom, setPreviewRoom] = useState<RoomPreviewData | null>(null);
  const [headerHeight, setHeaderHeight] = useState<number>(84);
  const [stageBounds, setStageBounds] = useState<ContainerBounds>({
    width: windowWidth,
    height: Math.max(320, windowHeight - 140),
  });
  const scrollY = useRef(new Animated.Value(0)).current;
  const entranceStyle = useTabFocusEntrance();

  const isAlarmRinging = isAlarmFinished || secondsLeft === 0;
  const firebaseEnabled = isFirebaseConfigured();

  const handleHeaderLayout = (event: LayoutChangeEvent) => {
    const nextH = Math.ceil(event.nativeEvent.layout.height);
    if (nextH > 0 && nextH !== headerHeight) {
      setHeaderHeight(nextH);
    }
  };

  const handleStageLayout = (event: LayoutChangeEvent) => {
    const { width, height } = event.nativeEvent.layout;
    if (width <= 0 || height <= 0) return;
    setStageBounds((prev) =>
      prev.width === width && prev.height === height ? prev : { width, height }
    );
  };

  // Strictly personalize every section to the current user's profile
  const userMajorClean = profile.jurusan.trim();
  const userMajorNormalized = userMajorClean.toLowerCase();
  const userMajorRoomId = userMajorClean ? getMajorRoomId(userMajorClean) : '';

  const generalOpenRoom = useMemo(
    () =>
      rooms.find(
        (room) =>
          room.id === GENERAL_ROOM_ID ||
          (room.category === 'General' && !room.majorName)
      ),
    [rooms]
  );

  const userMajorRoom = useMemo(() => {
    if (!userMajorClean) return undefined;
    return rooms.find(
      (room) =>
        room.id === userMajorRoomId ||
        (Boolean(room.majorName) &&
          (room.majorName ?? room.title).trim().toLowerCase() ===
          userMajorNormalized)
    );
  }, [rooms, userMajorClean, userMajorNormalized, userMajorRoomId]);

  const userCourseRooms = useMemo(() => {
    if (profile.courses.length === 0) return [];
    const result: StudyRoom[] = [];
    const seen = new Set<string>();
    for (const rawCourse of profile.courses) {
      const clean = rawCourse.trim();
      if (!clean) continue;
      const expectedId = getCourseRoomId(clean);
      const match = rooms.find(
        (room) =>
          room.category === 'Course' &&
          (room.id === expectedId ||
            room.title.trim().toLowerCase() === clean.toLowerCase())
      );
      if (match && !seen.has(match.id)) {
        seen.add(match.id);
        result.push(match);
      }
    }
    return result;
  }, [rooms, profile.courses]);

  const userInterestRooms = useMemo(() => {
    if (profile.interests.length === 0) return [];
    const result: StudyRoom[] = [];
    const seen = new Set<string>();
    for (const rawInterest of profile.interests) {
      const clean = rawInterest.trim();
      if (!clean) continue;
      const expectedId = getInterestRoomId(clean);
      const match = rooms.find(
        (room) =>
          room.category === 'Interest' &&
          (room.id === expectedId ||
            room.title.trim().toLowerCase() === clean.toLowerCase())
      );
      if (match && !seen.has(match.id)) {
        seen.add(match.id);
        result.push(match);
      }
    }
    return result;
  }, [rooms, profile.interests]);

  const visibleSharedRoomIdsKey = useMemo(() => {
    const displayedRooms: StudyRoom[] = [
      ...(generalOpenRoom ? [generalOpenRoom] : []),
      ...(userMajorRoom ? [userMajorRoom] : []),
      ...userCourseRooms,
      ...userInterestRooms,
    ];
    return Array.from(new Set(displayedRooms.map((room) => getSharedRoomId(room))))
      .sort()
      .join('|');
  }, [generalOpenRoom, userMajorRoom, userCourseRooms, userInterestRooms]);

  // Subscribe in real time to Firebase RTDB active participant counts for all visible personalized rooms
  useEffect(() => {
    if (!isFocused || !visibleSharedRoomIdsKey) return;
    const ids = visibleSharedRoomIdsKey.split('|').filter(Boolean);
    const unsubscribe = subscribeToRoomParticipantCounts(ids, (counts) => {
      setLiveCountBySharedId((prev) => ({ ...prev, ...counts }));
    });
    return () => {
      unsubscribe();
    };
  }, [isFocused, visibleSharedRoomIdsKey]);

  const getRoomRealCount = (room: StudyRoom): number => {
    const sharedId = getSharedRoomId(room);
    return firebaseEnabled
      ? liveCountBySharedId[sharedId] ?? 0
      : room.activeStudents;
  };

  const getRoomLiveCount = (room: StudyRoom): number => {
    return getDisplayedParticipantCount(getRoomRealCount(room));
  };

  const sectionContentWidth = isDesktopWeb
    ? Math.min(PROFILE_MAX_WIDTH, Math.max(320, stageBounds.width - 48))
    : Math.max(288, stageBounds.width - 32);
  const twoColCardWidth = Math.floor((sectionContentWidth - 14) / 2);

  const renderHorizontalRoomCard = (
    item: StudyRoom,
    options: {
      subtitle: string;
      badgeLabel?: string;
      liveUnit?: 'studying' | 'live';
      cardWidth?: number;
    }
  ) => {
    const theme = getRoomCardTheme(item);
    const liveCount = getRoomLiveCount(item);
    const shapes = DECORATIVE_SHAPE_VARIANTS[theme.variantIndex];
    const miniAvatars = getMiniAvatarsForRoom(item.id);
    const resolvedCardWidth = options.cardWidth ?? sectionContentWidth;
    const liveText =
      options.liveUnit === 'live'
        ? `${liveCount} live`
        : liveCount === 1
          ? '1 studying'
          : `${liveCount} studying`;

    return (
      <Pressable
        key={item.id}
        style={({ pressed }) => [
          styles.cardOuterWrap,
          webPointerStyle,
          { width: resolvedCardWidth },
          pressed && styles.roomCardPressed,
        ]}
        onPress={() => onEnterLiveRoom(item.id)}
        accessibilityRole="button"
        accessibilityLabel={`Enter ${item.title}, ${liveText}`}
      >
        <View
          style={[
            styles.horizontalCard,
            {
              backgroundColor: theme.cardBg,
              borderColor: theme.cardBorder,
            },
          ]}
        >
          {/* Subtle decorative background circles/rings */}
          <View style={styles.decorLayer} pointerEvents="none">
            {shapes.map((shape, idx) => (
              <View
                key={idx}
                style={[
                  styles.decorShape,
                  {
                    width: shape.size,
                    height: shape.size,
                    borderRadius: shape.size / 2,
                    top: shape.top,
                    bottom: shape.bottom,
                    left: shape.left,
                    right: shape.right,
                    backgroundColor:
                      shape.variant === 'fill'
                        ? theme.decorFill
                        : 'transparent',
                    borderWidth: shape.variant === 'ring' ? 1.5 : 0,
                    borderColor:
                      shape.variant === 'ring'
                        ? theme.decorRing
                        : 'transparent',
                  },
                ]}
              />
            ))}
          </View>

          {/* Left: Rounded-square artwork/icon tile */}
          <View
            style={[
              styles.iconTile,
              {
                backgroundColor: theme.tileBg,
                borderColor: theme.tileBorder,
              },
            ]}
          >
            <Ionicons name={theme.iconName} size={40} color={theme.iconColor} />
          </View>

          {/* Middle: Title, subtitle, and stacked avatars + live count pill */}
          <View style={styles.cardCenterColumn}>
            {options.badgeLabel ? (
              <View style={styles.myMajorBadge}>
                <Text style={styles.myMajorBadgeText}>{options.badgeLabel}</Text>
              </View>
            ) : null}

            <Text
              style={[styles.cardTitle, { color: theme.titleColor }]}
              numberOfLines={2}
            >
              {item.title}
            </Text>

            <Text
              style={[styles.cardSubtitle, { color: theme.subtitleColor }]}
              numberOfLines={1}
            >
              {options.subtitle}
            </Text>

            <View style={styles.cardMetaRow}>
              <View style={styles.avatarStack}>
                {miniAvatars.map((emoji, idx) => (
                  <View
                    key={`${item.id}-av-${idx}`}
                    style={[
                      styles.miniAvatarCircle,
                      idx > 0 && styles.miniAvatarOverlap,
                      {
                        backgroundColor: theme.avatarBg,
                        borderColor: theme.avatarBorder,
                      },
                    ]}
                  >
                    <Text style={styles.miniAvatarEmoji}>{emoji}</Text>
                  </View>
                ))}
              </View>

              <View
                style={[
                  styles.livePill,
                  {
                    backgroundColor: theme.livePillBg,
                    borderColor: theme.livePillBorder,
                  },
                ]}
              >
                <View
                  style={[
                    styles.liveDot,
                    { backgroundColor: theme.liveDotColor },
                  ]}
                />
                <Text
                  style={[styles.livePillText, { color: theme.liveTextColor }]}
                  numberOfLines={1}
                >
                  {liveText}
                </Text>
              </View>
            </View>
          </View>
        </View>

        {/* Bottom-right: Recessed / cutout circular ↗ button opening Room Preview Bottom Sheet */}
        <View style={styles.arrowCutoutCollar}>
          <Pressable
            style={({ pressed }) => [
              styles.arrowBadge,
              webPointerStyle,
              {
                backgroundColor: theme.arrowBg,
                borderColor: theme.arrowBorder,
              },
              pressed && styles.arrowBadgePressed,
            ]}
            onPress={(event) => {
              event.stopPropagation?.();
              const isMajorRoom =
                Boolean(item.majorName) || item.id.startsWith('major-');
              setPreviewRoom({
                room: item,
                subtitle: options.subtitle,
                categoryLabel: isMajorRoom
                  ? 'My Major'
                  : item.category === 'General'
                    ? 'General Room'
                    : item.category === 'Course'
                      ? 'My Course'
                      : 'My Interest',
                iconName: theme.iconName,
                badgeBg: theme.tileBg,
                badgeIconColor: theme.iconColor,
                liveCount,
                realCount: getRoomRealCount(item),
                liveUnit: options.liveUnit ?? 'studying',
              });
            }}
            hitSlop={6}
            accessibilityRole="button"
            accessibilityLabel={`Preview ${item.title} room`}
          >
            <Ionicons
              name="arrow-up"
              size={18}
              color={theme.arrowColor}
              style={styles.diagonalArrowIcon}
            />
          </Pressable>
        </View>
      </Pressable>
    );
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.flex} onLayout={handleStageLayout}>
        <Animated.ScrollView
          style={styles.flex}
          contentContainerStyle={[
            styles.scrollContent,
            { paddingTop: headerHeight + 12 },
          ]}
          showsVerticalScrollIndicator={false}
          scrollEventThrottle={16}
          onScroll={Animated.event(
            [{ nativeEvent: { contentOffset: { y: scrollY } } }],
            { useNativeDriver: true }
          )}
        >
          <Animated.View style={[styles.sectionsContainer, entranceStyle]}>
            {/* 1. GENERAL ROOM (Always visible to everyone) */}
            {generalOpenRoom ? (
              <View style={styles.sectionBlock}>
                <View
                  style={[
                    styles.sectionHeaderRow,
                    { width: sectionContentWidth },
                  ]}
                >
                  <Text style={styles.sectionEyebrow}>OPEN STUDY ROOM</Text>
                </View>
                {renderHorizontalRoomCard(generalOpenRoom, {
                  subtitle: 'Open to everyone · Live co-studying',
                  liveUnit: 'studying',
                })}
              </View>
            ) : null}

            {/* 2. MY MAJOR ROOM (Strictly filtered to user's selected Major) */}
            <View style={styles.sectionBlock}>
              <View
                style={[
                  styles.sectionHeaderRow,
                  { width: sectionContentWidth },
                ]}
              >
                <Text style={styles.sectionEyebrow}>YOUR MAJOR ROOM</Text>
              </View>

              {userMajorRoom ? (
                renderHorizontalRoomCard(userMajorRoom, {
                  subtitle: 'Study live with peers in your major',
                  badgeLabel: 'My Major',
                  liveUnit: 'studying',
                })
              ) : (
                <View
                  style={[styles.promptCard, { width: sectionContentWidth }]}
                >
                  <Text style={styles.promptTitle}>No Major Selected Yet</Text>
                  <Text style={styles.promptText}>
                    Pick your major in Profile to unlock your dedicated live
                    Major room.
                  </Text>
                  {onOpenManageProfile ? (
                    <Pressable
                      style={[styles.promptActionBtn, webPointerStyle]}
                      onPress={onOpenManageProfile}
                      accessibilityRole="button"
                      accessibilityLabel="Select major in profile"
                    >
                      <Text style={styles.promptActionText}>
                        Add Major in Profile →
                      </Text>
                    </Pressable>
                  ) : null}
                </View>
              )}
            </View>

            {/* 3. MY COURSES ROOMS (Strictly filtered to user's enrolled Courses) */}
            <View style={styles.sectionBlock}>
              <View
                style={[
                  styles.sectionHeaderRow,
                  { width: sectionContentWidth },
                ]}
              >
                <Text style={styles.sectionEyebrow}>MY COURSES</Text>
              </View>

              {userCourseRooms.length > 0 ? (
                <View
                  style={[
                    styles.cardListStack,
                    isDesktopWeb &&
                    userCourseRooms.length > 1 && [
                      styles.cardGridDesktop,
                      { width: sectionContentWidth },
                    ],
                  ]}
                >
                  {userCourseRooms.map((courseRoom) =>
                    renderHorizontalRoomCard(courseRoom, {
                      subtitle: 'Course focus room',
                      liveUnit: 'live',
                      cardWidth:
                        isDesktopWeb && userCourseRooms.length > 1
                          ? twoColCardWidth
                          : sectionContentWidth,
                    })
                  )}
                </View>
              ) : (
                <View
                  style={[styles.promptCard, { width: sectionContentWidth }]}
                >
                  <Text style={styles.promptTitle}>No Courses Added Yet</Text>
                  <Text style={styles.promptText}>
                    Add your courses in Manage Profile to automatically meet
                    peers studying the exact same classes.
                  </Text>
                  {onOpenManageProfile ? (
                    <Pressable
                      style={[styles.promptActionBtn, webPointerStyle]}
                      onPress={onOpenManageProfile}
                      accessibilityRole="button"
                      accessibilityLabel="Add courses in profile"
                    >
                      <Text style={styles.promptActionText}>
                        Manage Courses in Profile →
                      </Text>
                    </Pressable>
                  ) : null}
                </View>
              )}
            </View>

            {/* 4. MY INTERESTS ROOMS (Strictly filtered to user's selected Interests) */}
            <View style={styles.sectionBlock}>
              <View
                style={[
                  styles.sectionHeaderRow,
                  { width: sectionContentWidth },
                ]}
              >
                <Text style={styles.sectionEyebrow}>MY INTERESTS</Text>
              </View>

              {userInterestRooms.length > 0 ? (
                <View
                  style={[
                    styles.cardListStack,
                    isDesktopWeb &&
                    userInterestRooms.length > 1 && [
                      styles.cardGridDesktop,
                      { width: sectionContentWidth },
                    ],
                  ]}
                >
                  {userInterestRooms.map((interestRoom) =>
                    renderHorizontalRoomCard(interestRoom, {
                      subtitle: 'Interest hangout & study room',
                      liveUnit: 'live',
                      cardWidth:
                        isDesktopWeb && userInterestRooms.length > 1
                          ? twoColCardWidth
                          : sectionContentWidth,
                    })
                  )}
                </View>
              ) : (
                <View
                  style={[styles.promptCard, { width: sectionContentWidth }]}
                >
                  <Text style={styles.promptTitle}>No Interests Added Yet</Text>
                  <Text style={styles.promptText}>
                    Add your interests in Manage Profile to study with
                    like-minded peers.
                  </Text>
                  {onOpenManageProfile ? (
                    <Pressable
                      style={[styles.promptActionBtn, webPointerStyle]}
                      onPress={onOpenManageProfile}
                      accessibilityRole="button"
                      accessibilityLabel="Add interests in profile"
                    >
                      <Text style={styles.promptActionText}>
                        Manage Interests in Profile →
                      </Text>
                    </Pressable>
                  ) : null}
                </View>
              )}
            </View>
          </Animated.View>
        </Animated.ScrollView>

        {/* Sticky Translucent Blurred Header positioned over scrolling cards */}
        <FrostedScrollHeader
          scrollY={scrollY}
          onLayout={handleHeaderLayout}
          contentStyle={styles.headerBlock}
        >
          <Text style={styles.brandEyebrow}>PERSONALIZED LIVE STUDY ROOMS</Text>
          <Text style={styles.headerTitle}>Studyble</Text>
        </FrostedScrollHeader>

        {/* Draggable Transparent Pomodoro Alarm Clock Mascot (1x Tap: Open Settings) */}
        <DraggablePomodoroClock
          size={104}
          zIndex={50}
          initialCorner="bottom-left"
          containerBounds={stageBounds}
          isRunning={isRunning}
          isAlarmRinging={isAlarmRinging}
          onPress={() => setClockSettingsOpen(true)}
        />
      </View>

      <RoomPreviewSheet
        preview={previewRoom}
        onClose={() => setPreviewRoom(null)}
        onJoinRoom={onEnterLiveRoom}
      />

      <PomodoroDurationModal
        visible={clockSettingsOpen}
        focusMinutes={focusMinutes}
        secondsLeft={secondsLeft}
        isRunning={isRunning}
        isAlarmFinished={isAlarmFinished}
        onSetFocusMinutes={onSetFocusMinutes}
        onSetFocusDurationSeconds={onSetFocusDurationSeconds}
        onToggleTimer={onToggleTimer}
        onResetTimer={onResetTimer}
        onClose={() => setClockSettingsOpen(false)}
      />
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
  scrollContent: {
    flexGrow: 1,
    alignItems: 'center',
    paddingBottom: 120,
  },
  headerBlock: {
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 10,
    gap: 2,
  },
  brandEyebrow: {
    fontSize: 10,
    fontFamily: FONTS.extraBold,
    letterSpacing: 1.2,
    color: COLORS.maroon,
    backgroundColor: COLORS.babyPink,
    borderWidth: 1,
    borderColor: COLORS.babyPinkBorder,
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 999,
    overflow: 'hidden',
    textAlign: 'center',
    marginBottom: 4,
  },
  headerTitle: {
    fontSize: 28,
    fontFamily: FONTS.extraBold,
    color: COLORS.maroon,
    textAlign: 'center',
  },
  sectionsContainer: {
    width: '100%',
    alignItems: 'center',
    gap: 20,
  },
  sectionBlock: {
    width: '100%',
    alignItems: 'center',
    gap: 10,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-start',
    paddingHorizontal: 4,
  },
  sectionEyebrow: {
    fontSize: 11,
    fontFamily: FONTS.extraBold,
    letterSpacing: 0.9,
    color: COLORS.maroon,
  },
  cardListStack: {
    alignItems: 'center',
    gap: 14,
  },
  cardGridDesktop: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'stretch',
    justifyContent: 'flex-start',
    gap: 14,
  },
  cardOuterWrap: {
    position: 'relative',
  },
  horizontalCard: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 24,
    borderWidth: 1.5,
    paddingVertical: 12,
    paddingLeft: 12,
    paddingRight: 54,
    gap: 13,
    overflow: 'hidden',
    shadowColor: '#2A0B12',
    shadowOpacity: 0.09,
    shadowRadius: 11,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3,
  },
  roomCardPressed: {
    opacity: 0.9,
    transform: [{ scale: 0.985 }],
  },
  decorLayer: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    overflow: 'hidden',
    zIndex: 0,
  },
  decorShape: {
    position: 'absolute',
  },
  iconTile: {
    width: 88,
    height: 88,
    borderRadius: 20,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 1,
  },
  cardCenterColumn: {
    flex: 1,
    justifyContent: 'center',
    gap: 3,
    zIndex: 1,
  },
  myMajorBadge: {
    alignSelf: 'flex-start',
    backgroundColor: '#F5DF7A',
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 2,
    marginBottom: 1,
  },
  myMajorBadgeText: {
    fontSize: 9.5,
    fontFamily: FONTS.extraBold,
    color: '#5A1120',
    letterSpacing: 0.3,
  },
  cardTitle: {
    fontSize: 16,
    fontFamily: FONTS.extraBold,
    lineHeight: 20,
  },
  cardSubtitle: {
    fontSize: 11.5,
    fontFamily: FONTS.medium,
  },
  cardMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 5,
  },
  avatarStack: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  miniAvatarCircle: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  miniAvatarOverlap: {
    marginLeft: -8,
  },
  miniAvatarEmoji: {
    fontSize: 12,
  },
  livePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  liveDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  livePillText: {
    fontSize: 10.5,
    fontFamily: FONTS.bold,
  },
  arrowCutoutCollar: {
    position: 'absolute',
    right: -4,
    bottom: -4,
    width: 56,
    height: 56,
    borderRadius: 999,
    backgroundColor: COLORS.cream,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 2,
  },
  arrowBadge: {
    width: 44,
    height: 44,
    borderRadius: 999,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#2A0B12',
    shadowOpacity: 0.08,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 1 },
    elevation: 1,
  },
  arrowBadgePressed: {
    transform: [{ scale: 0.92 }],
    opacity: 0.9,
  },
  diagonalArrowIcon: {
    transform: [{ rotate: '45deg' }],
  },
  promptCard: {
    borderRadius: 22,
    backgroundColor: COLORS.babyPinkSoft,
    borderWidth: 1,
    borderColor: COLORS.babyPinkBorder,
    paddingHorizontal: 16,
    paddingVertical: 16,
    alignItems: 'center',
    gap: 6,
  },
  promptTitle: {
    fontSize: 14,
    fontFamily: FONTS.extraBold,
    color: COLORS.maroon,
    textAlign: 'center',
  },
  promptText: {
    fontSize: 11.5,
    fontFamily: FONTS.medium,
    color: COLORS.textMuted,
    textAlign: 'center',
    lineHeight: 16,
  },
  promptActionBtn: {
    backgroundColor: COLORS.butterYellow,
    borderWidth: 1,
    borderColor: COLORS.butterYellowBorder,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 7,
    marginTop: 2,
  },
  promptActionText: {
    fontSize: 11.5,
    fontFamily: FONTS.extraBold,
    color: COLORS.maroon,
  },
});
