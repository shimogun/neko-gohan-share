# 猫の餌やり共有アプリ — 実装司令塔

## プロジェクト概要
家族間で猫の餌やり状況をリアルタイム共有するWebアプリ。
餌やり報告者以外の家族メンバーにブラウザPush通知を送る。

## 技術スタック
- フロントエンド: Next.js 14 (App Router) + TypeScript
- バックエンド/DB: Supabase (PostgreSQL + Realtime + Edge Functions)
- 通知: Web Push API + Service Worker (VAPID)
- デプロイ: Vercel (フロント) + Supabase (BaaS)

## カラーテーマ
cat_poison_judgeと同シリーズ（ダーク背景）で、アクセントをゴールド→ミントティールに変更。視認性を優先し高コントラスト設計。
- 背景:        #161A1C（ニュートラルチャコール）
- メインカード: #2DD4BF（ミントティール）
- アクセント:   #5EEAD4（ライトミント）
- テキスト明:   #F0FDFA（クールホワイト）
- テキスト暗:   #94A3B8（スレートグレー）

---

## STEP0: プロジェクト初期化（確認不要・自動実行）

### やること
1. `npx create-next-app@latest neko-gohan-share --typescript --tailwind --app --src-dir` を実行
2. 依存パッケージをインストール: `npm install @supabase/supabase-js web-push`
3. Supabase CLI をインストール: `npm install -D supabase`
4. `src/docs/SKILL.md` を作成（添付のSKILL.mdをコピー）
5. `src/docs/PIPELINE.md` を作成（添付のPIPELINE.mdをコピー）
6. `.env.local.example` を作成（下記キーを列挙）
   - NEXT_PUBLIC_SUPABASE_URL
   - NEXT_PUBLIC_SUPABASE_ANON_KEY
   - NEXT_PUBLIC_VAPID_PUBLIC_KEY
   - VAPID_PRIVATE_KEY
   - VAPID_SUBJECT
7. `README.md` にセットアップ手順を記載

### 完了条件
- `npm run dev` がエラーなく起動する
- `src/docs/SKILL.md` と `src/docs/PIPELINE.md` が存在する

---

## STEP1: DBスキーマ設計・Supabaseセットアップ

### やること
1. `supabase/migrations/` に以下3テーブルを定義するSQLを作成する

```sql
-- ルームテーブル
rooms: id(uuid PK default gen_random_uuid()), room_code(text UNIQUE NOT NULL), cat_name(text NOT NULL), created_at(timestamptz default now())

-- メンバーテーブル
members: id(uuid PK default gen_random_uuid()), room_id(uuid FK→rooms.id), display_name(text NOT NULL), push_subscription(jsonb), created_at(timestamptz default now())

-- 餌やり記録テーブル
feeding_logs: id(uuid PK default gen_random_uuid()), room_id(uuid FK→rooms.id), member_id(uuid FK→members.id), fed_at(timestamptz default now()), note(text)
```

2. Supabase Realtime を `feeding_logs` テーブルに対して有効化
3. Row Level Security (RLS) を設定（room_code一致のみ読み書き可）
4. `supabase gen types typescript` で型定義ファイルを生成し `src/types/supabase.ts` に配置

### 禁止事項
- スキーマをオーナー確認なしに変更しない
- RLS を無効化しない

### ✅ 承認ポイント1（STOP）
SQLファイルを出力してオーナーに提示し、確認を得てから次のSTEPへ進む。
「DBスキーマを確認してください。問題なければ『OK』と返信してください」と必ず明示すること。

---

## STEP2: ルーム作成・参加・名前入力UI

### やること
1. `/` — トップページ（ルーム作成 or ルームコード入力）
2. `/room/[code]` — メイン画面（餌やり報告・履歴表示）
3. 初回アクセス時に名前入力モーダルを表示
4. ルームコードと自分のmember_idをlocalStorageに保持（再訪問時スキップ）
5. `tailwind.config.ts` にカラーテーマ定数を定義（CLAUDE.md記載のカラーコードを使用）

### 禁止事項
- ルームコード以外の認証機構を追加しない
- localStorageのキー名を `neko_room_code` と `neko_member_id` 以外にしない

---

## STEP3: 餌やり報告機能・履歴表示

### やること
1. 「ごはんあげたよ」ボタンの実装（`FeedingButton` コンポーネント）
2. Supabase Realtimeで全員の画面をリアルタイム更新
3. 直近5件の餌やり履歴表示（誰が・いつ・メモ）
4. 「最後にごはんをあげてから○時間○分」の表示
5. 二重報告防止: 同一メンバーが `FEEDING_COOLDOWN_MS` 以内に再報告しようとしたら警告表示

### 禁止事項
- Supabase Realtime以外のポーリング実装を追加しない
- 5分閾値を直書きせず `src/lib/constants.ts` の `FEEDING_COOLDOWN_MS` を使うこと

### ✅ 承認ポイント2（STOP）
「ローカルで動作確認をお願いします。問題なければ『OK』と返信してください」と必ず明示すること。

---

## STEP4: Web Push通知実装

### やること
1. VAPID鍵ペア生成スクリプトを `scripts/gen-vapid.ts` に作成
2. `public/sw.js` にService Workerを実装（push受信・通知表示）
3. Supabase Edge Function `notify` を実装
   - `feeding_logs` へのINSERTをトリガーに、同ルームの他メンバーへPush送信
4. 通知購読は名前入力完了時に取得し `members.push_subscription` に保存
5. Push通知文面: 「[猫の名前]にごはんをあげました🐱 by [名前]」

### 禁止事項
- `VAPID_PRIVATE_KEY` をクライアントサイドコードに含めない（`NEXT_PUBLIC_` プレフィックス禁止）
- 通知拒否ユーザーへのエラーを握り潰さない（必ずconsole.errorに残す）

---

## STEP5: UIの仕上げ・カラーテーマ最終調整

### やること
1. モバイルファースト対応（タップ操作に最適化・最小タップ領域44px）
2. ローディング・エラー状態のUI実装
3. 報告ボタン押下時のアニメーション（猫の絵文字が跳ねる）
4. PWA対応: `manifest.json` 作成・アイコン設定
5. カラーテーマがSKILL.mdのデザイン仕様と完全一致していることを確認

### ✅ 承認ポイント3（STOP）
「UIを確認してください。デザインOKであれば『OK』と返信してください」と必ず明示すること。

---

## STEP6: デプロイ設定

### やること
1. `vercel.json` の作成
2. Vercelデプロイ手順を `README.md` に追記
3. Supabase本番プロジェクトへのマイグレーション手順を記載
4. 環境変数一覧を `.env.local.example` に最終反映

### 禁止事項
- 本番デプロイをオーナーの操作なしに実行しない
- 本番DBへのマイグレーションをCCが直接実行しない

---

## 全STEP共通の禁止事項
- 既存ファイルをオーナー確認なしに上書きしない
- 未指示のnpmパッケージを追加しない
- TypeScriptの型定義を `any` で省略しない
- console.errorを空のcatch節で握り潰さない
- テストが通っていない状態でSTEP完了を宣言しない
