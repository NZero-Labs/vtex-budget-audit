/**
 * POST /api/budget-cleanup/delete  { ids: string[] }
 * Exclui orçamentos (ids de documento do Master Data). Cada orçamento é revalidado no
 * servidor: só é excluído se tiver sido criado há mais de 6 meses. Toda tentativa é logada.
 */

import { randomUUID } from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import pLimit from 'p-limit';
import { db } from '@/lib/db';
import { requireSession } from '@/lib/budgetCleanup/api';
import { isDeletable, RETENTION_MONTHS } from '@/lib/budgetCleanup/dateRange';
import { deleteBudgetDocument, getBudgetDocument } from '@/lib/vtex/masterData';

export const runtime = 'nodejs';
export const maxDuration = 300;

const MAX_IDS_PER_REQUEST = 200;
/** Requisições simultâneas à VTEX (evita bloqueio por rate limit — HTTP 429) */
const CONCURRENCY = 3;

const BodySchema = z.object({
  ids: z.array(z.string().min(1)).min(1).max(MAX_IDS_PER_REQUEST),
});

export type DeleteStatus = 'deleted' | 'not_found' | 'not_eligible' | 'error';

export interface DeleteResult {
  id: string;
  idBudget: string | null;
  createdIn: string | null;
  status: DeleteStatus;
  error?: string;
}

export async function POST(request: NextRequest) {
  const { session, response } = await requireSession();
  if (response) return response;

  const body = await request.json().catch(() => null);
  const parsed = BodySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'VALIDATION_ERROR', message: `Envie de 1 a ${MAX_IDS_PER_REQUEST} orçamentos por vez` },
      { status: 400 }
    );
  }

  const requested = [...new Set(parsed.data.ids)];
  // Idempotência: não reprocessa documentos que já constam como excluídos no log
  const alreadyDeleted = new Set(
    (
      await db.budgetDeletionLog.findMany({
        where: { budgetDocumentId: { in: requested }, status: 'SUCCESS' },
        select: { budgetDocumentId: true },
      })
    ).map((l) => l.budgetDocumentId)
  );
  const ids = requested.filter((id) => !alreadyDeleted.has(id));
  const batchId = randomUUID();
  const email = session.user.email!;
  const userId = session.user.id ? String(session.user.id) : null;
  const results: DeleteResult[] = [...alreadyDeleted].map((id) => ({
    id,
    idBudget: null,
    createdIn: null,
    status: 'not_found' as const,
    error: 'Já excluído anteriormente',
  }));

  const processOne = async (id: string): Promise<DeleteResult> => {
    let doc: Awaited<ReturnType<typeof getBudgetDocument>> = null;
    try {
      doc = await getBudgetDocument(id);
      if (!doc) return { id, idBudget: null, createdIn: null, status: 'not_found', error: 'Orçamento não encontrado' };
      if (!isDeletable(doc.createdIn)) {
        return {
          id,
          idBudget: doc.idBudget ?? null,
          createdIn: doc.createdIn ?? null,
          status: 'not_eligible',
          error: `Orçamento com menos de ${RETENTION_MONTHS} meses não pode ser excluído`,
        };
      }

      await deleteBudgetDocument(id);
      // Confirma que o documento realmente saiu do Master Data (evita falha silenciosa)
      if (await getBudgetDocument(id)) {
        throw new Error('A VTEX aceitou a exclusão, mas o documento continua existindo');
      }
      await writeLog({ id, doc, status: 'SUCCESS' });
      return { id, idBudget: doc.idBudget ?? null, createdIn: doc.createdIn, status: 'deleted' };
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      if (doc) await writeLog({ id, doc, status: 'FAILED', error: message }).catch(() => undefined);
      return { id, idBudget: doc?.idBudget ?? null, createdIn: doc?.createdIn ?? null, status: 'error', error: message };
    }
  };

  async function writeLog(args: {
    id: string;
    doc: NonNullable<Awaited<ReturnType<typeof getBudgetDocument>>>;
    status: 'SUCCESS' | 'FAILED';
    error?: string;
  }) {
    try {
      await db.budgetDeletionLog.create({
        data: {
          batchId,
          budgetDocumentId: args.id,
          idBudget: args.doc.idBudget != null ? String(args.doc.idBudget) : null,
          budgetCreatedAt: args.doc.createdIn ? new Date(args.doc.createdIn) : null,
          deletedByEmail: email,
          deletedByUserId: userId,
          status: args.status,
          errorMessage: args.error ?? null,
        },
      });
    } catch (err) {
      // O orçamento já foi excluído: não falhar a resposta, mas deixar rastro no log do servidor
      console.error(`[budget-cleanup/delete] FALHA AO GRAVAR LOG doc=${args.id} user=${email}`, err);
    }
  }

  const limit = pLimit(CONCURRENCY);
  results.push(...(await Promise.all(ids.map((id) => limit(() => processOne(id))))));

  const count = (s: DeleteStatus) => results.filter((r) => r.status === s).length;
  console.log(`[budget-cleanup/delete] user=${email} batch=${batchId} total=${ids.length} deleted=${count('deleted')}`);

  return NextResponse.json({
    batchId,
    summary: {
      total: results.length,
      deleted: count('deleted'),
      notFound: count('not_found'),
      notEligible: count('not_eligible'),
      errors: count('error'),
    },
    results,
  });
}
