import React from 'react';
import {
  Animated,
  LayoutChangeEvent,
  Platform,
  StyleProp,
  StyleSheet,
  View,
  ViewStyle,
} from 'react-native';
import { BlurView } from 'expo-blur';

const WEB_FROSTED_STYLE: ViewStyle | undefined =
  Platform.OS === 'web'
    ? ({
        backdropFilter: 'blur(14px)',
        WebkitBackdropFilter: 'blur(14px)',
      } as unknown as ViewStyle)
    : undefined;

interface FrostedScrollHeaderProps {
  scrollY: Animated.Value;
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  contentStyle?: StyleProp<ViewStyle>;
  onLayout?: (event: LayoutChangeEvent) => void;
}

/**
 * Sticky top header that sits transparently on Warm Cream at scrollY = 0
 * and smoothly fades in a frosted cream blur + subtle bottom hairline border on scroll.
 */
export function FrostedScrollHeader({
  scrollY,
  children,
  style,
  contentStyle,
  onLayout,
}: FrostedScrollHeaderProps) {
  const blurOpacity = scrollY.interpolate({
    inputRange: [4, 42],
    outputRange: [0, 1],
    extrapolate: 'clamp',
  });

  return (
    <View style={[styles.stickyRoot, style]} onLayout={onLayout}>
      {/* Smoothly fading frosted blur layer behind header content */}
      <Animated.View
        pointerEvents="none"
        style={[styles.blurLayerWrap, { opacity: blurOpacity }]}
      >
        {Platform.OS === 'web' ? (
          <View style={[styles.webFrostedFill, WEB_FROSTED_STYLE]} />
        ) : (
          <>
            <BlurView
              intensity={46}
              tint="light"
              style={StyleSheet.absoluteFill}
            />
            <View style={styles.nativeCreamTint} />
          </>
        )}
        <View style={styles.bottomHairline} />
      </Animated.View>

      <View style={[styles.contentWrap, contentStyle]}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  stickyRoot: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 25,
    elevation: 8,
  },
  blurLayerWrap: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    overflow: 'hidden',
  },
  webFrostedFill: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(255, 253, 247, 0.78)',
  },
  nativeCreamTint: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(255, 253, 247, 0.68)',
  },
  bottomHairline: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: 1,
    backgroundColor: 'rgba(90, 17, 32, 0.11)',
  },
  contentWrap: {
    width: '100%',
    zIndex: 1,
  },
});
