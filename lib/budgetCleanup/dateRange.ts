/**
 * Regras de data da limpeza de orçamentos antigos.
 * Orçamentos com menos de RETENTION_MONTHS meses (desde a criação) não podem ser excluídos.
 */

export const RETENTION_MONTHS = 6;

const MONTH_RE = /^(\d{4})-(0[1-9]|1[0-2])$/;

/** Data limite: só orçamentos criados ANTES dela podem ser excluídos */
export function getCutoffDate(now: Date = new Date()): Date {
  const cutoff = new Date(now);
  const day = cutoff.getUTCDate();
  cutoff.setUTCDate(1);
  cutoff.setUTCMonth(cutoff.getUTCMonth() - RETENTION_MONTHS);
  // Mantém o dia, ajustando para o último dia do mês quando não existir (ex.: 31/08 -> 28/02)
  const lastDay = new Date(Date.UTC(cutoff.getUTCFullYear(), cutoff.getUTCMonth() + 1, 0)).getUTCDate();
  cutoff.setUTCDate(Math.min(day, lastDay));
  return cutoff;
}

/** Mês (YYYY-MM) mais recente que ainda pode ter orçamentos elegíveis */
export function getMaxMonth(now: Date = new Date()): string {
  const c = getCutoffDate(now);
  return `${c.getUTCFullYear()}-${String(c.getUTCMonth() + 1).padStart(2, '0')}`;
}

export function isDeletable(createdIn: string | Date | null | undefined, now: Date = new Date()): boolean {
  if (!createdIn) return false;
  const created = new Date(createdIn);
  if (Number.isNaN(created.getTime())) return false;
  return created.getTime() < getCutoffDate(now).getTime();
}

export type RangeResult =
  | { ok: true; start: Date; end: Date; clamped: boolean }
  | { ok: false; error: string };

/**
 * Converte mês inicial/final (YYYY-MM) em um intervalo [início do 1º mês, fim do último mês),
 * limitado à data de corte. `to` é opcional (busca de um único mês).
 */
export function resolveRange(from: string, to?: string | null, now: Date = new Date()): RangeResult {
  const fm = MONTH_RE.exec(from);
  const tm = MONTH_RE.exec(to || from);
  if (!fm || !tm) return { ok: false, error: 'Mês inválido. Use o formato AAAA-MM.' };

  const start = new Date(Date.UTC(+fm[1], +fm[2] - 1, 1));
  const endExclusive = new Date(Date.UTC(+tm[1], +tm[2], 1));
  if (endExclusive <= start) return { ok: false, error: 'O mês final deve ser igual ou posterior ao inicial.' };

  const cutoff = getCutoffDate(now);
  if (start >= cutoff) {
    return {
      ok: false,
      error: `Orçamentos com menos de ${RETENTION_MONTHS} meses não podem ser excluídos. Escolha um período anterior a ${formatDateBR(cutoff)}.`,
    };
  }

  const clamped = endExclusive > cutoff;
  return { ok: true, start, end: clamped ? cutoff : endExclusive, clamped };
}

export function formatDateBR(date: Date | string | null | undefined, withTime = false): string {
  if (!date) return '';
  const d = new Date(date);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleString('pt-BR', {
    timeZone: 'America/Sao_Paulo',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    ...(withTime ? { hour: '2-digit', minute: '2-digit', second: '2-digit' } : {}),
  });
}
