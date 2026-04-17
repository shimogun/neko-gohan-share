import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? '';
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY ?? '';

export const runtime = 'nodejs';

export async function GET(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get('code');
  if (!code) {
    return NextResponse.json({ error: 'code query required' }, { status: 400 });
  }

  const supabase = createClient(supabaseUrl, supabaseServiceKey);

  const { data: household } = await supabase
    .from('households')
    .select('id')
    .eq('room_code', code)
    .single();

  if (!household) {
    return NextResponse.json({ error: 'household not found' }, { status: 404 });
  }

  const { data: members } = await supabase
    .from('members')
    .select('id, display_name, push_subscription')
    .eq('household_id', household.id);

  const summary = (members ?? []).map((m) => {
    const sub = m.push_subscription as { endpoint?: string } | null;
    const endpoint = sub?.endpoint ?? null;
    return {
      id: m.id,
      name: m.display_name,
      has_subscription: !!endpoint,
      endpoint_host: endpoint ? new URL(endpoint).host : null,
    };
  });

  return NextResponse.json({ household_id: household.id, members: summary });
}
