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

export default function LoginPage() {
  const { login, user, loading } = useAuth();
  const router = useRouter();
  const [form, setForm] = useState({ email: '', password: '' });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!loading && user) router.replace('/dashboard');
  }, [user, loading, router]);

  const validate = () => {
    const e: Record<string, string> = {};
    if (!form.email.trim()) e.email = 'Email kiritilishi shart';
    else if (!EMAIL_RE.test(form.email.trim())) e.email = 'Email formati noto‘g‘ri';
    if (!form.password) e.password = 'Parol kiritilishi shart';
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    if (!validate()) return;
    setSubmitting(true);
    try {
      await login(form.email.trim(), form.password);
      router.replace('/dashboard');
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : 'Xatolik yuz berdi';
      setFormError(
        msg.includes('deactivated')
          ? 'Hisobingiz faolsizlantirilgan. Administratorga murojaat qiling.'
          : msg.includes('Invalid email or password')
            ? 'Email yoki parol noto‘g‘ri'
            : msg,
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthLayout title="Tizimga kirish" subtitle="Hisobingiz ma’lumotlarini kiriting">
      <form onSubmit={onSubmit} className="space-y-4" noValidate>
        {formError && (
          <div role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2.5 text-sm text-rose-700">
            {formError}
          </div>
        )}
        <Field label="Email" error={errors.email}>
          <Input
            type="email"
            autoComplete="email"
            placeholder="siz@kompaniya.uz"
            value={form.email}
            error={errors.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
          />
        </Field>
        <Field label="Parol" error={errors.password}>
          <PasswordInput
            autoComplete="current-password"
            placeholder="••••••••"
            value={form.password}
            error={errors.password}
            onChange={(e) => setForm({ ...form, password: e.target.value })}
          />
        </Field>
        <Button type="submit" className="w-full py-2.5" loading={submitting}>
          Kirish
        </Button>
      </form>
      <p className="mt-6 text-center text-sm text-slate-500">
        Hisobingiz yo‘qmi?{' '}
        <Link href="/register" className="font-medium text-brand-600 hover:text-brand-700">
          Ro‘yxatdan o‘tish
        </Link>
      </p>
    </AuthLayout>
  );
}
