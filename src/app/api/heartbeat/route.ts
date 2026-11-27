import { NextRequest } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { corsOptionsResponse, isOriginAllowed, jsonWithCors } from '@/lib/cors';
import { checkRateLimit } from '@/lib/rate-limit';
import { heartbeatPayloadSchema } from '@/lib/validation';

export async function OPTIONS(request: NextRequest) {
  return corsOptionsResponse(request);
}

export async function POST(request: NextRequest) {
  if (!isOriginAllowed(request)) {
    return jsonWithCors(request, { error: 'Origin not allowed' }, 403);
  }

  try {
    const rawBody = await request.json().catch(() => null);
    if (!rawBody || typeof rawBody !== 'object') {
      return jsonWithCors(request, { error: 'Invalid JSON payload' }, 400);
    }

    const apiKey = (rawBody.apiKey || request.headers.get('x-trackx-key')) as string | undefined;
    if (!apiKey || typeof apiKey !== 'string' || !apiKey.trim()) {
      return jsonWithCors(request, { error: 'Missing API key' }, 401);
    }

    const rate = checkRateLimit(apiKey);
    if (!rate.allowed) {
      return jsonWithCors(
        request,
        { error: 'Rate limit exceeded (max 100 requests/min per API key)' },
        429,
        { 'Retry-After': String(rate.retryAfterSec) }
      );
    }

    const parsed = heartbeatPayloadSchema.safeParse(rawBody);
    if (!parsed.success) {
      return jsonWithCors(
        request,
        { error: parsed.error.issues[0]?.message || 'Invalid request payload' },
        400
      );
    }

    const { appVersion, isAlive, status: rawStatus, latencyMs, latency_ms } = parsed.data;

    const admin = createAdminClient();
    const { data: project, error: projectError } = await admin
      .from('projects')
      .select('id, name, tracking_enabled')
      .eq('api_key', apiKey)
      .single();

    if (projectError || !project) {
      return jsonWithCors(request, { error: 'Invalid API key' }, 401);
    }

    if (!project.tracking_enabled) {
      return jsonWithCors(request, { success: true, ignored: true, reason: 'Tracking is disabled' }, 200);
    }

    const isUp = rawStatus ? rawStatus !== 'down' : isAlive;
    const status = isUp ? 'up' : 'down';
    const resolvedLatency = typeof latency_ms === 'number' ? latency_ms : typeof latencyMs === 'number' ? latencyMs : 0;
    const now = new Date().toISOString();

    const { data: hb, error: hbError } = await admin
      .from('heartbeats')
      .insert({
        project_id: project.id,
        status,
        app_version: appVersion ?? null,
        latency_ms: Math.round(resolvedLatency),
        created_at: now,
      })
      .select('id, status')
      .single();

    if (hbError) {
      return jsonWithCors(request, { error: hbError.message }, 500);
    }

    if (!isUp) {
      const fingerprint = 'wakeup-app-down';
      const { data: existing } = await admin
        .from('issues')
        .select('id, count, status')
        .eq('project_id', project.id)
        .eq('fingerprint', fingerprint)
        .single();

      if (existing) {
        await admin
          .from('issues')
          .update({
            count: (existing.count || 1) + 1,
            last_seen: now,
            status: 'unresolved',
          })
          .eq('id', existing.id);
      } else {
        await admin.from('issues').insert({
          project_id: project.id,
          fingerprint,
          title: `App Down - Wakeup Needed (${project.name})`,
          message: `Heartbeat reported isAlive=false for ${project.name}.`,
          stack: 'HeartbeatMonitor: App reported offline / unreachable.',
          type: 'native_crash',
          platform: 'unknown',
          count: 1,
          first_seen: now,
          last_seen: now,
          status: 'unresolved',
        });
      }
    }

    return jsonWithCors(request, { success: true, heartbeatId: hb?.id, status });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Internal server error';
    return jsonWithCors(request, { error: message }, 500);
  }
}
