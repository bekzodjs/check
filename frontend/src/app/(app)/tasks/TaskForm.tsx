'use client';

import { useEffect, useState } from 'react';
import { useToast } from '@/components/toast';
import { Button, Field, Input, Modal, Select, Textarea } from '@/components/ui';
import { api, ApiError } from '@/lib/api';
import { fullName, PRIORITIES, PRIORITY_LABEL, STATUS_LABEL, STATUSES } from '@/lib/format';
import type { Client, Task, TaskPriority, TaskStatus, User } from '@/lib/types';

interface Props {
  open: boolean;
  task: Task | null;
  clients: Client[];
  assignees: User[];
  onClose: () => void;
  onSaved: () => void;
}

export function TaskForm({ open, task, clients, assignees, onClose, onSaved }: Props) {
  const toast = useToast();
  const [form, setForm] = useState({
    title: '',
    description: '',
    client_id: '',
    assigned_to_id: '',
    status: 'new' as TaskStatus,
    priority: 'medium' as TaskPriority,
    due_date: '',
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setErrors({});
    setForm({
      title: task?.title ?? '',
      description: task?.description ?? '',
      client_id: task?.client_id ?? '',
      assigned_to_id: task?.assigned_to_id ?? '',
      status: task?.status ?? 'new',
      priority: task?.priority ?? 'medium',
      due_date: task?.due_date ?? '',
    });
  }, [open, task]);

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
    setForm({ ...form, [k]: e.target.value });

  // When editing a task whose client was deleted, keep it visible in the dropdown.
  const clientOptions = task && !clients.some((c) => c.id === task.client_id) ? [task.client, ...clients] : clients;
  const assigneeOptions =
    task?.assigned_to && !assignees.some((a) => a.id === task.assigned_to_id) ? [task.assigned_to, ...assignees] : assignees;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (form.title.trim().length < 2) errs.title = 'Kamida 2 ta belgi';
    if (!form.client_id) errs.client_id = 'Mijozni tanlang';
    setErrors(errs);
    if (Object.keys(errs).length) return;

    const body = {
      ...form,
      title: form.title.trim(),
      assigned_to_id: form.assigned_to_id || null,
      due_date: form.due_date || null,
    };
    setSaving(true);
    try {
      if (task) await api(`/tasks/${task.id}`, { method: 'PATCH', body });
      else await api('/tasks', { method: 'POST', body });
      toast(task ? 'Topshiriq yangilandi' : 'Topshiriq yaratildi');
      onSaved();
    } catch (err) {
      if (err instanceof ApiError) {
        setErrors(err.fieldErrors());
        toast(err.message, 'error');
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={task ? 'Topshiriqni tahrirlash' : 'Yangi topshiriq'}
      size="lg"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Bekor qilish
          </Button>
          <Button type="submit" form="task-form" loading={saving}>
            Saqlash
          </Button>
        </>
      }
    >
      <form id="task-form" onSubmit={submit} className="grid gap-4 sm:grid-cols-2" noValidate>
        <Field label="Sarlavha" required error={errors.title} className="sm:col-span-2">
          <Input value={form.title} onChange={set('title')} error={errors.title} autoFocus />
        </Field>
        <Field label="Tavsif" className="sm:col-span-2">
          <Textarea value={form.description} onChange={set('description')} />
        </Field>
        <Field label="Mijoz" required error={errors.client_id}>
          <Select value={form.client_id} onChange={set('client_id')} error={errors.client_id}>
            <option value="">— Tanlang —</option>
            {clientOptions.map((c) => (
              <option key={c.id} value={c.id} disabled={c.is_deleted}>
                {c.full_name}
                {c.company_name ? ` (${c.company_name})` : ''}
                {c.is_deleted ? ' — o‘chirilgan' : ''}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Mas’ul xodim" error={errors.assigned_to_id}>
          <Select value={form.assigned_to_id} onChange={set('assigned_to_id')}>
            <option value="">— Biriktirilmagan —</option>
            {assigneeOptions.map((u) => (
              <option key={u.id} value={u.id}>
                {fullName(u)}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Holat">
          <Select value={form.status} onChange={set('status')}>
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {STATUS_LABEL[s]}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Muhimlik">
          <Select value={form.priority} onChange={set('priority')}>
            {PRIORITIES.map((p) => (
              <option key={p} value={p}>
                {PRIORITY_LABEL[p]}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Muddat" error={errors.due_date}>
          <Input type="date" value={form.due_date} onChange={set('due_date')} />
        </Field>
      </form>
    </Modal>
  );
}
