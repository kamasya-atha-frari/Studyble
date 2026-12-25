import { Platform } from 'react-native';

/**
 * Side-effect bootstrap module imported FIRST in `index.ts` (before `App.tsx`
 * and `livekit-client`) so ES module hoisting never evaluates `livekit-client`
 * prior to `registerGlobals()` on Android/iOS.
 */
if (Platform.OS !== 'web') {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const livekit = require('@livekit/react-native') as {
      registerGlobals?: () => void;
    };
    if (typeof livekit?.registerGlobals === 'function') {
      livekit.registerGlobals();
      console.log(`[LiveKit] registerGlobals() initialized on ${Platform.OS}`);
    }
  } catch (err) {
    console.warn(
      '[LiveKit] registerGlobals unavailable (expected in Expo Go):',
      err
    );
  }
}
