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
        backgroundColor: 'rgba(255, 253, 247, 0.58)',
        backgroundImage:
          'linear-gradient(to bottom, rgba(255, 253, 247, 0.85) 0%, rgba(255, 253, 247, 0.50) 100%)',
        backdropFilter: 'blur(18px) saturate(140%)',
        WebkitBackdropFilter: 'blur(18px) saturate(140%)',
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
 * Sticky absolute-positioned top header that starts transparent over Warm Cream at scrollY = 0
 * and smoothly fades in a visibly translucent frosted blur backdrop as cards scroll underneath it.
 */
export function FrostedScrollHeader({
  scrollY,
  children,
  style,
  contentStyle,
  onLayout,
}: FrostedScrollHeaderProps) {
  const blurOpacity = scrollY.interpolate({
    inputRange: [8, 44],
    outputRange: [0, 1],
    extrapolate: 'clamp',
  });

  return (
    <View style={[styles.stickyRoot, style]} onLayout={onLayout}>
      {/* Smoothly fading frosted translucent layer behind header content */}
      <Animated.View
        pointerEvents="none"
        style={[styles.blurLayerWrap, { opacity: blurOpacity }]}
      >
        {Platform.OS === 'web' ? (
          <View style={[styles.webFrostedFill, WEB_FROSTED_STYLE]} />
        ) : (
          <>
            <BlurView
              intensity={50}
              tint="light"
              blurMethod="dimezisBlurViewSdk31Plus"
              style={StyleSheet.absoluteFill}
            />
            <View style={styles.nativeCreamVeil} />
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
  },
  nativeCreamVeil: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(255, 253, 247, 0.28)',
  },
  bottomHairline: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: 1,
    backgroundColor: 'rgba(90, 17, 32, 0.12)',
  },
  contentWrap: {
    width: '100%',
    zIndex: 1,
  },
});
