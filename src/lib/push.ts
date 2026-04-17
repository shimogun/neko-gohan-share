'use client';

import { supabase } from '@/lib/supabase';

function urlBase64ToUint8Array(base64String: string): Uint8Array | null {
  try {
    const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
    const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
    const rawData = atob(base64);
    const outputArray = new Uint8Array(rawData.length);
    for (let i = 0; i < rawData.length; ++i) {
      outputArray[i] = rawData.charCodeAt(i);
    }
    return outputArray;
  } catch {
    return null;
  }
}

export async function registerPushSubscription(memberId: string): Promise<boolean> {
  const vapidPublicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  if (!vapidPublicKey) {
    console.warn('[push] VAPID public key is not set — push通知は無効');
    return false;
  }

  const appServerKey = urlBase64ToUint8Array(vapidPublicKey);
  if (!appServerKey) {
    console.warn('[push] VAPID public key が不正なbase64 — push通知は無効');
    return false;
  }

  if (!('serviceWorker' in navigator) || !('PushManager' in window)) {
    console.warn('[push] このブラウザはpush通知非対応');
    return false;
  }

  try {
    const registration = await navigator.serviceWorker.register('/sw.js');
    await navigator.serviceWorker.ready;

    const permission = await Notification.requestPermission();
    if (permission !== 'granted') {
      console.warn('[push] 通知許可が得られませんでした');
      return false;
    }

    const subscription = await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: appServerKey as BufferSource,
    });

    const subscriptionJson = subscription.toJSON();

    const { error } = await supabase
      .from('members')
      .update({ push_subscription: subscriptionJson })
      .eq('id', memberId);

    if (error) {
      console.error('[push] Failed to save subscription:', error);
      return false;
    }

    return true;
  } catch (err) {
    console.error('[push] Registration failed:', err);
    return false;
  }
}
