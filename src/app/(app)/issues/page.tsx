'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { Search, Users } from 'lucide-react';
import { useProjects } from '@/components/project-provider';
import { EmptyState } from '@/components/empty-state';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { formatRelativeTime, getDateRangeStart, matchesPlatformFilter } from '@/lib/utils';
import type { Issue, IssueStatus, IssueType } from '@/types/trackx';

export default function IssuesPage() {
  const { activeProject, dateRange, platformFilter, loading: projLoading } = useProjects();

  const [issues, setIssues] = useState<Issue[]>([]);
  const [affectedUsersByIssue, setAffectedUsersByIssue] = useState<Record<string, number>>({});
  const [screensByIssue, setScreensByIssue] = useState<Record<string, string[]>>({});
  const [availableScreens, setAvailableScreens] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<'all' | IssueStatus>('all');
  const [typeFilter, setTypeFilter] = useState<'all' | IssueType>('all');
  const [screenFilter, setScreenFilter] = useState<string>('all');
  const [search, setSearch] = useState('');

  const loadIssues = useCallback(async () => {
    if (!activeProject) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const since = getDateRangeStart(dateRange).toISOString();
      const res = await fetch(
        `/api/data?scope=issues&projectId=${activeProject.id}&since=${encodeURIComponent(since)}`
      );
      if (res.ok) {
        const json = await res.json();
        const issueData = (json.issues as Issue[]) || [];
        const eventData = (json.events as { issue_id: string; user_id: string | null; screen: string | null }[]) || [];

        const userSets: Record<string, Set<string>> = {};
        const screenSets: Record<string, Set<string>> = {};
        const allScreens = new Set<string>();

        eventData.forEach((ev) => {
          if (ev.user_id) {
            if (!userSets[ev.issue_id]) userSets[ev.issue_id] = new Set();
            userSets[ev.issue_id].add(ev.user_id);
          }
          if (ev.screen) {
            allScreens.add(ev.screen);
            if (!screenSets[ev.issue_id]) screenSets[ev.issue_id] = new Set();
            screenSets[ev.issue_id].add(ev.screen);
          }
        });

        const counts: Record<string, number> = {};
        Object.entries(userSets).forEach(([id, set]) => {
          counts[id] = set.size;
        });

        const screenLists: Record<string, string[]> = {};
        Object.entries(screenSets).forEach(([id, set]) => {
          screenLists[id] = Array.from(set);
        });

        setIssues(issueData);
        setAffectedUsersByIssue(counts);
        setScreensByIssue(screenLists);
        setAvailableScreens(Array.from(allScreens).sort());
      }
    } finally {
      setLoading(false);
    }
  }, [activeProject, dateRange]);

  useEffect(() => {
    loadIssues();
  }, [loadIssues]);

  const filteredIssues = useMemo(() => {
    return issues.filter((issue) => {
      if (!matchesPlatformFilter(issue.platform, platformFilter)) return false;
      if (statusFilter !== 'all' && issue.status !== statusFilter) return false;
      if (typeFilter !== 'all' && issue.type !== typeFilter) return false;
      if (screenFilter !== 'all') {
        const issueScreens = screensByIssue[issue.id] || [];
        if (!issueScreens.includes(screenFilter)) return false;
      }
      if (search.trim()) {
        const q = search.toLowerCase();
        if (!issue.title.toLowerCase().includes(q) && !issue.message.toLowerCase().includes(q)) {
          return false;
        }
      }
      return true;
    });
  }, [issues, platformFilter, statusFilter, typeFilter, screenFilter, screensByIssue, search]);

  const updateStatus = async (e: React.MouseEvent, issueId: string, nextStatus: IssueStatus) => {
    e.preventDefault();
    e.stopPropagation();
    const res = await fetch(`/api/issues/${issueId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: nextStatus }),
    });
    if (res.ok) {
      setIssues((prev) => prev.map((i) => (i.id === issueId ? { ...i, status: nextStatus } : i)));
    }
  };

  if (projLoading || loading) {
    return <div className="h-64 animate-pulse rounded-xl border border-zinc-800 bg-zinc-900/50" />;
  }

  if (!activeProject) {
    return <EmptyState />;
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">Issues</h1>
          <p className="text-xs text-zinc-400">
            Grouped errors by message &amp; stack fingerprint for{' '}
            <span className="text-zinc-200">{activeProject.name}</span>
          </p>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-zinc-500" />
          <Input
            placeholder="Search error message or title..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as 'all' | IssueStatus)}
          className="h-9 rounded-md border border-zinc-800 bg-zinc-950 px-3 text-xs text-zinc-200"
        >
          <option value="all">All Statuses</option>
          <option value="unresolved">Unresolved</option>
          <option value="resolved">Resolved</option>
          <option value="ignored">Ignored</option>
        </select>

        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value as 'all' | IssueType)}
          className="h-9 rounded-md border border-zinc-800 bg-zinc-950 px-3 text-xs text-zinc-200"
        >
          <option value="all">All Types</option>
          <option value="js_error">JS Error</option>
          <option value="native_crash">Native Crash</option>
          <option value="api_error">API Error</option>
          <option value="ui_error">UI Error</option>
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

      {issues.length === 0 ? (
        <EmptyState apiKey={activeProject.api_key} onTestSuccess={loadIssues} />
      ) : filteredIssues.length === 0 ? (
        <Card>
          <CardContent className="py-10 text-center text-xs text-zinc-400">
            No issues match your current filters.
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-2">
          {filteredIssues.map((issue) => (
            <Link
              key={issue.id}
              href={`/issues/${issue.id}`}
              className="block rounded-xl border border-zinc-800/80 bg-[#111114] p-4 transition-colors hover:border-zinc-700 hover:bg-zinc-900/70"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge
                      variant={
                        issue.type === 'native_crash'
                          ? 'danger'
                          : issue.type === 'api_error'
                            ? 'warning'
                            : issue.type === 'ui_error'
                              ? 'info'
                              : 'default'
                      }
                    >
                      {issue.type}
                    </Badge>
                    {issue.platform && issue.platform !== 'unknown' && (
                      <Badge variant="default">{issue.platform}</Badge>
                    )}
                    <span className="truncate text-sm font-semibold text-zinc-100">{issue.title}</span>
                  </div>
                  <p className="mt-1 truncate font-mono text-xs text-zinc-400">{issue.message}</p>
                  <div className="mt-2 flex flex-wrap items-center gap-4 text-[11px] text-zinc-500">
                    <span>First seen: {formatRelativeTime(issue.first_seen)}</span>
                    <span>Last seen: {formatRelativeTime(issue.last_seen)}</span>
                    <span className="inline-flex items-center gap-1">
                      <Users className="h-3 w-3" />
                      {affectedUsersByIssue[issue.id] || 0} affected users
                    </span>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  <Badge
                    variant={
                      issue.status === 'resolved'
                        ? 'success'
                        : issue.status === 'ignored'
                          ? 'default'
                          : 'danger'
                    }
                  >
                    {issue.status}
                  </Badge>
                  <span className="rounded-md border border-zinc-800 bg-zinc-950 px-2.5 py-1 font-mono text-xs font-semibold text-zinc-200">
                    {issue.count} events
                  </span>

                  {issue.status !== 'resolved' && (
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-7 text-xs"
                      onClick={(e) => updateStatus(e, issue.id, 'resolved')}
                    >
                      Resolve
                    </Button>
                  )}
                  {issue.status !== 'ignored' && (
                    <Button
                      size="sm"
                      variant="ghost"
                      className="h-7 text-xs"
                      onClick={(e) => updateStatus(e, issue.id, 'ignored')}
                    >
                      Ignore
                    </Button>
                  )}
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
