'use client';

// 「我的」个人中心：按网易云音乐「我的」的结构——只放身份与资产入口，
// 资产以入口卡呈现，点进去才是完整列表（指令管理子页在 HostSystemApp）。
import {
  ACCENT_OPTIONS,
  SOUND_OPTIONS,
  SPIRIT_OPTIONS,
  formatCompactAmount,
  getNextWealthRank,
  getSoundOption,
  getSpiritOption,
  getThemeOption,
  getWealthRank,
  isSoundUnlocked,
  isSpiritUnlocked,
  isThemeUnlocked,
  type SoundTheme,
  type SpiritKey,
  type StyleTheme,
  type TaskItem
} from '@/lib/host-data';
import type { SyncStatus } from '@/lib/cloud-sync';
import { useResolvedMediaUrl } from '@/lib/assets';
import { SpiritAvatar } from '@/components/SpiritCompanion';
import { IconChevronRight, IconLink } from '@/components/Icons';
import { isBuiltinTaskDemoUrl } from '@/components/TaskMediaStage';
import type { SettingsGroup } from '@/components/SettingsModal';
import type { TaskVisibilityFilter } from '@/components/TaskPoolView';

export interface MineViewProps {
  hostName: string;
  coins: number;
  streak: number;
  completed: number;
  tasks: TaskItem[];
  spirit: SpiritKey | null;
  styleTheme: StyleTheme;
  soundEnabled: boolean;
  soundTheme: SoundTheme;
  syncStatus: SyncStatus;
  username: string | null;
  onOpenTasks: (filter: TaskVisibilityFilter) => void;
  onOpenSettings: (group: SettingsGroup) => void;
  onLogout: () => void;
}

function taskAvatarChar(title: string): string {
  const trimmed = title.trim();
  const cjkOrAlpha = trimmed.match(/[\u4e00-\u9fffA-Za-z]/);
  if (cjkOrAlpha) return cjkOrAlpha[0].toUpperCase();
  return trimmed.slice(0, 1) || '令';
}

/** 资产卡封面拼贴的一格：有演示图用图，没有用宋体首字签。 */
function CoverTile({ task, fallbackChar }: { task?: TaskItem; fallbackChar: string }) {
  const media = task?.media;
  const resolvedUrl = useResolvedMediaUrl(media?.url ?? '');
  return (
    <span className="qz-cover-tile" aria-hidden="true">
      {task && media?.kind === 'image' ? (
        <img
          src={resolvedUrl ?? undefined}
          alt=""
          loading="lazy"
          className={`w-full h-full object-contain p-0.5 ${
            isBuiltinTaskDemoUrl(media.url) ? 'task-demo-ink task-media-paper' : ''
          }`}
        />
      ) : task && media?.kind === 'video' ? (
        <video
          src={resolvedUrl ?? undefined}
          muted
          loop
          playsInline
          autoPlay
          className="w-full h-full object-cover"
        />
      ) : task && media?.kind === 'link' ? (
        <IconLink className="w-3.5 h-3.5 text-text-muted" />
      ) : (
        <span className="qz-cover-char">{task ? taskAvatarChar(task.title) : fallbackChar}</span>
      )}
    </span>
  );
}

export function MineView({
  hostName,
  coins,
  streak,
  completed,
  tasks,
  spirit,
  styleTheme,
  soundEnabled,
  soundTheme,
  syncStatus,
  username,
  onOpenTasks,
  onOpenSettings,
  onLogout
}: MineViewProps) {
  const rank = getWealthRank(coins);
  const nextRank = getNextWealthRank(coins);
  const nextGap = nextRank ? Math.max(0, nextRank.minCoins - coins) : 0;
  const rankProgress = (() => {
    if (!nextRank) return 1;
    if (!Number.isFinite(rank.minCoins)) return coins >= 0 ? 1 : 0;
    const span = nextRank.minCoins - rank.minCoins;
    if (span <= 0) return 0;
    return Math.min(1, Math.max(0, (coins - rank.minCoins) / span));
  })();

  const publicCount = tasks.filter((t) => !t.sourcePublicId && t.isPublic).length;
  const importedCount = tasks.filter((t) => t.sourcePublicId).length;
  const privateCount = tasks.length - publicCount - importedCount;
  // 封面拼贴优先放带演示图的指令，一眼认得出是自己的资产。
  const coverTasks = [...tasks]
    .sort((a, b) => Number(Boolean(b.media)) - Number(Boolean(a.media)))
    .slice(0, 4);
  const previewTitles = tasks.slice(0, 3).map((t) => t.title).join(' · ');

  const unlockedSpirits = SPIRIT_OPTIONS.filter((o) => isSpiritUnlocked(o.key, coins)).length;
  const unlockedSkins = ACCENT_OPTIONS.filter((o) => isThemeUnlocked(o.key, coins)).length;
  const unlockedSounds = SOUND_OPTIONS.filter((o) => isSoundUnlocked(o.key, coins)).length;

  const syncLabel =
    syncStatus === 'synced' ? '已同步' : syncStatus === 'syncing' ? '同步中' : '本地存档';

  const unlockTiles: {
    group: SettingsGroup;
    seal: string;
    title: string;
    current: string;
    count: string;
  }[] = [
    {
      group: 'spirit',
      seal: '灵',
      title: '伴行灵兽',
      current: spirit ? getSpiritOption(spirit).label : '未伴行',
      count: `已解锁 ${unlockedSpirits}/${SPIRIT_OPTIONS.length}`
    },
    {
      group: 'appearance',
      seal: '肤',
      title: '界面皮肤',
      current: getThemeOption(styleTheme).label,
      count: `已解锁 ${unlockedSkins}/${ACCENT_OPTIONS.length}`
    },
    {
      group: 'sound',
      seal: '音',
      title: '提示音',
      current: soundEnabled ? getSoundOption(soundTheme).label : '已关闭',
      count: `已解锁 ${unlockedSounds}/${SOUND_OPTIONS.length}`
    }
  ];

  const settingRows: { group: SettingsGroup; title: string; sub: string; value: string }[] = [
    { group: 'name', title: '宿主称谓', sub: '系统怎么称呼你', value: hostName || '宿主' },
    { group: 'data', title: '同步与备份', sub: username ? `账号「${username}」· API token · 备份` : 'API token 账号 · 点此绑定用户名', value: syncLabel },
    { group: 'data', title: 'AI 模板与重置', sub: '复制接入说明 · 恢复初始', value: '' }
  ];

  return (
    <div className="space-y-3">
      {!username && (
        <button
          type="button"
          onClick={() => onOpenSettings('data')}
          className="qz-bind-banner"
          aria-label="绑定用户名和密码，以后不用记密钥"
        >
          <span className="qz-entry-seal is-red" aria-hidden="true">绑</span>
          <span className="flex-1 min-w-0 text-left">
            <span className="block text-[14.5px] font-bold text-text-main">
              绑定用户名和密码
            </span>
            <span className="block text-[12px] text-text-muted mt-0.5">
              你现在用 API token 登录，绑定用户名只是多一种登录方式，同一份数据，token 继续可用
            </span>
          </span>
          <span className="qz-asset-chevron" aria-hidden="true">
            <IconChevronRight className="w-4 h-4" />
          </span>
        </button>
      )}
      {/* 身份头：头像 + 称谓 + 等级，下方三格身份数据 */}
      <div className="qz-host-ticket">
        <div className="flex items-center gap-3.5">
          {spirit ? (
            <span className="qz-host-avatar">
              <SpiritAvatar spirit={spirit} size={58} />
            </span>
          ) : (
            <span className="qz-host-seal" aria-hidden="true">
              {(hostName || '宿').slice(0, 1)}
            </span>
          )}
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="qz-host-name">{hostName || '宿主'}</span>
              <span className="qz-rank-pill">{rank.label}</span>
            </div>
            <div className="qz-page-sub">
              {spirit
                ? `系统精灵「${getSpiritOption(spirit).label}」伴行中`
                : '尚未选择伴行灵兽'}
            </div>
          </div>
          <span className="qz-sync-pill shrink-0">{syncLabel}</span>
        </div>

        <div className="qz-perf" aria-hidden="true" />

        <div className="qz-mine-stats">
          <div>
            <div className="qz-mine-stat-value font-hud tabular-hud">
              ¥{coins.toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </div>
            <div className="qz-mine-stat-label">余 额</div>
          </div>
          <div>
            <div className="qz-mine-stat-value font-hud tabular-hud">{streak} 天</div>
            <div className="qz-mine-stat-label">连 胜</div>
          </div>
          <div>
            <div className="qz-mine-stat-value font-hud tabular-hud">{completed} 笔</div>
            <div className="qz-mine-stat-label">已执行</div>
          </div>
        </div>

        <div className="mt-3">
          <div className="flex items-center justify-between text-[11px] text-text-muted">
            <span>
              {nextRank
                ? `距「${nextRank.label}」还差 ¥${formatCompactAmount(nextGap)}`
                : '已达最高等级'}
            </span>
            {nextRank && <span className="font-hud tabular-hud">{nextRank.tierTag}</span>}
          </div>
          <div className="qz-rank-bar" aria-hidden="true">
            <span style={{ width: `${Math.round(rankProgress * 100)}%` }} />
          </div>
        </div>
      </div>

      {/* 资产入口：我的指令大卡，点进去才是完整列表 */}
      <div className="qz-asset-card">
        <button
          type="button"
          onClick={() => onOpenTasks('all')}
          className="qz-asset-main"
          aria-label={`我的指令，共 ${tasks.length} 条，打开指令管理`}
        >
          <span className="qz-cover-grid">
            {[0, 1, 2, 3].map((i) => (
              <CoverTile
                key={i}
                task={coverTasks[i]}
                fallbackChar={['令', '赏', '金', '财'][i] ?? '令'}
              />
            ))}
          </span>
          <span className="flex-1 min-w-0 text-left">
            <span className="qz-asset-title block">我的指令</span>
            <span className="block text-[12px] text-text-muted mt-1 font-hud tabular-hud">
              共 {tasks.length} 条 · 私有 {privateCount} · 已公开 {publicCount}
              {importedCount > 0 ? ` · 已导入 ${importedCount}` : ''}
            </span>
            {previewTitles && (
              <span className="block text-[12px] text-text-sub mt-1.5 truncate">
                {previewTitles}
              </span>
            )}
          </span>
          <span className="qz-asset-chevron" aria-hidden="true">
            <IconChevronRight className="w-4 h-4" />
          </span>
        </button>

        <div className="qz-perf" aria-hidden="true" />

        <div className="grid grid-cols-2">
          <button
            type="button"
            onClick={() => onOpenTasks('public')}
            className="qz-asset-sub"
            aria-label={`我发布的，${publicCount} 条已公开指令`}
          >
            <span className="qz-entry-seal is-red is-sm" aria-hidden="true">公</span>
            <span className="flex-1 min-w-0 text-left">
              <span className="qz-counter-title block">我发布的</span>
              <span className="block text-[11px] text-text-muted mt-0.5 font-hud tabular-hud">
                已公开 {publicCount} 条 · 在发现里
              </span>
            </span>
            <span className="text-text-muted text-sm" aria-hidden="true">›</span>
          </button>
          <button
            type="button"
            onClick={() => onOpenTasks('imported')}
            className="qz-asset-sub is-divided"
            aria-label={`已导入，${importedCount} 条从发现导入的指令`}
          >
            <span className="qz-entry-seal is-sm" aria-hidden="true">收</span>
            <span className="flex-1 min-w-0 text-left">
              <span className="qz-counter-title block">已导入</span>
              <span className="block text-[11px] text-text-muted mt-0.5 font-hud tabular-hud">
                从发现收录 {importedCount} 条
              </span>
            </span>
            <span className="text-text-muted text-sm" aria-hidden="true">›</span>
          </button>
        </div>
      </div>

      {/* 解锁成就入口 */}
      <div className="grid grid-cols-3 gap-2.5">
        {unlockTiles.map((tile) => (
          <button
            key={tile.group}
            type="button"
            onClick={() => onOpenSettings(tile.group)}
            className="qz-unlock-tile"
            aria-label={`${tile.title}，${tile.count}，当前${tile.current}`}
          >
            <span className="qz-entry-seal" aria-hidden="true">{tile.seal}</span>
            <span className="qz-counter-title block mt-2">{tile.title}</span>
            <span className="block text-[11px] text-text-muted mt-0.5 truncate">{tile.current}</span>
            <span className="block text-[11px] font-semibold text-glow mt-1 font-hud tabular-hud">
              {tile.count}
            </span>
          </button>
        ))}
      </div>

      {/* 设置入口行 */}
      <div className="qz-counter-list">
        {settingRows.map((row) => (
          <button
            key={row.title}
            type="button"
            onClick={() => onOpenSettings(row.group)}
            className="qz-counter-row qz-row-compact"
          >
            <span className="qz-counter-dot" aria-hidden="true" />
            <span className="flex-1 min-w-0 text-left">
              <span className="qz-counter-title block">{row.title}</span>
              <span className="block text-[11px] text-text-muted mt-0.5">{row.sub}</span>
            </span>
            {row.value && (
              <span className="text-[12px] text-text-muted truncate max-w-[96px]">{row.value}</span>
            )}
            <span className="text-text-muted text-sm" aria-hidden="true">›</span>
          </button>
        ))}
      </div>

      <button
        type="button"
        onClick={onLogout}
        className="qz-logout-btn"
        aria-label={username ? `退出登录（当前账号 ${username}）` : '退出登录'}
      >
        退出登录{username ? `（${username}）` : ''}
      </button>
    </div>
  );
}
