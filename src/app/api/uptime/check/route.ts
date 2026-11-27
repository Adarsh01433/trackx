import { NextRequest } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { NextResponse } from 'next/server';

const STALE_THRESHOLD_MS = 5 * 60 * 1000; // 5 minutes

/**
 * Checks the authenticated user's projects for stale heartbeats (>15 min).
 * If a project has heartbeats and the latest one is older than 15 minutes,
 * records a 'down' status and automatically creates/reopens a Wakeup Issue.
 */
export async function POST(request: NextRequest) {
  try {
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json().catch(() => ({}));
    const projectIdFilter = body.projectId as string | undefined;

    let query = supabase
      .from('projects')
      .select('id, name, tracking_enabled')
      .eq('user_id', user.id)
      .eq('tracking_enabled', true);

    if (projectIdFilter) {
      query = query.eq('id', projectIdFilter);
    }

    const { data: projects } = await query;
    if (!projects || projects.length === 0) {
      return NextResponse.json({ checked: 0, downProjects: [] });
    }

    const admin = createAdminClient();
    const now = new Date();
    const nowIso = now.toISOString();
    const downProjects: string[] = [];

    for (const proj of projects) {
      const { data: latestHb } = await admin
        .from('heartbeats')
        .select('id, status, created_at')
        .eq('project_id', proj.id)
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();

      if (!latestHb) continue; // No heartbeats sent yet (SDK not connected)

      const ageMs = now.getTime() - new Date(latestHb.created_at).getTime();
      if (ageMs > STALE_THRESHOLD_MS) {
        downProjects.push(proj.id);

        // Record a down heartbeat only if the latest one wasn't already 'down'
        if (latestHb.status !== 'down') {
          await admin.from('heartbeats').insert({
            project_id: proj.id,
            status: 'down',
            latency_ms: 0,
            created_at: nowIso,
          });
        }

        // Auto-create or reopen the Wakeup Needed issue
        const fingerprint = 'wakeup-app-down';
        const { data: existingIssue } = await admin
          .from('issues')
          .select('id, count, status')
          .eq('project_id', proj.id)
          .eq('fingerprint', fingerprint)
          .maybeSingle();

        if (!existingIssue) {
          await admin.from('issues').insert({
            project_id: proj.id,
            fingerprint,
            title: `App Down - Wakeup Needed (${proj.name})`,
            message: `No heartbeat received for over 5 minutes (last ping: ${latestHb.created_at}).`,
            stack: 'HeartbeatMonitor: Missed >5m heartbeat threshold.',
            type: 'native_crash',
            count: 1,
            first_seen: nowIso,
            last_seen: nowIso,
            status: 'unresolved',
          });
        } else if (existingIssue.status === 'resolved') {
          await admin
            .from('issues')
            .update({
              count: (existingIssue.count || 1) + 1,
              last_seen: nowIso,
              status: 'unresolved',
            })
            .eq('id', existingIssue.id);
        }
      }
    }

    return NextResponse.json({ checked: projects.length, downProjects });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Internal server error';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

