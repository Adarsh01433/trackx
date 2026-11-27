import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';

async function verifyIssueOwnership(issueId: string, userId: string) {
  const admin = createAdminClient();
  const { data: issue } = await admin.from('issues').select('*').eq('id', issueId).maybeSingle();
  if (!issue) return { status: 404 as const, issue: null, admin };

  const { data: project } = await admin
    .from('projects')
    .select('id, user_id')
    .eq('id', issue.project_id)
    .eq('user_id', userId)
    .maybeSingle();

  if (!project) return { status: 403 as const, issue: null, admin };
  return { status: 200 as const, issue, admin };
}

export async function GET(_request: NextRequest, { params }: { params: { id: string } }) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { status, issue, admin } = await verifyIssueOwnership(params.id, user.id);
  if (status !== 200 || !issue) return NextResponse.json({ error: 'Not found' }, { status });

  const { data: events } = await admin
    .from('events')
    .select('*')
    .eq('issue_id', issue.id)
    .order('created_at', { ascending: false })
    .limit(50);

  return NextResponse.json({ issue, events: events || [] });
}

export async function PATCH(request: NextRequest, { params }: { params: { id: string } }) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { status, issue, admin } = await verifyIssueOwnership(params.id, user.id);
  if (status !== 200 || !issue) return NextResponse.json({ error: 'Not found' }, { status });

  const body = await request.json().catch(() => ({}));
  if (!['unresolved', 'resolved', 'ignored'].includes(body.status)) {
    return NextResponse.json({ error: 'Invalid status' }, { status: 400 });
  }

  const { error } = await admin.from('issues').update({ status: body.status }).eq('id', issue.id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  return NextResponse.json({ success: true, status: body.status });
}

export async function DELETE(_request: NextRequest, { params }: { params: { id: string } }) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { status, issue, admin } = await verifyIssueOwnership(params.id, user.id);
  if (status !== 200 || !issue) return NextResponse.json({ error: 'Not found' }, { status });

  const { error } = await admin.from('issues').delete().eq('id', issue.id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  return NextResponse.json({ success: true });
}
