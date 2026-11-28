const $ = (s) => document.querySelector(s);
const dayStr = () => new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
const pad = (n) => String(n).padStart(2, '0');

let state = null;
const timers = {};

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
  el._t = setTimeout(() => (el.hidden = true), 2200);
}

function showLogin() {
  $('#login').hidden = false;
  $('#app').hidden = true;
}

function showApp() {
  $('#login').hidden = true;
  $('#app').hidden = false;
}

async function load() {
  state = await api(`/api/state?day=${dayStr()}`);
  showApp();
  render();
}

function render() {
  if (!state) return;
  $('#dayLine').textContent = `${state.day}　今天做了 ${state.doneToday}/${state.taskCount} 件`;
  $('#sLevel').textContent = state.level.level;
  $('#sTotal').textContent = state.total;
  $('#sToday').textContent = `${state.doneToday}/${state.taskCount}`;
  $('#sStreak').textContent = state.streak;
  $('#levelFill').style.width = `${state.level.pct}%`;
  $('#levelHint').textContent = `距 ${state.level.level + 1} 级还差 ${state.level.toNext} 功时`;

  const max = Math.max(1, ...Object.values(state.cats));
  $('#attrs').innerHTML = Object.entries(state.cats).map(([k, v]) => `
    <div class="attr">
      <div class="top"><span>${k}</span><b>${v}</b></div>
      <div class="bar"><i style="width:${Math.round((v / max) * 100)}%"></i></div>
    </div>`).join('');

  $('#tasks').innerHTML = state.tasks.map(taskCard).join('');
  bindTasks();

  $('#poolHint').textContent = `可用 ${state.available} 功时${state.spent ? `，已兑现 ${state.spent}` : ''}`;
  $('#rewards').innerHTML = state.rewards.map((r) => `
    <div class="reward ${r.redeemed_at ? 'redeemed' : ''}">
      <div>
        <div>${esc(r.title)}</div>
        <div class="cost">${r.cost} 功时</div>
      </div>
      ${r.redeemed_at
        ? '<span class="hint">已兑现</span>'
        : `<button class="primary small" data-redeem="${r.id}" ${state.available < r.cost ? 'disabled' : ''}>兑现</button>`}
    </div>`).join('');
  $('#rewards').querySelectorAll('[data-redeem]').forEach((b) => {
    b.onclick = async () => {
      try {
        const r = await api(`/api/rewards/${b.dataset.redeem}/redeem`, { method: 'POST' });
        state = r.state; render(); toast('兑现了，去享受');
      } catch (e) { toast(e.message); }
    };
  });

  const last7 = [...state.recent].slice(0, 7).reverse();
  const top = Math.max(1, ...last7.map((d) => d.total));
  $('#recent').innerHTML = last7.length
    ? last7.map((d) => `
      <div title="${d.day} ${d.total} 功时">
        <i style="height:${Math.round((d.total / top) * 100)}%"></i>
        <span>${d.day.slice(5)}</span>
      </div>`).join('')
    : '<p class="hint">还没有记录</p>';

  $('#todayLogs').hidden = !state.logs.length;
  $('#logs').innerHTML = state.logs.map((l) => `
    <div class="task">
      <div class="meta">
        <div class="t">${esc(l.title)}</div>
        <div class="d"><span class="tag ${l.cat}">${l.cat}</span>+${l.gained}${l.secs ? `　${Math.round(l.secs / 60)} 分钟` : ''}</div>
      </div>
      <button class="ghost small" data-undo="${l.id}">撤销</button>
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

function esc(s) {
  return String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
}

function taskCard(t) {
  const running = timers[t.id];
  let action;
  if (t.done) {
    action = `<span class="gain">已得 +${t.done.gained}</span>`;
  } else if (t.minutes > 0) {
    action = running
      ? `<button class="primary small" data-finish="${t.id}" ${running.secs < t.minutes * 60 ? 'disabled' : ''}>${clock(running.secs)}</button>`
      : `<button class="small" data-start="${t.id}">开始 ${t.minutes} 分</button>`;
  } else {
    action = `<button class="primary small" data-finish="${t.id}">完成</button>`;
  }
  return `
    <div class="task ${t.done ? 'done' : ''}">
      <div class="meta">
        <div class="t">${esc(t.title)}</div>
        <div class="d"><span class="tag ${t.cat}">${t.cat}</span>${t.minutes ? `${t.minutes} 分钟` : '打卡'}${t.note ? `　${esc(t.note)}` : ''}</div>
      </div>
      <span class="gain">+${t.points}</span>
      ${action}
    </div>`;
}

function clock(secs) {
  return `${pad(Math.floor(secs / 60))}:${pad(secs % 60)}`;
}

function bindTasks() {
  $('#tasks').querySelectorAll('[data-start]').forEach((b) => {
    b.onclick = () => {
      const id = Number(b.dataset.start);
      const task = state.tasks.find((t) => t.id === id);
      timers[id] = { secs: 0, need: task.minutes * 60 };
      timers[id].timer = setInterval(() => {
        timers[id].secs++;
        const btn = document.querySelector(`[data-finish="${id}"]`);
        if (btn) {
          btn.textContent = clock(timers[id].secs);
          if (timers[id].secs >= timers[id].need) btn.disabled = false;
        }
      }, 1000);
      render();
    };
  });
  $('#tasks').querySelectorAll('[data-finish]').forEach((b) => {
    b.onclick = async () => {
      const id = Number(b.dataset.finish);
      const t = state.tasks.find((x) => x.id === id);
      const secs = timers[id]?.secs || 0;
      if (timers[id]) { clearInterval(timers[id].timer); delete timers[id]; }
      try {
        const r = await api('/api/logs', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ task_id: id, secs, day: dayStr() }),
        });
        state = r.state;
        render();
        toast(`+${r.gained} 功时　${r.cat} +${r.gained}`);
      } catch (e) {
        render();
        toast(e.message);
      }
    };
  });
}

// 登录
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
    await load();
  } catch (err) {
    $('#loginErr').textContent = err.message;
  }
};

$('#logout').onclick = async () => {
  await fetch('/api/logout', { method: 'POST' });
  state = null;
  showLogin();
};

// 新任务 / 新奖励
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
    state = r.state; render(); toast('任务加上了');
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
    state = r.state; render(); toast('奖励加上了');
  } catch (e) { toast(e.message); }
});

load().catch(() => {});
