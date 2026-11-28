// 大发财系统 — Cloudflare Worker + D1 + R2
// 单用户：密码登录，会话用 HMAC 签名 Cookie。

const COOKIE = 'dfc';
const TTL = 60 * 60 * 24 * 90;
const CATS = ['体魄', '心性', '学识', '财库'];

const json = (data, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  });
const bad = (msg, status = 400) => json({ error: msg }, status);

const b64 = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf)));
const unb64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

async function hmac(secret, msg) {
  const key = await crypto.subtle.importKey(
    'raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']
  );
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(msg));
  return b64(sig);
}

const secretOf = (env) => env.APP_SECRET || 'dafacai-fixed-secret-v1';

async function issue(env) {
  const ts = Math.floor(Date.now() / 1000);
  return `${ts}.${await hmac(secretOf(env), String(ts))}`;
}

async function valid(env, value) {
  if (!value) return false;
  const [ts, sig] = value.split('.');
  if (!ts || !sig) return false;
  if (Math.floor(Date.now() / 1000) - Number(ts) > TTL) return false;
  const want = await hmac(secretOf(env), ts);
  if (want.length !== sig.length) return false;
  let diff = 0;
  for (let i = 0; i < want.length; i++) diff |= want.charCodeAt(i) ^ sig.charCodeAt(i);
  return diff === 0;
}

function cookieOf(req) {
  const raw = req.headers.get('cookie') || '';
  for (const part of raw.split(';')) {
    const [k, ...v] = part.trim().split('=');
    if (k === COOKIE) return v.join('=');
  }
  return '';
}

async function authed(req, env) {
  return valid(env, cookieOf(req));
}

const today = (day) => (typeof day === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(day) ? day : null);

function levelOf(total) {
  const level = Math.floor(total / 100) + 1;
  const floor = 100 * (level - 1);
  const next = 100 * level;
  return { level, floor, next, toNext: Math.max(0, next - total), pct: Math.round(((total - floor) / (next - floor)) * 100) };
}

const dayMinus = (day, n) => new Date(Date.parse(day + 'T00:00:00Z') - n * 86400000).toISOString().slice(0, 10);

// 系统/AI 派活的规则：今天没做过、两天内没重复、往最久没练的属性倾斜
async function pickTask(env, day, excludeId = null) {
  const tasks = (await env.DB.prepare('SELECT id,title,cat,points,minutes FROM tasks WHERE active=1').all()).results;
  const logs = (await env.DB.prepare('SELECT task_id, cat, day FROM logs WHERE day>=?').bind(dayMinus(day, 6)).all()).results;
  const doneToday = new Set(logs.filter((l) => l.day === day).map((l) => l.task_id));
  const recent = new Set(logs.filter((l) => l.day >= dayMinus(day, 2)).map((l) => l.task_id));
  const load = {};
  for (const l of logs) load[l.cat] = (load[l.cat] || 0) + 1;

  let cands = tasks.filter((t) => !doneToday.has(t.id) && !recent.has(t.id) && t.id !== excludeId);
  if (!cands.length) cands = tasks.filter((t) => !doneToday.has(t.id) && t.id !== excludeId);
  if (!cands.length) cands = tasks.filter((t) => !doneToday.has(t.id));
  cands.sort((a, b) => (load[a.cat] || 0) - (load[b.cat] || 0) || b.points - a.points || a.id - b.id);
  return cands[0] || null;
}

async function setActive(env, taskId, by = 'system') {
  await env.DB.prepare('INSERT INTO active_task (id,task_id,set_at,set_by) VALUES (1,?,?,?) ON CONFLICT(id) DO UPDATE SET task_id=excluded.task_id, set_at=excluded.set_at, set_by=excluded.set_by')
    .bind(taskId, Math.floor(Date.now() / 1000), by).run();
}

async function currentActive(env, day) {
  const row = await env.DB.prepare('SELECT task_id FROM active_task WHERE id=1').first();
  const done = await env.DB.prepare('SELECT 1 AS x FROM logs WHERE task_id=? AND day=?').bind(row?.task_id || -1, day).first();
  if (row?.task_id && !done) {
    const t = await env.DB.prepare('SELECT id FROM tasks WHERE id=? AND active=1').bind(row.task_id).first();
    if (t) return row.task_id;
  }
  const picked = await pickTask(env, day);
  if (!picked) return null;
  await setActive(env, picked.id);
  return picked.id;
}

async function buildState(env, day) {
  const d = today(day) || new Date(Date.now() + 8 * 3600 * 1000).toISOString().slice(0, 10);

  const [tasksRes, todayRes, sumsRes, spentRes, rewardsRes, daysRes, recentRes, chestsRes, doneAllRes] = await Promise.all([
    env.DB.prepare('SELECT id,title,cat,points,minutes,note,active,sort FROM tasks WHERE active=1 ORDER BY sort,id').all(),
    env.DB.prepare('SELECT id, task_id, title, cat, gained, secs, photo, created_at FROM logs WHERE day=? ORDER BY id DESC').bind(d).all(),
    env.DB.prepare('SELECT cat, SUM(gained) AS total, COUNT(*) AS times FROM logs GROUP BY cat').all(),
    env.DB.prepare('SELECT COALESCE(SUM(cost),0) AS spent FROM rewards WHERE redeemed_at IS NOT NULL').all(),
    env.DB.prepare('SELECT id,title,cost,redeemed_at FROM rewards ORDER BY redeemed_at IS NOT NULL, cost, id').all(),
    env.DB.prepare('SELECT DISTINCT day FROM logs ORDER BY day DESC LIMIT 400').all(),
    env.DB.prepare('SELECT day, SUM(gained) AS total, COUNT(*) AS times FROM logs GROUP BY day ORDER BY day DESC LIMIT 14').all(),
    env.DB.prepare('SELECT COUNT(*) AS n FROM chests').all(),
    env.DB.prepare('SELECT COUNT(*) AS n FROM logs WHERE task_id>0').all(),
  ]);

  const cats = {};
  for (const c of CATS) cats[c] = 0;
  let total = 0;
  for (const row of sumsRes.results) {
    cats[row.cat] = row.total;
    total += row.total;
  }
  const spent = spentRes.results[0]?.spent || 0;

  // 连续天数：从今天（或昨天）往前数
  const days = daysRes.results.map((r) => r.day);
  let streak = 0;
  if (days.length) {
    const shifted = (n) => new Date(Date.now() + 8 * 3600 * 1000 - n * 86400000).toISOString().slice(0, 10);
    let start = days[0] === shifted(0) ? 0 : days[0] === shifted(1) ? 1 : null;
    if (start !== null) {
      const set = new Set(days);
      for (let i = start; i < 400; i++) {
        if (!set.has(shifted(i))) break;
        streak++;
      }
    }
  }

  const done = new Map();
  for (const log of todayRes.results) if (!done.has(log.task_id)) done.set(log.task_id, log);

  const activeId = await currentActive(env, d);

  return {
    day: d,
    active: activeId,
    level: levelOf(total),
    total,
    spent,
    available: total - spent,
    streak,
    cats,
    tasks: tasksRes.results.map((t) => ({ ...t, done: done.get(t.id) || null })),
    logs: todayRes.results,
    rewards: rewardsRes.results,
    recent: recentRes.results,
    doneToday: done.size,
    chest: {
      opened: chestsRes.results[0]?.n || 0,
      doneAll: doneAllRes.results[0]?.n || 0,
      ready: Math.max(0, Math.floor((doneAllRes.results[0]?.n || 0) / 10) - (chestsRes.results[0]?.n || 0)),
    },
  };
}

async function createLog(req, env, by) {
  const body = await readBody(req);
  const d = today(body.day) || new Date(Date.now() + 8 * 3600 * 1000).toISOString().slice(0, 10);
  const task = await env.DB.prepare('SELECT * FROM tasks WHERE id=? AND active=1').bind(Number(body.task_id)).first();
  if (!task) return bad('任务不存在', 404);
  const secs = Math.max(0, Math.min(24 * 3600, Number(body.secs) || 0));
  if (task.minutes > 0 && secs < task.minutes * 60) return bad(`计时没跑满，需 ${task.minutes} 分钟`, 400);
  const dup = await env.DB.prepare('SELECT id FROM logs WHERE task_id=? AND day=?').bind(task.id, d).first();
  if (dup) return bad('这件事今天已经交付过了', 409);
  const now = Math.floor(Date.now() / 1000);
  const res = await env.DB.prepare(
    'INSERT INTO logs (task_id,day,title,cat,gained,secs,photo,created_at) VALUES (?,?,?,?,?,?,?,?)'
  ).bind(task.id, d, task.title, task.cat, task.points, secs, body.photo || null, now).run();
  await env.DB.prepare('DELETE FROM active_task WHERE id=1').run();
  return json({ ok: true, id: res.meta.last_row_id, gained: task.points, cat: task.cat, by, state: await buildState(env, d) });
}

async function addTask(req, env) {
  const b = await readBody(req);
  const title = String(b.title || '').trim().slice(0, 40);
  const cat = CATS.includes(b.cat) ? b.cat : null;
  if (!title || !cat) return bad('标题和属性都要填');
  const points = Math.max(1, Math.min(500, Number(b.points) || 10));
  const minutes = Math.max(0, Math.min(600, Number(b.minutes) || 0));
  const sort = (await env.DB.prepare('SELECT COALESCE(MAX(sort),0) AS m FROM tasks').first()).m + 1;
  await env.DB.prepare('INSERT INTO tasks (title,cat,points,minutes,note,active,sort,created_at) VALUES (?,?,?,?,?,?,?,?)')
    .bind(title, cat, points, minutes, String(b.note || '').slice(0, 60), 1, sort, Math.floor(Date.now() / 1000)).run();
  return json({ ok: true, state: await buildState(env) });
}

async function readBody(req) {
  try {
    return await req.json();
  } catch {
    return {};
  }
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    const path = url.pathname;

    if (!path.startsWith('/api/')) return env.ASSETS.fetch(req);

    if (path === '/api/login') {
      if (req.method !== 'POST') return bad('方法不允许', 405);
      const { password } = await readBody(req);
      const key = env.APP_PASSWORD || '';
      if (!key) return bad('服务端未配置 APP_PASSWORD', 500);
      if (typeof password !== 'string' || password.length !== key.length) return bad('口令不对', 401);
      let diff = 0;
      for (let i = 0; i < key.length; i++) diff |= password.charCodeAt(i) ^ key.charCodeAt(i);
      if (diff !== 0) return bad('口令不对', 401);
      return new Response(JSON.stringify({ ok: true }), {
        headers: {
          'content-type': 'application/json; charset=utf-8',
          'set-cookie': `${COOKIE}=${await issue(env)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${TTL}`,
        },
      });
    }

    if (path === '/api/logout') {
      return new Response(JSON.stringify({ ok: true }), {
        headers: {
          'content-type': 'application/json; charset=utf-8',
          'set-cookie': `${COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`,
        },
      });
    }

    if (path.startsWith('/api/v1/')) {
      const tok = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
      if (!env.API_TOKEN || tok !== env.API_TOKEN) return bad('token 不对', 401);
      /* ---- AI 侧接口 ---- */
      if (path === '/api/v1/state' && req.method === 'GET') {
        return json(await buildState(env, url.searchParams.get('day')));
      }
      if (path === '/api/v1/tasks' && req.method === 'GET') {
        const st = await buildState(env, url.searchParams.get('day'));
        return json({ day: st.day, active: st.active, tasks: st.tasks });
      }
      if (path === '/api/v1/active' && req.method === 'POST') {
        const b = await readBody(req);
        const id = Number(b.task_id);
        const t = await env.DB.prepare('SELECT id FROM tasks WHERE id=? AND active=1').bind(id).first();
        if (!t) return bad('没有这个任务', 404);
        await setActive(env, id, String(b.by || 'ai').slice(0, 20));
        return json({ ok: true, active: id, state: await buildState(env) });
      }
      if (path === '/api/v1/logs' && req.method === 'POST') {
        return await createLog(req, env, 'ai');
      }
      if (path === '/api/v1/tasks' && req.method === 'POST') {
        return await addTask(req, env);
      }
      if (path === '/api/v1/logs' && req.method === 'GET') {
        const st = await buildState(env, url.searchParams.get('day'));
        return json({ logs: st.logs, today: st.day });
      }
      return bad('没有这个接口', 404);
    }

    if (!(await authed(req, env))) return bad('未登录', 401);

    if (path === '/api/state' && req.method === 'GET') {
      return json(await buildState(env, url.searchParams.get('day')));
    }

    if (path === '/api/logs' && req.method === 'POST') {
      return await createLog(req, env, 'host');
    }

    if (path.match(/^\/api\/logs\/\d+$/) && req.method === 'DELETE') {
      const id = Number(path.split('/').pop());
      await env.DB.prepare('DELETE FROM logs WHERE id=?').bind(id).run();
      return json({ ok: true, state: await buildState(env, today(url.searchParams.get('day')) || undefined) });
    }

    if (path === '/api/photo' && req.method === 'POST') {
      const form = await req.formData();
      const file = form.get('file');
      if (!file || typeof file === 'string') return bad('没有图片');
      if (file.size > 5 * 1024 * 1024) return bad('图片太大，5MB 以内', 413);
      const ext = (file.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '') || 'jpg';
      const key = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
      await env.IMAGES.put(key, await file.arrayBuffer(), { httpMetadata: { contentType: file.type || 'image/jpeg' } });
      return json({ ok: true, key });
    }

    if (path.startsWith('/api/photo/') && req.method === 'GET') {
      const key = decodeURIComponent(path.slice('/api/photo/'.length));
      const obj = await env.IMAGES.get(key);
      if (!obj) return bad('没有这张图', 404);
      return new Response(obj.body, {
        headers: { 'content-type': obj.httpMetadata?.contentType || 'image/jpeg', 'cache-control': 'private, max-age=86400' },
      });
    }

    if (path === '/api/skip' && req.method === 'POST') {
      const st = await buildState(env);
      if (st.available < 10) return bad('功时不够，换不了');
      const now = Math.floor(Date.now() / 1000);
      await env.DB.prepare('INSERT INTO rewards (title,cost,redeemed_at,created_at) VALUES (?,?,?,?)')
        .bind('换一条任务', 10, now, now).run();
      const next = await pickTask(env, st.day, st.active);
      if (next) await setActive(env, next.id, 'host');
      return json({ ok: true, state: await buildState(env, st.day) });
    }

    if (path === '/api/chest' && req.method === 'POST') {
      const opened = (await env.DB.prepare('SELECT COUNT(*) AS n FROM chests').first()).n;
      const doneAll = (await env.DB.prepare('SELECT COUNT(*) AS n FROM logs WHERE task_id>0').first()).n;
      const ready = Math.floor(doneAll / 10) - opened;
      if (ready <= 0) return bad('宝箱还没攒够，干满十件再来');
      const gain = [20, 30, 50, 80][Math.floor(Math.random() * 4)];
      const now = Math.floor(Date.now() / 1000);
      await env.DB.prepare('INSERT INTO chests (gain,opened_at) VALUES (?,?)').bind(gain, now).run();
      await env.DB.prepare('INSERT INTO logs (task_id,day,title,cat,gained,secs,photo,created_at) VALUES (?,?,?,?,?,?,?,?)')
        .bind(0, (new Date(Date.now() + 8 * 3600 * 1000)).toISOString().slice(0, 10), '系统赏赐', '财库', gain, 0, null, now).run();
      return json({ ok: true, gain, state: await buildState(env) });
    }

    if (path === '/api/tasks' && req.method === 'POST') {
      return await addTask(req, env);
    }

    if (path.match(/^\/api\/tasks\/\d+\/archive$/) && req.method === 'POST') {
      const id = Number(path.split('/')[3]);
      await env.DB.prepare('UPDATE tasks SET active=0 WHERE id=?').bind(id).run();
      return json({ ok: true, state: await buildState(env) });
    }

    if (path === '/api/rewards' && req.method === 'POST') {
      const b = await readBody(req);
      const title = String(b.title || '').trim().slice(0, 40);
      const cost = Math.max(1, Math.min(100000, Number(b.cost) || 0));
      if (!title || !cost) return bad('奖励和分数都要填');
      await env.DB.prepare('INSERT INTO rewards (title,cost,redeemed_at,created_at) VALUES (?,?,NULL,?)')
        .bind(title, cost, Math.floor(Date.now() / 1000)).run();
      return json({ ok: true, state: await buildState(env) });
    }

    if (path.match(/^\/api\/rewards\/\d+\/redeem$/) && req.method === 'POST') {
      const id = Number(path.split('/')[3]);
      const state = await buildState(env);
      const reward = state.rewards.find((r) => r.id === id);
      if (!reward) return bad('奖励不存在', 404);
      if (reward.redeemed_at) return bad('已经兑现过了', 409);
      if (state.available < reward.cost) return bad(`还差 ${reward.cost - state.available} 功时`, 400);
      await env.DB.prepare('UPDATE rewards SET redeemed_at=? WHERE id=?').bind(Math.floor(Date.now() / 1000), id).run();
      return json({ ok: true, state: await buildState(env) });
    }

    if (path.match(/^\/api\/rewards\/\d+$/) && req.method === 'DELETE') {
      const id = Number(path.split('/').pop());
      await env.DB.prepare('DELETE FROM rewards WHERE id=? AND redeemed_at IS NULL').bind(id).run();
      return json({ ok: true, state: await buildState(env) });
    }

    return bad('没有这个接口', 404);
  },
};
