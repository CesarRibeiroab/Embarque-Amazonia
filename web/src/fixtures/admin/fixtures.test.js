import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function lerJson(nome) {
  return JSON.parse(fs.readFileSync(path.join(__dirname, nome), 'utf-8'));
}

test('fixtures admin: modais, localidades, operadores e trechos possuem chaves do contrato', () => {
  const modais = lerJson('modais.json');
  assert.equal(modais.length, 10);
  for (const m of modais) {
    for (const k of ['id', 'codigo', 'nome', 'categoria']) {
      assert.ok(k in m, `Chave ${k} ausente em modais.json`);
    }
  }

  const locs = lerJson('localidades.json');
  assert.ok(locs.length >= 2);
  for (const l of locs) {
    for (const k of ['id', 'nome', 'uf', 'tipo', 'latitude', 'longitude', 'e_polo_regional', 'ativo']) {
      assert.ok(k in l, `Chave ${k} ausente em localidades.json`);
    }
  }

  const ops = lerJson('operadores.json');
  assert.ok(ops.length >= 1);
  for (const op of ops) {
    for (const k of ['id', 'razao_social', 'tipo_operador', 'modais']) {
      assert.ok(k in op, `Chave ${k} ausente em operadores.json`);
    }
  }

  const trechos = lerJson('trechos.json');
  assert.ok(trechos.length >= 1);
  for (const tr of trechos) {
    for (const k of ['id', 'origem_id', 'destino_id', 'operador_id', 'modal_id', 'sentido', 'duracao_estimada_minutos', 'tarifa_base_reais', 'horarios', 'acomodacoes', 'ativo']) {
      assert.ok(k in tr, `Chave ${k} ausente em trechos.json`);
    }
  }

  const criado = lerJson('trecho_criado.json');
  assert.ok('auditoria' in criado);
  assert.equal(criado.auditoria.motor_recarregado, true);

  const res = lerJson('resultado_escrita.json');
  assert.ok('recurso' in res && 'item' in res && 'auditoria' in res);
});
