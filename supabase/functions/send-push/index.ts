/**
 * Supabase Edge Function: send-push
 *
 * Zero-dependency Web Push sender (RFC 8291 aes128gcm + RFC 8292 VAPID ES256)
 * supporting:
 *   - action: 'get-public-key'  -> returns VAPID_PUBLIC_KEY for subscribing
 *   - action: 'test'            -> sends test ping to caller's own device(s)
 *   - action: 'notify'          -> notifies the other spouse when an event/reminder/shopping item is added
 *   - action: 'daily-digest'    -> triggered at 7:00 AM UK time via GitHub Actions (x-cron-secret) to send
 *                                  a morning briefing of today's scheduled events & due reminders to everyone
 *
 * Required Supabase Edge Function Secrets:
 *   VAPID_PUBLIC_KEY   - 65-byte uncompressed P-256 public key (base64url)
 *   VAPID_PRIVATE_KEY  - 32-byte raw P-256 private scalar (base64url)
 *   CRON_SECRET        - shared secret for the 7:00 AM daily-digest GitHub Action
 *   VAPID_SUBJECT      - optional contact URI (defaults to mailto:family@ourfamilyhub.app)
 */

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-cron-secret',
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

function pushKeyCandidates(candidates: Record<string, string>[], rawKey: string) {
  const trimmed = rawKey.trim();
  if (!trimmed) return;
  if (trimmed.startsWith('sb_secret_')) {
    candidates.push({ apikey: trimmed });
    candidates.push({ apikey: trimmed, Authorization: `Bearer ${trimmed}` });
  } else {
    candidates.push({ apikey: trimmed, Authorization: `Bearer ${trimmed}` });
    candidates.push({ apikey: trimmed });
  }
}

function getServerAdminHeaderCandidates(): Record<string, string>[] {
  const candidates: Record<string, string>[] = [];

  // 1. Optional custom secret (if user added SERVICE_ROLE_KEY manually)
  const customKey = Deno.env.get('SERVICE_ROLE_KEY') || '';
  if (customKey) pushKeyCandidates(candidates, customKey);

  // 2. Modern Supabase Default Secret (JSON map of sb_secret_... keys)
  const secretKeysJson = Deno.env.get('SUPABASE_SECRET_KEYS');
  if (secretKeysJson) {
    try {
      const parsed = JSON.parse(secretKeysJson);
      if (typeof parsed === 'string') {
        pushKeyCandidates(candidates, parsed);
      } else if (parsed && typeof parsed === 'object') {
        for (const val of Object.values(parsed)) {
          if (typeof val === 'string') pushKeyCandidates(candidates, val);
        }
      }
    } catch {
      pushKeyCandidates(candidates, secretKeysJson);
    }
  }

  // 3. Legacy Supabase Default Secret (JWT service_role key)
  const legacyServiceRole = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '';
  if (legacyServiceRole) pushKeyCandidates(candidates, legacyServiceRole);

  return candidates;
}

async function fetchJson(url: string, headers: Record<string, string>) {
  const res = await fetch(url, { headers });
  const text = await res.text().catch(() => '');
  let data: unknown = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = text;
  }
  return { ok: res.ok, status: res.status, data };
}

async function fetchAdminJson(url: string): Promise<{
  ok: boolean;
  status: number;
  data: unknown;
  headers: Record<string, string> | null;
}> {
  const candidates = getServerAdminHeaderCandidates();
  let lastResult = { ok: false, status: 500, data: null as unknown, headers: null as Record<string, string> | null };
  for (const headers of candidates) {
    const res = await fetchJson(url, headers);
    if (res.ok) {
      return { ...res, headers };
    }
    lastResult = { ...res, headers };
  }
  return lastResult;
}

function getTodayUkDateKey(): string {
  // 'en-CA' produces exact YYYY-MM-DD in Europe/London (handles GMT & BST automatically)
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/London',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

function formatShortTime(timeStr: string | null | undefined): string {
  if (!timeStr) return '';
  const [hRaw, mRaw] = timeStr.split(':');
  const h = Number(hRaw);
  const m = Number(mRaw);
  if (Number.isNaN(h) || Number.isNaN(m)) return '';
  const period = h >= 12 ? 'PM' : 'AM';
  const hour12 = h % 12 || 12;
  return `${hour12}:${String(m).padStart(2, '0')} ${period}`;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: CORS_HEADERS });
  }

  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed' }, 405);
  }

  try {
    const supabaseUrl = (Deno.env.get('SUPABASE_URL') || '').replace(/\/+$/, '');
    const supabaseApiKey =
      req.headers.get('apikey') || Deno.env.get('SUPABASE_ANON_KEY') || '';
    const vapidPublicKey = (Deno.env.get('VAPID_PUBLIC_KEY') || '').trim();
    const vapidPrivateKey = (Deno.env.get('VAPID_PRIVATE_KEY') || '').trim();
    const vapidSubject = (
      Deno.env.get('VAPID_SUBJECT') || 'mailto:family@ourfamilyhub.app'
    ).trim();

    if (!supabaseUrl) {
      return jsonResponse({ error: 'SUPABASE_URL is not configured.' }, 500);
    }

    const body = await req.json().catch(() => ({}));
    const action = body?.action;

    // =========================================================================
    // 7:00 AM DAILY DIGEST (called by scheduled GitHub Action with CRON_SECRET)
    // =========================================================================
    if (action === 'daily-digest') {
      const expectedCronSecret = (Deno.env.get('CRON_SECRET') || '').trim();
      const providedCronSecret = (req.headers.get('x-cron-secret') || '').trim();

      if (!expectedCronSecret || !providedCronSecret || providedCronSecret !== expectedCronSecret) {
        return jsonResponse({ error: 'Unauthorized cron trigger.' }, 401);
      }

      if (!vapidPublicKey || !vapidPrivateKey) {
        return jsonResponse({ error: 'VAPID secrets not configured.' }, 500);
      }

      const todayKey =
        typeof body?.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(body.date)
          ? body.date
          : getTodayUkDateKey();

      const [eventsRes, remindersRes] = await Promise.all([
        fetchAdminJson(
          `${supabaseUrl}/rest/v1/events?event_date=eq.${encodeURIComponent(
            todayKey
          )}&select=household_id,title,event_time&order=event_time.asc.nullsfirst`
        ),
        fetchAdminJson(
          `${supabaseUrl}/rest/v1/reminders?due_date=eq.${encodeURIComponent(
            todayKey
          )}&is_completed=eq.false&select=household_id,title,is_pinned&order=is_pinned.desc`
        ),
      ]);

      if (!eventsRes.ok || !remindersRes.ok) {
        return jsonResponse(
          {
            error: `Could not query today's schedule (events: ${eventsRes.status}, reminders: ${remindersRes.status}).`,
            eventsDetail: eventsRes.ok ? undefined : eventsRes.data,
            remindersDetail: remindersRes.ok ? undefined : remindersRes.data,
            candidatesTried: getServerAdminHeaderCandidates().length,
          },
          500
        );
      }

      const todayEvents = Array.isArray(eventsRes.data)
        ? (eventsRes.data as Array<{ household_id: string; title: string; event_time?: string | null }>)
        : [];
      const todayReminders = Array.isArray(remindersRes.data)
        ? (remindersRes.data as Array<{ household_id: string; title: string; is_pinned?: boolean }>)
        : [];

      const byHousehold = new Map<
        string,
        { events: typeof todayEvents; reminders: typeof todayReminders }
      >();

      for (const evt of todayEvents) {
        if (!byHousehold.has(evt.household_id)) {
          byHousehold.set(evt.household_id, { events: [], reminders: [] });
        }
        byHousehold.get(evt.household_id)!.events.push(evt);
      }
      for (const rem of todayReminders) {
        if (!byHousehold.has(rem.household_id)) {
          byHousehold.set(rem.household_id, { events: [], reminders: [] });
        }
        byHousehold.get(rem.household_id)!.reminders.push(rem);
      }

      if (byHousehold.size === 0) {
        return jsonResponse({ date: todayKey, householdsNotified: 0, sent: 0 });
      }

      let totalSent = 0;
      let householdsNotified = 0;

      for (const [householdId, items] of byHousehold.entries()) {
        const subsRes = await fetchAdminJson(
          `${supabaseUrl}/rest/v1/push_subscriptions?household_id=eq.${encodeURIComponent(
            householdId
          )}&select=id,endpoint,p256dh,auth`
        );

        const subs =
          subsRes.ok && Array.isArray(subsRes.data)
            ? (subsRes.data as Array<{ id: string; endpoint: string; p256dh: string; auth: string }>)
            : [];

        if (subs.length === 0) continue;

        const totalItems = items.events.length + items.reminders.length;
        let notifTitle = `Today's Family Plan (${totalItems})`;
        const parts: string[] = [];

        if (items.events.length === 1 && items.reminders.length === 0) {
          notifTitle = "Today's Event";
          const t = formatShortTime(items.events[0].event_time);
          parts.push(t ? `${items.events[0].title} at ${t}` : items.events[0].title);
        } else if (items.reminders.length === 1 && items.events.length === 0) {
          notifTitle = 'Reminder Due Today';
          parts.push(items.reminders[0].title);
        } else {
          if (items.events.length > 0) {
            const evtList = items.events
              .slice(0, 3)
              .map((e) => {
                const t = formatShortTime(e.event_time);
                return t ? `${e.title} (${t})` : e.title;
              })
              .join(', ');
            const extra = items.events.length > 3 ? ` +${items.events.length - 3} more` : '';
            parts.push(`Events: ${evtList}${extra}`);
          }
          if (items.reminders.length > 0) {
            const remList = items.reminders
              .slice(0, 3)
              .map((r) => r.title)
              .join(', ');
            const extra = items.reminders.length > 3 ? ` +${items.reminders.length - 3} more` : '';
            parts.push(`Reminders: ${remList}${extra}`);
          }
        }

        const notifBody = parts.join(' • ');
        const expiredIds: string[] = [];

        await Promise.all(
          subs.map(async (sub) => {
            const res = await sendWebPush(
              sub,
              {
                title: notifTitle,
                body: notifBody,
                tag: `family-hub-daily-${todayKey}`,
                url: './',
              },
              vapidPublicKey,
              vapidPrivateKey,
              vapidSubject
            );
            if (res.ok) {
              totalSent++;
            } else if (res.expired) {
              expiredIds.push(sub.id);
            }
          })
        );

        if (expiredIds.length > 0 && subsRes.headers) {
          for (const expiredId of expiredIds) {
            await fetch(
              `${supabaseUrl}/rest/v1/push_subscriptions?id=eq.${encodeURIComponent(expiredId)}`,
              { method: 'DELETE', headers: subsRes.headers }
            ).catch(() => {});
          }
        }

        householdsNotified++;
      }

      return jsonResponse({ date: todayKey, householdsNotified, sent: totalSent });
    }

    // =========================================================================
    // AUTHENTICATED USER ACTIONS (get-public-key, test, notify)
    // =========================================================================
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return jsonResponse({ error: 'Missing Authorization header.' }, 401);
    }

    const userHeaders: Record<string, string> = {
      Authorization: authHeader,
      apikey: supabaseApiKey,
    };

    const userRes = await fetchJson(`${supabaseUrl}/auth/v1/user`, userHeaders);
    const user =
      userRes.ok && typeof userRes.data === 'object'
        ? (userRes.data as Record<string, unknown>)
        : null;
    const userId = typeof user?.id === 'string' ? user.id : null;

    if (!userId) {
      return jsonResponse({ error: 'Unauthorized session. Please sign in again.' }, 401);
    }

    if (action === 'get-public-key') {
      if (!vapidPublicKey || !vapidPrivateKey) {
        return jsonResponse({ configured: false, publicKey: null }, 200);
      }
      return jsonResponse({ configured: true, publicKey: vapidPublicKey }, 200);
    }

    if (!vapidPublicKey || !vapidPrivateKey) {
      return jsonResponse({ sent: 0, error: 'Push VAPID secrets are not configured yet.' }, 200);
    }

    const memberRes = await fetchJson(
      `${supabaseUrl}/rest/v1/household_members?user_id=eq.${encodeURIComponent(
        userId
      )}&select=household_id,display_name&limit=1`,
      userHeaders
    );

    const membership =
      memberRes.ok && Array.isArray(memberRes.data) && memberRes.data.length > 0
        ? (memberRes.data[0] as { household_id?: string; display_name?: string })
        : null;

    if (!membership?.household_id) {
      return jsonResponse({ sent: 0, error: 'Household membership could not be verified.' }, 200);
    }

    const householdId = membership.household_id;
    const meta = (user?.user_metadata as Record<string, unknown> | undefined) || {};
    const fullName = typeof meta.full_name === 'string' ? meta.full_name : '';
    const email = typeof user?.email === 'string' ? user.email : '';
    const senderName =
      membership.display_name?.trim() ||
      fullName.split(' ')[0] ||
      email.split('@')[0] ||
      'Family';

    if (action === 'test') {
      const subsRes = await fetchJson(
        `${supabaseUrl}/rest/v1/push_subscriptions?household_id=eq.${encodeURIComponent(
          householdId
        )}&user_id=eq.${encodeURIComponent(userId)}&select=id,endpoint,p256dh,auth`,
        userHeaders
      );

      if (!subsRes.ok) {
        return jsonResponse(
          {
            sent: 0,
            error: `Could not read push_subscriptions (${subsRes.status}). Make sure add-push-notifications.sql was run.`,
          },
          200
        );
      }

      const subs = Array.isArray(subsRes.data)
        ? (subsRes.data as Array<{ id: string; endpoint: string; p256dh: string; auth: string }>)
        : [];

      if (subs.length === 0) {
        return jsonResponse(
          {
            sent: 0,
            error: 'No saved push subscription found yet. Toggle Notifications Off and back On.',
          },
          200
        );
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
        if (res.ok) {
          sent++;
        } else {
          lastError = `${res.status} ${res.errorText || ''}`.trim();
          if (res.expired) expiredIds.push(sub.id);
        }
      }

      for (const expiredId of expiredIds) {
        await fetch(
          `${supabaseUrl}/rest/v1/push_subscriptions?id=eq.${encodeURIComponent(expiredId)}`,
          { method: 'DELETE', headers: userHeaders }
        ).catch(() => {});
      }

      return jsonResponse({
        sent,
        total: subs.length,
        lastError: sent === 0 ? lastError : undefined,
      });
    }

    if (action === 'notify') {
      const kind = body?.kind;
      const itemTitle = String(body?.title || '').trim().slice(0, 140);
      const detail = String(body?.detail || '').trim().slice(0, 140);

      if (!itemTitle) {
        return jsonResponse({ sent: 0, error: 'Missing notification title.' }, 200);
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

      const targetUrl = `${supabaseUrl}/rest/v1/push_subscriptions?household_id=eq.${encodeURIComponent(
        householdId
      )}&user_id=neq.${encodeURIComponent(userId)}&select=id,endpoint,p256dh,auth`;

      let queryHeaders = userHeaders;
      let subsRes = await fetchJson(targetUrl, userHeaders);
      if (!subsRes.ok || !Array.isArray(subsRes.data) || subsRes.data.length === 0) {
        const adminRes = await fetchAdminJson(targetUrl);
        if (adminRes.ok && Array.isArray(adminRes.data) && adminRes.headers) {
          subsRes = adminRes;
          queryHeaders = adminRes.headers;
        }
      }

      const subs =
        subsRes.ok && Array.isArray(subsRes.data)
          ? (subsRes.data as Array<{ id: string; endpoint: string; p256dh: string; auth: string }>)
          : [];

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

      for (const expiredId of expiredIds) {
        await fetch(
          `${supabaseUrl}/rest/v1/push_subscriptions?id=eq.${encodeURIComponent(expiredId)}`,
          { method: 'DELETE', headers: queryHeaders }
        ).catch(() => {});
      }

      return jsonResponse({ sent, recipients: subs.length });
    }

    return jsonResponse({ sent: 0, error: 'Unknown action.' }, 200);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Push delivery failed.';
    return jsonResponse({ sent: 0, error: message }, 200);
  }
});
