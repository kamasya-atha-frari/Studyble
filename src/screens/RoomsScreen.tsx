import React, { useEffect, useMemo, useState } from 'react';
import {
  Image,
  LayoutChangeEvent,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { useIsFocused } from '@react-navigation/native';
import {
  ContainerBounds,
  DraggablePomodoroClock,
} from '../components/DraggablePomodoroClock';
import { PomodoroDurationModal } from '../components/PomodoroDurationModal';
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
import { RoomCategory, StudyProfileState, StudyRoom } from '../types/studyble';
import { getDisplayedParticipantCount } from '../utils/ambientBots';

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

interface RoomCoverTheme {
  uri: string;
  fallbackBg: string;
}

interface CoverPresetOption {
  id: string;
  label: string;
  uri: string;
  fallbackBg: string;
}

const INTEREST_COVER_PRESETS: ReadonlyArray<CoverPresetOption> = [
  {
    id: 'art',
    label: 'Art',
    uri: 'https://images.unsplash.com/photo-1513364776144-60967b0f800f?auto=format&fit=crop&w=700&q=80',
    fallbackBg: '#EEDFD5',
  },
  {
    id: 'food',
    label: 'Food & Drink',
    uri: 'https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?auto=format&fit=crop&w=700&q=80',
    fallbackBg: '#EFE6D8',
  },
  {
    id: 'sports',
    label: 'Sports & Gym',
    uri: 'https://images.unsplash.com/photo-1517836357463-d25dfeac3438?auto=format&fit=crop&w=700&q=80',
    fallbackBg: '#D8E3EC',
  },
  {
    id: 'social',
    label: 'Social Impact',
    uri: 'https://images.unsplash.com/photo-1529156069898-49953e39b3ac?auto=format&fit=crop&w=700&q=80',
    fallbackBg: '#DCE8E5',
  },
  {
    id: 'reading',
    label: 'Books',
    uri: 'https://images.unsplash.com/photo-1513475382585-d06e58bcb0e0?auto=format&fit=crop&w=700&q=80',
    fallbackBg: '#F4E4DC',
  },
  {
    id: 'music',
    label: 'Music',
    uri: 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?auto=format&fit=crop&w=700&q=80',
    fallbackBg: '#E3DFEC',
  },
];

const ROOM_COVER_BY_ID: Record<string, RoomCoverTheme> = {
  general: {
    uri: 'https://images.unsplash.com/photo-1456513080510-7bf3a84b82f8?auto=format&fit=crop&w=700&q=80',
    fallbackBg: '#EFE6D8',
  },
};

const ROOM_COVER_BY_CATEGORY: Record<RoomCategory, RoomCoverTheme> = {
  Course: {
    uri: 'https://images.unsplash.com/photo-1517694712202-14dd9538aa97?auto=format&fit=crop&w=700&q=80',
    fallbackBg: '#DCE8E5',
  },
  General: {
    uri: 'https://images.unsplash.com/photo-1456513080510-7bf3a84b82f8?auto=format&fit=crop&w=700&q=80',
    fallbackBg: '#EFE6D8',
  },
  Interest: {
    uri: INTEREST_COVER_PRESETS[4].uri,
    fallbackBg: INTEREST_COVER_PRESETS[4].fallbackBg,
  },
};

function getRoomCover(room: StudyRoom): RoomCoverTheme {
  if (room.coverImageUrl) {
    const presetMatch = INTEREST_COVER_PRESETS.find(
      (p) => p.uri === room.coverImageUrl
    );
    return {
      uri: room.coverImageUrl,
      fallbackBg: presetMatch?.fallbackBg ?? '#E8E3D9',
    };
  }
  return ROOM_COVER_BY_ID[room.id] ?? ROOM_COVER_BY_CATEGORY[room.category];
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
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();
  const isFocused = useIsFocused();
  const [failedCoverIds, setFailedCoverIds] = useState<Record<string, boolean>>({});
  const [liveCountBySharedId, setLiveCountBySharedId] = useState<
    Record<string, number>
  >({});
  const [clockSettingsOpen, setClockSettingsOpen] = useState<boolean>(false);
  const [stageBounds, setStageBounds] = useState<ContainerBounds>({
    width: windowWidth,
    height: Math.max(320, windowHeight - 140),
  });

  const isAlarmRinging = isAlarmFinished || secondsLeft === 0;
  const firebaseEnabled = isFirebaseConfigured();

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

  const getRoomLiveCount = (room: StudyRoom): number => {
    const sharedId = getSharedRoomId(room);
    const realCount = firebaseEnabled
      ? liveCountBySharedId[sharedId] ?? 0
      : room.activeStudents;
    return getDisplayedParticipantCount(realCount);
  };

  const featuredCardWidth = Math.min(414, Math.max(280, stageBounds.width - 32));
  const cardWidth = Math.max(
    134,
    Math.min(200, Math.floor((featuredCardWidth - 14) / 2))
  );

  const renderGridRoomCard = (item: StudyRoom) => {
    const cover = getRoomCover(item);
    const coverFailed = Boolean(failedCoverIds[item.id]);
    const liveCount = getRoomLiveCount(item);
    return (
      <Pressable
        key={item.id}
        style={({ pressed }) => [
          styles.roomCard,
          { width: cardWidth },
          pressed && styles.roomCardPressed,
        ]}
        onPress={() => onEnterLiveRoom(item.id)}
        accessibilityRole="button"
        accessibilityLabel={`Enter ${item.title}, ${liveCount} active`}
      >
        <View style={[styles.coverWrap, { backgroundColor: cover.fallbackBg }]}>
          {!coverFailed ? (
            <Image
              source={{ uri: cover.uri }}
              style={styles.coverImage}
              resizeMode="cover"
              onError={() =>
                setFailedCoverIds((prev) => ({
                  ...prev,
                  [item.id]: true,
                }))
              }
            />
          ) : null}
          <View
            style={[
              styles.liveCountBadge,
              liveCount > 0 && styles.liveCountBadgeActive,
            ]}
          >
            <View
              style={[styles.liveDot, liveCount > 0 && styles.liveDotActive]}
            />
            <Text
              style={[
                styles.liveCountBadgeText,
                liveCount > 0 && styles.liveCountBadgeTextActive,
              ]}
            >
              {liveCount} live
            </Text>
          </View>
        </View>
        <View style={styles.roomCardBody}>
          <Text style={styles.roomTitle} numberOfLines={2}>
            {item.title}
          </Text>
          <Text
            style={[
              styles.roomLiveSubtitle,
              liveCount > 0 && styles.roomLiveSubtitleActive,
            ]}
            numberOfLines={1}
          >
            {liveCount > 0
              ? `${liveCount} ${liveCount === 1 ? 'person' : 'people'} studying`
              : 'Open · Tap to join'}
          </Text>
        </View>
      </Pressable>
    );
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.flex} onLayout={handleStageLayout}>
        <ScrollView
          style={styles.flex}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          {/* Centered Studyble Header */}
          <View style={styles.headerBlock}>
            <Text style={styles.brandEyebrow}>PERSONALIZED LIVE STUDY ROOMS</Text>
            <Text style={styles.headerTitle}>Studyble</Text>
          </View>

          <View style={styles.sectionsContainer}>
            {/* 1. GENERAL ROOM (Always visible to everyone) */}
            {generalOpenRoom ? (
              <View style={styles.sectionBlock}>
                <View style={[styles.sectionHeaderRow, { width: featuredCardWidth }]}>
                  <Text style={styles.sectionEyebrow}>OPEN STUDY ROOM</Text>
                </View>
                {(() => {
                  const cover = getRoomCover(generalOpenRoom);
                  const coverFailed = Boolean(failedCoverIds[generalOpenRoom.id]);
                  const liveCount = getRoomLiveCount(generalOpenRoom);
                  return (
                    <Pressable
                      style={({ pressed }) => [
                        styles.featuredCard,
                        { width: featuredCardWidth },
                        pressed && styles.roomCardPressed,
                      ]}
                      onPress={() => onEnterLiveRoom(generalOpenRoom.id)}
                      accessibilityRole="button"
                      accessibilityLabel={`Enter ${generalOpenRoom.title}, ${liveCount} active`}
                    >
                      <View
                        style={[
                          styles.featuredCoverWrap,
                          { backgroundColor: cover.fallbackBg },
                        ]}
                      >
                        {!coverFailed ? (
                          <Image
                            source={{ uri: cover.uri }}
                            style={styles.coverImage}
                            resizeMode="cover"
                            onError={() =>
                              setFailedCoverIds((prev) => ({
                                ...prev,
                                [generalOpenRoom.id]: true,
                              }))
                            }
                          />
                        ) : null}
                        <View
                          style={[
                            styles.liveCountBadge,
                            liveCount > 0 && styles.liveCountBadgeActive,
                          ]}
                        >
                          <View
                            style={[
                              styles.liveDot,
                              liveCount > 0 && styles.liveDotActive,
                            ]}
                          />
                          <Text
                            style={[
                              styles.liveCountBadgeText,
                              liveCount > 0 && styles.liveCountBadgeTextActive,
                            ]}
                          >
                            {liveCount === 1
                              ? '1 studying'
                              : `${liveCount} studying`}
                          </Text>
                        </View>
                      </View>
                      <View style={styles.featuredCardBody}>
                        <View style={styles.featuredCardTextWrap}>
                          <Text style={styles.featuredCardTitle} numberOfLines={1}>
                            {generalOpenRoom.title}
                          </Text>
                          <Text
                            style={styles.featuredCardSubtitle}
                            numberOfLines={1}
                          >
                            Open to everyone · Join live co-studying
                          </Text>
                        </View>
                        <View style={styles.enterPill}>
                          <Text style={styles.enterPillText}>Join →</Text>
                        </View>
                      </View>
                    </Pressable>
                  );
                })()}
              </View>
            ) : null}

            {/* 2. MY MAJOR ROOM (Strictly filtered to user's selected Major) */}
            <View style={styles.sectionBlock}>
              <View style={[styles.sectionHeaderRow, { width: featuredCardWidth }]}>
                <Text style={styles.sectionEyebrow}>YOUR MAJOR ROOM</Text>
              </View>

              {userMajorRoom ? (
                (() => {
                  const cover = getRoomCover(userMajorRoom);
                  const coverFailed = Boolean(failedCoverIds[userMajorRoom.id]);
                  const liveCount = getRoomLiveCount(userMajorRoom);
                  return (
                    <Pressable
                      style={({ pressed }) => [
                        styles.featuredCard,
                        styles.majorFeaturedCard,
                        { width: featuredCardWidth },
                        pressed && styles.roomCardPressed,
                      ]}
                      onPress={() => onEnterLiveRoom(userMajorRoom.id)}
                      accessibilityRole="button"
                      accessibilityLabel={`Enter ${userMajorRoom.title} Major Room, ${liveCount} active`}
                    >
                      <View
                        style={[
                          styles.featuredCoverWrap,
                          { backgroundColor: cover.fallbackBg },
                        ]}
                      >
                        {!coverFailed ? (
                          <Image
                            source={{ uri: cover.uri }}
                            style={styles.coverImage}
                            resizeMode="cover"
                            onError={() =>
                              setFailedCoverIds((prev) => ({
                                ...prev,
                                [userMajorRoom.id]: true,
                              }))
                            }
                          />
                        ) : null}
                        <View style={styles.myMajorBadge}>
                          <Text style={styles.myMajorBadgeText}>My Major</Text>
                        </View>
                        <View
                          style={[
                            styles.liveCountBadge,
                            liveCount > 0 && styles.liveCountBadgeActive,
                          ]}
                        >
                          <View
                            style={[
                              styles.liveDot,
                              liveCount > 0 && styles.liveDotActive,
                            ]}
                          />
                          <Text
                            style={[
                              styles.liveCountBadgeText,
                              liveCount > 0 && styles.liveCountBadgeTextActive,
                            ]}
                          >
                            {liveCount === 1
                              ? '1 studying'
                              : `${liveCount} studying`}
                          </Text>
                        </View>
                      </View>
                      <View style={styles.featuredCardBody}>
                        <View style={styles.featuredCardTextWrap}>
                          <Text style={styles.featuredCardTitle} numberOfLines={2}>
                            {userMajorRoom.title}
                          </Text>
                          <Text
                            style={styles.featuredCardSubtitle}
                            numberOfLines={1}
                          >
                            Study live with peers in your major
                          </Text>
                        </View>
                        <View style={styles.enterPill}>
                          <Text style={styles.enterPillText}>Join →</Text>
                        </View>
                      </View>
                    </Pressable>
                  );
                })()
              ) : (
                <View
                  style={[styles.promptCard, { width: featuredCardWidth }]}
                >
                  <Text style={styles.promptTitle}>No Major Selected Yet</Text>
                  <Text style={styles.promptText}>
                    Pick your major in Profile to unlock your dedicated live
                    Major room.
                  </Text>
                  {onOpenManageProfile ? (
                    <Pressable
                      style={styles.promptActionBtn}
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
              <View style={[styles.sectionHeaderRow, { width: featuredCardWidth }]}>
                <Text style={styles.sectionEyebrow}>MY COURSES</Text>
              </View>

              {userCourseRooms.length > 0 ? (
                <View style={[styles.roomsGrid, { width: featuredCardWidth }]}>
                  {userCourseRooms.map(renderGridRoomCard)}
                </View>
              ) : (
                <View
                  style={[styles.promptCard, { width: featuredCardWidth }]}
                >
                  <Text style={styles.promptTitle}>No Courses Added Yet</Text>
                  <Text style={styles.promptText}>
                    Add your courses in Manage Profile to automatically meet
                    peers studying the exact same classes.
                  </Text>
                  {onOpenManageProfile ? (
                    <Pressable
                      style={styles.promptActionBtn}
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
              <View style={[styles.sectionHeaderRow, { width: featuredCardWidth }]}>
                <Text style={styles.sectionEyebrow}>MY INTERESTS</Text>
              </View>

              {userInterestRooms.length > 0 ? (
                <View style={[styles.roomsGrid, { width: featuredCardWidth }]}>
                  {userInterestRooms.map(renderGridRoomCard)}
                </View>
              ) : (
                <View
                  style={[styles.promptCard, { width: featuredCardWidth }]}
                >
                  <Text style={styles.promptTitle}>No Interests Added Yet</Text>
                  <Text style={styles.promptText}>
                    Add your interests in Manage Profile to study with
                    like-minded peers.
                  </Text>
                  {onOpenManageProfile ? (
                    <Pressable
                      style={styles.promptActionBtn}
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
          </View>
        </ScrollView>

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
    paddingTop: 18,
    paddingBottom: 120,
  },
  headerBlock: {
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
    marginBottom: 18,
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
    gap: 22,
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
    paddingHorizontal: 2,
  },
  sectionEyebrow: {
    fontSize: 11,
    fontFamily: FONTS.extraBold,
    letterSpacing: 0.9,
    color: COLORS.maroon,
  },
  featuredCard: {
    borderRadius: 20,
    backgroundColor: COLORS.surface,
    borderWidth: 1.5,
    borderColor: COLORS.maroon,
    overflow: 'hidden',
    shadowColor: '#0F172A',
    shadowOpacity: 0.1,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 5 },
    elevation: 4,
  },
  majorFeaturedCard: {
    borderColor: COLORS.babyPinkBorder,
  },
  featuredCoverWrap: {
    width: '100%',
    height: 112,
  },
  featuredCardBody: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 12,
    gap: 10,
  },
  featuredCardTextWrap: {
    flex: 1,
    gap: 2,
  },
  featuredCardTitle: {
    fontSize: 16,
    fontFamily: FONTS.extraBold,
    color: COLORS.maroon,
  },
  featuredCardSubtitle: {
    fontSize: 11.5,
    fontFamily: FONTS.medium,
    color: COLORS.textMuted,
  },
  enterPill: {
    backgroundColor: COLORS.butterYellow,
    borderWidth: 1,
    borderColor: COLORS.butterYellowBorder,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 7,
  },
  enterPillText: {
    fontSize: 12,
    fontFamily: FONTS.extraBold,
    color: COLORS.maroon,
  },
  roomsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'stretch',
    rowGap: 14,
  },
  roomCard: {
    borderRadius: 18,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    overflow: 'hidden',
    shadowColor: '#0F172A',
    shadowOpacity: 0.08,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3,
  },
  roomCardPressed: {
    opacity: 0.92,
    transform: [{ scale: 0.985 }],
  },
  coverWrap: {
    width: '100%',
    height: 104,
  },
  coverImage: {
    width: '100%',
    height: '100%',
  },
  liveCountBadge: {
    position: 'absolute',
    right: 8,
    top: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(20, 24, 34, 0.72)',
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 3.5,
  },
  liveCountBadgeActive: {
    backgroundColor: COLORS.butterYellow,
    borderWidth: 1,
    borderColor: COLORS.butterYellowBorder,
  },
  liveDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#CBD5E1',
  },
  liveDotActive: {
    backgroundColor: COLORS.maroon,
  },
  liveCountBadgeText: {
    fontSize: 10,
    fontFamily: FONTS.bold,
    color: '#FFFFFF',
  },
  liveCountBadgeTextActive: {
    color: COLORS.maroon,
  },
  myMajorBadge: {
    position: 'absolute',
    left: 8,
    top: 8,
    backgroundColor: COLORS.maroon,
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 3.5,
  },
  myMajorBadgeText: {
    fontSize: 9.5,
    fontFamily: FONTS.extraBold,
    color: COLORS.butterYellow,
  },
  roomCardBody: {
    paddingHorizontal: 10,
    paddingVertical: 11,
    minHeight: 64,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
  },
  roomTitle: {
    fontSize: 13.5,
    fontFamily: FONTS.extraBold,
    color: COLORS.navy,
    lineHeight: 18,
    textAlign: 'center',
  },
  roomLiveSubtitle: {
    fontSize: 10.5,
    fontFamily: FONTS.medium,
    color: COLORS.textMuted,
    textAlign: 'center',
  },
  roomLiveSubtitleActive: {
    fontFamily: FONTS.bold,
    color: COLORS.maroon,
  },
  promptCard: {
    borderRadius: 18,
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
