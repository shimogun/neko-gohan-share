-- ============================================
-- neko-gohan-share: household 対応 (v2)
-- 旧スキーマの全データ削除 → 新スキーマで作り直し
-- ============================================
--
-- 設計変更:
--   v1: 1項目 = 1ルーム = 1コード（room_code）
--   v2: 1ユーザー = 1household = 1招待コード、配下に複数項目(rooms)が並ぶ
--
-- UI表記:「ルームコード」→「招待コード」に変更
-- ============================================

-- ============================================
-- 旧テーブル削除（CASCADE で FK 依存も落ちる）
-- ============================================
DROP TABLE IF EXISTS reminders    CASCADE;
DROP TABLE IF EXISTS feeding_logs CASCADE;
DROP TABLE IF EXISTS members      CASCADE;
DROP TABLE IF EXISTS rooms        CASCADE;

-- ============================================
-- households テーブル（新規: 招待コードの発行単位）
-- ============================================
CREATE TABLE households (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  room_code  text UNIQUE NOT NULL,   -- 招待コード（カラム名は互換維持、UI上は「招待コード」）
  created_at timestamptz DEFAULT now()
);

-- ============================================
-- rooms テーブル（お世話項目、household 配下）
-- ============================================
CREATE TABLE rooms (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  household_id uuid NOT NULL REFERENCES households(id) ON DELETE CASCADE,
  cat_name     text NOT NULL,
  created_at   timestamptz DEFAULT now()
);

-- ============================================
-- members テーブル（household に所属、全 room にアクセス可）
-- ============================================
CREATE TABLE members (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  household_id      uuid NOT NULL REFERENCES households(id) ON DELETE CASCADE,
  display_name      text NOT NULL,
  push_subscription jsonb,
  created_at        timestamptz DEFAULT now()
);

-- ============================================
-- feeding_logs テーブル（項目単位の記録、変更なし）
-- ============================================
CREATE TABLE feeding_logs (
  id        uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id   uuid NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
  member_id uuid NOT NULL REFERENCES members(id) ON DELETE CASCADE,
  fed_at    timestamptz DEFAULT now(),
  note      text
);

-- ============================================
-- reminders テーブル（項目単位、スコープは変更なし）
-- ============================================
CREATE TABLE reminders (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id    uuid NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
  time       text NOT NULL,     -- "HH:mm"
  label      text NOT NULL,
  created_at timestamptz DEFAULT now()
);

-- ============================================
-- インデックス
-- ============================================
CREATE INDEX idx_rooms_household_id   ON rooms(household_id);
CREATE INDEX idx_members_household_id ON members(household_id);
CREATE INDEX idx_feeding_logs_room_id ON feeding_logs(room_id);
CREATE INDEX idx_feeding_logs_fed_at  ON feeding_logs(fed_at DESC);
CREATE INDEX idx_reminders_room_id    ON reminders(room_id);
CREATE INDEX idx_reminders_time       ON reminders(time);

-- ============================================
-- Supabase Realtime
-- ============================================
ALTER PUBLICATION supabase_realtime ADD TABLE feeding_logs;

-- ============================================
-- Row Level Security
--   v1 と同じ「招待コードが漏れない限りアクセス不可」を前提とした緩めの設計
--   household を直接指す子テーブルは household_id IN (SELECT id FROM households) で縛る
--   room を指す子テーブルは room_id IN (SELECT id FROM rooms) で縛る
-- ============================================

-- households
ALTER TABLE households ENABLE ROW LEVEL SECURITY;

CREATE POLICY "households_select" ON households FOR SELECT USING (true);
CREATE POLICY "households_insert" ON households FOR INSERT WITH CHECK (true);

-- rooms
ALTER TABLE rooms ENABLE ROW LEVEL SECURITY;

CREATE POLICY "rooms_select" ON rooms FOR SELECT
  USING (household_id IN (SELECT id FROM households));
CREATE POLICY "rooms_insert" ON rooms FOR INSERT
  WITH CHECK (household_id IN (SELECT id FROM households));

-- members
ALTER TABLE members ENABLE ROW LEVEL SECURITY;

CREATE POLICY "members_select" ON members FOR SELECT
  USING (household_id IN (SELECT id FROM households));
CREATE POLICY "members_insert" ON members FOR INSERT
  WITH CHECK (household_id IN (SELECT id FROM households));
CREATE POLICY "members_update" ON members FOR UPDATE
  USING (household_id IN (SELECT id FROM households));

-- feeding_logs
ALTER TABLE feeding_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "feeding_logs_select" ON feeding_logs FOR SELECT
  USING (room_id IN (SELECT id FROM rooms));
CREATE POLICY "feeding_logs_insert" ON feeding_logs FOR INSERT
  WITH CHECK (room_id IN (SELECT id FROM rooms));

-- reminders
ALTER TABLE reminders ENABLE ROW LEVEL SECURITY;

CREATE POLICY "reminders_select" ON reminders FOR SELECT
  USING (room_id IN (SELECT id FROM rooms));
CREATE POLICY "reminders_insert" ON reminders FOR INSERT
  WITH CHECK (room_id IN (SELECT id FROM rooms));
CREATE POLICY "reminders_delete" ON reminders FOR DELETE
  USING (room_id IN (SELECT id FROM rooms));
