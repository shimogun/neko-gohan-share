'use client';

import { useEffect, useState } from 'react';
import { registerPushSubscription } from '@/lib/push';

type Status = 'checking' | 'ok' | 'need-enable' | 'denied' | 'unsupported' | 'enabling' | 'error';

interface Props {
  memberId: string;
}

export default function PushEnableBanner({ memberId }: Props) {
  const [status, setStatus] = useState<Status>('checking');

  useEffect(() => {
    let cancelled = false;

    const check = async () => {
      if (typeof window === 'undefined') return;
      if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) {
        if (!cancelled) setStatus('unsupported');
        return;
      }
      if (Notification.permission === 'denied') {
        if (!cancelled) setStatus('denied');
        return;
      }

      try {
        const reg = await navigator.serviceWorker.getRegistration();
        const sub = reg ? await reg.pushManager.getSubscription() : null;

        if (sub && Notification.permission === 'granted') {
          // ブラウザ側には購読あり → DB にも確実に保存するため再登録（ユーザー操作不要、プロンプトは出ない）
          const ok = await registerPushSubscription(memberId);
          if (!cancelled) setStatus(ok ? 'ok' : 'need-enable');
        } else {
          if (!cancelled) setStatus('need-enable');
        }
      } catch (err) {
        console.error('[push-banner] check error:', err);
        if (!cancelled) setStatus('need-enable');
      }
    };

    check();
    return () => {
      cancelled = true;
    };
  }, [memberId]);

  const handleEnable = async () => {
    setStatus('enabling');
    const ok = await registerPushSubscription(memberId);
    if (ok) {
      setStatus('ok');
      return;
    }
    if (typeof Notification !== 'undefined' && Notification.permission === 'denied') {
      setStatus('denied');
      return;
    }
    setStatus('error');
  };

  if (status === 'ok' || status === 'checking') return null;

  if (status === 'unsupported') {
    return (
      <div className="text-xs text-neko-muted text-center bg-neko-card/10 border border-neko-light rounded-xl p-3">
        このブラウザはPush通知に対応していません
      </div>
    );
  }

  if (status === 'denied') {
    return (
      <div className="text-xs text-red-400 text-center bg-neko-card/10 border border-red-400/40 rounded-xl p-3">
        通知がブラウザ設定でブロックされています。<br />
        サイト設定 → 通知を「許可」に変更してください
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center gap-2 bg-neko-card/10 border border-neko-accent/40 rounded-xl p-3">
      <p className="text-xs text-neko-light text-center">
        🔔 他メンバーの報告を通知で受け取るには有効化してください
      </p>
      <button
        onClick={handleEnable}
        disabled={status === 'enabling'}
        className="px-4 py-2 rounded-xl border border-neko-accent bg-neko-card text-neko-light text-sm font-semibold min-h-[44px] cursor-pointer shadow-[0_3px_0_var(--color-neko-accent)] active:translate-y-[3px] active:shadow-[0_0_0_var(--color-neko-accent)] disabled:opacity-50"
      >
        {status === 'enabling' ? '設定中…' : '通知を有効にする'}
      </button>
      {status === 'error' && (
        <p className="text-xs text-red-400">有効化に失敗しました。DevToolsコンソールのログを確認してください</p>
      )}
    </div>
  );
}
