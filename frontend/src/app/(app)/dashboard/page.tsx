'use client';

import clsx from 'clsx';
import { AlertTriangle, Building2, CalendarClock, CheckCircle2, KanbanSquare, Users } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Card, EmptyState, OverdueBadge, PageHeader, PageLoader, PriorityBadge, StatusBadge } from '@/components/ui';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { fmtDate, fullName, PRIORITIES, PRIORITY_LABEL, ROLE_LABEL, STATUS_LABEL, STATUS_STYLE, STATUSES } from '@/lib/format';
import type { DashboardSummary, DashboardTasks, Task } from '@/lib/types';

const PRIORITY_COLORS = { low: '#94a3b8', medium: '#3b82f6', high: '#f97316', urgent: '#e11d48' };

export default function DashboardPage() {
  const { user } = useAuth();
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [widgets, setWidgets] = useState<DashboardTasks | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([api<DashboardSummary>('/dashboard/summary'), api<DashboardTasks>('/dashboard/tasks')])
      .then(([s, w]) => {
        setSummary(s);
        setWidgets(w);
      })
      .catch((e) => setError(e.message));
  }, []);

  if (error) return <EmptyState title="Ma’lumotni yuklab bo‘lmadi" text={error} />;
  if (!summary || !widgets || !user) return <PageLoader />;

  const statusData = STATUSES.map((s) => ({ name: STATUS_LABEL[s], value: summary.tasks_by_status[s], color: STATUS_STYLE[s].color }));
  const priorityData = PRIORITIES.map((p) => ({ name: PRIORITY_LABEL[p], value: summary.tasks_by_priority[p], color: PRIORITY_COLORS[p] }));
  const timeline = widgets.timeline.map((d) => ({ ...d, label: fmtDate(d.date).slice(0, 5) }));

  const scope =
    user.role === 'admin' ? 'Butun tizim bo‘yicha' : user.role === 'manager' ? 'Sizning mijoz va topshiriqlaringiz' : 'Sizga biriktirilgan topshiriqlar';

  return (
    <>
      <PageHeader title={`Salom, ${user.first_name}!`} subtitle={`${ROLE_LABEL[user.role]} · ${scope}`} />

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 xl:grid-cols-5">
        <Kpi icon={Building2} label="Mijozlar" value={summary.clients_total} tone="brand" />
        <Kpi icon={KanbanSquare} label="Jami topshiriqlar" value={summary.tasks_total} tone="sky" />
        <Kpi icon={CalendarClock} label="Faol" value={summary.tasks_active} hint={`Bugun: ${summary.tasks_due_today}`} tone="amber" />
        <Kpi icon={AlertTriangle} label="Muddati o‘tgan" value={summary.tasks_overdue} tone="rose" href="/tasks?overdue=true" />
        <Kpi icon={CheckCircle2} label="Bajarilish" value={`${summary.completion_rate}%`} tone="emerald" className="col-span-2 sm:col-span-1" />
      </div>

      {summary.users && (
        <Card className="mt-4 flex flex-wrap items-center gap-x-8 gap-y-2 px-5 py-4 text-sm">
          <span className="flex items-center gap-2 font-medium text-slate-700">
            <Users className="h-4 w-4 text-brand-600" /> Foydalanuvchilar: {summary.users.total}
          </span>
          <span className="text-slate-500">Faol: <b className="text-slate-800">{summary.users.active}</b></span>
          <span className="text-slate-500">Faolsiz: <b className="text-slate-800">{summary.users.inactive}</b></span>
          {(['admin', 'manager', 'employee'] as const).map((r) => (
            <span key={r} className="text-slate-500">
              {ROLE_LABEL[r]}: <b className="text-slate-800">{summary.users!.by_role[r]}</b>
            </span>
          ))}
        </Card>
      )}

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <Card className="p-5">
          <h3 className="text-sm font-semibold text-slate-900">Holatlar bo‘yicha</h3>
          {summary.tasks_total === 0 ? (
            <p className="py-16 text-center text-sm text-slate-400">Topshiriqlar yo‘q</p>
          ) : (
            <div className="flex flex-col items-center gap-4 sm:flex-row lg:flex-col xl:flex-row">
              <div className="h-44 w-full max-w-[220px]">
                <ResponsiveContainer>
                  <PieChart>
                    <Pie data={statusData} dataKey="value" nameKey="name" innerRadius="60%" outerRadius="95%" paddingAngle={2} stroke="none">
                      {statusData.map((d) => (
                        <Cell key={d.name} fill={d.color} />
                      ))}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <ul className="w-full flex-1 space-y-2 text-sm">
                {statusData.map((d) => (
                  <li key={d.name} className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-2 text-slate-600">
                      <span className="h-2.5 w-2.5 rounded-full" style={{ background: d.color }} />
                      {d.name}
                    </span>
                    <b className="text-slate-800">{d.value}</b>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </Card>

        <Card className="p-5 lg:col-span-2">
          <h3 className="text-sm font-semibold text-slate-900">So‘nggi 14 kun faolligi</h3>
          <div className="mt-3 h-52">
            <ResponsiveContainer>
              <AreaChart data={timeline} margin={{ left: -20, right: 8, top: 8 }}>
                <defs>
                  <linearGradient id="gCreated" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#6366f1" stopOpacity={0.25} />
                    <stop offset="100%" stopColor="#6366f1" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="gDone" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#10b981" stopOpacity={0.25} />
                    <stop offset="100%" stopColor="#10b981" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748b' }} tickLine={false} axisLine={false} interval="preserveStartEnd" />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748b' }} tickLine={false} axisLine={false} />
                <Tooltip />
                <Area type="monotone" dataKey="created" name="Yaratilgan" stroke="#6366f1" fill="url(#gCreated)" strokeWidth={2} />
                <Area type="monotone" dataKey="completed" name="Bajarilgan" stroke="#10b981" fill="url(#gDone)" strokeWidth={2} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <Card className="p-5">
          <h3 className="text-sm font-semibold text-slate-900">Muhimlik darajasi</h3>
          <div className="mt-3 h-52">
            <ResponsiveContainer>
              <BarChart data={priorityData} margin={{ left: -20, right: 8, top: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#64748b' }} tickLine={false} axisLine={false} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748b' }} tickLine={false} axisLine={false} />
                <Tooltip cursor={{ fill: '#f1f5f9' }} />
                <Bar dataKey="value" name="Soni" radius={[6, 6, 0, 0]}>
                  {priorityData.map((d) => (
                    <Cell key={d.name} fill={d.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
        <TaskList title="Muddati o‘tgan topshiriqlar" tasks={widgets.overdue} empty="Muddati o‘tgan topshiriq yo‘q 🎉" danger />
        <TaskList title="Yaqin 7 kun ichida" tasks={widgets.upcoming} empty="Yaqin kunlarda muddat yo‘q" />
      </div>

      <div className="mt-4">
        <TaskList title="Oxirgi topshiriqlar" tasks={widgets.recent} empty="Hali topshiriqlar yo‘q" wide />
      </div>
    </>
  );
}

const TONES = {
  brand: 'bg-brand-50 text-brand-600',
  sky: 'bg-sky-50 text-sky-600',
  amber: 'bg-amber-50 text-amber-600',
  rose: 'bg-rose-50 text-rose-600',
  emerald: 'bg-emerald-50 text-emerald-600',
};

function Kpi({
  icon: Icon,
  label,
  value,
  hint,
  tone,
  href,
  className,
}: {
  icon: typeof Users;
  label: string;
  value: number | string;
  hint?: string;
  tone: keyof typeof TONES;
  href?: string;
  className?: string;
}) {
  const body = (
    <Card className={clsx('flex h-full items-center gap-3 p-4 transition', href && 'hover:border-brand-200 hover:shadow', className)}>
      <span className={clsx('flex h-10 w-10 shrink-0 items-center justify-center rounded-lg', TONES[tone])}>
        <Icon className="h-5 w-5" />
      </span>
      <div className="min-w-0">
        <p className="truncate text-xs font-medium text-slate-500">{label}</p>
        <p className="text-xl font-semibold text-slate-900">{value}</p>
        {hint && <p className="text-xs text-slate-400">{hint}</p>}
      </div>
    </Card>
  );
  return href ? (
    <Link href={href} className={className}>
      {body}
    </Link>
  ) : (
    body
  );
}

function TaskList({ title, tasks, empty, danger, wide }: { title: string; tasks: Task[]; empty: string; danger?: boolean; wide?: boolean }) {
  return (
    <Card className="flex flex-col">
      <div className="flex items-center justify-between px-5 pb-2 pt-4">
        <h3 className={clsx('text-sm font-semibold', danger ? 'text-rose-700' : 'text-slate-900')}>{title}</h3>
        <Link href="/tasks" className="text-xs font-medium text-brand-600 hover:text-brand-700">
          Barchasi →
        </Link>
      </div>
      {tasks.length === 0 ? (
        <p className="px-5 pb-6 pt-4 text-sm text-slate-400">{empty}</p>
      ) : (
        <ul className={clsx('divide-y divide-slate-100', wide && 'sm:grid sm:grid-cols-2 sm:divide-y-0 xl:grid-cols-1 xl:divide-y')}>
          {tasks.map((t) => (
            <li key={t.id}>
              <Link href={`/tasks?open=${t.id}`} className="block px-5 py-3 hover:bg-slate-50">
                <p className="truncate text-sm font-medium text-slate-800">{t.title}</p>
                <p className="truncate text-xs text-slate-500">
                  {t.client?.full_name} · {fullName(t.assigned_to)} · {fmtDate(t.due_date)}
                </p>
                <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                  <StatusBadge status={t.status} />
                  <PriorityBadge priority={t.priority} />
                  {t.is_overdue && <OverdueBadge />}
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
