'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  Activity,
  AlertOctagon,
  AlertTriangle,
  BookOpen,
  FolderKanban,
  LayoutDashboard,
  LogOut,
  Menu,
  MonitorSmartphone,
  Plus,
  ScrollText,
  Settings,
  X,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { useProjects } from '@/components/project-provider';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import type { DateRangeOption, PlatformFilter } from '@/types/trackx';

const NAV_ITEMS = [
  { href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/issues', label: 'Issues', icon: AlertOctagon },
  { href: '/ui-health', label: 'UI / UX Health', icon: MonitorSmartphone },
  { href: '/logs', label: 'Live Logs', icon: ScrollText },
  { href: '/uptime', label: 'Uptime & Latency', icon: Activity },
  { href: '/projects', label: 'Projects & SDK', icon: FolderKanban },
  { href: '/settings', label: 'Settings', icon: Settings },
  { href: '/docs', label: 'Documentation', icon: BookOpen },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const supabase = createClient();
  const { projects, activeProject, setActiveProjectId, dateRange, setDateRange, platformFilter, setPlatformFilter, loading } = useProjects();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [isAppDown, setIsAppDown] = useState(false);

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      setUserEmail(data.user?.email || null);
    });
  }, [supabase]);

  // Check if active project is DOWN (>5 min since last heartbeat) via service_role API
  useEffect(() => {
    if (!activeProject) {
      setIsAppDown(false);
      return;
    }

    let cancelled = false;
    const checkHeartbeat = async () => {
      try {
        const res = await fetch(`/api/data?scope=latest-heartbeat&projectId=${activeProject.id}`);
        if (!res.ok || cancelled) return;
        const json = await res.json();
        const latestHb = json.latestHeartbeat;
        if (!latestHb) {
          setIsAppDown(false);
          return;
        }
        const ageMs = Date.now() - new Date(latestHb.created_at).getTime();
        const down = latestHb.status === 'down' || ageMs > 5 * 60 * 1000;
        setIsAppDown(down);
      } catch {
        // Ignore
      }
    };

    checkHeartbeat();
    const interval = setInterval(checkHeartbeat, 30000);
    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [activeProject]);

  const handleSignOut = async () => {
    await supabase.auth.signOut();
    router.push('/login');
    router.refresh();
  };

  const SidebarContent = () => (
    <div className="flex h-full flex-col justify-between bg-[#09090b] p-4">
      <div>
        <Link href="/dashboard" className="mb-6 flex items-center gap-2.5 px-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-zinc-100 text-zinc-950 font-bold text-sm tracking-tight">
            TX
          </div>
          <div>
            <span className="text-base font-semibold tracking-tight text-zinc-50">TrackX</span>
            <span className="ml-2 rounded bg-zinc-800 px-1.5 py-0.5 text-[10px] font-medium text-zinc-400">v1.0</span>
          </div>
        </Link>

        <nav className="space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={cn(
                  'flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                  active
                    ? 'bg-zinc-900 text-zinc-50 border border-zinc-800'
                    : 'text-zinc-400 hover:bg-zinc-900/60 hover:text-zinc-200'
                )}
              >
                <Icon className="h-4 w-4 shrink-0" />
                {item.label}
              </Link>
            );
          })}
        </nav>
      </div>

      <div className="border-t border-zinc-800/80 pt-4">
        {userEmail && <p className="mb-2 truncate px-2 text-xs text-zinc-500">{userEmail}</p>}
        <Button
          variant="ghost"
          size="sm"
          onClick={handleSignOut}
          className="w-full justify-start gap-2.5 text-zinc-400 hover:text-red-400"
        >
          <LogOut className="h-4 w-4" />
          Sign out
        </Button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[#09090b] text-zinc-100">
      {/* Desktop Sidebar */}
      <aside className="hidden w-60 shrink-0 border-r border-zinc-800/80 lg:block">
        <div className="sticky top-0 h-screen">
          <SidebarContent />
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="fixed inset-0 bg-black/70" onClick={() => setMobileOpen(false)} />
          <div className="relative z-10 w-64 border-r border-zinc-800 bg-[#09090b]">
            <button
              onClick={() => setMobileOpen(false)}
              className="absolute right-3 top-4 rounded-md p-1 text-zinc-400 hover:text-zinc-100"
              aria-label="Close navigation"
            >
              <X className="h-5 w-5" />
            </button>
            <SidebarContent />
          </div>
        </div>
      )}

      {/* Main Content */}
      <div className="flex flex-1 flex-col min-w-0">
        {/* Top Bar */}
        <header className="sticky top-0 z-30 flex flex-wrap items-center justify-between gap-3 border-b border-zinc-800/80 bg-[#09090b]/90 px-4 py-3 backdrop-blur-md lg:px-6">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setMobileOpen(true)}
              className="rounded-md border border-zinc-800 p-1.5 text-zinc-400 hover:text-zinc-100 lg:hidden"
              aria-label="Open navigation"
            >
              <Menu className="h-5 w-5" />
            </button>

            {/* Project Switcher */}
            <div className="flex items-center gap-2">
              <span className="hidden text-xs font-medium text-zinc-500 sm:inline">Project:</span>
              {loading ? (
                <div className="h-8 w-40 animate-pulse rounded-md bg-zinc-900" />
              ) : projects.length > 0 ? (
                <select
                  value={activeProject?.id || ''}
                  onChange={(e) => setActiveProjectId(e.target.value)}
                  className="h-8 rounded-md border border-zinc-800 bg-zinc-900 px-2.5 text-xs font-medium text-zinc-100 focus:outline-none focus:ring-1 focus:ring-zinc-600"
                >
                  {projects.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              ) : (
                <Link href="/projects">
                  <Button size="sm" variant="outline" className="h-8 gap-1.5 text-xs">
                    <Plus className="h-3.5 w-3.5" />
                    Create Project
                  </Button>
                </Link>
              )}
              {projects.length > 0 && (
                <Link href="/projects" title="Manage Projects">
                  <Button size="icon" variant="ghost" className="h-8 w-8 border border-zinc-800/80">
                    <Plus className="h-3.5 w-3.5" />
                  </Button>
                </Link>
              )}
            </div>
          </div>

          {/* Platform & Date Range Filters */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 rounded-lg border border-zinc-800 bg-zinc-900/70 p-0.5">
              {(
                [
                  { value: 'all', label: 'All' },
                  { value: 'web', label: 'Web' },
                  { value: 'capacitor', label: 'Capacitor' },
                  { value: 'mobile', label: 'Mobile' },
                ] as { value: PlatformFilter; label: string }[]
              ).map((opt) => (
                <button
                  key={opt.value}
                  onClick={() => setPlatformFilter(opt.value)}
                  className={cn(
                    'rounded-md px-2.5 py-1 text-xs font-medium transition-colors',
                    platformFilter === opt.value
                      ? 'bg-zinc-800 text-zinc-50 shadow-sm'
                      : 'text-zinc-400 hover:text-zinc-200'
                  )}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1 rounded-lg border border-zinc-800 bg-zinc-900/70 p-0.5">
              {(
                [
                  { value: 'today', label: 'Today' },
                  { value: '7d', label: '7 Days' },
                  { value: '30d', label: '30 Days' },
                ] as { value: DateRangeOption; label: string }[]
              ).map((opt) => (
                <button
                  key={opt.value}
                  onClick={() => setDateRange(opt.value)}
                  className={cn(
                    'rounded-md px-2.5 py-1 text-xs font-medium transition-colors',
                    dateRange === opt.value
                      ? 'bg-zinc-800 text-zinc-50 shadow-sm'
                      : 'text-zinc-400 hover:text-zinc-200'
                  )}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </header>

        {/* Big Red Banner if App Down (>15m without heartbeat) */}
        {isAppDown && activeProject && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-red-500/40 bg-red-500/15 px-4 py-2.5 text-red-300 lg:px-6">
            <div className="flex items-center gap-2.5 text-sm font-semibold">
              <AlertTriangle className="h-4 w-4 shrink-0 text-red-400" />
              <span>App Down - Wakeup Needed ({activeProject.name})</span>
              <span className="hidden text-xs font-normal text-red-300/80 sm:inline">
                No heartbeat received in the last 5 minutes.
              </span>
            </div>
            <Link href="/uptime">
              <Button size="sm" variant="destructive" className="h-7 text-xs">
                Inspect Uptime
              </Button>
            </Link>
          </div>
        )}

        <main className="flex-1 p-4 lg:p-6">{children}</main>
      </div>
    </div>
  );
}

