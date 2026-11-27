import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const admin = createAdminClient();
    const { searchParams } = new URL(request.url);
    const projectId = searchParams.get('projectId');
    const since = searchParams.get('since') || new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
    const scope = searchParams.get('scope') || 'dashboard';

    // Always verify project ownership
    const { data: userProjects, error: projErr } = await admin
      .from('projects')
      .select('*')
      .eq('user_id', user.id)
      .order('created_at', { ascending: true });

    if (projErr) {
      return NextResponse.json({ error: projErr.message }, { status: 500 });
    }

    const ownedIds = (userProjects || []).map((p) => p.id);
    if (projectId && !ownedIds.includes(projectId)) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    if (scope === 'uptime') {
      if (ownedIds.length === 0) {
        return NextResponse.json({ heartbeats: [], logs: [], events: [] });
      }
      const since30d = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
      const [hbRes, logsRes, eventsRes] = await Promise.all([
        admin
          .from('heartbeats')
          .select('*')
          .in('project_id', ownedIds)
          .gte('created_at', since30d)
          .order('created_at', { ascending: false })
          .limit(2000),
        projectId
          ? admin
              .from('logs')
              .select('*')
              .eq('project_id', projectId)
              .gte('created_at', since30d)
              .order('created_at', { ascending: false })
              .limit(300)
          : Promise.resolve({ data: [] }),
        projectId
          ? admin
              .from('events')
              .select('*')
              .eq('project_id', projectId)
              .gte('created_at', since30d)
              .order('created_at', { ascending: false })
              .limit(300)
          : Promise.resolve({ data: [] }),
      ]);

      return NextResponse.json({
        heartbeats: hbRes.data || [],
        logs: logsRes.data || [],
        events: eventsRes.data || [],
      });
    }

    if (!projectId) {
      return NextResponse.json({ issues: [], events: [], logs: [], heartbeats: [] });
    }

    if (scope === 'latest-heartbeat') {
      const { data: latestHb } = await admin
        .from('heartbeats')
        .select('status, created_at')
        .eq('project_id', projectId)
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();

      return NextResponse.json({ latestHeartbeat: latestHb || null });
    }

    if (scope === 'logs') {
      const { data: logs } = await admin
        .from('logs')
        .select('*')
        .eq('project_id', projectId)
        .gte('created_at', since)
        .order('created_at', { ascending: false })
        .limit(300);

      return NextResponse.json({ logs: logs || [] });
    }

    if (scope === 'issues') {
      const [issuesRes, eventsRes] = await Promise.all([
        admin
          .from('issues')
          .select('*')
          .eq('project_id', projectId)
          .gte('last_seen', since)
          .order('last_seen', { ascending: false }),
        admin
          .from('events')
          .select('issue_id, user_id, screen')
          .eq('project_id', projectId)
          .gte('created_at', since),
      ]);

      return NextResponse.json({
        issues: issuesRes.data || [],
        events: eventsRes.data || [],
      });
    }

    // Default: dashboard / ui-health
    const [issuesRes, eventsRes, logsRes, hbRes] = await Promise.all([
      admin
        .from('issues')
        .select('*')
        .eq('project_id', projectId)
        .gte('last_seen', since)
        .order('last_seen', { ascending: false })
        .limit(100),
      admin
        .from('events')
        .select('*')
        .eq('project_id', projectId)
        .gte('created_at', since)
        .order('created_at', { ascending: true })
        .limit(1000),
      admin
        .from('logs')
        .select('*')
        .eq('project_id', projectId)
        .gte('created_at', since)
        .order('created_at', { ascending: false })
        .limit(500),
      admin
        .from('heartbeats')
        .select('*')
        .eq('project_id', projectId)
        .gte('created_at', since)
        .order('created_at', { ascending: false })
        .limit(500),
    ]);

    return NextResponse.json({
      issues: issuesRes.data || [],
      events: eventsRes.data || [],
      logs: logsRes.data || [],
      heartbeats: hbRes.data || [],
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Internal server error';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
