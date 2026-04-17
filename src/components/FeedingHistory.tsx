'use client';

import { formatFedAt } from '@/lib/utils';
import type { FeedingLogWithMember } from '@/types';

interface FeedingHistoryProps {
  logs: FeedingLogWithMember[];
}

export default function FeedingHistory({ logs }: FeedingHistoryProps) {
  if (logs.length === 0) {
    return (
      <div className="text-center py-4">
        <p className="text-neko-muted text-sm">まだ記録がありません</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      <h2 className="text-sm font-semibold text-neko-accent">最近の記録</h2>
      <ul className="flex flex-col gap-2">
        {logs.map((log) => (
          <li
            key={log.id}
            className="bg-neko-card/10 border border-neko-light rounded-xl px-4 py-3 flex flex-col gap-1"
          >
            <div className="flex items-center justify-between">
              <span className="text-neko-light text-sm font-medium">
                {log.members.display_name}
              </span>
              <span className="text-neko-muted text-xs">
                {formatFedAt(log.fed_at)}
              </span>
            </div>
            {log.note && (
              <p className="text-neko-muted text-xs">{log.note}</p>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
