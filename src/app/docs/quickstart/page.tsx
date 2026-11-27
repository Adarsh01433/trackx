'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Check, CheckCircle2, Copy, Play } from 'lucide-react';
import { CodeBlock } from '@/components/docs/code-block';
import { CopyAllButton } from '@/components/docs/copy-all-button';
import { useDocs } from '@/components/docs/docs-context';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { maskApiKey } from '@/lib/utils';

export default function QuickstartPage() {
  const { projects, selectedApiKey, setSelectedApiKey } = useDocs();
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [installTab, setInstallTab] = useState<'npm' | 'copy'>('copy');
  const [manualKey, setManualKey] = useState('');
  const [copiedKey, setCopiedKey] = useState(false);
  const [verifyState, setVerifyState] = useState<'idle' | 'testing' | 'ok' | 'fail'>('idle');
  const [verifyMsg, setVerifyMsg] = useState('');

  const activeKey = manualKey.trim() || selectedApiKey || 'tx_your_api_key';
  const progressPct = step === 1 ? 33 : step === 2 ? 66 : 100;

  const sdkInitCode = `import { initTrackX } from '@/lib/trackx-client';

initTrackX({
  apiKey: process.env.NEXT_PUBLIC_TRACKX_API_KEY,
  apiUrl: process.env.NEXT_PUBLIC_TRACKX_API_URL,
});`;

  const npmInstallCode = `npm install @trackx/sdk
# Or copy src/lib/trackx-client.js directly into your project`;

  const handleCopyKey = async () => {
    await navigator.clipboard.writeText(activeKey);
    setCopiedKey(true);
    setTimeout(() => setCopiedKey(false), 1800);
  };

  const handleVerify = async () => {
    setStep(3);
    setVerifyState('testing');
    setVerifyMsg('');
    try {
      const res = await fetch('/api/track', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          apiKey: activeKey,
          platform: 'web',
          type: 'js_error',
          message: 'Quickstart Verification Event',
          stack: 'Error: Quickstart Verification Event\n    at QuickstartPage (/docs/quickstart:1:1)',
          screen: '/docs/quickstart',
          device: navigator.userAgent.slice(0, 80),
          os: navigator.platform || 'Web',
          appVersion: '1.0.0',
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setVerifyState('fail');
        setVerifyMsg(data.error || `HTTP ${res.status}`);
        return;
      }
      setVerifyState('ok');
      setVerifyMsg(`Success! Issue ID: ${data.issueId}`);
    } catch (err) {
      setVerifyState('fail');
      setVerifyMsg(err instanceof Error ? err.message : 'Network error');
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-zinc-50">Quickstart</h1>
          <p className="mt-1 text-sm text-zinc-400">Connect your first app to TrackX in 3 simple steps.</p>
        </div>
        <CopyAllButton fullSetup={`${npmInstallCode}\n\n${sdkInitCode}`} />
      </div>

      {/* Progress Bar */}
      <div className="space-y-2 rounded-xl border border-zinc-800 bg-[#111114] p-4">
        <div className="flex items-center justify-between text-xs">
          <span className="font-medium text-zinc-200">Setup Progress</span>
          <span className="font-mono text-blue-400">{progressPct}%</span>
        </div>
        <div className="h-2 w-full overflow-hidden rounded-full bg-zinc-800">
          <div
            className="h-full rounded-full bg-blue-500 transition-all duration-300"
            style={{ width: `${progressPct}%` }}
          />
        </div>
        <div className="flex justify-between pt-1 text-[11px] text-zinc-500">
          <button type="button" onClick={() => setStep(1)} className={step >= 1 ? 'text-zinc-200 font-medium' : ''}>
            1. Create Project
          </button>
          <button type="button" onClick={() => setStep(2)} className={step >= 2 ? 'text-zinc-200 font-medium' : ''}>
            2. Install SDK
          </button>
          <button type="button" onClick={() => setStep(3)} className={step >= 3 ? 'text-zinc-200 font-medium' : ''}>
            3. Verify
          </button>
        </div>
      </div>

      {/* Step 1 */}
      <section id="step-1" className="space-y-3">
        <h2 className="text-lg font-semibold text-zinc-100">1. Create Project &amp; Copy API Key</h2>
        <p className="text-sm text-zinc-400">
          Each app (e.g. AI Workout, SKN Explorer) gets its own API Key in{' '}
          <Link href="/projects" className="text-blue-400 underline underline-offset-4">
            Projects &amp; SDK
          </Link>
          .
        </p>

        <Card>
          <CardContent className="space-y-4 p-4">
            <div className="rounded-lg border border-dashed border-zinc-700 bg-zinc-950 p-4">
              <p className="text-[11px] uppercase tracking-wider text-zinc-500">Project Preview</p>
              <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
                {projects.length > 0 ? (
                  <select
                    value={selectedApiKey}
                    onChange={(e) => {
                      setSelectedApiKey(e.target.value);
                      setStep(2);
                    }}
                    className="h-8 rounded-md border border-zinc-800 bg-zinc-900 px-2.5 text-xs text-zinc-100"
                  >
                    {projects.map((p) => (
                      <option key={p.id} value={p.api_key}>
                        {p.name} ({maskApiKey(p.api_key)})
                      </option>
                    ))}
                  </select>
                ) : (
                  <Input
                    value={manualKey}
                    onChange={(e) => setManualKey(e.target.value)}
                    placeholder="Paste your API Key (tx_...)"
                    className="max-w-xs font-mono text-xs"
                  />
                )}
                <Button type="button" size="sm" variant="outline" onClick={handleCopyKey} className="gap-1.5 text-xs">
                  {copiedKey ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                  {copiedKey ? 'Copied Key' : 'Copy API Key'}
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      </section>

      {/* Step 2 */}
      <section id="step-2" className="space-y-3">
        <h2 className="text-lg font-semibold text-zinc-100">2. Install SDK</h2>
        <div className="inline-flex rounded-lg border border-zinc-800 bg-zinc-900/70 p-0.5">
          <button
            type="button"
            onClick={() => {
              setInstallTab('copy');
              setStep(2);
            }}
            className={`rounded-md px-3 py-1 text-xs font-medium ${
              installTab === 'copy' ? 'bg-zinc-800 text-zinc-50' : 'text-zinc-400'
            }`}
          >
            Copy-Paste File
          </button>
          <button
            type="button"
            onClick={() => {
              setInstallTab('npm');
              setStep(2);
            }}
            className={`rounded-md px-3 py-1 text-xs font-medium ${
              installTab === 'npm' ? 'bg-zinc-800 text-zinc-50' : 'text-zinc-400'
            }`}
          >
            npm
          </button>
        </div>

        {installTab === 'npm' ? (
          <CodeBlock language="bash" filename="Terminal" code={npmInstallCode} />
        ) : (
          <CodeBlock language="js" filename="src/app/init-trackx.js" code={sdkInitCode} />
        )}
      </section>

      {/* Step 3 */}
      <section id="step-3" className="space-y-3">
        <h2 className="text-lg font-semibold text-zinc-100">3. Verify Connection</h2>
        <p className="text-sm text-zinc-400">
          Click <strong>Test Connection</strong> to send a real error event to your selected project.
        </p>

        <div className="flex flex-wrap items-center gap-3">
          <Button type="button" onClick={handleVerify} disabled={verifyState === 'testing'} className="gap-2">
            <Play className="h-3.5 w-3.5" />
            {verifyState === 'testing' ? 'Testing...' : 'Test Connection'}
          </Button>
          <Link href="/issues">
            <Button type="button" variant="outline">
              Open Issues Dashboard
            </Button>
          </Link>
        </div>

        {verifyState === 'ok' && (
          <div className="inline-flex items-center gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-400">
            <CheckCircle2 className="h-4 w-4" />
            {verifyMsg}
          </div>
        )}

        {verifyState === 'fail' && (
          <div className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-400">
            {verifyMsg}
          </div>
        )}
      </section>
    </div>
  );
}
