export type IssueType = 'js_error' | 'native_crash' | 'api_error' | 'ui_error';
export type IssueStatus = 'unresolved' | 'resolved' | 'ignored';
export type LogLevel = 'info' | 'warn' | 'error' | 'debug';
export type DateRangeOption = 'today' | '7d' | '30d';
export type PlatformType = 'web' | 'capacitor' | 'react-native' | 'unknown';
export type PlatformFilter = 'all' | 'web' | 'capacitor' | 'mobile';

export interface Project {
  id: string;
  user_id: string;
  name: string;
  api_key: string;
  tracking_enabled: boolean;
  retention_days: number;
  alert_email: string | null;
  created_at: string;
}

export interface Issue {
  id: string;
  project_id: string;
  fingerprint: string;
  title: string;
  message: string;
  stack: string | null;
  type: IssueType;
  platform?: PlatformType;
  count: number;
  first_seen: string;
  last_seen: string;
  status: IssueStatus;
}

export interface Breadcrumb {
  category?: string;
  message: string;
  screen?: string;
  data?: Record<string, unknown>;
  timestamp?: string;
}

export interface EventLogSnippet {
  level: string;
  message: string;
  screen?: string;
  timestamp?: string;
  metadata?: Record<string, unknown>;
}

export interface TrackEvent {
  id: string;
  issue_id: string;
  project_id: string;
  user_id: string | null;
  device: string | null;
  os: string | null;
  app_version: string | null;
  screen: string | null;
  platform?: PlatformType;
  breadcrumbs: Breadcrumb[];
  logs: EventLogSnippet[];
  metadata: Record<string, unknown>;
  created_at: string;
}

export interface LogEntry {
  id: string;
  project_id: string;
  level: LogLevel;
  message: string;
  screen: string | null;
  metadata: Record<string, unknown>;
  created_at: string;
}

export interface Heartbeat {
  id: string;
  project_id: string;
  status: 'up' | 'down';
  app_version: string | null;
  latency_ms: number;
  created_at: string;
}

