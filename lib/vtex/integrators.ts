/**
 * Operações na entidade IN (integradores) do Master Data
 */

import { getVTEXConfig, getVTEXBaseUrl, getVTEXHeaders } from './config';
import type { IntegratorUpdateMode } from '@/lib/integrators/cnpj';

const ENTITY = 'IN';

export interface IntegratorDoc {
  id: string;
  document: string;
  has_used_coupon?: string | boolean | null;
  repurchase?: string | boolean | null;
}

/** Erro da VTEX com mensagem legível (message) e detalhe técnico separado */
export class VtexError extends Error {
  constructor(message: string, public readonly status: number, public readonly detail: string) {
    super(message);
    this.name = 'VtexError';
  }
}

/** Traduz o status/corpo de erro da VTEX para uma mensagem clara em português */
export function describeVtexError(status: number, body: string): string {
  let vtexMessage = '';
  try {
    const parsed = JSON.parse(body);
    vtexMessage = parsed?.Message ?? parsed?.message ?? parsed?.error?.message ?? '';
  } catch {
    vtexMessage = body.slice(0, 200);
  }

  if (status === 401 || status === 403) return 'Credenciais VTEX sem permissão na entidade IN (verifique App Key/Token)';
  if (status === 404) return 'Integrador não encontrado no Master Data';
  if (status === 429) return 'Limite de requisições da VTEX atingido; tente novamente em alguns minutos';
  if (status >= 500) return 'VTEX indisponível no momento; tente novamente';
  return vtexMessage ? `VTEX recusou a requisição: ${vtexMessage}` : `VTEX retornou erro ${status}`;
}

async function vtexError(action: string, response: Response): Promise<VtexError> {
  const body = await response.text().catch(() => '');
  return new VtexError(
    describeVtexError(response.status, body),
    response.status,
    `${action}: HTTP ${response.status} ${body}`.trim()
  );
}

/** fetch com até 2 novas tentativas em 429 (rate limit) e 5xx */
async function fetchWithRetry(url: string, init: RequestInit, retries = 2): Promise<Response> {
  for (let attempt = 0; ; attempt++) {
    const response = await fetch(url, init);
    const retryable = response.status === 429 || response.status >= 500;
    if (!retryable || attempt >= retries) return response;
    await new Promise((r) => setTimeout(r, 1000 * (attempt + 1)));
  }
}

export async function findIntegratorByCnpj(cnpj: string): Promise<IntegratorDoc | null> {
  const config = getVTEXConfig();
  const url =
    `${getVTEXBaseUrl(config)}/api/dataentities/${ENTITY}/search` +
    `?_where=document=${encodeURIComponent(cnpj)}&_fields=id,document,has_used_coupon,repurchase`;

  const response = await fetchWithRetry(url, {
    method: 'GET',
    headers: { ...getVTEXHeaders(config), 'REST-Range': 'resources=0-1' },
  });

  if (!response.ok) throw await vtexError('buscar integrador', response);

  const results: IntegratorDoc[] = await response.json();
  return results[0] ?? null;
}

/** Atualização parcial: altera somente o campo informado */
export async function updateIntegratorField(
  id: string,
  field: IntegratorUpdateMode,
  value: 'true' | 'false'
): Promise<void> {
  const config = getVTEXConfig();
  const url = `${getVTEXBaseUrl(config)}/api/dataentities/${ENTITY}/documents/${encodeURIComponent(id)}`;

  const response = await fetchWithRetry(url, {
    method: 'PATCH',
    headers: getVTEXHeaders(config),
    body: JSON.stringify({ [field]: value }),
  });

  if (!response.ok) throw await vtexError('atualizar integrador', response);
}
