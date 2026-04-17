# 複数ルーム切替UI Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 端末に複数の household を保持し、ヘッダー右上のメニューから参加/切替/削除できるようにする。

**Architecture:** `localStorage` の保存形式を単一オブジェクトから `{active_household_id, households[]}` に拡張し、旧キーからの自動マイグレーションを行う。`utils.ts` を新APIに差し替え、`Dashboard` は active household の変更に合わせて再マウントする。切替UIは独立コンポーネント `HouseholdSwitcher` として実装し、`page.tsx` のヘッダーに設置する。

**Tech Stack:** Next.js 14 App Router / TypeScript / Supabase / TailwindCSS（既存）

**テスト方針:** 本プロジェクトは単体テストフレームワークを持たない。各タスクは `npm run lint && npx tsc --noEmit` と手動動作確認で検証する。

---

## File Structure

**Create:**
- `src/components/HouseholdSwitcher.tsx` — ヘッダーアイコン + 切替モーダル

**Modify:**
- `src/lib/constants.ts` — 新キー `HOUSEHOLD_LIST_STORAGE_KEY` を追加
- `src/lib/utils.ts` — list 操作API（`getActiveHousehold`, `addHousehold`, `switchActiveHousehold`, `removeHousehold`）に書き換え。旧API（`getStoredHousehold`, `saveHousehold`, `clearStoredHousehold`）は削除
- `src/types/index.ts` — `StoredHouseholdList` を追加
- `src/components/Dashboard.tsx` — 新APIに対応、active変更で再初期化できるように
- `src/app/page.tsx` — ヘッダーに `HouseholdSwitcher` を設置
- `src/app/room/[code]/page.tsx` — 旧API呼び出しを新APIに置換

`NameInputModal.tsx` と `RoomTab.tsx` は `updateStoredMemberId` を呼んでいるが、関数シグネチャは変えず「アクティブhouseholdの member_id を更新」する新実装にするため、これらのファイル自体の変更は不要。

---

## Task 1: 型定義の追加

**Files:**
- Modify: `src/types/index.ts`

- [ ] **Step 1: `StoredHouseholdList` 型を追加**

`src/types/index.ts` 末尾に追記:

```ts
// localStorage に保存する複数 household の管理構造
export interface StoredHouseholdList {
  active_household_id: string;
  households: StoredHousehold[];
}
```

- [ ] **Step 2: 型チェック**

Run: `npx tsc --noEmit`
Expected: エラーなし

- [ ] **Step 3: Commit**

```bash
git add src/types/index.ts
git commit -m "StoredHouseholdList 型を追加"
```

---

## Task 2: 定数キー追加

**Files:**
- Modify: `src/lib/constants.ts`

- [ ] **Step 1: 新キー定数を追加**

`src/lib/constants.ts` の既存行に追記:

```ts
export const FEEDING_COOLDOWN_MS = 5 * 60 * 1000; // 5分
export const HISTORY_DISPLAY_COUNT = 5;
export const HOUSEHOLD_STORAGE_KEY = 'neko_household'; // 旧キー（マイグレーション用）
export const HOUSEHOLD_LIST_STORAGE_KEY = 'neko_households';
export const DISPLAY_NAME_STORAGE_KEY = 'neko_display_name';
export const PUSH_NOTIFICATION_TITLE = 'ごはん報告';
```

`HOUSEHOLD_STORAGE_KEY` はマイグレーション後も削除対象検出に使うため残す。

- [ ] **Step 2: Commit**

```bash
git add src/lib/constants.ts
git commit -m "複数household管理用のlocalStorageキーを追加"
```

---

## Task 3: utils.ts を list API に書き換え

**Files:**
- Modify: `src/lib/utils.ts`

- [ ] **Step 1: ファイル全体を新APIに置換**

`src/lib/utils.ts` を以下の内容で書き換える（旧API `getStoredHousehold` / `saveHousehold` / `clearStoredHousehold` は削除）:

```ts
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
```

- [ ] **Step 2: 型チェック（この時点では旧API呼び出し側がまだ残っているためエラーが出る）**

Run: `npx tsc --noEmit`
Expected: `Dashboard.tsx` と `src/app/room/[code]/page.tsx` で `getStoredHousehold` / `saveHousehold` が見つからない旨のエラーが出る。これは次のタスクで解消する。コミットはこのタスクでは行わず、Task 4 とまとめて1つのコミットにする。

---

## Task 4: Dashboard を新APIに移行

**Files:**
- Modify: `src/components/Dashboard.tsx`

- [ ] **Step 1: import 文を更新**

`src/components/Dashboard.tsx` の import セクションを変更:

```ts
'use client';

import { useEffect, useState, useCallback } from 'react';
import { supabase } from '@/lib/supabase';
import { getActiveHousehold, addHousehold } from '@/lib/utils';
import RoomTab from '@/components/RoomTab';
import AddRoomModal from '@/components/AddRoomModal';
import type { Household, Room, StoredHousehold } from '@/types';
```

- [ ] **Step 2: 初期化ロジックを再利用可能な形にリファクタ**

`Dashboard` 関数内の body を以下に置き換える:

```tsx
export default function Dashboard() {
  const [household, setHousehold] = useState<StoredHousehold | null>(null);
  const [rooms, setRooms] = useState<Room[]>([]);
  const [activeIndex, setActiveIndex] = useState(0);
  const [loading, setLoading] = useState(true);
  const [showAddModal, setShowAddModal] = useState(false);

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
  };

  const handleHouseholdJoined = async (joinedHousehold: Household) => {
    const stored: StoredHousehold = {
      household_id: joinedHousehold.id,
      room_code: joinedHousehold.room_code,
      member_id: '',
    };
    addHousehold(stored);
    await loadForHousehold(stored);
  };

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
```

変更点:
- `getStoredHousehold` → `getActiveHousehold`
- `saveHousehold` → `addHousehold`
- 初期化を `loadForHousehold` に切り出し、参加/切替で再利用
- `RoomTab` の `key` に `household_id` を含め、切替時の状態クリアを確実にする

- [ ] **Step 3: Modify `src/app/room/[code]/page.tsx` も新APIに置換**

`src/app/room/[code]/page.tsx` の import と `join` 関数内のロジックを変更:

```tsx
import { getActiveHousehold, addHousehold } from '@/lib/utils';
```

`join` 関数の中身（既存の `getStoredHousehold` / `saveHousehold` 呼び出し部分）を以下に差し替え:

```ts
const existing = getActiveHousehold();
const newHousehold: StoredHousehold = {
  household_id: data.id,
  room_code: data.room_code,
  member_id: existing?.household_id === data.id ? existing.member_id : '',
};
addHousehold(newHousehold);
```

(※ `addHousehold` は同一IDが既にあっても上書きしつつアクティブ化する実装。既存member_id保持のため、同一ID時は `existing.member_id` を引き継ぐ。)

- [ ] **Step 4: 型チェックと lint**

Run: `npx tsc --noEmit && npm run lint`
Expected: エラーなし

- [ ] **Step 5: 手動動作確認**

開発サーバー起動: `npm run dev`

1. 既存ユーザー想定で事前にブラウザのDevTools → Application → Local Storage で `neko_household` を以下のJSONで設定:
   ```json
   {"household_id":"test-id","room_code":"TESTCODE","member_id":""}
   ```
   ※ 実DB上に存在するIDでなくてよい（マイグレーションロジックだけ確認）
2. ページをリロード
3. Local Storage を確認: `neko_household` が消え、`neko_households` に `{"active_household_id":"test-id","households":[{...}]}` が保存されていること
4. （既存のルームで）トップページを開き、既存と同じDashboardが描画されることを確認
5. `+` ボタンから項目追加が動作することを確認

- [ ] **Step 6: Commit**

```bash
git add src/lib/utils.ts src/types/index.ts src/components/Dashboard.tsx src/app/room/\[code\]/page.tsx
git commit -m "localStorage を複数household対応に移行"
```

---

## Task 5: HouseholdSwitcher コンポーネントを実装

**Files:**
- Create: `src/components/HouseholdSwitcher.tsx`

- [ ] **Step 1: コンポーネント新規作成**

`src/components/HouseholdSwitcher.tsx` を新規作成:

```tsx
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
```

設計ノート:
- 外部クリックで閉じる
- 削除は confirm ダイアログで確認
- 表示する `room_code` は 8文字切り詰め
- `AddRoomModal mode="initial"` をネスト表示。`inline` は指定せずモーダルで開く

- [ ] **Step 2: 型チェック**

Run: `npx tsc --noEmit`
Expected: エラーなし（まだ未使用コンポーネントだが単体では通る）

- [ ] **Step 3: Commit**

```bash
git add src/components/HouseholdSwitcher.tsx
git commit -m "HouseholdSwitcher コンポーネントを追加"
```

---

## Task 6: ページヘッダーに HouseholdSwitcher を設置

**Files:**
- Modify: `src/app/page.tsx`
- Modify: `src/components/Dashboard.tsx`（active変更を親に通知する形に変更）

設計方針: 現状 `Dashboard` が household state を内包している。Switcher をヘッダーに置く関係で、list state を Dashboard から page.tsx に引き上げるか、または page.tsx 側で独立に list を読む2択。後者の方が変更が小さいので採用する。その代わり、切替/削除時は `Dashboard` を `key` で強制再マウントする。

- [ ] **Step 1: page.tsx をクライアントコンポーネント化しListを管理する**

`src/app/page.tsx` を以下に置き換え:

```tsx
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
    refresh();
  }, [refresh]);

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
```

ポイント:
- `Dashboard` に `key={activeId}` を渡して active 切替時に再マウント → 内部stateリセット
- `onListChanged` コールバックを受けて、Dashboard内で household を追加/作成した場合にも page.tsx の list を更新する
- Switcher は1件以上登録があるときのみ表示

- [ ] **Step 2: Dashboard に onListChanged prop を追加**

`src/components/Dashboard.tsx` の Props と、household 作成/参加ハンドラを変更:

```tsx
interface DashboardProps {
  onListChanged?: () => void;
}

export default function Dashboard({ onListChanged }: DashboardProps) {
  // ... 既存の state 宣言 ...

  // handleHouseholdCreated / handleHouseholdJoined の末尾で onListChanged?.() を呼ぶ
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
```

(※ それ以外の Dashboard 内容はTask 4 時点の内容のまま)

- [ ] **Step 3: 型チェックと lint**

Run: `npx tsc --noEmit && npm run lint`
Expected: エラーなし

- [ ] **Step 4: 手動動作確認**

`npm run dev` で起動し、以下を順に確認:

1. **初回ユーザー（localStorage空）**: アイコンが表示されず、初回画面（作成/参加）が表示される
2. **ルーム作成後**: ヘッダー右上に `≡` アイコンが出現、Dashboardも表示
3. **≡ タップ**: モーダルが開き、現在のルームに「現在」マークが付く
4. **「別のルームに参加/作成」→ 別コードで参加**: モーダルが閉じ、新しいルームに切り替わり、一覧が2件になる
5. **切替メニューから元のルームをタップ**: 元のDashboardに戻り、履歴が正しく表示される（memberも維持）
6. **「外す」→ confirm OK**: 該当ルームが一覧から消え、残ったルームがアクティブ化
7. **全ルームを外す**: 初回画面に戻り、`≡` アイコンが消える
8. **旧localStorage マイグレーション**: DevTools で旧キー `neko_household` のみを設定してリロード → 新キーに移行され、アイコンも正しく表示される

いずれの操作でも `console.error` が出ないこと。

- [ ] **Step 5: Commit**

```bash
git add src/app/page.tsx src/components/Dashboard.tsx
git commit -m "ヘッダーに HouseholdSwitcher を設置し複数ルーム切替を有効化"
```

---

## Task 7: 最終確認

- [ ] **Step 1: 全体ビルド**

Run: `npm run build`
Expected: ビルド成功（警告のみならOK、エラーなし）

- [ ] **Step 2: CLAUDE.md 記載の既存動作の回帰確認**

- ルーム作成 / 項目追加 / 餌やり報告 / 履歴表示 / リアルタイム同期 / 招待コードコピー すべてが従来通り動くこと

- [ ] **Step 3: 完了報告**

ユーザーに実装完了と手動テスト結果を報告する。
