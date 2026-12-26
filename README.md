# Studyble

**Studyble** is a peer-study and live co-working mobile and web application built with React Native and Expo. Students can join personalized live study rooms across devices, focus together with shared timers and ambient audio, stream optional `Face` or `Desk View` video, collaborate through real-time live Q&A with community voting, and track their progress with specialist badges and shareable Study Receipts.

- **Live Web / PWA:** [https://studyble.expo.app](https://studyble.expo.app)

## Brand Visual Identity

Studyble pairs a calm, warm co-working aesthetic with a playful custom brand mascot — a friendly pink alarm clock wearing glasses while reading an open yellow book:

- **Rich Maroon:** `#5A1120` (primary brand identity, app icon base, General & Major cards, navigation chrome)
- **Soft Blush Pink:** `#F6C9D3` (Courses cards, mascot body, soft secondary surfaces)
- **Butter Yellow:** `#F5DF7A` (Interests cards, primary action highlights, mascot bells & book)
- **Warm Cream:** `#FFFDF7` (clean main screen canvas)
- **Typography:** Poppins (`@expo-google-fonts/poppins`)

## Key Features

- **Personalized Live Study Rooms:**
  - Single unified room screen organized into **General**, **My Major**, **My Courses**, and **My Interests** based on the user's profile.
  - Deterministic shared room IDs (`general`, `major-*`, `course-*`, `interest-*`) so peers sharing the same Major, Course, or Interest automatically meet in the same real-time room with unlimited participant capacity.
  - Responsive layout that adapts cleanly between Mobile (full-width cards, 2-column live room grid) and Desktop/Tablet Web (centered `maxWidth` containers, 4-column live room grid).
- **Real-Time Presence & Video:**
  - **Firebase Realtime Database** powers live room presence (`onDisconnect` cleanup), real-time room chat/questions, unique username registration, and cross-device **Peer Q&A** synchronization.
  - **LiveKit WebRTC** streams multi-peer live video (`Face` and `Desk View`) with privacy-first defaults (cameras always start off and require explicit confirmation before enabling).
- **Live Public Chat & Community Voting:**
  - Unified question and answer cards ordered newest-first inside every live room.
  - Real-time atomic answer claim and single-answer locking, paired with a **30-second community voting window** (accepted answers are preserved in history and archived into centralized **Peer Q&A**, while downvoted answers are grayed out in room history).
  - Cross-room search and Q&A archive so students can quickly look up previously answered questions or ask new ones.
- **Pomodoro & Focus Tools:**
  - Floating, draggable **alarm clock mascot** on the Home and Live Room screens — single tap opens the Pomodoro settings modal with directly editable `MM : SS` duration, quick step controls, Start/Pause, and Reset.
  - Compact focus session controls and a centered bottom control dock (`Camera`, `Desk`, `Ambient`, `Chat`) inside live rooms, plus a break mini-game overlay when focus blocks complete.
- **Ambient Sound Mixer:**
  - 4-channel audio mixer (**Rain**, **Keyboard**, **Paper**, **Cafe**) with individual toggles, volume sliders, presets, and cross-platform playback powered by `expo-audio` on native and the Web Audio API on web.
- **Gamification & Profiles:**
  - Level and rank progression (**Learner** → **Helper** → **Pro Helper**), **Pro at [Topic]** specialist certification quizzes, shareable PNG **Study Receipt** cards, **Privacy & Security** (`Ask` private chat availability), **FAQ**, and **Manage Profile** (Major, Courses, Interests, and Study Goal).

## Tech Stack

- **Framework:** React Native, Expo (SDK 58), TypeScript
- **Navigation:** React Navigation (`@react-navigation/native`, `@react-navigation/bottom-tabs`, `@react-navigation/native-stack`)
- **Local Persistence:** AsyncStorage (`@react-native-async-storage/async-storage`)
- **Real-Time Backend:** Firebase Realtime Database (`firebase`)
- **Real-Time Video:** LiveKit WebRTC (`livekit-client`, `@livekit/react-native`)
- **Audio & Media:** `expo-audio`, `expo-camera`, `expo-keep-awake`, `expo-sharing`, `react-native-view-shot`

## Setup & Running Locally

1. **Install dependencies:**

   ```bash
   npm install
   ```

2. **Configure environment variables:**

   Copy `.env.example` to `.env` and fill in your Firebase and LiveKit credentials:

   ```bash
   cp .env.example .env
   ```

   Required variables in `.env`:

   ```env
   # Firebase Realtime Database
   EXPO_PUBLIC_FIREBASE_API_KEY=...
   EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN=...
   EXPO_PUBLIC_FIREBASE_DATABASE_URL=...
   EXPO_PUBLIC_FIREBASE_PROJECT_ID=...
   EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET=...
   EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=...
   EXPO_PUBLIC_FIREBASE_APP_ID=...

   # LiveKit WebRTC
   EXPO_PUBLIC_LIVEKIT_URL=wss://your-project.livekit.cloud
   EXPO_PUBLIC_LIVEKIT_TOKEN_ENDPOINT=
   EXPO_PUBLIC_LIVEKIT_API_KEY=...
   EXPO_PUBLIC_LIVEKIT_API_SECRET=...
   ```

3. **Start the development server (Expo Go / Simulator / Web):**

   ```bash
   npx expo start -c
   ```

4. **Type-check:**

   ```bash
   npx tsc --noEmit
   ```

## Deployment & Platform Installation

### Web / PWA (Expo Hosting)

Export the production web bundle and deploy with EAS Hosting:

```bash
npx expo export --platform web
npx -y eas-cli@latest deploy --prod
```

### Android (Preview APK)

Build a standalone Android APK via EAS Build:

```bash
npx -y eas-cli@latest build --profile preview --platform android --non-interactive
```

### Installing Studyble on Desktop & Mobile

- **macOS & Windows (PWA):**
  - Open [https://studyble.expo.app](https://studyble.expo.app) in **Brave**, **Chrome**, or **Edge** and click **Install Studyble** from the address bar / browser menu.
  - On **macOS Safari**, open [https://studyble.expo.app](https://studyble.expo.app) and choose **File → Add to Dock**.
- **iOS:**
  - Open [https://studyble.expo.app](https://studyble.expo.app) in **Safari**, tap **Share**, and select **Add to Home Screen**.
