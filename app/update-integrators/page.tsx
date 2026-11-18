'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import * as XLSX from 'xlsx';
import { Button, Card, Badge, Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@/components/ui';
import { extractCnpjsFromRows, IntegratorUpdateMode, SheetParseResult } from '@/lib/integrators/cnpj';

type Status = 'updated' | 'already' | 'not_found' | 'invalid' | 'duplicate' | 'error';

interface ReportRow {
  line?: number;
  cnpj: string;
  status: Status;
  reason?: string;
  integratorId?: string;
  detail?: string;
}

interface ApiResult {
  cnpj: string;
  status: Exclude<Status, 'duplicate'>;
  integratorId?: string;
  error?: string;
  detail?: string;
}

const BATCH_SIZE = 100;

const MODES: { value: IntegratorUpdateMode; label: string; description: string }[] = [
  { value: 'has_used_coupon', label: 'Base de clientes do cupom ativa', description: 'Define has_used_coupon = "false"' },
  { value: 'repurchase', label: 'Segunda compra', description: 'Define repurchase = "false"' },
];

const STATUS_LABEL: Record<Status, { label: string; variant: 'success' | 'info' | 'warning' | 'error' | 'default' }> = {
  updated: { label: 'Atualizado', variant: 'success' },
  already: { label: 'Já estava', variant: 'info' },
  not_found: { label: 'Não encontrado', variant: 'warning' },
  invalid: { label: 'CNPJ inválido', variant: 'error' },
  duplicate: { label: 'Duplicado', variant: 'default' },
  error: { label: 'Erro', variant: 'error' },
};

const PROBLEM_STATUSES: Status[] = ['not_found', 'invalid', 'duplicate', 'error'];

function downloadWorkbook(workbook: XLSX.WorkBook, fileName: string) {
  XLSX.writeFile(workbook, fileName);
}

function downloadSampleSheet() {
  const wb = XLSX.utils.book_new();
  const data = XLSX.utils.aoa_to_sheet([['cnpj'], ['11.222.333/0001-81'], ['11222333000181']]);
  data['!cols'] = [{ wch: 22 }];
  XLSX.utils.book_append_sheet(wb, data, 'CNPJs');
  const help = XLSX.utils.aoa_to_sheet([
    ['Instruções'],
    ['1. Mantenha o cabeçalho "cnpj" na primeira linha (também aceita "document" ou "documento").'],
    ['2. Um CNPJ por linha, com ou sem máscara (pontos, barra e traço são ignorados).'],
    ['3. Zeros à esquerda perdidos pelo Excel são completados automaticamente.'],
    ['4. Linhas vazias são ignoradas; CNPJs repetidos são enviados uma única vez.'],
    ['5. Os CNPJs desta planilha são apenas exemplos — substitua pelos reais.'],
  ]);
  help['!cols'] = [{ wch: 95 }];
  XLSX.utils.book_append_sheet(wb, help, 'Instruções');
  downloadWorkbook(wb, 'exemplo-atualizar-integradores.xlsx');
}

export default function UpdateIntegratorsPage() {
  const [mode, setMode] = useState<IntegratorUpdateMode>('has_used_coupon');
  const [fileName, setFileName] = useState('');
  const [parsed, setParsed] = useState<SheetParseResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [progress, setProgress] = useState<{ batch: number; batches: number; done: number; total: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [report, setReport] = useState<{ mode: IntegratorUpdateMode; rows: ReportRow[]; finishedAt: Date } | null>(null);
  const [showAll, setShowAll] = useState(false);

  const blockingIssues = parsed?.issues.filter((i) => i.severity === 'error') ?? [];
  const warnings = parsed?.issues.filter((i) => i.severity === 'warning') ?? [];

  const handleFile = async (file: File | undefined) => {
    setError(null);
    setReport(null);
    setParsed(null);
    if (!file) return;
    setFileName(file.name);
    try {
      const buffer = await file.arrayBuffer();
      const workbook = XLSX.read(buffer, { type: 'array', raw: true });
      const sheet = workbook.Sheets[workbook.SheetNames[0]];
      const rows = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, raw: false, defval: '' });
      const result = extractCnpjsFromRows(rows);
      setParsed(result);
      if (result.totalRows === 0) setError('A planilha está vazia: nenhuma linha com valor foi encontrada.');
      else if (!result.valid.length) setError('Nenhum CNPJ válido encontrado. Veja os motivos na tabela abaixo.');
    } catch {
      setError('Não foi possível ler o arquivo. Envie um .xlsx ou .csv válido (veja a planilha de exemplo).');
    }
  };

  const handleSubmit = async () => {
    if (!parsed) return;
    const selected = MODES.find((m) => m.value === mode)!;
    const ignored = blockingIssues.length + warnings.length;
    if (
      !confirm(
        `Atualizar ${parsed.valid.length} integradores?\n${selected.label}: ${selected.description}` +
          (ignored ? `\n\n${ignored} linha(s) com problema não serão enviadas.` : '')
      )
    )
      return;

    const lineOf = new Map<string, number>(parsed.valid.map((cnpj, i) => [cnpj, parsed.validLines[i]]));

    setLoading(true);
    setError(null);
    setReport(null);
    setShowAll(false);

    const rows: ReportRow[] = parsed.issues.map((i) => ({
      line: i.line,
      cnpj: i.value,
      status: i.severity === 'warning' ? 'duplicate' : 'invalid',
      reason: i.reason,
    }));

    const batches: string[][] = [];
    for (let i = 0; i < parsed.valid.length; i += BATCH_SIZE) batches.push(parsed.valid.slice(i, i + BATCH_SIZE));

    let done = 0;
    let fatal: string | null = null;

    for (let b = 0; b < batches.length; b++) {
      const batch = batches[b];
      setProgress({ batch: b + 1, batches: batches.length, done, total: parsed.valid.length });

      let batchResults: ApiResult[] | null = null;
      let batchError = '';
      try {
        const res = await fetch('/api/integrators/bulk-update', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ mode, cnpjs: batch }),
        });
        const json = await res.json().catch(() => null);
        if (res.ok && json?.results) {
          batchResults = json.results as ApiResult[];
        } else {
          batchError = json?.message ?? `Servidor retornou erro ${res.status}`;
          if (res.status === 401) fatal = batchError;
        }
      } catch {
        batchError = 'Sem conexão com o servidor (rede caiu ou tempo esgotado)';
      }

      if (batchResults) {
        for (const r of batchResults) {
          rows.push({
            line: lineOf.get(r.cnpj),
            cnpj: r.cnpj,
            status: r.status,
            reason: r.error,
            integratorId: r.integratorId,
            detail: r.detail,
          });
        }
      } else {
        for (const cnpj of batch) {
          rows.push({ line: lineOf.get(cnpj), cnpj, status: 'error', reason: `Lote ${b + 1} não processado: ${batchError}` });
        }
      }

      done += batch.length;
      if (fatal) {
        // marca os lotes restantes como não processados
        for (const rest of batches.slice(b + 1).flat()) {
          rows.push({ line: lineOf.get(rest), cnpj: rest, status: 'error', reason: `Não processado: ${fatal}` });
        }
        break;
      }
    }

    rows.sort((a, b) => (a.line ?? Infinity) - (b.line ?? Infinity));
    setReport({ mode, rows, finishedAt: new Date() });
    setProgress(null);
    setLoading(false);
    if (fatal) setError(fatal);
  };

  const summary = useMemo(() => {
    const counts: Record<Status, number> = { updated: 0, already: 0, not_found: 0, invalid: 0, duplicate: 0, error: 0 };
    report?.rows.forEach((r) => counts[r.status]++);
    return counts;
  }, [report]);

  const visibleRows = useMemo(
    () => (report ? (showAll ? report.rows : report.rows.filter((r) => PROBLEM_STATUSES.includes(r.status))) : []),
    [report, showAll]
  );

  const downloadReport = () => {
    if (!report) return;
    const selected = MODES.find((m) => m.value === report.mode)!;
    const wb = XLSX.utils.book_new();

    const resultSheet = XLSX.utils.json_to_sheet(
      report.rows.map((r) => ({
        Linha: r.line ?? '',
        CNPJ: r.cnpj,
        Status: STATUS_LABEL[r.status].label,
        Motivo: r.reason ?? '',
        'ID IN': r.integratorId ?? '',
        'Detalhe técnico': r.detail ?? '',
      }))
    );
    resultSheet['!cols'] = [{ wch: 7 }, { wch: 20 }, { wch: 16 }, { wch: 60 }, { wch: 38 }, { wch: 80 }];
    XLSX.utils.book_append_sheet(wb, resultSheet, 'Resultado');

    const summarySheet = XLSX.utils.aoa_to_sheet([
      ['Arquivo', fileName],
      ['Base', `${selected.label} (${selected.description})`],
      ['Data', report.finishedAt.toLocaleString('pt-BR')],
      [],
      ...(Object.keys(STATUS_LABEL) as Status[]).map((s) => [STATUS_LABEL[s].label, summary[s]]),
      ['Total de linhas', report.rows.length],
    ]);
    summarySheet['!cols'] = [{ wch: 18 }, { wch: 60 }];
    XLSX.utils.book_append_sheet(wb, summarySheet, 'Resumo');

    const stamp = report.finishedAt.toISOString().slice(0, 16).replace(/[:T]/g, '-');
    downloadWorkbook(wb, `relatorio-${report.mode}-${stamp}.xlsx`);
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div>
        <Link href="/home" className="text-sm text-gray-500 hover:underline">← Voltar</Link>
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white mt-2">Atualizar integradores (IN)</h1>
        <p className="text-gray-600 dark:text-gray-300">
          Envie uma planilha (.xlsx ou .csv) com a coluna <strong>cnpj</strong> (ou <strong>document</strong>).
          Somente o campo escolhido é alterado; os clientes (CL) são atualizados pela trigger.
        </p>
      </div>

      <Card title="1. Base a atualizar">
        <div className="grid sm:grid-cols-2 gap-3">
          {MODES.map((m) => (
            <label
              key={m.value}
              className={`flex items-start gap-3 p-4 rounded-lg border-2 cursor-pointer ${
                mode === m.value ? 'border-green-main bg-green-main/5' : 'border-gray-200 dark:border-gray-700'
              }`}
            >
              <input
                type="radio"
                name="mode"
                value={m.value}
                checked={mode === m.value}
                onChange={() => { setMode(m.value); setReport(null); }}
                className="mt-1"
                disabled={loading}
              />
              <span>
                <span className="block font-medium text-gray-900 dark:text-white">{m.label}</span>
                <span className="block text-sm text-gray-500 font-mono">{m.description}</span>
              </span>
            </label>
          ))}
        </div>
      </Card>

      <Card title="2. Planilha">
        <div className="flex flex-wrap items-center gap-4">
          <input
            type="file"
            accept=".xlsx,.xls,.csv"
            onChange={(e) => handleFile(e.target.files?.[0])}
            disabled={loading}
            className="block text-sm text-gray-700 dark:text-gray-200"
          />
          <Button size="sm" variant="outline" onClick={downloadSampleSheet} className="ml-auto">
            Baixar planilha de exemplo
          </Button>
        </div>

        {parsed && (
          <div className="mt-4 space-y-1 text-sm text-gray-600 dark:text-gray-300">
            <p>
              <strong>{fileName}</strong>: {parsed.totalRows} linhas lidas na coluna <em>{parsed.column}</em>
            </p>
            {!parsed.columnFound && (
              <p className="text-yellow-600">
                Coluna &quot;cnpj&quot; ou &quot;document&quot; não encontrada; foi usada a {parsed.column}.
              </p>
            )}
            <p>
              <Badge variant="success">{parsed.valid.length} CNPJs válidos</Badge>{' '}
              {blockingIssues.length > 0 && <Badge variant="error">{blockingIssues.length} inválidos</Badge>}{' '}
              {warnings.length > 0 && <Badge variant="default">{warnings.length} duplicados</Badge>}
            </p>
          </div>
        )}

        {parsed && parsed.issues.length > 0 && !report && (
          <div className="mt-4">
            <p className="text-sm font-medium text-gray-900 dark:text-white mb-2">
              Linhas com problema (não serão enviadas)
            </p>
            <div className="max-h-72 overflow-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Linha</TableHead>
                    <TableHead>Valor na planilha</TableHead>
                    <TableHead>Motivo</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {parsed.issues.map((i) => (
                    <TableRow key={`${i.line}-${i.value}`}>
                      <TableCell>{i.line}</TableCell>
                      <TableCell className="font-mono">{i.value}</TableCell>
                      <TableCell className={i.severity === 'error' ? 'text-red-500' : 'text-gray-500'}>{i.reason}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </div>
        )}

        {error && (
          <div className="mt-4 p-3 rounded-lg bg-red-50 dark:bg-red-900/20 text-sm text-red-600 dark:text-red-300">
            {error}
          </div>
        )}

        {progress && (
          <div className="mt-4">
            <p className="text-sm text-gray-600 dark:text-gray-300 mb-1">
              Lote {progress.batch} de {progress.batches} ({progress.done}/{progress.total} CNPJs)
            </p>
            <div className="h-2 rounded bg-gray-200 dark:bg-gray-700 overflow-hidden">
              <div className="h-full bg-green-main transition-all" style={{ width: `${(progress.done / progress.total) * 100}%` }} />
            </div>
          </div>
        )}

        <div className="mt-4">
          <Button onClick={handleSubmit} disabled={!parsed?.valid.length || loading} isLoading={loading}>
            Atualizar integradores
          </Button>
        </div>
      </Card>

      {report && (
        <Card title="Resultado">
          <div className="flex flex-wrap items-center gap-2 mb-4">
            <Badge variant="success">Atualizados: {summary.updated}</Badge>
            <Badge variant="info">Já estavam: {summary.already}</Badge>
            <Badge variant="warning">Não encontrados: {summary.not_found}</Badge>
            <Badge variant="error">Inválidos: {summary.invalid}</Badge>
            <Badge variant="default">Duplicados: {summary.duplicate}</Badge>
            <Badge variant="error">Erros: {summary.error}</Badge>
            <div className="ml-auto flex gap-2">
              <Button size="sm" variant="ghost" onClick={() => setShowAll((v) => !v)}>
                {showAll ? 'Mostrar só problemas' : 'Mostrar todos'}
              </Button>
              <Button size="sm" variant="outline" onClick={downloadReport}>Baixar relatório (.xlsx)</Button>
            </div>
          </div>

          {visibleRows.length === 0 ? (
            <p className="text-sm text-gray-600 dark:text-gray-300">
              Nenhum problema: todos os CNPJs foram atualizados ou já estavam com o valor correto.
            </p>
          ) : (
            <div className="max-h-[32rem] overflow-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Linha</TableHead>
                    <TableHead>CNPJ</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Motivo</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {visibleRows.map((r, idx) => (
                    <TableRow key={`${r.line}-${r.cnpj}-${idx}`}>
                      <TableCell>{r.line ?? '-'}</TableCell>
                      <TableCell className="font-mono">{r.cnpj}</TableCell>
                      <TableCell>
                        <Badge variant={STATUS_LABEL[r.status].variant}>{STATUS_LABEL[r.status].label}</Badge>
                      </TableCell>
                      <TableCell className="text-xs">
                        {r.reason ?? ''}
                        {r.detail && (
                          <details className="mt-1 text-gray-400">
                            <summary className="cursor-pointer">detalhe técnico</summary>
                            <span className="font-mono break-all">{r.detail}</span>
                          </details>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </Card>
      )}
    </div>
  );
}
