export type StyleTheme = 'gold' | 'cyber';
export type TaskCategory = 'wealth' | 'health' | 'life';
export type StatKey = 'mind' | 'know' | 'order' | 'energy' | 'exec';

export interface TaskItem {
  id: number;
  cat: TaskCategory;
  title: string;
  days: number;
  exp: number;
  desc: string;
  prompt: string;
}

export interface HostGoal {
  title: string;
  unit: string;
  value: number;
  target: number;
  step: number;
}

export interface HostState {
  name: string;
  style: StyleTheme;
  sound: boolean;
  level: number;
  exp: number;
  statPoints: number;
  stats: Record<StatKey, number>;
  goal: HostGoal;
  lifeScore: number;
  completed: number;
  currentTaskId: number;
  directiveSeq: number;
  tasks: TaskItem[];
  booted: boolean;
}

export interface LevelDef {
  lv: number;
  title: string;
  need: number;
  desc: string;
}

export const CONFIG = {
  storageKey: 'host_system_state_v1',
  baseLifeScore: 45,
  maxStatPerDim: 10,
  expPerCompleted: 20,
  pointsPerLevel: 2
} as const;

export const CATEGORY_META: Record<
  TaskCategory,
  { label: string; colorVar: string; fallbackHex: string; unit: string }
> = {
  wealth: { label: '项目破局', colorVar: 'var(--accent-wealth)', fallbackHex: '#f59e0b', unit: '天' },
  health: { label: '体能重塑', colorVar: 'var(--accent-health)', fallbackHex: '#10b981', unit: '天' },
  life: { label: '生活打理', colorVar: 'var(--accent-life)', fallbackHex: '#a78bfa', unit: '%' }
};

export const STAT_META: Array<{
  key: StatKey;
  name: string;
  icon: string;
  color: string;
  desc: string;
}> = [
  { key: 'mind', name: '心性', icon: '❖', color: '#60a5fa', desc: '抗干扰与情绪稳定' },
  { key: 'know', name: '学识', icon: '✧', color: '#c084fc', desc: '认知升级与技术复利' },
  { key: 'order', name: '秩序', icon: '⛬', color: '#fb7185', desc: '生活秩序与自律强度' },
  { key: 'energy', name: '精力', icon: '♛', color: '#34d399', desc: '体能与恢复力' },
  { key: 'exec', name: '执行', icon: '◈', color: 'var(--accent-wealth)', desc: '把想法落成结果的能力' }
];

export const LEVELS: LevelDef[] = [
  { lv: 1, title: '拖延困局者', need: 0, desc: '被碎片信息与逃避心理支配，行动力极低。' },
  { lv: 2, title: '觉醒见习者', need: 100, desc: '初次察觉时间黑洞，开始尝试最小行动。' },
  { lv: 3, title: '自律执行者', need: 240, desc: '可完成单日核心任务，仍需外部节奏驱动。' },
  { lv: 4, title: '节奏掌控者', need: 420, desc: '能稳定维持一周行动节奏，注意力显著回收。' },
  { lv: 5, title: '破局攻坚者', need: 650, desc: '具备连续攻坚能力，项目推进不再卡壳。' },
  { lv: 6, title: '复利积累者', need: 920, desc: '开始享受复利：技能、资产与体能同步抬升。' },
  { lv: 7, title: '资产构建者', need: 1250, desc: '被动收入雏形成型，时间价值被显性放大。' },
  { lv: 8, title: '系统运营者', need: 1650, desc: '以系统而非意志力运转生活，波动被抹平。' },
  { lv: 9, title: '自由临界者', need: 2100, desc: '发财与体能巅峰仅剩最后一层壁垒。' },
  { lv: 10, title: '自由掌控者', need: 2600, desc: '时间、健康与资产全部回归自身掌控。' }
];

export const DEFAULT_TASKS: TaskItem[] = [
  { id: 1, cat: 'wealth', title: '攻克拖延已久的项目核心模块（推进60分钟）', days: 8, exp: 20, desc: '关闭无关网页与社交消息，锁定当前卡壳最久的核心模块，连续专注推进 60 分钟并提交阶段成果。', prompt: '【叮！】检测到该项目节点已长期拖延，立即破局可显著推进主线目标！' },
  { id: 2, cat: 'wealth', title: '清空一处长期占用心智的技术债', days: 6, exp: 20, desc: '选一处最常被绕开的坑，一次性补齐：补测试、补文档或直接重构删除。', prompt: '【叮！】技术债利息以注意力计价。' },
  { id: 3, cat: 'health', title: '完成30分钟力量+有氧训练', days: 6, exp: 20, desc: '力量 20 分钟（下肢+推拉各 2 组），有氧 10 分钟，全程不刷手机。', prompt: '【叮！】体能是一切长期计划的物理底座。' },
  { id: 4, cat: 'health', title: '23:30前入睡并保证7小时睡眠', days: 8, exp: 20, desc: '22:45 起停止一切信息输入，23:15 熄灯，次日不补觉、不赖床。', prompt: '【叮！】熬夜正在抵消你全部日间努力。' },
  { id: 5, cat: 'health', title: '完整练完八部金刚功一套', days: 5, exp: 15, desc: '从第一部到第八部完整不省略，呼吸与动作同步，收功步骤不可跳过。', prompt: '【叮！】省略收功等于把补进去的阳气又散掉。' },
  { id: 6, cat: 'health', title: '站桩20分钟且不省略收功', days: 5, exp: 15, desc: '保持松肩沉肘，呼吸自然，20 分钟后完整收功、搓手浴面。', prompt: '【叮！】站桩是把上浮的火气往下引的捷径。' },
  { id: 7, cat: 'health', title: '完成一次40分钟快走或慢跑', days: 4, exp: 15, desc: '心率维持在有氧区间，全程不中断，结束后拉伸 5 分钟。', prompt: '【叮！】有氧是清除代谢废物的最低成本手段。' },
  { id: 8, cat: 'health', title: '做一次颈椎与腰椎针对性拉伸', days: 5, exp: 10, desc: '针对久坐部位做 15 分钟拉伸，重点放松斜方肌与髂腰肌。', prompt: '【叮！】久坐损伤是复利型的，越早干预越便宜。' },
  { id: 9, cat: 'life', title: '清理桌面与房间恢复空间秩序', days: 8, exp: 15, desc: '清空桌面杂物、归位工具、丢弃无用纸张，让视线范围内无干扰项。', prompt: '【叮！】外部混乱会按 1:1 复刻为内部混乱。' },
  { id: 10, cat: 'life', title: '整理一次数字文件与相册', days: 4, exp: 15, desc: '清理下载目录、归档截图、删除重复照片，建立统一命名规则。', prompt: '【叮！】数字垃圾同样在消耗检索效率。' },
  { id: 11, cat: 'life', title: '为下周安排一次完整的时间块规划', days: 5, exp: 20, desc: '把下周核心任务提前锁定到具体时间块，预留缓冲，不留空白日。', prompt: '【叮！】没有时间块的计划，只是愿望清单。' },
  { id: 12, cat: 'life', title: '处理一件拖延超过一月的生活事项', days: 7, exp: 25, desc: '挑出拖延最久的那件事，今天只做第一步，把它从“待办”变成“进行中”。', prompt: '【叮！】超过一月的拖延，已成为心理负债。' },
  { id: 13, cat: 'health', title: '按摩太溪穴 2 分钟', days: 4, exp: 15, desc: '内踝尖与跟腱之间的凹陷处，两侧各按揉 2 分钟，酸胀为度，睡前做最佳。', prompt: '【叮！】肾经原穴已就位，引火归元——上热下寒宿主的每日必修。' }
];

export function createDefaultState(): HostState {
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
    tasks: DEFAULT_TASKS.map((t) => ({ ...t })),
    booted: false
  };
}

export function loadHostState(): HostState {
  const base = createDefaultState();
  try {
    const raw = JSON.parse(localStorage.getItem(CONFIG.storageKey) || 'null');
    if (!raw || typeof raw !== 'object') return base;

    const merged: HostState = {
      ...base,
      ...raw,
      style: raw.style === 'cyber' ? 'cyber' : 'gold',
      stats: { ...base.stats, ...(raw.stats || {}) },
      goal: { ...base.goal, ...(raw.goal || {}) },
      tasks: base.tasks
    };

    const rawTasks: TaskItem[] = Array.isArray(raw.tasks) ? raw.tasks : [];
    const customTasks = rawTasks.filter((t) => t && t.id > 30);
    merged.tasks = DEFAULT_TASKS.map((t) => ({ ...t })).concat(customTasks);
    if (!merged.tasks.some((t) => t.id === merged.currentTaskId)) {
      merged.currentTaskId = 1;
    }
    return merged;
  } catch {
    return base;
  }
}

export function saveHostState(state: HostState): void {
  try {
    localStorage.setItem(CONFIG.storageKey, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors
  }
}

export function getLevelInfo(exp: number): { cur: LevelDef; next: LevelDef | null } {
  let cur = LEVELS[0];
  let next: LevelDef | null = LEVELS[1];
  for (let i = 0; i < LEVELS.length; i++) {
    if (exp >= LEVELS[i].need) {
      cur = LEVELS[i];
      next = LEVELS[i + 1] || null;
    }
  }
  return { cur, next };
}
