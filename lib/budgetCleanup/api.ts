import { NextResponse } from 'next/server';
import { auth } from '@/lib/auth/auth';

/** Retorna a sessão ou uma resposta 401 */
export async function requireSession() {
  const session = await auth();
  if (!session?.user?.email) {
    return {
      session: null,
      response: NextResponse.json(
        { error: 'UNAUTHORIZED', message: 'Sessão expirada. Faça login novamente.' },
        { status: 401 }
      ),
    } as const;
  }
  return { session, response: null } as const;
}

/** Filtro de logs (where do Prisma) a partir dos query params */
export function buildLogWhere(params: URLSearchParams) {
  const where: Record<string, unknown> = {};
  const from = params.get('from');
  const to = params.get('to');
  const email = params.get('email')?.trim();
  const idBudget = params.get('idBudget')?.trim();
  const status = params.get('status');

  if (from || to) {
    const deletedAt: Record<string, Date> = {};
    if (from && !Number.isNaN(Date.parse(from))) deletedAt.gte = new Date(`${from}T00:00:00-03:00`);
    if (to && !Number.isNaN(Date.parse(to))) deletedAt.lte = new Date(`${to}T23:59:59.999-03:00`);
    where.deletedAt = deletedAt;
  }
  if (email) where.deletedByEmail = { contains: email, mode: 'insensitive' };
  if (idBudget) where.idBudget = idBudget;
  if (status === 'SUCCESS' || status === 'FAILED') where.status = status;
  return where;
}

/** Converte erros do Prisma/banco em resposta JSON legível (evita a página HTML de erro do Next) */
export function dbErrorResponse(err: unknown) {
  const code = (err as { code?: string })?.code;
  const message = err instanceof Error ? err.message : String(err);
  console.error('[budget-cleanup] erro de banco', err);
  if (code === 'P2021' || /does not exist/i.test(message)) {
    return NextResponse.json(
      {
        error: 'TABLE_NOT_FOUND',
        message: 'A tabela de histórico (budget_deletion_logs) não existe no banco. Execute "npm run db:push".',
      },
      { status: 500 }
    );
  }
  return NextResponse.json({ error: 'DB_ERROR', message: 'Erro ao consultar o histórico de exclusões.' }, { status: 500 });
}
