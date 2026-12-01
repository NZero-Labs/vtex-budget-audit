import { VTEXBudget, BudgetVersion } from '@/lib/compare/types';
import { getVTEXConfig, getVTEXBaseUrl, getVTEXHeaders, isMockMode } from './config';
import { mockBudget } from './mocks';

/**
 * Busca um orçamento (Budget) pelo campo idBudget no Master Data
 * 
 * NOTA: O idBudget é um campo customizado da entidade, não o ID do documento.
 * Usa a API de search para buscar pelo campo.
 * 
 * Endpoint: GET /api/dataentities/{entity}/search?_where=idBudget={value}
 * 
 * @param idBudget Valor do campo idBudget do orçamento
 * @returns Dados do orçamento
 * @throws Error se não encontrar ou falhar
 */
export async function getBudget(idBudget: string | number): Promise<VTEXBudget> {
  // Modo mock para desenvolvimento/testes
  if (isMockMode()) {
    console.log('[MOCK] Retornando Budget mockado');
    return mockBudget;
  }

  const config = getVTEXConfig();
  const baseUrl = getVTEXBaseUrl(config);
  const headers = getVTEXHeaders(config);
  const entity = config.masterDataEntity;

  const budgetId = String(idBudget);

  console.log(`[VTEX] Buscando Budget por idBudget=${budgetId} na entidade ${entity}`);

  /**
   * Busca pelo campo idBudget usando Search API
   * Endpoint: GET /api/dataentities/{entity}/search?_where=idBudget={value}
   */
  const searchUrl = `${baseUrl}/api/dataentities/${entity}/search?_where=idBudget=${budgetId}&_fields=_all`;

  const response = await fetch(searchUrl, {
    method: 'GET',
    headers,
  });

  if (!response.ok) {
    const errorText = await response.text();
    console.error(`[VTEX] Erro ao buscar Budget: ${response.status}`, errorText);

    if (response.status === 401 || response.status === 403) {
      throw new Error('Credenciais VTEX inválidas ou sem permissão para acessar Master Data');
    }

    throw new Error(`Erro ao buscar orçamento: ${response.status} - ${errorText}`);
  }

  const results: VTEXBudget[] = await response.json();

  if (results.length === 0) {
    console.log(`[VTEX] Nenhum orçamento encontrado com idBudget=${budgetId}`);
    throw new Error(`Orçamento não encontrado: idBudget=${budgetId}`);
  }

  const budget = results[0];
  console.log(`[VTEX] Budget obtido: ${budget.items?.length || 0} itens`);

  return budget;
}

/**
 * Busca orçamento por um campo específico usando Search API
 * 
 * Endpoint: GET /api/dataentities/{entity}/search?_where={field}={value}
 * 
 * @param value Valor a buscar
 * @param field Nome do campo (default: idBudget)
 * @returns Primeiro orçamento encontrado ou null
 */
export async function searchBudgetByField(
  value: string | number,
  field: string = 'idBudget'
): Promise<VTEXBudget | null> {
  if (isMockMode()) {
    return mockBudget;
  }

  const config = getVTEXConfig();
  const baseUrl = getVTEXBaseUrl(config);
  const headers = getVTEXHeaders(config);
  const entity = config.masterDataEntity;

  /**
   * Search endpoint com filtro _where
   * Documentação: https://developers.vtex.com/docs/api-reference/master-data-api-v2#get-/api/dataentities/-dataEntityName-/search
   */
  const searchUrl = `${baseUrl}/api/dataentities/${entity}/search?_where=${field}=${value}&_fields=_all`;

  console.log(`[VTEX] Buscando Budget por ${field}=${value}`);

  const response = await fetch(searchUrl, {
    method: 'GET',
    headers,
  });

  if (!response.ok) {
    console.error(`[VTEX] Erro na busca: ${response.status}`);
    return null;
  }

  const results: VTEXBudget[] = await response.json();

  if (results.length === 0) {
    console.log(`[VTEX] Nenhum resultado encontrado para ${field}=${value}`);
    return null;
  }

  console.log(`[VTEX] Encontrado(s) ${results.length} resultado(s)`);
  return results[0];
}

/**
 * Lista orçamentos com paginação
 * Útil para debug e administração
 * 
 * @param page Número da página (1-indexed)
 * @param pageSize Tamanho da página
 * @returns Lista de orçamentos
 */
export async function listBudgets(
  page: number = 1,
  pageSize: number = 10
): Promise<{ data: VTEXBudget[]; total: number }> {
  if (isMockMode()) {
    return { data: [mockBudget], total: 1 };
  }

  const config = getVTEXConfig();
  const baseUrl = getVTEXBaseUrl(config);
  const headers = getVTEXHeaders(config);
  const entity = config.masterDataEntity;

  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;

  /**
   * Scroll/Search com paginação
   * Headers REST-Range para paginação: resources={from}-{to}
   */
  const url = `${baseUrl}/api/dataentities/${entity}/search?_fields=_all`;

  const response = await fetch(url, {
    method: 'GET',
    headers: {
      ...headers,
      'REST-Range': `resources=${from}-${to}`,
    },
  });

  if (!response.ok) {
    throw new Error(`Erro ao listar orçamentos: ${response.status}`);
  }

  const data: VTEXBudget[] = await response.json();

  // Total vem no header REST-Content-Range
  const contentRange = response.headers.get('REST-Content-Range');
  const totalMatch = contentRange?.match(/\/(\d+)/);
  const total = totalMatch ? parseInt(totalMatch[1], 10) : data.length;

  return { data, total };
}

/**
 * Lista todas as versões de um documento de orçamento no Master Data
 * 
 * Endpoint: GET /api/dataentities/{entity}/documents/{id}/versions
 * Documentação: https://developers.vtex.com/docs/api-reference/master-data-api-v2#get-/api/dataentities/-dataEntityName-/documents/-id-/versions
 * 
 * @param documentId ID do documento no Master Data (campo `id`, não `idBudget`)
 * @returns Lista de versões com metadados
 * @throws Error se falhar a requisição
 */
export async function getBudgetVersions(documentId: string): Promise<BudgetVersion[]> {
  if (isMockMode()) {
    return [
      { id: 'v1-mock', author: 'mock@vtex.com', date: new Date(Date.now() - 86400000 * 2).toISOString() },
      { id: 'v2-mock', author: 'mock@vtex.com', date: new Date(Date.now() - 86400000).toISOString() },
    ];
  }

  const config = getVTEXConfig();
  const baseUrl = getVTEXBaseUrl(config);
  const headers = getVTEXHeaders(config);
  const entity = config.masterDataEntity;

  const url = `${baseUrl}/api/dataentities/${entity}/documents/${documentId}/versions`;

  const response = await fetch(url, {
    method: 'GET',
    headers,
  });

  const responseText = await response.text();

  if (!response.ok) {
    if (response.status === 404) {
      throw new Error(`Documento não encontrado: ${documentId}`);
    }

    throw new Error(`Erro ao listar versões: ${response.status} - ${responseText}`);
  }

  if (!responseText) {
    return [];
  }

  let versions: BudgetVersion[];
  try {
    versions = JSON.parse(responseText);
  } catch {
    throw new Error(`Resposta inválida da API de versões: não é JSON válido`);
  }

  return versions;
}

/**
 * Obtém uma versão específica de um documento de orçamento
 * 
 * Endpoint: GET /api/dataentities/{entity}/documents/{id}/versions/{versionId}
 * Documentação: https://developers.vtex.com/docs/api-reference/master-data-api-v2#get-/api/dataentities/-dataEntityName-/documents/-id-/versions/-versionId-
 * 
 * @param documentId ID do documento no Master Data (campo `id`)
 * @param versionId ID da versão a ser obtida
 * @returns Dados do orçamento naquela versão
 * @throws Error se não encontrar ou falhar
 */
export async function getBudgetVersion(documentId: string, versionId: string): Promise<VTEXBudget> {
  if (isMockMode()) {
    return { ...mockBudget, id: documentId };
  }

  const config = getVTEXConfig();
  const baseUrl = getVTEXBaseUrl(config);
  const headers = getVTEXHeaders(config);
  const entity = config.masterDataEntity;

  const url = `${baseUrl}/api/dataentities/${entity}/documents/${documentId}/versions/${versionId}`;

  const response = await fetch(url, {
    method: 'GET',
    headers,
  });

  const responseText = await response.text();

  if (!response.ok) {
    if (response.status === 404) {
      throw new Error(`Versão ${versionId} não encontrada para documento ${documentId}`);
    }

    throw new Error(`Erro ao buscar versão: ${response.status} - ${responseText}`);
  }

  if (!responseText) {
    throw new Error(`Resposta vazia da API de versões para documento ${documentId}, versão ${versionId}`);
  }

  let rawData: unknown;
  try {
    rawData = JSON.parse(responseText);
  } catch {
    throw new Error(`Resposta inválida da API de versões: não é JSON válido`);
  }

  // A API de versões retorna um wrapper: { id, author, document: {...} }
  // O budget real está dentro do campo "document"
  const versionWrapper = rawData as { id: string; author: string; document: VTEXBudget };
  const budget: VTEXBudget = versionWrapper.document ?? (rawData as VTEXBudget);

  return budget;
}

// ---------------------------------------------------------------------------
// Limpeza de orçamentos antigos
// ---------------------------------------------------------------------------

/** Campos resumidos usados na listagem de orçamentos antigos */
export interface OldBudgetSummary {
  id: string;
  idBudget: string | null;
  createdIn: string;
  email?: string | null;
  corporateName?: string | null;
  total?: number | null;
}

const OLD_BUDGET_FIELDS = 'id,idBudget,createdIn,email,corporateName,total';

function mockOldBudgets(): OldBudgetSummary[] {
  const base = Date.UTC(2025, 0, 3);
  return Array.from({ length: 57 }, (_, i) => ({
    id: `mock-doc-${i + 1}`,
    idBudget: String(10000 + i),
    createdIn: new Date(base + i * 4 * 86400000).toISOString(),
    email: `cliente${i + 1}@exemplo.com`,
    corporateName: `Cliente Exemplo ${i + 1}`,
    total: 1000 + i * 37.5,
  }));
}
const mockStore: { budgets?: OldBudgetSummary[] } = {};
function getMockStore(): OldBudgetSummary[] {
  if (!mockStore.budgets) mockStore.budgets = mockOldBudgets();
  return mockStore.budgets;
}

/**
 * Busca orçamentos criados no intervalo [start, end) ordenados por data de criação.
 * Paginação via header REST-Range (máx. 100 por página na VTEX).
 */
export async function searchOldBudgets(params: {
  start: Date;
  end: Date;
  page: number;
  pageSize: number;
}): Promise<{ data: OldBudgetSummary[]; total: number }> {
  const { start, end, page, pageSize } = params;
  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;

  if (isMockMode()) {
    const all = getMockStore().filter((b) => {
      const t = new Date(b.createdIn).getTime();
      return t >= start.getTime() && t < end.getTime();
    });
    return { data: all.slice(from, to + 1), total: all.length };
  }

  const config = getVTEXConfig();
  const baseUrl = getVTEXBaseUrl(config);
  const entity = config.masterDataEntity;

  // "between" é inclusivo: subtrai 1ms do fim para manter o intervalo semiaberto
  const endInclusive = new Date(end.getTime() - 1);
  const where = `createdIn between ${start.toISOString()} AND ${endInclusive.toISOString()}`;
  const url =
    `${baseUrl}/api/dataentities/${entity}/search` +
    `?_where=${encodeURIComponent(where)}&_fields=${OLD_BUDGET_FIELDS}&_sort=${encodeURIComponent('createdIn ASC')}`;

  const response = await fetch(url, {
    method: 'GET',
    headers: { ...getVTEXHeaders(config), 'REST-Range': `resources=${from}-${to}` },
    cache: 'no-store',
  });

  if (!response.ok) {
    const body = await response.text().catch(() => '');
    if (response.status === 401 || response.status === 403) {
      throw new Error('Credenciais VTEX inválidas ou sem permissão para acessar Master Data');
    }
    throw new Error(`Erro ao buscar orçamentos: ${response.status} - ${body.slice(0, 300)}`);
  }

  const data: OldBudgetSummary[] = await response.json();
  const contentRange = response.headers.get('REST-Content-Range');
  const totalMatch = contentRange?.match(/\/(\d+)/);
  const total = totalMatch ? parseInt(totalMatch[1], 10) : data.length;

  return { data, total };
}

/**
 * fetch com novas tentativas em 429 (rate limit) e 5xx/erros de rede.
 * Respeita o header Retry-After; senão usa backoff exponencial (1s, 2s, 4s, 8s).
 */
async function fetchVtexWithRetry(url: string, init: RequestInit, retries = 4): Promise<Response> {
  for (let attempt = 0; ; attempt++) {
    let response: Response | null = null;
    try {
      response = await fetch(url, init);
    } catch (err) {
      if (attempt >= retries) throw err;
    }
    if (response) {
      const retryable = response.status === 429 || response.status >= 500;
      if (!retryable || attempt >= retries) return response;
    }
    const retryAfter = Number(response?.headers.get('Retry-After'));
    const waitMs = retryAfter > 0 ? Math.min(retryAfter, 30) * 1000 : 1000 * 2 ** attempt;
    await new Promise((r) => setTimeout(r, waitMs));
  }
}

/** Busca um documento de orçamento pelo id do documento (null se não existir) */
export async function getBudgetDocument(documentId: string): Promise<OldBudgetSummary | null> {
  if (isMockMode()) {
    return getMockStore().find((b) => b.id === documentId) ?? null;
  }

  const config = getVTEXConfig();
  const url =
    `${getVTEXBaseUrl(config)}/api/dataentities/${config.masterDataEntity}/documents/` +
    `${encodeURIComponent(documentId)}?_fields=${OLD_BUDGET_FIELDS}`;

  const response = await fetchVtexWithRetry(url, { method: 'GET', headers: getVTEXHeaders(config), cache: 'no-store' });
  if (response.status === 404) return null;
  if (!response.ok) {
    const body = await response.text().catch(() => '');
    throw new Error(`Erro ao consultar orçamento ${documentId}: ${response.status} - ${body.slice(0, 300)}`);
  }
  const text = await response.text();
  return text ? (JSON.parse(text) as OldBudgetSummary) : null;
}

/** Exclui um documento de orçamento do Master Data */
export async function deleteBudgetDocument(documentId: string): Promise<void> {
  if (isMockMode()) {
    const store = getMockStore();
    const idx = store.findIndex((b) => b.id === documentId);
    if (idx >= 0) store.splice(idx, 1);
    return;
  }

  const config = getVTEXConfig();
  const url =
    `${getVTEXBaseUrl(config)}/api/dataentities/${config.masterDataEntity}/documents/` +
    encodeURIComponent(documentId);

  const response = await fetchVtexWithRetry(url, { method: 'DELETE', headers: getVTEXHeaders(config) });
  // 404 = já não existe: o objetivo (documento removido) foi atingido
  if (response.ok || response.status === 404) return;
  const body = await response.text().catch(() => '');
  if (response.status === 401 || response.status === 403) {
    throw new Error('Credenciais VTEX sem permissão para excluir na entidade de orçamentos');
  }
  if (response.status === 429) {
    throw new Error('Limite de requisições da VTEX atingido mesmo após novas tentativas');
  }
  throw new Error(`VTEX retornou erro ${response.status} ao excluir: ${body.slice(0, 300)}`);
}
