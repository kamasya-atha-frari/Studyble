import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  LayoutChangeEvent,
  Platform,
  StyleProp,
  StyleSheet,
  View,
  ViewStyle,
} from 'react-native';
import type { LiveKitVideoTrackRef } from '../services/liveKitVideo';

interface LiveKitVideoTileProps {
  trackRef: LiveKitVideoTrackRef;
  style?: StyleProp<ViewStyle>;
  objectFit?: 'cover' | 'contain';
  mirror?: boolean;
  zOrder?: number;
}

type NativeVideoTrackProps = {
  trackRef: LiveKitVideoTrackRef | undefined;
  style?: ViewStyle;
  objectFit?: 'cover' | 'contain';
  mirror?: boolean;
  zOrder?: number;
};

type VideoTrackComponentType = React.ComponentType<NativeVideoTrackProps>;

let cachedVideoTrackComponent: VideoTrackComponentType | null | undefined;

function getNativeVideoTrackComponent(): VideoTrackComponentType | null {
  if (Platform.OS === 'web') {
    return null;
  }
  if (cachedVideoTrackComponent !== undefined) {
    return cachedVideoTrackComponent;
  }
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const mod = require('@livekit/react-native') as {
      VideoTrack?: VideoTrackComponentType;
    };
    cachedVideoTrackComponent = mod?.VideoTrack ?? null;
  } catch (err) {
    console.warn('[LiveKit] Native VideoTrack unavailable:', err);
    cachedVideoTrackComponent = null;
  }
  return cachedVideoTrackComponent;
}

/**
 * IMPORTANT: @livekit/react-native's VideoTrack spreads `{ ...style }` onto its
 * container <View>. Passing a StyleSheet numeric ID collapses to `{}` (0x0 black box).
 * Always pass a plain JS style object with explicit non-zero dimensions.
 */
const DEFAULT_NATIVE_VIDEO_STYLE: ViewStyle = {
  flex: 1,
  width: '100%',
  height: '100%',
  backgroundColor: 'transparent',
};

type WebAttachableTrack = {
  attach: (element: unknown) => unknown;
  detach: (element: unknown) => unknown;
  mediaStream?: MediaStream;
  mediaStreamTrack?: MediaStreamTrack;
};

function WebLiveKitVideoTile({
  trackRef,
  style,
  objectFit = 'cover',
  mirror = false,
}: LiveKitVideoTileProps) {
  const videoElRef = useRef<HTMLVideoElement | null>(null);
  const track = trackRef.publication.track as unknown as
    | WebAttachableTrack
    | undefined;
  const trackSid = trackRef.publication.trackSid ?? '';
  const mediaStreamTrackId = track?.mediaStreamTrack?.id ?? '';

  useEffect(() => {
    const el = videoElRef.current;
    if (!el || !track) {
      return;
    }

    if (typeof track.attach === 'function') {
      track.attach(el);
    } else if (track.mediaStream) {
      el.srcObject = track.mediaStream;
    }

    if (typeof el.play === 'function') {
      void el.play().catch(() => {});
    }

    return () => {
      if (typeof track.detach === 'function') {
        track.detach(el);
      }
    };
  }, [track, trackSid, mediaStreamTrackId]);

  return (
    <View style={[styles.container, style]} pointerEvents="none">
      {React.createElement('video', {
        ref: videoElRef,
        autoPlay: true,
        playsInline: true,
        muted: true,
        style: {
          width: '100%',
          height: '100%',
          objectFit,
          transform: mirror ? 'scaleX(-1)' : undefined,
          display: 'block',
          backgroundColor: '#0F172A',
        },
      })}
    </View>
  );
}

/**
 * Cross-platform LiveKit WebRTC video renderer:
 * - On Web (`Platform.OS === 'web'`): mounts an HTML `<video>` element and attaches via `track.attach()`.
 * - On Android/iOS: mounts `@livekit/react-native`'s `<VideoTrack>` inside a non-zero,
 *   overflow-clipped container with explicit measured pixel dimensions and `zOrder={0}`
 *   so Android's `SurfaceView` (`RTCView`) renders cleanly behind transparent overlays.
 */
export function LiveKitVideoTile({
  trackRef,
  style,
  objectFit = 'cover',
  mirror = false,
  zOrder = 0,
}: LiveKitVideoTileProps) {
  const [measuredSize, setMeasuredSize] = useState<{
    width: number;
    height: number;
  }>({ width: 0, height: 0 });

  const nativeVideoStyle = useMemo<ViewStyle>(() => {
    if (measuredSize.width > 0 && measuredSize.height > 0) {
      return {
        width: measuredSize.width,
        height: measuredSize.height,
        backgroundColor: 'transparent',
      };
    }
    return DEFAULT_NATIVE_VIDEO_STYLE;
  }, [measuredSize.width, measuredSize.height]);

  if (Platform.OS === 'web') {
    return (
      <WebLiveKitVideoTile
        trackRef={trackRef}
        style={style}
        objectFit={objectFit}
        mirror={mirror}
      />
    );
  }

  const NativeVideoTrack = getNativeVideoTrackComponent();
  if (!NativeVideoTrack) {
    return null;
  }

  const handleLayout = (event: LayoutChangeEvent) => {
    const w = Math.round(event.nativeEvent.layout.width);
    const h = Math.round(event.nativeEvent.layout.height);
    if (w > 0 && h > 0) {
      setMeasuredSize((prev) =>
        prev.width === w && prev.height === h ? prev : { width: w, height: h }
      );
    }
  };

  const trackKey = `${trackRef.participant.identity}-${mirror ? 'm' : 'n'}`;

  return (
    <View
      style={[styles.container, style]}
      collapsable={false}
      onLayout={handleLayout}
      pointerEvents="none"
    >
      <NativeVideoTrack
        key={trackKey}
        trackRef={trackRef}
        objectFit={objectFit}
        mirror={mirror}
        zOrder={zOrder}
        style={nativeVideoStyle}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    width: '100%',
    height: '100%',
    backgroundColor: 'transparent',
    zIndex: 0,
    overflow: 'hidden',
  },
});
