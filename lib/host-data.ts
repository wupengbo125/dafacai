// @ts-nocheck -- copied from dafacai feat/qianzhuang-skin; typechecked under the branch tsconfig.
import {
  ALL_WEEKDAYS,
  CONFIG,
  calcTaskReward,
  createDefaultState,
  normalizeHostState,
  normalizeStyleTheme,
  normalizeThemeMode,
  round2,
  type HostState,
  type RepeatMode,
  type TaskItem
} from './host-domain';

export * from './host-domain';
export * from './cosmetics';

// ── 浏览器 localStorage 适配层 ─────────────────────────────────────

export function hasLocalHostState(): boolean {
  try {
    return Boolean(localStorage.getItem(CONFIG.storageKey));
  } catch {
    return false;
  }
}

export function loadHostState(): HostState {
  const base = createDefaultState();
  try {
    const rawV2 = JSON.parse(localStorage.getItem(CONFIG.storageKey) || 'null');
    if (rawV2 && typeof rawV2 === 'object') {
      const merged = normalizeHostState(rawV2);
      saveHostState(merged);
      return merged;
    }

    // 兼容迁移 v1 用户的称谓、风格与自定义任务
    const rawV1 = JSON.parse(localStorage.getItem(CONFIG.legacyStorageKey) || 'null');
    if (rawV1 && typeof rawV1 === 'object') {
      const customV1: TaskItem[] = Array.isArray(rawV1.tasks)
        ? rawV1.tasks
            .filter((t: { id?: number }) => t && (t.id ?? 0) > 30)
            .map((t: { id: number; title: string; desc?: string; exp?: number }) => {
              const total = Math.max(10, Number(t.exp ?? 20));
              const ratePerMin = round2(total / 15);
              return {
                id: t.id,
                title: t.title,
                desc: t.desc || '按系统指令完成本项行动。',
                minutes: 15,
                ratePerMin,
                coins: calcTaskReward(ratePerMin, 15),
                startTime: '06:00',
                endTime: '23:00',
                weekdays: [...ALL_WEEKDAYS],
                repeatMode: 'once' as RepeatMode,
                completedCount: 0
              };
            })
        : [];
      return {
        ...base,
        name: rawV1.name || base.name,
        themeMode: normalizeThemeMode(undefined, rawV1.style),
        style: normalizeStyleTheme(rawV1.style),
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
