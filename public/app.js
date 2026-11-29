const $ = (s) => document.querySelector(s);
const dayStr = () => new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
const pad = (n) => String(n).padStart(2, '0');
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const TITLES = [
  [1, '白手'], [2, '起步'], [3, '立身'], [4, '站稳'], [5, '有产'],
  [7, '小富'], [9, '殷实'], [12, '富足'], [16, '有余力'], [20, '大发财'],
];
const titleOf = (lv) => (TITLES.filter(([n]) => lv >= n).pop() || TITLES[0])[1];

const LINES = [
  '【系统】这一笔，入账了',
  '【系统】功时入账，本钱又厚一点',
  '【系统】身体撑得住，注意力才守得住',
  '【系统】今天的活，算数',
  '【系统】记下了，往后都是积累',
];
const STAR = (p) => '★'.repeat(Math.min(5, Math.max(1, Math.round(p / 10))));

let state = null;
let combo = 0;
let lastDone = 0;

/* ---------- 音效 ---------- */
let ac = null;
function ding(kind = 'ok') {
  if (window.__mute) return;
  try {
    ac = ac || new (window.AudioContext || window.webkitAudioContext)();
    const t = ac.currentTime;
    const tones = kind === 'big' ? [880, 1320, 1760] : kind === 'open' ? [520, 780] : [1046, 1568];
    tones.forEach((f, i) => {
      const o = ac.createOscillator();
      const g = ac.createGain();
      o.type = 'sine';
      o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, t + i * 0.08);
      g.gain.exponentialRampToValueAtTime(0.06, t + i * 0.08 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + i * 0.08 + 0.35);
      o.connect(g).connect(ac.destination);
      o.start(t + i * 0.08);
      o.stop(t + i * 0.08 + 0.4);
    });
  } catch {}
}

/* ---------- 接口 ---------- */
async function api(path, opts = {}) {
  const res = await fetch(path, { credentials: 'same-origin', ...opts });
  if (res.status === 401) { showLogin(); throw new Error('未登录'); }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || '出错了');
  return data;
}
const post = (p, body) => api(p, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body || {}) });
let busy = false;
const emsg = (e) => (/fetch|network|ERR_/i.test(String((e && e.message) || '')) ? '网络不通，再试一次' : String((e && e.message) || '出错了'));

function toast(msg) {
  const el = $('#toast');
  el.textContent = msg;
  el.hidden = false;
  clearTimeout(el._t);
  el._t = setTimeout(() => (el.hidden = true), 2400);
}
function showLogin() { $('#login').hidden = false; $('#app').hidden = true; }

async function load() {
  state = await api(`/api/state?day=${dayStr()}`);
  $('#login').hidden = true;
  $('#app').hidden = false;
  render();
}

/* ---------- 渲染 ---------- */
function render() {
  if (!state) return;
  const lv = state.level.level;
  $('#rank').textContent = titleOf(lv);
  if ($('#lvNum')) $('#lvNum').textContent = lv;
  if ($('#xpNum')) $('#xpNum').textContent = state.level.pct;
  if ($('#avail')) $('#avail').textContent = state.available;
  $('#hTotal').textContent = state.total;
  $('#xpFill').style.width = `${state.level.pct}%`;
  $('#xpHint').textContent = `晋升 LV.${lv + 1} 还需 ${state.level.toNext} 功时`;
  $('#mToday').textContent = `${state.doneToday}`;
  $('#mCombo').textContent = combo;
  $('#mStreak').textContent = state.streak;

  const max = Math.max(1, ...Object.values(state.cats));
  $('#chips').innerHTML = Object.entries(state.cats).map(([k, v]) => `
    <div class="chip glass">
      <span class="k">${k}</span><b>${v}</b>
      <i class="cb"><em style="width:${Math.round((v / max) * 100)}%"></em></i>
    </div>`).join('');

  renderNow();
  renderChest();
  renderFeed();
  renderVault();
}

function renderNow() {
  const box = $('#nowTitle');
  const actions = $('#nowActions');
  const t = state.tasks.find((x) => x.id === state.active);

  if (!t) {
    $('#nowLabel').textContent = '系统';
    box.textContent = '今日已清空';
    $('#nowMeta').textContent = '该做的都做了。开了宝箱，明天再来。';
    $('#nowGain').textContent = '';
    $('#nowBar').parentElement.hidden = true;
    const chestReady = !!(state.chest && state.chest.ready > 0);
    actions.innerHTML = `<button class="sysbtn" data-chest ${chestReady ? '' : 'disabled'}>开宝箱</button><button class="ghost" data-dlg-task>再立一件</button>`;
    actions.querySelector('[data-chest]').onclick = openChest;
    actions.querySelector('[data-dlg-task]').onclick = () => $('#taskDlg').showModal();
    return;
  }

  $('#nowLabel').textContent = '系统发布';
  box.textContent = t.title;
  $('#nowGain').textContent = `+${t.points} 功时`;
  const bar = $('#nowBar');
  const need = t.minutes * 60;
  const elapsed = t.minutes > 0 ? execElapsed(t) : null;
  const running = elapsed !== null;
  bar.parentElement.hidden = !running;
  if (running) bar.style.width = `${Math.min(100, (elapsed / need) * 100)}%`;

  if (running) {
    const ready = elapsed >= need;
    $('#nowMeta').textContent = `${t.cat} · ${STAR(t.points)} · 执行中 ${clock(elapsed)}`;
    actions.innerHTML = `<button class="sysbtn live" id="runBtn" ${ready ? '' : 'disabled'}>${ready ? '交付' : `交付 · 还差 ${clock(need - elapsed)}`}</button>
      <button class="ghost" id="skipBtn">换一条 −10</button>`;
    actions.querySelector('#runBtn').onclick = () => finish(t, execElapsed(t) || 0);
  } else if (t.minutes > 0) {
    $('#nowMeta').textContent = `${t.cat} · ${STAR(t.points)} · 限时 ${t.minutes} 分`;
    actions.innerHTML = `<button class="sysbtn" id="startBtn">开始执行</button>
      <button class="ghost" id="skipBtn">换一条 −10</button>`;
    actions.querySelector('#startBtn').onclick = () => startExec(t);
  } else {
    $('#nowMeta').textContent = `${t.cat} · ${STAR(t.points)} · 即刻`;
    actions.innerHTML = `<button class="sysbtn" id="doneBtn">交付</button>
      <button class="ghost" id="skipBtn">换一条 −10</button>`;
    actions.querySelector('#doneBtn').onclick = () => finish(t, 0);
  }
  actions.querySelector('#skipBtn').onclick = skip;
}

function renderChest() {
  const c = state.chest || { ready: 0, doneAll: 0 };
  const btn = $('#chestBtn');
  $('#chestCount').textContent = c.ready > 0 ? ` ×${c.ready}` : '';
  btn.disabled = c.ready <= 0;
  $('#chestHint').textContent = c.ready > 0
    ? '有宝箱可开，点了才知道给多少'
    : `再干 ${10 - (c.doneAll % 10)} 件事，攒出一个宝箱`;
  btn.onclick = openChest;
}

function renderFeed() {
  const rows = state.logs.slice(0, 8).map((l) => `
    <div class="feed-row">
      <span class="t">${clockOf(l.created_at)}</span>
      <span class="m">+${l.gained} 功时 · ${esc(l.title)} · ${l.cat}</span>
    </div>`).join('');
  $('#feed').innerHTML = rows || '<p class="hint">还没有记录，从上面那件事开始。</p>';
}
const clockOf = (ts) => {
  const d = new Date((ts + 8 * 3600) * 1000);
  return `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`;
};

function renderVault() {
  $('#poolHint').textContent = `可用 ${state.available} 功时${state.spent ? `　已兑现 ${state.spent}` : ''}`;
  $('#rewards').innerHTML = state.rewards.map((r) => `
    <div class="reward glass ${r.redeemed_at ? 'redeemed' : ''}">
      <div class="rt">${esc(r.title)}</div>
      <div class="rc">${r.cost} 功时</div>
      ${r.redeemed_at ? '<button class="ghost tiny" disabled>已兑现</button>'
        : `<button class="sysbtn tiny" data-redeem="${r.id}" ${state.available < r.cost ? 'disabled' : ''}>兑现</button>`}
    </div>`).join('');
  $('#rewards').querySelectorAll('[data-redeem]').forEach((b) => {
    b.onclick = async () => {
      if (busy) return; busy = true; b.disabled = true;
      try {
        ding('big');
        const r = await post(`/api/rewards/${b.dataset.redeem}/redeem`);
        state = r.state; render(); toast('兑换成功，去享用');
      } catch (e) { b.disabled = false; toast(emsg(e)); }
      finally { busy = false; }
    };
  });
}

/* ---------- 执行：宿主在现实里干活，这里只记开始时刻 ---------- */
const clock = (s) => `${pad(Math.floor(s / 60))}:${pad(s % 60)}`;
const START_KEY = 'dfc_started';
function startExec(t) {
  if (execElapsed(t) !== null) return;
  ding('open');
  try { localStorage.setItem(START_KEY, JSON.stringify({ id: t.id, day: dayStr(), at: Date.now() })); } catch {}
  renderNow();
}
function execElapsed(t) {
  try {
    const s = JSON.parse(localStorage.getItem(START_KEY) || 'null');
    if (!s || s.day !== dayStr() || s.id !== t.id) return null;
    return Math.max(0, Math.floor((Date.now() - s.at) / 1000));
  } catch { return null; }
}
function clearStart() { try { localStorage.removeItem(START_KEY); } catch {} }
setInterval(() => {
  if (!state || !Array.isArray(state.tasks)) return;
  const t = state.tasks.find((x) => x.id === state.active);
  if (!t || t.minutes <= 0) return;
  const elapsed = execElapsed(t);
  if (elapsed === null) return;
  const need = t.minutes * 60;
  const ready = elapsed >= need;
  $('#nowMeta').textContent = `${t.cat} · ${STAR(t.points)} · 执行中 ${clock(elapsed)}`;
  const btn = $('#runBtn');
  if (btn) {
    btn.disabled = !ready;
    btn.textContent = ready ? '交付' : `交付 · 还差 ${clock(need - elapsed)}`;
  }
  const bar = $('#nowBar');
  if (bar) bar.style.width = `${Math.min(100, (elapsed / need) * 100)}%`;
}, 1000);

/* ---------- 完成 ---------- */
async function finish(t, secs) {
  if (busy) return; busy = true;
  try {
    const r = await post('/api/logs', { task_id: t.id, secs, day: dayStr() });
    clearStart();
    const before = state.level.level;
    state = r.state;
    combo = Date.now() - lastDone < 6 * 3600 * 1000 ? combo + 1 : 1;
    lastDone = Date.now();
    render();
    finishScene(t.title, r.gained, r.cat, before);
  } catch (e) { renderNow(); toast(emsg(e)); }
  finally { busy = false; }
}

function finishScene(name, gain, cat, beforeLevel) {
  $('#clearLine').textContent = LINES[Math.floor(Math.random() * LINES.length)];
  $('#clearName').textContent = name;
  $('#clearCat').textContent = `${cat} +${gain}`;
  const comb = $('#clearCombo');
  comb.hidden = combo < 2;
  comb.textContent = `连击 ×${combo}`;
  $('#clearXpFill').style.transition = 'none';
  $('#clearXpFill').style.width = '0%';
  $('#clear').hidden = false;
  ding('big');

  const el = $('#clearGain');
  let n = 0;
  clearInterval(el._t);
  el.textContent = '+0';
  el._t = setInterval(() => {
    n += Math.max(1, Math.ceil(gain / 12));
    if (n >= gain) { n = gain; clearInterval(el._t); }
    el.textContent = `+${n}`;
  }, 45);

  requestAnimationFrame(() => {
    $('#clearXpFill').style.transition = 'width .9s ease-out';
    $('#clearXpFill').style.width = `${state.level.pct}%`;
  });

  if (state.level.level > beforeLevel) {
    setTimeout(() => { toast(`升到 LV.${state.level.level} · ${titleOf(state.level.level)}`); ding('big'); }, 800);
  }
}

/* ---------- 换一条 ---------- */
async function skip() {
  if (busy) return; busy = true;
  try {
    const r = await post('/api/skip', { day: dayStr() });
    clearStart();
    state = r.state;
    render();
    toast('换了一条，扣 10 功时');
  } catch (e) { toast(emsg(e)); }
  finally { busy = false; }
}

/* ---------- 宝箱 ---------- */
async function openChest() {
  if (busy) return; busy = true;
  try {
    ding('open');
    const r = await post('/api/chest');
    state = r.state;
    render();
    ding('big');
    toast(`开出 ${r.gain} 功时`);
    finishScene('系统赏赐', r.gain, '财库', state.level.level);
  } catch (e) { toast(emsg(e)); }
  finally { busy = false; }
}

/* ---------- 登录 ---------- */
$('#loginForm').onsubmit = async (e) => {
  e.preventDefault();
  $('#loginErr').textContent = '';
  try {
    const res = await fetch('/api/login', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ password: $('#pw').value }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || '口令不对');
    $('#pw').value = '';
    $('#login').hidden = true;
    await load();
    ding('open');
  } catch (err) { $('#loginErr').textContent = emsg(err); }
};
$('#logout').onclick = async () => {
  await fetch('/api/logout', { method: 'POST' });
  state = null; combo = 0; showLogin();
};

/* ---------- 宝库 / 立任务 ---------- */
$('#vaultBtn').onclick = () => { renderVault(); $('#vaultDlg').showModal(); };
document.querySelectorAll('[data-dlg]').forEach((b) => { b.onclick = () => $('#' + b.dataset.dlg)?.showModal?.(); });

$('#taskDlg').addEventListener('close', async () => {
  const dlg = $('#taskDlg');
  const rv = dlg.returnValue;
  dlg.returnValue = '';
  if (rv !== 'ok') return;
  if (busy) return; busy = true;
  const f = $('#taskForm');
  try {
    const r = await post('/api/tasks', {
      title: (f.elements.title.value || '').trim(),
      cat: f.elements.cat.value,
      points: Number(f.elements.points.value),
      minutes: Number(f.elements.minutes.value),
    });
    state = r.state; render(); ding('open'); toast('新任务已派发'); f.reset();
  } catch (e) { toast(emsg(e)); }
  finally { busy = false; }
});

/* 弹窗：关闭按钮、点背景收起（手机没有 ESC） */
$('#vaultClose').onclick = () => $('#vaultDlg').close();
$('#taskCancel').onclick = () => $('#taskDlg').close('cancel');
[$('#taskDlg'), $('#vaultDlg')].forEach((d) => {
  d.addEventListener('click', (e) => {
    if (e.target !== d) return;
    const r = d.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) d.close();
  });
});

$('#addReward').onclick = async () => {
  if (busy) return; busy = true; $('#addReward').disabled = true;
  const f = $('#rewardForm');
  try {
    const r = await post('/api/rewards', {
      title: (f.elements.title.value || '').trim(),
      cost: Number(f.elements.cost.value),
    });
    state = r.state; render(); toast('奖励已入库'); f.reset();
  } catch (e) { toast(emsg(e)); }
  finally { busy = false; $('#addReward').disabled = false; }
};

$('#clearOk').onclick = () => { $('#clear').hidden = true; };

/* ---------- 开机 ---------- */
const BOOT = [
  '> 正在连接大发财系统 ...',
  '> 绑定宿主：你',
  '> 载入属性：体魄 · 心性 · 学识 · 财库',
  '> 规则：一次只派一件事，做完才算',
  '> 就绪。叮！',
];
let bi = 0;
const bootLog = $('#bootLog');
function typeLine() {
  if (bi >= BOOT.length) { $('#bootBtn').hidden = false; ding('open'); return; }
  const line = BOOT[bi++];
  let i = 0;
  const t = setInterval(() => {
    bootLog.textContent += line.slice(i, i + 1);
    i++;
    if (i >= line.length) { clearInterval(t); bootLog.textContent += '\n'; setTimeout(typeLine, 200); }
  }, 24);
}
$('#bootBtn').onclick = async () => {
  $('#boot').classList.add('hide');
  ding('big');
  setTimeout(() => { $('#boot').style.display = 'none'; }, 500);
  try { await load(); } catch { showLogin(); }
};
setTimeout(typeLine, 300);

/* ---------- 空间层：粒子与漂浮数值 ---------- */
(function dust() {
  const cv = document.querySelector('#dust');
  if (!cv) return;
  const ctx = cv.getContext('2d');
  let w = 0, h = 0, dots = [];
  const resize = () => {
    w = cv.width = innerWidth * devicePixelRatio;
    h = cv.height = innerHeight * devicePixelRatio;
    cv.style.width = innerWidth + 'px';
    cv.style.height = innerHeight + 'px';
    dots = Array.from({ length: 46 }, () => ({
      x: Math.random() * w,
      y: Math.random() * h,
      r: (Math.random() * 1.6 + 0.4) * devicePixelRatio,
      vy: -(Math.random() * 0.28 + 0.06) * devicePixelRatio,
      vx: (Math.random() - 0.5) * 0.12 * devicePixelRatio,
      a: Math.random() * 0.5 + 0.15,
      gold: Math.random() > 0.78,
    }));
  };
  resize();
  addEventListener('resize', resize);
  const tick = () => {
    ctx.clearRect(0, 0, w, h);
    for (const d of dots) {
      d.x += d.vx; d.y += d.vy;
      if (d.y < -10) { d.y = h + 10; d.x = Math.random() * w; }
      ctx.beginPath();
      ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
      ctx.fillStyle = d.gold ? `rgba(120,220,255,${d.a})` : `rgba(53,230,213,${d.a})`;
      ctx.fill();
    }
    requestAnimationFrame(tick);
  };
  tick();
})();

(function floats() {
  const nums = () => {
    if (state && state.tasks.length) {
      const t = state.tasks[Math.floor(Math.random() * state.tasks.length)];
      return (Math.random() > 0.6 ? '+' : '') + t.points;
    }
    return String(Math.floor(Math.random() * 40) + 5);
  };
  const spawn = () => {
    const el = document.createElement('div');
    el.className = 'float' + (Math.random() > 0.65 ? ' g' : '');
    el.textContent = nums();
    el.style.left = Math.random() * 88 + 4 + 'vw';
    el.style.top = Math.random() * 46 + 40 + 'vh';
    el.style.animationDuration = (10 + Math.random() * 6) + 's';
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 17000);
  };
  for (let i = 0; i < 4; i++) setTimeout(spawn, i * 700);
  setInterval(spawn, 3200);
})();
