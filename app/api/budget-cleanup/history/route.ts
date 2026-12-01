/**
 * GET /api/budget-cleanup/history?from=YYYY-MM-DD&to=YYYY-MM-DD&email=&idBudget=&status=&page=&pageSize=
 */

import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { buildLogWhere, dbErrorResponse, requireSession } from '@/lib/budgetCleanup/api';

export const runtime = 'nodejs';

export async function GET(request: NextRequest) {
  const { response } = await requireSession();
  if (response) return response;

  const params = request.nextUrl.searchParams;
  const page = Math.max(1, parseInt(params.get('page') || '1', 10) || 1);
  const pageSize = Math.min(100, Math.max(1, parseInt(params.get('pageSize') || '25', 10) || 25));
  const where = buildLogWhere(params);

  try {
    const [data, total] = await Promise.all([
    db.budgetDeletionLog.findMany({
      where,
      orderBy: { deletedAt: 'desc' },
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    db.budgetDeletionLog.count({ where }),
    ]);
    return NextResponse.json({ data, total, page, pageSize });
  } catch (err) {
    return dbErrorResponse(err);
  }
}
