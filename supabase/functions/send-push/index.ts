/**
 * Supabase Edge Function: send-push
 *
 * Zero-dependency Web Push sender (RFC 8291 aes128gcm + RFC 8292 VAPID ES256)
 * built purely with WebCrypto so it works reliably on iOS 16.4+ Safari PWAs,
 * Chrome, and Firefox with zero Node.js polyfills.
 *
 * Required Supabase Edge Function Secrets:
 *   VAPID_PUBLIC_KEY   - 65-byte uncompressed P-256 public key (base64url)
 *   VAPID_PRIVATE_KEY  - 32-byte raw P-256 private scalar (base64url)
 *   VAPID_SUBJECT      - optional contact URI (defaults to mailto:family@ourfamilyhub.app)
 *
 * Automatic Supabase secrets used:
 *   SUPABASE_URL
 *   SUPABASE_SERVICE_ROLE_KEY (reads household push subscriptions server-side)
 */

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const encoder = new TextEncoder();

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
  });
}

function base64UrlEncode(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function base64UrlDecode(str: string): Uint8Array {
  const padded = str.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (str.length % 4)) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function concatBytes(...arrays: Uint8Array[]): Uint8Array {
  const total = arrays.reduce((sum, arr) => sum + arr.length, 0);
  const out = new Uint8Array(total);
  let offset = 0;
  for (const arr of arrays) {
    out.set(arr, offset);
    offset += arr.length;
  }
  return out;
}

async function hmacSha256(keyBytes: Uint8Array, data: Uint8Array): Promise<Uint8Array> {
  const key = await crypto.subtle.importKey(
    'raw',
    keyBytes,
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sig = await crypto.subtle.sign('HMAC', key, data);
  return new Uint8Array(sig);
}

async function createVapidAuthHeader(
  endpoint: string,
  publicKeyB64: string,
  privateKeyB64: string,
  subject: string
): Promise<string> {
  const audience = new URL(endpoint).origin;
  const pubBytes = base64UrlDecode(publicKeyB64);
  if (pubBytes.length !== 65 || pubBytes[0] !== 0x04) {
    throw new Error('Invalid VAPID_PUBLIC_KEY format (expected 65-byte uncompressed P-256 key).');
  }

  const x = base64UrlEncode(pubBytes.slice(1, 33));
  const y = base64UrlEncode(pubBytes.slice(33, 65));

  const signingKey = await crypto.subtle.importKey(
    'jwk',
    { kty: 'EC', crv: 'P-256', x, y, d: privateKeyB64 },
    { name: 'ECDSA', namedCurve: 'P-256' },
    false,
    ['sign']
  );

  const headerB64 = base64UrlEncode(encoder.encode(JSON.stringify({ typ: 'JWT', alg: 'ES256' })));
  const exp = Math.floor(Date.now() / 1000) + 12 * 3600;
  const payloadB64 = base64UrlEncode(
    encoder.encode(JSON.stringify({ aud: audience, exp, sub: subject }))
  );

  const unsignedToken = `${headerB64}.${payloadB64}`;
  const signature = new Uint8Array(
    await crypto.subtle.sign(
      { name: 'ECDSA', hash: 'SHA-256' },
      signingKey,
      encoder.encode(unsignedToken)
    )
  );

  const jwt = `${unsignedToken}.${base64UrlEncode(signature)}`;
  return `vapid t=${jwt}, k=${publicKeyB64}`;
}

async function encryptWebPushPayload(
  payloadText: string,
  p256dhB64: string,
  authB64: string
): Promise<Uint8Array> {
  const uaPublicBytes = base64UrlDecode(p256dhB64);
  const authSecretBytes = base64UrlDecode(authB64);

  const uaPublicKey = await crypto.subtle.importKey(
    'raw',
    uaPublicBytes,
    { name: 'ECDH', namedCurve: 'P-256' },
    false,
    []
  );

  const asKeyPair = await crypto.subtle.generateKey(
    { name: 'ECDH', namedCurve: 'P-256' },
    true,
    ['deriveBits']
  );

  const asPublicBytes = new Uint8Array(await crypto.subtle.exportKey('raw', asKeyPair.publicKey));
  const ecdhSecret = new Uint8Array(
    await crypto.subtle.deriveBits(
      { name: 'ECDH', public: uaPublicKey },
      asKeyPair.privateKey,
      256
    )
  );

  const salt = crypto.getRandomValues(new Uint8Array(16));

  // RFC 8291 Section 3.3: Derive IKM from ECDH shared secret + client auth secret
  const keyInfo = concatBytes(encoder.encode('WebPush: info\0'), uaPublicBytes, asPublicBytes);
  const prkKey = await hmacSha256(authSecretBytes, ecdhSecret);
  const ikm = await hmacSha256(prkKey, concatBytes(keyInfo, new Uint8Array([0x01])));

  // RFC 8188 Section 2.2 & 2.3: Derive CEK (16 bytes) & Nonce (12 bytes)
  const prk = await hmacSha256(salt, ikm);
  const cek = (
    await hmacSha256(
      prk,
      concatBytes(encoder.encode('Content-Encoding: aes128gcm\0'), new Uint8Array([0x01]))
    )
  ).slice(0, 16);
  const nonce = (
    await hmacSha256(
      prk,
      concatBytes(encoder.encode('Content-Encoding: nonce\0'), new Uint8Array([0x01]))
    )
  ).slice(0, 12);

  // RFC 8188 single-record plaintext + 0x02 final-record delimiter
  const paddedPlaintext = concatBytes(encoder.encode(payloadText), new Uint8Array([0x02]));

  const aesKey = await crypto.subtle.importKey('raw', cek, { name: 'AES-GCM' }, false, ['encrypt']);
  const ciphertext = new Uint8Array(
    await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce }, aesKey, paddedPlaintext)
  );

  // RFC 8188 Section 2.1 header: salt(16) || rs(4, 4096 BE) || idlen(1, 65) || keyid(65)
  const header = new Uint8Array(16 + 4 + 1 + asPublicBytes.length);
  header.set(salt, 0);
  const view = new DataView(header.buffer);
  view.setUint32(16, 4096, false);
  header[20] = asPublicBytes.length;
  header.set(asPublicBytes, 21);

  return concatBytes(header, ciphertext);
}

async function sendWebPush(
  sub: { endpoint: string; p256dh: string; auth: string },
  payload: Record<string, unknown>,
  vapidPublicKey: string,
  vapidPrivateKey: string,
  vapidSubject: string
): Promise<{ ok: boolean; status: number; expired: boolean; errorText?: string }> {
  const payloadText = JSON.stringify(payload);
  const [authorization, body] = await Promise.all([
    createVapidAuthHeader(sub.endpoint, vapidPublicKey, vapidPrivateKey, vapidSubject),
    encryptWebPushPayload(payloadText, sub.p256dh, sub.auth),
  ]);

  const response = await fetch(sub.endpoint, {
    method: 'POST',
    headers: {
      Authorization: authorization,
      'Content-Encoding': 'aes128gcm',
      'Content-Type': 'application/octet-stream',
      TTL: '86400',
      Urgency: 'high',
    },
    body,
  });

  if (response.ok) {
    return { ok: true, status: response.status, expired: false };
  }

  const errorText = await response.text().catch(() => '');
  return {
    ok: false,
    status: response.status,
    expired: response.status === 404 || response.status === 410,
    errorText: errorText.slice(0, 200),
  };
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: CORS_HEADERS });
  }

  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed' }, 405);
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL');
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
    const anonOrPublishableKey =
      req.headers.get('apikey') || Deno.env.get('SUPABASE_ANON_KEY') || '';
    const vapidPublicKey = (Deno.env.get('VAPID_PUBLIC_KEY') || '').trim();
    const vapidPrivateKey = (Deno.env.get('VAPID_PRIVATE_KEY') || '').trim();
    const vapidSubject = (
      Deno.env.get('VAPID_SUBJECT') || 'mailto:family@ourfamilyhub.app'
    ).trim();

    if (!supabaseUrl || !serviceRoleKey) {
      return jsonResponse({ error: 'Supabase environment not configured.' }, 500);
    }

    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return jsonResponse({ error: 'Missing Authorization header.' }, 401);
    }

    const userClient = createClient(supabaseUrl, anonOrPublishableKey || serviceRoleKey, {
      global: { headers: { Authorization: authHeader } },
      auth: { persistSession: false },
    });

    const {
      data: { user },
      error: authError,
    } = await userClient.auth.getUser();

    if (authError || !user) {
      return jsonResponse({ error: 'Unauthorized' }, 401);
    }

    const body = await req.json().catch(() => ({}));
    const action = body?.action;

    if (action === 'get-public-key') {
      if (!vapidPublicKey || !vapidPrivateKey) {
        return jsonResponse({ configured: false, publicKey: null }, 200);
      }
      return jsonResponse({ configured: true, publicKey: vapidPublicKey }, 200);
    }

    if (!vapidPublicKey || !vapidPrivateKey) {
      return jsonResponse({ error: 'Push VAPID secrets are not configured yet.' }, 500);
    }

    const adminClient = createClient(supabaseUrl, serviceRoleKey, {
      auth: { persistSession: false },
    });

    // Verify caller belongs to a household and get their display name
    const { data: membership, error: memberError } = await adminClient
      .from('household_members')
      .select('household_id, display_name')
      .eq('user_id', user.id)
      .limit(1)
      .maybeSingle();

    if (memberError || !membership?.household_id) {
      return jsonResponse({ error: 'Household membership required.' }, 403);
    }

    const senderName =
      membership.display_name?.trim() ||
      user.user_metadata?.full_name?.split(' ')[0] ||
      user.email?.split('@')[0] ||
      'Family';

    const householdId = membership.household_id;

    if (action === 'test') {
      const { data: ownSubs } = await adminClient
        .from('push_subscriptions')
        .select('id, endpoint, p256dh, auth')
        .eq('household_id', householdId)
        .eq('user_id', user.id);

      const subs = ownSubs ?? [];
      if (subs.length === 0) {
        return jsonResponse({ sent: 0, error: 'No active push subscription found on this device.' }, 404);
      }

      let sent = 0;
      const expiredIds: string[] = [];
      let lastError = '';

      for (const sub of subs) {
        const res = await sendWebPush(
          sub,
          {
            title: 'Our Family Hub',
            body: `Notifications are active on your iPhone, ${senderName}!`,
            tag: 'family-hub-test',
            url: './',
          },
          vapidPublicKey,
          vapidPrivateKey,
          vapidSubject
        );
        if (res.ok) sent++;
        else {
          lastError = `${res.status} ${res.errorText || ''}`.trim();
          if (res.expired) expiredIds.push(sub.id);
        }
      }

      if (expiredIds.length > 0) {
        await adminClient.from('push_subscriptions').delete().in('id', expiredIds);
      }

      return jsonResponse({ sent, total: subs.length, lastError: sent === 0 ? lastError : undefined });
    }

    if (action === 'notify') {
      const kind = body?.kind; // 'event' | 'reminder' | 'shopping'
      const itemTitle = String(body?.title || '').trim().slice(0, 140);
      const detail = String(body?.detail || '').trim().slice(0, 140);

      if (!itemTitle) {
        return jsonResponse({ error: 'Missing notification title.' }, 400);
      }

      let notifTitle = 'Our Family Hub';
      let notifBody = `${senderName}: ${itemTitle}`;

      if (kind === 'event') {
        notifTitle = `${senderName} added an event`;
        notifBody = detail ? `${itemTitle} · ${detail}` : itemTitle;
      } else if (kind === 'reminder') {
        notifTitle = `${senderName} added a reminder`;
        notifBody = detail ? `${itemTitle} · ${detail}` : itemTitle;
      } else if (kind === 'shopping') {
        notifTitle = `${senderName} added to Shopping List`;
        notifBody = itemTitle;
      }

      // Send to everyone else in the household (don't notify the person who just added it)
      const { data: targetSubs } = await adminClient
        .from('push_subscriptions')
        .select('id, endpoint, p256dh, auth')
        .eq('household_id', householdId)
        .neq('user_id', user.id);

      const subs = targetSubs ?? [];
      if (subs.length === 0) {
        return jsonResponse({ sent: 0, recipients: 0 });
      }

      let sent = 0;
      const expiredIds: string[] = [];

      await Promise.all(
        subs.map(async (sub) => {
          const res = await sendWebPush(
            sub,
            {
              title: notifTitle,
              body: notifBody,
              tag: `family-hub-${kind || 'update'}`,
              url: './',
            },
            vapidPublicKey,
            vapidPrivateKey,
            vapidSubject
          );
          if (res.ok) {
            sent++;
          } else if (res.expired) {
            expiredIds.push(sub.id);
          }
        })
      );

      if (expiredIds.length > 0) {
        await adminClient.from('push_subscriptions').delete().in('id', expiredIds);
      }

      return jsonResponse({ sent, recipients: subs.length });
    }

    return jsonResponse({ error: 'Unknown action.' }, 400);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Push delivery failed.';
    return jsonResponse({ error: message }, 500);
  }
});
