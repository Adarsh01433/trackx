import { NextRequest } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { corsOptionsResponse, isOriginAllowed, jsonWithCors } from '@/lib/cors';
import { extractIssueTitle, generateErrorFingerprint } from '@/lib/fingerprint';
import { checkRateLimit } from '@/lib/rate-limit';
import { trackPayloadSchema } from '@/lib/validation';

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

    const parsed = trackPayloadSchema.safeParse(rawBody);
    if (!parsed.success) {
      return jsonWithCors(
        request,
        { error: parsed.error.issues[0]?.message || 'Invalid request payload' },
        400
      );
    }

    const { type, platform, message, stack, screen, device, os, appVersion, userId, breadcrumbs, logs, metadata } =
      parsed.data;

    const admin = createAdminClient();

    // Verify project by API key
    const { data: project, error: projectError } = await admin
      .from('projects')
      .select('id, tracking_enabled')
      .eq('api_key', apiKey)
      .single();

    if (projectError || !project) {
      return jsonWithCors(request, { error: 'Invalid API key' }, 401);
    }

    if (!project.tracking_enabled) {
      return jsonWithCors(request, { success: true, ignored: true, reason: 'Tracking is disabled for this project' }, 200);
    }

    const fingerprint = generateErrorFingerprint(type, message, stack);
    const now = new Date().toISOString();

    const { data: existingIssue } = await admin
      .from('issues')
      .select('id, count, status')
      .eq('project_id', project.id)
      .eq('fingerprint', fingerprint)
      .single();

    let issueId: string;

    if (existingIssue) {
      issueId = existingIssue.id;
      const nextStatus = existingIssue.status === 'resolved' ? 'unresolved' : existingIssue.status;
      await admin
        .from('issues')
        .update({
          count: (existingIssue.count || 1) + 1,
          last_seen: now,
          status: nextStatus,
          ...(stack ? { stack } : {}),
        })
        .eq('id', existingIssue.id);
    } else {
      const title = extractIssueTitle(message, type);
      const { data: newIssue, error: issueInsertError } = await admin
        .from('issues')
        .insert({
          project_id: project.id,
          fingerprint,
          title,
          message,
          stack: stack ?? null,
          type,
          platform,
          count: 1,
          first_seen: now,
          last_seen: now,
          status: 'unresolved',
        })
        .select('id')
        .single();

      if (issueInsertError || !newIssue) {
        return jsonWithCors(request, { error: issueInsertError?.message || 'Failed to create issue' }, 500);
      }
      issueId = newIssue.id;
    }

    const { data: eventRow, error: eventInsertError } = await admin
      .from('events')
      .insert({
        issue_id: issueId,
        project_id: project.id,
        user_id: userId ?? null,
        device: device ?? null,
        os: os ?? null,
        app_version: appVersion ?? null,
        screen: screen ?? null,
        platform,
        breadcrumbs: breadcrumbs ?? [],
        logs: logs ?? [],
        metadata: metadata ?? {},
        created_at: now,
      })
      .select('id')
      .single();

    if (eventInsertError) {
      return jsonWithCors(request, { error: eventInsertError.message }, 500);
    }

    return jsonWithCors(request, {
      success: true,
      issueId,
      eventId: eventRow?.id,
      fingerprint,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Internal server error';
    return jsonWithCors(request, { error: message }, 500);
  }
}
