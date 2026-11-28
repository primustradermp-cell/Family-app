import { useCallback, useEffect, useState } from 'react';
import {
  fetchVapidPublicKey,
  isIosDevice,
  isStandalonePwa,
  isWebPushSupported,
  registerServiceWorker,
  sendTestPush,
  urlBase64ToUint8Array,
} from '../lib/pushNotifications';
import { supabase } from '../lib/supabase';

export function usePushNotifications(householdId, userId) {
  const [supported] = useState(() => isWebPushSupported());
  const [needsHomeScreen] = useState(() => isIosDevice() && !isStandalonePwa());
  const [permission, setPermission] = useState(() =>
    typeof Notification !== 'undefined' ? Notification.permission : 'default'
  );
  const [isSubscribed, setIsSubscribed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [testing, setTesting] = useState(false);

  // Sync current browser push subscription state on mount
  useEffect(() => {
    if (!supported || !householdId || !userId) {
      setIsSubscribed(false);
      return;
    }

    let active = true;

    (async () => {
      try {
        const reg = await registerServiceWorker();
        if (!reg || !active) return;
        const existing = await reg.pushManager.getSubscription();
        if (!active) return;

        setPermission(Notification.permission);
        setIsSubscribed(Boolean(existing && Notification.permission === 'granted'));

        // Keep Supabase subscription row fresh if already subscribed
        if (existing && Notification.permission === 'granted' && supabase) {
          const json = existing.toJSON();
          if (json?.endpoint && json?.keys?.p256dh && json?.keys?.auth) {
            await supabase.from('push_subscriptions').upsert(
              {
                household_id: householdId,
                user_id: userId,
                endpoint: json.endpoint,
                p256dh: json.keys.p256dh,
                auth: json.keys.auth,
                user_agent: navigator.userAgent?.slice(0, 180) || null,
              },
              { onConflict: 'user_id,endpoint' }
            );
          }
        }
      } catch {
        // Ignore silent sync issues
      }
    })();

    return () => {
      active = false;
    };
  }, [supported, householdId, userId]);

  const enableNotifications = useCallback(async () => {
    if (needsHomeScreen) {
      return {
        error: new Error(
          'Open Our Family Hub from your iPhone Home Screen icon to enable notifications.'
        ),
      };
    }
    if (!supported) {
      return { error: new Error('Push notifications are not supported in this browser.') };
    }
    if (!supabase || !householdId || !userId) {
      return { error: new Error('Not connected to your household.') };
    }

    setBusy(true);
    try {
      // CRITICAL for iOS Safari: requestPermission() MUST run directly inside the click gesture
      // before any network fetch!
      const perm = await Notification.requestPermission();
      setPermission(perm);

      if (perm !== 'granted') {
        return {
          error: new Error(
            perm === 'denied'
              ? 'Notifications are blocked. Allow them in iPhone Settings → Notifications.'
              : 'Notification permission was not granted.'
          ),
        };
      }

      const { publicKey, error: keyError } = await fetchVapidPublicKey();
      if (keyError || !publicKey) {
        return { error: keyError || new Error('Push keys are not configured yet.') };
      }

      const reg = (await registerServiceWorker()) || (await navigator.serviceWorker.ready);
      if (!reg) {
        return { error: new Error('Could not register service worker.') };
      }

      let subscription = await reg.pushManager.getSubscription();
      if (!subscription) {
        subscription = await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(publicKey),
        });
      }

      const json = subscription.toJSON();
      if (!json?.endpoint || !json?.keys?.p256dh || !json?.keys?.auth) {
        return { error: new Error('Browser did not return valid push subscription keys.') };
      }

      const { error: saveError } = await supabase.from('push_subscriptions').upsert(
        {
          household_id: householdId,
          user_id: userId,
          endpoint: json.endpoint,
          p256dh: json.keys.p256dh,
          auth: json.keys.auth,
          user_agent: navigator.userAgent?.slice(0, 180) || null,
        },
        { onConflict: 'user_id,endpoint' }
      );

      if (saveError) {
        const msg = saveError.message || '';
        if (saveError.code === '42P01' || saveError.code === 'PGRST205' || msg.includes('push_subscriptions')) {
          return {
            error: new Error(
              'Run supabase/add-push-notifications.sql in Supabase SQL Editor once first.'
            ),
          };
        }
        return { error: saveError };
      }

      setIsSubscribed(true);
      return { error: null };
    } catch (err) {
      return { error: err instanceof Error ? err : new Error('Could not enable notifications.') };
    } finally {
      setBusy(false);
    }
  }, [needsHomeScreen, supported, householdId, userId]);

  const disableNotifications = useCallback(async () => {
    if (!supported) return { error: null };
    setBusy(true);
    try {
      const reg = await navigator.serviceWorker.getRegistration();
      const existing = await reg?.pushManager?.getSubscription();
      if (existing) {
        const endpoint = existing.endpoint;
        await existing.unsubscribe();
        if (supabase && userId && endpoint) {
          await supabase
            .from('push_subscriptions')
            .delete()
            .eq('user_id', userId)
            .eq('endpoint', endpoint);
        }
      }
      setIsSubscribed(false);
      return { error: null };
    } catch (err) {
      return { error: err instanceof Error ? err : new Error('Could not turn off notifications.') };
    } finally {
      setBusy(false);
    }
  }, [supported, userId]);

  const sendTest = useCallback(async () => {
    setTesting(true);
    const res = await sendTestPush();
    setTesting(false);
    return res;
  }, []);

  return {
    supported,
    needsHomeScreen,
    permission,
    isSubscribed,
    busy,
    testing,
    enableNotifications,
    disableNotifications,
    sendTest,
  };
}
