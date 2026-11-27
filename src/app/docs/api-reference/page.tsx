'use client';

import { useState } from 'react';
import { CodeBlock } from '@/components/docs/code-block';
import { useDocs } from '@/components/docs/docs-context';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';

const TRACK_REQ = `{
  "apiKey": "tx_your_project_api_key",
  "platform": "web",
  "type": "js_error",
  "message": "TypeError: Cannot read properties of undefined",
  "stack": "TypeError: Cannot read...\\n    at Checkout (/checkout:42:18)",
  "screen": "/checkout",
  "device": "Chrome 130",
  "os": "MacIntel",
  "appVersion": "1.2.0",
  "userId": "user_42",
  "breadcrumbs": [{ "category": "ui", "message": "Clicked Pay Now" }],
  "logs": [{ "level": "info", "message": "Cart total: $49" }]
}`;

const TRACK_RES = `{
  "success": true,
  "issueId": "f1a2b3c4-...",
  "eventId": "9e8d7c6b-...",
  "fingerprint": "a94a8fe5ccb19ba61c4c0873d391e987"
}`;

const LOGS_REQ = `{
  "apiKey": "tx_your_project_api_key",
  "level": "warn",
  "message": "API /api/workouts took 1420ms",
  "screen": "WorkoutPlayer",
  "timestamp": "2026-11-27T10:15:00.000Z",
  "metadata": { "latencyMs": 1420 }
}`;

const LOGS_RES = `{
  "success": true,
  "logId": "7a6b5c4d-..."
}`;

const HEARTBEAT_REQ = `{
  "apiKey": "tx_your_project_api_key",
  "appVersion": "1.2.0",
  "isAlive": true,
  "latencyMs": 85
}`;

const HEARTBEAT_RES = `{
  "success": true,
  "heartbeatId": "3c2b1a0f-...",
  "status": "up"
}`;

export default function ApiReferencePage() {
  const { selectedApiKey } = useDocs();
  const [tryResult, setTryResult] = useState<string | null>(null);

  const testEndpoint = async (endpoint: string, body: Record<string, unknown>) => {
    const key = selectedApiKey;
    if (!key) {
      setTryResult('Sign in and select a project first to run live API tests.');
      return;
    }
    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...body, apiKey: key }),
      });
      const json = await res.json();
      setTryResult(`${endpoint} -> HTTP ${res.status}: ${JSON.stringify(json)}`);
    } catch (err) {
      setTryResult(`${endpoint} failed: ${err instanceof Error ? err.message : 'Error'}`);
    }
  };

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-bold tracking-tight text-zinc-50">API Reference</h1>
        <p className="mt-1 text-sm text-zinc-400">
          HTTP ingestion endpoints authenticated via <code className="font-mono text-zinc-200">apiKey</code> in the JSON
          body or <code className="font-mono text-zinc-200">x-trackx-key</code> header.
        </p>
      </div>

      {tryResult && (
        <div className="rounded-lg border border-blue-500/30 bg-blue-500/10 px-3.5 py-2.5 font-mono text-xs text-blue-300">
          {tryResult}
        </div>
      )}

      {/* Endpoints Table */}
      <section id="endpoints" className="space-y-3">
        <h2 className="text-lg font-semibold text-zinc-100">Endpoints Overview</h2>
        <Card>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-zinc-800 text-zinc-400">
                    <th className="px-4 py-3 font-medium">Method</th>
                    <th className="px-4 py-3 font-medium">Endpoint</th>
                    <th className="px-4 py-3 font-medium">Purpose</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-800/70">
                  <tr>
                    <td className="px-4 py-3"><Badge variant="info">POST</Badge></td>
                    <td className="px-4 py-3 font-mono text-zinc-200">/api/track</td>
                    <td className="px-4 py-3 text-zinc-400">Ingest JS errors, native crashes, API errors &amp; UI/UX issues</td>
                  </tr>
                  <tr>
                    <td className="px-4 py-3"><Badge variant="info">POST</Badge></td>
                    <td className="px-4 py-3 font-mono text-zinc-200">/api/logs</td>
                    <td className="px-4 py-3 text-zinc-400">Stream structured logs (info, warn, error, debug) to Live Logs</td>
                  </tr>
                  <tr>
                    <td className="px-4 py-3"><Badge variant="info">POST</Badge></td>
                    <td className="px-4 py-3 font-mono text-zinc-200">/api/heartbeat</td>
                    <td className="px-4 py-3 text-zinc-400">5-minute uptime ping &amp; latency tracking</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      </section>

      <section id="post-track" className="space-y-2">
        <h2 className="text-lg font-semibold text-zinc-100">POST /api/track</h2>
        <p className="text-sm text-zinc-400">
          Validates with Zod (<code className="font-mono text-zinc-200">message &le; 5000</code> chars,{' '}
          <code className="font-mono text-zinc-200">stack &le; 20000</code> chars, HTML/script tags rejected) and groups
          by normalized fingerprint.
        </p>
        <CodeBlock
          language="json"
          filename="Request Body"
          code={TRACK_REQ}
          onTryIt={() =>
            testEndpoint('/api/track', {
              platform: 'web',
              type: 'js_error',
              message: 'API Reference Try-It Test Error',
              screen: '/docs/api-reference',
            })
          }
        />
        <CodeBlock language="json" filename="200 OK Response" code={TRACK_RES} />
      </section>

      <section id="post-logs" className="space-y-2">
        <h2 className="text-lg font-semibold text-zinc-100">POST /api/logs</h2>
        <CodeBlock
          language="json"
          filename="Request Body"
          code={LOGS_REQ}
          onTryIt={() =>
            testEndpoint('/api/logs', {
              level: 'info',
              message: 'API Reference Try-It Log',
              screen: '/docs/api-reference',
            })
          }
        />
        <CodeBlock language="json" filename="200 OK Response" code={LOGS_RES} />
      </section>

      <section id="post-heartbeat" className="space-y-2">
        <h2 className="text-lg font-semibold text-zinc-100">POST /api/heartbeat</h2>
        <CodeBlock
          language="json"
          filename="Request Body"
          code={HEARTBEAT_REQ}
          onTryIt={() =>
            testEndpoint('/api/heartbeat', {
              appVersion: '1.0.0',
              isAlive: true,
              latencyMs: 45,
            })
          }
        />
        <CodeBlock language="json" filename="200 OK Response" code={HEARTBEAT_RES} />
      </section>

      {/* Rate Limits & Error Codes */}
      <section id="rate-limits" className="space-y-3">
        <h2 className="text-lg font-semibold text-zinc-100">Rate Limits &amp; Error Codes</h2>
        <p className="text-sm text-zinc-400">
          Each API Key is limited to <strong>100 requests per minute</strong>. Exceeding this limit returns{' '}
          <code className="font-mono text-zinc-200">429 Too Many Requests</code> with a{' '}
          <code className="font-mono text-zinc-200">Retry-After</code> header.
        </p>

        <Card>
          <CardContent className="p-0">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-zinc-800 text-zinc-400">
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 font-medium">Meaning</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800/70">
                <tr>
                  <td className="px-4 py-3"><Badge variant="warning">400</Badge></td>
                  <td className="px-4 py-3 text-zinc-300">Invalid JSON, field length exceeded, or HTML/script tags detected</td>
                </tr>
                <tr>
                  <td className="px-4 py-3"><Badge variant="danger">401</Badge></td>
                  <td className="px-4 py-3 text-zinc-300">Missing or invalid API Key (or old regenerated key)</td>
                </tr>
                <tr>
                  <td className="px-4 py-3"><Badge variant="warning">429</Badge></td>
                  <td className="px-4 py-3 text-zinc-300">Rate limit exceeded (&gt;100 requests/minute per API Key)</td>
                </tr>
                <tr>
                  <td className="px-4 py-3"><Badge variant="danger">500</Badge></td>
                  <td className="px-4 py-3 text-zinc-300">Internal server or database error (SDK retries 3x automatically)</td>
                </tr>
              </tbody>
            </table>
          </CardContent>
        </Card>
      </section>
    </div>
  );
}
