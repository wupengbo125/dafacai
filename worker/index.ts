import { MAX_MEDIA_BYTES, MEDIA_ERRORS, MEDIA_SPEC, normalizeMediaMime } from '../lib/assets';
import { createD1AccountStore, type AccountStore, type D1Database } from './account-store';
import {
  b64ToBytes,
  createAccountCommands,
  type CommandResult
} from './account-commands';

interface Fetcher {
  fetch(request: Request): Promise<Response>;
}

interface R2ObjectBodyLike {
  body: ReadableStream | null;
  size: number;
  httpMetadata?: { contentType?: string };
  httpEtag?: string;
}

interface R2BucketLike {
  get(
    key: string,
    options?: { range?: { offset?: number; length?: number } }
  ): Promise<R2ObjectBodyLike | null>;
  put(
    key: string,
    value: ReadableStream | ArrayBuffer | ArrayBufferView | string | null,
    options?: { httpMetadata?: { contentType?: string } }
  ): Promise<unknown>;
}

export interface Env {
  DB: D1Database;
  ASSETS: Fetcher;
  // Preview-only: read-only fallback for unchanged large assets not re-uploaded.
  PROD_ASSETS?: Fetcher;
  MEDIA_BUCKET?: R2BucketLike;
}

const CORS_HEADERS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Authorization, Content-Type, X-Host-Token'
};

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      ...CORS_HEADERS
    }
  });
}

function fromResult(result: CommandResult): Response {
  return json(result.body, result.status);
}

function readToken(request: Request): string {
  const auth = request.headers.get('Authorization') || '';
  if (auth.slice(0, 7).toLowerCase() === 'bearer ') {
    const bearer = auth.slice(7).trim();
    if (bearer) return bearer;
  }
  return (request.headers.get('X-Host-Token') || '').trim();
}

async function readJsonBody(request: Request): Promise<Record<string, unknown> | null> {
  try {
    const data = await request.json();
    if (!data || typeof data !== 'object' || Array.isArray(data)) return null;
    return data as Record<string, unknown>;
  } catch {
    return null;
  }
}

function parseLimit(raw: string | null, fallback: number, max: number): number {
  const n = Number.parseInt(raw || '', 10);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(1, n));
}

type ExtractedMediaPayload =
  | { ok: true; bytes: Uint8Array; declaredMime: string }
  | { ok: false; status: number; error: string };

async function extractMediaUploadPayload(request: Request): Promise<ExtractedMediaPayload> {
  const rawType = normalizeMediaMime(request.headers.get('Content-Type'));

  if (rawType === 'multipart/form-data') {
    let form: FormData;
    try {
      form = await request.formData();
    } catch {
      return { ok: false, status: 400, error: '无法解析 multipart/form-data' };
    }
    const fileEntry = form.get('file') ?? form.get('media');
    if (!fileEntry || typeof fileEntry === 'string') {
      return { ok: false, status: 400, error: MEDIA_ERRORS.missingMultipartFile };
    }
    return {
      ok: true,
      bytes: new Uint8Array(await fileEntry.arrayBuffer()),
      declaredMime: fileEntry.type || ''
    };
  }

  if (rawType === 'application/json') {
    const body = await readJsonBody(request);
    if (!body) {
      return { ok: false, status: 400, error: 'JSON 请求体无效' };
    }
    let b64 = typeof body.base64 === 'string' ? body.base64.trim() : '';
    let declaredMime = typeof body.contentType === 'string' ? body.contentType : '';
    if (typeof body.dataUrl === 'string' && body.dataUrl.trim()) {
      const m = body.dataUrl.trim().match(/^data:([^;,]+);base64,(.+)$/i);
      if (!m) {
        return { ok: false, status: 400, error: MEDIA_ERRORS.invalidDataUrl };
      }
      declaredMime = m[1];
      b64 = m[2].trim();
    }
    if (!b64) {
      return { ok: false, status: 400, error: '请提供 base64 或 dataUrl 字段' };
    }
    try {
      return { ok: true, bytes: b64ToBytes(b64.replace(/\s+/g, '')), declaredMime };
    } catch {
      return { ok: false, status: 400, error: 'base64 解码失败' };
    }
  }

  const lenHeader = Number(request.headers.get('Content-Length') || '0');
  if (lenHeader > MAX_MEDIA_BYTES) {
    return { ok: false, status: 413, error: MEDIA_ERRORS.tooLarge };
  }
  return {
    ok: true,
    bytes: new Uint8Array(await request.arrayBuffer()),
    declaredMime: rawType
  };
}

async function serveMedia(
  request: Request,
  bucket: R2BucketLike | undefined,
  key: string
): Promise<Response> {
  if (!bucket) {
    return new Response('Not Found', { status: 404, headers: CORS_HEADERS });
  }
  const rangeHeader = request.headers.get('Range');
  if (rangeHeader) {
    const m = rangeHeader.match(/^bytes=(\d+)-(\d*)$/);
    if (m) {
      const start = Number(m[1]);
      const end = m[2] ? Number(m[2]) : undefined;
      const length = end !== undefined && end >= start ? end - start + 1 : undefined;
      const obj = await bucket.get(key, {
        range: length !== undefined ? { offset: start, length } : { offset: start }
      });
      if (!obj || !obj.body) {
        return new Response('Not Found', { status: 404, headers: CORS_HEADERS });
      }
      const actualEnd = end !== undefined ? Math.min(end, obj.size - 1) : obj.size - 1;
      return new Response(obj.body, {
        status: 206,
        headers: {
          'Content-Type': obj.httpMetadata?.contentType || 'application/octet-stream',
          'Content-Range': `bytes ${start}-${actualEnd}/${obj.size}`,
          'Accept-Ranges': 'bytes',
          'Cache-Control': 'public, max-age=31536000, immutable',
          ...CORS_HEADERS
        }
      });
    }
  }
  const obj = await bucket.get(key);
  if (!obj || !obj.body) {
    return new Response('Not Found', { status: 404, headers: CORS_HEADERS });
  }
  return new Response(obj.body, {
    status: 200,
    headers: {
      'Content-Type': obj.httpMetadata?.contentType || 'application/octet-stream',
      'Accept-Ranges': 'bytes',
      'Cache-Control': 'public, max-age=31536000, immutable',
      ...CORS_HEADERS
    }
  });
}

export async function handleApiRequest(
  request: Request,
  store: AccountStore,
  mediaBucket?: R2BucketLike
): Promise<Response> {
  if (request.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: CORS_HEADERS });
  }

  const url = new URL(request.url);
  const path = url.pathname;
  const method = request.method;
  const token = readToken(request);
  const commands = createAccountCommands(store);

  try {
    await store.ensureReady();

    // Auth
    if (path === '/api/auth/register' && method === 'POST') {
      return fromResult(await commands.registerAccount(await readJsonBody(request)));
    }
    if (path === '/api/auth/login' && method === 'POST') {
      return fromResult(await commands.loginAccount(await readJsonBody(request)));
    }
    if (path === '/api/auth/bind' && method === 'POST') {
      return fromResult(await commands.bindCredentials(token, await readJsonBody(request)));
    }
    if (path === '/api/auth/reset-token' && method === 'POST') {
      return fromResult(await commands.resetToken(token));
    }
    if (path === '/api/auth/delete-account' && method === 'POST') {
      return fromResult(await commands.deleteAccount(token, await readJsonBody(request)));
    }

    // State & summary
    if (path === '/api/state' && method === 'GET') {
      return fromResult(await commands.getState(token));
    }
    if (path === '/api/state' && method === 'PUT') {
      return fromResult(await commands.putState(token, await readJsonBody(request)));
    }
    if (path === '/api/summary' && method === 'GET') {
      return fromResult(
        await commands.getSummary(token, parseLimit(url.searchParams.get('limit'), 10, 50))
      );
    }

    // Media
    if (path === '/api/media/spec' && method === 'GET') {
      return json({ ok: true, spec: MEDIA_SPEC });
    }
    if (path === '/api/media' && method === 'POST') {
      const payload = await extractMediaUploadPayload(request);
      if (!payload.ok) {
        return json({ error: payload.error, spec: MEDIA_SPEC }, payload.status);
      }
      return fromResult(await commands.uploadMedia(token, mediaBucket, payload));
    }
    const mediaMatch = path.match(/^\/api\/media\/([A-Za-z0-9._-]+)$/);
    if (mediaMatch && method === 'GET') {
      return serveMedia(request, mediaBucket, mediaMatch[1]);
    }

    // Ledger
    if (path === '/api/ledger' && method === 'GET') {
      return fromResult(
        await commands.listLedger(
          token,
          url.searchParams.get('period') || 'all',
          parseLimit(url.searchParams.get('limit'), 20, 200)
        )
      );
    }
    if (path === '/api/ledger' && method === 'POST') {
      return fromResult(await commands.addLedger(token, await readJsonBody(request)));
    }
    const ledgerDeleteMatch = path.match(/^\/api\/ledger\/(\d+)$/);
    if (ledgerDeleteMatch && method === 'DELETE') {
      return fromResult(await commands.deleteLedger(token, Number(ledgerDeleteMatch[1])));
    }

    // Mistakes
    if (path === '/api/mistakes/trigger' && method === 'POST') {
      return fromResult(await commands.triggerMistakeCommand(token, await readJsonBody(request)));
    }
    if (path === '/api/mistakes/undo' && method === 'POST') {
      return fromResult(await commands.undoMistakeCommand(token, await readJsonBody(request)));
    }
    if (path === '/api/mistakes' && method === 'GET') {
      return fromResult(await commands.listMistakes(token));
    }
    if (path === '/api/mistakes' && method === 'POST') {
      return fromResult(await commands.createMistake(token, await readJsonBody(request)));
    }
    const mistakeIdMatch = path.match(/^\/api\/mistakes\/(\d+)$/);
    if (mistakeIdMatch) {
      const targetId = Number(mistakeIdMatch[1]);
      if (method === 'DELETE') {
        return fromResult(await commands.removeMistake(token, targetId));
      }
      if (method === 'PUT' || method === 'PATCH') {
        return fromResult(await commands.updateMistake(token, targetId, await readJsonBody(request)));
      }
    }

    // Tasks & public tasks
    if (path === '/api/public-tasks' && method === 'GET') {
      return fromResult(await commands.listPublicTasks(token));
    }
    const publicImportMatch = path.match(/^\/api\/public-tasks\/([A-Za-z0-9._-]+)\/import$/);
    if (publicImportMatch && method === 'POST') {
      return fromResult(await commands.importPublicTaskCommand(token, publicImportMatch[1]));
    }
    if (path === '/api/tasks' && method === 'GET') {
      return fromResult(await commands.listTasks(token));
    }
    if (path === '/api/tasks' && method === 'POST') {
      return fromResult(await commands.createTask(token, await readJsonBody(request)));
    }
    if (path === '/api/tasks/cancel-jump' && method === 'POST') {
      return fromResult(await commands.cancelTaskJump(token));
    }
    if (path === '/api/tasks/reroll' && method === 'POST') {
      return fromResult(await commands.rerollTask(token));
    }
    const taskActionMatch = path.match(/^\/api\/tasks\/(\d+)\/(jump|complete|pin|public)$/);
    if (taskActionMatch && method === 'POST') {
      const targetId = Number(taskActionMatch[1]);
      const action = taskActionMatch[2];
      if (action === 'jump') return fromResult(await commands.jumpTask(token, targetId));
      if (action === 'complete') {
        return fromResult(await commands.completeTask(token, targetId, await readJsonBody(request)));
      }
      if (action === 'public') {
        return fromResult(await commands.setTaskPublic(token, targetId, await readJsonBody(request)));
      }
    }
    const taskIdMatch = path.match(/^\/api\/tasks\/(\d+)$/);
    if (taskIdMatch) {
      const targetId = Number(taskIdMatch[1]);
      if (method === 'DELETE') {
        return fromResult(await commands.removeTask(token, targetId));
      }
      if (method === 'PUT' || method === 'PATCH') {
        return fromResult(await commands.updateTask(token, targetId, await readJsonBody(request)));
      }
    }

    // Profile
    if (path === '/api/profile' && (method === 'PATCH' || method === 'PUT')) {
      return fromResult(await commands.updateProfile(token, await readJsonBody(request)));
    }

    return json({ error: 'Not Found' }, 404);
  } catch (err) {
    return json({ error: err instanceof Error ? err.message : '服务器内部错误' }, 500);
  }
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    if (!url.pathname.startsWith('/api/')) {
      const assetRes = await env.ASSETS.fetch(request);
      if (assetRes.status === 404 && env.PROD_ASSETS && /\.[a-z0-9]+$/i.test(url.pathname)) {
        return env.PROD_ASSETS.fetch(request);
      }
      return assetRes;
    }
    return handleApiRequest(request, createD1AccountStore(env.DB), env.MEDIA_BUCKET);
  }
};
