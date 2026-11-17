'use client';

import { useState } from 'react';
import Link from 'next/link';
import * as XLSX from 'xlsx';
import { Button, Card, Badge, Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@/components/ui';
import { extractCnpjsFromRows, IntegratorUpdateMode } from '@/lib/integrators/cnpj';

interface BulkResult {
  cnpj: string;
  status: 'updated' | 'already' | 'not_found' | 'invalid' | 'error';
  integratorId?: string;
  error?: string;
}

interface BulkResponse {
  mode: IntegratorUpdateMode;
  value: string;
  summary: { total: number; updated: number; already: number; notFound: number; invalid: number; errors: number };
  results: BulkResult[];
}

const MODES: { value: IntegratorUpdateMode; label: string; description: string }[] = [
  { value: 'has_used_coupon', label: 'Base de clientes do cupom ativa', description: 'Define has_used_coupon = "false"' },
  { value: 'repurchase', label: 'Segunda compra', description: 'Define repurchase = "false"' },
];

const STATUS_LABEL: Record<BulkResult['status'], { label: string; variant: 'success' | 'info' | 'warning' | 'error' }> = {
  updated: { label: 'Atualizado', variant: 'success' },
  already: { label: 'Já estava', variant: 'info' },
  not_found: { label: 'Não encontrado', variant: 'warning' },
  invalid: { label: 'CNPJ inválido', variant: 'error' },
  error: { label: 'Erro', variant: 'error' },
};

export default function UpdateIntegratorsPage() {
  const [mode, setMode] = useState<IntegratorUpdateMode>('has_used_coupon');
  const [fileName, setFileName] = useState('');
  const [cnpjs, setCnpjs] = useState<string[]>([]);
  const [invalid, setInvalid] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [response, setResponse] = useState<BulkResponse | null>(null);

  const handleFile = async (file: File | undefined) => {
    setError(null);
    setResponse(null);
    setCnpjs([]);
    setInvalid([]);
    if (!file) return;
    setFileName(file.name);
    try {
      const buffer = await file.arrayBuffer();
      const workbook = XLSX.read(buffer, { type: 'array', raw: true });
      const sheet = workbook.Sheets[workbook.SheetNames[0]];
      const rows = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, raw: false, defval: '' });
      const { valid, invalid } = extractCnpjsFromRows(rows);
      setCnpjs(valid);
      setInvalid(invalid);
      if (!valid.length) setError('Nenhum CNPJ válido encontrado na planilha.');
    } catch {
      setError('Não foi possível ler o arquivo. Envie um .xlsx ou .csv válido.');
    }
  };

  const handleSubmit = async () => {
    const selected = MODES.find((m) => m.value === mode)!;
    if (!confirm(`Atualizar ${cnpjs.length} integradores?\n${selected.label}: ${selected.description}`)) return;

    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/integrators/bulk-update', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode, cnpjs: [...cnpjs, ...invalid] }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.message ?? 'Erro ao atualizar integradores');
        return;
      }
      setResponse(json as BulkResponse);
    } catch {
      setError('Erro de conexão. Tente novamente.');
    } finally {
      setLoading(false);
    }
  };

  const downloadCsv = () => {
    if (!response) return;
    const lines = ['cnpj;status;integratorId;erro', ...response.results.map((r) =>
      [r.cnpj, STATUS_LABEL[r.status].label, r.integratorId ?? '', (r.error ?? '').replace(/[;\n]/g, ' ')].join(';')
    )];
    const blob = new Blob(['﻿' + lines.join('\n')], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `resultado-${response.mode}.csv`;
    a.click();
    URL.revokeObjectURL(url);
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
                onChange={() => { setMode(m.value); setResponse(null); }}
                className="mt-1"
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
        <input
          type="file"
          accept=".xlsx,.xls,.csv"
          onChange={(e) => handleFile(e.target.files?.[0])}
          className="block text-sm text-gray-700 dark:text-gray-200"
        />
        {fileName && (
          <p className="mt-3 text-sm text-gray-600 dark:text-gray-300">
            {fileName}: <strong>{cnpjs.length}</strong> CNPJs válidos
            {invalid.length > 0 && <>, <strong className="text-red-500">{invalid.length}</strong> inválidos</>}
          </p>
        )}
        {error && <p className="mt-3 text-sm text-red-500">{error}</p>}
        <div className="mt-4">
          <Button onClick={handleSubmit} disabled={!cnpjs.length || loading} isLoading={loading}>
            Atualizar integradores
          </Button>
        </div>
      </Card>

      {response && (
        <Card title="Resultado">
          <div className="flex flex-wrap gap-2 mb-4">
            <Badge variant="success">Atualizados: {response.summary.updated}</Badge>
            <Badge variant="info">Já estavam: {response.summary.already}</Badge>
            <Badge variant="warning">Não encontrados: {response.summary.notFound}</Badge>
            <Badge variant="error">Inválidos: {response.summary.invalid}</Badge>
            <Badge variant="error">Erros: {response.summary.errors}</Badge>
            <Button size="sm" variant="outline" onClick={downloadCsv} className="ml-auto">Baixar CSV</Button>
          </div>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>CNPJ</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>ID IN</TableHead>
                <TableHead>Detalhe</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {response.results.map((r) => (
                <TableRow key={r.cnpj}>
                  <TableCell className="font-mono">{r.cnpj}</TableCell>
                  <TableCell><Badge variant={STATUS_LABEL[r.status].variant}>{STATUS_LABEL[r.status].label}</Badge></TableCell>
                  <TableCell className="font-mono text-xs">{r.integratorId ?? '-'}</TableCell>
                  <TableCell className="text-xs text-red-500">{r.error ?? ''}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      )}
    </div>
  );
}
