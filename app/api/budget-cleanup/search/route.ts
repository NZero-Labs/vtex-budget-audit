/**
 * GET /api/budget-cleanup/search?from=YYYY-MM&to=YYYY-MM&page=1&pageSize=25
 * Lista orçamentos elegíveis para exclusão (criados há mais de 6 meses).
 */

import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { requireSession } from '@/lib/budgetCleanup/api';
import { getCutoffDate, resolveRange } from '@/lib/budgetCleanup/dateRange';
import { searchOldBudgets } from '@/lib/vtex/masterData';

export const runtime = 'nodejs';

const QuerySchema = z.object({
  from: z.string(),
  to: z.string().optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(25),
});

export async function GET(request: NextRequest) {
  const { response } = await requireSession();
  if (response) return response;

  const parsed = QuerySchema.safeParse(Object.fromEntries(request.nextUrl.searchParams));
  if (!parsed.success) {
    return NextResponse.json({ error: 'VALIDATION_ERROR', message: 'Parâmetros de busca inválidos' }, { status: 400 });
  }
  const { from, to, page, pageSize } = parsed.data;

  const range = resolveRange(from, to);
  if (!range.ok) {
    return NextResponse.json({ error: 'VALIDATION_ERROR', message: range.error }, { status: 400 });
  }

  // A VTEX limita a paginação por REST-Range a 10.000 registros
  if (page * pageSize > 10000) {
    return NextResponse.json(
      { error: 'VALIDATION_ERROR', message: 'Limite de paginação atingido. Reduza o período da busca.' },
      { status: 400 }
    );
  }

  try {
    const { data, total } = await searchOldBudgets({ start: range.start, end: range.end, page, pageSize });
    return NextResponse.json({
      data,
      total,
      page,
      pageSize,
      cutoff: getCutoffDate().toISOString(),
      range: { start: range.start.toISOString(), end: range.end.toISOString(), clamped: range.clamped },
    });
  } catch (err) {
    console.error('[budget-cleanup/search]', err);
    return NextResponse.json(
      { error: 'VTEX_ERROR', message: err instanceof Error ? err.message : 'Erro ao buscar orçamentos' },
      { status: 502 }
    );
  }
}
