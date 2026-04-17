import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import webpush from 'web-push';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? '';
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY ?? '';
const vapidPublicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? '';
const vapidPrivateKey = process.env.VAPID_PRIVATE_KEY ?? '';
const vapidSubject = process.env.VAPID_SUBJECT ?? '';

export async function GET(request: Request) {
  // Vercel Cronからの呼び出しを検証
  const authHeader = request.headers.get('authorization');
  if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  if (!supabaseUrl || !supabaseServiceKey) {
    return NextResponse.json({ error: 'Missing Supabase config' }, { status: 500 });
  }

  const supabase = createClient(supabaseUrl, supabaseServiceKey);

  // 現在時刻（日本時間）を "HH:mm" で取得
  const now = new Date();
  const jstTime = new Intl.DateTimeFormat('ja-JP', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    timeZone: 'Asia/Tokyo',
  }).format(now);

  // 該当時刻のリマインダーを取得
  const { data: reminders, error: remindersError } = await supabase
    .from('reminders')
    .select('id, room_id, label, rooms(cat_name, household_id)')
    .eq('time', jstTime);

  if (remindersError) {
    console.error('[check-reminders] fetch error:', remindersError);
    return NextResponse.json({ error: 'Fetch failed' }, { status: 500 });
  }

  if (!reminders || reminders.length === 0) {
    return NextResponse.json({ sent: 0, time: jstTime });
  }

  // VAPID設定
  if (vapidPublicKey && vapidPrivateKey && vapidSubject) {
    webpush.setVapidDetails(vapidSubject, vapidPublicKey, vapidPrivateKey);
  }

  let totalSent = 0;

  for (const reminder of reminders) {
    const roomData = reminder.rooms as unknown as { cat_name: string; household_id: string } | null;
    const catName = roomData?.cat_name ?? '';
    const householdId = roomData?.household_id;

    if (!householdId) {
      console.error(`[check-reminders] household_id missing for reminder ${reminder.id}`);
      continue;
    }

    // 所属 household の全メンバー（push_subscription あり）を取得
    const { data: members, error: membersError } = await supabase
      .from('members')
      .select('id, push_subscription')
      .eq('household_id', householdId)
      .not('push_subscription', 'is', null);

    if (membersError || !members) {
      console.error(`[check-reminders] members fetch error for household ${householdId}:`, membersError);
      continue;
    }

    const payload = JSON.stringify({
      title: `⏰ ${reminder.label}`,
      body: `${catName}の${reminder.label} の時間です`,
    });

    for (const member of members) {
      const sub = member.push_subscription;
      if (!sub?.endpoint) continue;

      try {
        await webpush.sendNotification(
          {
            endpoint: sub.endpoint,
            keys: sub.keys,
          },
          payload
        );
        totalSent++;
      } catch (err) {
        console.error(`[check-reminders] push failed for member ${member.id}:`, err);
      }
    }
  }

  return NextResponse.json({ sent: totalSent, time: jstTime });
}
