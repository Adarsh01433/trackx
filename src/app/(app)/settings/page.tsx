'use client';

import { useEffect, useState } from 'react';
import { Check, Copy, KeyRound, RefreshCw, Save } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { useProjects } from '@/components/project-provider';
import { EmptyState } from '@/components/empty-state';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { maskApiKey } from '@/lib/utils';

function generateNewApiKey(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `trx_${hex}`;
}

export default function SettingsPage() {
  const supabase = createClient();
  const { activeProject, refreshProjects } = useProjects();

  const [name, setName] = useState('');
  const [trackingEnabled, setTrackingEnabled] = useState(true);
  const [retentionDays, setRetentionDays] = useState(30);
  const [alertEmail, setAlertEmail] = useState('');
  const [spikeAlertEnabled, setSpikeAlertEnabled] = useState(true);
  const [saving, setSaving] = useState(false);
  const [regenerating, setRegenerating] = useState(false);
  const [copiedKey, setCopiedKey] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    if (activeProject) {
      setName(activeProject.name);
      setTrackingEnabled(activeProject.tracking_enabled);
      setRetentionDays(activeProject.retention_days);
      setAlertEmail(activeProject.alert_email || '');
      setMessage(null);
    }
  }, [activeProject]);

  if (!activeProject) {
    return <EmptyState title="No data yet, Connect SDK" description="Create a project first to configure settings." />;
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMessage(null);

    const { error } = await supabase
      .from('projects')
      .update({
        name: name.trim() || activeProject.name,
        tracking_enabled: trackingEnabled,
        retention_days: Number(retentionDays) || 30,
        alert_email: alertEmail.trim() || null,
      })
      .eq('id', activeProject.id);

    if (error) {
      setMessage({ type: 'error', text: error.message });
    } else {
      await refreshProjects();
      setMessage({ type: 'success', text: 'Project settings saved.' });
    }
    setSaving(false);
  };

  const handleRegenerateKey = async () => {
    if (
      !confirm(
        `Regenerate API Key for "${activeProject.name}"? The old API key will stop working immediately.`
      )
    ) {
      return;
    }

    setRegenerating(true);
    setMessage(null);
    const nextKey = generateNewApiKey();

    const { error } = await supabase
      .from('projects')
      .update({ api_key: nextKey })
      .eq('id', activeProject.id);

    if (error) {
      setMessage({ type: 'error', text: error.message });
    } else {
      await refreshProjects();
      setMessage({
        type: 'success',
        text: 'API Key regenerated. The previous key has been invalidated immediately.',
      });
    }
    setRegenerating(false);
  };

  const handleCopyKey = async () => {
    await navigator.clipboard.writeText(activeProject.api_key);
    setCopiedKey(true);
    setTimeout(() => setCopiedKey(false), 2000);
  };

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">Project Settings</h1>
        <p className="text-xs text-zinc-400">
          Configure tracking, data retention, API key, and alert notifications for {activeProject.name}
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>General & Telemetry</CardTitle>
          <CardDescription>Changes apply immediately to incoming SDK requests</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSave} className="space-y-5">
            {message && (
              <div
                className={`rounded-md border px-3 py-2 text-xs ${
                  message.type === 'success'
                    ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-400'
                    : 'border-red-500/30 bg-red-500/10 text-red-400'
                }`}
              >
                {message.text}
              </div>
            )}

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-zinc-300" htmlFor="proj-name">
                Project Name
              </label>
              <Input id="proj-name" value={name} onChange={(e) => setName(e.target.value)} required />
            </div>

            <div className="flex items-center justify-between rounded-lg border border-zinc-800 bg-zinc-950 p-3.5">
              <div>
                <p className="text-sm font-medium text-zinc-100">Enable Tracking</p>
                <p className="text-xs text-zinc-500">Pause or resume error, log, and heartbeat ingestion</p>
              </div>
              <input
                type="checkbox"
                checked={trackingEnabled}
                onChange={(e) => setTrackingEnabled(e.target.checked)}
                className="h-4 w-4 accent-emerald-500"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-zinc-300" htmlFor="retention">
                Retention Days
              </label>
              <Input
                id="retention"
                type="number"
                min={1}
                max={365}
                value={retentionDays}
                onChange={(e) => setRetentionDays(Number(e.target.value))}
              />
              <p className="text-[11px] text-zinc-500">Number of days to retain events and logs (1–365)</p>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-zinc-300" htmlFor="alert-email">
                Alert Email
              </label>
              <Input
                id="alert-email"
                type="email"
                placeholder="alerts@company.com"
                value={alertEmail}
                onChange={(e) => setAlertEmail(e.target.value)}
              />
              <p className="text-[11px] text-zinc-500">Recipient email for wakeup & critical crash alerts</p>
            </div>

            <div className="flex items-center justify-between rounded-lg border border-zinc-800 bg-zinc-950 p-3.5">
              <div>
                <p className="text-sm font-medium text-zinc-100">Error Spike Email Alert</p>
                <p className="text-xs text-zinc-500">Alert me if &gt;10 errors in 1 hour</p>
              </div>
              <input
                type="checkbox"
                checked={spikeAlertEnabled}
                onChange={(e) => setSpikeAlertEnabled(e.target.checked)}
                className="h-4 w-4 accent-emerald-500"
              />
            </div>

            <Button type="submit" disabled={saving} className="gap-2">
              <Save className="h-4 w-4" />
              {saving ? 'Saving...' : 'Save Settings'}
            </Button>
          </form>
        </CardContent>
      </Card>

      {/* API Key Management */}
      <Card className="border-zinc-800">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <KeyRound className="h-4 w-4 text-zinc-400" />
            API Key Management
          </CardTitle>
          <CardDescription>
            Regenerating invalidates the old key immediately for all SDK clients.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-zinc-800 bg-zinc-950 p-3.5">
            <div>
              <p className="text-[11px] text-zinc-500">Current API Key (Masked)</p>
              <p className="mt-1 font-mono text-sm text-emerald-400">{maskApiKey(activeProject.api_key)}</p>
            </div>
            <div className="flex items-center gap-2">
              <Button type="button" size="sm" variant="outline" onClick={handleCopyKey} className="gap-1.5 text-xs">
                {copiedKey ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                {copiedKey ? 'Copied' : 'Copy'}
              </Button>
              <Button
                type="button"
                size="sm"
                variant="destructive"
                onClick={handleRegenerateKey}
                disabled={regenerating}
                className="gap-1.5 text-xs"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${regenerating ? 'animate-spin' : ''}`} />
                {regenerating ? 'Regenerating...' : 'Regenerate API Key'}
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
