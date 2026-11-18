/**
 * POST /api/integrators/bulk-update
 *
 * Atualiza em massa um único campo da entidade IN a partir de uma lista de CNPJs.
 *   mode=has_used_coupon -> has_used_coupon = "false"
 *   mode=repurchase      -> repurchase = "false"
 * O cliente envia em lotes (máx. MAX_CNPJS_PER_REQUEST por chamada).
 * A propagação para CL é feita pela trigger do Master Data.
 */

import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { auth } from '@/lib/auth/auth';
import { findIntegratorByCnpj, updateIntegratorField, VtexError } from '@/lib/vtex/integrators';
import { MAX_CNPJS_PER_REQUEST, MODE_VALUES, cnpjProblem, normalizeCnpj } from '@/lib/integrators/cnpj';

export const runtime = 'nodejs';
export const maxDuration = 300;

const RequestSchema = z.object({
  mode: z.enum(['has_used_coupon', 'repurchase']),
  cnpjs: z.array(z.union([z.string(), z.number()])).min(1).max(MAX_CNPJS_PER_REQUEST),
});

export type BulkUpdateStatus = 'updated' | 'already' | 'not_found' | 'invalid' | 'error';

export interface BulkUpdateResult {
  cnpj: string;
  status: BulkUpdateStatus;
  integratorId?: string;
  /** Motivo legível */
  error?: string;
  /** Detalhe técnico (status HTTP / resposta da VTEX) */
  detail?: string;
}

const CONCURRENCY = 5;

/** Converte os erros do zod em uma mensagem clara */
function describeValidation(body: unknown, issues: z.core.$ZodIssue[]): string {
  const messages = issues.map((issue) => {
    const field = issue.path[0];
    if (field === 'mode') return 'Base a atualizar inválida (use "has_used_coupon" ou "repurchase")';
    if (field === 'cnpjs') {
      const size = Array.isArray((body as { cnpjs?: unknown[] })?.cnpjs)
        ? (body as { cnpjs: unknown[] }).cnpjs.length
        : 0;
      if (issue.code === 'too_big') return `Envio com ${size} CNPJs; o máximo por envio é ${MAX_CNPJS_PER_REQUEST}`;
      if (issue.code === 'too_small') return 'Nenhum CNPJ enviado';
      return 'Lista de CNPJs em formato inválido';
    }
    return issue.message;
  });
  return [...new Set(messages)].join('; ');
}

export async function POST(request: NextRequest) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json(
      { error: 'UNAUTHORIZED', message: 'Sessão expirada. Faça login novamente.' },
      { status: 401 }
    );
  }

  const body = await request.json().catch(() => null);
  if (body === null) {
    return NextResponse.json({ error: 'VALIDATION_ERROR', message: 'Corpo da requisição não é um JSON válido' }, { status: 400 });
  }

  const validation = RequestSchema.safeParse(body);
  if (!validation.success) {
    return NextResponse.json(
      {
        error: 'VALIDATION_ERROR',
        message: describeValidation(body, validation.error.issues),
        details: validation.error.issues,
      },
      { status: 400 }
    );
  }

  const { mode } = validation.data;
  const value = MODE_VALUES[mode];

  const results: BulkUpdateResult[] = [];
  const queue: string[] = [];
  const seen = new Set<string>();

  for (const raw of validation.data.cnpjs) {
    const problem = cnpjProblem(raw);
    if (problem) {
      results.push({ cnpj: String(raw), status: 'invalid', error: problem });
      continue;
    }
    const cnpj = normalizeCnpj(raw);
    if (!seen.has(cnpj)) {
      seen.add(cnpj);
      queue.push(cnpj);
    }
  }

  const processOne = async (cnpj: string): Promise<BulkUpdateResult> => {
    try {
      const integrator = await findIntegratorByCnpj(cnpj);
      if (!integrator) {
        return { cnpj, status: 'not_found', error: 'Nenhum integrador (IN) cadastrado com este CNPJ' };
      }

      if (String(integrator[mode]) === value) {
        return { cnpj, status: 'already', integratorId: integrator.id };
      }

      await updateIntegratorField(integrator.id, mode, value);
      return { cnpj, status: 'updated', integratorId: integrator.id };
    } catch (err) {
      if (err instanceof VtexError) {
        return { cnpj, status: 'error', error: err.message, detail: err.detail };
      }
      return {
        cnpj,
        status: 'error',
        error: 'Falha inesperada ao processar este CNPJ',
        detail: err instanceof Error ? err.message : String(err),
      };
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

  console.log(
    `[IN bulk-update] user=${session.user.email} mode=${mode} total=${results.length} updated=${count('updated')} errors=${count('error')}`
  );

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
