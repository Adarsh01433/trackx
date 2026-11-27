# TrackX End-to-End Testing Guide (No Manual Curl Needed)

This guide explains how to verify **TrackX** across **Web (Next.js / Vanilla JS)**, **Capacitor (Ionic)**, and **React Native / Expo** using the built-in SDKs and UI **Test Connection** buttons.

---

## 1. Quick UI Verification (All Platforms)

1. Sign in to TrackX and open **Projects & SDK** (`/projects`).
2. Create a project (e.g. `AI Workout`). Notice an API key starting with `trx_...` is generated automatically.
3. Click **Test Connection** on any of these pages:
   - **Dashboard** (`/dashboard`)
   - **Uptime & Latency** (`/uptime`)
   - **Live Logs** (`/logs`)
   - **Projects & SDK** (`/projects`)
   - **Documentation** (`/docs` or any framework guide)
4. Within 2 seconds, the button turns green (**Connected**) and real data appears:
   - **Uptime** shows **LIVE** green badge + latency graph.
   - **Issues** shows `"TrackX SDK Connection Verified"` with breadcrumbs.
   - **Live Logs** streams the verification log in real time.

---

## 2. Testing Web (Next.js App Router)

1. Add your project key to `.env.local`:
   ```env
   NEXT_PUBLIC_TRACKX_API_KEY=trx_your_project_key
   NEXT_PUBLIC_TRACKX_API_URL=http://localhost:3000
   ```
2. On `localhost`, append `?trackx_debug=1` to the URL (e.g. `http://localhost:3000/dashboard?trackx_debug=1`) to enable local SDK transmission.
3. **Auto-Heartbeat**: Wait 30 seconds — `/uptime` automatically updates to **LIVE** with measured `latency_ms`.
4. **Auto Error Capture**: Throw an error in the browser DevTools console:
   ```js
   setTimeout(() => { throw new Error('Web Auto-Capture Test'); }, 0);
   ```
5. **Auto API Error**: Call a missing route via `fetch('/api/nonexistent-endpoint')` — automatically logged as `api_error` with URL and status `404`.
6. **Dead Click**: Click an unresponsive `<button>` that makes no DOM/URL change for 2 seconds — automatically logged as `ui_error` (`dead_click`).
7. **Offline Queue**: Toggle **Offline** in DevTools Network tab, trigger an error (saved to `localStorage` key `trackx_queue`), then go back **Online** — queued errors flush automatically.

---

## 3. Testing Capacitor (Ionic Android / iOS)

1. Copy `sdk/trackx.js` into your Ionic project and initialize in `src/main.ts`:
   ```ts
   import { initTrackX } from './sdk/trackx';
   initTrackX({
     apiKey: 'trx_your_project_key',
     dsn: 'https://trx_your_project_key@your-deployed-trackx.vercel.app/api/track',
   });
   ```
2. Install device plugins (`npm install @capacitor/device @capacitor/app`) and run:
   ```bash
   npm run build
   npx cap sync
   npx cap open android
   ```
3. Run on a real device or emulator, trigger any JS error or failed API call, and filter the TrackX Dashboard by **Capacitor**.

---

## 4. Testing React Native / Expo

1. Copy `sdk/trackx.js` into your Expo app and install AsyncStorage:
   ```bash
   npx expo install @react-native-async-storage/async-storage
   ```
2. Initialize in `App.js`:
   ```js
   import { initTrackX } from './sdk/trackx';
   initTrackX({
     apiKey: 'trx_your_project_key',
     dsn: 'https://trx_your_project_key@your-deployed-trackx.vercel.app/api/track',
   });
   ```
3. Run `npx expo start` and open in Expo Go on your phone.
4. Trigger an uncaught error or call `captureError(new Error('Expo test'))` — TrackX catches it via `ErrorUtils.setGlobalHandler` and tags it with platform `react-native`. Filter the Dashboard by **Mobile** to inspect.
