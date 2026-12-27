import { useCallback, useRef } from 'react';
import { Animated, Easing } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';

/**
 * Smooth fade & subtle slide-up entrance animation (opacity 0 -> 1, translateY 14 -> 0)
 * triggered cleanly whenever a main tab screen gains focus.
 */
export function useTabFocusEntrance(durationMs = 280, offsetY = 14) {
  const opacity = useRef(new Animated.Value(0)).current;
  const translateY = useRef(new Animated.Value(offsetY)).current;

  useFocusEffect(
    useCallback(() => {
      opacity.setValue(0);
      translateY.setValue(offsetY);

      const anim = Animated.parallel([
        Animated.timing(opacity, {
          toValue: 1,
          duration: durationMs,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(translateY, {
          toValue: 0,
          duration: durationMs,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
      ]);
      anim.start();

      return () => {
        anim.stop();
      };
    }, [opacity, translateY, durationMs, offsetY])
  );

  return {
    opacity,
    transform: [{ translateY }],
  };
}
