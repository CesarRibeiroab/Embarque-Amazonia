import test from 'node:test';
import assert from 'node:assert/strict';
import {
  alternarDiaNaMask,
  criarFormularioTrechoInicial,
  descreverMask,
  diaEstaAtivoNaMask,
  montarCaminhoListagemTrechos,
  trechoParaFormulario,
  validarEMontarPayloadTrecho,
} from './trechoHelpers.js';

test('trechoHelpers: calcula bitmask de dias da semana (1 a 127)', () => {
  let mask = 0;
  mask = alternarDiaNaMask(mask, 1);   // Segunda
  mask = alternarDiaNaMask(mask, 4);   // Quarta
  mask = alternarDiaNaMask(mask, 16);  // Sexta
  assert.equal(mask, 21);
  assert.equal(diaEstaAtivoNaMask(mask, 1), true);
  assert.equal(diaEstaAtivoNaMask(mask, 2), false);
  assert.equal(diaEstaAtivoNaMask(mask, 4), true);
  assert.equal(diaEstaAtivoNaMask(mask, 16), true);
  assert.equal(descreverMask(mask), 'Seg, Qua, Sex');

  assert.equal(descreverMask(127), 'Diário');
  assert.equal(descreverMask(31), 'Segunda a Sexta-feira');
  assert.equal(descreverMask(0), 'Nenhum dia selecionado');
});

test('trechoHelpers: monta query string de filtros da A02 corretamente', () => {
  assert.equal(montarCaminhoListagemTrechos(), '/trechos');
  assert.equal(
    montarCaminhoListagemTrechos({ operadorId: '2', ativo: 'true', busca: 'Santarém' }),
    '/trechos?operador_id=2&ativo=true&busca=Santar%C3%A9m'
  );
  assert.equal(
    montarCaminhoListagemTrechos({ operadorId: '', ativo: 'false', busca: '  ' }),
    '/trechos?ativo=false'
  );
});

test('trechoHelpers: valida e monta payload completo da A03', () => {
  const form = {
    ...criarFormularioTrechoInicial(),
    origem_id: '1',
    destino_id: '3',
    operador_id: '2',
    modal_id: '8',
    sentido: 'ida',
    terminal_origem_nome: 'Aeroporto de Belém',
    terminal_destino_nome: 'Aeroporto de Santarém',
    distancia_km: '',
    duracao_estimada_minutos: '80',
    tarifa_base_reais: '540',
    tempo_conexao_espera_minutos: '45',
    regime_hidrico_observacao: 'Voo regional.',
    ativo: true,
    horarios: [
      { hora_partida: '08:00', hora_chegada_estimada: '09:20', dias_semana_mask: 20, frequencia_descricao: '' },
    ],
    acomodacoes: [
      { tipo: 'rede', regime: 'fixo', valor_total_reais: '210', descricao: 'Rede no convés' },
      { tipo: 'camarote_duplo', regime: 'dinamico', valor_total_reais: '900', descricao: '' },
    ],
  };

  const { erro, payload } = validarEMontarPayloadTrecho(form);
  assert.equal(erro, null);
  assert.equal(payload.origem_id, 1);
  assert.equal(payload.destino_id, 3);
  assert.equal(payload.distancia_km, null);
  assert.equal(payload.horarios[0].dias_semana_mask, 20);
  assert.equal(payload.horarios[0].frequencia_descricao, 'Qua, Sex');
  assert.equal(payload.acomodacoes.length, 2);
  assert.equal(payload.acomodacoes[1].tipo, 'camarote_duplo');
  assert.equal(payload.acomodacoes[1].descricao, null);
});

test('trechoHelpers: rejeita origem igual ao destino e máscara fora de 1..127', () => {
  const formMesmo = {
    ...criarFormularioTrechoInicial(),
    origem_id: '1',
    destino_id: '1',
    operador_id: '1',
    modal_id: '1',
    duracao_estimada_minutos: '60',
    tarifa_base_reais: '50',
  };
  assert.match(validarEMontarPayloadTrecho(formMesmo).erro, /diferente/i);

  const formMaskZero = {
    ...formMesmo,
    destino_id: '2',
    horarios: [{ hora_partida: '08:00', hora_chegada_estimada: '', dias_semana_mask: 0, frequencia_descricao: '' }],
  };
  assert.match(validarEMontarPayloadTrecho(formMaskZero).erro, /1 e 127/);
});

test('trechoHelpers: converte TrechoDetalhado da API para estado de edição', () => {
  const form = trechoParaFormulario({
    id: 4,
    origem_id: 3,
    destino_id: 2,
    operador_id: 1,
    modal_id: 1,
    sentido: 'volta',
    duracao_estimada_minutos: 2520,
    tarifa_base_reais: 210,
    ativo: true,
    horarios: [{ hora_partida: '14:00:00', hora_chegada_estimada: '08:00:00', dias_semana_mask: 26, frequencia_descricao: 'Ter, Qui e Sex' }],
    acomodacoes: [{ tipo: 'rede', regime: 'fixo', valor_total_reais: 210, descricao: null }],
  });
  assert.equal(form.origem_id, '3');
  assert.equal(form.sentido, 'volta');
  assert.equal(form.horarios[0].hora_partida, '14:00');
  assert.equal(form.horarios[0].dias_semana_mask, 26);
  assert.equal(form.acomodacoes[0].valor_total_reais, '210');
});
