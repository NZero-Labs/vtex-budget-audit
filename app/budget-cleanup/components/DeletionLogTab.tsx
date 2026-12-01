'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  Badge,
  Button,
  Card,
  Pagination,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui';
import { readJson } from '@/lib/budgetCleanup/readJson';
import { formatDateBR } from '@/lib/budgetCleanup/dateRange';

interface LogRow {
  id: number;
  batchId: string;
  budgetDocumentId: string;
  idBudget: string | null;
  budgetCreatedAt: string | null;
  deletedByEmail: string;
  deletedAt: string;
  status: 'SUCCESS' | 'FAILED';
  errorMessage: string | null;
}

interface Filters {
  from: string;
  to: string;
  email: string;
  idBudget: string;
  status: '' | 'SUCCESS' | 'FAILED';
}

const EMPTY: Filters = { from: '', to: '', email: '', idBudget: '', status: '' };

function toQuery(f: Filters) {
  const qs = new URLSearchParams();
  Object.entries(f).forEach(([k, v]) => v && qs.set(k, v));
  return qs;
}

export function DeletionLogTab() {
  const [draft, setDraft] = useState<Filters>(EMPTY);
  const [filters, setFilters] = useState<Filters>(EMPTY);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [rows, setRows] = useState<LogRow[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const qs = toQuery(filters);
      qs.set('page', String(page));
      qs.set('pageSize', String(pageSize));
      const res = await fetch(`/api/budget-cleanup/history?${qs}`);
      const json = await readJson(res);
      if (!res.ok) throw new Error(json.message || 'Erro ao carregar histórico');
      setRows(json.data);
      setTotal(json.total);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }, [filters, page, pageSize]);

  useEffect(() => {
    load();
  }, [load]);

  function download(format: 'csv' | 'xlsx') {
    const qs = toQuery(filters);
    qs.set('format', format);
    window.location.href = `/api/budget-cleanup/history/export?${qs}`;
  }

  const inputClass =
    'rounded-md border border-grey-medium/40 bg-white dark:bg-gray-800 px-3 py-2 text-brand-black dark:text-white';

  return (
    <div className="space-y-6">
      <Card>
        <form
          className="flex flex-wrap items-end gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            setPage(1);
            setFilters(draft);
          }}
        >
          <label className="flex flex-col text-sm gap-1">
            Excluído de
            <input type="date" className={inputClass} value={draft.from}
              onChange={(e) => setDraft({ ...draft, from: e.target.value })} />
          </label>
          <label className="flex flex-col text-sm gap-1">
            Até
            <input type="date" className={inputClass} value={draft.to}
              onChange={(e) => setDraft({ ...draft, to: e.target.value })} />
          </label>
          <label className="flex flex-col text-sm gap-1">
            E-mail do usuário
            <input type="text" className={inputClass} value={draft.email}
              onChange={(e) => setDraft({ ...draft, email: e.target.value })} />
          </label>
          <label className="flex flex-col text-sm gap-1">
            Nº Orçamento
            <input type="text" className={inputClass} value={draft.idBudget}
              onChange={(e) => setDraft({ ...draft, idBudget: e.target.value })} />
          </label>
          <label className="flex flex-col text-sm gap-1">
            Status
            <select className={inputClass} value={draft.status}
              onChange={(e) => setDraft({ ...draft, status: e.target.value as Filters['status'] })}>
              <option value="">Todos</option>
              <option value="SUCCESS">Excluído</option>
              <option value="FAILED">Falhou</option>
            </select>
          </label>
          <Button type="submit" isLoading={loading}>
            Filtrar
          </Button>
          <div className="flex gap-2 ml-auto">
            <Button type="button" variant="outline" onClick={() => download('csv')} disabled={total === 0}>
              Baixar CSV
            </Button>
            <Button type="button" variant="outline" onClick={() => download('xlsx')} disabled={total === 0}>
              Baixar XLSX
            </Button>
          </div>
        </form>
      </Card>

      {error && <div className="p-4 rounded-md bg-status-error/10 text-status-error">{error}</div>}

      <Card>
        <Table>
          <TableHeader>
            <tr>
              <TableHead>Nº Orçamento</TableHead>
              <TableHead>Criado em</TableHead>
              <TableHead>Excluído por</TableHead>
              <TableHead>Data da exclusão</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Erro</TableHead>
            </tr>
          </TableHeader>
          <TableBody>
            {rows.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} align="center">
                  {loading ? 'Carregando…' : 'Nenhuma exclusão registrada.'}
                </TableCell>
              </TableRow>
            ) : (
              rows.map((r) => (
                <TableRow key={r.id}>
                  <TableCell className="font-medium">#{r.idBudget ?? r.budgetDocumentId}</TableCell>
                  <TableCell>{formatDateBR(r.budgetCreatedAt, true)}</TableCell>
                  <TableCell>{r.deletedByEmail}</TableCell>
                  <TableCell>{formatDateBR(r.deletedAt, true)}</TableCell>
                  <TableCell>
                    <Badge variant={r.status === 'SUCCESS' ? 'success' : 'error'}>
                      {r.status === 'SUCCESS' ? 'Excluído' : 'Falhou'}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-xs text-gray-500">{r.errorMessage ?? ''}</TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
        <Pagination
          page={page}
          pageSize={pageSize}
          total={total}
          disabled={loading}
          onPageChange={setPage}
          onPageSizeChange={(s) => {
            setPageSize(s);
            setPage(1);
          }}
        />
      </Card>
    </div>
  );
}
