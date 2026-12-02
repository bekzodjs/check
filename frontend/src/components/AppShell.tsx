'use client';

import clsx from 'clsx';
import { Building2, KanbanSquare, LayoutDashboard, LayoutGrid, LogOut, Menu, UserCircle, Users, X } from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useAuth } from '@/lib/auth';
import { fullName, initials, ROLE_LABEL } from '@/lib/format';
import type { Role } from '@/lib/types';
import { Avatar, PageLoader } from './ui';

const NAV: { href: string; label: string; icon: typeof LayoutDashboard; roles?: Role[] }[] = [
  { href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/clients', label: 'Mijozlar', icon: Building2 },
  { href: '/tasks', label: 'Topshiriqlar', icon: KanbanSquare },
  { href: '/users', label: 'Foydalanuvchilar', icon: Users, roles: ['admin'] },
  { href: '/profile', label: 'Profil', icon: UserCircle },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const { user, loading, logout } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!loading && !user) router.replace('/login');
  }, [loading, user, router]);

  useEffect(() => setOpen(false), [pathname]);

  if (loading || !user) return <PageLoader />;

  const items = NAV.filter((n) => !n.roles || n.roles.includes(user.role));

  const sidebar = (
    <div className="flex h-full flex-col">
      <div className="flex h-16 items-center gap-2 px-5 text-base font-semibold text-slate-900">
        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-600 text-white">
          <LayoutGrid className="h-4 w-4" />
        </span>
        Webtexno CRM
      </div>
      <nav className="flex-1 space-y-1 px-3 py-2">
        {items.map(({ href, label, icon: Icon }) => {
          const active = pathname === href || pathname.startsWith(href + '/');
          return (
            <Link
              key={href}
              href={href}
              className={clsx(
                'flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition',
                active ? 'bg-brand-50 text-brand-700' : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900',
              )}
            >
              <Icon className="h-[18px] w-[18px]" />
              {label}
            </Link>
          );
        })}
      </nav>
      <div className="border-t border-slate-200 p-3">
        <div className="flex items-center gap-3 rounded-lg px-2 py-2">
          <Avatar text={initials(user)} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium text-slate-900">{fullName(user)}</p>
            <p className="truncate text-xs text-slate-500">{ROLE_LABEL[user.role]}</p>
          </div>
          <button
            onClick={async () => {
              await logout();
              router.replace('/login');
            }}
            className="rounded-md p-2 text-slate-400 hover:bg-slate-100 hover:text-rose-600"
            title="Chiqish"
            aria-label="Chiqish"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen">
      {/* Desktop / tablet-landscape sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-60 border-r border-slate-200 bg-white lg:block">{sidebar}</aside>

      {/* Mobile drawer */}
      {open && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-slate-900/40" onClick={() => setOpen(false)} />
          <aside className="animate-fade-in absolute inset-y-0 left-0 w-64 bg-white shadow-xl">
            <button
              className="absolute right-3 top-4 rounded-md p-1 text-slate-400 hover:bg-slate-100"
              onClick={() => setOpen(false)}
              aria-label="Menyuni yopish"
            >
              <X className="h-5 w-5" />
            </button>
            {sidebar}
          </aside>
        </div>
      )}

      <div className="lg:pl-60">
        <header className="sticky top-0 z-20 flex h-14 items-center gap-3 border-b border-slate-200 bg-white/90 px-4 backdrop-blur lg:hidden">
          <button onClick={() => setOpen(true)} className="rounded-md p-1.5 text-slate-600 hover:bg-slate-100" aria-label="Menyu">
            <Menu className="h-5 w-5" />
          </button>
          <span className="font-semibold text-slate-900">Webtexno CRM</span>
          <Avatar text={initials(user)} className="ml-auto h-7 w-7" />
        </header>
        <main className="mx-auto max-w-[1400px] px-4 py-6 sm:px-6 lg:px-8">{children}</main>
      </div>
    </div>
  );
}
