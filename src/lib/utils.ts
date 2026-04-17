import { HOUSEHOLD_STORAGE_KEY, DISPLAY_NAME_STORAGE_KEY } from '@/lib/constants';
import type { StoredHousehold } from '@/types';

export function getStoredHousehold(): StoredHousehold | null {
  try {
    const raw = localStorage.getItem(HOUSEHOLD_STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as StoredHousehold;
  } catch {
    return null;
  }
}

export function saveHousehold(data: StoredHousehold): void {
  localStorage.setItem(HOUSEHOLD_STORAGE_KEY, JSON.stringify(data));
}

export function updateStoredMemberId(memberId: string): void {
  const current = getStoredHousehold();
  if (!current) return;
  saveHousehold({ ...current, member_id: memberId });
}

export function clearStoredHousehold(): void {
  localStorage.removeItem(HOUSEHOLD_STORAGE_KEY);
}

export function getStoredDisplayName(): string | null {
  return localStorage.getItem(DISPLAY_NAME_STORAGE_KEY);
}

export function saveDisplayName(name: string): void {
  localStorage.setItem(DISPLAY_NAME_STORAGE_KEY, name);
}

export function formatElapsedTime(fedAt: string): string {
  const diff = Date.now() - new Date(fedAt).getTime();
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
