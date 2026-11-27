'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Activity, AlertTriangle, RefreshCw } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { useProjects } from '@/components/project-provider';
import { EmptyState } from '@/components/empty-state';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { formatRelativeTime } from '@/lib/utils';
import type { Heartbeat, LogEntry, Project, TrackEvent } from '@/types/trackx';

interface ProjectUptimeSummary {
  project: Project;
  status: 'LIVE' | 'DOWN' | 'NO_DATA';
  lastPing: string | null;
  uptime24h: number | null;
  uptime7d: number | null;
  uptime30d: number | null;
}

function calcUptimePct(hbs: Heartbeat[], sinceMs: number): number | null {
  const filtered = hbs.filter((h) => new Date(h.created_at).getTime() >= sinceMs);
  if (filtered.length === 0) return null;
  const up = filtered.filter((h) => h.status === 'up').length;
  return Math.round((up / filtered.length) * 1000) / 10;
}

export default function UptimePage() {
  const supabase = createClient();
  const { projects, activeProject, loading: projLoading } = useProjects();

  const [allHeartbeats, setAllHeartbeats] = useState<Heartbeat[]>([]);
  const [slowApiLogs, setSlowApiLogs] = useState<LogEntry[]>([]);
  const [apiErrorEvents, setApiErrorEvents] = useState<TrackEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [checking, setChecking] = useState(false);

  const loadUptimeData = useCallback(async () => {
    if (projects.length === 0) {
      setLoading(false);
      return;
    }

    setLoading(true);
    const since30d = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
    const projectIds = projects.map((p) => p.id);

    const [hbRes, logsRes, eventsRes] = await Promise.all([
      supabase
        .from('heartbeats')
        .select('*')
        .in('project_id', projectIds)
        .gte('created_at', since30d)
        .order('created_at', { ascending: false })
        .limit(2000),
      activeProject
        ? supabase
            .from('logs')
            .select('*')
            .eq('project_id', activeProject.id)
            .gte('created_at', since30d)
            .order('created_at', { ascending: false })
            .limit(300)
        : Promise.resolve({ data: [] }),
      activeProject
        ? supabase
            .from('events')
            .select('*')
            .eq('project_id', activeProject.id)
            .gte('created_at', since30d)
            .order('created_at', { ascending: false })
            .limit(300)
        : Promise.resolve({ data: [] }),
    ]);

    setAllHeartbeats((hbRes.data as Heartbeat[]) || []);
    setSlowApiLogs((logsRes.data as LogEntry[]) || []);
    setApiErrorEvents((eventsRes.data as TrackEvent[]) || []);
    setLoading(false);
  }, [projects, activeProject, supabase]);

  const runWakeupCheck = useCallback(async () => {
    setChecking(true);
    await fetch('/api/uptime/check', { method: 'POST' }).catch(() => null);
    await loadUptimeData();
    setChecking(false);
  }, [loadUptimeData]);

  useEffect(() => {
    if (!projLoading) {
      runWakeupCheck();
    }
  }, [projLoading, runWakeupCheck]);

  const summaries: ProjectUptimeSummary[] = useMemo(() => {
    const now = Date.now();
    const ms24h = now - 24 * 60 * 60 * 1000;
    const ms7d = now - 7 * 24 * 60 * 60 * 1000;
    const ms30d = now - 30 * 24 * 60 * 60 * 1000;

    return projects.map((project) => {
      const hbs = allHeartbeats.filter((h) => h.project_id === project.id);
      const latest = hbs[0];
      let status: 'LIVE' | 'DOWN' | 'NO_DATA' = 'NO_DATA';

      if (latest) {
        const ageMs = now - new Date(latest.created_at).getTime();
        status = latest.status === 'down' || ageMs > 15 * 60 * 1000 ? 'DOWN' : 'LIVE';
      }

      return {
        project,
        status,
        lastPing: latest ? latest.created_at : null,
        uptime24h: calcUptimePct(hbs, ms24h),
        uptime7d: calcUptimePct(hbs, ms7d),
        uptime30d: calcUptimePct(hbs, ms30d),
      };
    });
  }, [projects, allHeartbeats]);

  const activeLatencyChart = useMemo(() => {
    if (!activeProject) return [];
    return allHeartbeats
      .filter((h) => h.project_id === activeProject.id && h.latency_ms > 0)
      .slice(0, 30)
      .reverse()
      .map((h) => ({
        time: new Date(h.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        latency: h.latency_ms,
      }));
  }, [allHeartbeats, activeProject]);

  const slowApis = useMemo(() => {
    const items: { url: string; method: string; latencyMs: number; statusCode?: number; createdAt: string }[] = [];

    slowApiLogs.forEach((l) => {
      const lat = l.metadata?.latencyMs;
      if (typeof lat === 'number' && lat > 1000) {
        items.push({
          url: String(l.metadata?.url || l.message),
          method: String(l.metadata?.method || 'API'),
          latencyMs: lat,
          statusCode: typeof l.metadata?.statusCode === 'number' ? l.metadata.statusCode : undefined,
          createdAt: l.created_at,
        });
      }
    });

    apiErrorEvents.forEach((e) => {
      const lat = e.metadata?.latencyMs;
      if (typeof lat === 'number' && lat > 1000) {
        items.push({
          url: String(e.metadata?.url || e.screen || 'API Request'),
          method: String(e.metadata?.method || 'API'),
          latencyMs: lat,
          statusCode: typeof e.metadata?.statusCode === 'number' ? e.metadata.statusCode : undefined,
          createdAt: e.created_at,
        });
      }
    });

    return items.sort((a, b) => b.latencyMs - a.latencyMs).slice(0, 15);
  }, [slowApiLogs, apiErrorEvents]);

  if (projLoading || loading) {
    return <div className="h-64 animate-pulse rounded-xl border border-zinc-800 bg-zinc-900/50" />;
  }

  if (!activeProject) return <EmptyState />;

  if (allHeartbeats.length === 0 && slowApis.length === 0) {
    return (
      <div className="space-y-5">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">Uptime & API Latency</h1>
          <p className="text-xs text-zinc-400">
            5-minute heartbeat monitoring, wakeup alerts (&gt;15m), and slow API detection (&gt;1000ms)
          </p>
        </div>
        <EmptyState apiKey={activeProject.api_key} />
      </div>
    );
  }

  const downSummaries = summaries.filter((s) => s.status === 'DOWN');

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">Uptime & API Latency</h1>
          <p className="text-xs text-zinc-400">
            5-minute heartbeat monitoring, wakeup alerts (&gt;15m), and slow API detection (&gt;1000ms)
          </p>
        </div>

        <Button size="sm" variant="outline" onClick={runWakeupCheck} disabled={checking} className="gap-1.5">
          <RefreshCw className={`h-3.5 w-3.5 ${checking ? 'animate-spin' : ''}`} />
          {checking ? 'Checking...' : 'Run Wakeup Check'}
        </Button>
      </div>

      {downSummaries.length > 0 && (
        <div className="rounded-xl border border-red-500/40 bg-red-500/10 p-4 text-red-300">
          <div className="flex items-center gap-2.5 text-sm font-semibold">
            <AlertTriangle className="h-5 w-5 text-red-400" />
            <span>App Down - Wakeup Needed: {downSummaries.map((d) => d.project.name).join(', ')}</span>
          </div>
          <p className="mt-1 text-xs text-red-300/80">
            No heartbeat received for more than 15 minutes. An unresolved issue has been created automatically.
          </p>
        </div>
      )}

      {/* All Projects Uptime Table */}
      <Card>
        <CardHeader>
          <CardTitle>Project Status Overview</CardTitle>
          <CardDescription>Live / Down status and uptime percentages across 24h, 7d, and 30d</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-zinc-800 text-zinc-400">
                  <th className="pb-2.5 font-medium">Project</th>
                  <th className="pb-2.5 font-medium">Status</th>
                  <th className="pb-2.5 font-medium">Last Ping</th>
                  <th className="pb-2.5 font-medium">24h</th>
                  <th className="pb-2.5 font-medium">7d</th>
                  <th className="pb-2.5 font-medium">30d</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800/70">
                {summaries.map((s) => (
                  <tr key={s.project.id} className="hover:bg-zinc-900/40">
                    <td className="py-3 font-medium text-zinc-100">{s.project.name}</td>
                    <td className="py-3">
                      {s.status === 'LIVE' ? (
                        <Badge variant="success">LIVE</Badge>
                      ) : s.status === 'DOWN' ? (
                        <Badge variant="danger">DOWN</Badge>
                      ) : (
                        <Badge variant="default">No Heartbeat</Badge>
                      )}
                    </td>
                    <td className="py-3 text-zinc-400">{s.lastPing ? formatRelativeTime(s.lastPing) : 'Never'}</td>
                    <td className="py-3 font-mono text-zinc-200">{s.uptime24h !== null ? `${s.uptime24h}%` : '—'}</td>
                    <td className="py-3 font-mono text-zinc-200">{s.uptime7d !== null ? `${s.uptime7d}%` : '—'}</td>
                    <td className="py-3 font-mono text-zinc-200">{s.uptime30d !== null ? `${s.uptime30d}%` : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* Latency Chart + Slow APIs */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Activity className="h-4 w-4 text-emerald-400" />
              Heartbeat Latency ({activeProject.name})
            </CardTitle>
            <CardDescription>Response latency in milliseconds</CardDescription>
          </CardHeader>
          <CardContent className="h-64">
            {activeLatencyChart.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={activeLatencyChart}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#27272a" />
                  <XAxis dataKey="time" stroke="#71717a" fontSize={11} />
                  <YAxis stroke="#71717a" fontSize={11} unit="ms" />
                  <Tooltip
                    contentStyle={{ backgroundColor: '#111114', border: '1px solid #27272a', borderRadius: 8 }}
                  />
                  <Line type="monotone" dataKey="latency" stroke="#10b981" strokeWidth={2} dot={{ r: 2 }} />
                </LineChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex h-full items-center justify-center text-xs text-zinc-500">
                No latency data yet — send heartbeats with latencyMs
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Slow APIs (&gt;1000ms)</CardTitle>
            <CardDescription>API requests exceeding 1 second response time</CardDescription>
          </CardHeader>
          <CardContent>
            {slowApis.length > 0 ? (
              <div className="max-h-60 space-y-2 overflow-y-auto">
                {slowApis.map((api, idx) => (
                  <div
                    key={idx}
                    className="flex items-center justify-between gap-3 rounded-lg border border-zinc-800 bg-zinc-950 p-3 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <Badge variant="warning">{api.method}</Badge>
                        {api.statusCode && <span className="font-mono text-zinc-400">{api.statusCode}</span>}
                      </div>
                      <p className="mt-1 truncate font-mono text-zinc-200">{api.url}</p>
                    </div>
                    <span className="shrink-0 font-mono font-semibold text-red-400">{api.latencyMs}ms</span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="flex h-52 items-center justify-center text-xs text-zinc-500">
                No slow API calls (&gt;1000ms) recorded yet.
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

