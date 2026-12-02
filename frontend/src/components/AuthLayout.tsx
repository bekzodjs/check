import { CheckCircle2, LayoutGrid } from 'lucide-react';

/** Split-screen layout for login/register: brand panel on desktop, form only on mobile. */
export function AuthLayout({ title, subtitle, children }: { title: string; subtitle: string; children: React.ReactNode }) {
  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <aside className="relative hidden overflow-hidden bg-brand-700 p-12 text-white lg:flex lg:flex-col lg:justify-between">
        <div className="absolute -right-24 -top-24 h-96 w-96 rounded-full bg-brand-500/40 blur-3xl" />
        <div className="absolute -bottom-32 -left-16 h-96 w-96 rounded-full bg-indigo-900/50 blur-3xl" />
        <div className="relative flex items-center gap-2 text-lg font-semibold">
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-white/15">
            <LayoutGrid className="h-5 w-5" />
          </span>
          Webtexno CRM
        </div>
        <div className="relative max-w-md">
          <h2 className="text-3xl font-semibold leading-tight">Mijozlar va topshiriqlar — bitta joyda.</h2>
          <ul className="mt-8 space-y-3 text-brand-100">
            {[
              'Rolga asoslangan kirish: Admin, Menejer, Xodim',
              'Kanban doska bilan topshiriqlar nazorati',
              'Muddati o‘tgan ishlar va statistika',
            ].map((t) => (
              <li key={t} className="flex items-center gap-3">
                <CheckCircle2 className="h-5 w-5 text-emerald-300" /> {t}
              </li>
            ))}
          </ul>
        </div>
        <p className="relative text-sm text-brand-200">© {new Date().getFullYear()} Webtexno X/K</p>
      </aside>

      <main className="flex items-center justify-center px-4 py-10 sm:px-8">
        <div className="w-full max-w-md">
          <div className="mb-8 flex items-center gap-2 text-lg font-semibold text-brand-700 lg:hidden">
            <LayoutGrid className="h-6 w-6" /> Webtexno CRM
          </div>
          <h1 className="text-2xl font-semibold text-slate-900">{title}</h1>
          <p className="mt-1 text-sm text-slate-500">{subtitle}</p>
          <div className="mt-8">{children}</div>
        </div>
      </main>
    </div>
  );
}
