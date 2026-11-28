// ==========================================
// SUPABASE EDGE FUNCTION: r2-memories
// Zero-dependency private Cloudflare R2 presigner with strict
// Supabase JWT + shared household membership verification.
//
// Required Edge Function Secrets (Supabase -> Edge Functions -> Secrets):
//   R2_ACCOUNT_ID
//   R2_ACCESS_KEY_ID
//   R2_SECRET_ACCESS_KEY
//   R2_BUCKET_NAME   (default: family-memories)
// ==========================================

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const UUID_REGEX =
  /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/;

const textEncoder = new TextEncoder();

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...CORS_HEADERS,
      'Content-Type': 'application/json',
    },
  });
}

function toHex(buffer: ArrayBuffer): string {
  return Array.from(new Uint8Array(buffer))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

async function sha256Hex(input: string): Promise<string> {
  const hash = await crypto.subtle.digest('SHA-256', textEncoder.encode(input));
  return toHex(hash);
}

async function hmacSha256(key: ArrayBuffer | Uint8Array, message: string): Promise<ArrayBuffer> {
  const cryptoKey = await crypto.subtle.importKey(
    'raw',
    key,
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  return crypto.subtle.sign('HMAC', cryptoKey, textEncoder.encode(message));
}

/**
 * RFC 3986 strict URI encoding required by AWS SigV4 / Cloudflare R2.
 */
function encodeRfc3986(str: string): string {
  return encodeURIComponent(str).replace(
    /[!'()*]/g,
    (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`
  );
}

function encodeObjectPath(objectKey: string): string {
  return objectKey
    .split('/')
    .map((segment) => encodeRfc3986(segment))
    .join('/');
}

/**
 * Generates an AWS SigV4 presigned URL for private Cloudflare R2 (region: "auto").
 * Signs only the `host` header so Safari/iOS PUT uploads with custom MIME types
 * (HEIC, MOV, etc.) never fail due to header normalization differences.
 */
async function createR2PresignedUrl(params: {
  method: 'GET' | 'PUT' | 'DELETE';
  accountId: string;
  accessKeyId: string;
  secretAccessKey: string;
  bucket: string;
  objectKey: string;
  expiresInSeconds: number;
}): Promise<string> {
  const {
    method,
    accountId,
    accessKeyId,
    secretAccessKey,
    bucket,
    objectKey,
    expiresInSeconds,
  } = params;

  const now = new Date();
  const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, '');
  const dateStamp = amzDate.slice(0, 8);
  const region = 'auto';
  const service = 's3';
  const host = `${accountId}.r2.cloudflarestorage.com`;
  const canonicalUri = `/${encodeRfc3986(bucket)}/${encodeObjectPath(objectKey)}`;
  const credentialScope = `${dateStamp}/${region}/${service}/aws4_request`;

  const queryEntries: [string, string][] = [
    ['X-Amz-Algorithm', 'AWS4-HMAC-SHA256'],
    ['X-Amz-Credential', `${accessKeyId}/${credentialScope}`],
    ['X-Amz-Date', amzDate],
    ['X-Amz-Expires', String(expiresInSeconds)],
    ['X-Amz-SignedHeaders', 'host'],
  ];

  queryEntries.sort(([a], [b]) => a.localeCompare(b));
  const canonicalQueryString = queryEntries
    .map(([k, v]) => `${encodeRfc3986(k)}=${encodeRfc3986(v)}`)
    .join('&');

  const canonicalHeaders = `host:${host}\n`;
  const canonicalRequest = [
    method,
    canonicalUri,
    canonicalQueryString,
    canonicalHeaders,
    'host',
    'UNSIGNED-PAYLOAD',
  ].join('\n');

  const stringToSign = [
    'AWS4-HMAC-SHA256',
    amzDate,
    credentialScope,
    await sha256Hex(canonicalRequest),
  ].join('\n');

  const kDate = await hmacSha256(textEncoder.encode(`AWS4${secretAccessKey}`), dateStamp);
  const kRegion = await hmacSha256(kDate, region);
  const kService = await hmacSha256(kRegion, service);
  const kSigning = await hmacSha256(kService, 'aws4_request');
  const signature = toHex(await hmacSha256(kSigning, stringToSign));

  return `https://${host}${canonicalUri}?${canonicalQueryString}&X-Amz-Signature=${signature}`;
}

function isValidScopedPath(storagePath: string, householdId: string, memoryId: string): boolean {
  if (!storagePath || !UUID_REGEX.test(householdId) || !UUID_REGEX.test(memoryId)) {
    return false;
  }
  if (storagePath.includes('..') || storagePath.startsWith('/')) {
    return false;
  }
  return storagePath.startsWith(`${householdId}/${memoryId}/`);
}

/**
 * Verifies the user's Supabase JWT and confirms membership in the target household
 * using the user's own JWT (respecting RLS, never requiring service_role).
 */
async function verifyHouseholdAccess(
  authHeader: string,
  householdId: string,
  supabaseUrl: string,
  supabaseAnonKey: string
): Promise<{ userId: string } | { error: string; status: number }> {
  if (!UUID_REGEX.test(householdId)) {
    return { error: 'Invalid household ID.', status: 400 };
  }

  const userRes = await fetch(`${supabaseUrl}/auth/v1/user`, {
    headers: {
      Authorization: authHeader,
      apikey: supabaseAnonKey,
    },
  });

  if (!userRes.ok) {
    return { error: 'Unauthorised session. Please sign in again.', status: 401 };
  }

  const userData = await userRes.json();
  const userId = userData?.id;
  if (!userId || !UUID_REGEX.test(userId)) {
    return { error: 'Invalid user session.', status: 401 };
  }

  const memberUrl = `${supabaseUrl}/rest/v1/household_members?household_id=eq.${encodeURIComponent(
    householdId
  )}&user_id=eq.${encodeURIComponent(userId)}&select=id,household_id&limit=1`;

  const memberRes = await fetch(memberUrl, {
    headers: {
      Authorization: authHeader,
      apikey: supabaseAnonKey,
    },
  });

  if (!memberRes.ok) {
    return { error: 'Could not verify household membership.', status: 403 };
  }

  const rows = await memberRes.json();
  if (!Array.isArray(rows) || rows.length === 0) {
    return { error: 'Access denied: not a member of this household.', status: 403 };
  }

  return { userId };
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: CORS_HEADERS });
  }

  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed.' }, 405);
  }

  const supabaseUrl = (Deno.env.get('SUPABASE_URL') || '').replace(/\/+$/, '');
  const supabaseApiKey =
    req.headers.get('apikey') || Deno.env.get('SUPABASE_ANON_KEY') || '';
  const r2AccountId = (Deno.env.get('R2_ACCOUNT_ID') || '').trim();
  const r2AccessKeyId = (Deno.env.get('R2_ACCESS_KEY_ID') || '').trim();
  const r2SecretAccessKey = (Deno.env.get('R2_SECRET_ACCESS_KEY') || '').trim();
  const r2Bucket = (Deno.env.get('R2_BUCKET_NAME') || 'family-memories').trim();

  if (!r2AccountId || !r2AccessKeyId || !r2SecretAccessKey) {
    return jsonResponse(
      {
        error:
          'Cloudflare R2 secrets (R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY) are not configured in Supabase Edge Functions.',
      },
      503
    );
  }

  const authHeader = req.headers.get('Authorization');
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return jsonResponse({ error: 'Missing authentication token.' }, 401);
  }

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return jsonResponse({ error: 'Invalid JSON body.' }, 400);
  }

  const action = String(body.action || '');
  const householdId = String(body.householdId || '');

  const authCheck = await verifyHouseholdAccess(
    authHeader,
    householdId,
    supabaseUrl,
    supabaseApiKey
  );
  if ('error' in authCheck) {
    return jsonResponse({ error: authCheck.error }, authCheck.status);
  }

  // 1. Presign PUT URL for uploading an original file or separate thumbnail
  if (action === 'sign-put') {
    const memoryId = String(body.memoryId || '');
    const storagePath = String(body.storagePath || '');

    if (!isValidScopedPath(storagePath, householdId, memoryId)) {
      return jsonResponse({ error: 'Blocked unsafe storage path.' }, 400);
    }

    const signedUrl = await createR2PresignedUrl({
      method: 'PUT',
      accountId: r2AccountId,
      accessKeyId: r2AccessKeyId,
      secretAccessKey: r2SecretAccessKey,
      bucket: r2Bucket,
      objectKey: storagePath,
      expiresInSeconds: 900, // 15 minutes for large 4K uploads
    });

    return jsonResponse({ signedUrl, expiresIn: 900 });
  }

  // 2. Presign short-lived GET URL for a single verified memory record (original or thumbnail)
  if (action === 'sign-get') {
    const memoryId = String(body.memoryId || '');
    const requestedPath = String(body.storagePath || '');
    const expiresIn = Math.min(Math.max(Number(body.expiresIn) || 60, 30), 300);

    if (!UUID_REGEX.test(memoryId)) {
      return jsonResponse({ error: 'Invalid memory ID.' }, 400);
    }

    // Verify the memory belongs to this household AND the path matches the DB record
    const memUrl = `${supabaseUrl}/rest/v1/memories?id=eq.${encodeURIComponent(
      memoryId
    )}&household_id=eq.${encodeURIComponent(
      householdId
    )}&select=id,storage_path,thumbnail_path&limit=1`;

    const memRes = await fetch(memUrl, {
      headers: {
        Authorization: authHeader,
        apikey: supabaseApiKey,
      },
    });

    if (!memRes.ok) {
      return jsonResponse({ error: 'Could not verify memory record.' }, 403);
    }

    const memRows = await memRes.json();
    const record = Array.isArray(memRows) ? memRows[0] : null;
    if (!record) {
      return jsonResponse({ error: 'Memory not found in your household.' }, 404);
    }

    const verifiedPath =
      requestedPath && requestedPath === record.thumbnail_path
        ? record.thumbnail_path
        : record.storage_path;

    if (!isValidScopedPath(verifiedPath, householdId, memoryId)) {
      return jsonResponse({ error: 'Invalid verified memory path.' }, 400);
    }

    const signedUrl = await createR2PresignedUrl({
      method: 'GET',
      accountId: r2AccountId,
      accessKeyId: r2AccessKeyId,
      secretAccessKey: r2SecretAccessKey,
      bucket: r2Bucket,
      objectKey: verifiedPath,
      expiresInSeconds: expiresIn,
    });

    return jsonResponse({ signedUrl, expiresIn });
  }

  // 3. Batch-presign lightweight grid thumbnail URLs for verified household memories
  if (action === 'sign-get-batch') {
    const rawIds = Array.isArray(body.memoryIds) ? body.memoryIds : [];
    const memoryIds = rawIds
      .map((id) => String(id))
      .filter((id) => UUID_REGEX.test(id))
      .slice(0, 60);

    if (!memoryIds.length) {
      return jsonResponse({ urls: {} });
    }

    const expiresIn = Math.min(Math.max(Number(body.expiresIn) || 300, 60), 600);
    const inClause = `(${memoryIds.join(',')})`;
    const memUrl = `${supabaseUrl}/rest/v1/memories?household_id=eq.${encodeURIComponent(
      householdId
    )}&id=in.${encodeURIComponent(
      inClause
    )}&select=id,storage_path,thumbnail_path,media_type,file_size`;

    const memRes = await fetch(memUrl, {
      headers: {
        Authorization: authHeader,
        apikey: supabaseApiKey,
      },
    });

    if (!memRes.ok) {
      return jsonResponse({ error: 'Could not load memory thumbnails.' }, 403);
    }

    const records = await memRes.json();
    const urls: Record<string, string> = {};

    await Promise.all(
      (Array.isArray(records) ? records : []).map(async (record) => {
        let targetPath: string | null = null;
        if (
          record.thumbnail_path &&
          isValidScopedPath(record.thumbnail_path, householdId, record.id)
        ) {
          targetPath = record.thumbnail_path;
        } else if (
          record.media_type === 'image' &&
          Number(record.file_size || 0) <= 10 * 1024 * 1024 &&
          isValidScopedPath(record.storage_path, householdId, record.id)
        ) {
          targetPath = record.storage_path;
        }

        if (!targetPath) return;

        urls[record.id] = await createR2PresignedUrl({
          method: 'GET',
          accountId: r2AccountId,
          accessKeyId: r2AccessKeyId,
          secretAccessKey: r2SecretAccessKey,
          bucket: r2Bucket,
          objectKey: targetPath,
          expiresInSeconds: expiresIn,
        });
      })
    );

    return jsonResponse({ urls, expiresIn });
  }

  // 4. Permanently purge ONLY memories soft-deleted more than 5 days ago (DB + R2 files)
  if (action === 'purge-expired') {
    const rpcRes = await fetch(`${supabaseUrl}/rest/v1/rpc/purge_expired_memories`, {
      method: 'POST',
      headers: {
        Authorization: authHeader,
        apikey: supabaseApiKey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ target_household_id: householdId }),
    });

    if (!rpcRes.ok) {
      // Gracefully ignore if purge_expired_memories SQL hasn't been run yet
      return jsonResponse({ purgedCount: 0 });
    }

    const expiredRows = await rpcRes.json();
    const list = Array.isArray(expiredRows) ? expiredRows : [];

    for (const row of list) {
      const pathsToRemove = [row.storage_path, row.thumbnail_path].filter(
        (p): p is string => Boolean(p && isValidScopedPath(p, householdId, row.id))
      );

      for (const objectKey of pathsToRemove) {
        try {
          const deleteUrl = await createR2PresignedUrl({
            method: 'DELETE',
            accountId: r2AccountId,
            accessKeyId: r2AccessKeyId,
            secretAccessKey: r2SecretAccessKey,
            bucket: r2Bucket,
            objectKey,
            expiresInSeconds: 60,
          });
          await fetch(deleteUrl, { method: 'DELETE' });
        } catch {
          // Best-effort storage cleanup
        }
      }
    }

    return jsonResponse({ purgedCount: list.length });
  }

  return jsonResponse({ error: 'Unsupported action.' }, 400);
});
