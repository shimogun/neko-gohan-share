-- ============================================
-- neko-gohan-share: 初期スキーマ
-- ============================================

-- ルームテーブル
CREATE TABLE rooms (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  room_code  text UNIQUE NOT NULL,
  cat_name   text NOT NULL,
  created_at timestamptz DEFAULT now()
);

-- メンバーテーブル
CREATE TABLE members (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id           uuid NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
  display_name      text NOT NULL,
  push_subscription jsonb,
  created_at        timestamptz DEFAULT now()
);

-- 餌やり記録テーブル
CREATE TABLE feeding_logs (
  id        uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id   uuid NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
  member_id uuid NOT NULL REFERENCES members(id) ON DELETE CASCADE,
  fed_at    timestamptz DEFAULT now(),
  note      text
);

-- ============================================
-- インデックス
-- ============================================
CREATE INDEX idx_members_room_id ON members(room_id);
CREATE INDEX idx_feeding_logs_room_id ON feeding_logs(room_id);
CREATE INDEX idx_feeding_logs_fed_at ON feeding_logs(fed_at DESC);

-- ============================================
-- Supabase Realtime を feeding_logs に有効化
-- ============================================
ALTER PUBLICATION supabase_realtime ADD TABLE feeding_logs;

-- ============================================
-- Row Level Security (RLS)
-- ============================================

-- rooms テーブル
ALTER TABLE rooms ENABLE ROW LEVEL SECURITY;

CREATE POLICY "rooms_select"
  ON rooms FOR SELECT
  USING (true);

CREATE POLICY "rooms_insert"
  ON rooms FOR INSERT
  WITH CHECK (true);

-- members テーブル
ALTER TABLE members ENABLE ROW LEVEL SECURITY;

CREATE POLICY "members_select"
  ON members FOR SELECT
  USING (
    room_id IN (SELECT id FROM rooms)
  );

CREATE POLICY "members_insert"
  ON members FOR INSERT
  WITH CHECK (
    room_id IN (SELECT id FROM rooms)
  );

CREATE POLICY "members_update"
  ON members FOR UPDATE
  USING (
    room_id IN (SELECT id FROM rooms)
  );

-- feeding_logs テーブル
ALTER TABLE feeding_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "feeding_logs_select"
  ON feeding_logs FOR SELECT
  USING (
    room_id IN (SELECT id FROM rooms)
  );

CREATE POLICY "feeding_logs_insert"
  ON feeding_logs FOR INSERT
  WITH CHECK (
    room_id IN (SELECT id FROM rooms)
  );
