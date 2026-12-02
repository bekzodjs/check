'use client';

import clsx from 'clsx';
import { Calendar, GripVertical } from 'lucide-react';
import { useState } from 'react';
import { Avatar, OverdueBadge, PriorityBadge } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { canChangeStatus, fmtDate, initials, STATUS_LABEL, STATUS_STYLE, STATUSES } from '@/lib/format';
import type { Task, TaskStatus } from '@/lib/types';

/**
 * Kanban board with 4 status columns.
 * Desktop: HTML5 drag & drop between columns.
 * Touch devices: each card has a compact "move to" select (drag & drop is unreliable on mobile).
 */
export function KanbanBoard({
  tasks,
  onMove,
  onOpen,
}: {
  tasks: Task[];
  onMove: (task: Task, status: TaskStatus) => void;
  onOpen: (task: Task) => void;
}) {
  const { user } = useAuth();
  const [dragId, setDragId] = useState<string | null>(null);
  const [over, setOver] = useState<TaskStatus | null>(null);

  const drop = (status: TaskStatus) => {
    const task = tasks.find((t) => t.id === dragId);
    setDragId(null);
    setOver(null);
    if (task && task.status !== status) onMove(task, status);
  };

  return (
    <div className="scroll-thin -mx-4 flex snap-x snap-mandatory gap-4 overflow-x-auto px-4 pb-4 sm:mx-0 sm:px-0 lg:grid lg:grid-cols-4 lg:overflow-visible">
      {STATUSES.map((status) => {
        const items = tasks.filter((t) => t.status === status);
        return (
          <section
            key={status}
            aria-label={STATUS_LABEL[status]}
            onDragOver={(e) => {
              if (!dragId) return;
              e.preventDefault();
              setOver(status);
            }}
            onDragLeave={() => setOver((o) => (o === status ? null : o))}
            onDrop={(e) => {
              e.preventDefault();
              drop(status);
            }}
            className={clsx(
              'flex w-[82vw] shrink-0 snap-start flex-col rounded-xl border bg-slate-100/70 transition sm:w-[320px] lg:w-auto',
              over === status ? 'border-brand-400 bg-brand-50/60' : 'border-transparent',
            )}
          >
            <header className="flex items-center gap-2 px-3 pb-2 pt-3">
              <span className={clsx('h-2.5 w-2.5 rounded-full', STATUS_STYLE[status].dot)} />
              <h3 className="text-sm font-semibold text-slate-700">{STATUS_LABEL[status]}</h3>
              <span className="ml-auto rounded-full bg-white px-2 py-0.5 text-xs font-medium text-slate-500">{items.length}</span>
            </header>
            <div className="flex min-h-[140px] flex-1 flex-col gap-2 px-2 pb-3">
              {items.length === 0 && (
                <p className="rounded-lg border border-dashed border-slate-300 py-6 text-center text-xs text-slate-400">Bo‘sh</p>
              )}
              {items.map((t) => {
                const movable = !!user && canChangeStatus(t, user);
                return (
                  <article
                    key={t.id}
                    draggable={movable}
                    onDragStart={(e) => {
                      setDragId(t.id);
                      e.dataTransfer.effectAllowed = 'move';
                      e.dataTransfer.setData('text/plain', t.id);
                    }}
                    onDragEnd={() => {
                      setDragId(null);
                      setOver(null);
                    }}
                    className={clsx(
                      'group rounded-lg border bg-white p-3 shadow-sm transition hover:shadow',
                      t.is_overdue ? 'border-rose-200' : 'border-slate-200',
                      movable && 'cursor-grab active:cursor-grabbing',
                      dragId === t.id && 'opacity-50',
                    )}
                  >
                    <div className="flex items-start gap-1">
                      <button onClick={() => onOpen(t)} className="min-w-0 flex-1 text-left">
                        <p className="line-clamp-2 text-sm font-medium text-slate-800 group-hover:text-brand-700">{t.title}</p>
                        <p className="mt-0.5 truncate text-xs text-slate-500">{t.client?.full_name}</p>
                      </button>
                      {movable && <GripVertical className="mt-0.5 hidden h-4 w-4 shrink-0 text-slate-300 lg:block" />}
                    </div>
                    <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                      <PriorityBadge priority={t.priority} />
                      {t.is_overdue && <OverdueBadge />}
                    </div>
                    <div className="mt-2.5 flex items-center justify-between gap-2">
                      <span className={clsx('flex items-center gap-1 text-xs', t.is_overdue ? 'font-medium text-rose-600' : 'text-slate-500')}>
                        <Calendar className="h-3.5 w-3.5" /> {fmtDate(t.due_date)}
                      </span>
                      {t.assigned_to && <Avatar text={initials(t.assigned_to)} className="h-6 w-6 text-[10px]" />}
                    </div>
                    {movable && (
                      <select
                        value={t.status}
                        onChange={(e) => onMove(t, e.target.value as TaskStatus)}
                        className="mt-2.5 w-full rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-xs text-slate-600 lg:hidden"
                        aria-label="Holatga ko‘chirish"
                      >
                        {STATUSES.map((s) => (
                          <option key={s} value={s}>
                            → {STATUS_LABEL[s]}
                          </option>
                        ))}
                      </select>
                    )}
                  </article>
                );
              })}
            </div>
          </section>
        );
      })}
    </div>
  );
}
