import { Platform, ViewStyle, useWindowDimensions } from 'react-native';

export const DESKTOP_BREAKPOINT = 768;
export const CONTENT_MAX_WIDTH = 840;
export const PROFILE_MAX_WIDTH = 780;
export const LIVE_ROOM_MAX_WIDTH = 960;
export const ONBOARDING_MAX_WIDTH = 540;
export const TAB_BAR_MAX_WIDTH = 520;

export const isWebPlatform = Platform.OS === 'web';

export const webPointerStyle: ViewStyle | undefined =
  Platform.OS === 'web' ? ({ cursor: 'pointer' } as ViewStyle) : undefined;

export interface ResponsiveLayout {
  width: number;
  height: number;
  isMobile: boolean;
  isDesktopOrTablet: boolean;
  isWeb: boolean;
  isDesktopWeb: boolean;
  horizontalPadding: number;
  liveRoomColumns: 2 | 4;
}

export function useResponsiveLayout(): ResponsiveLayout {
  const { width, height } = useWindowDimensions();
  const isDesktopOrTablet = width >= DESKTOP_BREAKPOINT;
  const isMobile = !isDesktopOrTablet;
  const isWeb = Platform.OS === 'web';
  const isDesktopWeb = isWeb && isDesktopOrTablet;

  return {
    width,
    height,
    isMobile,
    isDesktopOrTablet,
    isWeb,
    isDesktopWeb,
    horizontalPadding: isDesktopWeb ? 24 : 16,
    liveRoomColumns: isDesktopOrTablet ? 4 : 2,
  };
}
