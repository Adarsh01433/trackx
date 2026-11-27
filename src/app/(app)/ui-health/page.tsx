'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { AlertTriangle, Clock, Flame, MonitorSmartphone } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { useProjects } from '@/components/project-provider';
import { EmptyState } from '@/components/empty-state';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { formatRelativeTime, getDateRangeStart, matchesPlatformFilter } from '@/lib/utils';
import type { Issue, LogEntry, TrackEvent } from '@/types/trackx';

interface ScreenHealth {
  screen: string;
  score: number;
  uiErrors: number;
  crashes: number;
  slowLoads: number;
  avgLoadMs: number | null;
  issueTypes: Record<string, number>;
}

const UI_ISSUE_LABELS: Record<string, string> = {
  blank_screen: 'Blank Screen',
  render_error: 'Render Error',
  slow_load: 'Slow Load (>2s)',
  dead_click: 'Dead Click',
  layout_overflow: 'Layout Overflow',
};

export default function UiHealthPage() {
  const supabase = createClient();
  const { activeProject, dateRange, platformFilter, loading: projLoading } = useProjects();

  const [events, setEvents] = useState<TrackEvent[]>([]);
  const [issues, setIssues] = useState<Issue[]>([]);
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!activeProject) {
      setLoading(false);
      return;
    }

    let cancelled = false;
    const loadData = async () => {
      setLoading(true);
      const since = getDateRangeStart(dateRange).toISOString();

      const [eventsRes, issuesRes, logsRes] = await Promise.all([
        supabase
          .from('events')
          .select('*')
          .eq('project_id', activeProject.id)
          .gte('created_at', since)
          .order('created_at', { ascending: false })
          .limit(1000),
        supabase
          .from('issues')
          .select('*')
          .eq('project_id', activeProject.id)
          .eq('type', 'ui_error')
          .gte('last_seen', since)
          .order('last_seen', { ascending: false }),
        supabase
          .from('logs')
          .select('*')
          .eq('project_id', activeProject.id)
          .gte('created_at', since)
          .limit(500),
      ]);

      if (cancelled) return;
      setEvents((eventsRes.data as TrackEvent[]) || []);
      setIssues((issuesRes.data as Issue[]) || []);
      setLogs((logsRes.data as LogEntry[]) || []);
      setLoading(false);
    };

    loadData();
    return () => {
      cancelled = true;
    };
  }, [activeProject, dateRange, supabase]);

  const { screens, mostCrashing, slowestScreen, uiTypeCounts } = useMemo(() => {
    const map = new Map<
      string,
      {
        uiErrors: number;
        crashes: number;
        slowLoads: number;
        loadTimes: number[];
        issueTypes: Record<string, number>;
      }
    >();

    const ensureScreen = (name: string) => {
      if (!map.has(name)) {
        map.set(name, { uiErrors: 0, crashes: 0, slowLoads: 0, loadTimes: [], issueTypes: {} });
      }
      return map.get(name)!;
    };

    const typeTotals: Record<string, number> = {
      blank_screen: 0,
      render_error: 0,
      slow_load: 0,
      dead_click: 0,
      layout_overflow: 0,
    };

    const filteredEvents = events.filter((ev) => matchesPlatformFilter(ev.platform, platformFilter));
    const filteredIssues = issues.filter((i) => matchesPlatformFilter(i.platform, platformFilter));
    const filteredLogs =
      platformFilter === 'all'
        ? logs
        : logs.filter((l) => matchesPlatformFilter(l.metadata?.platform as string | undefined, platformFilter));

    const uiIssueIds = new Set(filteredIssues.map((i) => i.id));

    filteredEvents.forEach((ev) => {
      const scr = ev.screen || 'Unknown';
      const entry = ensureScreen(scr);
      const uiType = ev.metadata?.uiIssueType as string | undefined;
      const loadTimeMs = ev.metadata?.loadTimeMs as number | undefined;

      if (uiType || uiIssueIds.has(ev.issue_id)) {
        entry.uiErrors++;
        const key = uiType || 'render_error';
        entry.issueTypes[key] = (entry.issueTypes[key] || 0) + 1;
        if (key in typeTotals) typeTotals[key]++;
        else typeTotals[key] = (typeTotals[key] || 0) + 1;
      } else {
        entry.crashes++;
      }

      if (typeof loadTimeMs === 'number' && loadTimeMs > 0) {
        entry.loadTimes.push(loadTimeMs);
        if (loadTimeMs > 2000) entry.slowLoads++;
      }
    });

    filteredLogs.forEach((l) => {
      const lt = l.metadata?.loadTimeMs;
      if (typeof lt === 'number' && lt > 0 && l.screen) {
        const entry = ensureScreen(l.screen);
        entry.loadTimes.push(lt);
        if (lt > 2000) entry.slowLoads++;
      }
    });

    const screenList: ScreenHealth[] = Array.from(map.entries()).map(([screen, data]) => {
      const avgLoadMs =
        data.loadTimes.length > 0
          ? Math.round(data.loadTimes.reduce((a, b) => a + b, 0) / data.loadTimes.length)
          : null;

      // UI Health Score (0-100): deduct 12 per UI error, 15 per crash, 8 per slow load
      const penalty = data.uiErrors * 12 + data.crashes * 15 + data.slowLoads * 8;
      const score = Math.max(0, Math.min(100, 100 - penalty));

      return {
        screen,
        score,
        uiErrors: data.uiErrors,
        crashes: data.crashes,
        slowLoads: data.slowLoads,
        avgLoadMs,
        issueTypes: data.issueTypes,
      };
    });

    screenList.sort((a, b) => a.score - b.score);

    const byCrashes = [...screenList].sort((a, b) => b.crashes + b.uiErrors - (a.crashes + a.uiErrors));
    const bySlowest = [...screenList]
      .filter((s) => s.avgLoadMs !== null)
      .sort((a, b) => (b.avgLoadMs || 0) - (a.avgLoadMs || 0));

    return {
      screens: screenList,
      mostCrashing: byCrashes[0] || null,
      slowestScreen: bySlowest[0] || null,
      uiTypeCounts: typeTotals,
    };
  }, [events, issues, logs, platformFilter]);

  if (projLoading || loading) {
    return <div className="h-64 animate-pulse rounded-xl border border-zinc-800 bg-zinc-900/50" />;
  }

  if (!activeProject) return <EmptyState />;

  if (screens.length === 0 && issues.length === 0) {
    return (
      <div className="space-y-5">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">UI / UX Health Monitoring</h1>
          <p className="text-xs text-zinc-400">Screen-wise health score, slow loads, dead clicks & layout issues</p>
        </div>
        <EmptyState apiKey={activeProject.api_key} />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">UI / UX Health Monitoring</h1>
        <p className="text-xs text-zinc-400">
          Screen-wise UX score (0–100) for <span className="text-zinc-200">{activeProject.name}</span>
        </p>
      </div>

      {/* Top Insights */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs text-zinc-400">Most Crashing Screen</CardTitle>
            <Flame className="h-4 w-4 text-red-400" />
          </CardHeader>
          <CardContent>
            <div className="text-lg font-semibold text-zinc-100">
              {mostCrashing ? mostCrashing.screen : '—'}
            </div>
            <p className="mt-1 text-xs text-zinc-500">
              {mostCrashing ? `${mostCrashing.crashes + mostCrashing.uiErrors} total errors` : 'No screen crashes'}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs text-zinc-400">Slowest Screen</CardTitle>
            <Clock className="h-4 w-4 text-amber-400" />
          </CardHeader>
          <CardContent>
            <div className="text-lg font-semibold text-zinc-100">
              {slowestScreen ? slowestScreen.screen : '—'}
            </div>
            <p className="mt-1 text-xs text-zinc-500">
              {slowestScreen && slowestScreen.avgLoadMs ? `Avg load: ${slowestScreen.avgLoadMs}ms` : 'No load timings yet'}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs text-zinc-400">Unhealthy Screens (&lt;70)</CardTitle>
            <MonitorSmartphone className="h-4 w-4 text-zinc-400" />
          </CardHeader>
          <CardContent>
            <div className="text-lg font-semibold text-zinc-100">
              {screens.filter((s) => s.score < 70).length} / {screens.length}
            </div>
            <p className="mt-1 text-xs text-zinc-500">Screens needing UX attention</p>
          </CardContent>
        </Card>
      </div>

      {/* UI Issue Types Summary */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        {Object.entries(UI_ISSUE_LABELS).map(([key, label]) => (
          <Card key={key}>
            <CardContent className="p-4">
              <p className="text-[11px] text-zinc-400">{label}</p>
              <p className="mt-1 text-xl font-bold text-zinc-100">{uiTypeCounts[key] || 0}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Screen-wise Health Cards */}
      <Card>
        <CardHeader>
          <CardTitle>Screen Health Scores</CardTitle>
          <CardDescription>Scores below 70 trigger a red UX warning</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {screens.map((scr) => {
            const isCritical = scr.score < 70;
            const isWarning = scr.score >= 70 && scr.score < 85;
            return (
              <div
                key={scr.screen}
                className={`rounded-xl border p-4 ${
                  isCritical
                    ? 'border-red-500/40 bg-red-500/5'
                    : isWarning
                      ? 'border-amber-500/30 bg-amber-500/5'
                      : 'border-zinc-800 bg-zinc-950/60'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div
                      className={`flex h-11 w-11 items-center justify-center rounded-lg font-mono text-sm font-bold ${
                        isCritical
                          ? 'bg-red-500/20 text-red-400'
                          : isWarning
                            ? 'bg-amber-500/20 text-amber-400'
                            : 'bg-emerald-500/20 text-emerald-400'
                      }`}
                    >
                      {scr.score}
                    </div>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-mono text-sm font-semibold text-zinc-100">{scr.screen}</h3>
                        {isCritical && (
                          <Badge variant="danger" className="gap-1">
                            <AlertTriangle className="h-3 w-3" />
                            UI Sense nahi ban raha
                          </Badge>
                        )}
                        {!isCritical && isWarning && <Badge variant="warning">Needs Polish</Badge>}
                        {!isCritical && !isWarning && <Badge variant="success">Healthy</Badge>}
                      </div>
                      <div className="mt-1 flex flex-wrap gap-3 text-xs text-zinc-400">
                        <span>{scr.uiErrors} UI issues</span>
                        <span>•</span>
                        <span>{scr.crashes} crashes</span>
                        <span>•</span>
                        <span>{scr.avgLoadMs !== null ? `Avg load ${scr.avgLoadMs}ms` : 'No load data'}</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </CardContent>
      </Card>

      {/* Recent UI Issues */}
      {issues.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Recent UI Issues</CardTitle>
            <CardDescription>Click to inspect stack trace, breadcrumbs, and affected users</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            {issues.map((issue) => (
              <Link
                key={issue.id}
                href={`/issues/${issue.id}`}
                className="flex items-center justify-between gap-3 rounded-lg border border-zinc-800/80 bg-zinc-950/60 p-3 hover:border-zinc-700 hover:bg-zinc-900/60"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-zinc-100">{issue.title}</p>
                  <p className="mt-0.5 text-xs text-zinc-500">
                    {issue.count} events • Last seen {formatRelativeTime(issue.last_seen)}
                  </p>
                </div>
                <Badge variant={issue.status === 'resolved' ? 'success' : 'danger'}>{issue.status}</Badge>
              </Link>
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  );
}

