'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';

export default function RoomEntry() {
  const router = useRouter();
  const [catName, setCatName] = useState('');
  const [roomCode, setRoomCode] = useState('');
  const [isCreating, setIsCreating] = useState(false);
  const [isJoining, setIsJoining] = useState(false);
  const [error, setError] = useState('');

  const handleCreateRoom = async () => {
    if (!catName.trim()) {
      setError('猫の名前を入力してください');
      return;
    }

    setIsCreating(true);
    setError('');

    try {
      const newRoomCode = crypto.randomUUID().slice(0, 8);

      const { error: insertError } = await supabase
        .from('rooms')
        .insert({ room_code: newRoomCode, cat_name: catName.trim() });

      if (insertError) {
        console.error('[rooms] insert error:', insertError);
        setError('ルームの作成に失敗しました');
        return;
      }

      router.push(`/room/${newRoomCode}`);
    } catch (err) {
      console.error('[rooms] unexpected error:', err);
      setError('予期しないエラーが発生しました');
    } finally {
      setIsCreating(false);
    }
  };

  const handleJoinRoom = async () => {
    if (!roomCode.trim()) {
      setError('ルームコードを入力してください');
      return;
    }

    setIsJoining(true);
    setError('');

    try {
      const { data, error: selectError } = await supabase
        .from('rooms')
        .select('id')
        .eq('room_code', roomCode.trim())
        .single();

      if (selectError || !data) {
        console.error('[rooms] select error:', selectError);
        setError('ルームが見つかりません');
        return;
      }

      router.push(`/room/${roomCode.trim()}`);
    } catch (err) {
      console.error('[rooms] unexpected error:', err);
      setError('予期しないエラーが発生しました');
    } finally {
      setIsJoining(false);
    }
  };

  return (
    <div className="flex flex-col gap-8 w-full max-w-sm">
      {error && (
        <p className="text-red-400 text-sm text-center">{error}</p>
      )}

      {/* ルーム作成 */}
      <div className="bg-neko-card/20 rounded-2xl p-6 flex flex-col gap-4">
        <h2 className="text-lg font-semibold text-neko-accent">
          ルームを作成
        </h2>
        <input
          type="text"
          placeholder="猫の名前"
          value={catName}
          onChange={(e) => setCatName(e.target.value)}
          className="w-full rounded-xl bg-neko-bg border border-neko-muted/30 px-4 py-3 text-neko-light placeholder:text-neko-muted/60 focus:outline-none focus:border-neko-accent min-h-[44px]"
        />
        <button
          onClick={handleCreateRoom}
          disabled={isCreating}
          className="w-full rounded-xl bg-neko-card px-4 py-3 font-semibold text-neko-bg hover:bg-neko-accent transition-colors disabled:opacity-50 min-h-[44px] cursor-pointer"
        >
          {isCreating ? '作成中...' : '作成する'}
        </button>
      </div>

      {/* 区切り線 */}
      <div className="flex items-center gap-4">
        <div className="flex-1 h-px bg-neko-muted/30" />
        <span className="text-neko-muted text-sm">または</span>
        <div className="flex-1 h-px bg-neko-muted/30" />
      </div>

      {/* ルーム参加 */}
      <div className="bg-neko-card/20 rounded-2xl p-6 flex flex-col gap-4">
        <h2 className="text-lg font-semibold text-neko-accent">
          ルームに参加
        </h2>
        <input
          type="text"
          placeholder="ルームコード"
          value={roomCode}
          onChange={(e) => setRoomCode(e.target.value)}
          className="w-full rounded-xl bg-neko-bg border border-neko-muted/30 px-4 py-3 text-neko-light placeholder:text-neko-muted/60 focus:outline-none focus:border-neko-accent min-h-[44px]"
        />
        <button
          onClick={handleJoinRoom}
          disabled={isJoining}
          className="w-full rounded-xl bg-neko-card px-4 py-3 font-semibold text-neko-bg hover:bg-neko-accent transition-colors disabled:opacity-50 min-h-[44px] cursor-pointer"
        >
          {isJoining ? '参加中...' : '参加する'}
        </button>
      </div>
    </div>
  );
}
