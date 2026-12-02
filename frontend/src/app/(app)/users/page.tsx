'use client';

import clsx from 'clsx';
import { Pencil, Plus, Power, Search, Trash2 } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { PasswordInput } from '@/components/PasswordInput';
import { useToast } from '@/components/toast';
import { Avatar, Button, Card, ConfirmDialog, EmptyState, Field, Input, Modal, PageHeader, Pagination, Select, Spinner } from '@/components/ui';
import { api, ApiError } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { fmtDate, fullName, initials, ROLE_LABEL, ROLES } from '@/lib/format';
import { useDebounced } from '@/lib/hooks';
import type { Paginated, Role, User } from '@/lib/types';

const ROLE_STYLE: Record<Role, string> = {
  admin: 'bg-violet-50 text-violet-700 ring-violet-200',
  manager: 'bg-sky-50 text-sky-700 ring-sky-200',
  employee: 'bg-slate-100 text-slate-600 ring-slate-200',
};

export default function UsersPage() {
  const { user: me } = useAuth();
  const toast = useToast();
  const [search, setSearch] = useState('');
  const [role, setRole] = useState('');
  const [active, setActive] = useState('');
  const [page, setPage] = useState(1);
  const [data, setData] = useState<Paginated<User> | null>(null);
  const [loading, setLoading] = useState(true);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<User | null>(null);
  const [deleting, setDeleting] = useState<User | null>(null);
  const [busy, setBusy] = useState(false);
  const q = useDebounced(search);

  const load = useCallback(() => {
    setLoading(true);
    api<Paginated<User>>('/users', { query: { search: q, role, is_active: active, page, page_size: 10 } })
      .then(setData)
      .catch((e) => toast(e.message, 'error'))
      .finally(() => setLoading(false));
  }, [q, role, active, page, toast]);

  useEffect(() => setPage(1), [q, role, active]);
  useEffect(() => {
    if (me?.role === 'admin') load();
  }, [load, me]);

  if (me?.role !== 'admin') {
    return <EmptyState title="Ruxsat yo‘q" text="Bu bo‘lim faqat administratorlar uchun." />;
  }

  const toggleActive = async (u: User) => {
    try {
      await api(`/users/${u.id}/${u.is_active ? 'deactivate' : 'activate'}`, { method: 'POST' });
      toast(u.is_active ? 'Foydalanuvchi faolsizlantirildi' : 'Foydalanuvchi faollashtirildi');
      load();
    } catch (e) {
      toast((e as Error).message, 'error');
    }
  };

  const remove = async () => {
    if (!deleting) return;
    setBusy(true);
    try {
      await api(`/users/${deleting.id}`, { method: 'DELETE' });
      toast('Foydalanuvchi o‘chirildi');
      setDeleting(null);
      load();
    } catch (e) {
      toast((e as Error).message, 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <PageHeader
        title="Foydalanuvchilar"
        subtitle="Xodimlarni yaratish, rol berish va faolsizlantirish"
        actions={
          <Button
            onClick={() => {
              setEditing(null);
              setFormOpen(true);
            }}
          >
            <Plus className="h-4 w-4" /> Yangi foydalanuvchi
          </Button>
        }
      />
      <Card>
        <div className="grid gap-3 border-b border-slate-100 p-4 sm:grid-cols-[1fr_180px_180px]">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input placeholder="Ism, email yoki telefon…" className="pl-9" value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Qidiruv" />
          </div>
          <Select value={role} onChange={(e) => setRole(e.target.value)} aria-label="Rol">
            <option value="">Barcha rollar</option>
            {ROLES.map((r) => (
              <option key={r} value={r}>
                {ROLE_LABEL[r]}
              </option>
            ))}
          </Select>
          <Select value={active} onChange={(e) => setActive(e.target.value)} aria-label="Holat">
            <option value="">Barchasi</option>
            <option value="true">Faol</option>
            <option value="false">Faolsiz</option>
          </Select>
        </div>

        {loading && !data ? (
          <div className="flex justify-center py-16">
            <Spinner />
          </div>
        ) : data?.results.length === 0 ? (
          <div className="p-4">
            <EmptyState title="Foydalanuvchilar topilmadi" />
          </div>
        ) : (
          <ul className={clsx('divide-y divide-slate-100', loading && 'opacity-60')}>
            {data?.results.map((u) => (
              <li key={u.id} className="flex flex-wrap items-center gap-3 px-4 py-3 sm:flex-nowrap">
                <Avatar text={initials(u)} className={u.is_active ? '' : 'bg-slate-100 text-slate-400'} />
                <div className="min-w-0 flex-1">
                  <p className={clsx('truncate font-medium', u.is_active ? 'text-slate-900' : 'text-slate-400 line-through')}>
                    {fullName(u)} {u.id === me.id && <span className="text-xs font-normal text-slate-400">(siz)</span>}
                  </p>
                  <p className="truncate text-sm text-slate-500">
                    {u.email}
                    {u.phone ? ` · ${u.phone}` : ''}
                  </p>
                </div>
                <span className={clsx('rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset', ROLE_STYLE[u.role])}>{ROLE_LABEL[u.role]}</span>
                <span className={clsx('hidden text-xs sm:inline', u.is_active ? 'text-emerald-600' : 'text-slate-400')}>
                  {u.is_active ? '● Faol' : '○ Faolsiz'}
                </span>
                <span className="hidden w-24 text-right text-xs text-slate-400 lg:inline">{fmtDate(u.created_at)}</span>
                <div className="ml-auto flex gap-1">
                  <button
                    onClick={() => {
                      setEditing(u);
                      setFormOpen(true);
                    }}
                    className="rounded-md p-2 text-slate-400 hover:bg-slate-100 hover:text-brand-600"
                    aria-label="Tahrirlash"
                    title="Tahrirlash"
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                  {u.id !== me.id && (
                    <>
                      <button
                        onClick={() => toggleActive(u)}
                        className={clsx('rounded-md p-2 hover:bg-slate-100', u.is_active ? 'text-slate-400 hover:text-amber-600' : 'text-emerald-500')}
                        aria-label={u.is_active ? 'Faolsizlantirish' : 'Faollashtirish'}
                        title={u.is_active ? 'Faolsizlantirish' : 'Faollashtirish'}
                      >
                        <Power className="h-4 w-4" />
                      </button>
                      <button
                        onClick={() => setDeleting(u)}
                        className="rounded-md p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                        aria-label="O‘chirish"
                        title="O‘chirish"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
        {data && <Pagination page={data.page} totalPages={data.total_pages} count={data.count} onChange={setPage} />}
      </Card>

      <UserForm
        open={formOpen}
        user={editing}
        isSelf={editing?.id === me.id}
        onClose={() => setFormOpen(false)}
        onSaved={() => {
          setFormOpen(false);
          load();
        }}
      />
      <ConfirmDialog
        open={!!deleting}
        title="Foydalanuvchini o‘chirish"
        text={`${fullName(deleting)} butunlay o‘chirilsinmi? Odatda faolsizlantirish tavsiya etiladi.`}
        onCancel={() => setDeleting(null)}
        onConfirm={remove}
        loading={busy}
      />
    </>
  );
}

function UserForm({ open, user, isSelf, onClose, onSaved }: { open: boolean; user: User | null; isSelf: boolean; onClose: () => void; onSaved: () => void }) {
  const toast = useToast();
  const [form, setForm] = useState({ first_name: '', last_name: '', email: '', phone: '', role: 'employee' as Role, password: '', is_active: true });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setErrors({});
    setForm({
      first_name: user?.first_name ?? '',
      last_name: user?.last_name ?? '',
      email: user?.email ?? '',
      phone: user?.phone ?? '',
      role: user?.role ?? 'employee',
      password: '',
      is_active: user?.is_active ?? true,
    });
  }, [open, user]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (form.first_name.trim().length < 2) errs.first_name = 'Kamida 2 ta belgi';
    if (form.last_name.trim().length < 2) errs.last_name = 'Kamida 2 ta belgi';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) errs.email = 'Email formati noto‘g‘ri';
    if ((!user || form.password) && (form.password.length < 8 || !/[A-Za-z]/.test(form.password) || !/\d/.test(form.password)))
      errs.password = 'Kamida 8 belgi, harf va raqam';
    setErrors(errs);
    if (Object.keys(errs).length) return;

    const body: Record<string, unknown> = { ...form };
    if (!form.phone) delete body.phone;
    if (!form.password) delete body.password;
    if (isSelf) {
      delete body.role;
      delete body.is_active;
    }
    setSaving(true);
    try {
      if (user) await api(`/users/${user.id}`, { method: 'PATCH', body });
      else await api('/users', { method: 'POST', body });
      toast(user ? 'Foydalanuvchi yangilandi' : 'Foydalanuvchi yaratildi');
      onSaved();
    } catch (err) {
      if (err instanceof ApiError) {
        setErrors(err.status === 409 ? { email: 'Bu email band' } : err.fieldErrors());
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
      title={user ? 'Foydalanuvchini tahrirlash' : 'Yangi foydalanuvchi'}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Bekor qilish
          </Button>
          <Button type="submit" form="user-form" loading={saving}>
            Saqlash
          </Button>
        </>
      }
    >
      <form id="user-form" onSubmit={submit} className="grid gap-4 sm:grid-cols-2" noValidate>
        <Field label="Ism" required error={errors.first_name}>
          <Input value={form.first_name} onChange={(e) => setForm({ ...form, first_name: e.target.value })} error={errors.first_name} />
        </Field>
        <Field label="Familiya" required error={errors.last_name}>
          <Input value={form.last_name} onChange={(e) => setForm({ ...form, last_name: e.target.value })} error={errors.last_name} />
        </Field>
        <Field label="Email" required error={errors.email}>
          <Input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} error={errors.email} />
        </Field>
        <Field label="Telefon" error={errors.phone}>
          <Input type="tel" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} error={errors.phone} />
        </Field>
        <Field label="Rol" hint={isSelf ? 'O‘z rolingizni o‘zgartira olmaysiz' : undefined}>
          <Select value={form.role} disabled={isSelf} onChange={(e) => setForm({ ...form, role: e.target.value as Role })}>
            {ROLES.map((r) => (
              <option key={r} value={r}>
                {ROLE_LABEL[r]}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={user ? 'Yangi parol' : 'Parol'} required={!user} error={errors.password} hint={user ? 'O‘zgartirmaslik uchun bo‘sh qoldiring' : undefined}>
          <PasswordInput value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} error={errors.password} autoComplete="new-password" />
        </Field>
        {!isSelf && (
          <label className="flex items-center gap-2 text-sm text-slate-700 sm:col-span-2">
            <input type="checkbox" checked={form.is_active} onChange={(e) => setForm({ ...form, is_active: e.target.checked })} className="h-4 w-4 accent-brand-600" />
            Faol (tizimga kira oladi)
          </label>
        )}
      </form>
    </Modal>
  );
}
