'use client';

import { useMemo, useRef, useState } from 'react';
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
import { formatDateBR, getCutoffDate, getMaxMonth } from '@/lib/budgetCleanup/dateRange';
import type { OldBudgetSummary } from '@/lib/vtex/masterData';

type Mode = 'month' | 'range';

interface SearchState {
  from: string;
  to?: string;
  page: number;
  pageSize: number;
}

interface DeleteResult {
  id: string;
  idBudget: string | null;
  createdIn: string | null;
  status: 'deleted' | 'not_found' | 'not_eligible' | 'error';
  error?: string;
}

/** Orçamentos por requisição: lotes menores evitam estourar o tempo limite da função na Vercel */
const CHUNK = 50;

const STATUS_LABEL: Record<DeleteResult['status'], { label: string; variant: 'success' | 'warning' | 'error' }> = {
  deleted: { label: 'Excluído', variant: 'success' },
  not_found: { label: 'Não encontrado', variant: 'warning' },
  not_eligible: { label: 'Bloqueado (< 6 meses)', variant: 'warning' },
  error: { label: 'Erro', variant: 'error' },
};

const currency = (v?: number | null) =>
  v == null ? '—' : v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

export function BudgetSearchTab() {
  const maxMonth = useMemo(() => getMaxMonth(), []);
  const cutoff = useMemo(() => getCutoffDate(), []);

  const [mode, setMode] = useState<Mode>('month');
  const [month, setMonth] = useState(maxMonth);
  const [fromMonth, setFromMonth] = useState(maxMonth);
  const [toMonth, setToMonth] = useState(maxMonth);

  const [search, setSearch] = useState<SearchState | null>(null);
  const [rows, setRows] = useState<OldBudgetSummary[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [selected, setSelected] = useState<Map<string, OldBudgetSummary>>(new Map());
  const [confirm, setConfirm] = useState<OldBudgetSummary[] | null>(null);
  const [deleting, setDeleting] = useState<{ done: number; total: number } | null>(null);
  const [results, setResults] = useState<DeleteResult[] | null>(null);

  async function load(state: SearchState) {
    setLoading(true);
    setError(null);
    try {
      const qs = new URLSearchParams({ from: state.from, page: String(state.page), pageSize: String(state.pageSize) });
      if (state.to) qs.set('to', state.to);
      const res = await fetch(`/api/budget-cleanup/search?${qs}`);
      const json = await readJson(res);
      if (!res.ok) throw new Error(json.message || 'Erro ao buscar orçamentos');
      setRows(json.data);
      setTotal(json.total);
      setSearch(state);
      setNotice(
        json.range?.clamped
          ? `O período foi limitado até ${formatDateBR(json.range.end)} (orçamentos mais recentes não podem ser excluídos).`
          : null
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }

  function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    setSelected(new Map());
    setResults(null);
    const pageSize = search?.pageSize ?? 25;
    if (mode === 'month') load({ from: month, page: 1, pageSize });
    else load({ from: fromMonth, to: toMonth, page: 1, pageSize });
  }

  const pageAllSelected = rows.length > 0 && rows.every((r) => selected.has(r.id));

  function toggle(row: OldBudgetSummary) {
    setSelected((prev) => {
      const next = new Map(prev);
      if (next.has(row.id)) next.delete(row.id);
      else next.set(row.id, row);
      return next;
    });
  }

  function togglePage() {
    setSelected((prev) => {
      const next = new Map(prev);
      if (pageAllSelected) rows.forEach((r) => next.delete(r.id));
      else rows.forEach((r) => next.set(r.id, r));
      return next;
    });
  }

  const deletingRef = useRef(false);

  async function runDelete(items: OldBudgetSummary[]) {
    // Evita disparo duplo (duplo clique / Enter repetido)
    if (deletingRef.current) return;
    deletingRef.current = true;
    items = [...new Map(items.map((b) => [b.id, b])).values()];
    setConfirm(null);
    setError(null);
    setDeleting({ done: 0, total: items.length });
    const all: DeleteResult[] = [];
    try {
      for (let i = 0; i < items.length; i += CHUNK) {
        const ids = items.slice(i, i + CHUNK).map((b) => b.id);
        const res = await fetch('/api/budget-cleanup/delete', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ids }),
        });
        const json = await readJson(res);
        if (!res.ok) throw new Error(json.message || 'Erro ao excluir orçamentos');
        all.push(...json.results);
        setDeleting({ done: Math.min(i + CHUNK, items.length), total: items.length });
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setResults(all);
      setDeleting(null);
      deletingRef.current = false;
      // Limpa toda a seleção para que itens de outras páginas não entrem na próxima exclusão sem querer
      setSelected(new Map());
      if (search) {
        // Recarrega a página atual (volta uma página se ela ficou vazia)
        const deleted = all.filter((r) => r.status === 'deleted').length;
        const remaining = total - deleted;
        const lastPage = Math.max(1, Math.ceil(remaining / search.pageSize));
        load({ ...search, page: Math.min(search.page, lastPage) });
      }
    }
  }

  const inputClass =
    'rounded-md border border-grey-medium/40 bg-white dark:bg-gray-800 px-3 py-2 text-brand-black dark:text-white';
  const summary = results && {
    deleted: results.filter((r) => r.status === 'deleted').length,
    failed: results.filter((r) => r.status !== 'deleted').length,
  };

  return (
    <div className="space-y-6">
      <Card>
        <form onSubmit={handleSearch} className="space-y-4">
          <div className="flex gap-4 text-sm">
            <label className="flex items-center gap-2">
              <input type="radio" checked={mode === 'month'} onChange={() => setMode('month')} /> Mês específico
            </label>
            <label className="flex items-center gap-2">
              <input type="radio" checked={mode === 'range'} onChange={() => setMode('range')} /> Intervalo de meses
            </label>
          </div>

          <div className="flex flex-wrap items-end gap-4">
            {mode === 'month' ? (
              <label className="flex flex-col text-sm gap-1">
                Mês de criação
                <input type="month" className={inputClass} value={month} max={maxMonth} required
                  onChange={(e) => setMonth(e.target.value)} />
              </label>
            ) : (
              <>
                <label className="flex flex-col text-sm gap-1">
                  De
                  <input type="month" className={inputClass} value={fromMonth} max={toMonth || maxMonth} required
                    onChange={(e) => setFromMonth(e.target.value)} />
                </label>
                <label className="flex flex-col text-sm gap-1">
                  Até
                  <input type="month" className={inputClass} value={toMonth} min={fromMonth} max={maxMonth} required
                    onChange={(e) => setToMonth(e.target.value)} />
                </label>
              </>
            )}
            <Button type="submit" isLoading={loading}>
              Buscar
            </Button>
          </div>

          <p className="text-sm text-gray-500">
            Somente orçamentos criados antes de <strong>{formatDateBR(cutoff)}</strong> (6 meses) podem ser buscados e
            excluídos.
          </p>
        </form>
      </Card>

      {error && <div className="p-4 rounded-md bg-status-error/10 text-status-error">{error}</div>}
      {notice && <div className="p-4 rounded-md bg-brand-cyan/10 text-brand-cyan text-sm">{notice}</div>}

      {deleting && (
        <div className="p-4 rounded-md bg-gray-100 dark:bg-gray-800 text-sm">
          Excluindo orçamentos… {deleting.done}/{deleting.total}
        </div>
      )}

      {results && summary && (
        <Card>
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-semibold">
              Resultado: {summary.deleted} excluído(s)
              {summary.failed > 0 && `, ${summary.failed} não excluído(s)`}
            </h3>
            <Button variant="ghost" size="sm" onClick={() => setResults(null)}>
              Fechar
            </Button>
          </div>
          {summary.failed > 0 && (
            <ul className="text-sm space-y-1">
              {results.filter((r) => r.status !== 'deleted').map((r) => (
                <li key={r.id} className="flex gap-2 items-center">
                  <Badge variant={STATUS_LABEL[r.status].variant}>{STATUS_LABEL[r.status].label}</Badge>
                  <span>#{r.idBudget ?? r.id}</span>
                  <span className="text-gray-500">{r.error}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      )}

      {search && (
        <Card>
          <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
            <span className="text-sm text-gray-600 dark:text-gray-300">
              {selected.size} selecionado(s)
              {(() => {
                const outside = [...selected.keys()].filter((id) => !rows.some((r) => r.id === id)).length;
                return outside > 0 ? ` (${outside} em outras páginas)` : '';
              })()}
              {selected.size > 0 && (
                <button className="ml-2 underline" onClick={() => setSelected(new Map())}>
                  limpar seleção
                </button>
              )}
            </span>
            <Button
              variant="danger"
              size="sm"
              disabled={selected.size === 0 || !!deleting}
              onClick={() => setConfirm([...selected.values()])}
            >
              Excluir selecionados ({selected.size})
            </Button>
          </div>

          <Table>
            <TableHeader>
              <tr>
                <TableHead>
                  <input type="checkbox" aria-label="Selecionar página" checked={pageAllSelected} onChange={togglePage}
                    disabled={rows.length === 0} />
                </TableHead>
                <TableHead>Nº Orçamento</TableHead>
                <TableHead>Cliente</TableHead>
                <TableHead>E-mail</TableHead>
                <TableHead align="right">Total</TableHead>
                <TableHead>Criado em</TableHead>
                <TableHead align="center">Ações</TableHead>
              </tr>
            </TableHeader>
            <TableBody>
              {rows.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} align="center">
                    {loading ? 'Carregando…' : 'Nenhum orçamento encontrado no período.'}
                  </TableCell>
                </TableRow>
              ) : (
                rows.map((row) => (
                  <TableRow key={row.id}>
                    <TableCell>
                      <input type="checkbox" aria-label={`Selecionar orçamento ${row.idBudget ?? row.id}`}
                        checked={selected.has(row.id)} onChange={() => toggle(row)} />
                    </TableCell>
                    <TableCell className="font-medium">#{row.idBudget ?? '—'}</TableCell>
                    <TableCell>{row.corporateName || '—'}</TableCell>
                    <TableCell>{row.email || '—'}</TableCell>
                    <TableCell align="right">{currency(row.total)}</TableCell>
                    <TableCell>{formatDateBR(row.createdIn, true)}</TableCell>
                    <TableCell align="center">
                      <Button variant="outline" size="sm" disabled={!!deleting} onClick={() => setConfirm([row])}>
                        Excluir
                      </Button>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>

          <Pagination
            page={search.page}
            pageSize={search.pageSize}
            total={total}
            disabled={loading || !!deleting}
            onPageChange={(page) => load({ ...search, page })}
            onPageSizeChange={(pageSize) => load({ ...search, page: 1, pageSize })}
          />
        </Card>
      )}

      {confirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true">
          <div className="bg-white dark:bg-gray-800 rounded-xl shadow-xl max-w-lg w-full p-6">
            <h2 className="text-lg font-bold mb-2">Confirmar exclusão</h2>
            <p className="text-sm text-gray-600 dark:text-gray-300 mb-3">
              {confirm.length === 1 ? 'O orçamento abaixo será excluído' : `${confirm.length} orçamentos serão excluídos`}{' '}
              permanentemente do Master Data. Esta ação não pode ser desfeita e ficará registrada no histórico.
            </p>
            <div className="max-h-48 overflow-y-auto text-sm border rounded-md p-2 mb-4 dark:border-gray-700">
              {confirm.map((b) => (
                <div key={b.id}>
                  #{b.idBudget ?? b.id} — criado em {formatDateBR(b.createdIn)}
                </div>
              ))}
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setConfirm(null)}>
                Cancelar
              </Button>
              <Button variant="danger" disabled={!!deleting} onClick={() => runDelete(confirm)}>
                Excluir {confirm.length > 1 ? `${confirm.length} orçamentos` : 'orçamento'}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
