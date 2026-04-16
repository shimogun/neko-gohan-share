'use client';

import { useRef, useEffect, useCallback } from 'react';

interface TimePickerProps {
  value: string; // "HH:mm"
  onChange: (value: string) => void;
}

const HOURS = Array.from({ length: 24 }, (_, i) => i);
const MINUTES = Array.from({ length: 12 }, (_, i) => i * 5);
const ITEM_HEIGHT = 44;
const VISIBLE_COUNT = 5;

interface DialColumnProps {
  items: number[];
  selected: number;
  onSelect: (value: number) => void;
}

function DialColumn({ items, selected, onSelect }: DialColumnProps) {
  const listRef = useRef<HTMLDivElement>(null);
  const isScrolling = useRef(false);

  const scrollToIndex = useCallback((index: number, smooth: boolean) => {
    if (!listRef.current) return;
    listRef.current.scrollTo({
      top: index * ITEM_HEIGHT,
      behavior: smooth ? 'smooth' : 'instant',
    });
  }, []);

  useEffect(() => {
    const index = items.indexOf(selected);
    if (index >= 0) {
      scrollToIndex(index, false);
    }
  }, [items, selected, scrollToIndex]);

  const handleScroll = () => {
    if (!listRef.current) return;
    if (isScrolling.current) return;

    clearTimeout((listRef.current as HTMLDivElement & { _snapTimer?: ReturnType<typeof setTimeout> })._snapTimer);

    (listRef.current as HTMLDivElement & { _snapTimer?: ReturnType<typeof setTimeout> })._snapTimer = setTimeout(() => {
      if (!listRef.current) return;
      const scrollTop = listRef.current.scrollTop;
      const index = Math.round(scrollTop / ITEM_HEIGHT);
      const clamped = Math.max(0, Math.min(index, items.length - 1));

      isScrolling.current = true;
      scrollToIndex(clamped, true);
      onSelect(items[clamped]);

      setTimeout(() => {
        isScrolling.current = false;
      }, 150);
    }, 80);
  };

  const pad = Math.floor(VISIBLE_COUNT / 2);

  return (
    <div className="relative" style={{ height: ITEM_HEIGHT * VISIBLE_COUNT }}>
      {/* 選択行ハイライト */}
      <div
        className="absolute left-0 right-0 bg-neko-card/30 rounded-lg pointer-events-none z-10"
        style={{ top: ITEM_HEIGHT * pad, height: ITEM_HEIGHT }}
      />
      <div
        ref={listRef}
        onScroll={handleScroll}
        className="h-full overflow-y-auto scrollbar-hide snap-y snap-mandatory"
        style={{ scrollSnapType: 'y mandatory' }}
      >
        {/* 上パディング */}
        {Array.from({ length: pad }).map((_, i) => (
          <div key={`top-${i}`} style={{ height: ITEM_HEIGHT }} />
        ))}

        {items.map((item) => (
          <div
            key={item}
            className={`flex items-center justify-center text-lg font-mono snap-center cursor-pointer ${
              item === selected ? 'text-neko-light font-bold' : 'text-neko-muted/50'
            }`}
            style={{ height: ITEM_HEIGHT, scrollSnapAlign: 'center' }}
            onClick={() => {
              const index = items.indexOf(item);
              scrollToIndex(index, true);
              onSelect(item);
            }}
          >
            {item.toString().padStart(2, '0')}
          </div>
        ))}

        {/* 下パディング */}
        {Array.from({ length: pad }).map((_, i) => (
          <div key={`bottom-${i}`} style={{ height: ITEM_HEIGHT }} />
        ))}
      </div>
    </div>
  );
}

export default function TimePicker({ value, onChange }: TimePickerProps) {
  const [hourStr, minStr] = value.split(':');
  const hour = parseInt(hourStr, 10);
  const minute = parseInt(minStr, 10);

  // 5分刻みに丸める
  const roundedMinute = Math.round(minute / 5) * 5 % 60;

  const handleHourChange = (h: number) => {
    onChange(`${h.toString().padStart(2, '0')}:${roundedMinute.toString().padStart(2, '0')}`);
  };

  const handleMinuteChange = (m: number) => {
    onChange(`${hour.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}`);
  };

  return (
    <div className="flex items-center justify-center gap-2">
      <div className="w-16">
        <DialColumn items={HOURS} selected={hour} onSelect={handleHourChange} />
      </div>
      <span className="text-neko-muted text-2xl font-bold">:</span>
      <div className="w-16">
        <DialColumn items={MINUTES} selected={roundedMinute} onSelect={handleMinuteChange} />
      </div>
    </div>
  );
}
