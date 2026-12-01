import { describe, it, expect } from 'vitest';
import { getCutoffDate, getMaxMonth, isDeletable, resolveRange } from '@/lib/budgetCleanup/dateRange';
import { buildCsv } from '@/lib/budgetCleanup/report';

const NOW = new Date('2026-12-01T12:00:00Z');

describe('getCutoffDate', () => {
  it('subtrai 6 meses', () => {
    expect(getCutoffDate(NOW).toISOString()).toBe('2026-06-01T12:00:00.000Z');
  });
  it('ajusta para o último dia do mês quando o dia não existe', () => {
    expect(getCutoffDate(new Date('2026-08-31T00:00:00Z')).toISOString().slice(0, 10)).toBe('2026-02-28');
  });
  it('mês máximo selecionável', () => {
    expect(getMaxMonth(NOW)).toBe('2026-06');
  });
});

describe('isDeletable', () => {
  it('permite orçamentos com mais de 6 meses', () => {
    expect(isDeletable('2026-05-31T23:59:59Z', NOW)).toBe(true);
  });
  it('bloqueia orçamentos com 6 meses ou menos', () => {
    expect(isDeletable('2026-06-01T12:00:00Z', NOW)).toBe(false);
    expect(isDeletable('2026-11-01T00:00:00Z', NOW)).toBe(false);
  });
  it('bloqueia datas ausentes ou inválidas', () => {
    expect(isDeletable(null, NOW)).toBe(false);
    expect(isDeletable('xx', NOW)).toBe(false);
  });
});

describe('resolveRange', () => {
  it('mês único', () => {
    const r = resolveRange('2026-01', null, NOW);
    expect(r).toMatchObject({ ok: true, clamped: false });
    if (r.ok) {
      expect(r.start.toISOString()).toBe('2026-01-01T00:00:00.000Z');
      expect(r.end.toISOString()).toBe('2026-02-01T00:00:00.000Z');
    }
  });
  it('intervalo que cruza o corte é limitado', () => {
    const r = resolveRange('2026-03', '2026-08', NOW);
    expect(r).toMatchObject({ ok: true, clamped: true });
    if (r.ok) expect(r.end.toISOString()).toBe('2026-06-01T12:00:00.000Z');
  });
  it('rejeita período totalmente dentro dos 6 meses', () => {
    expect(resolveRange('2026-07', '2026-09', NOW).ok).toBe(false);
  });
  it('rejeita formato inválido e intervalo invertido', () => {
    expect(resolveRange('2026-13', null, NOW).ok).toBe(false);
    expect(resolveRange('2026-03', '2026-01', NOW).ok).toBe(false);
  });
});

describe('buildCsv', () => {
  it('gera cabeçalho, BOM e escapa valores', () => {
    const csv = buildCsv([
      {
        idBudget: '123',
        budgetDocumentId: 'doc-1',
        budgetCreatedAt: '2025-01-10T15:00:00Z',
        deletedByEmail: 'a@b.com',
        deletedAt: '2026-12-01T15:00:00Z',
        status: 'FAILED',
        errorMessage: 'erro; "x"',
        batchId: 'b1',
      },
    ]);
    expect(csv.startsWith('\uFEFFNº Orçamento;')).toBe(true);
    const line = csv.split('\r\n')[1];
    expect(line).toContain('123;doc-1;10/01/2025');
    expect(line).toContain('a@b.com');
    expect(line).toContain('Falhou;"erro; ""x"""');
  });
});
