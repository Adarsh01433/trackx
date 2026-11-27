'use client';

import { useState } from 'react';
import { Check, Copy, Terminal } from 'lucide-react';
import { TestConnectionButton } from '@/components/test-connection-button';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { getDsn, maskApiKey } from '@/lib/utils';

interface EmptyStateProps {
  apiKey?: string;
  title?: string;
  description?: string;
  onTestSuccess?: () => void;
}

export function EmptyState({
  apiKey = 'YOUR_API_KEY',
  title = 'Waiting for SDK',
  description = 'Drop in the TrackX Universal SDK (Web, Capacitor, or React Native / Expo) with your API Key, or click Test Connection to verify right now.',
  onTestSuccess,
}: EmptyStateProps) {
  const [copied, setCopied] = useState(false);
  const dsn = getDsn(apiKey);
  const maskedKey = apiKey === 'YOUR_API_KEY' ? apiKey : maskApiKey(apiKey);
  const maskedDsn = apiKey === 'YOUR_API_KEY' ? dsn : getDsn(maskedKey);

  const snippet = `import { initTrackX } from './sdk/trackx';

// Works on Web, Capacitor (Ionic), and React Native / Expo
initTrackX({
  apiKey: '${apiKey}',
  dsn: '${dsn}',
});`;

  const displaySnippet = `import { initTrackX } from './sdk/trackx';

// Works on Web, Capacitor (Ionic), and React Native / Expo
initTrackX({
  apiKey: '${maskedKey}',
  dsn: '${maskedDsn}',
});`;

  const handleCopy = async () => {
    await navigator.clipboard.writeText(snippet);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <Card className="border-dashed border-zinc-800 bg-zinc-950/60">
      <CardContent className="flex flex-col items-center justify-center py-10 text-center">
        <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-full border border-zinc-800 bg-zinc-900 text-zinc-400">
          <Terminal className="h-5 w-5" />
        </div>
        <h3 className="text-base font-semibold text-zinc-100">{title}</h3>
        <p className="mt-1 max-w-md text-xs text-zinc-400">{description}</p>

        {apiKey && apiKey !== 'YOUR_API_KEY' && (
          <div className="mt-4">
            <TestConnectionButton apiKey={apiKey} onSuccess={onTestSuccess} label="LIVE Test Connection" />
          </div>
        )}

        <div className="mt-5 w-full max-w-xl text-left">
          <div className="flex items-center justify-between rounded-t-lg border border-b-0 border-zinc-800 bg-zinc-900/90 px-3 py-2">
            <span className="font-mono text-[11px] text-zinc-400">App.tsx (React Native / Expo)</span>
            <Button variant="ghost" size="sm" onClick={handleCopy} className="h-7 gap-1.5 px-2 text-xs">
              {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? 'Copied' : 'Copy'}
            </Button>
          </div>
          <pre className="overflow-x-auto rounded-b-lg border border-zinc-800 bg-[#0c0c0f] p-3.5 font-mono text-xs leading-relaxed text-zinc-200">
            <code>{displaySnippet}</code>
          </pre>
        </div>
      </CardContent>
    </Card>
  );
}

