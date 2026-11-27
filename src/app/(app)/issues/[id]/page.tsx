'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { ArrowLeft, CheckCircle2, Cpu, EyeOff, PlayCircle, RotateCcw, Smartphone, Terminal, Trash2, Users } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { formatRelativeTime } from '@/lib/utils';
import type { Issue, IssueStatus, TrackEvent } from '@/types/trackx';

function HighlightedStack({ stack }: { stack: string | null }) {
  if (!stack || !stack.trim()) {
    return <p className="text-xs text-zinc-500">Not available</p>;
  }

  const lines = stack.split('\n');
  return (
    <div className="overflow-x-auto rounded-lg border border-zinc-800 bg-[#09090b] p-3 font-mono text-xs leading-relaxed">
      {lines.map((line, idx) => {
        // Highlight file:line:col patterns
        const match = line.match(/([A-Za-z0-9_./\\-]+\.(?:tsx?|jsx?|java|kt|swift|m)):(\d+)(?::(\d+))?/);
        const isTopFrame = idx === 1 || (idx === 0 && Boolean(match));

        return (
          <div
            key={idx}
            className={`flex gap-3 rounded px-2 py-0.5 ${
              isTopFrame ? 'bg-red-500/10 text-red-200' : 'text-zinc-300'
            }`}
          >
            <span className="w-6 shrink-0 select-none text-right text-zinc-600">{idx + 1}</span>
            <span className="whitespace-pre-wrap break-all">
              {match ? (
                <>
                  {line.slice(0, match.index)}
                  <span className="rounded bg-amber-500/15 px-1 text-amber-300 font-semibold">
                    {match[0]}
                  </span>
                  {line.slice((match.index || 0) + match[0].length)}
                </>
              ) : (
                line
              )}
            </span>
          </div>
        );
      })}
    </div>
  );
}

export default function IssueDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();

  const [issue, setIssue] = useState<Issue | null>(null);
  const [events, setEvents] = useState<TrackEvent[]>([]);
  const [selectedEventIdx, setSelectedEventIdx] = useState(0);
  const [loading, setLoading] = useState(true);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (!params?.id) return;
    let cancelled = false;

    const loadDetail = async () => {
      setLoading(true);
      try {
        const res = await fetch(`/api/issues/${params.id}`);
        if (res.ok && !cancelled) {
          const json = await res.json();
          setIssue((json.issue as Issue) || null);
          setEvents((json.events as TrackEvent[]) || []);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    loadDetail();
    return () => {
      cancelled = true;
    };
  }, [params?.id]);

  const affectedUsers = useMemo(() => {
    const map = new Map<string, number>();
    events.forEach((e) => {
      if (e.user_id) {
        map.set(e.user_id, (map.get(e.user_id) || 0) + 1);
      }
    });
    return Array.from(map.entries()).map(([userId, count]) => ({ userId, count }));
  }, [events]);

  const updateStatus = async (status: IssueStatus) => {
    if (!issue) return;
    const res = await fetch(`/api/issues/${issue.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status }),
    });
    if (res.ok) {
      setIssue({ ...issue, status });
    }
  };

  const handleDelete = async () => {
    if (!issue || !confirm('Delete this issue and all its events permanently?')) return;
    setDeleting(true);
    const res = await fetch(`/api/issues/${issue.id}`, { method: 'DELETE' });
    if (res.ok) {
      router.push('/issues');
    } else {
      setDeleting(false);
    }
  };

  if (loading) {
    return <div className="h-72 animate-pulse rounded-xl border border-zinc-800 bg-zinc-900/50" />;
  }

  if (!issue) {
    return (
      <Card>
        <CardContent className="py-10 text-center">
          <p className="text-sm text-zinc-300">Issue not found.</p>
          <Link href="/issues" className="mt-3 inline-block text-xs text-zinc-400 underline">
            Back to Issues
          </Link>
        </CardContent>
      </Card>
    );
  }

  const activeEvent = events[selectedEventIdx] || null;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link href="/issues">
            <Button variant="outline" size="sm" className="gap-1.5">
              <ArrowLeft className="h-3.5 w-3.5" />
              Issues
            </Button>
          </Link>
          <div>
            <div className="flex items-center gap-2">
              <Badge variant={issue.status === 'resolved' ? 'success' : issue.status === 'ignored' ? 'default' : 'danger'}>
                {issue.status}
              </Badge>
              <Badge variant="info">{issue.type}</Badge>
              {(activeEvent?.platform || issue.platform) && (activeEvent?.platform || issue.platform) !== 'unknown' && (
                <Badge variant="default">{activeEvent?.platform || issue.platform}</Badge>
              )}
              <span className="font-mono text-xs text-zinc-500">#{issue.fingerprint.slice(0, 8)}</span>
            </div>
            <h1 className="mt-1 text-lg font-semibold text-zinc-50">{issue.title}</h1>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {issue.status !== 'resolved' ? (
            <Button size="sm" onClick={() => updateStatus('resolved')} className="gap-1.5">
              <CheckCircle2 className="h-3.5 w-3.5" />
              Mark Resolved
            </Button>
          ) : (
            <Button size="sm" variant="outline" onClick={() => updateStatus('unresolved')} className="gap-1.5">
              <RotateCcw className="h-3.5 w-3.5" />
              Reopen
            </Button>
          )}
          {issue.status !== 'ignored' && (
            <Button size="sm" variant="secondary" onClick={() => updateStatus('ignored')} className="gap-1.5">
              <EyeOff className="h-3.5 w-3.5" />
              Ignore
            </Button>
          )}
          <Button size="sm" variant="destructive" onClick={handleDelete} disabled={deleting} className="gap-1.5">
            <Trash2 className="h-3.5 w-3.5" />
            {deleting ? 'Deleting...' : 'Delete'}
          </Button>
        </div>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Card>
          <CardContent className="p-4">
            <p className="text-[11px] text-zinc-500">Total Occurrences</p>
            <p className="mt-1 text-xl font-bold text-zinc-100">{issue.count}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-[11px] text-zinc-500">Affected Users</p>
            <p className="mt-1 text-xl font-bold text-zinc-100">{affectedUsers.length}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-[11px] text-zinc-500">First Seen</p>
            <p className="mt-1 text-sm font-medium text-zinc-200">{formatRelativeTime(issue.first_seen)}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-[11px] text-zinc-500">Last Seen</p>
            <p className="mt-1 text-sm font-medium text-zinc-200">{formatRelativeTime(issue.last_seen)}</p>
          </CardContent>
        </Card>
      </div>

      {/* Event Occurrence Selector */}
      {events.length > 1 && (
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          <span className="text-xs text-zinc-400 shrink-0">Inspect Event:</span>
          {events.slice(0, 10).map((ev, idx) => (
            <button
              key={ev.id}
              onClick={() => setSelectedEventIdx(idx)}
              className={`shrink-0 rounded-md border px-2.5 py-1 text-xs transition-colors ${
                idx === selectedEventIdx
                  ? 'border-zinc-500 bg-zinc-800 text-zinc-50'
                  : 'border-zinc-800 bg-zinc-950 text-zinc-400 hover:text-zinc-200'
              }`}
            >
              {formatRelativeTime(ev.created_at)} {ev.screen ? `• ${ev.screen}` : ''}
            </button>
          ))}
        </div>
      )}

      {/* Session Replay Breadcrumb Timeline */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <PlayCircle className="h-4 w-4 text-blue-400" />
            Session Replay Timeline
          </CardTitle>
          <CardDescription>Step-by-step user journey leading up to the crash</CardDescription>
        </CardHeader>
        <CardContent>
          {activeEvent && Array.isArray(activeEvent.breadcrumbs) && activeEvent.breadcrumbs.length > 0 ? (
            <div className="relative ml-3 space-y-4 border-l border-zinc-800 pl-5">
              {activeEvent.breadcrumbs.map((bc, idx) => (
                <div key={idx} className="relative">
                  <span className="absolute -left-[25px] top-1.5 h-2.5 w-2.5 rounded-full border border-zinc-950 bg-blue-500" />
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <Badge variant="default">{bc?.category || 'action'}</Badge>
                    <span className="font-medium text-zinc-200">{bc?.message || 'Not available'}</span>
                    {bc?.timestamp && (
                      <span className="text-[10px] text-zinc-500">{new Date(bc.timestamp).toLocaleTimeString()}</span>
                    )}
                  </div>
                </div>
              ))}
              <div className="relative">
                <span className="absolute -left-[25px] top-1.5 h-2.5 w-2.5 rounded-full border border-zinc-950 bg-red-500" />
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <Badge variant="danger">crash</Badge>
                  <span className="font-semibold text-red-400">{issue.title}</span>
                  <span className="text-[10px] text-zinc-500">{formatRelativeTime(activeEvent.created_at)}</span>
                </div>
              </div>
            </div>
          ) : (
            <p className="text-xs text-zinc-500">Not available</p>
          )}
        </CardContent>
      </Card>

      {/* Stack Trace */}
      <Card>
        <CardHeader>
          <CardTitle>Stack Trace</CardTitle>
          <CardDescription>{issue.message}</CardDescription>
        </CardHeader>
        <CardContent>
          <HighlightedStack stack={issue.stack} />
        </CardContent>
      </Card>

      {/* Device, OS, App Version + Affected Users */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Smartphone className="h-4 w-4 text-zinc-400" />
              Device & Environment
            </CardTitle>
          </CardHeader>
          <CardContent>
            {activeEvent ? (
              <dl className="grid grid-cols-2 gap-3 text-xs">
                <div className="rounded-lg border border-zinc-800/80 bg-zinc-950 p-3">
                  <dt className="text-zinc-500">Device</dt>
                  <dd className="mt-1 font-medium text-zinc-100">{activeEvent.device || 'Not available'}</dd>
                </div>
                <div className="rounded-lg border border-zinc-800/80 bg-zinc-950 p-3">
                  <dt className="text-zinc-500">OS</dt>
                  <dd className="mt-1 font-medium text-zinc-100">{activeEvent.os || 'Not available'}</dd>
                </div>
                <div className="rounded-lg border border-zinc-800/80 bg-zinc-950 p-3">
                  <dt className="text-zinc-500">App Version</dt>
                  <dd className="mt-1 font-mono font-medium text-zinc-100">{activeEvent.app_version || 'Not available'}</dd>
                </div>
                <div className="rounded-lg border border-zinc-800/80 bg-zinc-950 p-3">
                  <dt className="text-zinc-500">Screen</dt>
                  <dd className="mt-1 font-mono font-medium text-zinc-100">{activeEvent.screen || 'Not available'}</dd>
                </div>
              </dl>
            ) : (
              <p className="text-xs text-zinc-500">Not available</p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Users className="h-4 w-4 text-zinc-400" />
              Affected Users
            </CardTitle>
          </CardHeader>
          <CardContent>
            {affectedUsers.length > 0 ? (
              <div className="max-h-44 space-y-1.5 overflow-y-auto">
                {affectedUsers.map((u) => (
                  <div
                    key={u.userId}
                    className="flex items-center justify-between rounded-md border border-zinc-800/80 bg-zinc-950 px-3 py-2 text-xs"
                  >
                    <span className="font-mono text-zinc-200">{u.userId}</span>
                    <span className="text-zinc-500">{u.count} events</span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-zinc-500">Not available</p>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Breadcrumbs & Console Logs Before Crash */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Cpu className="h-4 w-4 text-zinc-400" />
              User Journey Breadcrumbs
            </CardTitle>
            <CardDescription>Events leading up to this error</CardDescription>
          </CardHeader>
          <CardContent>
            {activeEvent && Array.isArray(activeEvent.breadcrumbs) && activeEvent.breadcrumbs.length > 0 ? (
              <div className="max-h-72 space-y-2 overflow-y-auto">
                {activeEvent.breadcrumbs.map((bc, idx) => (
                  <div key={idx} className="rounded-lg border border-zinc-800/80 bg-zinc-950 p-2.5 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <Badge variant="default">{bc?.category || 'action'}</Badge>
                      <span className="text-[10px] text-zinc-500">
                        {bc?.timestamp ? new Date(bc.timestamp).toLocaleTimeString() : ''}
                      </span>
                    </div>
                    <p className="mt-1 text-zinc-200">{bc?.message || 'Not available'}</p>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-zinc-500">Not available</p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Terminal className="h-4 w-4 text-zinc-400" />
              Console Logs Before Crash
            </CardTitle>
            <CardDescription>Buffered SDK logs captured right before the error</CardDescription>
          </CardHeader>
          <CardContent>
            {activeEvent && Array.isArray(activeEvent.logs) && activeEvent.logs.length > 0 ? (
              <div className="max-h-72 space-y-1.5 overflow-y-auto font-mono text-xs">
                {activeEvent.logs.map((l, idx) => (
                  <div key={idx} className="rounded border border-zinc-800/80 bg-zinc-950 px-2.5 py-2">
                    <div className="flex items-center justify-between text-[10px]">
                      <span
                        className={
                          l?.level === 'error'
                            ? 'text-red-400 font-semibold'
                            : l?.level === 'warn'
                              ? 'text-amber-400 font-semibold'
                              : 'text-blue-400'
                        }
                      >
                        [{l?.level?.toUpperCase() || 'INFO'}] {l?.screen || ''}
                      </span>
                      <span className="text-zinc-500">
                        {l?.timestamp ? new Date(l.timestamp).toLocaleTimeString() : ''}
                      </span>
                    </div>
                    <p className="mt-1 break-all text-zinc-200">{l?.message || 'Not available'}</p>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-zinc-500">Not available</p>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

