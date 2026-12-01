/**
 * Geração do relatório de exclusões (CSV / linhas para XLSX)
 */

import { formatDateBR } from './dateRange';

export interface DeletionLogRow {
  idBudget: string | null;
  budgetDocumentId: string;
  budgetCreatedAt: Date | string | null;
  deletedByEmail: string;
  deletedAt: Date | string;
  status: 'SUCCESS' | 'FAILED';
  errorMessage: string | null;
  batchId: string;
}

export const REPORT_HEADERS = [
  'Nº Orçamento',
  'ID Documento',
  'Data de criação do orçamento',
  'Excluído por (e-mail)',
  'Data da exclusão',
  'Status',
  'Erro',
  'Lote',
];

export function toReportRows(logs: DeletionLogRow[]): string[][] {
  return logs.map((l) => [
    l.idBudget ?? '',
    l.budgetDocumentId,
    formatDateBR(l.budgetCreatedAt, true),
    l.deletedByEmail,
    formatDateBR(l.deletedAt, true),
    l.status === 'SUCCESS' ? 'Excluído' : 'Falhou',
    l.errorMessage ?? '',
    l.batchId,
  ]);
}

function escapeCsv(value: string): string {
  return /[";\n\r]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
}

/** CSV com separador ";" e BOM para abrir corretamente no Excel pt-BR */
export function buildCsv(logs: DeletionLogRow[]): string {
  const lines = [REPORT_HEADERS, ...toReportRows(logs)].map((row) => row.map(escapeCsv).join(';'));
  return '\uFEFF' + lines.join('\r\n');
}
