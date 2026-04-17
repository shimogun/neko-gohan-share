import {
  HOUSEHOLD_STORAGE_KEY,
  HOUSEHOLD_LIST_STORAGE_KEY,
  DISPLAY_NAME_STORAGE_KEY,
} from '@/lib/constants';
import type { StoredHousehold, StoredHouseholdList } from '@/types';

function readList(): StoredHouseholdList | null {
  try {
    const raw = localStorage.getItem(HOUSEHOLD_LIST_STORAGE_KEY);
    if (raw) {
      return JSON.parse(raw) as StoredHouseholdList;
    }
  } catch (err) {
    console.error('[utils] readList parse error:', err);
  }

  // 旧キーが存在すればマイグレーション
  try {
    const legacyRaw = localStorage.getItem(HOUSEHOLD_STORAGE_KEY);
    if (!legacyRaw) return null;

    const legacy = JSON.parse(legacyRaw) as StoredHousehold;
    const migrated: StoredHouseholdList = {
      active_household_id: legacy.household_id,
      households: [legacy],
    };
    localStorage.setItem(HOUSEHOLD_LIST_STORAGE_KEY, JSON.stringify(migrated));
    localStorage.removeItem(HOUSEHOLD_STORAGE_KEY);
    return migrated;
  } catch (err) {
    console.error('[utils] legacy migration error:', err);
    return null;
  }
}

function writeList(list: StoredHouseholdList): void {
  try {
    localStorage.setItem(HOUSEHOLD_LIST_STORAGE_KEY, JSON.stringify(list));
  } catch (err) {
    console.error('[utils] writeList error:', err);
  }
}

export function getHouseholdList(): StoredHouseholdList | null {
  return readList();
}

export function getActiveHousehold(): StoredHousehold | null {
  const list = readList();
  if (!list) return null;
  return list.households.find((h) => h.household_id === list.active_household_id) ?? null;
}

export function addHousehold(h: StoredHousehold): void {
  const list = readList();
  if (!list) {
    writeList({ active_household_id: h.household_id, households: [h] });
    return;
  }

  const others = list.households.filter((x) => x.household_id !== h.household_id);
  writeList({
    active_household_id: h.household_id,
    households: [...others, h],
  });
}

export function switchActiveHousehold(householdId: string): void {
  const list = readList();
  if (!list) return;
  if (!list.households.some((h) => h.household_id === householdId)) return;
  writeList({ ...list, active_household_id: householdId });
}

export function removeHousehold(householdId: string): void {
  const list = readList();
  if (!list) return;
  const remaining = list.households.filter((h) => h.household_id !== householdId);
  if (remaining.length === 0) {
    localStorage.removeItem(HOUSEHOLD_LIST_STORAGE_KEY);
    return;
  }
  const nextActive =
    list.active_household_id === householdId
      ? remaining[0].household_id
      : list.active_household_id;
  writeList({ active_household_id: nextActive, households: remaining });
}

export function updateStoredMemberId(memberId: string): void {
  const list = readList();
  if (!list) return;
  const households = list.households.map((h) =>
    h.household_id === list.active_household_id ? { ...h, member_id: memberId } : h,
  );
  writeList({ ...list, households });
}

export function getStoredDisplayName(): string | null {
  return localStorage.getItem(DISPLAY_NAME_STORAGE_KEY);
}

export function saveDisplayName(name: string): void {
  localStorage.setItem(DISPLAY_NAME_STORAGE_KEY, name);
}

export function formatElapsedTime(fedAt: string): string {
  const diff = Math.max(0, Date.now() - new Date(fedAt).getTime());
  const hours = Math.floor(diff / (1000 * 60 * 60));
  const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));

  if (hours > 0) {
    return `${hours}時間${minutes}分`;
  }
  return `${minutes}分`;
}

export function formatFedAt(fedAt: string): string {
  const date = new Date(fedAt);
  const month = date.getMonth() + 1;
  const day = date.getDate();
  const hours = date.getHours().toString().padStart(2, '0');
  const minutes = date.getMinutes().toString().padStart(2, '0');
  return `${month}/${day} ${hours}:${minutes}`;
}
