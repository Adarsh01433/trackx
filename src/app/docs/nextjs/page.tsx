'use client';

import { useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import { CodeBlock } from '@/components/docs/code-block';
import { CopyAllButton } from '@/components/docs/copy-all-button';
import { DiffBlock } from '@/components/docs/diff-block';
import { DocsTestConnection } from '@/components/docs/docs-test-connection';

const CLIENT_CODE = `'use client';

export function captureError(error, context = {}) {
  try {
    const err = error instanceof Error ? error : new Error(String(error));
    fetch(\`\${window.location.origin}/api/track\`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        apiKey: process.env.NEXT_PUBLIC_TRACKX_API_KEY,
        platform: 'web',
        type: context.type || 'js_error',
        message: err.message,
        stack: context.stack || err.stack || '',
        screen: window.location.pathname,
      }),
    }).catch(() => {});
  } catch {}
}

export function initTrackX({ apiKey, apiUrl }) {
  if (typeof window === 'undefined' || !apiKey) return;
  window.onerror = (msg, url, line, col, err) => captureError(err || msg);
  window.onunhandledrejection = (e) => captureError(e.reason || 'Unhandled Promise');
}`;

const PROVIDER_CODE = `'use client';

import React, { useEffect } from 'react';
import { captureError, initTrackX } from './trackx-client';

export class TrackXErrorBoundary extends React.Component {
  state = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error, errorInfo) {
    captureError(error, {
      type: 'ui_error',
      stack: \`\${error?.stack || ''}\\n\${errorInfo?.componentStack || ''}\`,
    });
  }

  render() {
    if (this.state.hasError) {
      return <div className="p-6 text-red-400">Something went wrong.</div>;
    }
    return this.props.children;
  }
}

export default function TrackXProvider({ children }) {
  useEffect(() => {
    initTrackX({
      apiKey: process.env.NEXT_PUBLIC_TRACKX_API_KEY || '',
      apiUrl: process.env.NEXT_PUBLIC_TRACKX_API_URL || window.location.origin,
    });
  }, []);

  return <TrackXErrorBoundary>{children}</TrackXErrorBoundary>;
}`;

const LAYOUT_AFTER = `import TrackXProvider from '@/lib/trackx-provider';

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <TrackXProvider>{children}</TrackXProvider>
      </body>
    </html>
  );
}`;

const ENV_CODE = `NEXT_PUBLIC_TRACKX_API_KEY=tx_your_project_api_key
NEXT_PUBLIC_TRACKX_API_URL=https://trackx-seven.vercel.app`;

const TEST_THROW_CODE = `// Run in browser DevTools console or inside a test button onClick:
setTimeout(() => {
  throw new Error('TrackX Next.js Integration Test');
}, 0);`;

export default function NextJsDocsPage() {
  const [tryOutput, setTryOutput] = useState<string | null>(null);

  const fullSetup = `// 1. src/lib/trackx-client.js\n${CLIENT_CODE}\n\n// 2. src/lib/trackx-provider.tsx\n${PROVIDER_CODE}\n\n// 3. src/app/layout.tsx\n${LAYOUT_AFTER}\n\n// 4. .env.local\n${ENV_CODE}`;

  const handleTryThrow = () => {
    setTryOutput('Triggered! Check your browser console & TrackX Issues dashboard.');
    setTimeout(() => {
      throw new Error('TrackX Next.js Docs Try-It Test Error');
    }, 50);
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-zinc-50">Next.js (App Router)</h1>
          <p className="mt-1 text-sm text-zinc-400">
            Zero-config automatic error capture, React Error Boundary, fetch &ge;400 tracking, and dead-click detection.
          </p>
        </div>
        <CopyAllButton fullSetup={fullSetup} />
      </div>

      <section id="step-1" className="space-y-2">
        <h2 className="text-lg font-semibold text-zinc-100">Step 1: Create lib/trackx-client.js</h2>
        <p className="text-sm text-zinc-400">
          Hooks <code className="font-mono text-zinc-200">window.onerror</code>,{' '}
          <code className="font-mono text-zinc-200">onunhandledrejection</code>,{' '}
          <code className="font-mono text-zinc-200">console.error</code>,{' '}
          <code className="font-mono text-zinc-200">fetch</code>, and dead clicks.
        </p>
        <CodeBlock language="js" filename="src/lib/trackx-client.js" code={CLIENT_CODE} />
      </section>

      <section id="step-2" className="space-y-2">
        <h2 className="text-lg font-semibold text-zinc-100">Step 2: Create lib/trackx-provider.tsx</h2>
        <p className="text-sm text-zinc-400">
          Wraps your application in <code className="font-mono text-zinc-200">TrackXErrorBoundary</code> so React render
          errors are automatically captured via <code className="font-mono text-zinc-200">componentDidCatch</code>.
        </p>
        <CodeBlock language="tsx" filename="src/lib/trackx-provider.tsx" code={PROVIDER_CODE} />
      </section>

      <section id="step-3" className="space-y-2">
        <h2 className="text-lg font-semibold text-zinc-100">Step 3: Update app/layout.tsx</h2>
        <p className="text-sm text-zinc-400">Wrap <code className="font-mono text-zinc-200">{'{children}'}</code> inside <code className="font-mono text-zinc-200">TrackXProvider</code>:</p>
        <DiffBlock
          filename="src/app/layout.tsx"
          copyText={LAYOUT_AFTER}
          lines={[
            { type: 'add', content: "import TrackXProvider from '@/lib/trackx-provider';" },
            { type: 'context', content: '' },
            { type: 'context', content: 'export default function RootLayout({ children }: { children: React.ReactNode }) {' },
            { type: 'context', content: '  return (' },
            { type: 'context', content: '    <html lang="en">' },
            { type: 'context', content: '      <body>' },
            { type: 'remove', content: '        {children}' },
            { type: 'add', content: '        <TrackXProvider>{children}</TrackXProvider>' },
            { type: 'context', content: '      </body>' },
            { type: 'context', content: '    </html>' },
            { type: 'context', content: '  );' },
            { type: 'context', content: '}' },
          ]}
        />
      </section>

      <section id="step-4" className="space-y-2">
        <h2 className="text-lg font-semibold text-zinc-100">Step 4: Add .env.local</h2>
        <CodeBlock language="env" filename=".env.local" code={ENV_CODE} />
      </section>

      <section id="step-5" className="space-y-2">
        <h2 className="text-lg font-semibold text-zinc-100">Step 5: How to Test</h2>
        <p className="text-sm text-zinc-400">
          Throw an uncaught error in the browser console or click <strong>Try it</strong> below. Within 1–2 seconds,
          open <strong>Issues</strong> in TrackX to see the grouped issue with stack trace and screen path.
        </p>
        <CodeBlock
          language="js"
          filename="Browser Console"
          code={TEST_THROW_CODE}
          onTryIt={handleTryThrow}
          tryItLabel="Try it (Throw)"
        />
        {tryOutput && <p className="text-xs text-emerald-400">{tryOutput}</p>}
        <DocsTestConnection />
      </section>

      {/* Common Mistakes */}
      <section id="common-mistakes">
        <div className="rounded-xl border border-red-500/40 bg-red-500/10 p-5">
          <div className="flex items-center gap-2 text-sm font-semibold text-red-400">
            <AlertTriangle className="h-4 w-4" />
            Common Mistakes to Avoid
          </div>
          <ul className="mt-3 list-disc space-y-1.5 pl-5 text-xs text-red-200/90">
            <li>
              <strong>Don&apos;t hardcode key:</strong> Always use{' '}
              <code className="font-mono">process.env.NEXT_PUBLIC_TRACKX_API_KEY</code> so you can rotate keys without
              code edits.
            </li>
            <li>
              <strong>Don&apos;t use localhost for live test:</strong> Mobile devices and external webhooks cannot reach{' '}
              <code className="font-mono">http://localhost:3000</code> — deploy to Vercel or use a tunnel.
            </li>
            <li>
              <strong>Don&apos;t forget Redeploy on Vercel:</strong> After adding{' '}
              <code className="font-mono">NEXT_PUBLIC_*</code> environment variables in Vercel Dashboard, trigger a new
              deployment so Next.js bakes them into the client bundle.
            </li>
          </ul>
        </div>
      </section>
    </div>
  );
}
