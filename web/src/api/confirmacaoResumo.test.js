import test from 'node:test';
import assert from 'node:assert/strict';
import { montarResumoConfirmacao } from './confirmacaoResumo.js';

test('confirmacaoResumo: monta resumo de trecho, operador e localidade', () => {
  const resTrecho = montarResumoConfirmacao({
    recurso: 'trecho',
    item: {
      id: 13,
      origem_nome: 'Belém',
      destino_nome: 'Santarém',
      modal_nome: 'Avião regional',
      operador_nome: 'Azul',
      tarifa_base_reais: 540,
      data_ultima_atualizacao: '2026-12-01',
    },
    auditoria: { acao: 'criado', atualizado_em: '2026-12-01T10:00:00', motor_recarregado: true, trechos_ativos_no_motor: 12 },
  });
  assert.equal(resTrecho.titulo, 'Trecho criado');
  assert.equal(resTrecho.motorRecarregado, true);
  assert.equal(resTrecho.trechosAtivosNoMotor, 12);
  assert.equal(resTrecho.rotaCadastrarOutro, '#/admin/trechos/novo');

  const resOp = montarResumoConfirmacao({
    recurso: 'operador',
    item: { razao_social: 'Coop Rios', tipo_operador: 'cooperativa', modais: [{ nome: 'Voadeira' }] },
    auditoria: { acao: 'criado', motor_recarregado: true, trechos_ativos_no_motor: 11 },
  });
  assert.equal(resOp.titulo, 'Operador criado');
  assert.equal(resOp.linhas[2].valor, 'Voadeira');

  const resLoc = montarResumoConfirmacao({
    recurso: 'localidade',
    item: { nome: 'Óbidos', uf: 'PA', tipo: 'municipio', codigo_iata: null, latitude: null, longitude: null },
    auditoria: { acao: 'criado', motor_recarregado: true },
  });
  assert.equal(resLoc.titulo, 'Localidade criada');
  assert.equal(resLoc.linhas[3].valor, 'Não cadastradas');
});

test('confirmacaoResumo: tolera campos ausentes, recurso desconhecido e nulo', () => {
  assert.equal(montarResumoConfirmacao(null), null);
  const desc = montarResumoConfirmacao({ recurso: 'desconhecido', item: { id: 99 } });
  assert.equal(desc.titulo, 'Operação concluída');
  assert.equal(desc.linhas[1].valor, '99');
});
