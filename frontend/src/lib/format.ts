import type { Role, Task, TaskPriority, TaskStatus, User } from './types';

export const STATUSES: TaskStatus[] = ['new', 'in_progress', 'completed', 'cancelled'];
export const PRIORITIES: TaskPriority[] = ['low', 'medium', 'high', 'urgent'];
export const ROLES: Role[] = ['admin', 'manager', 'employee'];

export const STATUS_LABEL: Record<TaskStatus, string> = {
  new: 'Yangi',
  in_progress: 'Jarayonda',
  completed: 'Bajarilgan',
  cancelled: 'Bekor qilingan',
};

export const STATUS_STYLE: Record<TaskStatus, { badge: string; dot: string; color: string }> = {
  new: { badge: 'bg-sky-50 text-sky-700 ring-sky-200', dot: 'bg-sky-500', color: '#0ea5e9' },
  in_progress: { badge: 'bg-amber-50 text-amber-700 ring-amber-200', dot: 'bg-amber-500', color: '#f59e0b' },
  completed: { badge: 'bg-emerald-50 text-emerald-700 ring-emerald-200', dot: 'bg-emerald-500', color: '#10b981' },
  cancelled: { badge: 'bg-slate-100 text-slate-600 ring-slate-200', dot: 'bg-slate-400', color: '#94a3b8' },
};

export const PRIORITY_LABEL: Record<TaskPriority, string> = {
  low: 'Past',
  medium: 'O‘rta',
  high: 'Yuqori',
  urgent: 'Shoshilinch',
};

export const PRIORITY_STYLE: Record<TaskPriority, string> = {
  low: 'bg-slate-100 text-slate-600 ring-slate-200',
  medium: 'bg-blue-50 text-blue-700 ring-blue-200',
  high: 'bg-orange-50 text-orange-700 ring-orange-200',
  urgent: 'bg-rose-50 text-rose-700 ring-rose-200',
};

export const ROLE_LABEL: Record<Role, string> = {
  admin: 'Admin',
  manager: 'Menejer',
  employee: 'Xodim',
};

export function fullName(u?: Pick<User, 'first_name' | 'last_name'> | null) {
  return u ? `${u.first_name} ${u.last_name}` : '—';
}

export function initials(u?: Pick<User, 'first_name' | 'last_name'> | null) {
  return u ? `${u.first_name[0] ?? ''}${u.last_name[0] ?? ''}`.toUpperCase() : '?';
}

export function fmtDate(value?: string | null) {
  if (!value) return '—';
  const [y, m, d] = value.slice(0, 10).split('-');
  return `${d}.${m}.${y}`;
}

export function fmtDateTime(value?: string | null) {
  if (!value) return '—';
  const d = new Date(value);
  return `${fmtDate(value)} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

/** Frontend mirror of backend permissions — used only to show/hide controls. */
export function canManageTask(task: Task, me: User) {
  if (me.role === 'admin') return true;
  if (me.role === 'manager') {
    return task.created_by_id === me.id || task.client?.created_by_id === me.id;
  }
  return false;
}

export function canChangeStatus(task: Task, me: User) {
  return canManageTask(task, me) || task.assigned_to_id === me.id;
}
