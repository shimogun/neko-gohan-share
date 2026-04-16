'use client';

import { useEffect, useState, useCallback } from 'react';
import { supabase } from '@/lib/supabase';
import { HISTORY_DISPLAY_COUNT } from '@/lib/constants';
import { getMemberIdForRoom, saveRoomMember, getStoredDisplayName, saveDisplayName, formatElapsedTime } from '@/lib/utils';
import NameInputModal from '@/components/NameInputModal';
import FeedingButton from '@/components/FeedingButton';
import FeedingHistory from '@/components/FeedingHistory';
import ReminderSetting from '@/components/ReminderSetting';
import type { Room, FeedingLog, FeedingLogWithMember } from '@/types';

interface RoomTabProps {
  room: Room;
}

export default function RoomTab({ room }: RoomTabProps) {
  const [memberId, setMemberId] = useState<string | null>(null);
  const [memberName, setMemberName] = useState<string | null>(null);
  const [showNameModal, setShowNameModal] = useState(false);
  const [loading, setLoading] = useState(true);

  const [feedingLogs, setFeedingLogs] = useState<FeedingLogWithMember[]>([]);
  const [lastFedByMe, setLastFedByMe] = useState<FeedingLog | null>(null);
  const [elapsedText, setElapsedText] = useState<string | null>(null);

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
        .insert({ room_id: room.id, display_name: displayName })
        .select('id')
        .single();

      if (error || !data) {
        console.error('[members] auto-register error:', error);
        setShowNameModal(true);
        return;
      }

      saveRoomMember(room.room_code, data.id);
      setMemberId(data.id);
      setMemberName(displayName);
      await fetchLogs(data.id);
    } catch (err) {
      console.error('[members] auto-register unexpected error:', err);
      setShowNameModal(true);
    }
  };

  // メンバー確認
  useEffect(() => {
    const init = async () => {
      const storedMemberId = getMemberIdForRoom(room.room_code);
      if (storedMemberId) {
        const { data: memberData, error: memberError } = await supabase
          .from('members')
          .select('id, display_name')
          .eq('id', storedMemberId)
          .eq('room_id', room.id)
          .single();

        if (memberData && !memberError) {
          setMemberId(memberData.id);
          setMemberName(memberData.display_name);
          await fetchLogs(memberData.id);
        } else {
          // member_idが無効 → 名前があれば自動登録
          const savedName = getStoredDisplayName();
          if (savedName) {
            await autoRegister(savedName);
          } else {
            setShowNameModal(true);
          }
        }
      } else {
        // このルームに未参加 → 名前があれば自動登録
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
  }, [room.id, room.room_code]);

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
    saveRoomMember(room.room_code, newMemberId);
    saveDisplayName(displayName);
    await fetchLogs(newMemberId);
  };

  const handleFed = (log: FeedingLog) => {
    setLastFedByMe(log);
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
          roomId={room.id}
          roomCode={room.room_code}
          onComplete={handleNameComplete}
        />
      )}

      {memberName && (
        <p className="text-neko-muted text-xs text-center">
          {memberName} としてログイン中
        </p>
      )}

      {/* 経過時間 */}
      {elapsedText && (
        <div className="bg-neko-card/20 rounded-2xl p-4 text-center">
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
