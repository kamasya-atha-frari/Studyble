import React, { useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet, Text, View } from 'react-native';
import { FONTS } from '../theme/tokens';

const MASCOT_IMAGE = require('../../assets/pomodoro-alarm.png');

interface AnimatedSplashOverlayProps {
  /** Keep the splash visible while app data/fonts finish loading. */
  isReady: boolean;
  /** Called once the exit fade animation finishes so the overlay can unmount. */
  onFinish: () => void;
}

export function AnimatedSplashOverlay({
  isReady,
  onFinish,
}: AnimatedSplashOverlayProps) {
  const containerOpacity = useRef(new Animated.Value(1)).current;
  const mascotScale = useRef(new Animated.Value(0.45)).current;
  const mascotTranslateY = useRef(new Animated.Value(28)).current;
  const mascotRotate = useRef(new Animated.Value(-8)).current;
  const wordmarkOpacity = useRef(new Animated.Value(0)).current;
  const wordmarkTranslateY = useRef(new Animated.Value(14)).current;
  const haloScale = useRef(new Animated.Value(0.6)).current;
  const haloOpacity = useRef(new Animated.Value(0)).current;

  const entranceDoneRef = useRef(false);
  const readyRef = useRef(isReady);
  const exitedRef = useRef(false);
  const onFinishRef = useRef(onFinish);

  useEffect(() => {
    onFinishRef.current = onFinish;
  }, [onFinish]);

  const maybeStartExit = () => {
    if (exitedRef.current || !entranceDoneRef.current || !readyRef.current) {
      return;
    }
    exitedRef.current = true;
    Animated.timing(containerOpacity, {
      toValue: 0,
      duration: 340,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start(() => {
      onFinishRef.current();
    });
  };

  useEffect(() => {
    readyRef.current = isReady;
    maybeStartExit();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isReady]);

  useEffect(() => {
    const entrance = Animated.sequence([
      Animated.parallel([
        Animated.spring(mascotScale, {
          toValue: 1,
          friction: 5,
          tension: 90,
          useNativeDriver: true,
        }),
        Animated.spring(mascotTranslateY, {
          toValue: 0,
          friction: 6,
          tension: 85,
          useNativeDriver: true,
        }),
        Animated.timing(haloOpacity, {
          toValue: 1,
          duration: 360,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.spring(haloScale, {
          toValue: 1,
          friction: 6,
          tension: 70,
          useNativeDriver: true,
        }),
        Animated.sequence([
          Animated.timing(mascotRotate, {
            toValue: 7,
            duration: 210,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: true,
          }),
          Animated.spring(mascotRotate, {
            toValue: 0,
            friction: 5,
            tension: 120,
            useNativeDriver: true,
          }),
        ]),
      ]),
      Animated.parallel([
        Animated.timing(wordmarkOpacity, {
          toValue: 1,
          duration: 380,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(wordmarkTranslateY, {
          toValue: 0,
          duration: 380,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
      ]),
      Animated.delay(520),
    ]);

    entrance.start(() => {
      entranceDoneRef.current = true;
      maybeStartExit();
    });

    return () => {
      entrance.stop();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const rotateDeg = mascotRotate.interpolate({
    inputRange: [-12, 12],
    outputRange: ['-12deg', '12deg'],
  });

  return (
    <Animated.View
      style={[styles.overlay, { opacity: containerOpacity }]}
      pointerEvents="auto"
    >
      <View style={styles.centerStack}>
        <View style={styles.mascotWrap}>
          <Animated.View
            style={[
              styles.softHalo,
              {
                opacity: haloOpacity,
                transform: [{ scale: haloScale }],
              },
            ]}
          />
          <Animated.Image
            source={MASCOT_IMAGE}
            resizeMode="contain"
            style={[
              styles.mascot,
              {
                transform: [
                  { translateY: mascotTranslateY },
                  { scale: mascotScale },
                  { rotate: rotateDeg },
                ],
              },
            ]}
          />
        </View>

        <Animated.View
          style={[
            styles.wordmarkWrap,
            {
              opacity: wordmarkOpacity,
              transform: [{ translateY: wordmarkTranslateY }],
            },
          ]}
        >
          <Text style={styles.wordmark}>studyble</Text>
          <Text style={styles.subtitle}>CO-WORKING STUDY ROOMS</Text>
        </Animated.View>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: '#5A1120',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 9999,
    elevation: 9999,
  },
  centerStack: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 14,
  },
  mascotWrap: {
    width: 176,
    height: 176,
    alignItems: 'center',
    justifyContent: 'center',
  },
  softHalo: {
    position: 'absolute',
    width: 172,
    height: 172,
    borderRadius: 86,
    backgroundColor: 'rgba(246, 201, 211, 0.14)',
    borderWidth: 1.5,
    borderColor: 'rgba(245, 223, 122, 0.22)',
  },
  mascot: {
    width: 148,
    height: 148,
    backgroundColor: 'transparent',
  },
  wordmarkWrap: {
    alignItems: 'center',
    gap: 6,
  },
  wordmark: {
    fontSize: 44,
    fontFamily: FONTS.extraBold,
    letterSpacing: -1.1,
    color: '#FFFDF7',
  },
  subtitle: {
    fontSize: 11,
    fontFamily: FONTS.bold,
    letterSpacing: 2.2,
    color: '#F6C9D3',
  },
});
