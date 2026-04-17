'use client';

import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { getStoredHousehold, saveHousehold } from '@/lib/utils';
import RoomTab from '@/components/RoomTab';
import AddRoomModal from '@/components/AddRoomModal';
import type { Household, Room, StoredHousehold } from '@/types';

export default function Dashboard() {
  const [household, setHousehold] = useState<StoredHousehold | null>(null);
  const [rooms, setRooms] = useState<Room[]>([]);
  const [activeIndex, setActiveIndex] = useState(0);
  const [loading, setLoading] = useState(true);
  const [showAddModal, setShowAddModal] = useState(false);

  useEffect(() => {
    const init = async () => {
      const stored = getStoredHousehold();
      if (!stored) {
        setLoading(false);
        return;
      }

      setHousehold(stored);

      try {
        const { data, error } = await supabase
          .from('rooms')
          .select('*')
          .eq('household_id', stored.household_id)
          .order('created_at', { ascending: true });

        if (error) {
          console.error('[dashboard] rooms fetch error:', error);
          setLoading(false);
          return;
        }

        setRooms((data ?? []) as Room[]);
      } catch (err) {
        console.error('[dashboard] unexpected error:', err);
      } finally {
        setLoading(false);
      }
    };

    init();
  }, []);

  // 初回作成: household + 最初の項目
  const handleHouseholdCreated = (newHousehold: Household, firstRoom: Room) => {
    const stored: StoredHousehold = {
      household_id: newHousehold.id,
      room_code: newHousehold.room_code,
      member_id: '',
    };
    saveHousehold(stored);
    setHousehold(stored);
    setRooms([firstRoom]);
    setActiveIndex(0);
  };

  // 招待コードで household 参加
  const handleHouseholdJoined = async (joinedHousehold: Household) => {
    const stored: StoredHousehold = {
      household_id: joinedHousehold.id,
      room_code: joinedHousehold.room_code,
      member_id: '',
    };
    saveHousehold(stored);
    setHousehold(stored);

    // 参加先 household の全項目を取得
    const { data, error } = await supabase
      .from('rooms')
      .select('*')
      .eq('household_id', joinedHousehold.id)
      .order('created_at', { ascending: true });

    if (error) {
      console.error('[dashboard] rooms fetch after join error:', error);
      return;
    }

    setRooms((data ?? []) as Room[]);
    setActiveIndex(0);
  };

  // 既存 household への項目追加
  const handleRoomAdded = (room: Room) => {
    setRooms((prev) => [...prev, room]);
    setActiveIndex(rooms.length);
    setShowAddModal(false);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <p className="text-neko-muted">読み込み中...</p>
      </div>
    );
  }

  // household 未登録 → 初回画面
  if (!household) {
    return (
      <AddRoomModal
        mode="initial"
        inline
        onHouseholdCreated={handleHouseholdCreated}
        onHouseholdJoined={handleHouseholdJoined}
      />
    );
  }

  return (
    <div className="w-full max-w-sm flex flex-col gap-4">
      {/* タブバー */}
      <div className="flex items-center gap-1 overflow-x-auto pb-1">
        {rooms.map((room, i) => (
          <button
            key={room.id}
            onClick={() => setActiveIndex(i)}
            className={`shrink-0 px-4 py-2 rounded-xl border border-neko-light text-sm font-medium transition-all duration-100 ease-out min-h-[44px] cursor-pointer shadow-[0_3px_0_var(--color-neko-light)] active:translate-y-[3px] active:shadow-[0_0_0_var(--color-neko-light)] ${
              i === activeIndex
                ? 'bg-neko-card text-neko-light'
                : 'bg-neko-card/20 text-neko-muted hover:text-neko-light'
            }`}
          >
            {room.cat_name}
          </button>
        ))}
        <button
          onClick={() => setShowAddModal(true)}
          className="shrink-0 px-3 py-2 rounded-xl border border-neko-light text-sm font-medium bg-neko-card/10 text-neko-muted hover:text-neko-light transition-all duration-100 ease-out min-h-[44px] cursor-pointer shadow-[0_3px_0_var(--color-neko-light)] active:translate-y-[3px] active:shadow-[0_0_0_var(--color-neko-light)]"
        >
          +
        </button>
      </div>

      {/* アクティブタブの内容 */}
      {rooms[activeIndex] && (
        <RoomTab
          key={rooms[activeIndex].id}
          household={household}
          room={rooms[activeIndex]}
        />
      )}

      {/* 項目追加モーダル */}
      {showAddModal && (
        <AddRoomModal
          mode="add-item"
          householdId={household.household_id}
          onClose={() => setShowAddModal(false)}
          onRoomAdded={handleRoomAdded}
        />
      )}
    </div>
  );
}
