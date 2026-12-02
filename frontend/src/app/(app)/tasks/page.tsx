'use client';

import clsx from 'clsx';
import { Columns3, Eye, List, Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import { useSearchParams } from 'next/navigation';
import { Suspense, useCallback, useEffect, useState } from 'react';
import { useToast } from '@/components/toast';
import {
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  Input,
  OverdueBadge,
  PageHeader,
  PageLoader,
  Pagination,
  PriorityBadge,
  Select,
  Spinner,
  StatusBadge,
} from '@/components/ui';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { canChangeStatus, canManageTask, fmtDate, fullName, PRIORITIES, PRIORITY_LABEL, STATUS_LABEL, STATUSES } from '@/lib/format';
import { useDebounced } from '@/lib/hooks';
import type { Client, Paginated, Task, TaskStatus, User } from '@/lib/types';
import { KanbanBoard } from './KanbanBoard';
import { TaskDetail } from './TaskDetail';
import { TaskForm } from './TaskForm';

type View = 'table' | 'kanban';
const EMPTY_FILTERS = { status: '', priority: '', assigned_to: '', client: '', due_date: '', overdue: false };

export default function TasksPage() {
  return (
    <Suspense fallback={<PageLoader />}>
      <TasksView />
    </Suspense>
  );
}

function TasksView() {
  const { user } = useAuth();
  const toast = useToast();
  const params = useSearchParams();

  const [view, setView] = useState<View>('table');
  const [search, setSearch] = useState('');
  const [filters, setFilters] = useState({ ...EMPTY_FILTERS, overdue: params.get('overdue') === 'true' });
  const [ordering, setOrdering] = useState('-created_at');
  const [page, setPage] = useState(1);
  const [data, setData] = useState<Paginated<Task> | null>(null);
  const [loading, setLoading] = useState(true);

  const [clients, setClients] = useState<Client[]>([]);
  const [assignees, setAssignees] = useState<User[]>([]);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Task | null>(null);
  const [detail, setDetail] = useState<Task | null>(null);
  const [deleting, setDeleting] = useState<Task | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  const q = useDebounced(search);
  const isStaff = user?.role === 'admin' || user?.role === 'manager';

  useEffect(() => {
    const saved = localStorage.getItem('tasks_view') as View | null;
    if (saved) setView(saved);
  }, []);

  // Reference data for filters & the form
  useEffect(() => {
    api<Paginated<Client>>('/clients', { query: { page_size: 200, ordering: 'full_name' } })
      .then((r) => setClients(r.results))
      .catch(() => undefined);
    if (isStaff) api<User[]>('/users/assignees').then(setAssignees).catch(() => undefined);
  }, [isStaff]);

  // Open a task from a dashboard link (?open=<id>)
  useEffect(() => {
    const id = params.get('open');
    if (id) api<Task>(`/tasks/${id}`).then(setDetail).catch(() => undefined);
  }, [params]);

  const load = useCallback(() => {
    setLoading(true);
    const kanban = view === 'kanban';
    api<Paginated<Task>>('/tasks', {
      query: {
        search: q,
        ...filters,
        status: kanban ? '' : filters.status, // the board shows all statuses as columns
        overdue: filters.overdue ? 'true' : undefined,
        ordering: kanban ? 'due_date' : ordering,
        page: kanban ? 1 : page,
        page_size: kanban ? 200 : 10,
      },
    })
      .then(setData)
      .catch((e) => toast(e.message, 'error'))
      .finally(() => setLoading(false));
  }, [q, filters, ordering, page, view, toast]);

  useEffect(() => setPage(1), [q, filters, ordering, view]);
  useEffect(load, [load]);

  const setFilter = (k: keyof typeof EMPTY_FILTERS) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    setFilters((f) => ({ ...f, [k]: e.target.type === 'checkbox' ? (e.target as HTMLInputElement).checked : e.target.value }));
  const activeFilters = Object.entries(filters).filter(([, v]) => v).length + (search ? 1 : 0);

  const switchView = (v: View) => {
    setView(v);
    localStorage.setItem('tasks_view', v);
  };

  /** Optimistic status change shared by the table, kanban board and detail modal. */
  const changeStatus = async (task: Task, status: TaskStatus) => {
    const patch = (fn: (t: Task) => Task) => setData((d) => (d ? { ...d, results: d.results.map((t) => (t.id === task.id ? fn(t) : t)) } : d));
    patch((t) => ({ ...t, status }));
    setDetail((d) => (d?.id === task.id ? { ...d, status } : d));
    try {
      const updated = await api<Task>(`/tasks/${task.id}/status`, { method: 'PATCH', body: { status } });
      patch(() => updated);
      setDetail((d) => (d?.id === task.id ? updated : d));
      toast(`Holat: ${STATUS_LABEL[status]}`);
    } catch (e) {
      patch(() => task);
      setDetail((d) => (d?.id === task.id ? task : d));
      toast((e as Error).message, 'error');
    }
  };

  const remove = async () => {
    if (!deleting) return;
    setDeleteLoading(true);
    try {
      await api(`/tasks/${deleting.id}`, { method: 'DELETE' });
      toast('Topshiriq o‘chirildi');
      setDeleting(null);
      load();
    } catch (e) {
      toast((e as Error).message, 'error');
    } finally {
      setDeleteLoading(false);
    }
  };

  if (!user) return null;

  return (
    <>
      <PageHeader
        title="Topshiriqlar"
        subtitle={user.role === 'employee' ? 'Sizga biriktirilgan topshiriqlar' : 'Topshiriqlarni yarating, biriktiring va kuzating'}
        actions={
          <>
            <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5 shadow-sm" role="tablist">
              {(
                [
                  ['table', List, 'Jadval'],
                  ['kanban', Columns3, 'Kanban'],
                ] as const
              ).map(([v, Icon, label]) => (
                <button
                  key={v}
                  role="tab"
                  aria-selected={view === v}
                  onClick={() => switchView(v)}
                  className={clsx(
                    'flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium transition',
                    view === v ? 'bg-brand-600 text-white' : 'text-slate-600 hover:bg-slate-100',
                  )}
                >
                  <Icon className="h-4 w-4" /> {label}
                </button>
              ))}
            </div>
            {isStaff && (
              <Button
                onClick={() => {
                  setEditing(null);
                  setFormOpen(true);
                }}
              >
                <Plus className="h-4 w-4" /> Yangi topshiriq
              </Button>
            )}
          </>
        }
      />

      {/* Filters */}
      <Card className="mb-4 p-4">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-[2fr_repeat(5,1fr)_auto]">
          <div className="relative sm:col-span-2 lg:col-span-4 xl:col-span-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input placeholder="Sarlavha, tavsif yoki mijoz…" className="pl-9" value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Qidiruv" />
          </div>
          {view === 'table' && (
            <Select value={filters.status} onChange={setFilter('status')} aria-label="Holat">
              <option value="">Barcha holatlar</option>
              {STATUSES.map((s) => (
                <option key={s} value={s}>
                  {STATUS_LABEL[s]}
                </option>
              ))}
            </Select>
          )}
          <Select value={filters.priority} onChange={setFilter('priority')} aria-label="Muhimlik">
            <option value="">Barcha muhimlik</option>
            {PRIORITIES.map((p) => (
              <option key={p} value={p}>
                {PRIORITY_LABEL[p]}
              </option>
            ))}
          </Select>
          {isStaff && (
            <Select value={filters.assigned_to} onChange={setFilter('assigned_to')} aria-label="Mas’ul">
              <option value="">Barcha xodimlar</option>
              <option value="none">Biriktirilmagan</option>
              {assignees.map((u) => (
                <option key={u.id} value={u.id}>
                  {fullName(u)}
                </option>
              ))}
            </Select>
          )}
          <Select value={filters.client} onChange={setFilter('client')} aria-label="Mijoz">
            <option value="">Barcha mijozlar</option>
            {clients.map((c) => (
              <option key={c.id} value={c.id}>
                {c.full_name}
              </option>
            ))}
          </Select>
          <Input type="date" value={filters.due_date} onChange={setFilter('due_date')} aria-label="Muddat" title="Muddat sanasi" />
          <div className="flex items-center gap-3">
            <label className="flex cursor-pointer items-center gap-2 whitespace-nowrap text-sm text-slate-700">
              <input type="checkbox" checked={filters.overdue} onChange={setFilter('overdue')} className="h-4 w-4 rounded border-slate-300 accent-rose-600" />
              Muddati o‘tgan
            </label>
            {activeFilters > 0 && (
              <button
                onClick={() => {
                  setFilters(EMPTY_FILTERS);
                  setSearch('');
                }}
                className="flex items-center gap-1 whitespace-nowrap text-sm text-slate-500 hover:text-slate-800"
              >
                <X className="h-3.5 w-3.5" /> Tozalash
              </button>
            )}
          </div>
        </div>
      </Card>

      {loading && !data ? (
        <PageLoader />
      ) : view === 'kanban' ? (
        <div className={loading ? 'opacity-60' : ''}>
          <KanbanBoard tasks={data?.results ?? []} onMove={changeStatus} onOpen={setDetail} />
        </div>
      ) : data && data.results.length === 0 ? (
        <EmptyState title="Topshiriqlar topilmadi" text={activeFilters ? 'Filtrlarni o‘zgartirib ko‘ring' : undefined} />
      ) : (
        <Card className={loading ? 'opacity-60 transition' : 'transition'}>
          <div className="scroll-thin hidden overflow-x-auto md:block">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs font-medium uppercase tracking-wide text-slate-500">
                <tr>
                  <SortTh label="Sarlavha" field="title" ordering={ordering} onSort={setOrdering} />
                  <th className="hidden px-4 py-3 lg:table-cell">Mijoz</th>
                  <th className="hidden px-4 py-3 xl:table-cell">Mas’ul</th>
                  <SortTh label="Muhimlik" field="priority" ordering={ordering} onSort={setOrdering} />
                  <SortTh label="Holat" field="status" ordering={ordering} onSort={setOrdering} />
                  <SortTh label="Muddat" field="due_date" ordering={ordering} onSort={setOrdering} />
                  <th className="px-4 py-3 text-right">Amallar</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data?.results.map((t) => (
                  <tr key={t.id} className={clsx('hover:bg-slate-50/60', t.is_overdue && 'bg-rose-50/40')}>
                    <td className="max-w-[280px] px-4 py-3">
                      <button onClick={() => setDetail(t)} className="block max-w-full truncate text-left font-medium text-slate-900 hover:text-brand-700">
                        {t.title}
                      </button>
                      <p className="truncate text-xs text-slate-500 lg:hidden">{t.client?.full_name}</p>
                      {t.is_overdue && <OverdueBadge />}
                    </td>
                    <td className="hidden px-4 py-3 text-slate-600 lg:table-cell">{t.client?.full_name}</td>
                    <td className="hidden px-4 py-3 text-slate-600 xl:table-cell">{fullName(t.assigned_to)}</td>
                    <td className="px-4 py-3">
                      <PriorityBadge priority={t.priority} />
                    </td>
                    <td className="px-4 py-3">
                      {canChangeStatus(t, user) ? (
                        <Select
                          value={t.status}
                          onChange={(e) => changeStatus(t, e.target.value as TaskStatus)}
                          className="min-w-[140px] py-1 text-xs"
                          aria-label="Holat"
                        >
                          {STATUSES.map((s) => (
                            <option key={s} value={s}>
                              {STATUS_LABEL[s]}
                            </option>
                          ))}
                        </Select>
                      ) : (
                        <StatusBadge status={t.status} />
                      )}
                    </td>
                    <td className={clsx('whitespace-nowrap px-4 py-3', t.is_overdue ? 'font-medium text-rose-600' : 'text-slate-600')}>
                      {fmtDate(t.due_date)}
                    </td>
                    <td className="px-4 py-3">
                      <Actions
                        task={t}
                        canManage={canManageTask(t, user)}
                        onView={() => setDetail(t)}
                        onEdit={() => {
                          setEditing(t);
                          setFormOpen(true);
                        }}
                        onDelete={() => setDeleting(t)}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile cards */}
          <ul className="divide-y divide-slate-100 md:hidden">
            {data?.results.map((t) => (
              <li key={t.id} className="p-4">
                <div className="flex items-start gap-2">
                  <button onClick={() => setDetail(t)} className="min-w-0 flex-1 text-left">
                    <p className="font-medium text-slate-900">{t.title}</p>
                    <p className="text-sm text-slate-500">
                      {t.client?.full_name} · {fullName(t.assigned_to)}
                    </p>
                  </button>
                  <Actions
                    task={t}
                    canManage={canManageTask(t, user)}
                    onView={() => setDetail(t)}
                    onEdit={() => {
                      setEditing(t);
                      setFormOpen(true);
                    }}
                    onDelete={() => setDeleting(t)}
                  />
                </div>
                <div className="mt-2 flex flex-wrap items-center gap-1.5">
                  <StatusBadge status={t.status} />
                  <PriorityBadge priority={t.priority} />
                  {t.is_overdue && <OverdueBadge />}
                  <span className={clsx('ml-auto text-xs', t.is_overdue ? 'font-medium text-rose-600' : 'text-slate-500')}>{fmtDate(t.due_date)}</span>
                </div>
              </li>
            ))}
          </ul>
          {data && <Pagination page={data.page} totalPages={data.total_pages} count={data.count} onChange={setPage} />}
        </Card>
      )}
      {loading && data && (
        <div className="pointer-events-none fixed bottom-6 left-1/2 -translate-x-1/2">
          <Spinner />
        </div>
      )}

      <TaskForm
        open={formOpen}
        task={editing}
        clients={clients}
        assignees={assignees}
        onClose={() => setFormOpen(false)}
        onSaved={() => {
          setFormOpen(false);
          load();
        }}
      />
      <TaskDetail task={detail} onClose={() => setDetail(null)} onStatusChange={changeStatus} />
      <ConfirmDialog
        open={!!deleting}
        title="Topshiriqni o‘chirish"
        text={`«${deleting?.title}» va uning izohlari butunlay o‘chiriladi.`}
        onCancel={() => setDeleting(null)}
        onConfirm={remove}
        loading={deleteLoading}
      />
    </>
  );
}

function SortTh({ label, field, ordering, onSort }: { label: string; field: string; ordering: string; onSort: (o: string) => void }) {
  const active = ordering.replace('-', '') === field;
  const desc = ordering.startsWith('-');
  return (
    <th className="px-4 py-3">
      <button
        onClick={() => onSort(active && !desc ? `-${field}` : field)}
        className={clsx('inline-flex items-center gap-1 uppercase hover:text-slate-800', active && 'text-slate-800')}
      >
        {label} {active ? (desc ? '↓' : '↑') : ''}
      </button>
    </th>
  );
}

function Actions({
  canManage,
  onView,
  onEdit,
  onDelete,
}: {
  task: Task;
  canManage: boolean;
  onView: () => void;
  onEdit: () => void;
  onDelete: () => void;
}) {
  return (
    <div className="flex shrink-0 justify-end gap-1">
      <button onClick={onView} className="rounded-md p-2 text-slate-400 hover:bg-slate-100 hover:text-brand-600" title="Ko‘rish" aria-label="Ko‘rish">
        <Eye className="h-4 w-4" />
      </button>
      {canManage && (
        <>
          <button onClick={onEdit} className="rounded-md p-2 text-slate-400 hover:bg-slate-100 hover:text-brand-600" title="Tahrirlash" aria-label="Tahrirlash">
            <Pencil className="h-4 w-4" />
          </button>
          <button onClick={onDelete} className="rounded-md p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-600" title="O‘chirish" aria-label="O‘chirish">
            <Trash2 className="h-4 w-4" />
          </button>
        </>
      )}
    </div>
  );
}
