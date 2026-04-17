import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import webpush, { type PushSubscription, type WebPushError } from 'web-push';
import { getActionLabel } from '@/lib/labels';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? '';
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY ?? '';
const vapidPublicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? '';
const vapidPrivateKey = process.env.VAPID_PRIVATE_KEY ?? '';
const vapidSubject = process.env.VAPID_SUBJECT ?? '';

export const runtime = 'nodejs';

export async function POST(request: Request) {
  if (!supabaseUrl || !supabaseServiceKey) {
    return NextResponse.json({ error: 'Missing Supabase config' }, { status: 500 });
  }
  if (!vapidPublicKey || !vapidPrivateKey || !vapidSubject) {
    return NextResponse.json({ error: 'Missing VAPID config' }, { status: 500 });
  }

  let body: { log_id?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });
  }

  const logId = body.log_id;
  if (!logId || typeof logId !== 'string') {
    return NextResponse.json({ error: 'log_id required' }, { status: 400 });
  }

  console.log('[notify] request log_id=', logId);
  const supabase = createClient(supabaseUrl, supabaseServiceKey);

  const { data: log, error: logError } = await supabase
    .from('feeding_logs')
    .select('id, room_id, member_id, rooms(cat_name, household_id)')
    .eq('id', logId)
    .single();

  if (logError || !log) {
    console.error('[notify] log fetch error:', logError);
    return NextResponse.json({ error: 'log not found' }, { status: 404 });
  }

  const roomData = log.rooms as unknown as { cat_name: string; household_id: string } | null;
  if (!roomData?.household_id) {
    return NextResponse.json({ error: 'room not found' }, { status: 404 });
  }

  const { data: reporter, error: reporterError } = await supabase
    .from('members')
    .select('display_name')
    .eq('id', log.member_id)
    .single();

  if (reporterError || !reporter) {
    console.error('[notify] reporter fetch error:', reporterError);
    return NextResponse.json({ error: 'reporter not found' }, { status: 404 });
  }

  const { data: members, error: membersError } = await supabase
    .from('members')
    .select('id, push_subscription')
    .eq('household_id', roomData.household_id)
    .neq('id', log.member_id)
    .not('push_subscription', 'is', null);

  if (membersError) {
    console.error('[notify] members fetch error:', membersError);
    return NextResponse.json({ error: 'members fetch error' }, { status: 500 });
  }

  console.log(
    `[notify] household=${roomData.household_id} reporter=${log.member_id} targets=${members?.length ?? 0}`
  );

  webpush.setVapidDetails(vapidSubject, vapidPublicKey, vapidPrivateKey);

  const actionLabel = getActionLabel(roomData.cat_name);
  const payload = JSON.stringify({
    title: `🐱 ${actionLabel}`,
    body: `${reporter.display_name} が報告しました`,
    tag: `feeding-${log.room_id}`,
    url: '/',
  });

  let sent = 0;
  const staleMemberIds: string[] = [];
  const perMember: Array<{ id: string; endpoint_host: string | null; status: number | 'ok' | 'error'; body?: string }> = [];

  await Promise.allSettled(
    (members ?? []).map(async (member) => {
      const sub = member.push_subscription as PushSubscription | null;
      if (!sub?.endpoint) {
        perMember.push({ id: member.id, endpoint_host: null, status: 'error', body: 'no endpoint' });
        return;
      }
      const host = (() => {
        try {
          return new URL(sub.endpoint).host;
        } catch {
          return null;
        }
      })();

      try {
        await webpush.sendNotification(sub, payload);
        sent++;
        perMember.push({ id: member.id, endpoint_host: host, status: 'ok' });
        console.log(`[notify] sent to member ${member.id}`);
      } catch (err) {
        const wpErr = err as WebPushError;
        const status = wpErr.statusCode;
        perMember.push({ id: member.id, endpoint_host: host, status: status ?? 'error', body: wpErr.body });
        if (status === 404 || status === 410) {
          staleMemberIds.push(member.id);
          console.warn(`[notify] stale sub for member ${member.id} (status=${status})`);
        } else {
          console.error(
            `[notify] push failed for member ${member.id} status=${status} body=${wpErr.body} err=`,
            err
          );
        }
      }
    })
  );

  if (staleMemberIds.length > 0) {
    const { error: clearError } = await supabase
      .from('members')
      .update({ push_subscription: null })
      .in('id', staleMemberIds);
    if (clearError) {
      console.error('[notify] clear stale subs error:', clearError);
    }
  }

  return NextResponse.json({
    sent,
    stale: staleMemberIds.length,
    reporter: log.member_id,
    targets: members?.length ?? 0,
    perMember,
  });
}
