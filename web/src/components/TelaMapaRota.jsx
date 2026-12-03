import React, { useEffect, useState } from 'react';
import { carregarItinerario } from '../api/rotas.js';
import { formatarData } from '../utils/format.js';
import { montarMapaRota } from '../utils/mapaRota.js';
import { obterRotaSalva } from '../utils/offlineDb.js';
import './TelaDetalheRota.css';

function MapaItinerario({ trechos }) {
  const { pontos, segmentos, semCoordenadas } = montarMapaRota(trechos);
  const porChave = new Map(pontos.map((ponto) => [ponto.chave, ponto]));
  const legenda = new Map(segmentos.map(({ modalNome, cor }) => [`${modalNome}/${cor}`, { modalNome, cor }]));

  return (
    <>
      <figure className="detalhe-card-resumo mapa-figura">
        {pontos.some(({ x }) => x !== null) ? (
          <svg viewBox="0 0 360 220" width="360" height="220" className="mapa-svg" aria-hidden="true">
            <g fill="currentColor" textAnchor="middle">
              <text x="8" y="20" fontSize="12">N</text>
              <path d="M8 25l-4 7h3v10h2V32h3z" />
            </g>
            {segmentos.map(({ origem, destino, cor }, idx) => {
              const a = porChave.get(origem);
              const b = porChave.get(destino);
              return <line key={idx} x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={cor} strokeWidth="4" />;
            })}
            {pontos.map(({ chave, x, y }, idx) => x !== null && (
              <g key={chave} transform={`translate(${x} ${y})`}>
                <circle r="11" fill="var(--cor-primaria)" stroke="white" strokeWidth="2" />
                <text fill="white" textAnchor="middle" dy=".35em" fontSize="13" fontWeight="700">{idx + 1}</text>
              </g>
            ))}
          </svg>
        ) : <p>Coordenadas não cadastradas</p>}
        {legenda.size > 0 && (
          <ul className="mapa-legenda" aria-label="Legenda dos segmentos">
            {[...legenda].map(([chave, { modalNome, cor }]) => (
              <li key={chave}><span aria-hidden="true" style={{ backgroundColor: cor }} />{modalNome}</li>
            ))}
          </ul>
        )}
        <figcaption>Linhas indicam conexões entre localidades, não o caminho percorrido.</figcaption>
      </figure>
      <section className="detalhe-card-resumo" aria-labelledby="mapa-paradas">
        <h2 id="mapa-paradas" className="timeline-titulo">Paradas do itinerário</h2>
        <ol className="mapa-lista">
          {pontos.map(({ chave, nome, papel, x }) => (
            <li key={chave}>
              <strong>{nome}</strong> · {papel}
              {semCoordenadas && x === null && <small className="mapa-aviso">Coordenadas não cadastradas</small>}
            </li>
          ))}
        </ol>
        <h2 className="timeline-titulo">Trechos e modais</h2>
        <ol className="mapa-lista">
          {trechos.map((trecho, idx) => (
            <li key={idx}>
              {trecho.origem_nome} a {trecho.destino_nome}: {trecho.modal_nome || 'Modal não informado'}
            </li>
          ))}
        </ol>
      </section>
    </>
  );
}

export default function TelaMapaRota({ rota, dataViagem, parametros }) {
  const { rota: id, data, salva } = parametros;
  const modoSalvo = salva === '1';
  const snapshot = !modoSalvo && id && rota?.id === id &&
    (rota.data_viagem || dataViagem || '') === (data || '') ? rota : null;
  const [leitura, setLeitura] = useState(null);

  useEffect(() => {
    if (snapshot || !id) return;
    let ativo = true;
    const pedido = modoSalvo ? obterRotaSalva(id) : carregarItinerario(id, data);
    pedido.then(
      (dados) => { if (ativo) setLeitura({ rota: dados }); },
      () => { if (ativo) setLeitura({}); },
    );
    return () => { ativo = false; };
  }, [snapshot, id, data, modoSalvo]);

  const dadosRota = snapshot || leitura?.rota;
  const dataExibicao = modoSalvo ? dadosRota?.data_viagem : dadosRota?.data_viagem || data;
  const query = new URLSearchParams();
  if (data) query.set('data', data);
  if (modoSalvo) query.set('salva', '1');
  const retorno = id ? `#/rota/${encodeURIComponent(id)}${query.size ? `?${query}` : ''}` : '#/';

  return (
    <main className="detalhe-rota-container">
      <header className="detalhe-nav-header">
        <a className="btn-voltar detalhe-acao" href={retorno}>{id ? 'Voltar ao itinerário' : 'Buscar rotas'}</a>
      </header>
      <h1 className="resumo-rota-titulo">Mapa da rota</h1>
      {!id ? <p className="detalhe-estado-box">Selecione uma rota para ver o mapa.</p> :
        !dadosRota ? (
          leitura ? <p className="detalhe-estado-box detalhe-estado-erro" role="alert">Não foi possível carregar a rota para exibir o mapa.</p> :
            <p className="detalhe-estado-box" role="status">Carregando mapa…</p>
        ) : (
          <>
            <div className="mapa-resumo">
              <strong>{dadosRota.origem_nome} para {dadosRota.destino_nome}</strong>
              {dataExibicao && <time dateTime={dataExibicao}>{formatarData(dataExibicao)}</time>}
            </div>
            {dadosRota.trechos?.length ? <MapaItinerario trechos={dadosRota.trechos} /> :
              <p className="detalhe-estado-box">Nenhum trecho disponível para este itinerário.</p>}
          </>
        )}
    </main>
  );
}
