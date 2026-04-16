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
  const [showBounce, setShowBounce] = useState(false);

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

      // 猫の絵文字バウンスアニメーション
      setShowBounce(true);
      setTimeout(() => setShowBounce(false), 800);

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
      {/* バウンスする猫の絵文字 */}
      <span
        className={`text-4xl transition-transform ${showBounce ? 'animate-[bounce-cat_0.8s_ease]' : ''}`}
      >
        🐱
      </span>

      <input
        type="text"
        placeholder="メモ（任意）"
        value={note}
        onChange={(e) => setNote(e.target.value)}
        className="w-full rounded-xl bg-neko-bg border border-neko-muted/30 px-4 py-3 text-neko-light placeholder:text-neko-muted/60 focus:outline-none focus:border-neko-accent min-h-[44px] text-sm"
      />
      <button
        onClick={handleFeed}
        disabled={isSubmitting}
        className="w-full rounded-xl bg-neko-card px-4 py-4 font-bold text-neko-bg text-lg hover:bg-neko-accent active:scale-95 transition-all disabled:opacity-50 min-h-[44px] cursor-pointer"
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
