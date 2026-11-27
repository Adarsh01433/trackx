'use client';

import { useState } from 'react';
import { CheckCircle2, Radio } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface TestConnectionButtonProps {
  apiKey?: string;
  onSuccess?: () => void;
  label?: string;
}

export function TestConnectionButton({
  apiKey,
  onSuccess,
  label = 'Test Connection',
}: TestConnectionButtonProps) {
  const [status, setStatus] = useState<'idle' | 'testing' | 'connected' | 'error'>('idle');
  const [errorMsg, setErrorMsg] = useState('');

  const handleTest = async () => {
    if (!apiKey) {
      setStatus('error');
      setErrorMsg('No API Key');
      return;
    }

    setStatus('testing');
    setErrorMsg('');
    try {
      const start = performance.now();
      const [hbRes, trackRes, logRes] = await Promise.all([
        fetch('/api/heartbeat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            apiKey,
            status: 'alive',
            isAlive: true,
            latency_ms: Math.max(5, Math.round(performance.now() - start)),
            appVersion: '1.0.0',
          }),
        }),
        fetch('/api/track', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            apiKey,
            platform: 'web',
            type: 'js_error',
            message: 'TrackX SDK Connection Verified',
            stack: 'Error: TrackX SDK Connection Verified\n    at TestConnection (/sdk/verify:1:1)',
            screen: '/dashboard',
            device: typeof navigator !== 'undefined' ? navigator.userAgent.slice(0, 80) : 'Browser',
            os: typeof navigator !== 'undefined' ? navigator.platform : 'Web',
            appVersion: '1.0.0',
            breadcrumbs: [
              { category: 'init', message: 'TrackX SDK initialized', timestamp: new Date().toISOString() },
              { category: 'click', message: 'User clicked Test Connection', timestamp: new Date().toISOString() },
            ],
            logs: [{ level: 'info', message: 'Verifying TrackX SDK pipeline', timestamp: new Date().toISOString() }],
          }),
        }),
        fetch('/api/logs', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            apiKey,
            level: 'info',
            message: 'TrackX SDK connection verified successfully',
            screen: '/dashboard',
            metadata: { platform: 'web' },
          }),
        }),
      ]);

      if (!hbRes.ok || !trackRes.ok || !logRes.ok) {
        const errData = await trackRes.json().catch(() => ({}));
        setStatus('error');
        setErrorMsg(errData.error || 'Connection failed');
        return;
      }

      setStatus('connected');
      if (onSuccess) onSuccess();
      setTimeout(() => setStatus('idle'), 4000);
    } catch (err) {
      setStatus('error');
      setErrorMsg(err instanceof Error ? err.message : 'Network error');
    }
  };

  return (
    <div className="inline-flex items-center gap-2">
      <Button
        type="button"
        size="sm"
        variant={status === 'connected' ? 'outline' : 'secondary'}
        onClick={handleTest}
        disabled={status === 'testing' || !apiKey}
        className={`gap-1.5 text-xs ${
          status === 'connected' ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-400' : ''
        }`}
      >
        {status === 'connected' ? (
          <>
            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
            Connected
          </>
        ) : (
          <>
            <Radio className={`h-3.5 w-3.5 ${status === 'testing' ? 'animate-pulse text-blue-400' : ''}`} />
            {status === 'testing' ? 'Testing...' : label}
          </>
        )}
      </Button>
      {status === 'error' && <span className="text-xs text-red-400">{errorMsg}</span>}
    </div>
  );
}
