import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import type { DateRangeOption, PlatformFilter } from '@/types/trackx';

export function matchesPlatformFilter(platform: string | undefined | null, filter: PlatformFilter): boolean {
  if (filter === 'all') return true;
  const p = (platform || 'unknown').toLowerCase();
  if (filter === 'web') return p === 'web';
  if (filter === 'capacitor') return p === 'capacitor';
  if (filter === 'mobile') return p === 'react-native' || p === 'mobile';
  return true;
}

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatRelativeTime(dateInput: string | Date): string {
  const date = typeof dateInput === 'string' ? new Date(dateInput) : dateInput;
  const diffMs = Date.now() - date.getTime();
  const diffSec = Math.floor(diffMs / 1000);

  if (diffSec < 10) return 'just now';
  if (diffSec < 60) return `${diffSec}s ago`;

  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;

  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;

  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 30) return `${diffDay}d ago`;

  return date.toLocaleDateString();
}

export function getDateRangeStart(range: DateRangeOption): Date {
  const now = new Date();
  if (range === 'today') {
    const start = new Date(now);
    start.setHours(0, 0, 0, 0);
    return start;
  }
  if (range === '7d') {
    return new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
  }
  return new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
}

export function getDsn(apiKey: string, origin?: string): string {
  const base =
    origin ||
    (typeof window !== 'undefined' ? window.location.origin : process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000');
  try {
    const url = new URL(base);
    return `${url.protocol}//${apiKey}@${url.host}/api/track`;
  } catch {
    return `https://${apiKey}@trackx.app/api/track`;
  }
}

export function getHealthStatus(score: number): {
  label: string;
  color: 'green' | 'yellow' | 'red';
} {
  if (score >= 85) return { label: 'Healthy', color: 'green' };
  if (score >= 70) return { label: 'Warning', color: 'yellow' };
  return { label: 'Critical', color: 'red' };
}

export function maskApiKey(apiKey: string | null | undefined): string {
  if (!apiKey) return '******';
  if (apiKey.length <= 6) return `${apiKey}***`;
  return `${apiKey.slice(0, 6)}***`;
}

