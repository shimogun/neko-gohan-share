'use client';

import { useEffect, useState, useCallback } from 'react';
import { supabase } from '@/lib/supabase';
import { HISTORY_DISPLAY_COUNT } from '@/lib/constants';
import { updateStoredMemberId, getStoredDisplayName, saveDisplayName, formatElapsedTime } from '@/lib/utils';
import NameInputModal from '@/components/NameInputModal';
import FeedingButton from '@/components/FeedingButton';
import FeedingHistory from '@/components/FeedingHistory';
import ReminderSetting from '@/components/ReminderSetting';
import PushEnableBanner from '@/components/PushEnableBanner';
import type { Room, FeedingLog, FeedingLogWithMember, StoredHousehold } from '@/types';

interface RoomTabProps {
  household: StoredHousehold;
  room: Room;
}

export default function RoomTab({ household, room }: RoomTabProps) {
  const [memberId, setMemberId] = useState<string | null>(null);
  const [memberName, setMemberName] = useState<string | null>(null);
  const [showNameModal, setShowNameModal] = useState(false);
  const [loading, setLoading] = useState(true);

  const [feedingLogs, setFeedingLogs] = useState<FeedingLogWithMember[]>([]);
  const [lastFedByMe, setLastFedByMe] = useState<FeedingLog | null>(null);
  const [elapsedText, setElapsedText] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const handleCopyInviteCode = async () => {
    try {
      await navigator.clipboard.writeText(household.room_code);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error('[clipboard] copy error:', err);
    }
  };

  const updateElapsed = useCallback((logs: FeedingLogWithMember[]) => {
    if (logs.length > 0) {
      setElapsedText(formatElapsedTime(logs[0].fed_at));
    } else {
      setElapsedText(null);
    }
  }, []);

  const fetchLogs = useCallback(async (currentMemberId: string | null) => {
    try {
      const { data, error } = await supabase
        .from('feeding_logs')
        .select('*, members(display_name)')
        .eq('room_id', room.id)
        .order('fed_at', { ascending: false })
        .limit(HISTORY_DISPLAY_COUNT);

      if (error) {
        console.error('[feeding_logs] fetch error:', error);
        return;
      }

      const logs = (data ?? []) as FeedingLogWithMember[];
      setFeedingLogs(logs);
      updateElapsed(logs);

      if (currentMemberId) {
        const myLast = logs.find((log) => log.member_id === currentMemberId);
        setLastFedByMe(myLast ?? null);
      }
    } catch (err) {
      console.error('[feeding_logs] unexpected error:', err);
    }
  }, [room.id, updateElapsed]);

  const autoRegister = async (displayName: string) => {
    try {
      const { data, error } = await supabase
        .from('members')
        .insert({ household_id: household.household_id, display_name: displayName })
        .select('id')
        .single();

      if (error || !data) {
        console.error('[members] auto-register error:', error);
        setShowNameModal(true);
        return;
      }

      updateStoredMemberId(data.id);
      setMemberId(data.id);
      setMemberName(displayName);
      await fetchLogs(data.id);
    } catch (err) {
      console.error('[members] auto-register unexpected error:', err);
      setShowNameModal(true);
    }
  };

  // メンバー確認（household 単位）
  useEffect(() => {
    const init = async () => {
      if (household.member_id) {
        const { data: memberData, error: memberError } = await supabase
          .from('members')
          .select('id, display_name')
          .eq('id', household.member_id)
          .eq('household_id', household.household_id)
          .single();

        if (memberData && !memberError) {
          setMemberId(memberData.id);
          setMemberName(memberData.display_name);
          await fetchLogs(memberData.id);
        } else {
          // member_id が無効 → 名前があれば自動再登録
          const savedName = getStoredDisplayName();
          if (savedName) {
            await autoRegister(savedName);
          } else {
            setShowNameModal(true);
          }
        }
      } else {
        // 未登録 → 名前があれば自動登録
        const savedName = getStoredDisplayName();
        if (savedName) {
          await autoRegister(savedName);
        } else {
          setShowNameModal(true);
        }
      }
      setLoading(false);
    };

    init();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [household.household_id, household.member_id]);

  // Supabase Realtime
  useEffect(() => {
    const channel = supabase
      .channel(`feeding_logs:${room.id}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'feeding_logs',
          filter: `room_id=eq.${room.id}`,
        },
        () => {
          fetchLogs(memberId);
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [room.id, memberId, fetchLogs]);

  // 経過時間を毎分更新
  useEffect(() => {
    if (feedingLogs.length === 0) return;

    const interval = setInterval(() => {
      updateElapsed(feedingLogs);
    }, 60_000);

    return () => clearInterval(interval);
  }, [feedingLogs, updateElapsed]);

  const handleNameComplete = async (newMemberId: string, displayName: string) => {
    setMemberId(newMemberId);
    setMemberName(displayName);
    setShowNameModal(false);
    updateStoredMemberId(newMemberId);
    saveDisplayName(displayName);
    await fetchLogs(newMemberId);
  };

  const handleFed = (log: FeedingLog) => {
    setLastFedByMe(log);
    // 楽観更新: Realtime の遅延に関わらず自分の画面に即時反映
    const optimistic: FeedingLogWithMember = {
      ...log,
      members: { display_name: memberName ?? '' },
    };
    setFeedingLogs((prev) => {
      if (prev.some((l) => l.id === optimistic.id)) return prev;
      return [optimistic, ...prev].slice(0, HISTORY_DISPLAY_COUNT);
    });
    setElapsedText(formatElapsedTime(log.fed_at));
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <p className="text-neko-muted">読み込み中...</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      {showNameModal && (
        <NameInputModal
          householdId={household.household_id}
          onComplete={handleNameComplete}
        />
      )}

      {memberName && (
        <p className="text-neko-muted text-xs text-center">
          {memberName} としてログイン中
        </p>
      )}

      {memberId && <PushEnableBanner memberId={memberId} />}

      <div className="flex items-center justify-center gap-2 text-xs">
        <span className="text-neko-muted">招待コード:</span>
        <span className="font-mono text-neko-light select-all">{household.room_code}</span>
        <button
          onClick={handleCopyInviteCode}
          className="px-2 py-1 rounded-md border border-neko-light bg-neko-card/10 text-neko-light font-medium transition-all duration-100 ease-out cursor-pointer shadow-[0_2px_0_var(--color-neko-light)] active:translate-y-[2px] active:shadow-[0_0_0_var(--color-neko-light)]"
        >
          {copied ? '✓ コピー済' : 'コピー'}
        </button>
      </div>

      {/* 経過時間 */}
      {elapsedText && (
        <div className="bg-neko-card/20 border border-neko-light rounded-2xl p-4 text-center">
          <p className="text-neko-muted text-xs">最後の記録から</p>
          <p className="text-neko-accent text-2xl font-bold mt-1">
            {elapsedText}
          </p>
        </div>
      )}

      {/* 報告ボタン */}
      {memberId && (
        <FeedingButton
          roomId={room.id}
          memberId={memberId}
          catName={room.cat_name}
          lastFedByMe={lastFedByMe}
          onFed={handleFed}
        />
      )}

      {/* 履歴 */}
      <FeedingHistory logs={feedingLogs} />

      {/* リマインダー設定 */}
      <ReminderSetting roomId={room.id} catName={room.cat_name} />
    </div>
  );
}
