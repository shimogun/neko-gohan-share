# neko-gohan-share — 猫の餌やり共有アプリ

家族間で猫の餌やり状況をリアルタイム共有するWebアプリです。
餌やり報告者以外の家族メンバーにブラウザPush通知を送ります。

## 技術スタック

- **フロントエンド:** Next.js (App Router) + TypeScript + Tailwind CSS
- **バックエンド/DB:** Supabase (PostgreSQL + Realtime + Edge Functions)
- **通知:** Web Push API + Service Worker (VAPID)
- **デプロイ:** Vercel (フロント) + Supabase (BaaS)

## ローカル開発セットアップ

### 1. リポジトリをクローン

```bash
git clone <repository-url>
cd neko-gohan-share
```

### 2. 依存パッケージをインストール

```bash
npm install
```

### 3. 環境変数を設定

```bash
cp .env.local.example .env.local
```

`.env.local` を編集し、以下の値を設定してください:

| 変数名 | 説明 |
|--------|------|
| `NEXT_PUBLIC_SUPABASE_URL` | SupabaseプロジェクトのURL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabaseの匿名キー |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabaseのservice_roleキー（サーバー専用） |
| `NEXT_PUBLIC_VAPID_PUBLIC_KEY` | VAPID公開鍵 |
| `VAPID_PRIVATE_KEY` | VAPID秘密鍵 |
| `VAPID_SUBJECT` | VAPID連絡先 (mailto:) |
| `CRON_SECRET` | Vercel Cronの認証トークン（任意の文字列） |

### 4. VAPID鍵の生成

```bash
npx tsx scripts/gen-vapid.ts
```

出力された2行を `.env.local` にコピーしてください。

### 5. Supabaseセットアップ

1. [Supabase](https://supabase.com) でプロジェクトを作成
2. Settings > Data API からProject URLとanon keyを取得し `.env.local` に設定
3. SQL Editorで `supabase/migrations/20240101000000_init.sql` を実行

### 6. 開発サーバーを起動

```bash
npm run dev
```

[http://localhost:3000](http://localhost:3000) をブラウザで開いてください。

## 本番デプロイ

### Vercel (フロントエンド)

1. [Vercel](https://vercel.com) にログイン
2. 「New Project」→ GitHubリポジトリをインポート
3. Environment Variables に以下を設定:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `NEXT_PUBLIC_VAPID_PUBLIC_KEY`
   - `VAPID_PRIVATE_KEY`
   - `VAPID_SUBJECT`
4. 「Deploy」をクリック

### Supabase (データベース)

1. 本番用Supabaseプロジェクトを作成（または既存のものを使用）
2. SQL Editorで `supabase/migrations/20240101000000_init.sql` を実行
3. Supabaseダッシュボード > Settings > Data API から本番URLとanon keyを取得
4. Vercelの環境変数を本番値に更新

### Supabase Edge Function (Push通知)

1. Supabase CLIでログイン:
   ```bash
   npx supabase login
   npx supabase link --project-ref <your-project-ref>
   ```
2. Edge Functionをデプロイ:
   ```bash
   npx supabase functions deploy notify
   ```
3. Edge Functionの環境変数を設定:
   ```bash
   npx supabase secrets set NEXT_PUBLIC_VAPID_PUBLIC_KEY=<your-key>
   npx supabase secrets set VAPID_PRIVATE_KEY=<your-key>
   npx supabase secrets set VAPID_SUBJECT=<your-email>
   ```
4. Database Webhookを設定:
   - Supabaseダッシュボード > Database > Webhooks
   - テーブル: `feeding_logs`、イベント: `INSERT`
   - URL: Edge FunctionのURL

## 使い方

1. トップページでルームを作成（猫の名前を入力）
2. 発行されたルームコードを家族に共有
3. 家族がルームコードを入力して参加
4. 「ごはんあげたよ」ボタンで餌やり報告
5. 他の家族にPush通知が届く
