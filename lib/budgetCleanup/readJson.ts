/** Lê a resposta como JSON; se o servidor devolver HTML (404/500), gera um erro legível */
export async function readJson(res: Response): Promise<any> { // eslint-disable-line @typescript-eslint/no-explicit-any
  const text = await res.text();
  try {
    return JSON.parse(text);
  } catch {
    const reason =
      res.status === 404
        ? 'rota da API não encontrada (verifique se o deploy está atualizado)'
        : `erro ${res.status} no servidor`;
    return { message: `Falha na requisição: ${reason}.` };
  }
}
