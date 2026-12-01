/* ==========================================================================
   宿主系统 · 单文件全功能 JS 引擎（含 Web Audio 拟真合成音效）
   ========================================================================== */

/* ------------------------------------------------------------------------
   1. 全局配置与 30 条默认任务池
   ------------------------------------------------------------------------ */
const CONFIG = {
  storageKey: 'host_system_state_v1',
  baseWealthDays: 1280,
  baseHealthDays: 960,
  baseLifeScore: 45,
  maxStatPerDim: 10,
  expPerCompleted: 20,
  pointsPerLevel: 2
};

const CATEGORY_META = {
  wealth: { label: '项目破局', color: '#fbbf24', unit: '天', tagClass: 'bg-amber-500/15 border-amber-400/60 text-amber-300' },
  health: { label: '体能重塑', color: '#34d399', unit: '天', tagClass: 'bg-emerald-500/15 border-emerald-400/60 text-emerald-300' },
  life:   { label: '生活打理', color: '#a78bfa', unit: '%', tagClass: 'bg-violet-500/15 border-violet-400/60 text-violet-300' }
};

const STAT_META = [
  { key: 'mind',   name: '心性', icon: '❖', color: '#60a5fa', desc: '抗干扰与情绪稳定' },
  { key: 'know',   name: '学识', icon: '✧', color: '#c084fc', desc: '认知升级与技术复利' },
  { key: 'order',  name: '秩序', icon: '⛬', color: '#fb7185', desc: '生活秩序与自律强度' },
  { key: 'energy', name: '精力', icon: '♛', color: '#34d399', desc: '体能与恢复力' },
  { key: 'exec',   name: '执行', icon: '◈', color: '#fbbf24', desc: '把想法落成结果的能力' }
];

const LEVELS = [
  { lv: 1, title: '拖延困局者', need: 0,    desc: '被碎片信息与逃避心理支配，行动力极低。' },
  { lv: 2, title: '觉醒见习者', need: 100,  desc: '初次察觉时间黑洞，开始尝试最小行动。' },
  { lv: 3, title: '自律执行者', need: 240,  desc: '可完成单日核心任务，仍需外部节奏驱动。' },
  { lv: 4, title: '节奏掌控者', need: 420,  desc: '能稳定维持一周行动节奏，注意力显著回收。' },
  { lv: 5, title: '破局攻坚者', need: 650,  desc: '具备连续攻坚能力，项目推进不再卡壳。' },
  { lv: 6, title: '复利积累者', need: 920,  desc: '开始享受复利：技能、资产与体能同步抬升。' },
  { lv: 7, title: '资产构建者', need: 1250, desc: '被动收入雏形成型，时间价值被显性放大。' },
  { lv: 8, title: '系统运营者', need: 1650, desc: '以系统而非意志力运转生活，波动被抹平。' },
  { lv: 9, title: '自由临界者', need: 2100, desc: '发财与体能巅峰仅剩最后一层壁垒。' },
  { lv: 10, title: '自由掌控者', need: 2600, desc: '时间、健康与资产全部回归自身掌控。' }
];

const DEFAULT_TASKS = [
  { id: 1,  cat: 'wealth', title: '攻克拖延已久的项目核心模块（推进60分钟）', days: 8,  exp: 20, desc: '关闭无关网页与社交消息，锁定当前卡壳最久的核心模块，连续专注推进 60 分钟并提交阶段成果。', prompt: '【叮！】检测到该项目节点已长期拖延，立即破局可显著推进主线目标！' },
  { id: 2,  cat: 'wealth', title: '完成今日量化策略回测并固化参数（跑完3组）', days: 5,  exp: 20, desc: '按既定因子集跑完 3 组参数组合，记录胜率与回撤，选出最优参数并写入配置文件。', prompt: '【叮！】策略参数漂移已被识别，今日固化可避免明日重复试错。' },
  { id: 3,  cat: 'wealth', title: '整理并推送本地积压代码（清空未提交改动）', days: 4,  exp: 15, desc: '拉取远端对齐、清理暂存区、补齐提交信息，一次性推送全部积压改动，禁止跨日遗留。', prompt: '【叮！】本地积压提交会持续消耗心智带宽，立即清空。' },
  { id: 4,  cat: 'wealth', title: '拆解发财路线图并更新月度里程碑', days: 6,  exp: 15, desc: '把年度目标拆到月度可交付节点，标注每项所需资源与卡点，写进系统的路线表。', prompt: '【叮！】目标未拆解即等于幻想，路径化才能被推演。' },
  { id: 5,  cat: 'wealth', title: '批量清空待办清单中的3件外包杂事', days: 3,  exp: 15, desc: '集中一个时间块处理 3 件低价值杂事，能拒则拒，能模板化则模板化。', prompt: '【叮！】杂事正在侵蚀你的高价值时段，批量清除。' },
  { id: 6,  cat: 'wealth', title: '完成一次深度技术复盘并输出笔记', days: 5,  exp: 20, desc: '针对近期一次踩坑做完整复盘：现象、根因、验证、可复用结论，输出一份结构化笔记。', prompt: '【叮！】未经复盘的踩坑会以同样姿态再来一次。' },
  { id: 7,  cat: 'wealth', title: '复盘交易系统日志并剔除无效信号', days: 4,  exp: 20, desc: '导出近 20 笔交易日志，统计信号命中率，删掉持续拖低期望的规则分支。', prompt: '【叮！】无效信号持续存在，等于持续为市场供养。' },
  { id: 8,  cat: 'wealth', title: '完成本周投研信息筛读（精简至3条）', days: 3,  exp: 15, desc: '限时 40 分钟完成本周信息筛读，只保留 3 条可用于决策的结论，其余归档。', prompt: '【叮！】信息摄入无上限，决策质量却有上限。' },
  { id: 9,  cat: 'wealth', title: '推进副业原型至1个可用版本（MVP）', days: 7,  exp: 25, desc: '只做最小可用闭环：能跑通一条完整流程，允许粗糙，但必须可被真实使用。', prompt: '【叮！】完美主义是副业最大的隐形税。' },
  { id: 10, cat: 'wealth', title: '清空一处长期占用心智的技术债', days: 6,  exp: 20, desc: '选一处最常被绕开的坑，一次性补齐：补测试、补文档或直接重构删除。', prompt: '【叮！】技术债利息以注意力计价。' },
  { id: 11, cat: 'health', title: '完成30分钟力量+有氧训练', days: 6,  exp: 20, desc: '力量 20 分钟（下肢+推拉各 2 组），有氧 10 分钟，全程不刷手机。', prompt: '【叮！】体能是一切长期计划的物理底座。' },
  { id: 12, cat: 'health', title: '23:30前入睡并保证7小时睡眠', days: 8,  exp: 20, desc: '22:45 起停止一切信息输入，23:15 熄灯，次日不补觉、不赖床。', prompt: '【叮！】熬夜正在抵消你全部日间努力。' },
  { id: 13, cat: 'health', title: '完整练完八部金刚功一套', days: 5,  exp: 15, desc: '从第一部到第八部完整不省略，呼吸与动作同步，收功步骤不可跳过。', prompt: '【叮！】省略收功等于把补进去的阳气又散掉。' },
  { id: 14, cat: 'health', title: '三餐规律进食且不吃夜宵', days: 6,  exp: 15, desc: '三餐定时，主食减半、蔬菜加量，21:00 后不再进食任何固体食物。', prompt: '【叮！】夜宵是体魄的最大损耗。' },
  { id: 15, cat: 'health', title: '分次完成饮水2L', days: 4,  exp: 10, desc: '早 500ml、午 800ml、下午 500ml、晚 200ml，用固定杯量打卡。', prompt: '【叮！】缺水会让疲劳感提前 3 小时到来。' },
  { id: 16, cat: 'health', title: '站桩20分钟且不省略收功', days: 5,  exp: 15, desc: '保持松肩沉肘，呼吸自然，20 分钟后完整收功、搓手浴面。', prompt: '【叮！】站桩是把上浮的火气往下引的捷径。' },
  { id: 17, cat: 'health', title: '完成一次40分钟快走或慢跑', days: 4,  exp: 15, desc: '心率维持在有氧区间，全程不中断，结束后拉伸 5 分钟。', prompt: '【叮！】有氧是清除代谢废物的最低成本手段。' },
  { id: 18, cat: 'health', title: '做一次颈椎与腰椎针对性拉伸', days: 5,  exp: 10, desc: '针对久坐部位做 15 分钟拉伸，重点放松斜方肌与髂腰肌。', prompt: '【叮！】久坐损伤是复利型的，越早干预越便宜。' },
  { id: 19, cat: 'health', title: '连续3天记录饮食与体重数据', days: 5,  exp: 15, desc: '每天固定时间称重并记录三餐内容，形成可对比的三日基线。', prompt: '【叮！】不可测量的身体，无法被有效管理。' },
  { id: 20, cat: 'health', title: '完成一次彻底的身体状态自检', days: 3,  exp: 15, desc: '对照症状清单逐项记录：睡眠、消化、手足温度、精力曲线，形成一页自检表。', prompt: '【叮！】模糊的不适必须被数据化。' },
  { id: 21, cat: 'life',   title: '清理桌面与房间恢复空间秩序', days: 8,  exp: 15, desc: '清空桌面杂物、归位工具、丢弃无用纸张，让视线范围内无干扰项。', prompt: '【叮！】外部混乱会按 1:1 复刻为内部混乱。' },
  { id: 22, cat: 'life',   title: '集中处理堆积的3件生活琐事', days: 6,  exp: 15, desc: '列出堆积事项，一次电话/一次跑动全部办完，禁止分三天。', prompt: '【叮！】未闭环的小事，会持续占用后台内存。' },
  { id: 23, cat: 'life',   title: '断舍离清理10件无用物品', days: 5,  exp: 15, desc: '按“一年未用”标准清理 10 件物品，直接丢弃或捐赠，不留回旋余地。', prompt: '【叮！】物品的持有成本远高于购买成本。' },
  { id: 24, cat: 'life',   title: '完成一次家庭事务的正式沟通', days: 6,  exp: 20, desc: '把长期回避的家庭事项摆到桌面，明确分工与时间点，形成口头共识。', prompt: '【叮！】回避沟通的成本会以关系折损计价。' },
  { id: 25, cat: 'life',   title: '整理一次数字文件与相册', days: 4,  exp: 15, desc: '清理下载目录、归档截图、删除重复照片，建立统一命名规则。', prompt: '【叮！】数字垃圾同样在消耗检索效率。' },
  { id: 26, cat: 'life',   title: '完成一周财务记账并核对支出', days: 6,  exp: 20, desc: '补齐本周全部流水，分类核对异常支出，标出可削减的三项。', prompt: '【叮！】不记账的自由，是伪自由。' },
  { id: 27, cat: 'life',   title: '清空一个长期未读的消息积压', days: 3,  exp: 10, desc: '集中 30 分钟处理未读消息：该回则回、该退则退、该归档则归档。', prompt: '【叮！】未读红点是注意力税单。' },
  { id: 28, cat: 'life',   title: '为下周安排一次完整的时间块规划', days: 5,  exp: 20, desc: '把下周核心任务提前锁定到具体时间块，预留缓冲，不留空白日。', prompt: '【叮！】没有时间块的计划，只是愿望清单。' },
  { id: 29, cat: 'life',   title: '完成一次半小时的独处复盘', days: 4,  exp: 15, desc: '关闭一切设备，写下本周三件做对的事与三件该砍的事。', prompt: '【叮！】不复盘的人，会重复同一年的生活。' },
  { id: 30, cat: 'life',   title: '处理一件拖延超过一月的生活事项', days: 7,  exp: 25, desc: '挑出拖延最久的那件事，今天只做第一步，把它从“待办”变成“进行中”。', prompt: '【叮！】超过一月的拖延，已成为心理负债。' }
];

/* ------------------------------------------------------------------------
   2. Web Audio 拟真音效（“叮！”提示音 + 完成结算音）
   ------------------------------------------------------------------------ */
const SoundFX = {
  ctx: null,
  enabled: true,

  init() {
    if (this.ctx) return;
    try {
      this.ctx = new (window.AudioContext || window.webkitAudioContext)();
    } catch (e) {
      this.ctx = null;
    }
  },

  ding() {
    if (!this.enabled) return;
    this.init();
    if (!this.ctx) return;
    if (this.ctx.state === 'suspended') this.ctx.resume();

    const now = this.ctx.currentTime;
    [1318.5, 1975.5].forEach((freq, i) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + i * 0.04);
      gain.gain.setValueAtTime(0.0001, now + i * 0.04);
      gain.gain.exponentialRampToValueAtTime(0.42 / (i + 1), now + i * 0.04 + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.04 + 0.55);
      osc.connect(gain).connect(this.ctx.destination);
      osc.start(now + i * 0.04);
      osc.stop(now + i * 0.04 + 0.6);
    });
  },

  levelUp() {
    if (!this.enabled) return;
    this.init();
    if (!this.ctx) return;
    if (this.ctx.state === 'suspended') this.ctx.resume();

    const now = this.ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + i * 0.09);
      gain.gain.setValueAtTime(0.0001, now + i * 0.09);
      gain.gain.exponentialRampToValueAtTime(0.3, now + i * 0.09 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.09 + 0.4);
      osc.connect(gain).connect(this.ctx.destination);
      osc.start(now + i * 0.09);
      osc.stop(now + i * 0.09 + 0.45);
    });
  }
};

/* ------------------------------------------------------------------------
   3. 状态存储层 Store
   ------------------------------------------------------------------------ */
const Store = {
  state: null,

  defaultState() {
    return {
      name: '宿主',
      style: 'gold',
      sound: true,
      level: 1,
      exp: 20,
      statPoints: 2,
      stats: { mind: 1, know: 1, order: 1, energy: 1, exec: 1 },
      goal: { title: '发财', unit: '', value: 0, target: 0, step: 1 },
      lifeScore: CONFIG.baseLifeScore,
      completed: 0,
      currentTaskId: 1,
      directiveSeq: 1,
      tasks: JSON.parse(JSON.stringify(DEFAULT_TASKS)),
      booted: false
    };
  },

  load() {
    let raw = null;
    try {
      raw = JSON.parse(localStorage.getItem(CONFIG.storageKey) || 'null');
    } catch (e) {
      raw = null;
    }
    const base = this.defaultState();
    if (!raw || typeof raw !== 'object') {
      this.state = base;
      return this.state;
    }
    this.state = Object.assign(base, raw);
    this.state.stats = Object.assign(base.stats, raw.stats || {});
    this.state.goal = Object.assign({}, base.goal, raw.goal || {});
    if (!Array.isArray(this.state.tasks) || !this.state.tasks.length) {
      this.state.tasks = JSON.parse(JSON.stringify(DEFAULT_TASKS));
    }
    return this.state;
  },

  save() {
    try {
      localStorage.setItem(CONFIG.storageKey, JSON.stringify(this.state));
    } catch (e) {}
  },

  reset() {
    this.state = this.defaultState();
    this.save();
  }
};

/* ------------------------------------------------------------------------
   4. 核心业务逻辑层 Actions
   ------------------------------------------------------------------------ */
const Actions = {
  getCurrentTask() {
    const st = Store.state;
    return st.tasks.find(t => t.id === st.currentTaskId) || st.tasks[0];
  },

  levelInfo(exp) {
    let cur = LEVELS[0];
    let next = LEVELS[1];
    for (let i = 0; i < LEVELS.length; i++) {
      if (exp >= LEVELS[i].need) {
        cur = LEVELS[i];
        next = LEVELS[i + 1] || null;
      }
    }
    return { cur, next };
  },

  completeCurrentTask() {
    const st = Store.state;
    const task = this.getCurrentTask();
    if (!task) return;

    const cat = CATEGORY_META[task.cat];

    // 目标进度由宿主自己在目标卡上手动推进，任务只给经验与秩序度
    if (task.cat === 'life') {
      st.lifeScore = Math.min(100, st.lifeScore + task.days);
    }

    const beforeLv = st.level;
    st.exp += task.exp;
    st.completed += 1;
    st.directiveSeq += 1;

    const info = this.levelInfo(st.exp);
    if (info.cur.lv > beforeLv) {
      st.level = info.cur.lv;
      st.statPoints += CONFIG.pointsPerLevel * (info.cur.lv - beforeLv);
      SoundFX.levelUp();
    } else {
      st.level = info.cur.lv;
    }

    Store.save();
    UI.renderAll();

    UI.showCompleteModal(task, info.cur.lv > beforeLv);
  },

  confirmNextDirective() {
    UI.closeCompleteModal();
    this.refreshSingleTask(true);
  },

  refreshSingleTask(silent) {
    const st = Store.state;
    const others = st.tasks.filter(t => t.id !== st.currentTaskId);
    const pickFrom = others.length ? others : st.tasks;
    const next = pickFrom[Math.floor(Math.random() * pickFrom.length)];
    st.currentTaskId = next.id;
    st.directiveSeq += 1;
    Store.save();
    UI.renderDirective(true);
    UI.renderAll(true);
    if (!silent) {
      SoundFX.ding();
      UI.toast('系统已刷新当前唯一指令', 'info');
    }
  },

  addCustomTask(e) {
    if (e) e.preventDefault();
    const titleEl = document.getElementById('input-task-title');
    const descEl = document.getElementById('input-task-desc');
    const catEl = document.getElementById('input-task-cat');
    const valEl = document.getElementById('input-task-val');

    const title = (titleEl.value || '').trim();
    if (!title) return;

    const cat = catEl.value;
    const val = Math.max(1, Math.min(30, parseInt(valEl.value, 10) || 5));

    const st = Store.state;
    const newId = (st.tasks.reduce((m, t) => Math.max(m, t.id), 0) || 0) + 1;

    st.tasks.push({
      id: newId,
      cat,
      title,
      days: val,
      exp: 15 + val,
      desc: (descEl.value || '').trim() || '按系统指令完成本项行动，闭环后再领取下一条。',
      prompt: `【叮！】宿主已自定义该项指令，系统已纳入调度序列。`
    });

    Store.save();
    titleEl.value = '';
    descEl.value = '';
    UI.toggleNewTaskForm(false);
    UI.renderPool();
    UI.renderDirective();
    SoundFX.ding();
    UI.toast('新任务已录入系统任务池', 'ok');
  },

  deleteTask(id) {
    const st = Store.state;
    if (st.tasks.length <= 1) {
      UI.toast('任务池至少保留 1 条指令', 'warn');
      return;
    }
    st.tasks = st.tasks.filter(t => t.id !== id);
    if (st.currentTaskId === id) {
      st.currentTaskId = st.tasks[0].id;
    }
    Store.save();
    UI.renderPool();
    UI.renderDirective();
    UI.toast('任务已从系统任务池移除', 'info');
  },

  allocatePoint(key) {
    const st = Store.state;
    if (st.statPoints <= 0) {
      UI.toast('暂无可用属性点，完成指令晋升后可获取', 'warn');
      return;
    }
    if (st.stats[key] >= CONFIG.maxStatPerDim) {
      UI.toast('该维度已达上限', 'warn');
      return;
    }
    st.stats[key] += 1;
    st.statPoints -= 1;

    if (key === 'order' && st.lifeScore < 100) st.lifeScore += 2;

    Store.save();
    UI.renderStats();
    UI.renderMainGoal();
    SoundFX.ding();
  },

  resetAllData() {
    Store.reset();
    UI.renderAll();
    UI.toast('进度与任务库已重置为出厂状态', 'info');
  }
};

/* ------------------------------------------------------------------------
   5. 视图渲染层 UI
   ------------------------------------------------------------------------ */
const UI = {
  activeTab: 'host',
  poolSubtab: 'tasks',
  poolFilter: 'all',

  renderAll(soft) {
    this.renderHeader();
    this.renderMainGoal();
    this.renderStats();
    this.renderDirective(!soft);
    this.renderPool();
    this.renderLevels();
    this.applyStyle(Store.state.style);
  },

  renderHeader() {
    const st = Store.state;
    const info = Actions.levelInfo(st.exp);
    const el = (id) => document.getElementById(id);

    if (el('ui-host-level')) el('ui-host-level').textContent = String(st.level);
    if (el('ui-host-name')) el('ui-host-name').textContent = st.name || '宿主';
    if (el('ui-host-title')) el('ui-host-title').textContent = info.cur.title;
    if (el('ui-completed-count')) el('ui-completed-count').textContent = String(st.completed);

    const cur = info.cur;
    const next = info.next;
    const from = cur.need;
    const to = next ? next.need : cur.need + 1;
    const now = Math.max(0, st.exp - from);
    const span = Math.max(1, to - from);
    const pct = Math.min(100, Math.round((now / span) * 100));

    if (el('ui-exp-now')) el('ui-exp-now').textContent = String(st.exp);
    if (el('ui-exp-max')) el('ui-exp-max').textContent = String(next ? next.need : 'MAX');
    if (el('ui-exp-bar')) el('ui-exp-bar').style.width = pct + '%';
  },

  renderMainGoal() {
    const st = Store.state;
    const g = st.goal || {};
    const box = document.getElementById('ui-main-goal');
    const life = document.getElementById('ui-life-order');
    const lifeBar = document.getElementById('ui-life-bar');
    if (life) life.textContent = st.lifeScore + '%';
    if (lifeBar) lifeBar.style.width = Math.min(100, st.lifeScore) + '%';
    if (!box) return;

    const set = !!g.title;
    const pct = g.target > 0 ? Math.min(100, Math.round((g.value / g.target) * 100)) : 0;

    box.innerHTML = `
      <div class="hud-subcard p-3.5 relative overflow-hidden">
        <div class="flex items-start justify-between gap-2 mb-1">
          <div class="min-w-0">
            <div class="text-[10px] tracky tracking-widest text-[var(--text-muted)] mb-1">主线目标</div>
            <div class="text-sm font-black text-glow truncate">${set ? g.title : '未设置主线目标'}</div>
          </div>
          <div class="shrink-0 flex items-center gap-1.5">
            <button onclick="UI.goalAdd()" class="text-[10px] px-2 py-1 rounded border border-[var(--primary)]/50 bg-[var(--primary)]/15 text-glow font-bold">+${g.step || 1}${g.unit || ''}</button>
            <button onclick="UI.openSettings()" class="btn-hud-ghost px-2 py-1 text-[10px]">编辑</button>
          </div>
        </div>

        <div class="font-hud text-2xl font-black text-amber-300 leading-tight drop-shadow-[0_0_8px_rgba(251,191,36,0.35)]">
          ${set ? `${(g.value || 0).toLocaleString()}${g.unit || ''}` : '—'}
        </div>
        <div class="text-[11px] text-[var(--text-sub)] mt-1">
          ${set && g.target > 0 ? `/ 目标 ${g.target.toLocaleString()}${g.unit || ''} · 已完成 ${pct}%` : '尚未设定目标值，点“编辑”填写'}
        </div>
        <div class="mt-2.5 w-full h-1.5 rounded-full bg-black/65 border border-white/10 overflow-hidden">
          <div class="h-full bg-gradient-to-r from-amber-600 to-amber-300 transition-all duration-700" style="width:${pct}%"></div>
        </div>
      </div>`;
  },

  renderStats() {
    const st = Store.state;
    const pointsEl = document.getElementById('ui-stat-points');
    if (pointsEl) pointsEl.textContent = String(st.statPoints);

    const list = document.getElementById('ui-stats-list');
    if (!list) return;

    list.innerHTML = STAT_META.map(meta => {
      const val = st.stats[meta.key] || 0;
      const pct = Math.round((val / CONFIG.maxStatPerDim) * 100);
      return `
        <div class="flex items-center gap-3">
          <div class="w-16 shrink-0">
            <div class="flex items-center gap-1">
              <span style="color:${meta.color}" class="text-xs">${meta.icon}</span>
              <span class="text-xs font-bold" style="color:${meta.color}">${meta.name}</span>
            </div>
            <div class="text-[9px] text-[var(--text-muted)] leading-tight truncate">${meta.desc}</div>
          </div>
          <div class="flex-1">
            <div class="flex items-center justify-between text-[10px] mb-0.5">
              <span class="text-[var(--text-muted)] font-hud">STAT</span>
              <span class="font-hud font-bold" style="color:${meta.color}">${val} / ${CONFIG.maxStatPerDim}</span>
            </div>
            <div class="w-full h-1.5 rounded-full bg-black/70 border border-white/10 overflow-hidden">
              <div class="h-full rounded-full transition-all duration-500" style="width:${pct}%;background:linear-gradient(90deg, ${meta.color}80, ${meta.color});box-shadow:0 0 8px ${meta.color}66"></div>
            </div>
          </div>
          <button onclick="Actions.allocatePoint('${meta.key}')" class="shrink-0 w-7 h-7 rounded-lg flex items-center justify-center text-sm font-black border transition-all ${st.statPoints > 0 && val < CONFIG.maxStatPerDim ? 'bg-[var(--primary)]/20 border-[var(--primary)]/60 text-[var(--primary-bright)] hover:bg-[var(--primary)]/35' : 'bg-white/5 border-white/10 text-white/25 cursor-not-allowed'}">＋</button>
        </div>`;
    }).join('');
  },

  renderDirective(animate) {
    const st = Store.state;
    const task = Actions.getCurrentTask();
    if (!task) return;

    const meta = CATEGORY_META[task.cat];
    const el = (id) => document.getElementById(id);

    if (el('ui-directive-seq')) {
      el('ui-directive-seq').textContent = 'DIRECTIVE #' + String(st.directiveSeq).padStart(3, '0');
    }

    const badge = el('ui-task-badge');
    if (badge) {
      badge.textContent = meta.label;
      badge.className = 'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-bold border ' + meta.tagClass;
    }

    if (el('ui-task-title')) el('ui-task-title').textContent = task.title;
    if (el('ui-task-desc')) el('ui-task-desc').textContent = task.desc;
    if (el('ui-task-prompt')) el('ui-task-prompt').textContent = task.prompt;

    const rewards = el('ui-task-rewards');
    if (rewards) {
      const main = task.cat === 'life' ? `生活秩序 +${task.days}%` : `破局 +1 次`;
      rewards.innerHTML = `
        <span class="px-2 py-1 rounded-md border" style="border-color:${meta.color}66;background:${meta.color}1a;color:${meta.color}">${main}</span>
        <span class="px-2 py-1 rounded-md border border-white/20 bg-white/5 text-[var(--text-sub)]">+${task.exp} EXP</span>
        <span class="px-2 py-1 rounded-md border border-white/20 bg-white/5 text-[var(--text-sub)]">现实阶位提升</span>`;
    }

    const content = el('directive-card-content');
    if (content && animate) {
      content.classList.remove('animate-directive-in');
      void content.offsetWidth;
      content.classList.add('animate-directive-in');
    }
  },

  renderPool() {
    const st = Store.state;
    const list = document.getElementById('ui-pool-list');
    const count = document.getElementById('ui-pool-count');
    if (count) count.textContent = String(st.tasks.length);
    if (!list) return;

    const items = st.tasks.filter(t => this.poolFilter === 'all' || t.cat === this.poolFilter);

    if (!items.length) {
      list.innerHTML = `<div class="text-center text-xs text-[var(--text-muted)] py-8">该分类下暂无任务</div>`;
      return;
    }

    list.innerHTML = items.map(task => {
      const meta = CATEGORY_META[task.cat];
      const isCurrent = task.id === st.currentTaskId;
      return `
        <div class="hud-subcard p-3">
          <div class="flex items-start justify-between gap-2">
            <div class="min-w-0">
              <div class="flex items-center gap-1.5 mb-1">
                <span class="text-[10px] px-1.5 py-0.5 rounded border" style="border-color:${meta.color}66;background:${meta.color}1a;color:${meta.color}">${meta.label}</span>
                ${isCurrent ? '<span class="text-[10px] px-1.5 py-0.5 rounded bg-emerald-500/20 border border-emerald-400/60 text-emerald-300 font-bold">当前指令</span>' : ''}
              </div>
              <div class="text-xs font-bold text-white leading-snug line-clamp-2">${task.title}</div>
              <div class="text-[10px] text-[var(--text-muted)] mt-1 font-hud">${task.cat === 'life' ? `生活秩序 +${task.days}%` : '破局 +1 次'} / +${task.exp} EXP</div>
            </div>
            <div class="shrink-0 flex flex-col gap-1">
              <button onclick="UI.lockTask(${task.id})" class="btn-hud-ghost px-2 py-1 text-[10px] ${isCurrent ? 'opacity-40 cursor-default' : ''}">锁定</button>
              <button onclick="Actions.deleteTask(${task.id})" class="px-2 py-1 text-[10px] rounded-lg bg-rose-500/10 border border-rose-400/35 text-rose-300 hover:bg-rose-500/20">删除</button>
            </div>
          </div>
        </div>`;
    }).join('');
  },

  renderLevels() {
    const st = Store.state;
    const list = document.getElementById('ui-levels-list');
    if (!list) return;

    list.innerHTML = LEVELS.map(l => {
      const active = st.level === l.lv;
      const passed = st.level > l.lv;
      const color = active ? 'var(--primary-bright)' : passed ? '#34d399' : 'var(--text-muted)';
      return `
        <div class="hud-subcard p-3 ${active ? 'border-[var(--primary)]/70 shadow-[0_0_16px_rgba(var(--primary-rgb),0.22)]' : ''}">
          <div class="flex items-center justify-between gap-2">
            <div class="flex items-center gap-2.5 min-w-0">
              <div class="shrink-0 w-8 h-8 rounded-lg flex items-center justify-center font-hud font-black text-sm" style="color:${color};background:rgba(255,255,255,0.05);border:1px solid ${color}55">${String(l.lv).padStart(2, '0')}</div>
              <div class="min-w-0">
                <div class="text-xs font-black truncate" style="color:${active ? 'var(--primary-bright)' : 'var(--text-sub)'}">${l.title}</div>
                <div class="text-[10px] text-[var(--text-muted)] leading-tight">${l.desc}</div>
              </div>
            </div>
            <div class="shrink-0 text-right">
              <div class="font-hud text-[11px]" style="color:${color}">${l.need} EXP</div>
              <div class="text-[9px] text-[var(--text-muted)]">${active ? '当前阶位' : passed ? '已突破' : '未解锁'}</div>
            </div>
          </div>
        </div>`;
    }).join('');
  },

  lockTask(id) {
    const st = Store.state;
    if (st.currentTaskId === id) return;
    st.currentTaskId = id;
    st.directiveSeq += 1;
    Store.save();
    this.renderDirective(true);
    this.renderPool();
    SoundFX.ding();
    this.toast('已锁定该任务为当前唯一指令', 'ok');
  },

  switchTab(tab, subtab) {
    this.activeTab = tab;
    ['host', 'directive', 'pool'].forEach(k => {
      const sec = document.getElementById('page-' + k);
      const btn = document.getElementById('nav-' + k);
      if (!sec || !btn) return;
      if (k === tab) {
        sec.classList.remove('hidden');
        btn.className = 'nav-tab-btn py-2 px-2 rounded-xl flex flex-col items-center justify-center gap-0.5 transition-all bg-[var(--primary)] text-black font-black';
      } else {
        sec.classList.add('hidden');
        btn.className = 'nav-tab-btn py-2 px-2 rounded-xl flex flex-col items-center justify-center gap-0.5 transition-all text-[var(--text-sub)] hover:text-white font-bold';
      }
    });
    if (subtab) this.setPoolSubtab(subtab);
    SoundFX.ding();
  },

  setPoolSubtab(sub) {
    this.poolSubtab = sub;
    const tasksView = document.getElementById('subview-tasks');
    const levelsView = document.getElementById('subview-levels');
    const tasksBtn = document.getElementById('subtab-btn-tasks');
    const levelsBtn = document.getElementById('subtab-btn-levels');

    if (sub === 'tasks') {
      tasksView.classList.remove('hidden');
      levelsView.classList.add('hidden');
      tasksBtn.className = 'py-2 rounded-lg text-xs font-black bg-[var(--primary)] text-black transition-all';
      levelsBtn.className = 'py-2 rounded-lg text-xs font-bold text-[var(--text-sub)] transition-all';
    } else {
      tasksView.classList.add('hidden');
      levelsView.classList.remove('hidden');
      tasksBtn.className = 'py-2 rounded-lg text-xs font-bold text-[var(--text-sub)] transition-all';
      levelsBtn.className = 'py-2 rounded-lg text-xs font-black bg-[var(--primary)] text-black transition-all';
    }
  },

  filterPool(cat) {
    this.poolFilter = cat;
    document.querySelectorAll('.pool-cat-btn').forEach(btn => {
      const on = btn.dataset.cat === cat;
      btn.className = 'pool-cat-btn py-1.5 rounded-lg ' + (on
        ? 'font-bold bg-[var(--primary)] text-black'
        : 'font-medium bg-white/5 text-[var(--text-sub)]');
    });
    this.renderPool();
  },

  toggleNewTaskForm(force) {
    const form = document.getElementById('new-task-form');
    if (!form) return;
    if (force === false) {
      form.classList.add('hidden');
      return;
    }
    form.classList.toggle('hidden');
  },

  onNewTaskCatChange() {
    const cat = document.getElementById('input-task-cat').value;
    const wrap = document.getElementById('input-task-val-wrap');
    const sel = document.getElementById('input-task-cat');
    const unit = document.getElementById('input-task-unit');
    if (unit) unit.textContent = cat === 'life' ? '%' : '天';
    // 只有生活打理用得到数值（秩序 +%），项目/体能没有“天数”概念
    const showVal = cat === 'life';
    if (wrap) wrap.classList.toggle('hidden', !showVal);
    if (sel) { sel.classList.toggle('col-span-3', !showVal); sel.classList.toggle('col-span-2', showVal); }
  },

  startEditName() {
    document.getElementById('host-name-display').classList.add('hidden');
    const editor = document.getElementById('host-name-editor');
    editor.classList.remove('hidden');
    editor.classList.add('flex');
    const input = document.getElementById('host-name-input');
    input.value = Store.state.name;
    input.focus();
  },

  saveHostName() {
    const input = document.getElementById('host-name-input');
    const name = (input.value || '').trim() || '宿主';
    Store.state.name = name;
    Store.save();
    const editor = document.getElementById('host-name-editor');
    editor.classList.add('hidden');
    editor.classList.remove('flex');
    document.getElementById('host-name-display').classList.remove('hidden');
    this.renderHeader();
    SoundFX.ding();
    this.toast('宿主称谓已更新', 'ok');
  },

  applyStyle(style) {
    const st = Store.state;
    st.style = style === 'cyber' ? 'cyber' : 'gold';
    document.body.setAttribute('data-style', st.style);

    const goldBtn = document.getElementById('btn-style-gold');
    const cyberBtn = document.getElementById('btn-style-cyber');
    const tag = document.getElementById('style-tag');

    if (goldBtn && cyberBtn && tag) {
      if (st.style === 'gold') {
        goldBtn.className = 'px-2 py-1 rounded-md font-black bg-[var(--primary)] text-black transition-all';
        cyberBtn.className = 'px-2 py-1 rounded-md font-medium text-[var(--text-sub)] transition-all';
        tag.textContent = 'GOLD·HUD';
      } else {
        goldBtn.className = 'px-2 py-1 rounded-md font-medium text-[var(--text-sub)] transition-all';
        cyberBtn.className = 'px-2 py-1 rounded-md font-black bg-[var(--primary)] text-black transition-all';
        tag.textContent = 'CYBER·HOLO';
      }
    }
    if (window.Particles) window.Particles.setColor();
  },

  setStyle(style) {
    this.applyStyle(style);
    Store.save();
    SoundFX.ding();
  },

  toggleSound() {
    const st = Store.state;
    st.sound = !st.sound;
    SoundFX.enabled = st.sound;
    Store.save();
    const btn = document.getElementById('btn-sound-toggle');
    if (btn) btn.textContent = st.sound ? '🔊' : '🔇';
    if (st.sound) SoundFX.ding();
  },

  openBootModal() {
    const modal = document.getElementById('modal-boot');
    modal.classList.remove('hidden');
    modal.style.display = 'flex';
    SoundFX.ding();
  },

  enterSystemFromBoot() {
    const modal = document.getElementById('modal-boot');
    modal.classList.add('hidden');
    modal.style.display = 'none';
    Store.state.booted = true;
    Store.save();
    SoundFX.ding();
    this.toast('宿主系统已接入，指令已就位', 'ok');
  },

  goalAdd() {
    const g = Store.state.goal;
    if (!g || !g.title) {
      this.toast('请先在设置里填写主线目标', 'warn');
      return;
    }
    g.value = Math.max(0, (g.value || 0) + (g.step || 1));
    Store.save();
    this.renderMainGoal();
    SoundFX.ding();
    this.toast(`已推进 ${g.step || 1}${g.unit || ''}，当前 ${g.value}`, 'ok');
  },

  openSettings() {
    const g = Store.state.goal || {};
    const box = document.getElementById('ui-goal-forms');
    if (box) {
      box.innerHTML = `
        <div class="p-3 rounded-xl bg-black/55 border border-[var(--primary)]/35 space-y-2">
          <div class="text-[11px] font-bold text-glow">主线目标</div>
          <input id="goal-title" type="text" maxlength="12" value="${(g.title || '').replace(/"/g, '&quot;')}" placeholder="例如 发财 / 体魄 / 心性"
            class="w-full bg-black/70 border border-white/15 rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-[var(--primary)]" />
          <div class="grid grid-cols-2 gap-2">
            <input id="goal-value" type="number" min="0" value="${g.value || 0}" placeholder="当前值"
              class="w-full bg-black/70 border border-white/15 rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-[var(--primary)]" />
            <input id="goal-target" type="number" min="0" value="${g.target || 0}" placeholder="目标值"
              class="w-full bg-black/70 border border-white/15 rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-[var(--primary)]" />
          </div>
          <div class="grid grid-cols-2 gap-2">
            <input id="goal-unit" type="text" maxlength="4" value="${(g.unit || '').replace(/"/g, '&quot;')}" placeholder="单位，如 点 / 次"
              class="w-full bg-black/70 border border-white/15 rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-[var(--primary)]" />
            <input id="goal-step" type="number" min="1" value="${g.step || 1}" placeholder="每次增加"
              class="w-full bg-black/70 border border-white/15 rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-[var(--primary)]" />
          </div>
        </div>`;
    }
    const modal = document.getElementById('modal-settings');
    modal.classList.remove('hidden');
    modal.style.display = 'flex';
    SoundFX.ding();
  },

  saveSettings() {
    const st = Store.state;
    const val = (id) => (document.getElementById(id) ? document.getElementById(id).value : '');
    st.goal = {
      title: (val('goal-title') || '').trim(),
      unit: (val('goal-unit') || '').trim(),
      value: Math.max(0, parseInt(val('goal-value'), 10) || 0),
      target: Math.max(0, parseInt(val('goal-target'), 10) || 0),
      step: Math.max(1, parseInt(val('goal-step'), 10) || 1)
    };
    Store.save();
    this.renderMainGoal();
    this.closeSettings();
    this.toast('主线目标已保存', 'ok');
  },

  closeSettings() {
    const modal = document.getElementById('modal-settings');
    if (!modal) return;
    modal.classList.add('hidden');
    modal.style.display = 'none';
  },

  exportData() {
    const payload = { app: 'host_system', version: 1, exportedAt: new Date().toISOString(), state: Store.state };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const d = new Date();
    const name = `宿主系统备份-${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}.json`;
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 3000);
    SoundFX.ding();
    this.toast('备份已导出：' + name, 'ok');
  },

  triggerImport() {
    const input = document.getElementById('import-file');
    if (!input) return;
    input.value = '';
    input.click();
  },

  importData(input) {
    const file = input && input.files && input.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      let data = null;
      try { data = JSON.parse(String(reader.result || '{}')); } catch (e) { data = null; }
      if (!data) { this.toast('文件不是合法 JSON，导入失败', 'warn'); return; }
      const state = data.state || data;
      if (!state || !Array.isArray(state.tasks)) {
        this.toast('备份文件缺少任务数据，导入失败', 'warn');
        return;
      }
      if (!confirm('导入将整体覆盖当前进度与任务库，确认继续？')) return;
      const base = Store.defaultState();
      Store.state = Object.assign(base, state, {
        stats: Object.assign(base.stats, state.stats || {}),
        tasks: state.tasks
      });
      Store.save();
      UI.applyStyle(Store.state.style || 'gold');
      UI.renderAll();
      UI.switchTab('host');
      SoundFX.levelUp();
      this.toast('导入成功，已整体覆盖本机进度', 'ok');
    };
    reader.readAsText(file);
  },

  showCompleteModal(task, leveledUp) {
    const st = Store.state;
    const nameEl = document.getElementById('ui-complete-task-name');
    if (nameEl) nameEl.textContent = task.title;

    const box = document.getElementById('ui-complete-rewards');
    if (box) {
      const rows = [];
      if (task.cat === 'life') {
        rows.push(`<div class="flex items-center justify-between"><span class="text-[var(--text-muted)]">生活秩序提升</span><b class="text-glow">+${task.days}%</b></div>`);
      }
      rows.push(`<div class="flex items-center justify-between"><span class="text-[var(--text-muted)]">阶位经验获取</span><b class="text-[var(--text-sub)]">+${task.exp} EXP</b></div>`);
      rows.push(`<div class="flex items-center justify-between"><span class="text-[var(--text-muted)]">累计破局次数</span><b class="text-[var(--text-sub)]">${st.completed} 次</b></div>`);
      if (leveledUp) rows.push(`<div class="pt-2 border-t border-white/10 text-center text-xs font-black text-glow">阶位晋升！获得 ${CONFIG.pointsPerLevel} 点五维自由属性点</div>`);
      box.innerHTML = rows.join('');
    }

    const modal = document.getElementById('modal-complete');
    modal.classList.remove('hidden');
    modal.style.display = 'flex';
    SoundFX.ding();
  },

  closeCompleteModal() {
    const modal = document.getElementById('modal-complete');
    modal.classList.add('hidden');
    modal.style.display = 'none';
  },

  toast(msg, type) {
    const box = document.getElementById('toast-container');
    if (!box) return;
    const color = type === 'ok' ? '#34d399' : type === 'warn' ? '#fbbf24' : '#94a3b8';
    const div = document.createElement('div');
    div.className = 'w-full text-center text-xs px-4 py-2 rounded-xl border backdrop-blur-md animate-modal-pop';
    div.style.borderColor = color + '77';
    div.style.background = 'rgba(0,0,0,0.82)';
    div.style.color = color;
    div.textContent = msg;
    box.appendChild(div);
    setTimeout(() => {
      div.style.transition = 'opacity .4s ease, transform .4s ease';
      div.style.opacity = '0';
      div.style.transform = 'translateY(-8px)';
      setTimeout(() => div.remove(), 420);
    }, 2000);
  }
};

/* ------------------------------------------------------------------------
   6. 背景粒子系统 Particles
   ------------------------------------------------------------------------ */
const Particles = {
  canvas: null,
  ctx: null,
  dots: [],
  raf: null,

  init() {
    this.canvas = document.getElementById('particle-canvas');
    if (!this.canvas) return;
    this.ctx = this.canvas.getContext('2d');
    this.resize();
    this.build();
    this.setColor();
    this.loop();

    window.addEventListener('resize', () => {
      this.resize();
      this.build();
    });
  },

  resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = window.innerWidth * dpr;
    this.canvas.height = window.innerHeight * dpr;
    this.canvas.style.width = window.innerWidth + 'px';
    this.canvas.style.height = window.innerHeight + 'px';
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  },

  build() {
    const count = Math.min(70, Math.floor(window.innerWidth / 8));
    this.dots = Array.from({ length: count }, () => ({
      x: Math.random() * window.innerWidth,
      y: Math.random() * window.innerHeight,
      r: Math.random() * 1.6 + 0.4,
      vy: -(Math.random() * 0.28 + 0.06),
      vx: (Math.random() - 0.5) * 0.18,
      a: Math.random() * 0.55 + 0.25,
      p: Math.random() * Math.PI * 2
    }));
  },

  setColor() {
    const cs = getComputedStyle(document.body);
    this.color = (cs.getPropertyValue('--particle-color') || '#facc15').trim();
  },

  loop() {
    if (!this.ctx) return;
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.ctx.clearRect(0, 0, w, h);

    this.dots.forEach(d => {
      d.x += d.vx;
      d.y += d.vy;
      d.p += 0.018;
      if (d.y < -10) d.y = h + 10;
      if (d.x < -10) d.x = w + 10;
      if (d.x > w + 10) d.x = -10;

      this.ctx.beginPath();
      this.ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
      this.ctx.fillStyle = this.color;
      this.ctx.globalAlpha = d.a * (0.55 + 0.45 * Math.sin(d.p));
      this.ctx.fill();
    });

    this.ctx.globalAlpha = 1;
    this.raf = requestAnimationFrame(() => this.loop());
  }
};

/* ------------------------------------------------------------------------
   7. 启动引导
   ------------------------------------------------------------------------ */
document.addEventListener('DOMContentLoaded', () => {
  Store.load();
  SoundFX.enabled = Store.state.sound !== false;

  const soundBtn = document.getElementById('btn-sound-toggle');
  if (soundBtn) soundBtn.textContent = SoundFX.enabled ? '🔊' : '🔇';

  UI.applyStyle(Store.state.style || 'gold');
  UI.renderAll();
  UI.switchTab('host');
  Particles.init();

  const boot = document.getElementById('modal-boot');
  if (boot) {
    boot.classList.remove('hidden');
    boot.style.display = 'flex';
  }

  document.addEventListener('click', () => SoundFX.init(), { once: true });
});
