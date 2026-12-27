# Studyble 📚✨

**Studyble** is a modern, cross-platform peer-study and live co-working application built with **React Native, Expo (SDK 58), and TypeScript**. It combines calm, aesthetic study environments with real-time presence, live video streaming, collaborative Q&A with community voting, ambient audio mixing, and gamified academic progression.

- **Live Web / PWA:** [https://studyble.expo.app](https://studyble.expo.app)
- **Repository:** [https://github.com/kamasya-atha-frari/Studyble](https://github.com/kamasya-atha-frari/Studyble)

---

## 🎨 Brand Identity & UI/UX Design System

Studyble is designed around a warm, cozy, and high-contrast **Option A** visual palette paired with smooth, modern micro-interactions:

| Color Token | Hex | Role in UI |
| :--- | :--- | :--- |
| **Rich Maroon** | `#5A1120` | Primary brand identity, app icon base, primary CTAs (`GET STARTED`, `JOIN LIVE ROOM`), bottom navigation chrome, General/Major cards, Interest room icon badges, splash screen background |
| **Soft Blush Pink** | `#F6C9D3` | Secondary highlights, Course cards, mascot body tones, Interest room icon glyphs, soft pills |
| **Butter Yellow** | `#F5DF7A` | Active states, Interest room cards, focus highlights, mascot bells & open book |
| **Warm Cream** | `#FFFDF7` | Clean main screen canvas for low eye strain during long study sessions |

### Key UI/UX & Motion Highlights
- **Custom Mascot:** A friendly alarm clock wearing glasses and reading an open book (`assets/pomodoro-alarm.png`), featured across app icons, splash screen, onboarding, and the draggable Pomodoro timer.
- **Animated Mascot-Guided Onboarding:**
  - *Animated Splash Overlay:* Full-screen Rich Maroon (`#5A1120`) launch screen with a spring-bouncing mascot entrance and `"studyble"` wordmark fade-in.
  - *Welcome Screen:* Centered mascot inside a Rich Maroon circular badge, typewriter-animated tagline, `GET STARTED`, and `I ALREADY HAVE AN ACCOUNT`.
  - *Interactive Speech-Bubble Intro:* Two-phase typewriter animation guiding new learners.
  - *Progress-Tracked Setup (`01/03` – `03/03`):* Animated Rich Maroon progress bar, selectable Major cards, multi-select Course cards, and Interest cards (all in English).
  - *Final Ready Screen:* Unique username selection, room auto-provisioning, and `LET'S GO` transition.
- **Frosted Translucent Scroll Headers (`expo-blur`):** Scroll-driven frosted glass headers (`BlurView` on iOS/Android, CSS `backdrop-filter: blur(18px)` on Web) across **Study Rooms**, **Q&A**, and **Profile** so scrolling content blurs smoothly beneath the top bar, paired with smooth fade & slide-up tab focus transitions.
- **Animated Room Preview Bottom Sheet:** Tapping the circular `↗` button on any room card opens a spring slide-up bottom sheet over a blurred/dimmed backdrop displaying the room badge, live count, peer preview, and primary `JOIN LIVE ROOM` action.
- **Responsive Mobile & Desktop Web Layouts:** Automatically adapts between full-width mobile cards / 2-column live room grid (`width < 768`) and centered desktop web containers / 4-column live room grid (`width >= 768`).
- **Clean Adaptive Navigation:** Sliding circular animated bottom tab bar (`Study Rooms`, `Q&A`, `Profile`) automatically hides inside live rooms to maximize focus and stage space.

---

## ✨ Key Features

### 1. Personalized Live Study Rooms (Unlimited Capacity)
- **Unified Single-Screen Experience:** No cluttered browsing tabs—users see only rooms tailored to their profile:
  - **General Room:** Open to everyone across all majors.
  - **My Major Room:** Strictly matched to the user's selected major.
  - **My Courses Rooms:** Filtered strictly to enrolled courses.
  - **My Interests Rooms:** Tailored to selected interests.
- **Deterministic Shared Room IDs:** Normalized slug routing (`general`, `major-<slug>`, `course-<slug>`, `interest-<slug>`) ensures peers with matching selections always meet in the exact same room.
- **Unlimited Capacity & Presence:** Powered by **Firebase Realtime Database** (`rooms/$roomId/participants`) with real-time `onDisconnect()` cleanup. Rooms with fewer than 10 live users automatically display 5 deterministic study companion bots so tables never feel empty.

### 2. Real-Time Video & Desk View (`LiveKit WebRTC`)
- **Privacy-First Default:** Cameras always start **OFF** (`avatar` mode) when entering a room.
- **Explicit Confirmation & Tools:** Compact, centered bottom control dock featuring **Camera (`Face`)**, **Desk (`Desk View`)**, **Ambient**, and **Chat** buttons. Turning a camera ON from OFF always displays a confirmation prompt first, and `expo-keep-awake` prevents the screen from sleeping while streaming.
- **Cross-Platform Rendering:** Uses `@livekit/react-native` `<VideoTrack>` on Android/iOS and native HTML `<video>` attachment via `livekit-client` on Web.

### 3. Live Public Q&A, Voting & Cross-Room Archive
- **Real-Time Sync:** Questions, answers, and votes sync live across devices via Firebase RTDB (`rooms/$roomId/messages` and `qna/questions`).
- **Atomic Single-Answer Lock:** Tapping **Answer** atomically claims the question in Firebase RTDB (`answeringBy`), showing `Answering...` to peers and enforcing a single permanent answer per live question.
- **Focused Questioning:** Floating `LIVE QUESTION` popups notify peers without obstructing the sender's screen, while the sender sees their message immediately in the chat history (newest-first).
- **30-Second Community Voting:** Accepted answers are rewarded and archived into **Q&A**; downvoted answers stay grayed out in history.
- **Centralized Q&A Tab:** Real-time keyword search across previously asked questions, accepted answers, and topics, plus a dedicated **Ask** modal.

### 4. Focus Productivity & Ambient Audio
- **Draggable Pomodoro Timer:** Customize exact `MM:SS` duration by tapping minutes or seconds directly; alarm clock mascot sways while running and bounces when time finishes.
- **4-Channel Ambient Sound Mixer:** Independent volume sliders for **Rain**, **Keyboard**, **Paper**, and **Cafe** using `expo-audio` on native and Web Audio fallback on browsers.
- **Take a Break Mini-Game:** Light in-app break overlay without leaving your live study room.

### 5. Gamification, Profiles & Study Receipt
- **Progression & Roles:** *Learner* (`Lv. 0`) → *Helper* (`Lv. 1–10`) → *Pro Helper* (`Lv. 11+`). Earn points via verified public answers (`+1 pt`) and verified private 1-on-1 help (`+3 pts` with anti-farming cooldowns).
- **Pro At Certification:** Topic quizzes granting specialist badges displayed on participant cards, profiles, and Study Receipts.
- **Redesigned Profile Screen:** Centered ring avatar, username-only header, level progress card, and grouped navigation sections (`Manage Profile`, `Study Receipt`, `Pro At Certification`, `Privacy & Security`, `FAQ`).
- **Shareable Study Receipt (PNG):** Captures the Study Receipt via `react-native-view-shot` + `expo-sharing` on iOS/Android, and renders a 2× Retina HTML `<canvas>` PNG (`studyble-receipt.png`) via Web Share API or direct download on Web.

---

## 🛠 Tech Stack

- **Framework:** React Native, Expo (SDK 58), TypeScript
- **Navigation:** React Navigation (`bottom-tabs`, `native-stack`)
- **Real-Time Database & Presence:** Firebase Realtime Database
- **Live Video:** LiveKit WebRTC (`livekit-client`, `@livekit/react-native`)
- **UI & Effects:** `expo-blur`, `@expo-google-fonts/poppins`, `Animated` API
- **Audio & Media:** `expo-audio`, `expo-camera`, `expo-keep-awake`, `expo-sharing`, `react-native-view-shot`
- **Local Persistence:** `@react-native-async-storage/async-storage`
- **Hosting & Builds:** Expo Hosting (Web/PWA) & EAS Build (Android APK)

---

## 🚀 Getting Started (Local Development)

### 1. Clone & Install Dependencies
```bash
git clone https://github.com/kamasya-atha-frari/Studyble.git
cd Studyble
npm install
```

### 2. Configure Environment Variables
Copy `.env.example` to `.env` and fill in your Firebase Realtime Database and LiveKit credentials:
```bash
cp .env.example .env
```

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

### 3. Run Locally & Typecheck
```bash
npx tsc --noEmit
npx expo start -c
```

---

## 📦 Deployment & Platform Installation

### Web / PWA (Expo Hosting)
```bash
npx expo export --platform web
npx -y eas-cli@latest deploy --prod
```

### Android (Preview APK)
```bash
npx -y eas-cli@latest build --profile preview --platform android --non-interactive
```

### Installing Studyble on Desktop & Mobile
- **macOS & Windows (PWA):** Open [https://studyble.expo.app](https://studyble.expo.app) in **Brave**, **Chrome**, or **Edge** and select **Install Studyble**, or in **macOS Safari** choose **File → Add to Dock**.
- **iOS:** Open [https://studyble.expo.app](https://studyble.expo.app) in **Safari** → **Share** → **Add to Home Screen**.
