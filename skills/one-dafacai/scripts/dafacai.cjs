#!/usr/bin/env node
// 大发财 · 宿主系统完整 AI CLI（零依赖，直接调用线上或本地 Worker API）
'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');

function readConfigFile(filename) {
  const full = path.join(os.homedir(), '.config', 'dafacai', filename);
  return fs.existsSync(full) ? fs.readFileSync(full, 'utf8').trim() : '';
}

const base = (
  process.env.DAFACAI_BASE_URL ||
  readConfigFile('base_url') ||
  'https://dafacai.wupengbo.pages.dev'
)
  .trim()
  .replace(/\/$/, '');

const token = (process.env.DAFACAI_API_TOKEN || readConfigFile('token')).trim();

function requireToken() {
  if (!token) {
    console.error(
      JSON.stringify(
        {
          error: '缺少 API Token：请设置 DAFACAI_API_TOKEN 或写入 ~/.config/dafacai/token（在 App「我的 → AI 与 API 接入」复制）'
        },
        null,
        2
      )
    );
    process.exit(1);
  }
}

async function callJson(method, endpoint, body, { auth = true } = {}) {
  if (auth) requireToken();
  const headers = {};
  if (auth) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const res = await fetch(base + endpoint, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined
  });
  const text = await res.text();
  try {
    return JSON.parse(text);
  } catch {
    return { status: res.status, raw: text };
  }
}

async function uploadMediaFile(filePath) {
  requireToken();
  const abs = path.resolve(filePath);
  if (!fs.existsSync(abs)) {
    throw new Error(`找不到动图文件：${abs}`);
  }
  const buf = fs.readFileSync(abs);
  const ext = path.extname(abs).toLowerCase();
  const mime =
    ext === '.webp' ? 'image/webp' : ext === '.gif' ? 'image/gif' : 'application/octet-stream';
  const res = await fetch(`${base}/api/media`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': mime
    },
    body: buf
  });
  const text = await res.text();
  let parsed;
  try {
    parsed = JSON.parse(text);
  } catch {
    parsed = { status: res.status, raw: text };
  }
  if (!res.ok) {
    throw new Error(parsed.error || `上传失败 (${res.status})`);
  }
  return parsed;
}

function parseBool(v) {
  if (v === true || v === 'true' || v === '1' || v === 'yes') return true;
  if (v === false || v === 'false' || v === '0' || v === 'no') return false;
  return undefined;
}

function parseArgs(argv) {
  const flags = {};
  const positional = [];
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (a.startsWith('--')) {
      const key = a.slice(2);
      const next = argv[i + 1];
      if (next === undefined || next.startsWith('--')) {
        flags[key] = true;
      } else {
        flags[key] = next;
        i += 1;
      }
    } else {
      positional.push(a);
    }
  }
  return { flags, positional };
}

function buildTaskPayload(flags) {
  const payload = {};
  if (flags.title !== undefined) payload.title = String(flags.title);
  if (flags.desc !== undefined) payload.desc = String(flags.desc);
  if (flags.minutes !== undefined) payload.minutes = Number(flags.minutes);
  if (flags.rate !== undefined) payload.ratePerMin = Number(flags.rate);
  if (flags.ratePerMin !== undefined) payload.ratePerMin = Number(flags.ratePerMin);
  if (flags.start !== undefined) payload.startTime = String(flags.start);
  if (flags.end !== undefined) payload.endTime = String(flags.end);
  if (flags.weekdays !== undefined) {
    payload.weekdays = String(flags.weekdays)
      .split(',')
      .map((x) => Number(x.trim()))
      .filter((n) => Number.isFinite(n));
  }
  if (flags.interval !== undefined) payload.minIntervalMinutes = Number(flags.interval);
  if (flags['skip-lunch'] !== undefined) payload.skipLunchBreak = parseBool(flags['skip-lunch']);
  if (flags.media !== undefined) payload.mediaUrl = String(flags.media);
  if (flags['clear-media']) payload.media = null;
  if (flags.pin !== undefined) payload.pinned = parseBool(flags.pin);
  if (flags.public !== undefined) payload.isPublic = parseBool(flags.public);
  if (flags.jump !== undefined) payload.jumpNow = parseBool(flags.jump);
  return payload;
}

const cmd = process.argv[2];
const { flags, positional } = parseArgs(process.argv.slice(3));

(async () => {
  let out;
  switch (cmd) {
    case 'summary':
      out = await callJson('GET', `/api/summary${flags.limit ? `?limit=${encodeURIComponent(flags.limit)}` : ''}`);
      break;
    case 'state':
      out = await callJson('GET', '/api/state');
      break;
    case 'tasks':
      out = await callJson('GET', '/api/tasks');
      break;
    case 'task-add': {
      const payload = buildTaskPayload(flags);
      if (flags['media-file']) {
        const uploaded = await uploadMediaFile(String(flags['media-file']));
        payload.media = { url: uploaded.url, kind: uploaded.kind || 'image' };
      }
      out = await callJson('POST', '/api/tasks', payload);
      break;
    }
    case 'task-edit': {
      const id = Number(positional[0]);
      if (!Number.isFinite(id)) throw new Error('请提供任务 id：task-edit <id> ...');
      const payload = buildTaskPayload(flags);
      if (flags['media-file']) {
        const uploaded = await uploadMediaFile(String(flags['media-file']));
        payload.media = { url: uploaded.url, kind: uploaded.kind || 'image' };
      }
      out = await callJson('PATCH', `/api/tasks/${id}`, payload);
      break;
    }
    case 'task-del': {
      const id = Number(positional[0]);
      if (!Number.isFinite(id)) throw new Error('请提供任务 id：task-del <id>');
      out = await callJson('DELETE', `/api/tasks/${id}`);
      break;
    }
    case 'jump': {
      const id = Number(positional[0]);
      if (!Number.isFinite(id)) throw new Error('请提供任务 id：jump <id>');
      out = await callJson('POST', `/api/tasks/${id}/jump`, {});
      break;
    }
    case 'cancel-jump':
      out = await callJson('POST', '/api/tasks/cancel-jump', {});
      break;
    case 'complete': {
      const id = Number(positional[0]);
      if (!Number.isFinite(id)) throw new Error('请提供任务 id：complete <id>');
      out = await callJson('POST', `/api/tasks/${id}/complete`, {
        autoNext: flags['no-next'] ? false : true
      });
      break;
    }
    case 'reroll':
      out = await callJson('POST', '/api/tasks/reroll', {});
      break;
    case 'pin': {
      const id = Number(positional[0]);
      if (!Number.isFinite(id)) throw new Error('请提供任务 id：pin <id> [true|false]');
      const pinned = parseBool(positional[1]);
      out = await callJson('POST', `/api/tasks/${id}/pin`, pinned !== undefined ? { pinned } : {});
      break;
    }
    case 'public': {
      const id = Number(positional[0]);
      if (!Number.isFinite(id)) throw new Error('请提供任务 id：public <id> [true|false]');
      const isPublic = parseBool(positional[1]);
      out = await callJson('POST', `/api/tasks/${id}/public`, isPublic !== undefined ? { isPublic } : {});
      break;
    }
    case 'public-tasks':
      out = await callJson('GET', '/api/public-tasks', undefined, { auth: Boolean(token) });
      break;
    case 'import-public': {
      const pid = positional[0];
      if (!pid) throw new Error('请提供 publicId：import-public <publicId>');
      out = await callJson('POST', `/api/public-tasks/${encodeURIComponent(pid)}/import`, {});
      break;
    }
    case 'media-spec':
      out = await callJson('GET', '/api/media/spec', undefined, { auth: false });
      break;
    case 'upload-media': {
      const filePath = positional[0] || flags.file;
      if (!filePath) throw new Error('请提供本地动图路径：upload-media <file.webp|file.gif>');
      out = await uploadMediaFile(String(filePath));
      break;
    }
    case 'ledger': {
      const q = new URLSearchParams();
      if (flags.period) q.set('period', String(flags.period));
      if (flags.limit) q.set('limit', String(flags.limit));
      const qs = q.toString();
      out = await callJson('GET', `/api/ledger${qs ? `?${qs}` : ''}`);
      break;
    }
    case 'ledger-add':
      out = await callJson('POST', '/api/ledger', {
        title: flags.title,
        amount: Number(flags.amount),
        ...(flags.at ? { at: String(flags.at) } : {})
      });
      break;
    case 'ledger-del': {
      const id = Number(positional[0]);
      if (!Number.isFinite(id)) throw new Error('请提供账目 id：ledger-del <id>');
      out = await callJson('DELETE', `/api/ledger/${id}`);
      break;
    }
    case 'mistakes':
      out = await callJson('GET', '/api/mistakes');
      break;
    case 'mistake-add':
      out = await callJson('POST', '/api/mistakes', {
        title: flags.title,
        cost: Number(flags.cost)
      });
      break;
    case 'mistake-edit': {
      const id = Number(positional[0]);
      if (!Number.isFinite(id)) throw new Error('请提供违纪项 id：mistake-edit <id> ...');
      const body = {};
      if (flags.title !== undefined) body.title = String(flags.title);
      if (flags.cost !== undefined) body.cost = Number(flags.cost);
      out = await callJson('PATCH', `/api/mistakes/${id}`, body);
      break;
    }
    case 'mistake-del': {
      const id = Number(positional[0]);
      if (!Number.isFinite(id)) throw new Error('请提供违纪项 id：mistake-del <id>');
      out = await callJson('DELETE', `/api/mistakes/${id}`);
      break;
    }
    case 'mistake-trigger': {
      const target = positional[0];
      if (!target) throw new Error('请提供违纪项 id 或名称：mistake-trigger <id|title>');
      const body = /^\d+$/.test(target) ? { id: Number(target) } : { title: target };
      out = await callJson('POST', '/api/mistakes/trigger', body);
      break;
    }
    case 'mistake-undo': {
      const target = positional[0];
      if (!target) throw new Error('请提供违纪项 id 或名称：mistake-undo <id|title>');
      const body = /^\d+$/.test(target) ? { id: Number(target) } : { title: target };
      out = await callJson('POST', '/api/mistakes/undo', body);
      break;
    }
    case 'profile': {
      const body = {};
      if (flags.name !== undefined) body.name = String(flags.name);
      if (flags.theme !== undefined) body.themeMode = String(flags.theme);
      if (flags.style !== undefined) body.style = String(flags.style);
      if (flags.spirit !== undefined) body.spirit = flags.spirit === 'none' ? null : String(flags.spirit);
      if (flags.sound !== undefined) body.soundEnabled = parseBool(flags.sound);
      if (flags['sound-theme'] !== undefined) body.soundTheme = String(flags['sound-theme']);
      out = await callJson('PATCH', '/api/profile', body);
      break;
    }
    default:
      out = {
        usage:
          'summary | state | tasks | task-add | task-edit <id> | task-del <id> | jump <id> | cancel-jump | complete <id> | reroll | pin <id> | public <id> | public-tasks | import-public <publicId> | media-spec | upload-media <file> | ledger | ledger-add | ledger-del <id> | mistakes | mistake-add | mistake-edit <id> | mistake-del <id> | mistake-trigger <id|title> | mistake-undo <id|title> | profile'
      };
  }
  console.log(JSON.stringify(out, null, 2));
})().catch((err) => {
  console.error(JSON.stringify({ error: err instanceof Error ? err.message : String(err) }, null, 2));
  process.exit(1);
});
