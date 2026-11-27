import { NextRequest } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { corsOptionsResponse, isOriginAllowed, jsonWithCors } from '@/lib/cors';
import { checkRateLimit } from '@/lib/rate-limit';
import { logsPayloadSchema } from '@/lib/validation';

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

    const parsed = logsPayloadSchema.safeParse(rawBody);
    if (!parsed.success) {
      return jsonWithCors(
        request,
        { error: parsed.error.issues[0]?.message || 'Invalid request payload' },
        400
      );
    }

    const { level, message, screen, timestamp, metadata } = parsed.data;

    const admin = createAdminClient();
    const { data: project, error: projectError } = await admin
      .from('projects')
      .select('id, tracking_enabled')
      .eq('api_key', apiKey)
      .single();

    if (projectError || !project) {
      return jsonWithCors(request, { error: 'Invalid API key' }, 401);
    }

    if (!project.tracking_enabled) {
      return jsonWithCors(request, { success: true, ignored: true, reason: 'Tracking is disabled' }, 200);
    }

    const createdAt =
      timestamp && !Number.isNaN(Date.parse(timestamp))
        ? new Date(timestamp).toISOString()
        : new Date().toISOString();

    const { data: logRow, error: insertError } = await admin
      .from('logs')
      .insert({
        project_id: project.id,
        level,
        message,
        screen: screen ?? null,
        metadata: metadata ?? {},
        created_at: createdAt,
      })
      .select('id')
      .single();

    if (insertError) {
      return jsonWithCors(request, { error: insertError.message }, 500);
    }

    return jsonWithCors(request, { success: true, logId: logRow?.id });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Internal server error';
    return jsonWithCors(request, { error: message }, 500);
  }
}
