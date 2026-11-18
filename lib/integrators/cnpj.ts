/**
 * Utilitários de CNPJ para atualização em massa de integradores (IN)
 */

export type IntegratorUpdateMode = 'has_used_coupon' | 'repurchase';

/** Valor fixo gravado para cada modo */
export const MODE_VALUES: Record<IntegratorUpdateMode, 'true' | 'false'> = {
  has_used_coupon: 'false',
  repurchase: 'false',
};

/** Máximo de CNPJs aceitos por chamada da API (o cliente envia em lotes menores) */
export const MAX_CNPJS_PER_REQUEST = 500;

/** Remove tudo que não é dígito e completa zeros à esquerda (Excel costuma perdê-los) */
export function normalizeCnpj(value: unknown): string {
  const digits = String(value ?? '').replace(/\D/g, '');
  if (digits.length >= 12 && digits.length < 14) return digits.padStart(14, '0');
  return digits;
}

export function isValidCnpjFormat(cnpj: string): boolean {
  return /^\d{14}$/.test(cnpj);
}

/** Valida os dígitos verificadores do CNPJ (14 dígitos, sem máscara) */
export function isValidCnpj(cnpj: string): boolean {
  if (!isValidCnpjFormat(cnpj) || /^(\d)\1{13}$/.test(cnpj)) return false;
  const calc = (base: string) => {
    const weights = base.length === 12 ? [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2] : [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
    const sum = base.split('').reduce((acc, d, i) => acc + Number(d) * weights[i], 0);
    const rest = sum % 11;
    return rest < 2 ? 0 : 11 - rest;
  };
  const d1 = calc(cnpj.slice(0, 12));
  const d2 = calc(cnpj.slice(0, 12) + d1);
  return cnpj.endsWith(`${d1}${d2}`);
}

/** Motivo pelo qual um valor não é um CNPJ aceito, ou null se for válido */
export function cnpjProblem(raw: unknown): string | null {
  const original = String(raw ?? '').trim();
  const digits = original.replace(/\D/g, '');
  if (!digits) return `Valor sem números ("${original}")`;
  const cnpj = normalizeCnpj(original);
  if (!isValidCnpjFormat(cnpj)) return `CNPJ com ${digits.length} dígitos (esperado 14)`;
  if (!isValidCnpj(cnpj)) return 'Dígito verificador inválido';
  return null;
}

export interface SheetIssue {
  /** Número da linha como aparece no Excel (1 = primeira linha) */
  line: number;
  value: string;
  reason: string;
  /** Avisos não impedem o envio (ex.: duplicado) */
  severity: 'error' | 'warning';
}

export interface SheetParseResult {
  valid: string[];
  /** Linha no Excel de cada CNPJ válido (mesma ordem de valid) */
  validLines: number[];
  issues: SheetIssue[];
  totalRows: number;
  /** Nome da coluna usada, ou descrição de qual coluna foi assumida */
  column: string;
  columnFound: boolean;
}

/**
 * Extrai CNPJs de linhas de planilha (array de arrays, primeira linha = cabeçalho).
 * Usa a coluna "cnpj"/"document"/"documento"; se não houver, usa a primeira coluna
 * (e trata a primeira linha como dado caso ela já seja um CNPJ).
 */
export function extractCnpjsFromRows(rows: unknown[][]): SheetParseResult {
  if (!rows.length) return { valid: [], validLines: [], issues: [], totalRows: 0, column: '', columnFound: false };

  const header = rows[0].map((h) => String(h ?? '').trim().toLowerCase());
  let colIndex = header.findIndex((h) => h === 'cnpj' || h === 'document' || h === 'documento');
  const columnFound = colIndex !== -1;
  let firstDataIndex = 1;

  if (!columnFound) {
    colIndex = 0;
    if (cnpjProblem(rows[0][0]) === null) firstDataIndex = 0;
  }

  const column = columnFound
    ? String(rows[0][colIndex])
    : `primeira coluna${header[0] ? ` ("${String(rows[0][0])}")` : ''}`;

  const valid: string[] = [];
  const validLines: number[] = [];
  const issues: SheetIssue[] = [];
  const firstLineOf = new Map<string, number>();
  let totalRows = 0;

  for (let i = firstDataIndex; i < rows.length; i++) {
    const raw = rows[i]?.[colIndex];
    if (raw === undefined || raw === null || String(raw).trim() === '') continue;
    totalRows++;
    const line = i + 1;
    const value = String(raw).trim();
    const problem = cnpjProblem(value);

    if (problem) {
      issues.push({ line, value, reason: problem, severity: 'error' });
      continue;
    }

    const cnpj = normalizeCnpj(value);
    const seenAt = firstLineOf.get(cnpj);
    if (seenAt !== undefined) {
      issues.push({ line, value, reason: `Duplicado (já aparece na linha ${seenAt})`, severity: 'warning' });
      continue;
    }
    firstLineOf.set(cnpj, line);
    valid.push(cnpj);
    validLines.push(line);
  }

  return { valid, validLines, issues, totalRows, column, columnFound };
}
