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

export async function findIntegratorByCnpj(cnpj: string): Promise<IntegratorDoc | null> {
  const config = getVTEXConfig();
  const url =
    `${getVTEXBaseUrl(config)}/api/dataentities/${ENTITY}/search` +
    `?_where=document=${encodeURIComponent(cnpj)}&_fields=id,document,has_used_coupon,repurchase`;

  const response = await fetch(url, {
    method: 'GET',
    headers: { ...getVTEXHeaders(config), 'REST-Range': 'resources=0-1' },
  });

  if (!response.ok) {
    throw new Error(`Erro ao buscar integrador: ${response.status} - ${await response.text()}`);
  }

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

  const response = await fetch(url, {
    method: 'PATCH',
    headers: getVTEXHeaders(config),
    body: JSON.stringify({ [field]: value }),
  });

  if (!response.ok) {
    throw new Error(`Erro ao atualizar integrador: ${response.status} - ${await response.text()}`);
  }
}
