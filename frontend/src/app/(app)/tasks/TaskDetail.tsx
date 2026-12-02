'use client';

import { Calendar, Building2, Pencil, Send, Trash2, User as UserIcon } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useToast } from '@/components/toast';
import { Avatar, Button, Modal, OverdueBadge, PriorityBadge, Select, Spinner, Textarea } from '@/components/ui';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { canChangeStatus, fmtDate, fmtDateTime, fullName, initials, STATUS_LABEL, STATUSES } from '@/lib/format';
import type { Task, TaskComment, TaskStatus } from '@/lib/types';

export function TaskDetail({
  task,
  onClose,
  onStatusChange,
}: {
  task: Task | null;
  onClose: () => void;
  onStatusChange: (task: Task, status: TaskStatus) => Promise<void>;
}) {
  const { user } = useAuth();
  const toast = useToast();
  const [comments, setComments] = useState<TaskComment[] | null>(null);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editText, setEditText] = useState('');

  useEffect(() => {
    if (!task) return;
    setComments(null);
    setText('');
    setEditingId(null);
    api<TaskComment[]>(`/tasks/${task.id}/comments`)
      .then(setComments)
      .catch((e) => toast(e.message, 'error'));
  }, [task, toast]);

  if (!task || !user) return null;

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;
    setSending(true);
    try {
      const c = await api<TaskComment>(`/tasks/${task.id}/comments`, { method: 'POST', body: { comment: text } });
      setComments((s) => [...(s ?? []), c]);
      setText('');
    } catch (err) {
      toast((err as Error).message, 'error');
    } finally {
      setSending(false);
    }
  };

  const saveEdit = async (id: string) => {
    if (!editText.trim()) return;
    try {
      const c = await api<TaskComment>(`/comments/${id}`, { method: 'PATCH', body: { comment: editText } });
      setComments((s) => s?.map((x) => (x.id === id ? c : x)) ?? null);
      setEditingId(null);
    } catch (err) {
      toast((err as Error).message, 'error');
    }
  };

  const remove = async (id: string) => {
    try {
      await api(`/comments/${id}`, { method: 'DELETE' });
      setComments((s) => s?.filter((x) => x.id !== id) ?? null);
    } catch (err) {
      toast((err as Error).message, 'error');
    }
  };

  return (
    <Modal open={!!task} onClose={onClose} title="Topshiriq tafsilotlari" size="lg">
      <div className="space-y-5">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            {task.is_overdue && <OverdueBadge />}
            <PriorityBadge priority={task.priority} />
          </div>
          <h3 className="mt-2 text-lg font-semibold text-slate-900">{task.title}</h3>
          {task.description && <p className="mt-1 whitespace-pre-line text-sm text-slate-600">{task.description}</p>}
        </div>

        <dl className="grid gap-3 rounded-xl bg-slate-50 p-4 text-sm sm:grid-cols-2">
          <Info icon={Building2} label="Mijoz" value={`${task.client?.full_name ?? '—'}${task.client?.is_deleted ? ' (o‘chirilgan)' : ''}`} />
          <Info icon={UserIcon} label="Mas’ul" value={fullName(task.assigned_to)} />
          <Info icon={Calendar} label="Muddat" value={fmtDate(task.due_date)} danger={task.is_overdue} />
          <Info icon={UserIcon} label="Yaratgan" value={fullName(task.created_by)} />
          <div className="sm:col-span-2">
            <dt className="mb-1 text-xs text-slate-500">Holat</dt>
            {canChangeStatus(task, user) ? (
              <Select
                value={task.status}
                onChange={(e) => onStatusChange(task, e.target.value as TaskStatus)}
                className="max-w-xs"
                aria-label="Holatni o‘zgartirish"
              >
                {STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {STATUS_LABEL[s]}
                  </option>
                ))}
              </Select>
            ) : (
              <dd className="font-medium text-slate-800">{STATUS_LABEL[task.status]}</dd>
            )}
          </div>
        </dl>

        <section>
          <h4 className="mb-3 text-sm font-semibold text-slate-900">Izohlar {comments && `(${comments.length})`}</h4>
          {!comments ? (
            <Spinner />
          ) : comments.length === 0 ? (
            <p className="text-sm text-slate-400">Hali izoh yo‘q</p>
          ) : (
            <ul className="space-y-3">
              {comments.map((c) => (
                <li key={c.id} className="flex gap-3">
                  <Avatar text={initials(c.user)} />
                  <div className="min-w-0 flex-1 rounded-xl bg-slate-50 px-3 py-2">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium text-slate-800">{fullName(c.user)}</span>
                      <span className="text-xs text-slate-400">{fmtDateTime(c.created_at)}</span>
                      {c.user_id === user.id && editingId !== c.id && (
                        <span className="ml-auto flex gap-1">
                          <button
                            onClick={() => {
                              setEditingId(c.id);
                              setEditText(c.comment);
                            }}
                            className="rounded p-1 text-slate-400 hover:text-brand-600"
                            aria-label="Izohni tahrirlash"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button onClick={() => remove(c.id)} className="rounded p-1 text-slate-400 hover:text-rose-600" aria-label="Izohni o‘chirish">
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </span>
                      )}
                    </div>
                    {editingId === c.id ? (
                      <div className="mt-2 space-y-2">
                        <Textarea value={editText} onChange={(e) => setEditText(e.target.value)} className="min-h-[60px]" />
                        <div className="flex justify-end gap-2">
                          <Button variant="ghost" onClick={() => setEditingId(null)}>
                            Bekor
                          </Button>
                          <Button onClick={() => saveEdit(c.id)}>Saqlash</Button>
                        </div>
                      </div>
                    ) : (
                      <p className="mt-0.5 whitespace-pre-line break-words text-sm text-slate-700">{c.comment}</p>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
          <form onSubmit={send} className="mt-4 flex items-end gap-2">
            <Textarea
              placeholder="Izoh yozing…"
              value={text}
              onChange={(e) => setText(e.target.value)}
              className="min-h-[44px] flex-1"
              rows={2}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) send(e);
              }}
            />
            <Button type="submit" loading={sending} disabled={!text.trim()} aria-label="Yuborish">
              <Send className="h-4 w-4" />
            </Button>
          </form>
        </section>
      </div>
    </Modal>
  );
}

function Info({ icon: Icon, label, value, danger }: { icon: typeof Calendar; label: string; value: string; danger?: boolean }) {
  return (
    <div>
      <dt className="mb-0.5 flex items-center gap-1.5 text-xs text-slate-500">
        <Icon className="h-3.5 w-3.5" /> {label}
      </dt>
      <dd className={danger ? 'font-medium text-rose-600' : 'font-medium text-slate-800'}>{value}</dd>
    </div>
  );
}
