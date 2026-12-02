import test from 'node:test';
import assert from 'node:assert/strict';
import { variantePorErro } from './estados.js';

test('estados: variantePorErro mapeia rede, 503, 401, 404 e desconhecido', () => {
  assert.equal(variantePorErro({ status: 0 }), 'erro_rede');
  assert.equal(variantePorErro(new TypeError('Failed to fetch')), 'erro_rede');
  assert.equal(variantePorErro({ status: 503 }), 'indisponivel');
  assert.equal(variantePorErro({ status: 401 }), 'nao_autenticado');
  assert.equal(variantePorErro({ status: 404 }), 'nao_encontrado');
  assert.equal(variantePorErro({ status: 500 }), 'indisponivel');
  assert.equal(variantePorErro(null), 'erro_rede');
});
