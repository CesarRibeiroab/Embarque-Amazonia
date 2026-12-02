import test from 'node:test';
import assert from 'node:assert/strict';
import { ApiErro, chamar } from './cliente.js';
import { guardarToken, obterToken, limparSessao, estaAutenticado } from './sessao.js';
import { registrarResultadoAdmin, obterUltimoResultadoAdmin, limparUltimoResultadoAdmin } from './admin.js';

function criarMockSessionStorage() {
  const mapa = new Map();
  return {
    getItem: (k) => (mapa.has(k) ? mapa.get(k) : null),
    setItem: (k, v) => mapa.set(k, String(v)),
    removeItem: (k) => mapa.delete(k),
    clear: () => mapa.clear(),
  };
}

function criarJwtComExp(exp) {
  const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
  const payload = Buffer.from(JSON.stringify({ sub: 'admin@embarque.local', exp })).toString('base64url');
  return `${header}.${payload}.assinatura`;
}

test('sessao: guarda, verifica expiração de token JWT e limpa sessão', () => {
  globalThis.sessionStorage = criarMockSessionStorage();

  assert.equal(estaAutenticado(1000), false);

  const tokenValido = criarJwtComExp(2000);
  guardarToken(tokenValido);
  assert.equal(obterToken(), tokenValido);
  assert.equal(estaAutenticado(1500), true);
  assert.equal(estaAutenticado(2500), false);

  limparSessao();
  assert.equal(obterToken(), null);
});

test('cliente: envia Authorization Bearer e converte ErroPadrao em ApiErro', async () => {
  globalThis.sessionStorage = criarMockSessionStorage();
  const token = criarJwtComExp(9999999999);
  guardarToken(token);

  let headerRecebido = null;
  const mockFetchOk = async (_url, opts) => {
    headerRecebido = opts.headers.Authorization;
    return {
      ok: true,
      status: 200,
      text: async () => JSON.stringify({ id: 1, nome: 'Belém' }),
    };
  };

  const dados = await chamar('GET', '/localidades', { autenticado: true, fetchFn: mockFetchOk });
  assert.equal(headerRecebido, `Bearer ${token}`);
  assert.equal(dados.nome, 'Belém');

  const mockFetch401 = async () => ({
    ok: false,
    status: 401,
    text: async () => JSON.stringify({ codigo: 'NAO_AUTENTICADO', mensagem: 'Token expirado.' }),
  });

  await assert.rejects(
    () => chamar('GET', '/trechos', { autenticado: true, fetchFn: mockFetch401 }),
    (err) => err instanceof ApiErro && err.status === 401 && err.codigo === 'NAO_AUTENTICADO'
  );
  assert.equal(obterToken(), null);
});

test('cliente: falha de rede gera ApiErro com status 0', async () => {
  const mockFetchErroRede = async () => {
    throw new TypeError('Failed to fetch');
  };

  await assert.rejects(
    () => chamar('GET', '/modais', { fetchFn: mockFetchErroRede }),
    (err) => err instanceof ApiErro && err.status === 0 && err.codigo === 'ERRO_REDE'
  );
});

test('admin: registrarResultadoAdmin grava e recupera em sessionStorage', () => {
  globalThis.sessionStorage = criarMockSessionStorage();
  const resp = {
    id: 13,
    origem_nome: 'Belém',
    destino_nome: 'Santarém',
    auditoria: { acao: 'criado', atualizado_em: '2026-12-01T10:00:00', motor_recarregado: true, trechos_ativos_no_motor: 12 },
  };
  registrarResultadoAdmin('trecho', resp);
  const lido = obterUltimoResultadoAdmin();
  assert.equal(lido.recurso, 'trecho');
  assert.equal(lido.item.id, 13);
  assert.equal(lido.auditoria.motor_recarregado, true);
  limparUltimoResultadoAdmin();
  assert.equal(obterUltimoResultadoAdmin(), null);
});
