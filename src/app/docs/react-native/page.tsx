'use client';

import { CodeBlock } from '@/components/docs/code-block';
import { CopyAllButton } from '@/components/docs/copy-all-button';
import { DocsTestConnection } from '@/components/docs/docs-test-connection';

const APP_JS_CODE = `import React, { useEffect } from 'react';
import { View, Text, Button } from 'react-native';
import { initTrackX, setUser, setScreen, captureError } from './sdk/trackx';

initTrackX({
  apiKey: 'tx_your_project_api_key',
  dsn: 'https://tx_your_project_api_key@trackx-seven.vercel.app/api/track',
  appVersion: '1.0.0',
});

export default function App() {
  useEffect(() => {
    setUser('user_101');
    setScreen('HomeScreen', 420);
  }, []);

  return (
    <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
      <Text>TrackX Expo Demo</Text>
      <Button title="Trigger Test Error" onPress={() => captureError(new Error('Expo test error'))} />
    </View>
  );
}`;

const ASYNC_STORAGE_CODE = `// Install AsyncStorage so TrackX queues errors offline automatically:
npx expo install @react-native-async-storage/async-storage`;

const GLOBAL_HANDLER_CODE = `// Built into sdk/trackx.js automatically:
if (global.ErrorUtils && typeof global.ErrorUtils.setGlobalHandler === 'function') {
  const defaultHandler = global.ErrorUtils.getGlobalHandler();
  global.ErrorUtils.setGlobalHandler((error, isFatal) => {
    captureError(error, { type: isFatal ? 'native_crash' : 'js_error' });
    if (defaultHandler) defaultHandler(error, isFatal);
  });
}`;

export default function ReactNativeDocsPage() {
  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-zinc-50">React Native / Expo</h1>
          <p className="mt-1 text-sm text-zinc-400">
            Global JS &amp; fatal crash capture, AsyncStorage offline queue, and 5-minute heartbeat pings.
          </p>
        </div>
        <CopyAllButton fullSetup={`${ASYNC_STORAGE_CODE}\n\n${APP_JS_CODE}`} />
      </div>

      <section id="app-js" className="space-y-2">
        <h2 className="text-lg font-semibold text-zinc-100">1. App.js Setup</h2>
        <p className="text-sm text-zinc-400">
          Copy <code className="font-mono text-zinc-200">sdk/trackx.js</code> into your Expo app and initialize it once
          at the root.
        </p>
        <CodeBlock language="js" filename="App.js" code={APP_JS_CODE} />
      </section>

      <section id="offline-queue" className="space-y-2">
        <h2 className="text-lg font-semibold text-zinc-100">2. AsyncStorage Offline Queue</h2>
        <p className="text-sm text-zinc-400">
          If the user loses internet, TrackX retries 3 times with exponential backoff, stores events in{' '}
          <code className="font-mono text-zinc-200">AsyncStorage</code>, and flushes automatically when back online.
        </p>
        <CodeBlock language="bash" filename="Terminal" code={ASYNC_STORAGE_CODE} />
      </section>

      <section id="global-handler" className="space-y-2">
        <h2 className="text-lg font-semibold text-zinc-100">3. ErrorUtils Global Handler</h2>
        <p className="text-sm text-zinc-400">
          TrackX automatically wraps <code className="font-mono text-zinc-200">ErrorUtils.setGlobalHandler</code> so
          uncaught exceptions and fatal native crashes are reported before the app exits:
        </p>
        <CodeBlock language="js" filename="sdk/trackx.js (Internal)" code={GLOBAL_HANDLER_CODE} />
      </section>

      <section id="real-device" className="space-y-2">
        <h2 className="text-lg font-semibold text-zinc-100">4. How to Test on a Real Device</h2>
        <ol className="list-decimal space-y-2 pl-5 text-sm text-zinc-400">
          <li>Ensure your <code className="font-mono text-zinc-200">dsn</code> points to a deployed HTTPS URL (not localhost).</li>
          <li>Run <code className="font-mono text-zinc-200">npx expo start</code> and scan the QR code in Expo Go.</li>
          <li>Tap <strong>Trigger Test Error</strong> and verify the event appears under <strong>Issues</strong> with the <code className="font-mono text-zinc-200">react-native</code> badge.</li>
        </ol>
        <DocsTestConnection />
      </section>
    </div>
  );
}
