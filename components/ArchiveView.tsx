'use client';

import type { HostState, PublicTaskRecord, TaskMedia } from '@/lib/host-data';
import { StatsView } from '@/components/StatsView';
import { MistakeView } from '@/components/MistakeView';
import { TaskPoolView, type TaskFormPayload } from '@/components/TaskPoolView';

export type ArchiveSubtab = 'tasks' | 'mistakes' | 'stats';
export type { TaskFormPayload };

interface ArchiveViewProps {
  state: HostState;
  subtab: ArchiveSubtab;
  onChangeSubtab: (subtab: ArchiveSubtab) => void;
  onAddTask: (payload: TaskFormPayload) => void;
  onEditTask: (id: number, patch: TaskFormPayload) => void;
  onDeleteTask: (id: number) => void;
  onJumpQueue: (id: number) => void;
  publicTasks: PublicTaskRecord[];
  publicLoading: boolean;
  publicError: string | null;
  onRefreshPublicTasks: () => void;
  onTogglePublic: (id: number) => void;
  onImportPublicTask: (record: PublicTaskRecord) => void;
  onUploadMedia?: (file: File) => Promise<{ ok: boolean; media?: TaskMedia; error?: string }>;
  onTriggerMistake: (id: number) => void;
  onAddMistake: (title: string, cost: number) => void;
  onEditMistake: (id: number, title: string, cost: number) => void;
  onDeleteMistake: (id: number) => void;
  onEditLedger: (id: number, title: string, amount: number) => void;
  onDeleteLedger: (id: number) => void;
}

export function ArchiveView({
  state,
  subtab,
  onChangeSubtab,
  onAddTask,
  onEditTask,
  onDeleteTask,
  onJumpQueue,
  publicTasks,
  publicLoading,
  publicError,
  onRefreshPublicTasks,
  onTogglePublic,
  onImportPublicTask,
  onUploadMedia,
  onTriggerMistake,
  onAddMistake,
  onEditMistake,
  onDeleteMistake,
  onEditLedger,
  onDeleteLedger
}: ArchiveViewProps) {
  return (
    <section className="space-y-3">
      {/* 子视图切换 */}
      <div className="grid grid-cols-3 gap-1.5 bg-panel-bg p-1 rounded-xl border border-line">
        <button
          type="button"
          onClick={() => onChangeSubtab('tasks')}
          className={`min-h-[40px] py-2 rounded-lg text-xs transition-colors ${
            subtab === 'tasks'
              ? 'font-bold bg-primary text-btn-ink'
              : 'font-medium text-text-sub hover:text-text-main'
          }`}
        >
          指令池 (<span className="font-hud tabular-hud">{state.tasks.length}</span>)
        </button>
        <button
          type="button"
          onClick={() => onChangeSubtab('mistakes')}
          className={`min-h-[40px] py-2 rounded-lg text-xs transition-colors ${
            subtab === 'mistakes'
              ? 'font-bold bg-primary text-btn-ink'
              : 'font-medium text-text-sub hover:text-text-main'
          }`}
        >
          违纪项 (<span className="font-hud tabular-hud">{state.mistakes.length}</span>)
        </button>
        <button
          type="button"
          onClick={() => onChangeSubtab('stats')}
          className={`min-h-[40px] py-2 rounded-lg text-xs transition-colors ${
            subtab === 'stats'
              ? 'font-bold bg-primary text-btn-ink'
              : 'font-medium text-text-sub hover:text-text-main'
          }`}
        >
          周月报
        </button>
      </div>

      {subtab === 'stats' ? (
        <StatsView
          state={state}
          onEditLedger={onEditLedger}
          onDeleteLedger={onDeleteLedger}
        />
      ) : subtab === 'mistakes' ? (
        <MistakeView
          mistakes={state.mistakes}
          ledger={state.ledger}
          onTrigger={onTriggerMistake}
          onAdd={onAddMistake}
          onEdit={onEditMistake}
          onDelete={onDeleteMistake}
        />
      ) : (
        <TaskPoolView
          tasks={state.tasks}
          ledger={state.ledger}
          currentTaskId={state.currentTaskId}
          deferredTaskIds={state.deferredTaskIds}
          onAddTask={onAddTask}
          onEditTask={onEditTask}
          onDeleteTask={onDeleteTask}
          onJumpQueue={onJumpQueue}
          publicTasks={publicTasks}
          publicLoading={publicLoading}
          publicError={publicError}
          onRefreshPublicTasks={onRefreshPublicTasks}
          onTogglePublic={onTogglePublic}
          onImportPublicTask={onImportPublicTask}
          onUploadMedia={onUploadMedia}
        />
      )}
    </section>
  );
}
