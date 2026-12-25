// MUST be the first import so registerGlobals() executes before App / livekit-client evaluate
import './src/polyfills/livekitGlobals';

import { registerRootComponent } from 'expo';
import App from './App';

registerRootComponent(App);
