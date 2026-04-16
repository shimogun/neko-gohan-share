# 開発パイプライン定義

## フロー概要

```
STEP0: プロジェクト初期化
  ↓（自動）
STEP1: DBスキーマ設計
  ↓
  ✅ 承認ポイント1 ── オーナーがDBスキーマを確認
  ↓（OK後）
STEP2: ルーム作成・参加・名前入力UI
  ↓（自動）
STEP3: 餌やり報告機能・履歴表示
  ↓
  ✅ 承認ポイント2 ── オーナーがローカル動作を確認
  ↓（OK後）
STEP4: Web Push通知実装
  ↓（自動）
STEP5: UIの仕上げ・カラーテーマ最終調整
  ↓
  ✅ 承認ポイント3 ── オーナーがUIデザインを確認
  ↓（OK後）
STEP6: デプロイ設定
```

---

## 各STEPの成果物

| STEP | 成果物 |
|------|--------|
| STEP0 | Next.jsプロジェクト一式・.env.local.example・README.md初版 |
| STEP1 | supabase/migrations/*.sql・RLS設定SQL・src/types/supabase.ts |
| STEP2 | app/page.tsx・app/room/[code]/page.tsx・NameInputModal・RoomEntry |
| STEP3 | FeedingButton・FeedingHistory・Realtimeサブスクリプション実装 |
| STEP4 | public/sw.js・supabase/functions/notify/index.ts・src/lib/push.ts |
| STEP5 | manifest.json・アニメーション実装・PWA動作確認済み |
| STEP6 | vercel.json・README.md最終版・.env.local.example最終版 |

---

## 承認フロー

承認ポイントでCCは**必ず実行を停止**し、オーナーに確認を求める。
オーナーが「OK」と返答するまで次のSTEPに進まない。
自動で次STEPへ進むことは禁止。

| # | タイミング | CCが提示するもの | 待機条件 |
|---|----------|----------------|---------|
| ✅1 | STEP1完了後 | SQLファイルの内容 | オーナーの「OK」 |
| ✅2 | STEP3完了後 | ローカル起動手順 | オーナーの「OK」 |
| ✅3 | STEP5完了後 | UIのスクリーンショット or 起動URL | オーナーの「OK」 |

---

## エラー時の振る舞い

| エラー種別 | 対応 |
|----------|------|
| TypeScriptビルドエラー | 即座に修正してから次のSTEPへ進む |
| テスト失敗 | 修正後に再テスト。通過まで次STEPへ進まない |
| Supabase接続エラー | .env.localの設定を確認。解決できない場合はオーナーに報告して停止 |
| Service Worker登録失敗 | ブラウザのHTTPS要件を確認。localhostは許容 |
| 承認ポイントで応答なし | 待機する。タイムアウトで自動進行しない |

---

## 並列化設計

本プロジェクトでは SubAgent による並列化は行わない。

理由:
- 全STEPがDB型定義（STEP1）に依存しており、Fork-Joinの独立条件を満たさない
- ルームUI（STEP2）→報告機能（STEP3）→Push通知（STEP4）は直列依存チェーン

---

## 依存関係マップ

```
supabase.ts（型定義）
  └─ FeedingButton.tsx
  └─ FeedingHistory.tsx
  └─ NameInputModal.tsx
  └─ push.ts
       └─ sw.js（Service Worker）
       └─ notify（Edge Function）

constants.ts
  └─ FeedingButton.tsx（FEEDING_COOLDOWN_MS）
  └─ utils.ts
```

型定義（STEP1）が確定するまで、コンポーネント実装（STEP2以降）は開始しない。
