const COOKIE = 'dfc_sid';
const SESSION_DAYS = 365;
const ITER = 60000;

const enc = new TextEncoder();

function hex(buf) {
  return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
}

function unhex(s) {
  const out = new Uint8Array(s.length / 2);
  for (let i = 0; i < out.length; i++) out[i] = parseInt(s.substr(i * 2, 2), 16);
  return out;
}

async function derive(pw, saltHex) {
  const key = await crypto.subtle.importKey('raw', enc.encode(pw), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt: unhex(saltHex), iterations: ITER, hash: 'SHA-256' }, key, 256);
  return hex(bits);
}

function randHex(bytes) {
  const b = new Uint8Array(bytes);
  crypto.getRandomValues(b);
  return hex(b);
}

function json(body, status = 200, headers = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...headers }
  });
}

function cookieOf(req) {
  const raw = req.headers.get('cookie') || '';
  const m = raw.match(new RegExp('(?:^|; )' + COOKIE + '=([^;]+)'));
  return m ? m[1] : null;
}

async function currentUser(req, env) {
  const token = cookieOf(req);
  if (!token) return null;
  const row = await env.DB.prepare('SELECT s.user_id, s.expires_at, u.username FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token = ?')
    .bind(token).first();
  if (!row) return null;
  if (row.expires_at < Date.now()) {
    await env.DB.prepare('DELETE FROM sessions WHERE token = ?').bind(token).run();
    return null;
  }
  return { id: row.user_id, username: row.username };
}

function setCookie(maxAge) {
  return `${COOKIE}=TOKENVALUE; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${maxAge}`;
}

async function handleAuth(req, env, url) {
  const action = url.pathname.replace('/api/auth/', '');

  if (action === 'me' && req.method === 'GET') {
    const u = await currentUser(req, env);
    return json({ ok: true, user: u });
  }

  if (req.method !== 'POST') return json({ ok: false, error: 'method_not_allowed' }, 405);
  let body = {};
  try { body = await req.json(); } catch (e) { return json({ ok: false, error: 'bad_json' }, 400); }

  const username = String(body.username || '').trim();
  const password = String(body.password || '');

  if (action === 'register') {
    if (username.length < 2 || username.length > 20) return json({ ok: false, error: '账号需 2-20 个字符' }, 400);
    if (password.length < 4 || password.length > 64) return json({ ok: false, error: '密码需 4-64 个字符' }, 400);

    const exist = await env.DB.prepare('SELECT id FROM users WHERE username = ?').bind(username).first();
    if (exist) return json({ ok: false, error: '该账号已存在' }, 409);

    const salt = randHex(16);
    const hash = await derive(password, salt);
    const id = 'u_' + randHex(8);
    await env.DB.prepare('INSERT INTO users (id, username, pass_hash, salt, created_at) VALUES (?, ?, ?, ?, ?)')
      .bind(id, username, hash, salt, Date.now()).run();

    const token = randHex(32);
    const expires = Date.now() + SESSION_DAYS * 864e5;
    await env.DB.prepare('INSERT INTO sessions (token, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)')
      .bind(token, id, expires, Date.now()).run();

    return json({ ok: true, user: { id, username } }, 200, {
      'set-cookie': setCookie(SESSION_DAYS * 86400).replace('TOKENVALUE', token)
    });
  }

  if (action === 'login') {
    const row = await env.DB.prepare('SELECT id, username, pass_hash, salt FROM users WHERE username = ?').bind(username).first();
    if (!row) return json({ ok: false, error: '账号或密码错误' }, 401);
    const hash = await derive(password, row.salt);
    if (hash !== row.pass_hash) return json({ ok: false, error: '账号或密码错误' }, 401);

    const token = randHex(32);
    const expires = Date.now() + SESSION_DAYS * 864e5;
    await env.DB.prepare('INSERT INTO sessions (token, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)')
      .bind(token, row.id, expires, Date.now()).run();

    return json({ ok: true, user: { id: row.id, username: row.username } }, 200, {
      'set-cookie': setCookie(SESSION_DAYS * 86400).replace('TOKENVALUE', token)
    });
  }

  if (action === 'logout') {
    const token = cookieOf(req);
    if (token) await env.DB.prepare('DELETE FROM sessions WHERE token = ?').bind(token).run();
    return json({ ok: true }, 200, { 'set-cookie': `${COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0` });
  }

  return json({ ok: false, error: 'not_found' }, 404);
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url);

    if (url.pathname.startsWith('/api/auth/')) return handleAuth(req, env, url);

    const isEntry = url.pathname === '/' || url.pathname === '/index.html';
    if (isEntry && req.method === 'GET') {
      const user = await currentUser(req, env);
      if (!user) return Response.redirect(url.origin + '/login/', 302);
    }

    return env.ASSETS.fetch(req);
  }
};
