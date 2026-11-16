/**
 * POST /api/integrators/bulk-update
 *
 * Atualiza em massa um único campo da entidade IN a partir de uma lista de CNPJs.
 *   mode=has_used_coupon -> has_used_coupon = "false"
 *   mode=repurchase      -> repurchase = "true"
 * A propagação para CL é feita pela trigger do Master Data.
 */

import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { auth } from '@/lib/auth/auth';
import { findIntegratorByCnpj, updateIntegratorField } from '@/lib/vtex/integrators';
import { MODE_VALUES, isValidCnpjFormat, normalizeCnpj } from '@/lib/integrators/cnpj';

export const runtime = 'nodejs';
export const maxDuration = 300;

const RequestSchema = z.object({
  mode: z.enum(['has_used_coupon', 'repurchase']),
  cnpjs: z.array(z.union([z.string(), z.number()])).min(1).max(2000),
});

export type BulkUpdateStatus = 'updated' | 'already' | 'not_found' | 'invalid' | 'error';

export interface BulkUpdateResult {
  cnpj: string;
  status: BulkUpdateStatus;
  integratorId?: string;
  error?: string;
}

const CONCURRENCY = 5;

export async function POST(request: NextRequest) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: 'UNAUTHORIZED', message: 'Não autenticado' }, { status: 401 });
  }

  const body = await request.json().catch(() => ({}));
  const validation = RequestSchema.safeParse(body);
  if (!validation.success) {
    return NextResponse.json(
      { error: 'VALIDATION_ERROR', message: 'Dados inválidos', details: validation.error.issues },
      { status: 400 }
    );
  }

  const { mode } = validation.data;
  const value = MODE_VALUES[mode];

  const results: BulkUpdateResult[] = [];
  const queue: string[] = [];
  const seen = new Set<string>();

  for (const raw of validation.data.cnpjs) {
    const cnpj = normalizeCnpj(raw);
    if (!isValidCnpjFormat(cnpj)) {
      results.push({ cnpj: String(raw), status: 'invalid' });
    } else if (!seen.has(cnpj)) {
      seen.add(cnpj);
      queue.push(cnpj);
    }
  }

  const processOne = async (cnpj: string): Promise<BulkUpdateResult> => {
    try {
      const integrator = await findIntegratorByCnpj(cnpj);
      if (!integrator) return { cnpj, status: 'not_found' };

      if (String(integrator[mode]) === value) {
        return { cnpj, status: 'already', integratorId: integrator.id };
      }

      await updateIntegratorField(integrator.id, mode, value);
      return { cnpj, status: 'updated', integratorId: integrator.id };
    } catch (err) {
      return { cnpj, status: 'error', error: err instanceof Error ? err.message : 'Erro desconhecido' };
    }
  };

  let cursor = 0;
  const workers = Array.from({ length: Math.min(CONCURRENCY, queue.length) }, async () => {
    while (cursor < queue.length) {
      const cnpj = queue[cursor++];
      results.push(await processOne(cnpj));
    }
  });
  await Promise.all(workers);

  const count = (s: BulkUpdateStatus) => results.filter((r) => r.status === s).length;

  console.log(`[IN bulk-update] user=${session.user.email} mode=${mode} total=${results.length} updated=${count('updated')}`);

  return NextResponse.json({
    mode,
    value,
    summary: {
      total: results.length,
      updated: count('updated'),
      already: count('already'),
      notFound: count('not_found'),
      invalid: count('invalid'),
      errors: count('error'),
    },
    results,
  });
}
