'use client';

import { useEffect, useState, useCallback, useRef } from 'react';
import { supabase } from '@/lib/supabase';
import { getActiveHousehold, addHousehold } from '@/lib/utils';
import RoomTab from '@/components/RoomTab';
import AddRoomModal from '@/components/AddRoomModal';
import type { Household, Room, StoredHousehold } from '@/types';

const LONG_PRESS_MS = 500;

interface DashboardProps {
  onListChanged?: () => void;
}

export default function Dashboard({ onListChanged }: DashboardProps) {
  const [household, setHousehold] = useState<StoredHousehold | null>(null);
  const [rooms, setRooms] = useState<Room[]>([]);
  const [activeIndex, setActiveIndex] = useState(0);
  const [loading, setLoading] = useState(true);
  const [showAddModal, setShowAddModal] = useState(false);
  const [editMode, setEditMode] = useState(false);
  const longPressTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const longPressFiredRef = useRef(false);

  const loadForHousehold = useCallback(async (stored: StoredHousehold) => {
    setLoading(true);
    setHousehold(stored);
    try {
      const { data, error } = await supabase
        .from('rooms')
        .select('*')
        .eq('household_id', stored.household_id)
        .order('created_at', { ascending: true });

      if (error) {
        console.error('[dashboard] rooms fetch error:', error);
        setRooms([]);
        return;
      }
      setRooms((data ?? []) as Room[]);
      setActiveIndex(0);
    } catch (err) {
      console.error('[dashboard] unexpected error:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const stored = getActiveHousehold();
    if (!stored) {
      setLoading(false);
      return;
    }
    loadForHousehold(stored);
  }, [loadForHousehold]);

  const handleHouseholdCreated = (newHousehold: Household, firstRoom: Room) => {
    const stored: StoredHousehold = {
      household_id: newHousehold.id,
      room_code: newHousehold.room_code,
      member_id: '',
    };
    addHousehold(stored);
    setHousehold(stored);
    setRooms([firstRoom]);
    setActiveIndex(0);
    onListChanged?.();
  };

  const handleHouseholdJoined = async (joinedHousehold: Household) => {
    const stored: StoredHousehold = {
      household_id: joinedHousehold.id,
      room_code: joinedHousehold.room_code,
      member_id: '',
    };
    addHousehold(stored);
    await loadForHousehold(stored);
    onListChanged?.();
  };

  const handleRoomAdded = (room: Room) => {
    setRooms((prev) => [...prev, room]);
    setActiveIndex(rooms.length);
    setShowAddModal(false);
  };

  const clearLongPressTimer = () => {
    if (longPressTimer.current) {
      clearTimeout(longPressTimer.current);
      longPressTimer.current = null;
    }
  };

  const startLongPress = () => {
    clearLongPressTimer();
    longPressFiredRef.current = false;
    longPressTimer.current = setTimeout(() => {
      longPressFiredRef.current = true;
      setEditMode(true);
    }, LONG_PRESS_MS);
  };

  const handleDeleteRoom = async (room: Room, index: number) => {
    const ok = window.confirm(
      `「${room.cat_name}」を削除しますか？\n過去の記録もすべて削除されます。`
    );
    if (!ok) return;

    try {
      const { error } = await supabase.from('rooms').delete().eq('id', room.id);
      if (error) {
        console.error('[dashboard] room delete error:', error);
        window.alert('削除に失敗しました');
        return;
      }
    } catch (err) {
      console.error('[dashboard] room delete unexpected error:', err);
      window.alert('削除に失敗しました');
      return;
    }

    setRooms((prev) => {
      const next = prev.filter((r) => r.id !== room.id);
      if (next.length === 0) {
        setEditMode(false);
      }
      return next;
    });
    setActiveIndex((prev) => {
      if (index < prev) return prev - 1;
      if (index === prev) return Math.max(0, prev - 1);
      return prev;
    });
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <p className="text-neko-muted">読み込み中...</p>
      </div>
    );
  }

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
      <div className="flex items-center gap-1 overflow-x-auto pt-3 pb-1">
        {rooms.map((room, i) => {
          const canDelete = editMode && rooms.length > 1;
          return (
            <div key={room.id} className="relative shrink-0">
              <button
                onClick={() => {
                  if (longPressFiredRef.current) {
                    longPressFiredRef.current = false;
                    return;
                  }
                  setActiveIndex(i);
                }}
                onPointerDown={startLongPress}
                onPointerUp={clearLongPressTimer}
                onPointerLeave={clearLongPressTimer}
                onPointerCancel={clearLongPressTimer}
                onContextMenu={(e) => e.preventDefault()}
                className={`px-4 py-2 rounded-xl border border-neko-light text-sm font-medium transition-all duration-100 ease-out min-h-[44px] cursor-pointer shadow-[0_3px_0_var(--color-neko-light)] active:translate-y-[3px] active:shadow-[0_0_0_var(--color-neko-light)] select-none touch-none ${
                  i === activeIndex
                    ? 'bg-neko-card text-neko-light'
                    : 'bg-neko-card/20 text-neko-muted hover:text-neko-light'
                }`}
              >
                {room.cat_name}
              </button>
              {canDelete && (
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    handleDeleteRoom(room, i);
                  }}
                  aria-label={`${room.cat_name} を削除`}
                  className="absolute -top-2 -right-2 w-6 h-6 rounded-full bg-red-500 text-white text-xs font-bold flex items-center justify-center shadow-md cursor-pointer hover:bg-red-600 active:translate-y-[1px]"
                >
                  ×
                </button>
              )}
            </div>
          );
        })}
        <button
          onClick={() => setShowAddModal(true)}
          className="shrink-0 px-3 py-2 rounded-xl border border-neko-light text-sm font-medium bg-neko-card/10 text-neko-muted hover:text-neko-light transition-all duration-100 ease-out min-h-[44px] cursor-pointer shadow-[0_3px_0_var(--color-neko-light)] active:translate-y-[3px] active:shadow-[0_0_0_var(--color-neko-light)]"
        >
          +
        </button>
        {editMode && (
          <button
            onClick={() => setEditMode(false)}
            className="shrink-0 ml-1 px-3 py-2 rounded-xl border border-neko-accent text-sm font-medium bg-neko-card/20 text-neko-accent transition-all duration-100 ease-out min-h-[44px] cursor-pointer shadow-[0_3px_0_var(--color-neko-accent)] active:translate-y-[3px] active:shadow-[0_0_0_var(--color-neko-accent)]"
          >
            完了
          </button>
        )}
      </div>

      {rooms[activeIndex] && (
        <RoomTab
          key={`${household.household_id}-${rooms[activeIndex].id}`}
          household={household}
          room={rooms[activeIndex]}
        />
      )}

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
