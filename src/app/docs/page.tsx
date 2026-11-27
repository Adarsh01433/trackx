'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  Activity,
  ArrowRight,
  CheckCircle2,
  Cloud,
  Globe,
  Layers,
  LayoutDashboard,
  Play,
  Smartphone,
  Terminal,
} from 'lucide-react';
import { useDocs } from '@/components/docs/docs-context';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';

export default function DocsOverviewPage() {
  const { selectedApiKey } = useDocs();
  const [demoKey, setDemoKey] = useState('');
  const [status, setStatus] = useState<'idle' | 'sending' | 'connected' | 'error'>('idle');
  const [errorMsg, setErrorMsg] = useState('');

  const effectiveKey = demoKey.trim() || selectedApiKey;

  const handleLiveDemo = async () => {
    if (!effectiveKey) {
      setStatus('error');
      setErrorMsg('Enter an API Key or sign in to a project first.');
      return;
    }

    setStatus('sending');
    setErrorMsg('');
    try {
      const res = await fetch('/api/track', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          apiKey: effectiveKey,
          platform: 'web',
          type: 'js_error',
          message: 'TrackX Docs Live Demo Test Error',
          stack: 'Error: TrackX Docs Live Demo Test Error\n    at DocsOverviewPage (/docs:1:1)',
          screen: '/docs',
          device: navigator.userAgent.slice(0, 80),
          os: navigator.platform || 'Web',
          appVersion: '1.0.0',
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setStatus('error');
        setErrorMsg(data.error || `HTTP ${res.status}`);
        return;
      }
      setStatus('connected');
    } catch (err) {
      setStatus('error');
      setErrorMsg(err instanceof Error ? err.message : 'Network error');
    }
  };

  return (
    <div className="space-y-10">
      {/* Hero */}
      <section id="hero" className="space-y-4">
        <Badge variant="info">Documentation</Badge>
        <h1 className="text-3xl font-bold tracking-tight text-zinc-50 sm:text-4xl">TrackX in 5 minutes</h1>
        <p className="text-sm leading-relaxed text-zinc-400">
          Capture JavaScript errors, React render crashes, API failures, dead clicks, live logs, and 5-minute
          heartbeats across Web, Capacitor, and React Native apps using one unified API key.
        </p>
        <div className="flex flex-wrap gap-3 pt-1">
          <Link href="/docs/quickstart">
            <Button className="gap-2">
              Start Quickstart <ArrowRight className="h-4 w-4" />
            </Button>
          </Link>
          <Link href="/docs/api-reference">
            <Button variant="outline">API Reference</Button>
          </Link>
        </div>
      </section>

      {/* 3 Platform Cards */}
      <section id="platforms" className="space-y-4">
        <h2 className="text-lg font-semibold tracking-tight text-zinc-100">Supported Platforms</h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <Link href="/docs/nextjs" className="group">
            <Card className="h-full transition-colors group-hover:border-blue-500/50">
              <CardHeader>
                <div className="mb-2 flex h-9 w-9 items-center justify-center rounded-lg bg-blue-500/10 text-blue-400">
                  <Globe className="h-5 w-5" />
                </div>
                <CardTitle>Web (Next.js / React)</CardTitle>
                <CardDescription>
                  Auto-captures window.onerror, unhandled rejections, fetch &ge;400, dead clicks &amp; Error Boundary.
                </CardDescription>
              </CardHeader>
            </Card>
          </Link>

          <Link href="/docs/react-native" className="group">
            <Card className="h-full transition-colors group-hover:border-emerald-500/50">
              <CardHeader>
                <div className="mb-2 flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-400">
                  <Smartphone className="h-5 w-5" />
                </div>
                <CardTitle>Mobile (React Native / Expo)</CardTitle>
                <CardDescription>
                  Hooks ErrorUtils.setGlobalHandler, AsyncStorage offline queue, and 5-min heartbeats.
                </CardDescription>
              </CardHeader>
            </Card>
          </Link>

          <Link href="/docs/capacitor" className="group">
            <Card className="h-full transition-colors group-hover:border-purple-500/50">
              <CardHeader>
                <div className="mb-2 flex h-9 w-9 items-center justify-center rounded-lg bg-purple-500/10 text-purple-400">
                  <Layers className="h-5 w-5" />
                </div>
                <CardTitle>Capacitor (Ionic)</CardTitle>
                <CardDescription>
                  Detects native platform via @capacitor/device &amp; @capacitor/app with WebView error hooks.
                </CardDescription>
              </CardHeader>
            </Card>
          </Link>
        </div>
      </section>

      {/* CSS Architecture Diagram */}
      <section id="architecture" className="space-y-4">
        <h2 className="text-lg font-semibold tracking-tight text-zinc-100">How TrackX Works</h2>
        <div className="rounded-xl border border-zinc-800 bg-[#111114] p-6">
          <div className="flex flex-col items-center justify-between gap-4 md:flex-row">
            {/* Step 1 */}
            <div className="flex w-full flex-col items-center rounded-xl border border-zinc-800 bg-zinc-950 p-4 text-center md:w-40">
              <Smartphone className="mb-2 h-6 w-6 text-blue-400" />
              <span className="text-xs font-semibold text-zinc-100">Your App</span>
              <span className="mt-0.5 text-[10px] text-zinc-500">Web / Expo / Ionic</span>
            </div>

            <div className="flex items-center gap-1 text-zinc-600">
              <span className="h-1.5 w-1.5 animate-ping rounded-full bg-blue-500" />
              <div className="h-0.5 w-8 bg-gradient-to-r from-blue-500/50 to-emerald-500/50 md:w-10" />
              <ArrowRight className="h-4 w-4 text-zinc-400" />
            </div>

            {/* Step 2 */}
            <div className="flex w-full flex-col items-center rounded-xl border border-zinc-800 bg-zinc-950 p-4 text-center md:w-40">
              <Terminal className="mb-2 h-6 w-6 text-emerald-400" />
              <span className="text-xs font-semibold text-zinc-100">TrackX SDK</span>
              <span className="mt-0.5 text-[10px] text-zinc-500">Auto-catch &amp; Queue</span>
            </div>

            <div className="flex items-center gap-1 text-zinc-600">
              <span className="h-1.5 w-1.5 animate-ping rounded-full bg-emerald-500" />
              <div className="h-0.5 w-8 bg-gradient-to-r from-emerald-500/50 to-purple-500/50 md:w-10" />
              <ArrowRight className="h-4 w-4 text-zinc-400" />
            </div>

            {/* Step 3 */}
            <div className="flex w-full flex-col items-center rounded-xl border border-zinc-800 bg-zinc-950 p-4 text-center md:w-40">
              <Cloud className="mb-2 h-6 w-6 text-purple-400" />
              <span className="text-xs font-semibold text-zinc-100">TrackX Cloud</span>
              <span className="mt-0.5 text-[10px] text-zinc-500">Zod + Fingerprint</span>
            </div>

            <div className="flex items-center gap-1 text-zinc-600">
              <span className="h-1.5 w-1.5 animate-ping rounded-full bg-purple-500" />
              <div className="h-0.5 w-8 bg-gradient-to-r from-purple-500/50 to-amber-500/50 md:w-10" />
              <ArrowRight className="h-4 w-4 text-zinc-400" />
            </div>

            {/* Step 4 */}
            <div className="flex w-full flex-col items-center rounded-xl border border-zinc-800 bg-zinc-950 p-4 text-center md:w-40">
              <LayoutDashboard className="mb-2 h-6 w-6 text-amber-400" />
              <span className="text-xs font-semibold text-zinc-100">Dashboard</span>
              <span className="mt-0.5 text-[10px] text-zinc-500">Issues, Logs, Uptime</span>
            </div>
          </div>
        </div>
      </section>

      {/* Live Demo */}
      <section id="live-demo" className="space-y-4">
        <h2 className="text-lg font-semibold tracking-tight text-zinc-100">Live Demo</h2>
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Activity className="h-4 w-4 text-blue-400" />
              Send a Real Test Event
            </CardTitle>
            <CardDescription>
              Sends a real POST request to <code className="font-mono text-zinc-300">/api/track</code> and verifies
              your project connection.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex flex-wrap items-center gap-3">
              <Input
                value={demoKey}
                onChange={(e) => setDemoKey(e.target.value)}
                placeholder={selectedApiKey ? 'Using active project API key (or paste another)' : 'Paste your project API key (tx_...)'}
                className="max-w-sm font-mono text-xs"
              />
              <Button onClick={handleLiveDemo} disabled={status === 'sending'} className="gap-2">
                <Play className="h-3.5 w-3.5" />
                {status === 'sending' ? 'Sending...' : 'Send Test Error'}
              </Button>
            </div>

            {status === 'connected' && (
              <div className="inline-flex items-center gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs font-medium text-emerald-400">
                <CheckCircle2 className="h-4 w-4" />
                Connected! Test error ingested — check your Issues tab.
              </div>
            )}

            {status === 'error' && (
              <div className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-400">
                {errorMsg}
              </div>
            )}
          </CardContent>
        </Card>
      </section>
    </div>
  );
}
