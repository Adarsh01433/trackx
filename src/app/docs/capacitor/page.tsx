'use client';

import { CodeBlock } from '@/components/docs/code-block';
import { CopyAllButton } from '@/components/docs/copy-all-button';
import { DocsTestConnection } from '@/components/docs/docs-test-connection';

const MAIN_TS_CODE = `import { createApp } from 'vue'; // or ReactDOM / Angular bootstrap
import App from './App.vue';
import { initTrackX } from './sdk/trackx';

initTrackX({
  apiKey: 'tx_your_project_api_key',
  dsn: 'https://tx_your_project_api_key@trackx-seven.vercel.app/api/track',
});

createApp(App).mount('#app');`;

const PLUGINS_CODE = `# Install optional Capacitor plugins for native device, OS, and appVersion metadata:
npm install @capacitor/device @capacitor/app`;

const CAP_SYNC_CODE = `npm run build
npx cap sync
npx cap open android   # or: npx cap open ios`;

export default function CapacitorDocsPage() {
  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-zinc-50">Capacitor (Ionic)</h1>
          <p className="mt-1 text-sm text-zinc-400">
            Automatically detects <code className="font-mono text-zinc-200">Capacitor.isNativePlatform()</code> and
            collects native device, OS, and app version telemetry.
          </p>
        </div>
        <CopyAllButton fullSetup={`${PLUGINS_CODE}\n\n${MAIN_TS_CODE}\n\n${CAP_SYNC_CODE}`} />
      </div>

      <section id="main-ts" className="space-y-2">
        <h2 className="text-lg font-semibold text-zinc-100">1. Initialize in main.ts</h2>
        <CodeBlock language="ts" filename="src/main.ts" code={MAIN_TS_CODE} />
      </section>

      <section id="plugins" className="space-y-2">
        <h2 className="text-lg font-semibold text-zinc-100">2. Device &amp; App Plugins</h2>
        <p className="text-sm text-zinc-400">
          TrackX dynamically reads <code className="font-mono text-zinc-200">Device.getInfo()</code> and{' '}
          <code className="font-mono text-zinc-200">App.getInfo()</code> when these plugins are installed:
        </p>
        <CodeBlock language="bash" filename="Terminal" code={PLUGINS_CODE} />
      </section>

      <section id="cap-sync" className="space-y-2">
        <h2 className="text-lg font-semibold text-zinc-100">3. Sync &amp; Build</h2>
        <CodeBlock language="bash" filename="Terminal" code={CAP_SYNC_CODE} />
      </section>

      <section id="test-device" className="space-y-2">
        <h2 className="text-lg font-semibold text-zinc-100">4. Test on Android / iOS</h2>
        <ol className="list-decimal space-y-2 pl-5 text-sm text-zinc-400">
          <li>Run the app on an Android emulator/device or iOS simulator via Android Studio / Xcode.</li>
          <li>Make sure <code className="font-mono text-zinc-200">capacitor://localhost</code> and <code className="font-mono text-zinc-200">http://localhost</code> are allowed in TrackX CORS (<code className="font-mono text-zinc-200">ALLOWED_ORIGINS</code> — enabled by default).</li>
          <li>Trigger an error or dead click and filter the TrackX Dashboard by <strong>Capacitor</strong>.</li>
        </ol>
        <DocsTestConnection />
      </section>
    </div>
  );
}
