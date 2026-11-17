/**
 * Utilitários de CNPJ para atualização em massa de integradores (IN)
 */

export type IntegratorUpdateMode = 'has_used_coupon' | 'repurchase';

/** Valor fixo gravado para cada modo */
export const MODE_VALUES: Record<IntegratorUpdateMode, 'true' | 'false'> = {
  has_used_coupon: 'false',
  repurchase: 'false',
};

/** Remove tudo que não é dígito e completa zeros à esquerda (Excel costuma perdê-los) */
export function normalizeCnpj(value: unknown): string {
  const digits = String(value ?? '').replace(/\D/g, '');
  if (digits.length >= 12 && digits.length < 14) return digits.padStart(14, '0');
  return digits;
}

export function isValidCnpjFormat(cnpj: string): boolean {
  return /^\d{14}$/.test(cnpj);
}

/**
 * Extrai CNPJs de linhas de planilha (array de arrays, primeira linha = cabeçalho).
 * Usa a coluna "cnpj" ou "document"; se não houver, usa a primeira coluna
 * (e trata a primeira linha como dado caso ela já seja um CNPJ).
 */
export function extractCnpjsFromRows(rows: unknown[][]): { valid: string[]; invalid: string[] } {
  if (!rows.length) return { valid: [], invalid: [] };

  const header = rows[0].map((h) => String(h ?? '').trim().toLowerCase());
  let colIndex = header.findIndex((h) => h === 'cnpj' || h === 'document' || h === 'documento');
  let dataRows = rows.slice(1);

  if (colIndex === -1) {
    colIndex = 0;
    if (isValidCnpjFormat(normalizeCnpj(rows[0][0]))) dataRows = rows;
  }

  const valid = new Set<string>();
  const invalid = new Set<string>();

  for (const row of dataRows) {
    const raw = row?.[colIndex];
    if (raw === undefined || raw === null || String(raw).trim() === '') continue;
    const cnpj = normalizeCnpj(raw);
    if (isValidCnpjFormat(cnpj)) valid.add(cnpj);
    else invalid.add(String(raw).trim());
  }

  return { valid: [...valid], invalid: [...invalid] };
}
