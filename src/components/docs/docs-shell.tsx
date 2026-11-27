'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  ArrowLeft,
  ChevronDown,
  ChevronRight,
  Clock,
  ExternalLink,
  Menu,
  Moon,
  Search,
  Sun,
  ThumbsDown,
  ThumbsUp,
  X,
} from 'lucide-react';
import { ALL_DOCS_PAGES, DOCS_SECTIONS } from '@/components/docs/docs-config';
import { useDocs } from '@/components/docs/docs-context';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';

export function DocsShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { codeTheme, toggleCodeTheme } = useDocs();

  const [search, setSearch] = useState('');
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});
  const [helpfulVote, setHelpfulVote] = useState<'yes' | 'no' | null>(null);

  const currentPage = useMemo(
    () => ALL_DOCS_PAGES.find((p) => p.href === pathname) || ALL_DOCS_PAGES[0],
    [pathname]
  );

  const filteredSections = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return DOCS_SECTIONS;

    return DOCS_SECTIONS.map((sec) => ({
      ...sec,
      items: sec.items.filter(
        (item) =>
          item.title.toLowerCase().includes(q) ||
          item.description.toLowerCase().includes(q) ||
          item.keywords.some((k) => k.toLowerCase().includes(q))
      ),
    })).filter((sec) => sec.items.length > 0);
  }, [search]);

  const toggleSection = (title: string) => {
    setCollapsed((prev) => ({ ...prev, [title]: !prev[title] }));
  };

  const SidebarNav = () => (
    <div className="flex h-full flex-col bg-[#09090b] p-4">
      <div className="mb-4 flex items-center justify-between">
        <Link href="/docs" className="flex items-center gap-2">
          <div className="flex h-7 w-7 items-center justify-center rounded-md bg-zinc-100 text-xs font-bold text-zinc-950">
            TX
          </div>
          <span className="text-sm font-semibold tracking-tight text-zinc-50">TrackX Docs</span>
        </Link>
        <Link
          href="/dashboard"
          className="inline-flex items-center gap-1 rounded-md border border-zinc-800 px-2 py-1 text-[11px] text-zinc-400 hover:text-zinc-100"
        >
          <ArrowLeft className="h-3 w-3" />
          App
        </Link>
      </div>

      {/* Instant Search */}
      <div className="relative mb-5">
        <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-zinc-500" />
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search docs..."
          className="h-8 pl-8 text-xs"
        />
      </div>

      {/* Collapsible Sections */}
      <nav className="flex-1 space-y-4 overflow-y-auto pr-1">
        {filteredSections.map((section) => {
          const isCollapsed = collapsed[section.title] && !search.trim();
          return (
            <div key={section.title}>
              <button
                type="button"
                onClick={() => toggleSection(section.title)}
                className="mb-1.5 flex w-full items-center justify-between px-2 text-[11px] font-semibold uppercase tracking-wider text-zinc-500 hover:text-zinc-300"
              >
                <span>{section.title}</span>
                {isCollapsed ? <ChevronRight className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
              </button>

              {!isCollapsed && (
                <div className="space-y-0.5 border-l border-zinc-800/80 ml-2">
                  {section.items.map((item) => {
                    const active = pathname === item.href;
                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        onClick={() => setMobileOpen(false)}
                        className={cn(
                          '-ml-[1px] block border-l-2 py-1.5 pl-3 pr-2 text-xs font-medium transition-colors',
                          active
                            ? 'border-blue-500 bg-blue-500/10 text-blue-400'
                            : 'border-transparent text-zinc-400 hover:border-zinc-700 hover:text-zinc-100'
                        )}
                      >
                        {item.title}
                      </Link>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}

        {filteredSections.length === 0 && (
          <p className="px-2 text-xs text-zinc-500">No pages match &ldquo;{search}&rdquo;.</p>
        )}
      </nav>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[#09090b] text-zinc-100">
      {/* Left Sidebar (Desktop) */}
      <aside className="hidden w-64 shrink-0 border-r border-zinc-800/80 lg:block">
        <div className="sticky top-0 h-screen">
          <SidebarNav />
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="fixed inset-0 bg-black/70" onClick={() => setMobileOpen(false)} />
          <div className="relative z-10 w-64 border-r border-zinc-800 bg-[#09090b]">
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              className="absolute right-3 top-4 rounded p-1 text-zinc-400 hover:text-zinc-100"
              aria-label="Close docs menu"
            >
              <X className="h-4 w-4" />
            </button>
            <SidebarNav />
          </div>
        </div>
      )}

      {/* Center + Right */}
      <div className="flex flex-1 flex-col min-w-0">
        {/* Top Docs Header */}
        <header className="sticky top-0 z-30 flex flex-wrap items-center justify-between gap-3 border-b border-zinc-800/80 bg-[#09090b]/90 px-4 py-3 backdrop-blur-md lg:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="rounded-md border border-zinc-800 p-1.5 text-zinc-400 hover:text-zinc-100 lg:hidden"
              aria-label="Open docs menu"
            >
              <Menu className="h-4 w-4" />
            </button>

            {/* Breadcrumb */}
            <div className="flex items-center gap-1.5 text-xs text-zinc-500">
              <Link href="/docs" className="hover:text-zinc-200">
                Docs
              </Link>
              <span>/</span>
              <span className="hidden sm:inline">{currentPage.section}</span>
              <span className="hidden sm:inline">/</span>
              <span className="font-medium text-zinc-200">{currentPage.title}</span>
            </div>
          </div>

          {/* Right Controls: Code Theme Toggle + Helpful + Edit on GitHub */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={toggleCodeTheme}
              title="Toggle dark/light theme for code blocks"
              className="inline-flex items-center gap-1.5 rounded-md border border-zinc-800 bg-zinc-900/70 px-2.5 py-1 text-[11px] font-medium text-zinc-300 hover:bg-zinc-800"
            >
              {codeTheme === 'dark' ? <Sun className="h-3 w-3 text-amber-400" /> : <Moon className="h-3 w-3 text-blue-400" />}
              Code: {codeTheme === 'dark' ? 'Dark' : 'Light'}
            </button>

            <div className="hidden items-center gap-1.5 rounded-md border border-zinc-800 bg-zinc-900/70 px-2.5 py-1 text-[11px] text-zinc-400 sm:flex">
              <span>Was this helpful?</span>
              <button
                type="button"
                onClick={() => setHelpfulVote('yes')}
                className={cn(
                  'inline-flex items-center gap-1 rounded px-1.5 py-0.5 hover:bg-zinc-800',
                  helpfulVote === 'yes' && 'text-emerald-400 font-semibold'
                )}
              >
                <ThumbsUp className="h-3 w-3" /> Yes
              </button>
              <button
                type="button"
                onClick={() => setHelpfulVote('no')}
                className={cn(
                  'inline-flex items-center gap-1 rounded px-1.5 py-0.5 hover:bg-zinc-800',
                  helpfulVote === 'no' && 'text-red-400 font-semibold'
                )}
              >
                <ThumbsDown className="h-3 w-3" /> No
              </button>
            </div>

            <a
              href={`https://github.com/trackx-monitoring/trackx-docs/edit/main${currentPage.href}.tsx`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 rounded-md border border-zinc-800 px-2.5 py-1 text-[11px] font-medium text-zinc-300 hover:bg-zinc-900 hover:text-white"
            >
              Edit on GitHub
              <ExternalLink className="h-3 w-3" />
            </a>
          </div>
        </header>

        <div className="mx-auto flex w-full max-w-6xl flex-1 gap-10 px-4 py-8 lg:px-8">
          {/* Main Article */}
          <article className="min-w-0 flex-1 max-w-3xl">
            <div className="mb-6 flex flex-wrap items-center gap-3 text-[11px] text-zinc-500">
              <span>Last updated: {currentPage.lastUpdated}</span>
              <span>•</span>
              <span className="inline-flex items-center gap-1">
                <Clock className="h-3 w-3" />
                {currentPage.readingTime}
              </span>
            </div>

            {children}
          </article>

          {/* Right Sidebar: On this page */}
          <aside className="hidden w-52 shrink-0 xl:block">
            <div className="sticky top-20">
              <p className="mb-3 text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                On this page
              </p>
              <ul className="space-y-2 border-l border-zinc-800 pl-3 text-xs">
                {currentPage.headings.map((h) => (
                  <li key={h.id}>
                    <a href={`#${h.id}`} className="text-zinc-400 transition-colors hover:text-zinc-100">
                      {h.label}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}
