import { obterToken, limparSessao } from './sessao.js';

export class ApiErro extends Error {
  constructor(status, codigo, mensagem) {
    super(mensagem || `Erro HTTP ${status}`);
    this.name = 'ApiErro';
    this.status = status;
    this.codigo = codigo || 'ERRO_DESCONHECIDO';
    this.mensagem = mensagem || 'Ocorreu um erro na comunicação com o servidor.';
  }
}

export function obterBaseUrl() {
  if (typeof import.meta !== 'undefined' && import.meta.env && import.meta.env.VITE_API_BASE_URL) {
    return String(import.meta.env.VITE_API_BASE_URL).replace(/\/+$/, '');
  }
  return 'http://localhost:8000/api/v1';
}

export async function chamar(metodo, caminho, { corpo, autenticado = false, fetchFn } = {}) {
  const base = obterBaseUrl();
  const rota = caminho.startsWith('/') ? caminho : `/${caminho}`;
  const url = `${base}${rota}`;
  const headers = {};

  if (corpo !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  if (autenticado) {
    const token = obterToken();
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }
  }

  const fn = fetchFn || globalThis.fetch;
  let resp;
  try {
    resp = await fn(url, {
      method: metodo.toUpperCase(),
      headers,
      body: corpo !== undefined ? JSON.stringify(corpo) : undefined,
    });
  } catch {
    throw new ApiErro(0, 'ERRO_REDE', 'Sem conexão com o servidor. Verifique a internet e tente de novo.');
  }

  let dados = null;
  try {
    const texto = await resp.text();
    dados = texto ? JSON.parse(texto) : null;
  } catch {
    dados = null;
  }

  if (!resp.ok) {
    if (resp.status === 401 && autenticado) {
      limparSessao();
    }
    const codigo = (dados && dados.codigo) || (resp.status === 503 ? 'BANCO_INDISPONIVEL' : 'ERRO_HTTP');
    const mensagem = (dados && dados.mensagem) || `Falha na requisição (HTTP ${resp.status}).`;
    throw new ApiErro(resp.status, codigo, mensagem);
  }

  return dados;
}
