'use client';

import { Building2, Mail, Pencil, Phone, Plus, Search, Trash2 } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { useToast } from '@/components/toast';
import { Button, Card, ConfirmDialog, EmptyState, Input, PageHeader, Pagination, Select, Spinner } from '@/components/ui';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { fmtDate, fullName } from '@/lib/format';
import { useDebounced } from '@/lib/hooks';
import type { Client, Paginated } from '@/lib/types';
import { ClientForm } from './ClientForm';

const ORDERINGS = [
  { value: '-created_at', label: 'Avval yangilari' },
  { value: 'created_at', label: 'Avval eskilari' },
  { value: 'full_name', label: 'Ism (A–Z)' },
  { value: '-full_name', label: 'Ism (Z–A)' },
  { value: 'company_name', label: 'Kompaniya (A–Z)' },
];

export default function ClientsPage() {
  const { user } = useAuth();
  const toast = useToast();
  const [search, setSearch] = useState('');
  const [company, setCompany] = useState('');
  const [ordering, setOrdering] = useState('-created_at');
  const [page, setPage] = useState(1);
  const [data, setData] = useState<Paginated<Client> | null>(null);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<Client | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [deleting, setDeleting] = useState<Client | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  const q = useDebounced(search);
  const c = useDebounced(company);
  const canWrite = user?.role === 'admin' || user?.role === 'manager';
  const canEdit = (cl: Client) => user?.role === 'admin' || cl.created_by_id === user?.id;

  const load = useCallback(() => {
    setLoading(true);
    api<Paginated<Client>>('/clients', { query: { search: q, company_name: c, ordering, page, page_size: 10 } })
      .then(setData)
      .catch((e) => toast(e.message, 'error'))
      .finally(() => setLoading(false));
  }, [q, c, ordering, page, toast]);

  useEffect(() => setPage(1), [q, c, ordering]);
  useEffect(load, [load]);

  const remove = async () => {
    if (!deleting) return;
    setDeleteLoading(true);
    try {
      await api(`/clients/${deleting.id}`, { method: 'DELETE' });
      toast('Mijoz o‘chirildi');
      setDeleting(null);
      load();
    } catch (e) {
      toast((e as Error).message, 'error');
    } finally {
      setDeleteLoading(false);
    }
  };

  return (
    <>
      <PageHeader
        title="Mijozlar"
        subtitle={user?.role === 'employee' ? 'Sizga biriktirilgan topshiriqlar mijozlari' : 'Mijozlar bazasini boshqaring'}
        actions={
          canWrite && (
            <Button
              onClick={() => {
                setEditing(null);
                setFormOpen(true);
              }}
            >
              <Plus className="h-4 w-4" /> Yangi mijoz
            </Button>
          )
        }
      />

      <Card>
        <div className="grid gap-3 border-b border-slate-100 p-4 sm:grid-cols-[1fr_200px_200px]">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input
              placeholder="Ism, telefon, email yoki kompaniya…"
              className="pl-9"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              aria-label="Qidiruv"
            />
          </div>
          <Input placeholder="Kompaniya bo‘yicha filtr" value={company} onChange={(e) => setCompany(e.target.value)} aria-label="Kompaniya filtri" />
          <Select value={ordering} onChange={(e) => setOrdering(e.target.value)} aria-label="Saralash">
            {ORDERINGS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </Select>
        </div>

        {loading && !data ? (
          <div className="flex justify-center py-16">
            <Spinner />
          </div>
        ) : data && data.results.length === 0 ? (
          <div className="p-4">
            <EmptyState title="Mijozlar topilmadi" text={q || c ? 'Qidiruv shartlarini o‘zgartirib ko‘ring' : 'Birinchi mijozni qo‘shing'} />
          </div>
        ) : (
          <div className={loading ? 'opacity-60 transition' : 'transition'}>
            {/* Table (≥ 768px) */}
            <div className="scroll-thin hidden overflow-x-auto md:block">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-xs font-medium uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Mijoz</th>
                    <th className="px-4 py-3">Kompaniya</th>
                    <th className="px-4 py-3">Aloqa</th>
                    <th className="hidden px-4 py-3 xl:table-cell">Mas’ul</th>
                    <th className="px-4 py-3">Qo‘shilgan</th>
                    <th className="px-4 py-3 text-right">Amallar</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data?.results.map((cl) => (
                    <tr key={cl.id} className="hover:bg-slate-50/60">
                      <td className="px-4 py-3">
                        <p className="font-medium text-slate-900">{cl.full_name}</p>
                        {cl.address && <p className="max-w-[220px] truncate text-xs text-slate-500">{cl.address}</p>}
                      </td>
                      <td className="px-4 py-3 text-slate-600">{cl.company_name || '—'}</td>
                      <td className="px-4 py-3 text-slate-600">
                        <p>{cl.phone}</p>
                        {cl.email && <p className="text-xs text-slate-500">{cl.email}</p>}
                      </td>
                      <td className="hidden px-4 py-3 text-slate-600 xl:table-cell">{fullName(cl.created_by)}</td>
                      <td className="px-4 py-3 text-slate-600">{fmtDate(cl.created_at)}</td>
                      <td className="px-4 py-3">
                        <RowActions
                          show={canWrite && canEdit(cl)}
                          onEdit={() => {
                            setEditing(cl);
                            setFormOpen(true);
                          }}
                          onDelete={() => setDeleting(cl)}
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Cards (< 768px) */}
            <ul className="divide-y divide-slate-100 md:hidden">
              {data?.results.map((cl) => (
                <li key={cl.id} className="flex gap-3 p-4">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-600">
                    <Building2 className="h-5 w-5" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="font-medium text-slate-900">{cl.full_name}</p>
                    {cl.company_name && <p className="text-sm text-slate-500">{cl.company_name}</p>}
                    <p className="mt-1 flex items-center gap-1.5 text-sm text-slate-600">
                      <Phone className="h-3.5 w-3.5" /> {cl.phone}
                    </p>
                    {cl.email && (
                      <p className="flex items-center gap-1.5 truncate text-sm text-slate-600">
                        <Mail className="h-3.5 w-3.5" /> {cl.email}
                      </p>
                    )}
                  </div>
                  <RowActions
                    show={canWrite && canEdit(cl)}
                    onEdit={() => {
                      setEditing(cl);
                      setFormOpen(true);
                    }}
                    onDelete={() => setDeleting(cl)}
                  />
                </li>
              ))}
            </ul>
          </div>
        )}
        {data && <Pagination page={data.page} totalPages={data.total_pages} count={data.count} onChange={setPage} />}
      </Card>

      <ClientForm
        open={formOpen}
        client={editing}
        onClose={() => setFormOpen(false)}
        onSaved={() => {
          setFormOpen(false);
          load();
        }}
      />
      <ConfirmDialog
        open={!!deleting}
        title="Mijozni o‘chirish"
        text={`«${deleting?.full_name}» o‘chirilsinmi? O‘chirilgan mijozga yangi topshiriq biriktirib bo‘lmaydi.`}
        onCancel={() => setDeleting(null)}
        onConfirm={remove}
        loading={deleteLoading}
      />
    </>
  );
}

function RowActions({ show, onEdit, onDelete }: { show: boolean; onEdit: () => void; onDelete: () => void }) {
  if (!show) return null;
  return (
    <div className="flex shrink-0 justify-end gap-1">
      <button onClick={onEdit} className="rounded-md p-2 text-slate-400 hover:bg-slate-100 hover:text-brand-600" title="Tahrirlash" aria-label="Tahrirlash">
        <Pencil className="h-4 w-4" />
      </button>
      <button onClick={onDelete} className="rounded-md p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-600" title="O‘chirish" aria-label="O‘chirish">
        <Trash2 className="h-4 w-4" />
      </button>
    </div>
  );
}
