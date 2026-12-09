import React, { useState, useEffect, useCallback } from 'react';
import { chamar } from '../../api/cliente.js';
import { registrarResultadoAdmin } from '../../api/admin.js';
import { variantePorErro } from '../../api/estados.js';
import { formatarDuracao } from '../../utils/format.js';
import EstadoSistema from '../EstadoSistema.jsx';
import {
  DIAS_SEMANA_BITS,
  REGIMES_ACOMODACAO,
  SENTIDOS_TRECHO,
  TIPOS_ACOMODACAO,
  alternarDiaNaMask,
  criarAcomodacaoVazia,
  criarFormularioTrechoInicial,
  criarHorarioVazio,
  descreverMask,
  diaEstaAtivoNaMask,
  trechoParaFormulario,
  validarEMontarPayloadTrecho,
} from './trechoHelpers.js';
import './AdminLayout.css';

export default function TelaCadastroTrecho({
  navegar = (destino) => { window.location.hash = destino; },
  parametros = {},
}) {
  const trechoIdParam = parametros?.id ? String(parametros.id).trim() : null;
  const modoEdicao = Boolean(trechoIdParam);

  const [form, setForm] = useState(criarFormularioTrechoInicial);
  const [localidades, setLocalidades] = useState([]);
  const [operadores, setOperadores] = useState([]);
  const [modais, setModais] = useState([]);

  const [carregando, setCarregando] = useState(true);
  const [erroCarga, setErroCarga] = useState(null);
  const [erroFormulario, setErroFormulario] = useState('');
  const [enviando, setEnviando] = useState(false);

  const hashAtual = modoEdicao
    ? `#/admin/trechos/${encodeURIComponent(trechoIdParam)}`
    : '#/admin/trechos/novo';

  const redirecionarLogin = useCallback(() => {
    navegar(`#/admin/login?retorno=${encodeURIComponent(hashAtual)}`);
  }, [navegar, hashAtual]);

  const carregarDados = useCallback(async () => {
    setCarregando(true);
    setErroCarga(null);
    setErroFormulario('');

    try {
      const requisicoes = [
        chamar('GET', '/localidades'),
        chamar('GET', '/operadores', { autenticado: true }),
        chamar('GET', '/modais'),
      ];
      if (modoEdicao) {
        requisicoes.push(chamar('GET', `/trechos/${encodeURIComponent(trechoIdParam)}`, { autenticado: true }));
      }

      const resultados = await Promise.all(requisicoes);
      setLocalidades(Array.isArray(resultados[0]) ? resultados[0] : []);
      setOperadores(Array.isArray(resultados[1]) ? resultados[1] : []);
      setModais(Array.isArray(resultados[2]) ? resultados[2] : []);

      if (modoEdicao && resultados[3]) {
        setForm(trechoParaFormulario(resultados[3]));
      } else {
        setForm(criarFormularioTrechoInicial());
      }
    } catch (err) {
      if (err?.status === 401) {
        redirecionarLogin();
        return;
      }
      setErroCarga(err);
    } finally {
      setCarregando(false);
    }
  }, [modoEdicao, trechoIdParam, redirecionarLogin]);

  useEffect(() => {
    carregarDados();
  }, [carregarDados]);

  function atualizarCampo(e) {
    const { name, value, type, checked } = e.target;
    setForm((anterior) => ({
      ...anterior,
      [name]: type === 'checkbox' ? checked : value,
    }));
  }

  function adicionarHorario() {
    setForm((anterior) => ({
      ...anterior,
      horarios: [...anterior.horarios, criarHorarioVazio()],
    }));
  }

  function removerHorario(indice) {
    setForm((anterior) => ({
      ...anterior,
      horarios: anterior.horarios.filter((_, idx) => idx !== indice),
    }));
  }

  function atualizarHorario(indice, campo, valor) {
    setForm((anterior) => ({
      ...anterior,
      horarios: anterior.horarios.map((h, idx) => (
        idx === indice ? { ...h, [campo]: valor } : h
      )),
    }));
  }

  function alternarDiaHorario(indice, bit) {
    setForm((anterior) => ({
      ...anterior,
      horarios: anterior.horarios.map((h, idx) => {
        if (idx !== indice) return h;
        const novaMask = alternarDiaNaMask(h.dias_semana_mask, bit);
        return { ...h, dias_semana_mask: novaMask };
      }),
    }));
  }

  function definirMaskHorario(indice, novaMask) {
    setForm((anterior) => ({
      ...anterior,
      horarios: anterior.horarios.map((h, idx) => (
        idx === indice ? { ...h, dias_semana_mask: novaMask } : h
      )),
    }));
  }

  function adicionarAcomodacao() {
    setForm((anterior) => ({
      ...anterior,
      acomodacoes: [...anterior.acomodacoes, criarAcomodacaoVazia(anterior.tarifa_base_reais)],
    }));
  }

  function removerAcomodacao(indice) {
    setForm((anterior) => ({
      ...anterior,
      acomodacoes: anterior.acomodacoes.filter((_, idx) => idx !== indice),
    }));
  }

  function atualizarAcomodacao(indice, campo, valor) {
    setForm((anterior) => ({
      ...anterior,
      acomodacoes: anterior.acomodacoes.map((ac, idx) => (
        idx === indice ? { ...ac, [campo]: valor } : ac
      )),
    }));
  }

  function limparFormulario() {
    setForm(criarFormularioTrechoInicial());
    setErroFormulario('');
  }

  async function salvarTrecho(e) {
    e.preventDefault();
    setErroFormulario('');

    const { erro, payload } = validarEMontarPayloadTrecho(form);
    if (erro) {
      setErroFormulario(erro);
      return;
    }

    setEnviando(true);
    try {
      const metodo = modoEdicao ? 'PATCH' : 'POST';
      const caminho = modoEdicao ? `/trechos/${encodeURIComponent(trechoIdParam)}` : '/trechos';
      const resposta = await chamar(metodo, caminho, {
        corpo: payload,
        autenticado: true,
      });

      registrarResultadoAdmin('trecho', resposta);
      navegar('#/admin/confirmacao');
    } catch (err) {
      if (err?.status === 401) {
        redirecionarLogin();
        return;
      }
      setErroFormulario(err?.mensagem || 'Não foi possível salvar o trecho.');
    } finally {
      setEnviando(false);
    }
  }

  const duracaoPreview = Number(form.duracao_estimada_minutos) > 0
    ? formatarDuracao(Number(form.duracao_estimada_minutos))
    : null;

  return (
    <main className="admin-layout" aria-label="Cadastro e Edição de Trecho (Tela A03)">
      <header className="admin-header">
        <div>
          <span className="admin-identificacao">
            Embarque Amazônia | Administração (A03)
          </span>
          <h1>{modoEdicao ? `Editar trecho #T${trechoIdParam}` : 'Cadastro de trecho'}</h1>
          <p>
            Configure origem, destino, operador, modal, horários por dias da semana e acomodações do trecho.
          </p>
        </div>

        <div className="admin-header-acoes">
          <button
            type="button"
            className="admin-btn-secundario"
            onClick={() => navegar('#/admin/trechos')}
          >
            ← Voltar ao painel
          </button>
        </div>
      </header>

      {erroFormulario && (
        <div className="admin-alerta-erro" role="alert">
          {erroFormulario}
        </div>
      )}

      {carregando ? (
        <EstadoSistema
          variante="carregando"
          titulo="Carregando formulário..."
          mensagem="Buscando localidades, operadores e modais cadastrados."
        />
      ) : erroCarga ? (
        <EstadoSistema
          variante={variantePorErro(erroCarga)}
          mensagem={erroCarga.mensagem}
          acaoPrincipal={{
            rotulo: 'Tentar novamente',
            onClick: carregarDados,
          }}
          acaoSecundaria={{
            rotulo: 'Voltar ao painel',
            onClick: () => navegar('#/admin/trechos'),
          }}
        />
      ) : (
        <form className="admin-form" onSubmit={salvarTrecho} noValidate>
          <fieldset className="admin-card" disabled={enviando}>
            <legend>Trajeto e classificação</legend>

            <div className="admin-grid">
              <label className="admin-campo">
                Origem *
                <select
                  name="origem_id"
                  value={form.origem_id}
                  onChange={atualizarCampo}
                  required
                >
                  <option value="">Selecione a localidade de origem</option>
                  {localidades.map((loc) => (
                    <option key={loc.id} value={String(loc.id)}>
                      {loc.nome} - {loc.uf}
                    </option>
                  ))}
                </select>
              </label>

              <label className="admin-campo">
                Destino *
                <select
                  name="destino_id"
                  value={form.destino_id}
                  onChange={atualizarCampo}
                  required
                >
                  <option value="">Selecione a localidade de destino</option>
                  {localidades.map((loc) => (
                    <option key={loc.id} value={String(loc.id)}>
                      {loc.nome} - {loc.uf}
                    </option>
                  ))}
                </select>
              </label>

              <label className="admin-campo">
                Terminal / Porto / Aeroporto de origem
                <input
                  name="terminal_origem_nome"
                  value={form.terminal_origem_nome}
                  onChange={atualizarCampo}
                  placeholder="Ex.: Porto de Belém"
                />
              </label>

              <label className="admin-campo">
                Terminal / Porto / Aeroporto de destino
                <input
                  name="terminal_destino_nome"
                  value={form.terminal_destino_nome}
                  onChange={atualizarCampo}
                  placeholder="Ex.: Porto da Manaus Moderna"
                />
              </label>

              <label className="admin-campo">
                Operador *
                <select
                  name="operador_id"
                  value={form.operador_id}
                  onChange={atualizarCampo}
                  required
                >
                  <option value="">Selecione o operador</option>
                  {operadores.map((op) => (
                    <option key={op.id} value={String(op.id)}>
                      {op.nome_fantasia || op.razao_social}
                    </option>
                  ))}
                </select>
              </label>

              <label className="admin-campo">
                Modal *
                <select
                  name="modal_id"
                  value={form.modal_id}
                  onChange={atualizarCampo}
                  required
                >
                  <option value="">Selecione o modal</option>
                  {modais.map((m) => (
                    <option key={m.id} value={String(m.id)}>
                      {m.nome} ({m.categoria})
                    </option>
                  ))}
                </select>
              </label>

              <label className="admin-campo">
                Sentido *
                <select
                  name="sentido"
                  value={form.sentido}
                  onChange={atualizarCampo}
                  required
                >
                  {SENTIDOS_TRECHO.map(([valor, rotulo]) => (
                    <option key={valor} value={valor}>
                      {rotulo}
                    </option>
                  ))}
                </select>
              </label>

              <label className="admin-campo">
                Distância aproximada (km)
                <input
                  type="number"
                  name="distancia_km"
                  value={form.distancia_km}
                  onChange={atualizarCampo}
                  placeholder="Opcional (ex.: 850)"
                  min={0}
                  step="any"
                />
              </label>
            </div>
          </fieldset>

          <fieldset className="admin-card" disabled={enviando}>
            <legend>Duração, tarifa e regime hídrico</legend>

            <div className="admin-grid">
              <label className="admin-campo">
                Duração estimada (minutos) *
                <input
                  type="number"
                  name="duracao_estimada_minutos"
                  value={form.duracao_estimada_minutos}
                  onChange={atualizarCampo}
                  placeholder="Ex.: 2520 (1 d 18 h)"
                  min={1}
                  step={1}
                  required
                />
                {duracaoPreview && (
                  <span className="admin-hint">Equivalente a: {duracaoPreview}</span>
                )}
              </label>

              <label className="admin-campo">
                Tarifa base (R$) *
                <input
                  type="number"
                  name="tarifa_base_reais"
                  value={form.tarifa_base_reais}
                  onChange={atualizarCampo}
                  placeholder="Ex.: 210.00"
                  min={0}
                  step="0.01"
                  required
                />
              </label>

              <label className="admin-campo">
                Tempo mínimo de conexão/espera (min)
                <input
                  type="number"
                  name="tempo_conexao_espera_minutos"
                  value={form.tempo_conexao_espera_minutos}
                  onChange={atualizarCampo}
                  min={0}
                  step={1}
                />
              </label>

              <div className="admin-campo" style={{ justifyContent: 'flex-end' }}>
                <label className="admin-checkbox">
                  <input
                    type="checkbox"
                    name="ativo"
                    checked={Boolean(form.ativo)}
                    onChange={atualizarCampo}
                  />
                  <span>Trecho ativo para buscas</span>
                </label>
              </div>

              <label className="admin-campo admin-campo-full">
                Observação de regime hídrico / sazonalidade
                <textarea
                  name="regime_hidrico_observacao"
                  value={form.regime_hidrico_observacao}
                  onChange={atualizarCampo}
                  rows={3}
                  placeholder="Ex.: Na vazante, a viagem pode durar mais devido ao surgimento de bancos de areia."
                />
              </label>
            </div>
          </fieldset>

          <fieldset className="admin-card" disabled={enviando}>
            <legend>Horários e dias de operação</legend>

            <div className="admin-secao-header">
              <p className="admin-texto-sec">
                Informe os horários de saída e selecione os dias da semana (máscara de bits de 1 a 127).
              </p>
              <button
                type="button"
                className="admin-btn-secundario"
                onClick={adicionarHorario}
              >
                + Adicionar horário
              </button>
            </div>

            {form.horarios.length === 0 ? (
              <p className="admin-texto-sec">
                Nenhum horário cadastrado. Clique em &ldquo;+ Adicionar horário&rdquo; se este trecho possuir saídas regulares.
              </p>
            ) : (
              form.horarios.map((h, idx) => (
                <div key={idx} className="admin-subcard">
                  <div className="admin-subcard-header">
                    <span className="admin-subcard-titulo">Horário #{idx + 1}</span>
                    <button
                      type="button"
                      className="admin-btn-pequeno admin-btn-pequeno--desativar"
                      onClick={() => removerHorario(idx)}
                    >
                      Remover horário
                    </button>
                  </div>

                  <div className="admin-grid">
                    <label className="admin-campo">
                      Hora de partida (HH:MM) *
                      <input
                        type="time"
                        value={h.hora_partida}
                        onChange={(e) => atualizarHorario(idx, 'hora_partida', e.target.value)}
                        required
                      />
                    </label>

                    <label className="admin-campo">
                      Hora de chegada estimada (HH:MM)
                      <input
                        type="time"
                        value={h.hora_chegada_estimada}
                        onChange={(e) => atualizarHorario(idx, 'hora_chegada_estimada', e.target.value)}
                      />
                    </label>

                    <label className="admin-campo admin-campo-full">
                      Descrição da frequência
                      <input
                        value={h.frequencia_descricao}
                        onChange={(e) => atualizarHorario(idx, 'frequencia_descricao', e.target.value)}
                        placeholder="Ex.: Quartas e Sextas-feiras (se vazio, será preenchido pela seleção abaixo)"
                      />
                    </label>
                  </div>

                  <div className="admin-dias-bloco">
                    <div className="admin-dias-topo">
                      <span>
                        Dias da semana (<code>dias_semana_mask</code> = <strong>{h.dias_semana_mask}</strong> • {descreverMask(h.dias_semana_mask)})
                      </span>
                      <div className="admin-atalhos-dias">
                        <button
                          type="button"
                          className="admin-btn-atalho"
                          onClick={() => definirMaskHorario(idx, 127)}
                        >
                          Diário (127)
                        </button>
                        <button
                          type="button"
                          className="admin-btn-atalho"
                          onClick={() => definirMaskHorario(idx, 31)}
                        >
                          Seg–Sex (31)
                        </button>
                        <button
                          type="button"
                          className="admin-btn-atalho"
                          onClick={() => definirMaskHorario(idx, 96)}
                        >
                          Sáb–Dom (96)
                        </button>
                      </div>
                    </div>

                    <div className="admin-dias-grid">
                      {DIAS_SEMANA_BITS.map((dia) => {
                        const marcado = diaEstaAtivoNaMask(h.dias_semana_mask, dia.bit);
                        return (
                          <label
                            key={dia.bit}
                            className={`admin-dia-chip ${marcado ? 'admin-dia-chip--ativo' : ''}`}
                            title={`${dia.nome} (bit ${dia.bit})`}
                          >
                            <input
                              type="checkbox"
                              checked={marcado}
                              onChange={() => alternarDiaHorario(idx, dia.bit)}
                            />
                            <span>{dia.sigla}</span>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                </div>
              ))
            )}
          </fieldset>

          <fieldset className="admin-card" disabled={enviando}>
            <legend>Acomodações e tarifas por classe</legend>

            <div className="admin-secao-header">
              <p className="admin-texto-sec">
                Adicione as acomodações oferecidas neste trecho (rede, camarote, assento, regime e valor).
              </p>
              <button
                type="button"
                className="admin-btn-secundario"
                onClick={adicionarAcomodacao}
              >
                + Adicionar acomodação
              </button>
            </div>

            {form.acomodacoes.length === 0 ? (
              <p className="admin-texto-sec">
                Nenhuma acomodação adicionada. Clique em &ldquo;+ Adicionar acomodação&rdquo; para incluir opções como Rede ou Camarote.
              </p>
            ) : (
              form.acomodacoes.map((ac, idx) => (
                <div key={idx} className="admin-subcard">
                  <div className="admin-subcard-header">
                    <span className="admin-subcard-titulo">Acomodação #{idx + 1}</span>
                    <button
                      type="button"
                      className="admin-btn-pequeno admin-btn-pequeno--desativar"
                      onClick={() => removerAcomodacao(idx)}
                    >
                      Remover acomodação
                    </button>
                  </div>

                  <div className="admin-grid">
                    <label className="admin-campo">
                      Tipo de acomodação *
                      <select
                        value={ac.tipo}
                        onChange={(e) => atualizarAcomodacao(idx, 'tipo', e.target.value)}
                      >
                        {TIPOS_ACOMODACAO.map(([valor, rotulo]) => (
                          <option key={valor} value={valor}>
                            {rotulo}
                          </option>
                        ))}
                      </select>
                    </label>

                    <label className="admin-campo">
                      Regime tarifário *
                      <select
                        value={ac.regime}
                        onChange={(e) => atualizarAcomodacao(idx, 'regime', e.target.value)}
                      >
                        {REGIMES_ACOMODACAO.map(([valor, rotulo]) => (
                          <option key={valor} value={valor}>
                            {rotulo}
                          </option>
                        ))}
                      </select>
                    </label>

                    <label className="admin-campo">
                      Valor total (R$) *
                      <input
                        type="number"
                        value={ac.valor_total_reais}
                        onChange={(e) => atualizarAcomodacao(idx, 'valor_total_reais', e.target.value)}
                        placeholder="Ex.: 350.00"
                        min={0}
                        step="0.01"
                        required
                      />
                    </label>

                    <label className="admin-campo">
                      Descrição
                      <input
                        value={ac.descricao}
                        onChange={(e) => atualizarAcomodacao(idx, 'descricao', e.target.value)}
                        placeholder="Ex.: Camarote climatizado com beliche"
                      />
                    </label>
                  </div>
                </div>
              ))
            )}
          </fieldset>

          <footer className="admin-acoes">
            {!modoEdicao && (
              <button
                type="button"
                className="admin-btn-secundario"
                onClick={limparFormulario}
                disabled={enviando}
              >
                Limpar formulário
              </button>
            )}
            <button
              type="button"
              className="admin-btn-neutro"
              onClick={() => navegar('#/admin/trechos')}
              disabled={enviando}
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="admin-btn-primario"
              disabled={enviando}
            >
              {enviando
                ? 'Salvando...'
                : modoEdicao
                  ? 'Salvar alterações'
                  : 'Cadastrar trecho'}
            </button>
          </footer>
        </form>
      )}
    </main>
  );
}
