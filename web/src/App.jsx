import React, { useEffect, useState } from 'react';
import {
  corCategoriaModal,
  estiloSelo,
  formatarConexoes,
  formatarData,
  formatarDuracao,
  formatarMoeda,
  formatarRecencia,
} from './utils/format';
import useComparacao from './hooks/useComparacao';
import BarraComparacao from './components/BarraComparacao';
import EstadoSistema from './components/EstadoSistema';
import { variantePorErro } from './api/estados';
import { codigosModaisParaQuery, filtrarRotas } from './utils/filtros';

const API_BASE = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000/api/v1';

export default function App({
  onAbrirRota,
  onComparar,
  onAbrirTrecho,
  filtrosExternos,
  buscaSalva,
  onAtualizarBusca,
}) {
  const [origem, setOrigem] = useState(buscaSalva?.origem ?? 'Belém');
  const [destino, setDestino] = useState(buscaSalva?.destino ?? 'Manaus');
  const [dataViagem, setDataViagem] = useState(buscaSalva?.dataViagem ?? '2026-11-20');
  const [criterio, setCriterio] = useState(filtrosExternos?.criterio || buscaSalva?.criterio || 'menor_tempo');
  const [sugestoesOrigem, setSugestoesOrigem] = useState([]);
  const [sugestoesDestino, setSugestoesDestino] = useState([]);
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState(null);
  const [resultado, setResultado] = useState(buscaSalva?.resultado ?? null);
  const [expandidas, setExpandidas] = useState({});

  const {
    selecionadas,
    alternarComparacao,
    estaSelecionada,
  } = useComparacao();

  useEffect(() => {
    if (filtrosExternos?.criterio) {
      setCriterio(filtrosExternos.criterio);
    }
  }, [filtrosExternos]);

  useEffect(() => {
    onAtualizarBusca?.({ origem, destino, dataViagem, criterio, resultado });
  }, [origem, destino, dataViagem, criterio, resultado, onAtualizarBusca]);

  const carregarSugestoes = async (termo, setter) => {
    try {
      const q = termo && termo.trim() ? `?busca=${encodeURIComponent(termo.trim())}` : '';
      const res = await fetch(`${API_BASE}/localidades${q}`);
      if (!res.ok) return;
      const lista = await res.json();
      if (Array.isArray(lista)) {
        setter(lista);
      }
    } catch {
      // Autocomplete silencioso quando a API está indisponível
    }
  };

  useEffect(() => {
    carregarSugestoes('', setSugestoesOrigem);
    carregarSugestoes('', setSugestoesDestino);
  }, []);

  const handleOrigemChange = (valor) => {
    setOrigem(valor);
    carregarSugestoes(valor, setSugestoesOrigem);
  };

  const handleDestinoChange = (valor) => {
    setDestino(valor);
    carregarSugestoes(valor, setSugestoesDestino);
  };

  const alternarTrechos = (rotaId) => {
    setExpandidas((prev) => ({ ...prev, [rotaId]: !prev[rotaId] }));
  };

  const buscarRotas = async (e) => {
    if (e && e.preventDefault) e.preventDefault();
    setCarregando(true);
    setErro(null);
    setExpandidas({});

    try {
      const params = new URLSearchParams({
        origem: origem.trim(),
        destino: destino.trim(),
        criterio,
      });
      if (dataViagem) {
        params.append('data', dataViagem);
      }
      const modaisQuery = codigosModaisParaQuery(filtrosExternos?.modais);
      if (modaisQuery) {
        params.append('modais', modaisQuery);
      }

      const res = await fetch(`${API_BASE}/rotas?${params.toString()}`);
      let data = null;
      try {
        data = await res.json();
      } catch {
        data = null;
      }

      if (!res.ok) {
        setErro({
          status: res.status,
          mensagem: data?.mensagem || 'Não foi possível consultar as rotas solicitadas.',
        });
        setResultado(null);
      } else {
        setResultado(data);
      }
    } catch {
      setErro({
        status: 0,
        mensagem: 'Não foi possível conectar à API. Verifique se o servidor FastAPI está em execução em localhost:8000.',
      });
      setResultado(null);
    } finally {
      setCarregando(false);
    }
  };

  // Filtragem no cliente por critérios de filtrosExternos (preço, modais e acomodação)
  const rotasFiltradas = filtrarRotas(resultado?.rotas || [], filtrosExternos);

  return (
    <main className="app-container">
      <header className="app-header">
        <h1 className="app-title">Embarque Amazônia</h1>
        <p className="app-subtitle">
          Busca multimodal de rotas na Amazônia Legal
        </p>
      </header>

      <div className="btn-demo-bar" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
        <button
          type="button"
          className="btn-demo-p07"
          onClick={() => { window.location.hash = '#/filtros'; }}
          title="Abrir Tela P03 de Critérios e Filtros Avançados"
          style={{ background: '#E8F5E9', borderColor: '#2E7D32', color: '#1B5E20' }}
        >
          ⚙️ Critérios e Filtros (P03)
        </button>

        <button
          type="button"
          className="btn-demo-p07"
          onClick={() => { window.location.hash = '#/trecho/4'; }}
          title="Abrir Tela P07 isolada com dados canônicos do Barco Santarém -> Manaus"
        >
          🔍 Ver Detalhe do Trecho P07 (Demo)
        </button>
      </div>

      <div className="detalhe-acoes">
        <a className="btn-voltar detalhe-acao" href="#/salvas">Rotas salvas</a>
        <a className="btn-voltar detalhe-acao" href="#/admin/login">Área Administrativa</a>
      </div>

      <div className="aviso-ilustrativo" role="note">
        Dados de exemplo ilustrativos. Preços e horários são estimativas.
      </div>

      <form onSubmit={buscarRotas} className="search-form">
        <div className="field-group">
          <label htmlFor="campo-origem" className="field-label">
            Origem
          </label>
          <input
            id="campo-origem"
            type="text"
            list="sugestoes-origem"
            className="field-input"
            value={origem}
            onChange={(e) => handleOrigemChange(e.target.value)}
            placeholder="Ex.: Belém"
            autoComplete="off"
            required
          />
          <datalist id="sugestoes-origem">
            {sugestoesOrigem.map((loc) => (
              <option key={loc.id} value={loc.nome} label={`${loc.nome} (${loc.uf})`} />
            ))}
          </datalist>
        </div>

        <div className="field-group">
          <label htmlFor="campo-destino" className="field-label">
            Destino
          </label>
          <input
            id="campo-destino"
            type="text"
            list="sugestoes-destino"
            className="field-input"
            value={destino}
            onChange={(e) => handleDestinoChange(e.target.value)}
            placeholder="Ex.: Manaus"
            autoComplete="off"
            required
          />
          <datalist id="sugestoes-destino">
            {sugestoesDestino.map((loc) => (
              <option key={loc.id} value={loc.nome} label={`${loc.nome} (${loc.uf})`} />
            ))}
          </datalist>
        </div>

        <div className="field-row">
          <div className="field-group">
            <label htmlFor="campo-data" className="field-label">
              Data
            </label>
            <input
              id="campo-data"
              type="date"
              className="field-input"
              value={dataViagem}
              onChange={(e) => setDataViagem(e.target.value)}
            />
          </div>

          <div className="field-group">
            <label htmlFor="campo-criterio" className="field-label">
              Critério
            </label>
            <select
              id="campo-criterio"
              className="field-input"
              value={criterio}
              onChange={(e) => setCriterio(e.target.value)}
            >
              <option value="menor_tempo">Menor tempo</option>
              <option value="menor_custo">Menor custo</option>
              <option value="mais_confiavel">Mais confiável</option>
            </select>
          </div>
        </div>

        <button type="submit" disabled={carregando} className="submit-btn">
          {carregando ? 'Buscando opções...' : 'Buscar rotas'}
        </button>
      </form>

      {carregando && (
        <EstadoSistema
          variante="carregando"
          mensagem="Consultando rotas multimodais disponíveis..."
        />
      )}

      {erro && (
        <EstadoSistema
          variante={typeof erro === 'object' ? variantePorErro(erro) : 'erro_rede'}
          mensagem={typeof erro === 'object' ? erro.mensagem : erro}
          acaoPrincipal={{
            rotulo: 'Tentar novamente',
            onClick: buscarRotas,
          }}
        />
      )}

      {!carregando && resultado && (
        <section aria-live="polite">
          <h2 className="results-title">
            {resultado.origem} → {resultado.destino} ({rotasFiltradas.length}{' '}
            {rotasFiltradas.length === 1 ? 'opção' : 'opções'})
          </h2>

          {rotasFiltradas.length === 0 ? (
            <EstadoSistema
              variante="vazio"
              mensagem="Nenhuma rota encontrada para este itinerário com os critérios selecionados."
            />
          ) : (
            <div className="cards-list">
              {rotasFiltradas.map((rota) => {
                const aberta = Boolean(expandidas[rota.id]);
                const duracaoExibida = formatarDuracao(rota.duracao_total_minutos);
                const recenciaExibida = formatarRecencia(rota.dias_desde_atualizacao);
                const dataIsoFormatada = formatarData(rota.data_atualizacao_iso);

                return (
                  <article key={rota.id} className="route-card">
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                      <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 13, cursor: 'pointer', fontWeight: 600, color: 'var(--cor-texto)' }}>
                        <input
                          type="checkbox"
                          checked={estaSelecionada(rota.id)}
                          disabled={selecionadas.length >= 3 && !estaSelecionada(rota.id)}
                          onChange={() => alternarComparacao(rota)}
                        />
                        Comparar
                      </label>
                    </div>

                    <div className="card-top">
                      <div className="modais-wrap">
                        {rota.modais.map((modalNome, idx) => (
                          <span
                            key={`${rota.id}-m-${idx}`}
                            className="modal-badge"
                            style={{ backgroundColor: corCategoriaModal(modalNome) }}
                          >
                            {modalNome}
                          </span>
                        ))}
                      </div>
                      <span className="card-price">
                        {formatarMoeda(rota.preco_total)}
                      </span>
                    </div>

                    <div className="card-meta">
                      <strong>{duracaoExibida}</strong> • {rota.numero_trechos}{' '}
                      {rota.numero_trechos === 1 ? 'trecho' : 'trechos'} •{' '}
                      {formatarConexoes(rota.numero_conexoes)}
                    </div>

                    {Array.isArray(rota.selo) && rota.selo.length > 0 && (
                      <div className="selos-wrap">
                        {rota.selo.map((s, idx) => (
                          <span
                            key={`${rota.id}-s-${idx}`}
                            className="selo-badge"
                            style={estiloSelo(s)}
                          >
                            {s}
                          </span>
                        ))}
                      </div>
                    )}

                    <div className="card-footer">
                      <span className="recency-text">
                        {recenciaExibida}
                        {dataIsoFormatada ? ` (${dataIsoFormatada})` : ''}
                      </span>

                      <div style={{ display: 'flex', gap: '6px' }}>
                        {onAbrirRota && (
                          <button
                            type="button"
                            className="toggle-btn"
                            style={{ backgroundColor: 'var(--cor-primaria)', color: '#FFFFFF', borderColor: 'var(--cor-primaria)' }}
                            onClick={() => onAbrirRota(rota, dataViagem)}
                          >
                            Ver detalhes da rota
                          </button>
                        )}
                        <button
                          type="button"
                          className="toggle-btn"
                          aria-expanded={aberta}
                          onClick={() => alternarTrechos(rota.id)}
                        >
                          {aberta
                            ? 'Ocultar trechos'
                            : `Ver trechos (${rota.trechos?.length ?? rota.numero_trechos})`}
                        </button>
                      </div>
                    </div>

                    {aberta && Array.isArray(rota.trechos) && (
                      <div className="trechos-list">
                        {rota.trechos.map((tr, idx) => (
                          <div
                            key={`${rota.id}-tr-${tr.id}-${idx}`}
                            className="trecho-item"
                            style={{ borderLeftColor: corCategoriaModal(tr.modal_nome) }}
                          >
                            <div className="trecho-header">
                              {idx + 1}. {tr.origem_nome} → {tr.destino_nome} ({tr.modal_nome})
                            </div>
                            <div className="trecho-detail">
                              <strong>Operador:</strong> {tr.operador_nome}
                            </div>
                            <div className="trecho-detail">
                              <strong>Terminais:</strong>{' '}
                              {tr.terminal_origem_nome || 'Não informado'} →{' '}
                              {tr.terminal_destino_nome || 'Não informado'}
                            </div>
                            <div className="trecho-detail">
                              <strong>Duração:</strong> {formatarDuracao(tr.duracao_minutos)} •{' '}
                              <strong>Tarifa:</strong> {formatarMoeda(tr.tarifa_reais)}
                              {tr.data_ultima_atualizacao
                                ? ` • Base: ${formatarData(tr.data_ultima_atualizacao)}`
                                : ''}
                            </div>
                            <div className="trecho-actions" style={{ marginTop: 8, display: 'flex', justifyContent: 'flex-end' }}>
                              <button
                                type="button"
                                className="btn-detalhe-trecho"
                                onClick={() => {
                                  if (onAbrirTrecho) {
                                    onAbrirTrecho(tr, rota);
                                  } else {
                                    window.location.hash = `#/trecho/${tr.id}`;
                                  }
                                }}
                                title="Abrir Tela P07 com os dados deste trecho"
                              >
                                🔍 Ver detalhes do trecho (P07)
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}

      {selecionadas.length > 0 && (
        <BarraComparacao
          selecionadas={selecionadas}
          onComparar={(rotas) => {
            if (onComparar) {
              onComparar(rotas);
            } else {
              window.location.hash = '#/comparar';
            }
          }}
        />
      )}
    </main>
  );
}
