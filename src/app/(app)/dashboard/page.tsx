'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Activity, AlertOctagon, Clock, Flame, Users } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { useProjects } from '@/components/project-provider';
import { EmptyState } from '@/components/empty-state';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { formatRelativeTime, getDateRangeStart, matchesPlatformFilter } from '@/lib/utils';
import type { Heartbeat, Issue, LogEntry, TrackEvent } from '@/types/trackx';

const PIE_COLORS = ['#ef4444', '#f59e0b', '#3b82f6', '#10b981', '#a855f7', '#ec4899'];

export default function DashboardPage() {
  const supabase = createClient();
  const { activeProject, dateRange, platformFilter, loading: projectsLoading } = useProjects();

  const [issues, setIssues] = useState<Issue[]>([]);
  const [events, setEvents] = useState<TrackEvent[]>([]);
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [heartbeats, setHeartbeats] = useState<Heartbeat[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!activeProject) {
      setLoading(false);
      return;
    }

    let cancelled = false;
    const fetchAll = async () => {
      setLoading(true);
      const since = getDateRangeStart(dateRange).toISOString();

      const [issuesRes, eventsRes, logsRes, hbRes] = await Promise.all([
        supabase
          .from('issues')
          .select('*')
          .eq('project_id', activeProject.id)
          .gte('last_seen', since)
          .order('last_seen', { ascending: false })
          .limit(50),
        supabase
          .from('events')
          .select('*')
          .eq('project_id', activeProject.id)
          .gte('created_at', since)
          .order('created_at', { ascending: true })
          .limit(1000),
        supabase
          .from('logs')
          .select('*')
          .eq('project_id', activeProject.id)
          .gte('created_at', since)
          .order('created_at', { ascending: false })
          .limit(500),
        supabase
          .from('heartbeats')
          .select('*')
          .eq('project_id', activeProject.id)
          .gte('created_at', since)
          .order('created_at', { ascending: false })
          .limit(500),
      ]);

      if (cancelled) return;
      setIssues((issuesRes.data as Issue[]) || []);
      setEvents((eventsRes.data as TrackEvent[]) || []);
      setLogs((logsRes.data as LogEntry[]) || []);
      setHeartbeats((hbRes.data as Heartbeat[]) || []);
      setLoading(false);
    };

    fetchAll();
    return () => {
      cancelled = true;
    };
  }, [activeProject, dateRange, supabase]);

  const filteredIssues = useMemo(
    () => issues.filter((i) => matchesPlatformFilter(i.platform, platformFilter)),
    [issues, platformFilter]
  );

  const filteredEvents = useMemo(
    () => events.filter((e) => matchesPlatformFilter(e.platform, platformFilter)),
    [events, platformFilter]
  );

  const filteredLogs = useMemo(
    () =>
      platformFilter === 'all'
        ? logs
        : logs.filter((l) => matchesPlatformFilter(l.metadata?.platform as string | undefined, platformFilter)),
    [logs, platformFilter]
  );

  const metrics = useMemo(() => {
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);

    const errorsToday = filteredEvents.filter((e) => new Date(e.created_at) >= startOfToday).length;
    const totalCrashes = filteredIssues
      .filter((i) => i.type === 'native_crash' || i.type === 'js_error')
      .reduce((sum, i) => sum + (i.count || 1), 0);

    const uniqueUsers = new Set(filteredEvents.map((e) => e.user_id).filter(Boolean)).size;

    const loadTimes: number[] = [];
    filteredEvents.forEach((e) => {
      const lt = e.metadata?.loadTimeMs;
      if (typeof lt === 'number' && lt > 0) loadTimes.push(lt);
    });
    filteredLogs.forEach((l) => {
      const lt = l.metadata?.loadTimeMs;
      if (typeof lt === 'number' && lt > 0) loadTimes.push(lt);
    });
    const avgLoadMs =
      loadTimes.length > 0 ? Math.round(loadTimes.reduce((a, b) => a + b, 0) / loadTimes.length) : null;

    const upCount = heartbeats.filter((h) => h.status === 'up').length;
    const uptimePct =
      heartbeats.length > 0 ? Math.round((upCount / heartbeats.length) * 1000) / 10 : null;

    // Errors over time
    const timeBuckets = new Map<string, number>();
    filteredEvents.forEach((ev) => {
      const d = new Date(ev.created_at);
      const label =
        dateRange === 'today'
          ? `${String(d.getHours()).padStart(2, '0')}:00`
          : d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
      timeBuckets.set(label, (timeBuckets.get(label) || 0) + 1);
    });
    const errorsOverTime = Array.from(timeBuckets.entries()).map(([time, count]) => ({ time, count }));

    // Errors by Screen
    const screenMap = new Map<string, number>();
    filteredEvents.forEach((ev) => {
      const scr = ev.screen || 'Unknown';
      screenMap.set(scr, (screenMap.get(scr) || 0) + 1);
    });
    const errorsByScreen = Array.from(screenMap.entries())
      .map(([screen, count]) => ({ screen, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 8);

    // Errors by Device/OS
    const osMap = new Map<string, number>();
    filteredEvents.forEach((ev) => {
      const label = ev.os || ev.device || 'Unknown';
      osMap.set(label, (osMap.get(label) || 0) + 1);
    });
    const errorsByDevice = Array.from(osMap.entries())
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 6);

    // Logs by Level
    const levelCounts = { info: 0, warn: 0, error: 0, debug: 0 };
    filteredLogs.forEach((l) => {
      if (l.level in levelCounts) levelCounts[l.level]++;
    });
    const logsByLevel = [
      { level: 'info', count: levelCounts.info, fill: '#3b82f6' },
      { level: 'warn', count: levelCounts.warn, fill: '#f59e0b' },
      { level: 'error', count: levelCounts.error, fill: '#ef4444' },
      { level: 'debug', count: levelCounts.debug, fill: '#71717a' },
    ];

    const criticalLogs = filteredLogs.filter((l) => l.level === 'error' || l.level === 'warn').slice(0, 8);

    return {
      errorsToday,
      totalCrashes,
      uniqueUsers,
      avgLoadMs,
      uptimePct,
      errorsOverTime,
      errorsByScreen,
      errorsByDevice,
      logsByLevel,
      criticalLogs,
    };
  }, [filteredEvents, filteredIssues, filteredLogs, heartbeats, dateRange]);

  if (projectsLoading || loading) {
    return (
      <div className="space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
          {[...Array(5)].map((_, i) => (
            <div key={i} className="h-28 animate-pulse rounded-xl border border-zinc-800 bg-zinc-900/50" />
          ))}
        </div>
        <div className="h-72 animate-pulse rounded-xl border border-zinc-800 bg-zinc-900/50" />
      </div>
    );
  }

  if (!activeProject) {
    return (
      <div className="mx-auto max-w-2xl py-10">
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Welcome to TrackX</CardTitle>
            <CardDescription>Create your first project (e.g. AI Workout, SKN Explorer) to get an API Key & DSN.</CardDescription>
          </CardHeader>
          <CardContent>
            <Link
              href="/projects"
              className="inline-flex h-9 items-center justify-center rounded-md bg-zinc-50 px-4 text-sm font-medium text-zinc-950 hover:bg-zinc-200"
            >
              Create First Project
            </Link>
          </CardContent>
        </Card>
      </div>
    );
  }

  const hasAnyData = issues.length > 0 || events.length > 0 || logs.length > 0 || heartbeats.length > 0;

  if (!hasAnyData) {
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-xl font-semibold tracking-tight">{activeProject.name} Overview</h1>
            <p className="text-xs text-zinc-400">Real-time health, errors, and performance telemetry</p>
          </div>
          <Badge variant="warning">Waiting for SDK</Badge>
        </div>
        <EmptyState apiKey={activeProject.api_key} />
      </div>
    );
  }

  const uptimeColor =
    metrics.uptimePct === null
      ? 'text-zinc-400'
      : metrics.uptimePct >= 99
        ? 'text-emerald-400'
        : metrics.uptimePct >= 95
          ? 'text-amber-400'
          : 'text-red-400';

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-zinc-50">{activeProject.name} Overview</h1>
          <p className="text-xs text-zinc-400">Live telemetry filtered by project & date range</p>
        </div>
        <div className="flex items-center gap-2">
          {metrics.uptimePct !== null && (
            <Badge variant={metrics.uptimePct >= 99 ? 'success' : metrics.uptimePct >= 95 ? 'warning' : 'danger'}>
              {metrics.uptimePct >= 99 ? 'Healthy' : metrics.uptimePct >= 95 ? 'Degraded' : 'Critical'}
            </Badge>
          )}
        </div>
      </div>

      {/* Top 5 KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-medium text-zinc-400">Errors Today</CardTitle>
            <AlertOctagon className="h-4 w-4 text-red-400" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-zinc-50">{metrics.errorsToday}</div>
            <p className="mt-1 text-[11px] text-zinc-500">Since 00:00 local time</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-medium text-zinc-400">Total Crashes</CardTitle>
            <Flame className="h-4 w-4 text-amber-400" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-zinc-50">{metrics.totalCrashes}</div>
            <p className="mt-1 text-[11px] text-zinc-500">JS & Native crashes</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-medium text-zinc-400">Active Users</CardTitle>
            <Users className="h-4 w-4 text-blue-400" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-zinc-50">{metrics.uniqueUsers}</div>
            <p className="mt-1 text-[11px] text-zinc-500">Unique user IDs seen</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-medium text-zinc-400">Avg App Load Time</CardTitle>
            <Clock className="h-4 w-4 text-zinc-400" />
          </CardHeader>
          <CardContent>
            <div
              className={`text-2xl font-bold ${
                metrics.avgLoadMs === null
                  ? 'text-zinc-400'
                  : metrics.avgLoadMs > 2000
                    ? 'text-red-400'
                    : metrics.avgLoadMs > 1000
                      ? 'text-amber-400'
                      : 'text-emerald-400'
              }`}
            >
              {metrics.avgLoadMs !== null ? `${metrics.avgLoadMs}ms` : '—'}
            </div>
            <p className="mt-1 text-[11px] text-zinc-500">Target &lt; 2000ms</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-medium text-zinc-400">Uptime %</CardTitle>
            <Activity className="h-4 w-4 text-emerald-400" />
          </CardHeader>
          <CardContent>
            <div className={`text-2xl font-bold ${uptimeColor}`}>
              {metrics.uptimePct !== null ? `${metrics.uptimePct}%` : '—'}
            </div>
            <p className="mt-1 text-[11px] text-zinc-500">{heartbeats.length} heartbeats</p>
          </CardContent>
        </Card>
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* Errors Over Time */}
        <Card>
          <CardHeader>
            <CardTitle>Errors Over Time</CardTitle>
            <CardDescription>Event volume across the selected period</CardDescription>
          </CardHeader>
          <CardContent className="h-64">
            {metrics.errorsOverTime.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={metrics.errorsOverTime}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#27272a" />
                  <XAxis dataKey="time" stroke="#71717a" fontSize={11} />
                  <YAxis stroke="#71717a" fontSize={11} allowDecimals={false} />
                  <Tooltip
                    contentStyle={{ backgroundColor: '#111114', border: '1px solid #27272a', borderRadius: 8 }}
                  />
                  <Line type="monotone" dataKey="count" stroke="#ef4444" strokeWidth={2} dot={{ r: 3 }} />
                </LineChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex h-full items-center justify-center text-xs text-zinc-500">No error events in range</div>
            )}
          </CardContent>
        </Card>

        {/* Errors by Screen */}
        <Card>
          <CardHeader>
            <CardTitle>Errors by Screen</CardTitle>
            <CardDescription>Screens generating the most issues</CardDescription>
          </CardHeader>
          <CardContent className="h-64">
            {metrics.errorsByScreen.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={metrics.errorsByScreen}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#27272a" />
                  <XAxis dataKey="screen" stroke="#71717a" fontSize={11} />
                  <YAxis stroke="#71717a" fontSize={11} allowDecimals={false} />
                  <Tooltip
                    contentStyle={{ backgroundColor: '#111114', border: '1px solid #27272a', borderRadius: 8 }}
                  />
                  <Bar dataKey="count" fill="#f59e0b" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex h-full items-center justify-center text-xs text-zinc-500">No screen data in range</div>
            )}
          </CardContent>
        </Card>

        {/* Errors by Device / OS */}
        <Card>
          <CardHeader>
            <CardTitle>Errors by Device / OS</CardTitle>
            <CardDescription>Platform distribution</CardDescription>
          </CardHeader>
          <CardContent className="h-64">
            {metrics.errorsByDevice.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={metrics.errorsByDevice}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    outerRadius={80}
                    label={({ name, percent }) => `${name} (${Math.round((percent || 0) * 100)}%)`}
                    labelLine={false}
                  >
                    {metrics.errorsByDevice.map((_, idx) => (
                      <Cell key={idx} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{ backgroundColor: '#111114', border: '1px solid #27272a', borderRadius: 8 }}
                  />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex h-full items-center justify-center text-xs text-zinc-500">No device telemetry in range</div>
            )}
          </CardContent>
        </Card>

        {/* Logs by Level */}
        <Card>
          <CardHeader>
            <CardTitle>Logs by Level</CardTitle>
            <CardDescription>Distribution of info, warn, error & debug logs</CardDescription>
          </CardHeader>
          <CardContent className="h-64">
            {filteredLogs.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={metrics.logsByLevel}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#27272a" />
                  <XAxis dataKey="level" stroke="#71717a" fontSize={11} />
                  <YAxis stroke="#71717a" fontSize={11} allowDecimals={false} />
                  <Tooltip
                    contentStyle={{ backgroundColor: '#111114', border: '1px solid #27272a', borderRadius: 8 }}
                  />
                  <Bar dataKey="count" radius={[4, 4, 0, 0]}>
                    {metrics.logsByLevel.map((entry, idx) => (
                      <Cell key={idx} fill={entry.fill} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex h-full items-center justify-center text-xs text-zinc-500">No logs recorded in range</div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Recent Issues + Recent Critical Logs */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle>Recent Issues</CardTitle>
              <CardDescription>Click any issue to inspect stack trace & breadcrumbs</CardDescription>
            </div>
            <Link href="/issues" className="text-xs text-zinc-400 hover:text-zinc-100">
              View all →
            </Link>
          </CardHeader>
          <CardContent className="space-y-2">
            {filteredIssues.slice(0, 6).map((issue) => (
              <Link
                key={issue.id}
                href={`/issues/${issue.id}`}
                className="flex items-center justify-between gap-3 rounded-lg border border-zinc-800/80 bg-zinc-950/60 p-3 transition-colors hover:border-zinc-700 hover:bg-zinc-900/60"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-zinc-100">{issue.title}</p>
                  <div className="mt-1 flex items-center gap-2 text-[11px] text-zinc-500">
                    <span className="font-mono">{issue.type}</span>
                    {issue.platform && issue.platform !== 'unknown' && (
                      <>
                        <span>•</span>
                        <span className="font-mono text-zinc-400">{issue.platform}</span>
                      </>
                    )}
                    <span>•</span>
                    <span>{formatRelativeTime(issue.last_seen)}</span>
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <Badge variant={issue.status === 'resolved' ? 'success' : issue.status === 'ignored' ? 'default' : 'danger'}>
                    {issue.status}
                  </Badge>
                  <span className="rounded bg-zinc-800 px-2 py-0.5 font-mono text-xs text-zinc-300">{issue.count}</span>
                </div>
              </Link>
            ))}
            {filteredIssues.length === 0 && <p className="text-xs text-zinc-500">No issues in this filter.</p>}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle>Recent Critical Logs</CardTitle>
              <CardDescription>Latest error & warning logs from your app</CardDescription>
            </div>
            <Link href="/logs" className="text-xs text-zinc-400 hover:text-zinc-100">
              Live stream →
            </Link>
          </CardHeader>
          <CardContent className="space-y-2">
            {metrics.criticalLogs.map((log) => (
              <div
                key={log.id}
                className="flex items-start justify-between gap-3 rounded-lg border border-zinc-800/80 bg-zinc-950/60 p-3"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <Badge variant={log.level === 'error' ? 'danger' : 'warning'}>{log.level}</Badge>
                    {log.screen && <span className="font-mono text-[11px] text-zinc-400">{log.screen}</span>}
                  </div>
                  <p className="mt-1.5 truncate font-mono text-xs text-zinc-200">{log.message}</p>
                </div>
                <span className="shrink-0 text-[11px] text-zinc-500">{formatRelativeTime(log.created_at)}</span>
              </div>
            ))}
            {metrics.criticalLogs.length === 0 && (
              <p className="text-xs text-zinc-500">No critical logs in this date range.</p>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

