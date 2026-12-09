export const DIAS_SEMANA_BITS = [
  { bit: 1, sigla: 'Seg', nome: 'Segunda-feira' },
  { bit: 2, sigla: 'Ter', nome: 'Terça-feira' },
  { bit: 4, sigla: 'Qua', nome: 'Quarta-feira' },
  { bit: 8, sigla: 'Qui', nome: 'Quinta-feira' },
  { bit: 16, sigla: 'Sex', nome: 'Sexta-feira' },
  { bit: 32, sigla: 'Sáb', nome: 'Sábado' },
  { bit: 64, sigla: 'Dom', nome: 'Domingo' },
];

export const SENTIDOS_TRECHO = [
  ['ida', 'Ida'],
  ['volta', 'Volta'],
  ['circular', 'Circular'],
];

export const TIPOS_ACOMODACAO = [
  ['rede', 'Rede'],
  ['cadeira_inclinavel', 'Cadeira inclinável'],
  ['camarote_duplo', 'Camarote duplo'],
  ['camarote_quadruplo', 'Camarote quádruplo'],
  ['suite', 'Suíte'],
  ['assento_padrao', 'Assento padrão'],
];

export const REGIMES_ACOMODACAO = [
  ['fixo', 'Fixo'],
  ['dinamico', 'Dinâmico'],
  ['sob_consulta', 'Sob consulta'],
];

const PADRAO_HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;

export function criarHorarioVazio() {
  return {
    hora_partida: '08:00',
    hora_chegada_estimada: '',
    dias_semana_mask: 127,
    frequencia_descricao: 'Diário',
  };
}

export function criarAcomodacaoVazia(valorPadrao = '') {
  return {
    tipo: 'rede',
    regime: 'fixo',
    valor_total_reais: valorPadrao !== '' ? String(valorPadrao) : '',
    descricao: '',
  };
}

export function criarFormularioTrechoInicial() {
  return {
    origem_id: '',
    destino_id: '',
    operador_id: '',
    modal_id: '',
    sentido: 'ida',
    terminal_origem_nome: '',
    terminal_destino_nome: '',
    distancia_km: '',
    duracao_estimada_minutos: '',
    tarifa_base_reais: '',
    tempo_conexao_espera_minutos: '45',
    regime_hidrico_observacao: '',
    ativo: true,
    horarios: [criarHorarioVazio()],
    acomodacoes: [criarAcomodacaoVazia()],
  };
}

export function alternarDiaNaMask(maskAtual, bit) {
  const atual = Number(maskAtual) || 0;
  return atual ^ bit;
}

export function diaEstaAtivoNaMask(mask, bit) {
  return ((Number(mask) || 0) & bit) !== 0;
}

export function descreverMask(mask) {
  const valor = Number(mask) || 0;
  if (valor === 127) return 'Diário';
  if (valor === 31) return 'Segunda a Sexta-feira';
  if (valor === 96) return 'Sábados e Domingos';
  const selecionados = DIAS_SEMANA_BITS.filter((d) => (valor & d.bit) !== 0).map((d) => d.sigla);
  if (selecionados.length === 0) return 'Nenhum dia selecionado';
  return selecionados.join(', ');
}

export function montarCaminhoListagemTrechos({ operadorId = '', ativo = '', busca = '' } = {}) {
  const params = new URLSearchParams();
  if (operadorId !== '' && operadorId !== null && operadorId !== undefined) {
    params.set('operador_id', String(operadorId));
  }
  if (ativo === 'true' || ativo === 'false') {
    params.set('ativo', ativo);
  } else if (typeof ativo === 'boolean') {
    params.set('ativo', ativo ? 'true' : 'false');
  }
  if (busca && String(busca).trim()) {
    params.set('busca', String(busca).trim());
  }
  const qs = params.toString();
  return qs ? `/trechos?${qs}` : '/trechos';
}

export function trechoParaFormulario(trecho) {
  if (!trecho) return criarFormularioTrechoInicial();

  const horarios = Array.isArray(trecho.horarios) && trecho.horarios.length > 0
    ? trecho.horarios.map((h) => ({
        hora_partida: h.hora_partida ? String(h.hora_partida).slice(0, 5) : '08:00',
        hora_chegada_estimada: h.hora_chegada_estimada ? String(h.hora_chegada_estimada).slice(0, 5) : '',
        dias_semana_mask: Number.isInteger(h.dias_semana_mask) ? h.dias_semana_mask : 127,
        frequencia_descricao: h.frequencia_descricao || '',
      }))
    : [];

  const acomodacoes = Array.isArray(trecho.acomodacoes) && trecho.acomodacoes.length > 0
    ? trecho.acomodacoes.map((ac) => ({
        tipo: ac.tipo || 'rede',
        regime: ac.regime || 'fixo',
        valor_total_reais: ac.valor_total_reais !== undefined && ac.valor_total_reais !== null
          ? String(ac.valor_total_reais)
          : '',
        descricao: ac.descricao || '',
      }))
    : [];

  return {
    origem_id: trecho.origem_id != null ? String(trecho.origem_id) : '',
    destino_id: trecho.destino_id != null ? String(trecho.destino_id) : '',
    operador_id: trecho.operador_id != null ? String(trecho.operador_id) : '',
    modal_id: trecho.modal_id != null ? String(trecho.modal_id) : '',
    sentido: trecho.sentido || 'ida',
    terminal_origem_nome: trecho.terminal_origem_nome || '',
    terminal_destino_nome: trecho.terminal_destino_nome || '',
    distancia_km: trecho.distancia_km != null ? String(trecho.distancia_km) : '',
    duracao_estimada_minutos: trecho.duracao_estimada_minutos != null ? String(trecho.duracao_estimada_minutos) : '',
    tarifa_base_reais: trecho.tarifa_base_reais != null ? String(trecho.tarifa_base_reais) : '',
    tempo_conexao_espera_minutos: trecho.tempo_conexao_espera_minutos != null
      ? String(trecho.tempo_conexao_espera_minutos)
      : '45',
    regime_hidrico_observacao: trecho.regime_hidrico_observacao || '',
    ativo: trecho.ativo !== false,
    horarios,
    acomodacoes,
  };
}

export function validarEMontarPayloadTrecho(form) {
  const origemId = Number(form.origem_id);
  const destinoId = Number(form.destino_id);
  const operadorId = Number(form.operador_id);
  const modalId = Number(form.modal_id);

  if (!Number.isInteger(origemId) || origemId <= 0) {
    return { erro: 'Selecione a localidade de origem.' };
  }
  if (!Number.isInteger(destinoId) || destinoId <= 0) {
    return { erro: 'Selecione a localidade de destino.' };
  }
  if (origemId === destinoId) {
    return { erro: 'A localidade de destino deve ser diferente da origem.' };
  }
  if (!Number.isInteger(operadorId) || operadorId <= 0) {
    return { erro: 'Selecione o operador responsável.' };
  }
  if (!Number.isInteger(modalId) || modalId <= 0) {
    return { erro: 'Selecione o modal de transporte.' };
  }

  const sentidosValidos = new Set(SENTIDOS_TRECHO.map(([v]) => v));
  if (!sentidosValidos.has(form.sentido)) {
    return { erro: 'Selecione um sentido válido (ida, volta ou circular).' };
  }

  const duracao = Number(form.duracao_estimada_minutos);
  if (!Number.isInteger(duracao) || duracao <= 0) {
    return { erro: 'Informe a duração estimada em minutos (número inteiro maior que zero).' };
  }

  if (String(form.tarifa_base_reais).trim() === '') {
    return { erro: 'Informe a tarifa base em reais.' };
  }
  const tarifa = Number(form.tarifa_base_reais);
  if (!Number.isFinite(tarifa) || tarifa < 0) {
    return { erro: 'A tarifa base deve ser um valor numérico maior ou igual a zero.' };
  }

  let distanciaKm = null;
  if (String(form.distancia_km ?? '').trim() !== '') {
    const dist = Number(form.distancia_km);
    if (!Number.isFinite(dist) || dist < 0) {
      return { erro: 'A distância em km deve ser maior ou igual a zero.' };
    }
    distanciaKm = dist;
  }

  let tempoConexao = 45;
  if (String(form.tempo_conexao_espera_minutos ?? '').trim() !== '') {
    const esp = Number(form.tempo_conexao_espera_minutos);
    if (!Number.isInteger(esp) || esp < 0) {
      return { erro: 'O tempo mínimo de espera/conexão deve ser um inteiro >= 0.' };
    }
    tempoConexao = esp;
  }

  const horarios = [];
  const listaHorarios = Array.isArray(form.horarios) ? form.horarios : [];
  for (let i = 0; i < listaHorarios.length; i += 1) {
    const h = listaHorarios[i];
    const hp = String(h.hora_partida || '').trim().slice(0, 5);
    if (!PADRAO_HHMM.test(hp)) {
      return { erro: `Horário ${i + 1}: informe uma hora de partida válida (HH:MM).` };
    }
    const hcBruto = String(h.hora_chegada_estimada || '').trim().slice(0, 5);
    if (hcBruto && !PADRAO_HHMM.test(hcBruto)) {
      return { erro: `Horário ${i + 1}: informe uma hora de chegada válida (HH:MM) ou deixe em branco.` };
    }
    const mask = Number(h.dias_semana_mask);
    if (!Number.isInteger(mask) || mask < 1 || mask > 127) {
      return { erro: `Horário ${i + 1}: selecione ao menos um dia da semana (máscara entre 1 e 127).` };
    }
    const freq = String(h.frequencia_descricao || '').trim();
    horarios.push({
      hora_partida: hp,
      hora_chegada_estimada: hcBruto || null,
      dias_semana_mask: mask,
      frequencia_descricao: freq || descreverMask(mask),
    });
  }

  const tiposAcomodacaoValidos = new Set(TIPOS_ACOMODACAO.map(([v]) => v));
  const regimesValidos = new Set(REGIMES_ACOMODACAO.map(([v]) => v));
  const acomodacoes = [];
  const listaAcomodacoes = Array.isArray(form.acomodacoes) ? form.acomodacoes : [];
  for (let i = 0; i < listaAcomodacoes.length; i += 1) {
    const ac = listaAcomodacoes[i];
    if (!tiposAcomodacaoValidos.has(ac.tipo)) {
      return { erro: `Acomodação ${i + 1}: selecione um tipo válido.` };
    }
    const regime = ac.regime || 'fixo';
    if (!regimesValidos.has(regime)) {
      return { erro: `Acomodação ${i + 1}: selecione um regime válido.` };
    }
    if (String(ac.valor_total_reais ?? '').trim() === '') {
      return { erro: `Acomodação ${i + 1}: informe o valor em reais.` };
    }
    const valor = Number(ac.valor_total_reais);
    if (!Number.isFinite(valor) || valor < 0) {
      return { erro: `Acomodação ${i + 1}: o valor deve ser maior ou igual a zero.` };
    }
    const desc = String(ac.descricao || '').trim();
    acomodacoes.push({
      tipo: ac.tipo,
      regime,
      valor_total_reais: valor,
      descricao: desc || null,
    });
  }

  return {
    erro: null,
    payload: {
      origem_id: origemId,
      destino_id: destinoId,
      operador_id: operadorId,
      modal_id: modalId,
      sentido: form.sentido,
      terminal_origem_nome: String(form.terminal_origem_nome || '').trim() || null,
      terminal_destino_nome: String(form.terminal_destino_nome || '').trim() || null,
      distancia_km: distanciaKm,
      duracao_estimada_minutos: duracao,
      tarifa_base_reais: tarifa,
      tempo_conexao_espera_minutos: tempoConexao,
      regime_hidrico_observacao: String(form.regime_hidrico_observacao || '').trim() || null,
      ativo: Boolean(form.ativo),
      horarios,
      acomodacoes,
    },
  };
}

export function formatarRotuloSentido(sentido) {
  const encontrado = SENTIDOS_TRECHO.find(([v]) => v === sentido);
  return encontrado ? encontrado[1] : sentido || 'Ida';
}

export function formatarRotuloAcomodacao(tipo) {
  const encontrado = TIPOS_ACOMODACAO.find(([v]) => v === tipo);
  return encontrado ? encontrado[1] : tipo || 'Acomodação';
}
