import { registerRootComponent } from 'expo';
import { Platform } from 'react-native';

// Initialize LiveKit / WebRTC native globals before loading the app on iOS/Android.
// Skipped on Web (browsers already provide native WebRTC globals) and guarded in
// try/catch so Expo Go (without custom native WebRTC modules) still runs cleanly.
if (Platform.OS !== 'web') {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const livekit = require('@livekit/react-native') as {
      registerGlobals?: () => void;
    };
    livekit?.registerGlobals?.();
  } catch (err) {
    console.warn(
      '[LiveKit] registerGlobals unavailable (expected in Expo Go):',
      err
    );
  }
}

import App from './App';

registerRootComponent(App);
