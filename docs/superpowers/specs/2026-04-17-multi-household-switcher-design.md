# 複数ルーム切替UI 設計書

作成日: 2026-04-17

## 背景と課題

現状、`localStorage` に保持される `StoredHousehold` は1件のみ。2回目以降のアクセスでは自動的にその世帯のDashboardに直行するため、別のルームへ入る導線が存在しない。
ルームコードを控えずに別ルームへ乗り換えると元のルームへ戻れなくなるリスクがあるため、端末に複数のルーム情報を保持して切り替えられる仕組みを導入する。

## ゴール

- 端末に複数世帯（household）を保持し、任意のタイミングで切り替えられる
- 切替導線は邪魔にならない位置（ヘッダー右上アイコン）に置く
- 既存ユーザーのlocalStorageを壊さない（旧形式から自動マイグレーション）

## スコープ外

- ルーム名（ラベル）の任意編集
- サーバー側でのmember退会処理（ローカル一覧からの除去のみ行う）
- 複数世帯にまたがる横断ビュー

## データ構造の変更

### 新形式

新キー: `neko_households`

```ts
interface StoredHouseholdList {
  active_household_id: string;
  households: StoredHousehold[]; // 既存の型を流用
}
```

- `StoredHousehold` は現行のまま（`household_id`, `room_code`, `member_id`）
- `member_id` は household ごとに異なる値を保持する

### マイグレーション

起動時に以下の順で読み込む:

1. 新キー `neko_households` が存在すればそれを使用
2. 無ければ旧キー `neko_household` を読み、1件の配列に変換して新キーへ保存、旧キーは削除
3. どちらも無ければ未登録状態（初回画面へ）

マイグレーションは `src/lib/utils.ts` に閉じ込める。呼び出し側（Dashboard等）は新APIのみを使う。

## API（`src/lib/utils.ts`）

以下の関数を追加/置き換え:

- `getActiveHousehold(): StoredHousehold | null` — 現在アクティブな1件を返す
- `getHouseholdList(): StoredHouseholdList | null` — 一覧と active_id を返す
- `addHousehold(h: StoredHousehold): void` — 一覧に追加し、追加した household をアクティブ化
- `switchActiveHousehold(householdId: string): void` — active_household_id を差し替え
- `removeHousehold(householdId: string): void` — ローカル一覧から削除。残件があれば先頭をアクティブ化、0件になれば新キー自体を削除
- `updateStoredMemberId(memberId: string): void` — アクティブhouseholdの `member_id` のみ更新（既存API互換の挙動）

既存の `getStoredHousehold()` / `saveHousehold()` / `clearStoredHousehold()` は呼び出し箇所をすべて新APIへ置換したうえで削除する（シムは残さない）。

定数 `HOUSEHOLD_STORAGE_KEY` はそのまま「旧キー」として残し、新キーを `HOUSEHOLD_LIST_STORAGE_KEY = 'neko_households'` として追加する。

## UI設計

### ヘッダーアイコン

- 設置場所: `src/app/page.tsx` のヘッダーエリア右上
- アイコン: シンプルな `≡`（またはSVG）、最小タップ領域 44px
- 表示条件: 登録済み household が1件以上ある時のみ（初回画面では非表示）

### 切替パネル

- 形式: モーダル（既存 `AddRoomModal` と同じスタイル）
- 中身:
  1. ヘッダー「ルームの切り替え」
  2. household 一覧（アクティブには印、タップで切替）
     - 各行: `ルーム: {room_code}`（先頭8文字表示）+ アクティブマーク + 削除ボタン
  3. フッターに「＋ 別のルームに参加 / 新しく作成」ボタン → 既存 `AddRoomModal mode="initial"` を開く
- 切替/削除/追加いずれも即座にDashboardへ反映する

### 新規コンポーネント

- `src/components/HouseholdSwitcher.tsx` — ヘッダーアイコン + 切替モーダル
  - 親から `onHouseholdChanged` コールバックを受ける（一覧変更・アクティブ変更のいずれでも発火）
  - 内部で `AddRoomModal mode="initial"` をネスト表示

### Dashboard 側の変更

- `household` state は `getActiveHousehold()` の戻り値で初期化
- `handleHouseholdCreated` / `handleHouseholdJoined` は `addHousehold()` 経由でstateと保存を更新
- 切替時は rooms を再フェッチする useEffect の依存に `active_household_id` を入れる
- `page.tsx` に `HouseholdSwitcher` を差し込み、`onHouseholdChanged` でDashboardを再初期化（`key` prop で `household_id` を渡して再マウントするのが最も安全）

## エラーハンドリング

- 切替先 household に紐づく rooms 取得が失敗した場合: エラーログ出力 + 空タブバー表示（現状のフェッチエラー処理を踏襲）
- localStorage 書き込み失敗は既存同様に握り潰さずログを残す（try/catch）

## テスト観点（手動）

1. 既存ユーザー（旧キーのみ）でアクセス → Dashboardが変わらず表示され、新キーに移行されている
2. ヘッダーアイコン → 切替パネル → 「新しく参加」 → 別ルームに参加 → 一覧に2件、新参加先がアクティブ
3. 一覧から元のルームをタップ → 元のDashboardに戻る
4. 一覧から1件削除 → ローカルから消え、残ったルームがアクティブ化
5. 全件削除 → 初回画面に戻る

## 作業順序（概要）

1. `constants.ts` / `utils.ts` にlist操作APIを追加（旧APIはシムに）
2. `Dashboard.tsx` を新API対応に書き換え
3. `HouseholdSwitcher.tsx` を新規作成し `page.tsx` に設置
4. 既存の `AddRoomModal` を切替パネルからも開けるよう配線
5. 手動テスト → マイグレーション確認
