'use client';

import { useState } from 'react';
import AddRoomModal from '@/components/AddRoomModal';
import type { Household, Room, StoredHousehold, StoredHouseholdList } from '@/types';

interface HouseholdSwitcherProps {
  list: StoredHouseholdList;
  onSwitch: (householdId: string) => void;
  onRemove: (householdId: string) => void;
  onHouseholdCreated: (household: Household, firstRoom: Room) => void;
  onHouseholdJoined: (household: Household) => void;
}

export default function HouseholdSwitcher({
  list,
  onSwitch,
  onRemove,
  onHouseholdCreated,
  onHouseholdJoined,
}: HouseholdSwitcherProps) {
  const [open, setOpen] = useState(false);
  const [showAdd, setShowAdd] = useState(false);

  const handleSwitch = (h: StoredHousehold) => {
    onSwitch(h.household_id);
    setOpen(false);
  };

  const handleRemove = (e: React.MouseEvent, h: StoredHousehold) => {
    e.stopPropagation();
    if (!confirm(`ルーム ${h.room_code.slice(0, 8)} を端末から外しますか？`)) {
      return;
    }
    onRemove(h.household_id);
  };

  const handleCreated = (hh: Household, room: Room) => {
    onHouseholdCreated(hh, room);
    setShowAdd(false);
    setOpen(false);
  };

  const handleJoined = (hh: Household) => {
    onHouseholdJoined(hh);
    setShowAdd(false);
    setOpen(false);
  };

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        aria-label="ルーム切替メニュー"
        className="w-11 h-11 flex items-center justify-center rounded-xl border border-neko-light bg-neko-card/10 text-neko-light transition-all duration-100 ease-out cursor-pointer shadow-[0_3px_0_var(--color-neko-light)] active:translate-y-[3px] active:shadow-[0_0_0_var(--color-neko-light)]"
      >
        <span className="text-xl leading-none">≡</span>
      </button>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 px-4"
          onClick={() => setOpen(false)}
        >
          <div
            className="bg-neko-bg border border-neko-light rounded-2xl p-6 w-full max-w-sm relative flex flex-col gap-4"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              onClick={() => setOpen(false)}
              className="absolute top-4 right-4 text-neko-muted hover:text-neko-light transition-colors text-xl cursor-pointer min-w-[44px] min-h-[44px] flex items-center justify-center"
              aria-label="閉じる"
            >
              x
            </button>
            <h2 className="text-lg font-semibold text-neko-accent">ルームの切替</h2>

            <ul className="flex flex-col gap-2">
              {list.households.map((h) => {
                const isActive = h.household_id === list.active_household_id;
                return (
                  <li
                    key={h.household_id}
                    className={`flex items-center gap-2 rounded-xl border border-neko-light px-3 py-2 ${
                      isActive ? 'bg-neko-card/40' : 'bg-neko-card/10'
                    }`}
                  >
                    <button
                      onClick={() => handleSwitch(h)}
                      className="flex-1 text-left min-h-[44px] flex items-center gap-2 cursor-pointer"
                    >
                      <span className="text-neko-light font-mono text-sm">
                        {h.room_code.slice(0, 8)}
                      </span>
                      {isActive && (
                        <span className="text-neko-accent text-xs">現在</span>
                      )}
                    </button>
                    <button
                      onClick={(e) => handleRemove(e, h)}
                      aria-label="この端末から外す"
                      className="min-w-[44px] min-h-[44px] flex items-center justify-center text-neko-muted hover:text-red-400 text-sm cursor-pointer"
                    >
                      外す
                    </button>
                  </li>
                );
              })}
            </ul>

            <button
              onClick={() => setShowAdd(true)}
              className="w-full rounded-xl bg-neko-card px-4 py-3 font-semibold text-neko-light border border-neko-light hover:bg-neko-accent transition-all duration-100 ease-out min-h-[44px] cursor-pointer shadow-[0_3px_0_var(--color-neko-light)] active:translate-y-[3px] active:shadow-[0_0_0_var(--color-neko-light)]"
            >
              ＋ 別のルームに参加 / 新しく作成
            </button>
          </div>
        </div>
      )}

      {showAdd && (
        <AddRoomModal
          mode="initial"
          onClose={() => setShowAdd(false)}
          onHouseholdCreated={handleCreated}
          onHouseholdJoined={handleJoined}
        />
      )}
    </>
  );
}
