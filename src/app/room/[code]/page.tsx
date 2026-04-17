'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { getActiveHousehold, addHousehold } from '@/lib/utils';
import type { StoredHousehold } from '@/types';

export default function HouseholdJoinPage() {
  const params = useParams<{ code: string }>();
  const router = useRouter();
  const code = params.code;
  const [error, setError] = useState('');

  useEffect(() => {
    const join = async () => {
      try {
        const { data, error: fetchError } = await supabase
          .from('households')
          .select('id, room_code')
          .eq('room_code', code)
          .single();

        if (fetchError || !data) {
          console.error('[household/join] fetch error:', fetchError);
          setError('招待コードが見つかりません');
          return;
        }

        const existing = getActiveHousehold();
        const stored: StoredHousehold = {
          household_id: data.id,
          room_code: data.room_code,
          member_id: existing?.household_id === data.id ? (existing?.member_id ?? '') : '',
        };
        addHousehold(stored);

        router.replace('/');
      } catch (err) {
        console.error('[household/join] unexpected error:', err);
        setError('予期しないエラーが発生しました');
      }
    };

    join();
  }, [code, router]);

  if (error) {
    return (
      <main className="flex flex-1 flex-col items-center justify-center gap-4 px-4">
        <p className="text-red-400">{error}</p>
        <Link href="/" className="text-neko-accent underline">
          トップに戻る
        </Link>
      </main>
    );
  }

  return (
    <main className="flex flex-1 flex-col items-center justify-center">
      <p className="text-neko-muted">ルームに参加中...</p>
    </main>
  );
}
