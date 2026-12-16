<div align="center">

# Laba — Live TV & Radio Streaming

**A cross-platform React Native client for streaming free-to-air Ugandan and international live TV and radio, engineered around a type-safe data layer, offline-first caching, and a dual media pipeline for HLS video and live audio.**

[![Expo SDK](https://img.shields.io/badge/Expo-SDK%2057-000020?logo=expo&logoColor=white)](https://expo.dev)
[![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)](https://react.dev)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.9-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org)
[![NativeWind](https://img.shields.io/badge/NativeWind-4-06B6D4?logo=tailwindcss&logoColor=white)](https://www.nativewind.dev)
[![Platforms](https://img.shields.io/badge/platforms-iOS%20%7C%20Android%20%7C%20Web-lightgrey)]()
[![License](https://img.shields.io/badge/license-MIT-green)]()

<img src="assets/screenshots/home-dark.webp" alt="Laba home screen" width="280" />

</div>

---

## About

**Laba** is a universal mobile and web app that gives users one place to discover and stream free-to-air live TV and radio stations — with a strong focus on Ugandan broadcasters alongside a curated international catalog. Every stream in the app is verified by an automated build pipeline, so listeners and viewers don't have to fight broken links.

The project is built to a production bar end-to-end: typed routes, schema-validated data, offline fallback, dual media engines, animated UI, and an automated CI-style data pipeline that ships a fresh, validated station index on every build.

Targets **iOS**, **Android**, and **Web** from a single Expo codebase.

---

## Screenshots

Taken from the production build of version 1.0.0 (build 5).

| Home (light) | Home (dark) |
| :---: | :---: |
| <img src="assets/screenshots/home-light.webp" alt="Home screen in light mode" width="260" /> | <img src="assets/screenshots/home-dark.webp" alt="Home screen in dark mode with Jump back in" width="260" /> |
| **TV: browse** | **TV: live player** |
| <img src="assets/screenshots/tv-light.webp" alt="Live TV channel list" width="260" /> | <img src="assets/screenshots/player-tv-dark.webp" alt="BBS TV playing live" width="260" /> |
| **Radio: browse** | **Radio: now playing** |
| <img src="assets/screenshots/radio-dark.webp" alt="Radio station list" width="260" /> | <img src="assets/screenshots/player-radio-dark.webp" alt="Radio player with the song now playing" width="260" /> |
| **Filters** | **Settings** |
| <img src="assets/screenshots/filters-light.webp" alt="Filters for country and language" width="260" /> | <img src="assets/screenshots/settings-light.webp" alt="Settings with account, appearance and language" width="260" /> |

A short demo video, recorded on the same build, is on the [landing page](https://laba.yasinwalum.com/#demo).

---

## Key Features

- **Dual media engines** — HLS live TV via `react-native-video`, live radio via `expo-audio`, each with its own player state machine.
- **Background audio** — continues radio playback when the app is backgrounded, using an Android foreground media service and the required runtime permissions.
- **Simple first-launch onboarding** — a lightweight welcome flow appears on first launch only, then routes directly into the app.
- **Offline-first data** — stations cached in `AsyncStorage` with a 24-hour TTL, plus a bundled fallback catalog that guarantees the app works on first launch or without a network.
- **Automated stream validation** — a Node-based builder probes every TV and radio URL before a release, so dead links never ship.
- **Search and favorites** — instant client-side search across all stations; favorites persist locally with optimistic updates.
- **Derived station slices** — featured, international, TV-only, and radio-only lists computed in a single O(n) pass and exposed via stable Zustand selectors.
- **Animated, themable UI** — dark and light themes, haptics, a Reanimated-powered waveform visualizer, and smooth file-based route transitions.
- **Resilient radio**: automatic reconnect with backoff when a stream drops, recovery after phone calls and other interruptions, an offline banner, and a sleep timer that fades out.
- **Now playing**: song titles from the stream's ICY metadata in the player, mini-player and lock screen (Android).
- **Picture-in-picture TV**: HLS channels keep playing in a floating window, with background audio.
- **Android Auto**: radio in the car, with Favourites, Recent, all stations and categories, voice search ("play ... on Laba"), next and previous station, and live song titles.
- **Share and deep links**: station links (`laba.yasinwalum.com/station/<id>`) open the app, with a web fallback.
- **Filters**: narrow TV and radio by category, country and language.
- **Languages**: English, Kiswahili and Luganda, following the phone or chosen in Settings.
- **Tablet-ready grids**: two, three or four columns by screen width.
- **Typed routes** — `expo-router` typed routes plus the React Compiler experiment enabled for better runtime performance.

---

## Tech Stack

![Expo](https://img.shields.io/badge/Expo_SDK_57-000020?logo=expo&logoColor=white)
![React](https://img.shields.io/badge/React_19-61DAFB?logo=react&logoColor=black)
![React Native](https://img.shields.io/badge/React_Native_0.86-20232A?logo=react&logoColor=61DAFB)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white)
![Expo Router](https://img.shields.io/badge/Expo_Router_6-000020?logo=expo&logoColor=white)
![NativeWind](https://img.shields.io/badge/NativeWind_4-06B6D4?logo=tailwindcss&logoColor=white)
![Zustand](https://img.shields.io/badge/Zustand_5-443E38?logo=react&logoColor=white)
![Zod](https://img.shields.io/badge/Zod_4-3E67B1?logo=zod&logoColor=white)
![react-native-video](https://img.shields.io/badge/react--native--video-FF4154)
![expo-audio](https://img.shields.io/badge/expo--audio-000020?logo=expo&logoColor=white)
![Reanimated](https://img.shields.io/badge/Reanimated_4-FF4154?logo=react&logoColor=white)
![AsyncStorage](https://img.shields.io/badge/AsyncStorage-003B57)
![EAS Build](https://img.shields.io/badge/EAS_Build-000020?logo=expo&logoColor=white)
![ESLint](https://img.shields.io/badge/ESLint-4B32C3?logo=eslint&logoColor=white)
![Prettier](https://img.shields.io/badge/Prettier-F7B93E?logo=prettier&logoColor=black)

---

## Architecture

```
app/                 File-based routes (Expo Router) — onboarding entry + tab layout
components/          Reusable UI: player controls, station cards, waveform, etc.
stores/              Zustand stores: player, stations, favorites, theme
lib/                 Fetching, caching, and helpers
data/                Bundled fallback station catalog (Zod-validated)
station-builder/     Node pipeline: fetch → validate → emit stations.json
assets/              Icons, splash, fonts, screenshots
constants/           Theme tokens, shared config
modules/laba-auto/   Local Expo module: Android Auto media service (Kotlin)
```

### Highlights

- **File-based routing** — `app/` uses an onboarding entry route and a main tab layout (Home, TV, Radio, Settings; Favourites opens from Settings), with typed routes enabled in `app.json`.
- **Zustand stores** — `stores/` holds separate `player`, `stations`, `favourites`, `recents`, `network`, `locale` and `theme` stores. Derived lists (featured / international / per-type) are computed once per fetch rather than per render, keeping subscriptions cheap and stable.
- **Data pipeline** — `station-builder/` is a standalone Node script that pulls from IPTV-org and Radio-Browser, probes every stream with a timeout, and writes a single `stations.json`. The app consumes that index, caches it for 24 hours, and falls back to the bundled `data/` catalog when offline or on first launch. Everything that crosses the network boundary is parsed through Zod, so invalid payloads never reach the UI.
- **Pending-station pattern** — when a user taps a station, the player store captures a "pending" station so playback can warm up before the detail screen is even mounted, shaving perceived latency off every tune-in.

---

## Getting Started

### Prerequisites

- Node.js 20+
- `pnpm` (recommended) or `npm`
- Xcode (iOS) and/or Android Studio (Android)
- An Expo account if you want to run EAS builds

### 1. Install

```bash
pnpm install
```

### 2. Run the app

```bash
pnpm start        # Metro dev server (Expo Dev Client / Expo Go)
pnpm android      # build & run on Android device/emulator
pnpm ios          # build & run on iOS simulator/device
pnpm web          # run in the browser
```

### 3. Native builds

```bash
pnpm prebuild        # generate native projects
pnpm prebuild:clean  # regenerate from scratch
pnpm build           # EAS build
```

### 4. Regenerate the station catalog (optional)

```bash
node station-builder/build.js
```

This fetches, validates, and writes a fresh `stations.json` that the app can consume.

### 5. Refresh the bundled fallback (before every release)

```bash
pnpm stations:snapshot
```

Downloads the published catalog, validates it, and writes it to
`data/fallback-stations.json`. This is what a fresh install shows with no
network, so run it and commit the result before each release build.

---

## Scripts

| Script | Description |
| --- | --- |
| `pnpm start` | Start the Expo dev server |
| `pnpm android` | Run on an Android device or emulator |
| `pnpm ios` | Run on an iOS simulator or device |
| `pnpm web` | Run in the browser |
| `pnpm prebuild` | Generate native iOS/Android projects |
| `pnpm prebuild:clean` | Regenerate native projects from scratch |
| `pnpm build` | Create an EAS build |
| `pnpm lint` | Lint the project with `eslint-config-expo` |
| `pnpm stations:snapshot` | Refresh the bundled offline station catalog |
| `pnpm test` | Run the Jest unit tests (stores, search, i18n) |

### Android Auto

`modules/laba-auto` runs a Media3 `MediaLibraryService` with its own player,
because the car can start it while the app is closed. The app syncs radio
stations, favourites, recents and the language to it (`lib/carSync.ts`), and
the two players pause each other so only one plays. To try it, install the
[Desktop Head Unit](https://developer.android.com/training/cars/testing/dhu)
(`sdkmanager "extras;google;auto"`). On the phone, turn on developer mode in
Android Auto's settings, enable "Unknown sources" and "Start head unit
server", then run `adb forward tcp:5277 tcp:5277` and `desktop-head-unit`.
Unknown sources is needed until the app is installed from Google Play.

### Crash reporting

Release builds report crashes and failing streams to Sentry when
`EXPO_PUBLIC_SENTRY_DSN` is set (for example as an EAS environment
variable). Without it, nothing is sent.

---

## Roadmap

- Electronic Program Guide (EPG) for TV
- Chromecast / AirPlay support
- Downloadable radio sessions for offline listening
- Expanded regional catalogs
- Push notifications for "now live" favorites

---

## Author

**Yasin Walum**

- GitHub: [@wyasyn](https://github.com/wyasyn)

If you're a hiring manager or collaborator reviewing this project, feel free to reach out — I'm happy to walk through architectural decisions, the data pipeline, or the player state machine in more detail.

---

## License

Released under the [MIT License](https://opensource.org/licenses/MIT).
