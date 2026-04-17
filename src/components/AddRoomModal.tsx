'use client';

import { useState } from 'react';
import { supabase } from '@/lib/supabase';
import type { Household, Room } from '@/types';

interface AddRoomModalProps {
  mode: 'initial' | 'add-item';
  householdId?: string; // mode === 'add-item' のとき必須
  inline?: boolean;
  onClose?: () => void;
  onHouseholdCreated?: (household: Household, firstRoom: Room) => void;
  onHouseholdJoined?: (household: Household) => void;
  onRoomAdded?: (room: Room) => void;
}

export default function AddRoomModal({
  mode,
  householdId,
  inline,
  onClose,
  onHouseholdCreated,
  onHouseholdJoined,
  onRoomAdded,
}: AddRoomModalProps) {
  const [catName, setCatName] = useState('');
  const [inviteCode, setInviteCode] = useState('');
  const [isCreating, setIsCreating] = useState(false);
  const [isJoining, setIsJoining] = useState(false);
  const [error, setError] = useState('');

  // 初回: household 作成 + 最初の項目作成
  const handleCreateHousehold = async () => {
    if (!catName.trim()) {
      setError('名前を入力してください');
      return;
    }

    setIsCreating(true);
    setError('');

    try {
      const newCode = crypto.randomUUID().slice(0, 8);

      const { data: household, error: householdError } = await supabase
        .from('households')
        .insert({ room_code: newCode })
        .select('*')
        .single();

      if (householdError || !household) {
        console.error('[households] insert error:', householdError);
        setError('ルームの作成に失敗しました');
        return;
      }

      const { data: room, error: roomError } = await supabase
        .from('rooms')
        .insert({ household_id: household.id, cat_name: catName.trim() })
        .select('*')
        .single();

      if (roomError || !room) {
        console.error('[rooms] insert error:', roomError);
        setError('項目の作成に失敗しました');
        return;
      }

      onHouseholdCreated?.(household as Household, room as Room);
    } catch (err) {
      console.error('[create] unexpected error:', err);
      setError('予期しないエラーが発生しました');
    } finally {
      setIsCreating(false);
    }
  };

  // 既存 household に項目追加
  const handleAddItem = async () => {
    if (!catName.trim()) {
      setError('名前を入力してください');
      return;
    }
    if (!householdId) {
      setError('householdが不明です');
      return;
    }

    setIsCreating(true);
    setError('');

    try {
      const { data: room, error: roomError } = await supabase
        .from('rooms')
        .insert({ household_id: householdId, cat_name: catName.trim() })
        .select('*')
        .single();

      if (roomError || !room) {
        console.error('[rooms] insert error:', roomError);
        setError('項目の作成に失敗しました');
        return;
      }

      onRoomAdded?.(room as Room);
    } catch (err) {
      console.error('[add-item] unexpected error:', err);
      setError('予期しないエラーが発生しました');
    } finally {
      setIsCreating(false);
    }
  };

  // 招待コードで household に参加
  const handleJoinHousehold = async () => {
    if (!inviteCode.trim()) {
      setError('招待コードを入力してください');
      return;
    }

    setIsJoining(true);
    setError('');

    try {
      const { data: household, error: selectError } = await supabase
        .from('households')
        .select('*')
        .eq('room_code', inviteCode.trim())
        .single();

      if (selectError || !household) {
        console.error('[households] select error:', selectError);
        setError('招待コードが見つかりません');
        return;
      }

      onHouseholdJoined?.(household as Household);
    } catch (err) {
      console.error('[join] unexpected error:', err);
      setError('予期しないエラーが発生しました');
    } finally {
      setIsJoining(false);
    }
  };

  const createTitle = mode === 'initial' ? 'ルームを作成' : 'お世話項目を追加';
  const createButtonLabel = mode === 'initial' ? '作成する' : '追加する';
  const handleCreate = mode === 'initial' ? handleCreateHousehold : handleAddItem;

  const content = (
    <div className="flex flex-col gap-6 w-full max-w-sm">
      {error && (
        <p className="text-red-400 text-sm text-center">{error}</p>
      )}

      {/* 作成または追加 */}
      <div className="bg-neko-card/20 border border-neko-light rounded-2xl p-6 flex flex-col gap-4">
        <h2 className="text-lg font-semibold text-neko-accent">
          {createTitle}
        </h2>
        <input
          type="text"
          placeholder="項目名（ごはん、おくすり等）"
          value={catName}
          onChange={(e) => setCatName(e.target.value)}
          className="w-full rounded-xl bg-neko-bg border border-neko-light px-4 py-3 text-neko-light placeholder:text-neko-muted/60 focus:outline-none focus:border-neko-accent min-h-[44px]"
        />
        <button
          onClick={handleCreate}
          disabled={isCreating}
          className="w-full rounded-xl bg-neko-card px-4 py-3 font-semibold text-neko-light border border-neko-light hover:bg-neko-accent transition-all duration-100 ease-out disabled:opacity-50 min-h-[44px] cursor-pointer shadow-[0_3px_0_var(--color-neko-light)] active:translate-y-[3px] active:shadow-[0_0_0_var(--color-neko-light)]"
        >
          {isCreating ? '作成中...' : createButtonLabel}
        </button>
      </div>

      {/* 初回のみ: 招待コードで参加 */}
      {mode === 'initial' && (
        <>
          {/* 区切り線 */}
          <div className="flex items-center gap-4">
            <div className="flex-1 h-px bg-neko-muted/30" />
            <span className="text-neko-muted text-sm">または</span>
            <div className="flex-1 h-px bg-neko-muted/30" />
          </div>

          <div className="bg-neko-card/20 border border-neko-light rounded-2xl p-6 flex flex-col gap-4">
            <h2 className="text-lg font-semibold text-neko-accent">
              ルームに参加
            </h2>
            <input
              type="text"
              placeholder="招待コード"
              value={inviteCode}
              onChange={(e) => setInviteCode(e.target.value)}
              className="w-full rounded-xl bg-neko-bg border border-neko-light px-4 py-3 text-neko-light placeholder:text-neko-muted/60 focus:outline-none focus:border-neko-accent min-h-[44px]"
            />
            <button
              onClick={handleJoinHousehold}
              disabled={isJoining}
              className="w-full rounded-xl bg-neko-card px-4 py-3 font-semibold text-neko-light border border-neko-light hover:bg-neko-accent transition-all duration-100 ease-out disabled:opacity-50 min-h-[44px] cursor-pointer shadow-[0_3px_0_var(--color-neko-light)] active:translate-y-[3px] active:shadow-[0_0_0_var(--color-neko-light)]"
            >
              {isJoining ? '参加中...' : '参加する'}
            </button>
          </div>
        </>
      )}
    </div>
  );

  // inline表示（初回、household 未登録時）
  if (inline) {
    return content;
  }

  // モーダル表示（+ボタンから開く）
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 px-4">
      <div className="bg-neko-bg border border-neko-light rounded-2xl p-6 w-full max-w-sm relative">
        <button
          onClick={onClose}
          className="absolute top-4 right-4 text-neko-muted hover:text-neko-light transition-colors text-xl cursor-pointer min-w-[44px] min-h-[44px] flex items-center justify-center"
        >
          x
        </button>
        {content}
      </div>
    </div>
  );
}
