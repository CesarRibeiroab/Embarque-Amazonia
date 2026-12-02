import React from 'react';
import './EstadoSistema.css';

const CONFIG_PADRAO = {
  carregando: {
    icone: '⏳',
    titulo: 'Calculando rotas…',
    mensagem: 'Consultando horários e conexões na malha regional.',
    role: 'status',
    ariaLive: 'polite',
  },
  vazio: {
    icone: '🧭',
    titulo: 'Nenhuma rota encontrada',
    mensagem: 'Não encontramos rota para esta busca. Tente outra data ou remova os filtros.',
    role: 'status',
    ariaLive: 'polite',
  },
  erro_rede: {
    icone: '📡',
    titulo: 'Sem conexão com o servidor',
    mensagem: 'Sem conexão com o servidor. Verifique a internet e tente de novo.',
    role: 'alert',
    ariaLive: 'assertive',
  },
  indisponivel: {
    icone: '🛠️',
    titulo: 'Serviço indisponível',
    mensagem: 'O servidor está indisponível no momento.',
    role: 'alert',
    ariaLive: 'assertive',
  },
  nao_autenticado: {
    icone: '🔒',
    titulo: 'Sessão expirada',
    mensagem: 'Sua sessão expirou. Entre novamente.',
    role: 'alert',
    ariaLive: 'assertive',
  },
  nao_encontrado: {
    icone: '🔎',
    titulo: 'Item não encontrado',
    mensagem: 'Não encontramos o que você procurou.',
    role: 'alert',
    ariaLive: 'assertive',
  },
};

export default function EstadoSistema({
  variante = 'vazio',
  titulo,
  mensagem,
  acaoPrincipal,
  acaoSecundaria,
}) {
  const cfg = CONFIG_PADRAO[variante] || CONFIG_PADRAO.vazio;
  const tituloExibir = titulo || cfg.titulo;
  const mensagemExibir = mensagem || cfg.mensagem;

  if (variante === 'carregando') {
    return (
      <section
        className="estado-sistema estado-sistema--carregando"
        role={cfg.role}
        aria-live={cfg.ariaLive}
        aria-busy="true"
      >
        <div className="estado-skeleton-card" aria-hidden="true">
          <div className="estado-skeleton-linha estado-skeleton-linha--curta" />
          <div className="estado-skeleton-linha estado-skeleton-linha--media" />
          <div className="estado-skeleton-linha estado-skeleton-linha--longa" />
        </div>
        <h3 className="estado-titulo">{tituloExibir}</h3>
        <p className="estado-mensagem">{mensagemExibir}</p>
      </section>
    );
  }

  return (
    <section
      className={`estado-sistema estado-sistema--${variante}`}
      role={cfg.role}
      aria-live={cfg.ariaLive}
    >
      <div className="estado-icone" aria-hidden="true">{cfg.icone}</div>
      <h3 className="estado-titulo">{tituloExibir}</h3>
      <p className="estado-mensagem">{mensagemExibir}</p>
      {(acaoPrincipal || acaoSecundaria) && (
        <div className="estado-acoes">
          {acaoPrincipal && (
            <button type="button" className="estado-btn-primario" onClick={acaoPrincipal.onClick}>
              {acaoPrincipal.rotulo}
            </button>
          )}
          {acaoSecundaria && (
            <button type="button" className="estado-btn-secundario" onClick={acaoSecundaria.onClick}>
              {acaoSecundaria.rotulo}
            </button>
          )}
        </div>
      )}
    </section>
  );
}
