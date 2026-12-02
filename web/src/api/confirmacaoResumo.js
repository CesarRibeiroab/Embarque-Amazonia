const TITULOS_ACAO = {
  criado: {
    trecho: 'Trecho criado',
    operador: 'Operador criado',
    localidade: 'Localidade criada',
  },
  atualizado: {
    trecho: 'Trecho atualizado',
    operador: 'Operador atualizado',
    localidade: 'Localidade atualizada',
  },
  ativado: {
    trecho: 'Trecho ativado',
  },
  desativado: {
    trecho: 'Trecho desativado',
  },
};

export function montarResumoConfirmacao(resultado) {
  if (!resultado || !resultado.recurso || !resultado.item) {
    return null;
  }

  const recurso = String(resultado.recurso);
  const item = resultado.item;
  const auditoria = resultado.auditoria || {};
  const acao = auditoria.acao || 'criado';

  const titulo =
    (TITULOS_ACAO[acao] && TITULOS_ACAO[acao][recurso]) ||
    'Operação concluída';

  let linhas = [];
  let rotaCadastrarOutro = '#/admin/trechos';
  let rotuloCadastrarOutro = 'Voltar ao painel';

  if (recurso === 'trecho') {
    const origem = item.origem_nome || `ID ${item.origem_id ?? '—'}`;
    const destino = item.destino_nome || `ID ${item.destino_id ?? '—'}`;
    const tarifa =
      typeof item.tarifa_base_reais === 'number'
        ? `R$ ${item.tarifa_base_reais.toFixed(2).replace('.', ',')}`
        : 'Não informada';
    linhas = [
      { rotulo: 'Itinerário', valor: `${origem} → ${destino}` },
      { rotulo: 'Modal', valor: item.modal_nome || 'Não informado' },
      { rotulo: 'Operador', valor: item.operador_nome || 'Não informado' },
      { rotulo: 'Tarifa base', valor: tarifa },
      { rotulo: 'Última atualização', valor: item.data_ultima_atualizacao || 'Hoje' },
    ];
    rotaCadastrarOutro = '#/admin/trechos/novo';
    rotuloCadastrarOutro = 'Cadastrar outro trecho';
  } else if (recurso === 'operador') {
    const modaisLista = Array.isArray(item.modais) && item.modais.length > 0
      ? item.modais.map((m) => m.nome || m.codigo || `Modal ${m.modal_id}`).join(', ')
      : 'Nenhum modal vinculado';
    linhas = [
      { rotulo: 'Razão social', valor: item.razao_social || 'Não informada' },
      { rotulo: 'Tipo', valor: item.tipo_operador || 'Não informado' },
      { rotulo: 'Modais vinculados', valor: modaisLista },
    ];
    rotaCadastrarOutro = '#/admin/operadores';
    rotuloCadastrarOutro = 'Cadastrar outro operador';
  } else if (recurso === 'localidade') {
    const coords =
      item.latitude != null && item.longitude != null
        ? `${item.latitude}, ${item.longitude}`
        : 'Não cadastradas';
    linhas = [
      { rotulo: 'Localidade', valor: `${item.nome || '—'} / ${item.uf || '—'}` },
      { rotulo: 'Tipo', valor: item.tipo || 'Não informado' },
      { rotulo: 'Código IATA', valor: item.codigo_iata || 'Não informado' },
      { rotulo: 'Coordenadas', valor: coords },
    ];
    rotaCadastrarOutro = '#/admin/localidades';
    rotuloCadastrarOutro = 'Cadastrar outra localidade';
  } else {
    linhas = [
      { rotulo: 'Recurso', valor: recurso },
      { rotulo: 'Identificador', valor: String(item.id ?? '—') },
    ];
  }

  return {
    recurso,
    titulo,
    linhas,
    atualizadoEm: auditoria.atualizado_em || null,
    motorRecarregado: Boolean(auditoria.motor_recarregado),
    trechosAtivosNoMotor:
      typeof auditoria.trechos_ativos_no_motor === 'number'
        ? auditoria.trechos_ativos_no_motor
        : null,
    rotaCadastrarOutro,
    rotuloCadastrarOutro,
  };
}
