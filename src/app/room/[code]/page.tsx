'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { saveRoomMember, getMemberIdForRoom } from '@/lib/utils';

export default function RoomJoinPage() {
  const params = useParams<{ code: string }>();
  const router = useRouter();
  const code = params.code;
  const [error, setError] = useState('');

  useEffect(() => {
    const join = async () => {
      try {
        const { data, error: fetchError } = await supabase
          .from('rooms')
          .select('id, room_code')
          .eq('room_code', code)
          .single();

        if (fetchError || !data) {
          console.error('[room/join] fetch error:', fetchError);
          setError('ルームが見つかりません');
          return;
        }

        // 既に保存済みでなければ追加（member_idは空 = 名前入力が必要）
        const existing = getMemberIdForRoom(code);
        if (!existing) {
          saveRoomMember(code, '');
        }

        router.replace('/');
      } catch (err) {
        console.error('[room/join] unexpected error:', err);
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
