import test from 'node:test';
import assert from 'node:assert/strict';
import { resolverRotaHash } from './rotas.js';

test('rotas: resolve hash raiz e rotas existentes do passageiro', () => {
  assert.equal(resolverRotaHash('#/').nome, 'busca');
  assert.equal(resolverRotaHash('').nome, 'busca');
  assert.equal(resolverRotaHash('#/filtros').nome, 'filtros');
  assert.equal(resolverRotaHash('#/comparar').nome, 'comparar');
  assert.equal(resolverRotaHash('#/lab/p06').nome, 'lab_p06');

  const rota = resolverRotaHash('#/rota/rota-t3-t4?data=2026-11-20');
  assert.equal(rota.nome, 'detalhe_rota');
  assert.equal(rota.parametros.id, 'rota-t3-t4');
  assert.equal(rota.parametros.data, '2026-11-20');
});

test('rotas: resolve rotas de mapa (#/mapa) e rotas salvas (#/salvas)', () => {
  const mapa = resolverRotaHash('#/mapa?rota=rota-t3-t4&data=2026-11-20');
  assert.equal(mapa.nome, 'mapa');
  assert.equal(mapa.parametros.rota, 'rota-t3-t4');
  assert.equal(mapa.parametros.data, '2026-11-20');
  assert.equal(mapa.requerAdmin, false);

  const salvas = resolverRotaHash('#/salvas');
  assert.equal(salvas.nome, 'salvas');
  assert.equal(salvas.requerAdmin, false);
});

test('rotas: resolve rotas administrativas com guarda e parâmetros', () => {
  assert.equal(resolverRotaHash('#/admin/login').requerAdmin, false);
  assert.equal(resolverRotaHash('#/admin/sair').nome, 'admin_sair');

  const trechos = resolverRotaHash('#/admin/trechos');
  assert.equal(trechos.nome, 'admin_trechos');
  assert.equal(trechos.requerAdmin, true);

  const editar = resolverRotaHash('#/admin/trechos/12');
  assert.equal(editar.nome, 'admin_trecho_form');
  assert.equal(editar.parametros.id, '12');
  assert.equal(editar.requerAdmin, true);

  const novo = resolverRotaHash('#/admin/trechos/novo');
  assert.equal(novo.nome, 'admin_trecho_form');
  assert.equal(novo.parametros.id, null);
  assert.equal(novo.requerAdmin, true);
});

test('rotas: hash desconhecido retorna nome desconhecida', () => {
  const desc = resolverRotaHash('#/algo/que/nao/existe');
  assert.equal(desc.nome, 'desconhecida');
  assert.equal(desc.requerAdmin, false);
});
