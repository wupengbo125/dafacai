export type StyleTheme = 'gold' | 'cyber';

export interface TaskItem {
  id: number;
  title: string;
  desc: string;
  minutes: number;
  coins: number;
  completedCount?: number;
}

export interface RewardItem {
  id: number;
  title: string;
  cost: number;
  redeemedCount: number;
}

export interface HostState {
  name: string;
  style: StyleTheme;
  sound: boolean;
  syncRate: number;
  coins: number;
  completed: number;
  streak: number;
  directiveSeq: number;
  currentTaskId: number;
  pendingPenalty: string | null;
  tasks: TaskItem[];
  rewards: RewardItem[];
  booted: boolean;
}

export const CONFIG = {
  storageKey: 'host_system_state_v2',
  legacyStorageKey: 'host_system_state_v1',
  skipPenaltySync: 10
} as const;

export const PENALTY_POOL: string[] = [
  '原地完成 20 个标准深蹲，立即激活下肢循环',
  '闭眼端坐，专注深呼吸 3 分钟，切断惰性惯性',
  '起身喝一杯温水，远离屏幕站立 2 分钟',
  '做 15 个俯卧撑（或靠墙俯卧撑），唤醒交感神经'
];

export const DEFAULT_TASKS: TaskItem[] = [
  {
    id: 1,
    title: '正念冥想 10 分钟',
    desc: '找安静位置坐直，闭眼将注意力锚定在呼吸出入上，走神时温和拉回，不评判。',
    minutes: 10,
    coins: 20,
    completedCount: 0
  },
  {
    id: 2,
    title: '站桩 20 分钟（含完整收功）',
    desc: '松肩沉肘，双膝微屈，呼吸自然绵长。20 分钟结束后必须搓手浴面收功。',
    minutes: 20,
    coins: 30,
    completedCount: 0
  },
  {
    id: 3,
    title: '完整练完八部金刚功一套',
    desc: '从第一部到第八部完整不省略，动作到位、呼吸同步，收功不可跳过。',
    minutes: 15,
    coins: 25,
    completedCount: 0
  },
  {
    id: 4,
    title: '按摩太溪穴 4 分钟',
    desc: '内踝尖与跟腱之间凹陷处，左右两侧各按揉 2 分钟，酸胀为度，引火归元。',
    minutes: 4,
    coins: 12,
    completedCount: 0
  },
  {
    id: 5,
    title: '30 分钟力量 + 有氧训练',
    desc: '力量 20 分钟 + 有氧 10 分钟，全程不刷手机，练完补充水分。',
    minutes: 30,
    coins: 40,
    completedCount: 0
  },
  {
    id: 6,
    title: '颈椎与腰椎针对性拉伸 12 分钟',
    desc: '针对久坐部位做深度拉伸，重点放松斜方肌、胸椎与髂腰肌。',
    minutes: 12,
    coins: 18,
    completedCount: 0
  },
  {
    id: 7,
    title: '23:30 前熄灯入睡',
    desc: '22:45 起停止一切信息输入，手机放远，23:30 前躺平闭眼。',
    minutes: 0,
    coins: 30,
    completedCount: 0
  },
  {
    id: 8,
    title: '深度专注推进核心事项 45 分钟',
    desc: '屏蔽社交与无关网页，只盯住当下最关键的一件事连续输出 45 分钟。',
    minutes: 45,
    coins: 45,
    completedCount: 0
  }
];

export const DEFAULT_REWARDS: RewardItem[] = [
  { id: 1, title: '无罪恶感娱乐 / 刷剧 1 小时', cost: 60, redeemedCount: 0 },
  { id: 2, title: '奖励自己一杯喜欢的饮品 / 咖啡', cost: 40, redeemedCount: 0 },
  { id: 3, title: '周末看一场电影或吃顿大餐', cost: 150, redeemedCount: 0 }
];

export function createDefaultState(): HostState {
  return {
    name: '宿主',
    style: 'gold',
    sound: true,
    syncRate: 60,
    coins: 0,
    completed: 0,
    streak: 0,
    directiveSeq: 1,
    currentTaskId: 1,
    pendingPenalty: null,
    tasks: DEFAULT_TASKS.map((t) => ({ ...t })),
    rewards: DEFAULT_REWARDS.map((r) => ({ ...r })),
    booted: false
  };
}

export function loadHostState(): HostState {
  const base = createDefaultState();
  try {
    const rawV2 = JSON.parse(localStorage.getItem(CONFIG.storageKey) || 'null');
    if (rawV2 && typeof rawV2 === 'object') {
      const merged: HostState = {
        ...base,
        ...rawV2,
        style: rawV2.style === 'cyber' ? 'cyber' : 'gold',
        syncRate: Math.max(0, Math.min(100, Number(rawV2.syncRate ?? base.syncRate))),
        coins: Math.max(0, Number(rawV2.coins ?? 0)),
        tasks: Array.isArray(rawV2.tasks) && rawV2.tasks.length > 0 ? rawV2.tasks : base.tasks,
        rewards: Array.isArray(rawV2.rewards) ? rawV2.rewards : base.rewards
      };
      if (!merged.tasks.some((t) => t.id === merged.currentTaskId)) {
        merged.currentTaskId = merged.tasks[0]?.id ?? 1;
      }
      return merged;
    }

    // 兼容迁移 v1 用户的称谓、风格与自定义任务
    const rawV1 = JSON.parse(localStorage.getItem(CONFIG.legacyStorageKey) || 'null');
    if (rawV1 && typeof rawV1 === 'object') {
      const customV1: TaskItem[] = Array.isArray(rawV1.tasks)
        ? rawV1.tasks
            .filter((t: { id?: number }) => t && (t.id ?? 0) > 30)
            .map((t: { id: number; title: string; desc?: string; exp?: number }) => ({
              id: t.id,
              title: t.title,
              desc: t.desc || '按系统指令完成本项行动。',
              minutes: 15,
              coins: Math.max(10, Number(t.exp ?? 20)),
              completedCount: 0
            }))
        : [];
      return {
        ...base,
        name: rawV1.name || base.name,
        style: rawV1.style === 'cyber' ? 'cyber' : 'gold',
        sound: rawV1.sound !== false,
        tasks: base.tasks.concat(customV1)
      };
    }

    return base;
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
