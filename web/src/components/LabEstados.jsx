import React from 'react';
import EstadoSistema from './EstadoSistema.jsx';

export default function LabEstados({ navegar }) {
  const irInicio = () => {
    if (navegar) navegar('#/');
    else window.location.hash = '#/';
  };

  return (
    <main className="app-container" aria-label="Galeria de Estados do Sistema (P10)">
      <header className="app-header">
        <button type="button" className="btn-voltar" onClick={irInicio}>
          ← Voltar à busca
        </button>
        <h1 className="app-title" style={{ marginTop: 8 }}>Estados do Sistema (P10)</h1>
        <p className="app-subtitle">Galeria das 6 variantes padronizadas de estado e erro</p>
      </header>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <EstadoSistema variante="carregando" />
        <EstadoSistema
          variante="vazio"
          acaoPrincipal={{ rotulo: 'Limpar filtros', onClick: irInicio }}
        />
        <EstadoSistema
          variante="erro_rede"
          acaoPrincipal={{ rotulo: 'Tentar novamente', onClick: () => {} }}
        />
        <EstadoSistema
          variante="indisponivel"
          acaoPrincipal={{ rotulo: 'Recarregar', onClick: () => {} }}
        />
        <EstadoSistema
          variante="nao_autenticado"
          acaoPrincipal={{ rotulo: 'Fazer login', onClick: () => navegar && navegar('#/admin/login') }}
        />
        <EstadoSistema
          variante="nao_encontrado"
          acaoPrincipal={{ rotulo: 'Ir para início', onClick: irInicio }}
        />
      </div>
    </main>
  );
}
