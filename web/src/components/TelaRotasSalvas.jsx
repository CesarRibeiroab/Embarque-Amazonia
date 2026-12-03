import React, { useEffect, useState } from 'react';
import { listarRotasSalvas } from '../utils/offlineDb.js';
import { formatarData } from '../utils/format.js';
import './TelaDetalheRota.css';

export default function TelaRotasSalvas() {
  const [rotas, setRotas] = useState(null);
  const [erro, setErro] = useState(false);

  useEffect(() => {
    let ativo = true;
    listarRotasSalvas().then(
      (lista) => { if (ativo) setRotas(lista); },
      () => { if (ativo) setErro(true); },
    );
    return () => { ativo = false; };
  }, []);

  return (
    <main className="detalhe-rota-container">
      <header className="detalhe-nav-header">
        <a className="btn-voltar detalhe-acao" href="#/">Buscar rotas</a>
      </header>
      <h1 className="resumo-rota-titulo">Rotas salvas</h1>
      {erro || !rotas?.length ? (
        <p className={`detalhe-estado-box${erro ? ' detalhe-estado-erro' : ''}`} role={erro ? 'alert' : 'status'}>
          {erro ? 'Não foi possível ler as rotas salvas neste navegador.' :
            rotas ? 'Nenhuma rota salva. Abra os detalhes de uma rota para salvá-la.' : 'Carregando rotas salvas…'}
        </p>
      ) : (
        <ul className="timeline-lista">
          {rotas.map((rota) => (
            <li className="detalhe-card-resumo" key={rota.id}>
              <strong>{rota.origem_nome} para {rota.destino_nome}</strong>
              {rota.data_viagem && <time dateTime={rota.data_viagem}>{formatarData(rota.data_viagem)}</time>}
              <div className="detalhe-acoes">
                <a className="btn-voltar detalhe-acao" href={`#/rota/${encodeURIComponent(rota.id)}?salva=1`}>
                  Abrir itinerário
                </a>
              </div>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
