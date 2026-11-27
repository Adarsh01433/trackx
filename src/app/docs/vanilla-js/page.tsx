'use client';

import { CodeBlock } from '@/components/docs/code-block';
import { CopyAllButton } from '@/components/docs/copy-all-button';
import { DocsTestConnection } from '@/components/docs/docs-test-connection';

const CDN_SNIPPET = `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <title>My App</title>
    <script
      src="https://trackx-seven.vercel.app/sdk.js"
      data-api-key="tx_your_project_api_key"
    ></script>
  </head>
  <body>
    <button onclick="throw new Error('Button crashed!')">Test Error</button>
  </body>
</html>`;

const MANUAL_SNIPPET = `<script>
  try {
    riskyOperation();
  } catch (err) {
    window.TrackX && window.TrackX.captureError(err);
  }
</script>`;

export default function VanillaJsDocsPage() {
  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-zinc-50">Vanilla JS / HTML</h1>
          <p className="mt-1 text-sm text-zinc-400">
            Zero build step required. Drop a single <code className="font-mono text-zinc-200">&lt;script&gt;</code> tag
            into your HTML <code className="font-mono text-zinc-200">&lt;head&gt;</code>.
          </p>
        </div>
        <CopyAllButton fullSetup={CDN_SNIPPET} />
      </div>

      <section id="cdn-tag" className="space-y-2">
        <h2 className="text-lg font-semibold text-zinc-100">Single Script Tag</h2>
        <p className="text-sm text-zinc-400">
          Automatically captures global <code className="font-mono text-zinc-200">error</code> and{' '}
          <code className="font-mono text-zinc-200">unhandledrejection</code> events.
        </p>
        <CodeBlock language="html" filename="index.html" code={CDN_SNIPPET} />
      </section>

      <section id="manual-capture" className="space-y-2">
        <h2 className="text-lg font-semibold text-zinc-100">Manual Capture</h2>
        <p className="text-sm text-zinc-400">
          Use <code className="font-mono text-zinc-200">window.TrackX.captureError(err)</code> inside caught{' '}
          <code className="font-mono text-zinc-200">try/catch</code> blocks:
        </p>
        <CodeBlock language="html" filename="index.html" code={MANUAL_SNIPPET} />
        <DocsTestConnection />
      </section>
    </div>
  );
}
