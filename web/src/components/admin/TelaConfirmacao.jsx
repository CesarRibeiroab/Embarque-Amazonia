import React from 'react';
import { obterUltimoResultadoAdmin } from '../../api/admin.js';
import { montarResumoConfirmacao } from '../../api/confirmacaoResumo.js';
import resultadoFixture from '../../fixtures/admin/resultado_escrita.json';
import EstadoSistema from '../EstadoSistema.jsx';
import './TelaConfirmacao.css';

export default function TelaConfirmacao({ navegar, modoLab = false }) {
  const bruto = modoLab ? resultadoFixture : obterUltimoResultadoAdmin();
  const resumo = montarResumoConfirmacao(bruto);

  const irPara = (hash) => {
    if (navegar) {
      navegar(hash);
    } else {
      window.location.hash = hash;
    }
  };

  if (!resumo) {
    return (
      <main className="confirmacao-page" aria-label="Confirmação Administrativa (Tela A06)">
        <EstadoSistema
          variante="vazio"
          titulo="Nenhuma operação recente"
          mensagem="Cadastre ou atualize um trecho, operador ou localidade para visualizar o comprovante aqui."
          acaoPrincipal={{
            rotulo: 'Voltar ao painel',
            onClick: () => irPara('#/admin/trechos'),
          }}
        />
      </main>
    );
  }

  return (
    <main className="confirmacao-page" aria-label="Confirmação Administrativa (Tela A06)">
      <section className="confirmacao-card">
        {modoLab && (
          <div className="confirmacao-badge-lab">
            Exemplo local (sem escrita no banco)
          </div>
        )}

        <header className="confirmacao-header">
          <div className="confirmacao-icone-ok" aria-hidden="true">✓</div>
          <div>
            <h1 className="confirmacao-titulo">{resumo.titulo}</h1>
            {resumo.atualizadoEm && (
              <p className="confirmacao-horario">Registrado em {resumo.atualizadoEm}</p>
            )}
          </div>
        </header>

        <dl className="confirmacao-lista-dados">
          {resumo.linhas.map((linha) => (
            <div key={linha.rotulo} className="confirmacao-dado-item">
              <dt>{linha.rotulo}</dt>
              <dd>{linha.valor}</dd>
            </div>
          ))}
        </dl>

        <div
          className={`confirmacao-motor-status ${
            resumo.motorRecarregado ? 'confirmacao-motor-status--ok' : 'confirmacao-motor-status--aviso'
          }`}
          role="status"
        >
          <strong>
            {resumo.motorRecarregado
              ? 'Motor de rotas recarregado'
              : 'Recarga automática não confirmada'}
          </strong>
          {resumo.trechosAtivosNoMotor !== null && (
            <span> ({resumo.trechosAtivosNoMotor} trechos ativos em memória)</span>
          )}
        </div>

        <footer className="confirmacao-acoes">
          <button
            type="button"
            className="confirmacao-btn-primario"
            onClick={() => irPara('#/admin/trechos')}
          >
            Voltar ao painel
          </button>
          <button
            type="button"
            className="confirmacao-btn-secundario"
            onClick={() => irPara(resumo.rotaCadastrarOutro)}
          >
            {resumo.rotuloCadastrarOutro}
          </button>
        </footer>
      </section>
    </main>
  );
}
