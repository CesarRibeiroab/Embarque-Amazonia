import React, { useState, useEffect, Suspense } from 'react';
import App from './App.jsx';
import TelaDetalheRota from './components/TelaDetalheRota.jsx';
import LabEstados from './components/LabEstados.jsx';
import { rota1OpcaoC } from './fixtures/rota1_opcao_c.js';
import { resolverRotaHash } from './navegacao/rotas.js';
import { estaAutenticado, limparSessao } from './api/sessao.js';

// INTEGRAÇÃO AUTOMÁTICA: Qualquer tela adicionada nos caminhos abaixo é descoberta
// pelo Vite sem necessidade de editar este arquivo.
// (TelaDetalheRota.jsx é importada estaticamente acima para evitar chunk duplicado.)
const modulosTelas = import.meta.glob([
  './components/TelaFiltros.jsx',
  './components/TelaComparar.jsx',
  './components/TelaDetalheTrecho.jsx',
  './components/TelaMapaRota.jsx',
  './components/TelaRotasSalvas.jsx',
  './components/admin/Tela*.jsx',
]);

function carregarComponenteOpcional(caminho) {
  if (modulosTelas[caminho]) {
    return React.lazy(modulosTelas[caminho]);
  }
  return null;
}

const TelaFiltrosLazy = carregarComponenteOpcional('./components/TelaFiltros.jsx');
const TelaCompararLazy = carregarComponenteOpcional('./components/TelaComparar.jsx');
const TelaDetalheTrechoLazy = carregarComponenteOpcional('./components/TelaDetalheTrecho.jsx');
const TelaMapaRotaLazy = carregarComponenteOpcional('./components/TelaMapaRota.jsx');
const TelaRotasSalvasLazy = carregarComponenteOpcional('./components/TelaRotasSalvas.jsx');
const TelaLoginAdminLazy = carregarComponenteOpcional('./components/admin/TelaLoginAdmin.jsx');
const TelaPainelTrechosLazy = carregarComponenteOpcional('./components/admin/TelaPainelTrechos.jsx');
const TelaCadastroTrechoLazy = carregarComponenteOpcional('./components/admin/TelaCadastroTrecho.jsx');
const TelaCadastroOperadorLazy = carregarComponenteOpcional('./components/admin/TelaCadastroOperador.jsx');
const TelaCadastroLocalidadeLazy = carregarComponenteOpcional('./components/admin/TelaCadastroLocalidade.jsx');
const TelaConfirmacaoLazy = carregarComponenteOpcional('./components/admin/TelaConfirmacao.jsx');

function TelaNaoIntegrada({ telaCodigo, arquivoEsperado, descricao, onVoltar, acoesExtras }) {
  return (
    <main className="detalhe-rota-container" style={{ padding: 20 }} aria-label={telaCodigo}>
      <header className="detalhe-nav-header">
        <button
          type="button"
          className="btn-voltar"
          onClick={onVoltar || (() => { window.location.hash = '#/'; })}
        >
          ← Voltar
        </button>
      </header>
      <div className="detalhe-estado-box" style={{ marginTop: 24, textAlign: 'center' }}>
        <h2 style={{ margin: 0, fontSize: 18, color: 'var(--cor-texto)' }}>
          {telaCodigo} ainda não integrada
        </h2>
        {arquivoEsperado && (
          <p style={{ margin: '8px 0 0', fontSize: 12, color: 'var(--cor-texto-sec)' }}>
            Arquivo esperado: <code>{arquivoEsperado}</code>
          </p>
        )}
        <p style={{ margin: '8px 0 0', fontSize: 13, color: 'var(--cor-texto-sec)', lineHeight: 1.45 }}>
          {descricao || 'Este módulo do protótipo visual está planejado no escopo da equipe e será exibido automaticamente assim que o arquivo for adicionado ao repositório.'}
        </p>
        {acoesExtras}
      </div>
    </main>
  );
}

export default function Navegacao() {
  const [hash, setHash] = useState(() => window.location.hash || '#/');
  const [rotaAtual, setRotaAtual] = useState(null);
  const [dataViagemAtual, setDataViagemAtual] = useState('');
  const [rotaAtualLocal, setRotaAtualLocal] = useState(false);
  const [trechoAtual, setTrechoAtual] = useState(null);
  const [origemTrecho, setOrigemTrecho] = useState(null);
  const [selecionadasParaComparar, setSelecionadasParaComparar] = useState([]);
  const [filtrosAplicados, setFiltrosAplicados] = useState(null);
  const [estadoBusca, setEstadoBusca] = useState({
    origem: 'Belém',
    destino: 'Manaus',
    dataViagem: '2026-11-20',
    criterio: 'menor_tempo',
    resultado: null,
  });

  useEffect(() => {
    function onHashChange() {
      const proximoHash = window.location.hash || '#/';
      setHash(proximoHash);
      setOrigemTrecho((abertura) => abertura?.destino === proximoHash ? abertura : null);
    }
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const navegar = (destinoHash) => {
    window.location.hash = destinoHash;
  };

  const rotaResolvida = resolverRotaHash(hash);
  const { parametros } = rotaResolvida;

  // Guarda de administração e saída
  useEffect(() => {
    if (rotaResolvida.nome === 'admin_sair') {
      limparSessao();
      window.location.hash = '#/admin/login';
      return;
    }
    if (rotaResolvida.requerAdmin && !estaAutenticado()) {
      const retorno = encodeURIComponent(hash || '#/admin/trechos');
      window.location.hash = `#/admin/login?retorno=${retorno}`;
    }
  }, [hash, rotaResolvida.nome, rotaResolvida.requerAdmin]);

  const handleAbrirRota = (rota, dataViagem) => {
    const data = dataViagem || rota.data_viagem || '';
    setRotaAtual(rota);
    setDataViagemAtual(data);
    setRotaAtualLocal(false);
    const dataParam = data ? `?data=${encodeURIComponent(data)}` : '';
    navegar(`#/rota/${encodeURIComponent(rota.id)}${dataParam}`);
  };

  const handleAbrirMapa = (rota, data) => {
    const modoSalvo = parametros.salva === '1';
    setRotaAtual(rota);
    setDataViagemAtual(data || '');
    setRotaAtualLocal(modoSalvo);
    const query = new URLSearchParams({ rota: rota.id });
    if (data) query.set('data', data);
    if (modoSalvo) query.set('salva', '1');
    navegar(`#/mapa?${query}`);
  };

  const handleAbrirTrecho = (trecho, rota) => {
    setTrechoAtual(trecho);
    setRotaAtual(rota || null);
    setDataViagemAtual(rota?.data_viagem || parametros.data || estadoBusca.dataViagem || '');
    setRotaAtualLocal(Boolean(rota?._origemExemplo) || parametros.salva === '1');
    const destino = `#/trecho/${encodeURIComponent(trecho.id)}`;
    setOrigemTrecho({ hash, destino });
    navegar(destino);
  };

  const handleVoltarParaBusca = () => navegar('#/');

  const handleVoltarParaRota = () => {
    if (origemTrecho?.destino === hash) {
      navegar(origemTrecho.hash);
    } else if (rotaAtual) {
      const dataParam = dataViagemAtual ? `?data=${encodeURIComponent(dataViagemAtual)}` : '';
      navegar(`#/rota/${encodeURIComponent(rotaAtual.id)}${dataParam}`);
    } else {
      navegar('#/');
    }
  };

  const handleIniciarComparacao = (rotas) => {
    setSelecionadasParaComparar(rotas || []);
    navegar('#/comparar');
  };

  if (rotaResolvida.nome === 'admin_sair') {
    return <div className="detalhe-estado-box">Encerrando sessão...</div>;
  }

  if (rotaResolvida.requerAdmin && !estaAutenticado()) {
    return <div className="detalhe-estado-box">Redirecionando para o login administrativo...</div>;
  }

  if (rotaResolvida.nome === 'lab_p06') {
    return (
      <TelaDetalheRota
        rota={rota1OpcaoC}
        dataViagem="2026-11-20"
        onVoltar={handleVoltarParaBusca}
        onAbrirTrecho={handleAbrirTrecho}
      />
    );
  }

  if (rotaResolvida.nome === 'lab_estados') {
    return <LabEstados navegar={navegar} />;
  }

  if (rotaResolvida.nome === 'lab_a06') {
    if (TelaConfirmacaoLazy) {
      return (
        <Suspense fallback={<div className="detalhe-estado-box">Carregando laboratório A06...</div>}>
          <TelaConfirmacaoLazy navegar={navegar} parametros={rotaResolvida.parametros} modoLab />
        </Suspense>
      );
    }
    return <TelaNaoIntegrada telaCodigo="Tela A06 (Laboratório)" arquivoEsperado="web/src/components/admin/TelaConfirmacao.jsx" onVoltar={handleVoltarParaBusca} />;
  }

  if (rotaResolvida.nome === 'detalhe_rota') {
    const snapshot = parametros.salva !== '1' && !rotaAtualLocal && rotaAtual && rotaAtual.id === parametros.id &&
      (rotaAtual.data_viagem || dataViagemAtual || '') === (parametros.data || '') ? rotaAtual : null;
    return (
      <TelaDetalheRota
        key={hash}
        rota={snapshot}
        dataViagem={parametros.data}
        onVoltar={handleVoltarParaBusca}
        onAbrirTrecho={handleAbrirTrecho}
        onAbrirMapa={handleAbrirMapa}
        parametros={parametros}
      />
    );
  }

  if (rotaResolvida.nome === 'filtros') {
    if (TelaFiltrosLazy) {
      return (
        <Suspense fallback={<div className="detalhe-estado-box">Carregando filtros...</div>}>
          <TelaFiltrosLazy
            filtrosIniciais={filtrosAplicados || undefined}
            onVoltar={handleVoltarParaBusca}
            onAplicar={(filtros) => {
              setFiltrosAplicados(filtros);
              if (filtros?.criterio) {
                setEstadoBusca((prev) => ({ ...prev, criterio: filtros.criterio }));
              }
              handleVoltarParaBusca();
            }}
            navegar={navegar}
            parametros={rotaResolvida.parametros}
          />
        </Suspense>
      );
    }
    return <TelaNaoIntegrada telaCodigo="Tela P03 (Filtros e Preferências)" arquivoEsperado="web/src/components/TelaFiltros.jsx" onVoltar={handleVoltarParaBusca} />;
  }

  if (rotaResolvida.nome === 'comparar') {
    if (TelaCompararLazy) {
      return (
        <Suspense fallback={<div className="detalhe-estado-box">Carregando comparador...</div>}>
          <TelaCompararLazy
            opcoes={selecionadasParaComparar.length > 0 ? selecionadasParaComparar : (rotaAtual ? [rotaAtual] : [])}
            origem={rotaAtual?.origem_nome || 'Belém'}
            destino={rotaAtual?.destino_nome || 'Manaus'}
            onVoltar={handleVoltarParaBusca}
            onVerDetalhes={handleAbrirRota}
            navegar={navegar}
            parametros={rotaResolvida.parametros}
          />
        </Suspense>
      );
    }
    return <TelaNaoIntegrada telaCodigo="Tela P05 (Comparador de Rotas)" arquivoEsperado="web/src/components/TelaComparar.jsx" onVoltar={handleVoltarParaBusca} />;
  }

  if (rotaResolvida.nome === 'detalhe_trecho') {
    if (TelaDetalheTrechoLazy) {
      return (
        <Suspense fallback={<div className="detalhe-estado-box">Carregando trecho...</div>}>
          <TelaDetalheTrechoLazy
            trecho={trechoAtual}
            rota={rotaAtual}
            dataViagem={dataViagemAtual}
            onVoltar={handleVoltarParaRota}
            navegar={navegar}
            parametros={rotaResolvida.parametros}
          />
        </Suspense>
      );
    }
    return <TelaNaoIntegrada telaCodigo="Tela P07 (Detalhe do Trecho)" arquivoEsperado="web/src/components/TelaDetalheTrecho.jsx" onVoltar={handleVoltarParaRota} />;
  }

  if (rotaResolvida.nome === 'mapa') {
    if (TelaMapaRotaLazy) {
      return (
        <Suspense fallback={<p className="detalhe-estado-box" role="status">Carregando mapa…</p>}>
          <TelaMapaRotaLazy
            key={hash}
            rota={rotaAtualLocal ? null : rotaAtual}
            dataViagem={dataViagemAtual}
            parametros={parametros}
          />
        </Suspense>
      );
    }
    return <TelaNaoIntegrada telaCodigo="Tela P08 (Mapa da Rota)" arquivoEsperado="web/src/components/TelaMapaRota.jsx" onVoltar={handleVoltarParaRota} />;
  }

  if (rotaResolvida.nome === 'salvas') {
    if (TelaRotasSalvasLazy) {
      return (
        <Suspense fallback={<p className="detalhe-estado-box" role="status">Carregando rotas salvas…</p>}>
          <TelaRotasSalvasLazy />
        </Suspense>
      );
    }
    return <TelaNaoIntegrada telaCodigo="Tela P09 (Rotas Salvas Offline)" arquivoEsperado="web/src/components/TelaRotasSalvas.jsx" onVoltar={handleVoltarParaBusca} />;
  }

  if (rotaResolvida.nome === 'admin_login') {
    if (TelaLoginAdminLazy) {
      return (
        <Suspense fallback={<div className="detalhe-estado-box">Carregando login administrativo...</div>}>
          <TelaLoginAdminLazy navegar={navegar} parametros={rotaResolvida.parametros} />
        </Suspense>
      );
    }
    return <TelaNaoIntegrada telaCodigo="Tela A01 (Login Administrativo)" arquivoEsperado="web/src/components/admin/TelaLoginAdmin.jsx" onVoltar={handleVoltarParaBusca} />;
  }

  if (rotaResolvida.nome === 'admin_trechos') {
    if (TelaPainelTrechosLazy) {
      return (
        <Suspense fallback={<div className="detalhe-estado-box">Carregando painel de trechos...</div>}>
          <TelaPainelTrechosLazy navegar={navegar} parametros={rotaResolvida.parametros} />
        </Suspense>
      );
    }
    return (
      <TelaNaoIntegrada
        telaCodigo="Tela A02 (Painel Geral de Trechos)"
        arquivoEsperado="web/src/components/admin/TelaPainelTrechos.jsx"
        descricao="Aguardando integração da parte do integrante responsável (Fernando). Enquanto isso, acesse diretamente os módulos administrativos já disponíveis abaixo:"
        onVoltar={handleVoltarParaBusca}
        acoesExtras={(
          <div style={{ marginTop: 16, display: 'flex', flexWrap: 'wrap', gap: 8, justifyContent: 'center' }}>
            <a className="btn-voltar" href="#/admin/operadores">Cadastrar Operador (A04)</a>
            <a className="btn-voltar" href="#/admin/localidades">Cadastrar Localidade (A05)</a>
            <a className="btn-voltar" href="#/lab/a06">Exemplo Confirmação (A06)</a>
            <a className="btn-voltar" href="#/admin/sair">Sair do painel</a>
          </div>
        )}
      />
    );
  }

  if (rotaResolvida.nome === 'admin_trecho_form') {
    if (TelaCadastroTrechoLazy) {
      return (
        <Suspense fallback={<div className="detalhe-estado-box">Carregando formulário de trecho...</div>}>
          <TelaCadastroTrechoLazy navegar={navegar} parametros={rotaResolvida.parametros} />
        </Suspense>
      );
    }
    return (
      <TelaNaoIntegrada
        telaCodigo="Tela A03 (Cadastro/Edição de Trecho)"
        arquivoEsperado="web/src/components/admin/TelaCadastroTrecho.jsx"
        descricao="Aguardando integração da parte do integrante responsável (Fernando). Os endpoints da API já estão disponíveis e o módulo será ativado automaticamente após o merge."
        onVoltar={() => navegar('#/admin/trechos')}
        acoesExtras={(
          <div style={{ marginTop: 16, display: 'flex', flexWrap: 'wrap', gap: 8, justifyContent: 'center' }}>
            <a className="btn-voltar" href="#/admin/operadores">Cadastrar Operador (A04)</a>
            <a className="btn-voltar" href="#/admin/localidades">Cadastrar Localidade (A05)</a>
          </div>
        )}
      />
    );
  }

  if (rotaResolvida.nome === 'admin_operadores') {
    if (TelaCadastroOperadorLazy) {
      return (
        <Suspense fallback={<div className="detalhe-estado-box">Carregando cadastro de operador...</div>}>
          <TelaCadastroOperadorLazy navegar={navegar} parametros={rotaResolvida.parametros} />
        </Suspense>
      );
    }
    return <TelaNaoIntegrada telaCodigo="Tela A04 (Cadastro de Operador)" arquivoEsperado="web/src/components/admin/TelaCadastroOperador.jsx" onVoltar={() => navegar('#/admin/trechos')} />;
  }

  if (rotaResolvida.nome === 'admin_localidades') {
    if (TelaCadastroLocalidadeLazy) {
      return (
        <Suspense fallback={<div className="detalhe-estado-box">Carregando cadastro de localidade...</div>}>
          <TelaCadastroLocalidadeLazy navegar={navegar} parametros={rotaResolvida.parametros} />
        </Suspense>
      );
    }
    return <TelaNaoIntegrada telaCodigo="Tela A05 (Cadastro de Localidade)" arquivoEsperado="web/src/components/admin/TelaCadastroLocalidade.jsx" onVoltar={() => navegar('#/admin/trechos')} />;
  }

  if (rotaResolvida.nome === 'admin_confirmacao') {
    if (TelaConfirmacaoLazy) {
      return (
        <Suspense fallback={<div className="detalhe-estado-box">Carregando confirmação...</div>}>
          <TelaConfirmacaoLazy navegar={navegar} parametros={rotaResolvida.parametros} />
        </Suspense>
      );
    }
    return <TelaNaoIntegrada telaCodigo="Tela A06 (Confirmação e Auditoria)" arquivoEsperado="web/src/components/admin/TelaConfirmacao.jsx" onVoltar={() => navegar('#/admin/trechos')} />;
  }

  return (
    <App
      onAbrirRota={handleAbrirRota}
      onComparar={handleIniciarComparacao}
      onAbrirTrecho={handleAbrirTrecho}
      filtrosExternos={filtrosAplicados}
      buscaSalva={estadoBusca}
      onAtualizarBusca={setEstadoBusca}
      navegar={navegar}
    />
  );
}
