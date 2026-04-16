'use client';

import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { getStoredRooms, saveRoomMember } from '@/lib/utils';
import RoomTab from '@/components/RoomTab';
import AddRoomModal from '@/components/AddRoomModal';
import type { Room, StoredRoom } from '@/types';

export default function Dashboard() {
  const [storedRooms, setStoredRooms] = useState<StoredRoom[]>([]);
  const [rooms, setRooms] = useState<Room[]>([]);
  const [activeIndex, setActiveIndex] = useState(0);
  const [loading, setLoading] = useState(true);
  const [showAddModal, setShowAddModal] = useState(false);

  useEffect(() => {
    const init = async () => {
      const stored = getStoredRooms();
      setStoredRooms(stored);

      if (stored.length === 0) {
        setLoading(false);
        return;
      }

      try {
        const codes = stored.map((r) => r.room_code);
        const { data, error } = await supabase
          .from('rooms')
          .select('*')
          .in('room_code', codes);

        if (error) {
          console.error('[dashboard] rooms fetch error:', error);
          setLoading(false);
          return;
        }

        // storedの順番を維持
        const roomMap = new Map((data ?? []).map((r) => [r.room_code, r as Room]));
        const ordered = codes
          .map((code) => roomMap.get(code))
          .filter((r): r is Room => r !== undefined);

        setRooms(ordered);
      } catch (err) {
        console.error('[dashboard] unexpected error:', err);
      } finally {
        setLoading(false);
      }
    };

    init();
  }, []);

  const handleRoomAdded = (room: Room, memberId: string) => {
    saveRoomMember(room.room_code, memberId);
    setStoredRooms((prev) => [...prev, { room_code: room.room_code, member_id: memberId }]);
    setRooms((prev) => [...prev, room]);
    setActiveIndex(rooms.length); // 追加したタブをアクティブに
    setShowAddModal(false);
  };

  const handleRoomCreated = (room: Room) => {
    // 作成時はメンバー未登録なので空文字。RoomTab内で名前入力後に保存される
    saveRoomMember(room.room_code, '');
    setStoredRooms((prev) => [...prev, { room_code: room.room_code, member_id: '' }]);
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

  // ルーム未参加 → 初回表示
  if (rooms.length === 0) {
    return (
      <>
        <AddRoomModal
          inline
          onRoomCreated={handleRoomCreated}
          onRoomJoined={handleRoomAdded}
        />
      </>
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
            className={`shrink-0 px-4 py-2 rounded-xl text-sm font-medium transition-colors min-h-[44px] cursor-pointer ${
              i === activeIndex
                ? 'bg-neko-card text-neko-bg'
                : 'bg-neko-card/20 text-neko-muted hover:text-neko-light'
            }`}
          >
            {room.cat_name}
          </button>
        ))}
        <button
          onClick={() => setShowAddModal(true)}
          className="shrink-0 px-3 py-2 rounded-xl text-sm font-medium bg-neko-card/10 text-neko-muted hover:text-neko-light transition-colors min-h-[44px] cursor-pointer"
        >
          +
        </button>
      </div>

      {/* アクティブタブの内容 */}
      {rooms[activeIndex] && (
        <RoomTab key={rooms[activeIndex].id} room={rooms[activeIndex]} />
      )}

      {/* ルーム追加モーダル */}
      {showAddModal && (
        <AddRoomModal
          onClose={() => setShowAddModal(false)}
          onRoomCreated={handleRoomCreated}
          onRoomJoined={handleRoomAdded}
        />
      )}
    </div>
  );
}
