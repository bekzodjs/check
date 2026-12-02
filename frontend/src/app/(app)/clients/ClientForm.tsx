'use client';

import { useEffect, useState } from 'react';
import { useToast } from '@/components/toast';
import { Button, Field, Input, Modal, Textarea } from '@/components/ui';
import { api, ApiError } from '@/lib/api';
import type { Client } from '@/lib/types';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_RE = /^\+?[0-9\s\-()]{7,20}$/;
const EMPTY = { full_name: '', company_name: '', phone: '', email: '', address: '', description: '' };

export function ClientForm({
  open,
  client,
  onClose,
  onSaved,
}: {
  open: boolean;
  client: Client | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const toast = useToast();
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setErrors({});
    setForm(
      client
        ? {
            full_name: client.full_name,
            company_name: client.company_name ?? '',
            phone: client.phone,
            email: client.email ?? '',
            address: client.address ?? '',
            description: client.description ?? '',
          }
        : EMPTY,
    );
  }, [open, client]);

  const set = (k: keyof typeof EMPTY) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setForm({ ...form, [k]: e.target.value });

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (form.full_name.trim().length < 2) errs.full_name = 'Kamida 2 ta belgi';
    if (!PHONE_RE.test(form.phone.trim())) errs.phone = 'Telefon raqam noto‘g‘ri';
    if (form.email && !EMAIL_RE.test(form.email.trim())) errs.email = 'Email formati noto‘g‘ri';
    setErrors(errs);
    if (Object.keys(errs).length) return;

    setSaving(true);
    try {
      if (client) await api(`/clients/${client.id}`, { method: 'PATCH', body: form });
      else await api('/clients', { method: 'POST', body: form });
      toast(client ? 'Mijoz yangilandi' : 'Mijoz qo‘shildi');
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
      title={client ? 'Mijozni tahrirlash' : 'Yangi mijoz'}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Bekor qilish
          </Button>
          <Button type="submit" form="client-form" loading={saving}>
            Saqlash
          </Button>
        </>
      }
    >
      <form id="client-form" onSubmit={submit} className="grid gap-4 sm:grid-cols-2" noValidate>
        <Field label="F.I.Sh." required error={errors.full_name} className="sm:col-span-2">
          <Input value={form.full_name} onChange={set('full_name')} error={errors.full_name} autoFocus />
        </Field>
        <Field label="Kompaniya" error={errors.company_name}>
          <Input value={form.company_name} onChange={set('company_name')} />
        </Field>
        <Field label="Telefon" required error={errors.phone}>
          <Input type="tel" value={form.phone} onChange={set('phone')} error={errors.phone} placeholder="+998 90 123 45 67" />
        </Field>
        <Field label="Email" error={errors.email}>
          <Input type="email" value={form.email} onChange={set('email')} error={errors.email} />
        </Field>
        <Field label="Manzil" error={errors.address}>
          <Input value={form.address} onChange={set('address')} />
        </Field>
        <Field label="Izoh" error={errors.description} className="sm:col-span-2">
          <Textarea value={form.description} onChange={set('description')} />
        </Field>
      </form>
    </Modal>
  );
}
