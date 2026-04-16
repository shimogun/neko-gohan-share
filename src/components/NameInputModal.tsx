'use client';

import { useState } from 'react';
import { supabase } from '@/lib/supabase';
import { saveRoomMember, saveDisplayName } from '@/lib/utils';
import { registerPushSubscription } from '@/lib/push';

interface NameInputModalProps {
  roomId: string;
  roomCode: string;
  onComplete: (memberId: string, displayName: string) => void;
}

export default function NameInputModal({ roomId, roomCode, onComplete }: NameInputModalProps) {
  const [name, setName] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async () => {
    if (!name.trim()) {
      setError('名前を入力してください');
      return;
    }

    setIsSubmitting(true);
    setError('');

    try {
      const { data, error: insertError } = await supabase
        .from('members')
        .insert({ room_id: roomId, display_name: name.trim() })
        .select('id')
        .single();

      if (insertError || !data) {
        console.error('[members] insert error:', insertError);
        setError('登録に失敗しました');
        return;
      }

      saveRoomMember(roomCode, data.id);
      saveDisplayName(name.trim());

      registerPushSubscription(data.id).catch((err) => {
        console.error('[push] subscription failed:', err);
      });

      onComplete(data.id, name.trim());
    } catch (err) {
      console.error('[members] unexpected error:', err);
      setError('予期しないエラーが発生しました');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60">
      <div className="bg-neko-bg border border-neko-muted/30 rounded-2xl p-6 w-full max-w-xs mx-4 flex flex-col gap-4">
        <h2 className="text-lg font-semibold text-neko-accent text-center">
          あなたの名前は？
        </h2>
        <input
          type="text"
          placeholder="名前を入力"
          value={name}
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') handleSubmit();
          }}
          autoFocus
          className="w-full rounded-xl bg-neko-bg border border-neko-muted/30 px-4 py-3 text-neko-light placeholder:text-neko-muted/60 focus:outline-none focus:border-neko-accent min-h-[44px]"
        />
        {error && (
          <p className="text-red-400 text-sm text-center">{error}</p>
        )}
        <button
          onClick={handleSubmit}
          disabled={isSubmitting}
          className="w-full rounded-xl bg-neko-card px-4 py-3 font-semibold text-neko-bg hover:bg-neko-accent transition-colors disabled:opacity-50 min-h-[44px] cursor-pointer"
        >
          {isSubmitting ? '登録中...' : 'OK'}
        </button>
      </div>
    </div>
  );
}
