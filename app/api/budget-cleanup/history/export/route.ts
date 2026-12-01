/**
 * GET /api/budget-cleanup/history/export?format=csv|xlsx&(mesmos filtros de /history)
 */

import { NextRequest, NextResponse } from 'next/server';
import * as XLSX from 'xlsx';
import { db } from '@/lib/db';
import { buildLogWhere, dbErrorResponse, requireSession } from '@/lib/budgetCleanup/api';
import { buildCsv, REPORT_HEADERS, toReportRows } from '@/lib/budgetCleanup/report';

export const runtime = 'nodejs';

const MAX_ROWS = 50000;

export async function GET(request: NextRequest) {
  const { response } = await requireSession();
  if (response) return response;

  const params = request.nextUrl.searchParams;
  const format = params.get('format') === 'xlsx' ? 'xlsx' : 'csv';

  let logs;
  try {
    logs = await db.budgetDeletionLog.findMany({
      where: buildLogWhere(params),
      orderBy: { deletedAt: 'desc' },
      take: MAX_ROWS,
    });
  } catch (err) {
    return dbErrorResponse(err);
  }

  const stamp = new Date().toISOString().slice(0, 10);
  const fileName = `relatorio-exclusao-orcamentos-${stamp}.${format}`;

  if (format === 'csv') {
    return new NextResponse(buildCsv(logs), {
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="${fileName}"`,
      },
    });
  }

  const sheet = XLSX.utils.aoa_to_sheet([REPORT_HEADERS, ...toReportRows(logs)]);
  sheet['!cols'] = [14, 26, 22, 32, 22, 10, 40, 38].map((wch) => ({ wch }));
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, sheet, 'Exclusões');
  const buffer: Buffer = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });

  return new NextResponse(new Uint8Array(buffer), {
    headers: {
      'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': `attachment; filename="${fileName}"`,
    },
  });
}
