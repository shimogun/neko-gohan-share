'use client';

import { useState } from 'react';
import { supabase } from '@/lib/supabase';
import { FEEDING_COOLDOWN_MS } from '@/lib/constants';
import type { FeedingLog } from '@/types';

interface FeedingButtonProps {
  roomId: string;
  memberId: string;
  catName: string;
  lastFedByMe: FeedingLog | null;
  onFed: (log: FeedingLog) => void;
}

const ACTION_VERBS: Record<string, string> = {
  'ごはん': 'あげたよ',
  'おやつ': 'あげたよ',
  '薬': 'あげたよ',
  'おくすり': 'あげたよ',
  '水': 'あげたよ',
  'お水': 'あげたよ',
};

function getButtonLabel(catName: string): string {
  const verb = ACTION_VERBS[catName];
  if (verb) return `${catName}${verb}`;
  return `${catName}やったよ`;
}

export default function FeedingButton({ roomId, memberId, catName, lastFedByMe, onFed }: FeedingButtonProps) {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [note, setNote] = useState('');
  const [showCooldownWarning, setShowCooldownWarning] = useState(false);

  const handleFeed = async () => {
    if (lastFedByMe) {
      const elapsed = Date.now() - new Date(lastFedByMe.fed_at).getTime();
      if (elapsed < FEEDING_COOLDOWN_MS) {
        setShowCooldownWarning(true);
        setTimeout(() => setShowCooldownWarning(false), 3000);
        return;
      }
    }

    setIsSubmitting(true);

    try {
      const { data, error } = await supabase
        .from('feeding_logs')
        .insert({
          room_id: roomId,
          member_id: memberId,
          note: note.trim() || null,
        })
        .select('*')
        .single();

      if (error || !data) {
        console.error('[feeding_logs] insert error:', error);
        return;
      }

      onFed(data as FeedingLog);
      setNote('');
    } catch (err) {
      console.error('[feeding_logs] unexpected error:', err);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="flex flex-col gap-3 items-center">
      <input
        type="text"
        placeholder="メモ（任意）"
        value={note}
        onChange={(e) => setNote(e.target.value)}
        className="w-full rounded-xl bg-neko-bg border border-neko-light px-4 py-3 text-neko-light placeholder:text-neko-muted/60 focus:outline-none focus:border-neko-accent min-h-[44px] text-sm"
      />
      <button
        onClick={handleFeed}
        disabled={isSubmitting}
        className="min-w-[184px] h-12 px-6 mt-2 mb-4 flex items-center justify-center text-lg font-extrabold tracking-[2px] text-white bg-neko-card border-2 border-neko-accent rounded-xl shadow-[0_8px_0_var(--color-neko-accent)] [transform:skew(-10deg)] [filter:drop-shadow(0_6px_8px_rgba(107,125,92,0.3))] transition-all duration-100 ease-out active:tracking-normal active:[transform:skew(-10deg)_translateY(8px)] active:shadow-[0_0_0_rgba(107,125,92,0)] disabled:opacity-50 cursor-pointer"
      >
        {isSubmitting ? '記録中...' : getButtonLabel(catName)}
      </button>
      {showCooldownWarning && (
        <p className="text-amber-400 text-sm text-center">
          まだ5分経っていません。連続報告はもう少し待ってください。
        </p>
      )}
    </div>
  );
}
