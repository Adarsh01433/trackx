'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Pause, Play, Radio, Search } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { useProjects } from '@/components/project-provider';
import { EmptyState } from '@/components/empty-state';
import { TestConnectionButton } from '@/components/test-connection-button';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { getDateRangeStart } from '@/lib/utils';
import type { LogEntry, LogLevel } from '@/types/trackx';

export default function LogsPage() {
  const supabase = createClient();
  const { activeProject, dateRange, loading: projLoading } = useProjects();

  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [levelFilter, setLevelFilter] = useState<'all' | LogLevel>('all');
  const [screenFilter, setScreenFilter] = useState<string>('all');
  const [search, setSearch] = useState('');
  const [livePaused, setLivePaused] = useState(false);
  const [realtimeStatus, setRealtimeStatus] = useState<'connecting' | 'connected' | 'disconnected'>('connecting');

  const loadLogs = useCallback(async () => {
    if (!activeProject) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const since = getDateRangeStart(dateRange).toISOString();
      const res = await fetch(
        `/api/data?scope=logs&projectId=${activeProject.id}&since=${encodeURIComponent(since)}`
      );
      if (res.ok) {
        const json = await res.json();
        setLogs((json.logs as LogEntry[]) || []);
      }
    } finally {
      setLoading(false);
    }
  }, [activeProject, dateRange]);

  useEffect(() => {
    loadLogs();
  }, [loadLogs]);

  // Supabase Realtime subscription for live logs
  useEffect(() => {
    if (!activeProject || livePaused) {
      setRealtimeStatus('disconnected');
      return;
    }

    setRealtimeStatus('connecting');
    const channel = supabase
      .channel(`logs:${activeProject.id}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'logs',
          filter: `project_id=eq.${activeProject.id}`,
        },
        (payload) => {
          const newLog = payload.new as LogEntry;
          setLogs((prev) => [newLog, ...prev].slice(0, 500));
        }
      )
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') setRealtimeStatus('connected');
        else if (status === 'CLOSED' || status === 'CHANNEL_ERROR') setRealtimeStatus('disconnected');
      });

    return () => {
      supabase.removeChannel(channel);
    };
  }, [activeProject, livePaused, supabase]);

  const availableScreens = useMemo(() => {
    const set = new Set<string>();
    logs.forEach((l) => {
      if (l.screen) set.add(l.screen);
    });
    return Array.from(set).sort();
  }, [logs]);

  const filteredLogs = useMemo(() => {
    return logs.filter((l) => {
      if (levelFilter !== 'all' && l.level !== levelFilter) return false;
      if (screenFilter !== 'all' && l.screen !== screenFilter) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        if (!l.message.toLowerCase().includes(q) && !(l.screen || '').toLowerCase().includes(q)) {
          return false;
        }
      }
      return true;
    });
  }, [logs, levelFilter, screenFilter, search]);

  if (projLoading || loading) {
    return <div className="h-64 animate-pulse rounded-xl border border-zinc-800 bg-zinc-900/50" />;
  }

  if (!activeProject) return <EmptyState />;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">Live Logs</h1>
          <p className="text-xs text-zinc-400">
            Real-time log stream via Supabase Realtime for <span className="text-zinc-200">{activeProject.name}</span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <TestConnectionButton apiKey={activeProject.api_key} onSuccess={loadLogs} />
          <Badge variant={realtimeStatus === 'connected' ? 'success' : realtimeStatus === 'connecting' ? 'warning' : 'default'}>
            <Radio className="h-3 w-3" />
            {realtimeStatus === 'connected' ? 'Live' : realtimeStatus === 'connecting' ? 'Connecting...' : 'Paused'}
          </Badge>
          <Button size="sm" variant="outline" onClick={() => setLivePaused((p) => !p)} className="gap-1.5 text-xs">
            {livePaused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
            {livePaused ? 'Resume' : 'Pause'}
          </Button>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-zinc-500" />
          <Input
            placeholder="Search log message..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>

        <select
          value={levelFilter}
          onChange={(e) => setLevelFilter(e.target.value as 'all' | LogLevel)}
          className="h-9 rounded-md border border-zinc-800 bg-zinc-950 px-3 text-xs text-zinc-200"
        >
          <option value="all">All Levels</option>
          <option value="info">INFO</option>
          <option value="warn">WARN</option>
          <option value="error">ERROR</option>
          <option value="debug">DEBUG</option>
        </select>

        <select
          value={screenFilter}
          onChange={(e) => setScreenFilter(e.target.value)}
          className="h-9 rounded-md border border-zinc-800 bg-zinc-950 px-3 text-xs text-zinc-200"
        >
          <option value="all">All Screens</option>
          {availableScreens.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
      </div>

      {logs.length === 0 ? (
        <EmptyState apiKey={activeProject.api_key} onTestSuccess={loadLogs} />
      ) : (
        <Card>
          <CardContent className="p-0">
            <div className="max-h-[65vh] overflow-y-auto divide-y divide-zinc-800/70 font-mono text-xs">
              {filteredLogs.map((log) => (
                <div key={log.id} className="flex flex-wrap items-start gap-3 px-4 py-2.5 hover:bg-zinc-900/50">
                  <span className="w-20 shrink-0 text-zinc-500">
                    {new Date(log.created_at).toLocaleTimeString()}
                  </span>
                  <span className="w-14 shrink-0">
                    <Badge
                      variant={
                        log.level === 'error'
                          ? 'danger'
                          : log.level === 'warn'
                            ? 'warning'
                            : log.level === 'info'
                              ? 'info'
                              : 'default'
                      }
                    >
                      {log.level.toUpperCase()}
                    </Badge>
                  </span>
                  <span className="w-28 shrink-0 truncate text-zinc-400">{log.screen || '—'}</span>
                  <span className="flex-1 break-all text-zinc-200">{log.message}</span>
                </div>
              ))}
              {filteredLogs.length === 0 && (
                <div className="py-10 text-center text-zinc-500">No logs match your filters.</div>
              )}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

