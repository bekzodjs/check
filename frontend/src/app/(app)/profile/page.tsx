'use client';

import { useEffect, useState } from 'react';
import { useToast } from '@/components/toast';
import { Avatar, Button, Card, Field, Input, PageHeader } from '@/components/ui';
import { api, ApiError } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { fmtDate, initials, ROLE_LABEL } from '@/lib/format';
import type { User } from '@/lib/types';

export default function ProfilePage() {
  const { user, setUser } = useAuth();
  const toast = useToast();
  const [form, setForm] = useState({ first_name: '', last_name: '', phone: '' });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (user) setForm({ first_name: user.first_name, last_name: user.last_name, phone: user.phone ?? '' });
  }, [user]);

  if (!user) return null;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const body: Record<string, string> = { first_name: form.first_name, last_name: form.last_name };
      if (form.phone) body.phone = form.phone;
      setUser(await api<User>('/auth/me', { method: 'PATCH', body }));
      setErrors({});
      toast('Profil saqlandi');
    } catch (err) {
      if (err instanceof ApiError) setErrors(err.fieldErrors());
      toast((err as Error).message, 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <PageHeader title="Profil" />
      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="flex flex-col items-center p-6 text-center">
          <Avatar text={initials(user)} className="h-16 w-16 text-lg" />
          <p className="mt-3 font-semibold text-slate-900">
            {user.first_name} {user.last_name}
          </p>
          <p className="text-sm text-slate-500">{user.email}</p>
          <span className="mt-3 rounded-full bg-brand-50 px-3 py-1 text-xs font-medium text-brand-700">{ROLE_LABEL[user.role]}</span>
          <p className="mt-4 text-xs text-slate-400">Ro‘yxatdan o‘tgan: {fmtDate(user.created_at)}</p>
        </Card>
        <Card className="p-6 lg:col-span-2">
          <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
            <Field label="Ism" error={errors.first_name}>
              <Input value={form.first_name} onChange={(e) => setForm({ ...form, first_name: e.target.value })} error={errors.first_name} />
            </Field>
            <Field label="Familiya" error={errors.last_name}>
              <Input value={form.last_name} onChange={(e) => setForm({ ...form, last_name: e.target.value })} error={errors.last_name} />
            </Field>
            <Field label="Telefon" error={errors.phone}>
              <Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} error={errors.phone} />
            </Field>
            <Field label="Email" hint="Email va rolni faqat administrator o‘zgartiradi">
              <Input value={user.email} disabled />
            </Field>
            <div className="sm:col-span-2">
              <Button type="submit" loading={saving}>
                Saqlash
              </Button>
            </div>
          </form>
        </Card>
      </div>
    </>
  );
}
