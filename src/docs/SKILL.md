# コーディングスキル定義

## 言語・フレームワーク
- TypeScript（strict: true 必須）
- Next.js 14 App Router
- Tailwind CSS（カスタムテーマ使用）

---

## 1. ファイル構成規約

```
src/
  app/
    page.tsx                   # トップ（ルーム作成・参加）
    room/[code]/
      page.tsx                 # メイン画面
  components/
    FeedingButton.tsx
    FeedingHistory.tsx
    NameInputModal.tsx
    RoomEntry.tsx
  lib/
    supabase.ts                # Supabaseクライアント初期化
    push.ts                    # Web Push関連ユーティリティ
    constants.ts               # 定数定義
    utils.ts                   # 汎用ユーティリティ
  types/
    index.ts                   # ドメイン型定義
    supabase.ts                # Supabase生成型（自動生成）
supabase/
  migrations/                  # SQLマイグレーション
  functions/notify/            # Edge Function
public/
  sw.js                        # Service Worker
scripts/
  gen-vapid.ts                 # VAPID鍵生成スクリプト
```

---

## 2. 命名規則

| 対象 | 規則 | 例 |
|------|------|----|
| コンポーネント | PascalCase | `FeedingButton.tsx` |
| 関数・変数 | camelCase | `feedingLogs` |
| 定数 | UPPER_SNAKE_CASE | `FEEDING_COOLDOWN_MS` |
| DBカラム | snake_case | `fed_at` |
| CSSクラス | Tailwindのみ | カスタムCSSは最小限 |

---

## 3. 型定義規約
- `any` 禁止。不明な型は `unknown` を使用しナローイングする
- すべてのドメイン型は `src/types/index.ts` に集約する
- Supabase型は `supabase gen types typescript` で生成した型を使用する
- Propsは必ず `interface` で型定義する

```typescript
// 良い例
interface FeedingButtonProps {
  roomId: string;
  memberId: string;
  onFed: (log: FeedingLog) => void;
}

// 禁止
const Component = (props: any) => { ... }
```

---

## 4. 定数管理
- マジックナンバー直書き禁止。すべて `src/lib/constants.ts` に定義する

```typescript
// src/lib/constants.ts
export const FEEDING_COOLDOWN_MS = 5 * 60 * 1000;   // 5分
export const HISTORY_DISPLAY_COUNT = 5;
export const ROOM_CODE_STORAGE_KEY = 'neko_room_code';
export const MEMBER_ID_STORAGE_KEY = 'neko_member_id';
export const PUSH_NOTIFICATION_TITLE = 'ごはん報告🐱';
```

---

## 5. エラーハンドリング規約
- catch節でのサイレント失敗禁止。必ず `console.error` を呼ぶ
- ユーザーに影響するエラーはUI上にも表示する
- Supabaseの戻り値は必ず `error` プロパティをチェックする

```typescript
// 良い例
const { data, error } = await supabase.from('feeding_logs').insert(log);
if (error) {
  console.error('[feeding_logs] insert error:', error);
  throw new Error('餌やり記録の保存に失敗しました');
}

// 禁止
try { ... } catch (e) {}
```

---

## 6. コンポーネント規約
- 1コンポーネント1ファイル
- 1関数50行以内（超える場合は責務ごとに分割する）
- `'use client'` / `'use server'` を必ず明示する
- Server ComponentとClient Componentを意図的に使い分ける

---

## 7. セキュリティ規約
- `VAPID_PRIVATE_KEY` はクライアントサイドに絶対に含めない
  （`NEXT_PUBLIC_` プレフィックスを付けない）
- RLS は無効化しない
- ルームコードは `crypto.randomUUID()` で生成する（推測不可能にする）
- Push購読情報（endpoint・keys）はサーバーサイドのみで扱う

---

## 8. デザイン仕様（カラーテーマ）

neko-food-check（ゴールド系）と同トーン・同コントラスト比のモスグリーン系。

| 変数名 | hex | 用途 |
|--------|-----|------|
| `--color-bg` | `#1A1C1A` | ページ背景 |
| `--color-card` | `#7A9E6E` | カード・ボタン背景 |
| `--color-accent` | `#A8C49A` | ホバー・強調色 |
| `--color-text-light` | `#EAF0E8` | メインテキスト |
| `--color-text-muted` | `#B8C8B0` | サブテキスト・ラベル |

```typescript
// tailwind.config.ts に追加する定義
colors: {
  neko: {
    bg:      '#1A1C1A',
    card:    '#7A9E6E',
    accent:  '#A8C49A',
    light:   '#EAF0E8',
    muted:   '#B8C8B0',
  }
}
```

- 角丸: `rounded-2xl`（カード）/ `rounded-xl`（ボタン）
- 最小タップ領域: 44px × 44px
- アニメーション: CSS Transition / Keyframesで実装（外部アニメーションライブラリ追加禁止）

---

## 9. テスト方針
- 二重報告防止ロジック（`FEEDING_COOLDOWN_MS` の判定）はユニットテストを書く
- ルームコード生成関数はユニットテストを書く
- UIコンポーネントのテストはスコープ外（将来対応）
- テストフレームワーク: Jest + ts-jest
