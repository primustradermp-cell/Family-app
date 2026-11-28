import { supabase } from './supabase';

export function isIosDevice() {
  if (typeof navigator === 'undefined') return false;
  return (
    /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  );
}

export function isStandalonePwa() {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia?.('(display-mode: standalone)').matches ||
    window.navigator?.standalone === true
  );
}

export function isWebPushSupported() {
  return (
    typeof window !== 'undefined' &&
    'serviceWorker' in navigator &&
    'PushManager' in window &&
    'Notification' in window
  );
}

export async function registerServiceWorker() {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) {
    return null;
  }
  try {
    const base = import.meta.env.BASE_URL || '/';
    const swUrl = `${base}sw.js`;
    return await navigator.serviceWorker.register(swUrl, { scope: base });
  } catch {
    return null;
  }
}

export function urlBase64ToUint8Array(base64String) {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; i++) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

/**
 * Fetches the VAPID public key from the send-push Edge Function so no
 * extra frontend build secrets are needed.
 */
export async function fetchVapidPublicKey() {
  if (!supabase) return { publicKey: null, error: new Error('Not connected.') };
  const { data, error } = await supabase.functions.invoke('send-push', {
    body: { action: 'get-public-key' },
  });
  if (error) {
    return {
      publicKey: null,
      error: new Error('Deploy the send-push Edge Function in Supabase first.'),
    };
  }
  if (!data?.configured || !data?.publicKey) {
    return {
      publicKey: null,
      error: new Error('Add VAPID_PUBLIC_KEY & VAPID_PRIVATE_KEY in Supabase Edge Function Secrets.'),
    };
  }
  return { publicKey: data.publicKey, error: null };
}

/**
 * Fire-and-forget notification trigger sent to the other household member(s)
 * when an Event, Reminder, or Shopping List item is added.
 */
export async function notifyHousehold({ kind, title, detail = '' }) {
  if (!supabase || !title) return;
  try {
    await supabase.functions.invoke('send-push', {
      body: {
        action: 'notify',
        kind,
        title,
        detail,
      },
    });
  } catch {
    // Non-blocking: never interrupt adding an event, reminder, or shopping item
  }
}

export async function sendTestPush() {
  if (!supabase) return { error: new Error('Not connected.') };
  const { data, error } = await supabase.functions.invoke('send-push', {
    body: { action: 'test' },
  });
  if (error) {
    let detailed = error.message || 'Could not send test notification.';
    try {
      if (error.context && typeof error.context.json === 'function') {
        const body = await error.context.json();
        if (body?.error) detailed = body.error;
      }
    } catch {
      // Fall back to default error message
    }
    return { error: new Error(detailed) };
  }
  if (data?.error) {
    return { error: new Error(data.error) };
  }
  if (!data?.sent) {
    return {
      error: new Error(
        data?.lastError
          ? `Push failed (${data.lastError})`
          : 'No notification delivered. Try turning notifications off and on again.'
      ),
    };
  }
  return { error: null };
}
