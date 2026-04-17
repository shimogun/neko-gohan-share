-- rooms の DELETE RLS ポリシーを追加
-- 目的: タブ（項目）削除機能のため、既存 household 配下の rooms を削除可能にする
-- feeding_logs / reminders は rooms への FK に ON DELETE CASCADE が設定済みのため、
-- rooms 削除で子テーブルの行も連動削除される。

CREATE POLICY "rooms_delete" ON rooms FOR DELETE
  USING (household_id IN (SELECT id FROM households));
