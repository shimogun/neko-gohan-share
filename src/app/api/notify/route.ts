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

  await Promise.allSettled(
    (members ?? []).map(async (member) => {
      const sub = member.push_subscription as PushSubscription | null;
      if (!sub?.endpoint) return;

      try {
        await webpush.sendNotification(sub, payload);
        sent++;
      } catch (err) {
        const wpErr = err as WebPushError;
        const status = wpErr.statusCode;
        if (status === 404 || status === 410) {
          staleMemberIds.push(member.id);
        } else {
          console.error(
            `[notify] push failed for member ${member.id} status=${status} body=${wpErr.body}`,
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

  return NextResponse.json({ sent, stale: staleMemberIds.length });
}
