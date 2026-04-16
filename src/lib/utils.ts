import { ROOMS_STORAGE_KEY, DISPLAY_NAME_STORAGE_KEY } from '@/lib/constants';
import type { StoredRoom } from '@/types';

export function getStoredRooms(): StoredRoom[] {
  try {
    const raw = localStorage.getItem(ROOMS_STORAGE_KEY);
    if (!raw) return [];
    return JSON.parse(raw) as StoredRoom[];
  } catch {
    return [];
  }
}

export function saveRoomMember(roomCode: string, memberId: string): void {
  const rooms = getStoredRooms();
  const existing = rooms.findIndex((r) => r.room_code === roomCode);
  if (existing >= 0) {
    rooms[existing].member_id = memberId;
  } else {
    rooms.push({ room_code: roomCode, member_id: memberId });
  }
  localStorage.setItem(ROOMS_STORAGE_KEY, JSON.stringify(rooms));
}

export function getMemberIdForRoom(roomCode: string): string | null {
  const rooms = getStoredRooms();
  const found = rooms.find((r) => r.room_code === roomCode);
  return found?.member_id ?? null;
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
