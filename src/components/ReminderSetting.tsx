'use client';

import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import TimePicker from '@/components/TimePicker';

interface Reminder {
  id: string;
  room_id: string;
  time: string;
  label: string;
}

interface ReminderSettingProps {
  roomId: string;
  catName: string;
}

export default function ReminderSetting({ roomId, catName }: ReminderSettingProps) {
  const [reminders, setReminders] = useState<Reminder[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [time, setTime] = useState('08:00');
  const [label, setLabel] = useState('');
  const [loading, setLoading] = useState(true);

  const fetchReminders = async () => {
    try {
      const { data, error } = await supabase
        .from('reminders')
        .select('*')
        .eq('room_id', roomId)
        .order('time', { ascending: true });

      if (error) {
        console.error('[reminders] fetch error:', error);
        return;
      }
      setReminders((data ?? []) as Reminder[]);
    } catch (err) {
      console.error('[reminders] unexpected error:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReminders();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roomId]);

  const handleAdd = async () => {
    try {
      const { error } = await supabase
        .from('reminders')
        .insert({
          room_id: roomId,
          time,
          label: label.trim() || `${catName}の時間`,
        });

      if (error) {
        console.error('[reminders] insert error:', error);
        return;
      }

      await fetchReminders();
      setShowForm(false);
      setTime('08:00');
      setLabel('');
    } catch (err) {
      console.error('[reminders] unexpected error:', err);
    }
  };

  const handleRemove = async (id: string) => {
    try {
      const { error } = await supabase
        .from('reminders')
        .delete()
        .eq('id', id);

      if (error) {
        console.error('[reminders] delete error:', error);
        return;
      }

      await fetchReminders();
    } catch (err) {
      console.error('[reminders] unexpected error:', err);
    }
  };

  if (loading) return null;

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold text-neko-accent">リマインダー</h2>
        <button
          onClick={() => setShowForm(!showForm)}
          className="text-xs text-neko-muted hover:text-neko-light transition-colors cursor-pointer min-h-[44px] min-w-[44px] flex items-center justify-center"
        >
          {showForm ? 'キャンセル' : '+ 追加'}
        </button>
      </div>

      {reminders.length === 0 && !showForm && (
        <p className="text-neko-muted text-xs">設定なし</p>
      )}

      {reminders.map((r) => (
        <div
          key={r.id}
          className="bg-neko-card/10 border border-neko-light rounded-xl px-4 py-3 flex items-center justify-between"
        >
          <div className="flex items-center gap-3">
            <span className="text-neko-accent font-mono text-sm">{r.time}</span>
            <span className="text-neko-light text-sm">{r.label}</span>
          </div>
          <button
            onClick={() => handleRemove(r.id)}
            className="text-neko-muted hover:text-red-400 transition-colors text-xs cursor-pointer min-h-[44px] min-w-[44px] flex items-center justify-center"
          >
            削除
          </button>
        </div>
      ))}

      {showForm && (
        <div className="bg-neko-card/10 border border-neko-light rounded-xl p-4 flex flex-col gap-4">
          <TimePicker value={time} onChange={setTime} />
          <input
            type="text"
            placeholder="ラベル（任意）"
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            className="w-full rounded-xl bg-neko-bg border border-neko-light px-3 py-2 text-neko-light placeholder:text-neko-muted/60 focus:outline-none focus:border-neko-accent min-h-[44px] text-sm"
          />
          <button
            onClick={handleAdd}
            className="w-full rounded-xl bg-neko-card px-4 py-2 font-semibold text-neko-light border border-neko-light hover:bg-neko-accent transition-all duration-100 ease-out min-h-[44px] cursor-pointer text-sm shadow-[0_3px_0_var(--color-neko-light)] active:translate-y-[3px] active:shadow-[0_0_0_var(--color-neko-light)]"
          >
            追加
          </button>
        </div>
      )}
    </div>
  );
}
