import React, { useState, useEffect, useRef } from 'react';
import './TelaDetalheRota.css';
import {
  formatarMoeda,
  formatarDuracao,
  formatarData,
  formatarRecencia,
  formatarConexoes,
  corCategoriaModal,
  estiloSelo,
} from '../utils/format.js';
import { formatarHorarioComDia, montarLinhaDoTempo } from '../utils/timeline.js';
import { carregarItinerario } from '../api/rotas.js';
import { obterRotaSalva, salvarRotaOffline } from '../utils/offlineDb.js';

export default function TelaDetalheRota({
  rota,
  dataViagem,
  onVoltar,
  onAbrirTrecho,
  onAbrirMapa,
  parametros,
}) {
  const id = parametros?.id;
  const modoSalvo = parametros?.salva === '1';
  const [leitura, setLeitura] = useState(null);
  const [gravacao, setGravacao] = useState(null);
  const pedidoRota = useRef(null);
  const montado = useRef(false);
  const dadosRota = leitura?.rota || rota;
  const dataExibicao = modoSalvo ? dadosRota?.data_viagem : dadosRota?.data_viagem || dataViagem;

  // Formata chegada prevista ISO (YYYY-MM-DDTHH:MM -> DD/MM/AAAA às HH:MM)
  function formatarChegadaPrevista(isoStr, chegadaHora, offset) {
    if (isoStr && typeof isoStr === 'string' && isoStr.includes('T')) {
      const [dataPart, horaPart] = isoStr.split('T');
      return `Chegada prevista: ${formatarData(dataPart)} às ${horaPart.slice(0, 5)}`;
    }
    if (chegadaHora) {
      return `Chegada prevista: ${formatarHorarioComDia(chegadaHora, offset)}`;
    }
    return null;
  }

  // Cor do modal respeitando categoria oficial ou inferência
  function obterCorModal(trecho) {
    if (trecho.modal_categoria === 'aereo') return '#6A4C93';
    if (trecho.modal_categoria === 'rodoviario') return '#D9822B';
    if (trecho.modal_categoria === 'fluvial') return '#1F6FB2';
    return corCategoriaModal(trecho.modal_nome);
  }

  useEffect(() => {
    montado.current = true;
    return () => { montado.current = false; };
  }, []);

  useEffect(() => {
    if (!id) return;
    const completar = !modoSalvo && Boolean(rota);
    if (completar && rota.trechos?.some((trecho) => trecho.hora_partida)) return;

    let ativo = true;
    const pedido = (pedidoRota.current ??= modoSalvo ? obterRotaSalva(id) : carregarItinerario(id, dataViagem));
    pedido.then(
      (dados) => {
        if (!ativo) return;
        if (!completar || (dados.id === id && dados.trechos?.length)) setLeitura({ rota: dados });
      },
      (falha) => {
        if (ativo && !completar) {
          setLeitura({ erro: modoSalvo ? 'Não foi possível ler esta rota neste navegador.' : falha.message });
        }
      },
    );
    return () => { ativo = false; };
  }, [id, modoSalvo, rota, dataViagem]);

  async function handleSalvar() {
    setGravacao('gravando');
    try {
      const rotaParaSalvar = dadosRota.data_viagem || !dataExibicao
        ? dadosRota : { ...dadosRota, data_viagem: dataExibicao };
      await salvarRotaOffline(rotaParaSalvar);
      if (montado.current) setGravacao('salva');
    } catch {
      if (montado.current) setGravacao('erro');
    }
  }

  const handleVoltar = () => {
    if (onVoltar) {
      onVoltar();
    } else {
      window.location.hash = '#/';
    }
  };

  const retorno = modoSalvo
    ? <a className="btn-voltar detalhe-acao" href="#/salvas">Rotas salvas</a>
    : <button type="button" className={parametros ? 'btn-voltar detalhe-acao' : 'btn-voltar'} onClick={handleVoltar}>← Resultados</button>;

  if (!dadosRota) {
    const carregando = id && leitura === null;
    const erro = leitura?.erro || (modoSalvo
      ? 'Rota salva não encontrada. Volte às rotas salvas.'
      : 'Nenhuma rota foi selecionada para exibição.');
    return (
      <main className="detalhe-rota-container" aria-label="Detalhes da rota">
        <header className="detalhe-nav-header">{retorno}</header>
        <div className="detalhe-estado-box">
          {carregando
            ? <p className="detalhe-estado-texto" role="status">Carregando detalhes da rota...</p>
            : <p className="detalhe-estado-erro" role="alert">{erro}</p>}
        </div>
      </main>
    );
  }

  const itensLinhaDoTempo = montarLinhaDoTempo(dadosRota);
  const textoChegada = formatarChegadaPrevista(
    dadosRota.chegada_estimada_iso,
    dadosRota.chegada_estimada,
    dadosRota.chegada_dia_offset
  );

  return (
    <main className="detalhe-rota-container" aria-label="Detalhes da rota">
      {/* Barra de Navegação */}
      <header className="detalhe-nav-header">
        {retorno}
        {modoSalvo && <span>Cópia salva neste navegador</span>}
        {dadosRota._origemExemplo && (
          <span className="badge-exemplo-local" title="Dados carregados de fixture local">
            Exemplo local, sem API
          </span>
        )}
      </header>

      {/* Card Resumo do Cabeçalho */}
      <section className="detalhe-card-resumo" aria-label="Resumo da rota">
        <div className="resumo-titulo-bloco">
          <h1 className="resumo-rota-titulo">
            {dadosRota.origem_nome} → {dadosRota.destino_nome}
          </h1>
          <span className="resumo-preco">{formatarMoeda(dadosRota.preco_total)}</span>
        </div>

        <div className="resumo-metadados">
          {dataExibicao && (
            <span className="resumo-meta-item">
              📅 {formatarData(dataExibicao)}
            </span>
          )}
          <span className="resumo-meta-item">
            ⏱️ {formatarDuracao(dadosRota.duracao_total_minutos)}
          </span>
          <span className="resumo-meta-item">
            🔄 {dadosRota.numero_trechos} {dadosRota.numero_trechos === 1 ? 'trecho' : 'trechos'} · {formatarConexoes(dadosRota.numero_conexoes)}
          </span>
          <span className="resumo-meta-item">
            🕒 {formatarRecencia(dadosRota.dias_desde_atualizacao)}
          </span>
        </div>

        {textoChegada && (
          <div className="resumo-chegada-prevista">
            <strong>{textoChegada}</strong>
          </div>
        )}

        {Array.isArray(dadosRota.selo) && dadosRota.selo.length > 0 && (
          <div className="resumo-selos-container">
            {dadosRota.selo.map((s) => (
              <span key={s} className="selo-badge" style={estiloSelo(s)}>
                {s}
              </span>
            ))}
          </div>
        )}
      </section>

      {parametros && (
        <div className="detalhe-acoes detalhe-acoes-itinerario">
          {!modoSalvo && (
            <button type="button" className="btn-voltar detalhe-acao" onClick={handleSalvar} disabled={gravacao === 'gravando'}>
              {gravacao === 'gravando' ? 'Salvando…' : 'Salvar para consulta offline'}
            </button>
          )}
          <button type="button" className="btn-voltar detalhe-acao" onClick={() => onAbrirMapa(dadosRota, dataExibicao)}>
            Ver no mapa
          </button>
        </div>
      )}
      {gravacao === 'salva' && (
        <div className="detalhe-acoes">
          <span role="status">Rota salva neste navegador.</span>
          <a className="btn-voltar detalhe-acao" href="#/salvas">Rotas salvas</a>
        </div>
      )}
      {gravacao === 'erro' && (
        <p className="detalhe-estado-erro" role="alert">Não foi possível salvar a rota neste navegador. Tente novamente.</p>
      )}

      {/* Linha do Tempo Vertical */}
      <section className="timeline-secao" aria-label="Linha do tempo intermodal">
        <h2 className="timeline-titulo">Itinerário e Conexões</h2>
        <ol className="timeline-lista">
          {itensLinhaDoTempo.map((item, idx) => {
            if (item.tipo === 'conexao') {
              return (
                <li key={`conexao-${idx}`} className="conexao-item-li">
                  <div className="conexao-card">
                    <div className="conexao-topo">
                      <span>
                        Conexão em {item.local}: {formatarDuracao(item.minutos)}
                      </span>
                      {item.conexaoCurta && (
                        <span className="badge-conexao-curta">Conexão curta</span>
                      )}
                    </div>
                    {item.horaChegada && item.horaPartidaProx && (
                      <span className="conexao-horarios">
                        ({item.horaChegada} → {item.horaPartidaProx})
                      </span>
                    )}
                  </div>
                </li>
              );
            }

            const tr = item.trecho;
            const horaPartidaFormatada = formatarHorarioComDia(tr.hora_partida, tr.partida_dia_offset);
            const horaChegadaFormatada = formatarHorarioComDia(tr.hora_chegada_estimada, tr.chegada_dia_offset);
            const temHorarios = horaPartidaFormatada !== 'Horário não informado';
            const obsSazonal = tr.regime_hidrico_observacao || tr.observacao_regime;

            return (
              <li key={`trecho-${tr.id || idx}`} className="trecho-item-li">
                <button
                  type="button"
                  className="trecho-btn-card"
                  onClick={() => onAbrirTrecho && onAbrirTrecho(tr, dadosRota)}
                  aria-label={`Ver detalhes do trecho ${tr.origem_nome} para ${tr.destino_nome} via ${tr.modal_nome}`}
                >
                  <div className="trecho-header-row">
                    <span
                      className="trecho-modal-tag"
                      style={{ backgroundColor: obterCorModal(tr) }}
                    >
                      {tr.modal_nome}
                    </span>
                    <span className="trecho-operador">{tr.operador_nome}</span>
                  </div>

                  <div className="trecho-trajeto-row">
                    <span className="trecho-trajeto-nome">
                      {tr.origem_nome} → {tr.destino_nome}
                    </span>
                    {(tr.terminal_origem_nome || tr.terminal_destino_nome) && (
                      <span className="trecho-terminais">
                        {tr.terminal_origem_nome || 'Origem'} → {tr.terminal_destino_nome || 'Destino'}
                      </span>
                    )}
                  </div>

                  <div className="trecho-horarios-row">
                    {temHorarios ? (
                      <span>
                        Sai {horaPartidaFormatada} · Chega {horaChegadaFormatada}
                      </span>
                    ) : (
                      <span>Horário não informado</span>
                    )}
                  </div>

                  <div className="trecho-valores-row">
                    <span>Duração: {formatarDuracao(tr.duracao_minutos)}</span>
                    <span className="trecho-tarifa">{formatarMoeda(tr.tarifa_reais)}</span>
                  </div>

                  {obsSazonal && (
                    <div className="trecho-observacao-sazonal">
                      ⚠️ {obsSazonal}
                    </div>
                  )}
                </button>
              </li>
            );
          })}
        </ol>
      </section>

      {/* Rodapé Informativo */}
      <footer className="detalhe-rodape">
        <p className="detalhe-rodape-aviso">
          Preços e horários são estimativas. Confirme com o operador.
        </p>
        <p className="detalhe-rodape-aviso">
          Dados de exemplo ilustrativos para validação acadêmica do sistema.
        </p>
      </footer>
    </main>
  );
}
