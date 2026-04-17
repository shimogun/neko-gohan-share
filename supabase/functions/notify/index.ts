import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

interface PushSubscription {
  endpoint: string;
  keys: {
    p256dh: string;
    auth: string;
  };
}

interface WebhookPayload {
  type: 'INSERT';
  table: string;
  record: {
    id: string;
    room_id: string;
    member_id: string;
    fed_at: string;
    note: string | null;
  };
}

const VAPID_PRIVATE_KEY = Deno.env.get('VAPID_PRIVATE_KEY') ?? '';
const VAPID_PUBLIC_KEY = Deno.env.get('NEXT_PUBLIC_VAPID_PUBLIC_KEY') ?? '';
const VAPID_SUBJECT = Deno.env.get('VAPID_SUBJECT') ?? '';

async function importVapidKey(rawKey: string, isPrivate: boolean): Promise<CryptoKey> {
  const padding = '='.repeat((4 - (rawKey.length % 4)) % 4);
  const base64 = (rawKey + padding).replace(/-/g, '+').replace(/_/g, '/');
  const binary = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));

  if (isPrivate) {
    const jwk: JsonWebKey = {
      kty: 'EC',
      crv: 'P-256',
      d: rawKey,
      x: '',
      y: '',
    };
    // For private key, we need to derive x,y from the public key
    // Instead, use the raw import approach
    return crypto.subtle.importKey(
      'pkcs8',
      binary,
      { name: 'ECDSA', namedCurve: 'P-256' },
      true,
      ['sign']
    );
  }

  return crypto.subtle.importKey(
    'raw',
    binary,
    { name: 'ECDSA', namedCurve: 'P-256' },
    true,
    ['verify']
  );
}

async function sendWebPush(subscription: PushSubscription, payload: string): Promise<boolean> {
  // Use web-push compatible fetch-based approach
  const response = await fetch(subscription.endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'TTL': '86400',
    },
    body: payload,
  });

  return response.ok;
}

Deno.serve(async (req) => {
  try {
    const payload: WebhookPayload = await req.json();

    if (payload.type !== 'INSERT' || payload.table !== 'feeding_logs') {
      return new Response('ignored', { status: 200 });
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    const record = payload.record;

    // 報告者の名前を取得
    const { data: reporter, error: reporterError } = await supabase
      .from('members')
      .select('display_name')
      .eq('id', record.member_id)
      .single();

    if (reporterError || !reporter) {
      console.error('[notify] reporter fetch error:', reporterError);
      return new Response('reporter not found', { status: 404 });
    }

    // 項目の名前 + 所属 household を取得
    const { data: room, error: roomError } = await supabase
      .from('rooms')
      .select('cat_name, household_id')
      .eq('id', record.room_id)
      .single();

    if (roomError || !room) {
      console.error('[notify] room fetch error:', roomError);
      return new Response('room not found', { status: 404 });
    }

    // 同 household の他メンバー（push_subscription あり）を取得
    const { data: members, error: membersError } = await supabase
      .from('members')
      .select('id, push_subscription')
      .eq('household_id', room.household_id)
      .neq('id', record.member_id)
      .not('push_subscription', 'is', null);

    if (membersError) {
      console.error('[notify] members fetch error:', membersError);
      return new Response('members fetch error', { status: 500 });
    }

    const notificationPayload = JSON.stringify({
      title: 'ごはん報告',
      body: `${room.cat_name}にごはんをあげました🐱 by ${reporter.display_name}`,
    });

    // 各メンバーにPush通知を送信
    const results = await Promise.allSettled(
      (members ?? []).map(async (member) => {
        const sub = member.push_subscription as PushSubscription;
        if (!sub?.endpoint) return;

        try {
          await sendWebPush(sub, notificationPayload);
        } catch (err) {
          console.error(`[notify] push failed for member ${member.id}:`, err);
        }
      })
    );

    const sent = results.filter((r) => r.status === 'fulfilled').length;
    return new Response(JSON.stringify({ sent }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  } catch (err) {
    console.error('[notify] unexpected error:', err);
    return new Response('internal error', { status: 500 });
  }
});
