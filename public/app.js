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
const timers = {};

/* ---------- 音效 ---------- */
let ac = null;
function ding(kind = 'ok') {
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

  $('#rank').textContent = `LV.${lv} · ${titleOf(lv)}`;
  $('#hTotal').textContent = state.total;
  $('#xpFill').style.width = `${state.level.pct}%`;
  $('#xpHint').textContent = `晋升 LV.${lv + 1} 还需 ${state.level.toNext} 功时`;
  $('#mToday').textContent = `${state.doneToday}/${state.taskCount}`;
  $('#mCombo').textContent = combo;
  $('#mStreak').textContent = state.streak;

  const max = Math.max(1, ...Object.values(state.cats));
  $('#attrs').innerHTML = Object.entries(state.cats).map(([k, v]) => `
    <div class="attr glass">
      <div class="k">${k}</div>
      <div class="v">${v}</div>
      <div class="bar"><i style="width:${Math.round((v / max) * 100)}%"></i></div>
    </div>`).join('');

  $('#tasks').innerHTML = state.tasks.map((t, i) => questCard(t, i)).join('');
  bindQuests();

  $('#poolHint').textContent = `可用 ${state.available} 功时${state.spent ? `　已兑现 ${state.spent}` : ''}`;
  $('#rewards').innerHTML = state.rewards.map((r) => `
    <div class="reward glass ${r.redeemed_at ? 'redeemed' : ''}">
      <div class="rt">${esc(r.title)}</div>
      <div class="rc">${r.cost} 功时</div>
      ${r.redeemed_at
        ? '<button class="ghost tiny" disabled>已兑现</button>'
        : `<button class="sysbtn tiny" data-redeem="${r.id}" ${state.available < r.cost ? 'disabled' : ''}>兑现</button>`}
    </div>`).join('');
  $('#rewards').querySelectorAll('[data-redeem]').forEach((b) => {
    b.onclick = async () => {
      try {
        ding('big');
        const r = await api(`/api/rewards/${b.dataset.redeem}/redeem`, { method: 'POST' });
        state = r.state; render(); toast('兑换成功，去享用');
      } catch (e) { toast(e.message); }
    };
  });

  const last7 = [...state.recent].slice(0, 7).reverse();
  const top = Math.max(1, ...last7.map((d) => d.total));
  $('#recent').innerHTML = last7.length
    ? last7.map((d) => `<div title="${d.total}"><i style="height:${Math.round((d.total / top) * 100)}%"></i><span>${d.day.slice(5)}</span></div>`).join('')
    : '<p class="hint">暂无记录</p>';

  $('#todayLogs').hidden = !state.logs.length;
  $('#logs').innerHTML = state.logs.map((l) => `
    <div class="quest done">
      <div class="q-no">✓</div>
      <div class="q-main">
        <div class="q-title">${esc(l.title)}</div>
        <div class="q-meta">${l.cat}${l.secs ? ` · ${Math.round(l.secs / 60)} 分钟` : ''}</div>
      </div>
      <span class="q-gain">+${l.gained}</span>
      <button class="ghost tiny" data-undo="${l.id}">撤销</button>
    </div>`).join('');
  $('#logs').querySelectorAll('[data-undo]').forEach((b) => {
    b.onclick = async () => {
      try {
        const r = await api(`/api/logs/${b.dataset.undo}?day=${dayStr()}`, { method: 'DELETE' });
        state = r.state; render(); toast('已撤销');
      } catch (e) { toast(e.message); }
    };
  });
}

function questCard(t, i) {
  const running = timers[t.id];
  let action;
  if (t.done) action = `<span class="q-gain">已收 +${t.done.gained}</span>`;
  else if (t.minutes > 0) {
    action = running
      ? `<button class="live" data-finish="${t.id}" ${running.secs < t.minutes * 60 ? 'disabled' : ''}>${clock(running.secs)}</button>`
      : `<button class="sysbtn tiny" data-start="${t.id}">开始 ${t.minutes} 分</button>`;
  } else {
    action = `<button class="sysbtn tiny" data-finish="${t.id}">收下</button>`;
  }
  return `
    <div class="quest glass ${t.done ? 'done' : ''}">
      <div class="q-no">${String(i + 1).padStart(2, '0')}</div>
      <div class="q-main">
        <div class="q-title">${esc(t.title)}</div>
        <div class="q-meta">${t.cat} · ${STAR(t.points)}${t.minutes ? ` · 限时 ${t.minutes} 分` : ' · 即刻'}</div>
      </div>
      <span class="q-gain">+${t.points}<small>功时</small></span>
      ${action}
    </div>`;
}

const clock = (s) => `${pad(Math.floor(s / 60))}:${pad(s % 60)}`;

function bindQuests() {
  $('#tasks').querySelectorAll('[data-start]').forEach((b) => {
    b.onclick = () => {
      const id = Number(b.dataset.start);
      const task = state.tasks.find((t) => t.id === id);
      ding('open');
      timers[id] = { secs: 0, need: task.minutes * 60 };
      timers[id].timer = setInterval(() => {
        timers[id].secs++;
        const el = document.querySelector(`[data-finish="${id}"]`);
        if (el) {
          el.textContent = clock(timers[id].secs);
          if (timers[id].secs >= timers[id].need) el.disabled = false;
        }
      }, 1000);
      render();
    };
  });

  $('#tasks').querySelectorAll('[data-finish]').forEach((b) => {
    b.onclick = async () => {
      const id = Number(b.dataset.finish);
      const secs = timers[id]?.secs || 0;
      if (timers[id]) { clearInterval(timers[id].timer); delete timers[id]; }
      try {
        const r = await api('/api/logs', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ task_id: id, secs, day: dayStr() }),
        });
        const before = state.level.level;
        state = r.state;
        combo = Date.now() - lastDone < 6 * 3600 * 1000 ? combo + 1 : 1;
        lastDone = Date.now();
        render();
        finishScene(r, before);
      } catch (e) { render(); toast(e.message); }
    };
  });
}

/* ---------- 结算 ---------- */
function finishScene(r, beforeLevel) {
  const log = state.logs.find((l) => l.id === r.id);
  $('#clearLine').textContent = LINES[Math.floor(Math.random() * LINES.length)];
  $('#clearName').textContent = log ? log.title : '';
  $('#clearCat').textContent = `${r.cat} +${r.gained}`;
  const comb = $('#clearCombo');
  comb.hidden = combo < 2;
  comb.textContent = `连击 ×${combo}`;
  $('#clearXpFill').style.transition = 'none';
  $('#clearXpFill').style.width = '0%';
  $('#clear').hidden = false;
  ding('big');

  const el = $('#clearGain');
  const target = r.gained;
  let n = 0;
  clearInterval(el._t);
  el.textContent = '+0';
  el._t = setInterval(() => {
    n += Math.max(1, Math.ceil(target / 12));
    if (n >= target) { n = target; clearInterval(el._t); }
    el.textContent = `+${n}`;
  }, 45);

  requestAnimationFrame(() => {
    $('#clearXpFill').style.transition = 'width .9s ease-out';
    $('#clearXpFill').style.width = `${state.level.pct}%`;
  });

  if (state.level.level > beforeLevel) {
    setTimeout(() => { toast(`晋升 LV.${state.level.level} · ${titleOf(state.level.level)}`); ding('big'); }, 700);
  }
}

$('#clearOk').onclick = () => { $('#clear').hidden = true; };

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
  } catch (err) { $('#loginErr').textContent = err.message; }
};

$('#logout').onclick = async () => {
  await fetch('/api/logout', { method: 'POST' });
  state = null; combo = 0; showLogin();
};

/* ---------- 弹窗 ---------- */
document.querySelectorAll('[data-dlg]').forEach((b) => {
  b.onclick = () => $('#' + b.dataset.dlg)?.showModal?.();
});

$('#taskDlg').addEventListener('close', async () => {
  if ($('#taskDlg').returnValue !== 'ok') return;
  const f = $('#taskForm');
  try {
    const r = await api('/api/tasks', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        title: (f.elements.title.value || '').trim(),
        cat: f.elements.cat.value,
        points: Number(f.elements.points.value),
        minutes: Number(f.elements.minutes.value),
      }),
    });
    state = r.state; render(); ding('open'); toast('新任务已派发');
    f.reset();
  } catch (e) { toast(e.message); }
});

$('#rewardDlg').addEventListener('close', async () => {
  if ($('#rewardDlg').returnValue !== 'ok') return;
  const f = $('#rewardForm');
  try {
    const r = await api('/api/rewards', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ title: (f.elements.title.value || '').trim(), cost: Number(f.elements.cost.value) }),
    });
    state = r.state; render(); toast('奖励已入库');
    f.reset();
  } catch (e) { toast(e.message); }
});

/* ---------- 开机 ---------- */
const BOOT = [
  '> 正在连接大发财系统 ...',
  '> 绑定宿主：凡人',
  '> 载入属性：体魄 · 心性 · 学识 · 财库',
  '> 规则：凡做的，皆算数',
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
