'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { getStoredHousehold, saveHousehold } from '@/lib/utils';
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

        // 既に同じ household 登録済みなら member_id を維持、そうでなければ空で保存
        const existing = getStoredHousehold();
        if (existing?.household_id !== data.id) {
          const stored: StoredHousehold = {
            household_id: data.id,
            room_code: data.room_code,
            member_id: '',
          };
          saveHousehold(stored);
        }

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
        <a href="/" className="text-neko-accent underline">
          トップに戻る
        </a>
      </main>
    );
  }

  return (
    <main className="flex flex-1 flex-col items-center justify-center">
      <p className="text-neko-muted">ルームに参加中...</p>
    </main>
  );
}
