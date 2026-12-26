import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  LayoutChangeEvent,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import type { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { COLORS, FONTS } from '../theme/tokens';
import {
  TAB_BAR_MAX_WIDTH,
  useResponsiveLayout,
  webPointerStyle,
} from '../utils/responsive';

type IoniconName = React.ComponentProps<typeof Ionicons>['name'];

const TAB_ICONS: Record<string, { active: IoniconName; inactive: IoniconName }> = {
  RoomsTab: { active: 'book', inactive: 'book-outline' },
  QnATab: { active: 'chatbubbles', inactive: 'chatbubbles-outline' },
  ProfileTab: { active: 'person', inactive: 'person-outline' },
};

const CIRCLE_SIZE = 42;
const INNER_HALO_SIZE = 50;
const OUTER_HALO_SIZE = 58;
const ICON_ROW_HEIGHT = 44;

export function SlidingTabBar({
  state,
  descriptors,
  navigation,
}: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  const { isDesktopWeb } = useResponsiveLayout();
  const [barWidth, setBarWidth] = useState<number>(0);

  const translateX = useRef(new Animated.Value(0)).current;
  const circleScale = useRef(new Animated.Value(1)).current;
  const hasInitializedPositionRef = useRef<boolean>(false);

  const focusedRoute = state.routes[state.index];
  const focusedOptions = descriptors[focusedRoute.key]?.options;
  const flattenedTabBarStyle = StyleSheet.flatten(focusedOptions?.tabBarStyle);
  const isHidden = flattenedTabBarStyle?.display === 'none';

  const tabCount = Math.max(1, state.routes.length);
  const slotWidth = barWidth > 0 ? barWidth / tabCount : 0;

  useEffect(() => {
    if (slotWidth <= 0) return;
    const targetX = state.index * slotWidth;

    if (!hasInitializedPositionRef.current) {
      hasInitializedPositionRef.current = true;
      translateX.setValue(targetX);
      return;
    }

    Animated.parallel([
      Animated.spring(translateX, {
        toValue: targetX,
        damping: 18,
        stiffness: 190,
        mass: 0.82,
        useNativeDriver: true,
      }),
      Animated.sequence([
        Animated.timing(circleScale, {
          toValue: 0.9,
          duration: 85,
          useNativeDriver: true,
        }),
        Animated.spring(circleScale, {
          toValue: 1,
          friction: 5,
          tension: 160,
          useNativeDriver: true,
        }),
      ]),
    ]).start();
  }, [state.index, slotWidth, translateX, circleScale]);

  if (isHidden) {
    return null;
  }

  const handleBarLayout = (event: LayoutChangeEvent) => {
    const nextWidth = event.nativeEvent.layout.width;
    if (nextWidth > 0 && nextWidth !== barWidth) {
      setBarWidth(nextWidth);
    }
  };

  return (
    <View
      style={[
        styles.outerContainer,
        { paddingBottom: Math.max(insets.bottom, 10) },
      ]}
    >
      <View
        style={[styles.pillBar, isDesktopWeb && styles.pillBarDesktop]}
        onLayout={handleBarLayout}
      >
        {/* Animated Sliding Circular Active Indicator + Warm Layered Halo */}
        {slotWidth > 0 ? (
          <Animated.View
            pointerEvents="none"
            style={[
              styles.indicatorTrackSlot,
              {
                width: slotWidth,
                transform: [{ translateX }],
              },
            ]}
          >
            <Animated.View
              style={[
                styles.haloCenterWrap,
                { transform: [{ scale: circleScale }] },
              ]}
            >
              <View style={styles.outerGlowHalo} />
              <View style={styles.innerGlowHalo} />
              <View style={styles.activeCircle} />
            </Animated.View>
          </Animated.View>
        ) : null}

        {/* Interactive Tab Slots */}
        {state.routes.map((route, index) => {
          const { options } = descriptors[route.key];
          const label =
            typeof options.tabBarLabel === 'string'
              ? options.tabBarLabel
              : options.title ?? route.name;

          const isFocused = state.index === index;
          const iconPair = TAB_ICONS[route.name] ?? {
            active: 'ellipse',
            inactive: 'ellipse-outline',
          };

          const handlePress = () => {
            const event = navigation.emit({
              type: 'tabPress',
              target: route.key,
              canPreventDefault: true,
            });

            if (!isFocused && !event.defaultPrevented) {
              navigation.navigate(route.name, route.params);
            }
          };

          const handleLongPress = () => {
            navigation.emit({
              type: 'tabLongPress',
              target: route.key,
            });
          };

          return (
            <Pressable
              key={route.key}
              style={[styles.tabSlot, webPointerStyle]}
              onPress={handlePress}
              onLongPress={handleLongPress}
              accessibilityRole="tab"
              accessibilityState={isFocused ? { selected: true } : {}}
              accessibilityLabel={options.tabBarAccessibilityLabel ?? label}
              testID={options.tabBarButtonTestID}
            >
              <View style={styles.iconSlot}>
                <Ionicons
                  name={isFocused ? iconPair.active : iconPair.inactive}
                  size={isFocused ? 22 : 21}
                  color={isFocused ? COLORS.maroon : COLORS.babyPink}
                />
              </View>
              <Text
                style={[
                  styles.tabLabel,
                  isFocused && styles.tabLabelActive,
                ]}
                numberOfLines={1}
              >
                {label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  outerContainer: {
    backgroundColor: COLORS.cream,
    paddingHorizontal: 16,
    paddingTop: 6,
  },
  pillBar: {
    flexDirection: 'row',
    alignItems: 'center',
    width: '100%',
    backgroundColor: COLORS.maroon,
    borderRadius: 34,
    borderWidth: 1,
    borderColor: COLORS.maroonSoft,
    paddingVertical: 7,
    position: 'relative',
    shadowColor: COLORS.maroon,
    shadowOpacity: 0.24,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 8,
  },
  pillBarDesktop: {
    maxWidth: TAB_BAR_MAX_WIDTH,
    alignSelf: 'center',
  },
  indicatorTrackSlot: {
    position: 'absolute',
    top: 7,
    left: 0,
    height: ICON_ROW_HEIGHT,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 0,
  },
  haloCenterWrap: {
    width: OUTER_HALO_SIZE,
    height: OUTER_HALO_SIZE,
    alignItems: 'center',
    justifyContent: 'center',
  },
  outerGlowHalo: {
    position: 'absolute',
    width: OUTER_HALO_SIZE,
    height: OUTER_HALO_SIZE,
    borderRadius: OUTER_HALO_SIZE / 2,
    backgroundColor: 'rgba(246, 201, 211, 0.16)',
  },
  innerGlowHalo: {
    position: 'absolute',
    width: INNER_HALO_SIZE,
    height: INNER_HALO_SIZE,
    borderRadius: INNER_HALO_SIZE / 2,
    backgroundColor: 'rgba(245, 223, 122, 0.28)',
  },
  activeCircle: {
    width: CIRCLE_SIZE,
    height: CIRCLE_SIZE,
    borderRadius: CIRCLE_SIZE / 2,
    backgroundColor: COLORS.butterYellow,
    borderWidth: 1.5,
    borderColor: '#FFF5BE',
    shadowColor: COLORS.butterYellow,
    shadowOpacity: 0.65,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 0 },
    elevation: 4,
  },
  tabSlot: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    zIndex: 1,
  },
  iconSlot: {
    height: ICON_ROW_HEIGHT,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabLabel: {
    fontSize: 10.5,
    fontFamily: FONTS.semiBold,
    color: COLORS.babyPink,
    textAlign: 'center',
  },
  tabLabelActive: {
    fontFamily: FONTS.extraBold,
    color: COLORS.butterYellow,
  },
});
