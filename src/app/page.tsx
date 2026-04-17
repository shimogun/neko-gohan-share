'use client';

import { useEffect, useState, useCallback } from 'react';
import Dashboard from '@/components/Dashboard';
import HouseholdSwitcher from '@/components/HouseholdSwitcher';
import {
  getHouseholdList,
  switchActiveHousehold,
  removeHousehold,
  addHousehold,
} from '@/lib/utils';
import type { Household, Room, StoredHousehold, StoredHouseholdList } from '@/types';

export default function Home() {
  const [list, setList] = useState<StoredHouseholdList | null>(null);

  const refresh = useCallback(() => {
    setList(getHouseholdList());
  }, []);

  useEffect(() => {
    // localStorage はクライアントでのみ利用可能。
    // SSR とクライアント初回描画を一致させるためマウント後に読む。
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setList(getHouseholdList());
  }, []);

  const handleSwitch = (householdId: string) => {
    switchActiveHousehold(householdId);
    refresh();
  };

  const handleRemove = (householdId: string) => {
    removeHousehold(householdId);
    refresh();
  };

  const handleHouseholdCreated = (newHousehold: Household, _firstRoom: Room) => {
    const stored: StoredHousehold = {
      household_id: newHousehold.id,
      room_code: newHousehold.room_code,
      member_id: '',
    };
    addHousehold(stored);
    refresh();
  };

  const handleHouseholdJoined = (joinedHousehold: Household) => {
    // 既にリストにある household に再参加した場合は member_id を維持
    const existing = list?.households.find((h) => h.household_id === joinedHousehold.id);
    const stored: StoredHousehold = {
      household_id: joinedHousehold.id,
      room_code: joinedHousehold.room_code,
      member_id: existing?.member_id ?? '',
    };
    addHousehold(stored);
    refresh();
  };

  const activeId = list?.active_household_id;

  return (
    <main className="flex flex-1 flex-col items-center px-4 py-8 relative">
      {list && list.households.length > 0 && (
        <div className="absolute top-4 right-4">
          <HouseholdSwitcher
            list={list}
            onSwitch={handleSwitch}
            onRemove={handleRemove}
            onHouseholdCreated={handleHouseholdCreated}
            onHouseholdJoined={handleHouseholdJoined}
          />
        </div>
      )}
      <div className="flex flex-col items-center gap-2 mb-6">
        <img
          src="/icon_cat_ogp.png"
          alt="猫"
          className="w-16 h-16 object-contain"
        />
        <h1 className="text-2xl font-bold text-neko-light tracking-wide">
          ねこしぇあ
        </h1>
        <p className="text-neko-muted text-xs text-center">
          猫のお世話を家族でリアルタイム共有
        </p>
      </div>
      <Dashboard key={activeId ?? 'empty'} onListChanged={refresh} />
    </main>
  );
}
