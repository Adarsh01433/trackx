# TrackX — Error & App Health Monitoring Platform

TrackX is a production-ready Error, UI/UX Health, Live Logs, and Uptime Monitoring platform (inspired by Sentry + BetterStack) built with **Next.js 14 App Router**, **Tailwind CSS**, **Supabase (Postgres + Auth + Realtime)**, and **Recharts**.

---

## Features

- **Multi-Project Support**: Create unlimited projects (e.g., `AI Workout`, `SKN Explorer`). Each project receives an isolated `Project ID`, `API Key`, and `DSN`.
- **Issues & Error Grouping**: `POST /api/track` automatically groups identical errors into a single Issue using a normalized `message + stack` fingerprint, tracking count, first seen, last seen, affected users, and status (`unresolved`, `resolved`, `ignored`).
- **Issue Detail Inspector**: Full stack trace with file + line highlighting, device/OS/app version metadata, user journey breadcrumbs, console logs captured before crash, and affected users list.
- **UI / UX Health Monitoring**: Track `blank_screen`, `render_error`, `slow_load` (>2s), `dead_click`, and `layout_overflow`. Computes a per-screen UI Health Score (0–100) and displays a red `"UI Sense nahi ban raha"` warning when a screen drops below 70.
- **Live Logs (Supabase Realtime)**: `POST /api/logs` streams logs in real time with filtering by project, level (`info`, `warn`, `error`, `debug`), screen, search text, and date range.
- **Uptime, Wakeup & API Latency**: `POST /api/heartbeat` tracks 5-minute app pings, calculates 24h / 7d / 30d uptime %, flags slow APIs (>1000ms), and triggers an `"App Down - Wakeup Needed"` banner + automatic issue if no heartbeat is received for >15 minutes.

---

## 1. Setup & Installation

### Step 1: Clone & Install Dependencies

```bash
npm install
```

### Step 2: Configure Supabase

1. Create a new project at [supabase.com](https://supabase.com).
2. Open the **SQL Editor** in your Supabase Dashboard and run the entire contents of [`supabase/schema.sql`](supabase/schema.sql).
   - This creates `projects`, `issues`, `events`, `logs`, and `heartbeats` tables with indexes, Row Level Security (RLS) policies, and enables Supabase Realtime for `logs`, `issues`, and `heartbeats`.

### Step 3: Environment Variables

Copy `.env.example` to `.env.local` and fill in your Supabase keys:

```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project-id.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-supabase-anon-key
SUPABASE_SERVICE_ROLE_KEY=your-supabase-service-role-key
NEXT_PUBLIC_APP_URL=http://localhost:3000
```

> **Note:** `SUPABASE_SERVICE_ROLE_KEY` is only used server-side inside `/api/track`, `/api/logs`, `/api/heartbeat`, and `/api/uptime/check` to ingest telemetry authenticated by project `apiKey`.

### Step 4: Run Development Server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000), sign up, and create your first project under **Projects & SDK**.

---

## 2. Universal SDK Setup Guide (Web / Capacitor / React Native)

Copy [`sdk/trackx.js`](sdk/trackx.js) into your project (e.g., `src/utils/trackx.js`). Use the exact same `initTrackX({ apiKey })` call across all 3 platforms — the SDK automatically detects `platform = 'web' | 'capacitor' | 'react-native'`.

### Initialize at App Startup

```javascript
import { initTrackX, setUser } from './src/utils/trackx';

initTrackX({
  apiKey: 'tx_your_project_api_key',
  // Optional: pass dsn or baseUrl if hosting TrackX on a different domain
  dsn: 'https://tx_your_project_api_key@your-trackx-domain.com/api/track',
});
```

### Platform Auto-Detection & Capabilities
1. **Web (Vanilla JS / React / Next.js)**: Hooks `window.onerror` + `unhandledrejection`, measures page load performance (`>2000ms` flagged as `slow_load`), detects **Dead Clicks** (button/link clicks with no DOM or URL change), and detects **Blank Screens**.
2. **Capacitor (Ionic)**: Checks `Capacitor.isNativePlatform()`, reads `device`, `os`, and `appVersion` from `@capacitor/device` + `@capacitor/app`, and captures WebView errors + UX issues.
3. **React Native / Expo**: Hooks `ErrorUtils.setGlobalHandler` for JS/fatal crashes, reads `Platform` metadata, captures `console.error`, and sends 5-minute heartbeats.

### Tracking Screens, Logs, Errors & UI Issues

```javascript
import {
  setScreen,
  log,
  captureError,
  captureMessage,
  trackUIError,
  trackApiCall,
  addBreadcrumb,
} from './src/utils/trackx';

// 1. Track current screen + load time (auto-flags >2000ms as slow_load)
setScreen('WorkoutPlayerScreen', 640);

// 2. Send live logs (info | warn | error | debug)
log('info', 'User started HIIT workout', { workoutId: 'hiit_01' });

// 3. Add custom user journey breadcrumbs
addBreadcrumb('ui', 'Tapped Start Timer button');

// 4. Manually capture caught errors
try {
  riskyOperation();
} catch (err) {
  captureError(err);
}

// 5. Capture standalone message
captureMessage('Payment gateway timeout', 'error');

// 6. Track UI / UX issues
// Supported types: 'blank_screen' | 'render_error' | 'slow_load' | 'dead_click' | 'layout_overflow'
trackUIError('dead_click', {
  screen: 'CheckoutScreen',
  component: 'PayNowButton',
  message: 'Pay Now button unresponsive after 3 taps',
});

// 7. Track API latency & failures (auto-flags >1000ms as slow API)
trackApiCall('/api/workouts', 'GET', 1420, 200);
```

---

## 3. API Reference

| Endpoint | Method | Payload |
| --- | --- | --- |
| `/api/track` | `POST` | `{ apiKey, type, message, stack, screen, device, os, appVersion, userId, breadcrumbs, logs, metadata }` |
| `/api/logs` | `POST` | `{ apiKey, level, message, screen, timestamp, metadata }` |
| `/api/heartbeat` | `POST` | `{ apiKey, appVersion, isAlive, latencyMs }` |
| `/api/uptime/check` | `POST` | Authenticated check for projects >15m without heartbeat |
