-- ============================================
-- リマインダーテーブル
-- ============================================

CREATE TABLE reminders (
  id        uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id   uuid NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
  time      text NOT NULL,  -- "HH:mm" 形式
  label     text NOT NULL,
  created_at timestamptz DEFAULT now()
);

CREATE INDEX idx_reminders_room_id ON reminders(room_id);
CREATE INDEX idx_reminders_time ON reminders(time);

-- RLS
ALTER TABLE reminders ENABLE ROW LEVEL SECURITY;

CREATE POLICY "reminders_select"
  ON reminders FOR SELECT
  USING (room_id IN (SELECT id FROM rooms));

CREATE POLICY "reminders_insert"
  ON reminders FOR INSERT
  WITH CHECK (room_id IN (SELECT id FROM rooms));

CREATE POLICY "reminders_delete"
  ON reminders FOR DELETE
  USING (room_id IN (SELECT id FROM rooms));
