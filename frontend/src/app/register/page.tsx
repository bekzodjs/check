'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { AuthLayout } from '@/components/AuthLayout';
import { PasswordInput } from '@/components/PasswordInput';
import { Button, Field, Input } from '@/components/ui';
import { ApiError } from '@/lib/api';
import { useAuth } from '@/lib/auth';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_RE = /^\+?[0-9\s\-()]{7,20}$/;

/** Public sign-up. There is intentionally no role selector: the backend always creates an employee. */
export default function RegisterPage() {
  const { register, user, loading } = useAuth();
  const router = useRouter();
  const [form, setForm] = useState({
    first_name: '',
    last_name: '',
    email: '',
    phone: '',
    password: '',
    confirm: '',
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!loading && user) router.replace('/dashboard');
  }, [user, loading, router]);

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm({ ...form, [k]: e.target.value });

  const validate = () => {
    const e: Record<string, string> = {};
    if (form.first_name.trim().length < 2) e.first_name = 'Kamida 2 ta belgi';
    if (form.last_name.trim().length < 2) e.last_name = 'Kamida 2 ta belgi';
    if (!EMAIL_RE.test(form.email.trim())) e.email = 'Email formati noto‘g‘ri';
    if (form.phone && !PHONE_RE.test(form.phone)) e.phone = 'Telefon raqam noto‘g‘ri';
    if (form.password.length < 8) e.password = 'Kamida 8 ta belgi';
    else if (!/[A-Za-z]/.test(form.password) || !/\d/.test(form.password))
      e.password = 'Kamida bitta harf va bitta raqam bo‘lishi kerak';
    if (form.confirm !== form.password) e.confirm = 'Parollar mos emas';
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    if (!validate()) return;
    setSubmitting(true);
    try {
      await register({
        first_name: form.first_name.trim(),
        last_name: form.last_name.trim(),
        email: form.email.trim(),
        password: form.password,
        ...(form.phone ? { phone: form.phone.trim() } : {}),
      });
      router.replace('/dashboard');
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.status === 409) setErrors({ email: 'Bu email bilan foydalanuvchi allaqachon mavjud' });
        else {
          setErrors(err.fieldErrors());
          setFormError(err.status === 400 ? 'Ma’lumotlarni tekshiring' : err.message);
        }
      } else setFormError('Xatolik yuz berdi');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthLayout title="Ro‘yxatdan o‘tish" subtitle="Yangi hisob «Xodim» roli bilan yaratiladi">
      <form onSubmit={onSubmit} className="space-y-4" noValidate>
        {formError && (
          <div role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2.5 text-sm text-rose-700">
            {formError}
          </div>
        )}
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Ism" required error={errors.first_name}>
            <Input value={form.first_name} onChange={set('first_name')} error={errors.first_name} autoComplete="given-name" />
          </Field>
          <Field label="Familiya" required error={errors.last_name}>
            <Input value={form.last_name} onChange={set('last_name')} error={errors.last_name} autoComplete="family-name" />
          </Field>
        </div>
        <Field label="Email" required error={errors.email}>
          <Input type="email" value={form.email} onChange={set('email')} error={errors.email} autoComplete="email" />
        </Field>
        <Field label="Telefon" error={errors.phone} hint="Ixtiyoriy, masalan: +998 90 123 45 67">
          <Input type="tel" value={form.phone} onChange={set('phone')} error={errors.phone} autoComplete="tel" />
        </Field>
        <Field label="Parol" required error={errors.password} hint="Kamida 8 belgi, harf va raqam">
          <PasswordInput value={form.password} onChange={set('password')} error={errors.password} autoComplete="new-password" />
        </Field>
        <Field label="Parolni tasdiqlang" required error={errors.confirm}>
          <PasswordInput value={form.confirm} onChange={set('confirm')} error={errors.confirm} autoComplete="new-password" />
        </Field>
        <Button type="submit" className="w-full py-2.5" loading={submitting}>
          Ro‘yxatdan o‘tish
        </Button>
      </form>
      <p className="mt-6 text-center text-sm text-slate-500">
        Hisobingiz bormi?{' '}
        <Link href="/login" className="font-medium text-brand-600 hover:text-brand-700">
          Kirish
        </Link>
      </p>
    </AuthLayout>
  );
}
