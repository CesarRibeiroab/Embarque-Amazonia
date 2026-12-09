import React, { useState, useEffect, useCallback } from 'react';
import { chamar } from '../../api/cliente.js';
import { registrarResultadoAdmin } from '../../api/admin.js';
import { variantePorErro } from '../../api/estados.js';
import {
  formatarData,
  formatarDiasSemana,
  formatarDuracao,
  formatarHora,
  formatarMoeda,
  formatarRecencia,
} from '../../utils/format.js';
import EstadoSistema from '../EstadoSistema.jsx';
import {
  formatarRotuloSentido,
  montarCaminhoListagemTrechos,
} from './trechoHelpers.js';
import './AdminLayout.css';

export default function TelaPainelTrechos({
  navegar = (destino) => { window.location.hash = destino; },
}) {
  const [trechos, setTrechos] = useState([]);
  const [operadores, setOperadores] = useState([]);
  const [operadorFiltro, setOperadorFiltro] = useState('');
  const [statusFiltro, setStatusFiltro] = useState('');
  const [buscaDigitada, setBuscaDigitada] = useState('');
  const [buscaFiltro, setBuscaFiltro] = useState('');
  const [somenteDesatualizados, setSomenteDesatualizados] = useState(false);

  const [carregando, setCarregando] = useState(true);
  const [erroObj, setErroObj] = useState(null);
  const [erroAcao, setErroAcao] = useState('');
  const [avisoSucesso, setAvisoSucesso] = useState(null);
  const [processandoId, setProcessandoId] = useState(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      setBuscaFiltro(buscaDigitada);
    }, 250);
    return () => clearTimeout(timer);
  }, [buscaDigitada]);

  const redirecionarLogin = useCallback(() => {
    navegar(`#/admin/login?retorno=${encodeURIComponent('#/admin/trechos')}`);
  }, [navegar]);

  const carregarOperadores = useCallback(async () => {
    try {
      const listaOps = await chamar('GET', '/operadores', { autenticado: true });
      if (Array.isArray(listaOps)) {
        setOperadores(listaOps);
      }
    } catch (err) {
      if (err?.status === 401) {
        redirecionarLogin();
      }
    }
  }, [redirecionarLogin]);

  const carregarTrechos = useCallback(async ({ operadorId = operadorFiltro, ativo = statusFiltro, busca = buscaFiltro } = {}) => {
    setCarregando(true);
    setErroObj(null);
    try {
      const caminho = montarCaminhoListagemTrechos({ operadorId, ativo, busca });
      const dados = await chamar('GET', caminho, { autenticado: true });
      setTrechos(Array.isArray(dados) ? dados : []);
    } catch (err) {
      if (err?.status === 401) {
        redirecionarLogin();
        return;
      }
      setErroObj(err);
    } finally {
      setCarregando(false);
    }
  }, [operadorFiltro, statusFiltro, buscaFiltro, redirecionarLogin]);

  useEffect(() => {
    carregarOperadores();
  }, [carregarOperadores]);

  useEffect(() => {
    carregarTrechos({ operadorId: operadorFiltro, ativo: statusFiltro, busca: buscaFiltro });
  }, [operadorFiltro, statusFiltro, buscaFiltro, carregarTrechos]);

  const alternarAtivoTrecho = async (trecho) => {
    setErroAcao('');
    setAvisoSucesso(null);
    setProcessandoId(trecho.id);
    const novoAtivo = !trecho.ativo;
    try {
      const resposta = await chamar('PATCH', `/trechos/${trecho.id}`, {
        corpo: { ativo: novoAtivo },
        autenticado: true,
      });
      registrarResultadoAdmin('trecho', resposta);
      setAvisoSucesso({
        mensagem: `Trecho #${trecho.id} (${trecho.origem_nome} → ${trecho.destino_nome}) ${novoAtivo ? 'ativado' : 'desativado'} com sucesso.`,
        auditoria: resposta.auditoria || null,
      });
      await carregarTrechos({ operadorId: operadorFiltro, ativo: statusFiltro, busca: buscaFiltro });
    } catch (err) {
      if (err?.status === 401) {
        redirecionarLogin();
        return;
      }
      setErroAcao(err?.mensagem || 'Não foi possível alterar o status do trecho.');
    } finally {
      setProcessandoId(null);
    }
  };

  const limparFiltros = () => {
    setOperadorFiltro('');
    setStatusFiltro('');
    setBuscaDigitada('');
    setBuscaFiltro('');
    setSomenteDesatualizados(false);
  };

  const ehDesatualizado = (tr) => Boolean(tr.desatualizado) || Number(tr.dias_desde_atualizacao) > 30;
  const trechosExibidos = somenteDesatualizados ? trechos.filter(ehDesatualizado) : trechos;

  const totalAtivos = trechos.filter((tr) => tr.ativo).length;
  const totalInativos = trechos.length - totalAtivos;
  const totalDesatualizados = trechos.filter(ehDesatualizado).length;

  return (
    <main className="admin-layout" aria-label="Painel Geral de Gestão de Trechos (Tela A02)">
      <header className="admin-header">
        <div>
          <span className="admin-identificacao">
            Embarque Amazônia | Administração (A02)
          </span>
          <h1>Painel Geral de Gestão de Trechos</h1>
          <p>
            Gerencie os trechos da malha multimodal, acompanhe a recência dos dados e acesse os cadastros auxiliares.
          </p>
        </div>

        <nav className="admin-header-acoes" aria-label="Ações administrativas">
          <button
            type="button"
            className="admin-btn-primario"
            onClick={() => navegar('#/admin/trechos/novo')}
          >
            + Novo trecho (A03)
          </button>
          <button
            type="button"
            className="admin-btn-secundario"
            onClick={() => navegar('#/admin/operadores')}
          >
            Operadores (A04)
          </button>
          <button
            type="button"
            className="admin-btn-secundario"
            onClick={() => navegar('#/admin/localidades')}
          >
            Localidades (A05)
          </button>
          <button
            type="button"
            className="admin-btn-neutro"
            onClick={() => navegar('#/')}
          >
            Busca pública
          </button>
          <button
            type="button"
            className="admin-btn-neutro"
            onClick={() => navegar('#/admin/sair')}
          >
            Sair
          </button>
        </nav>
      </header>

      {erroAcao && (
        <div className="admin-alerta-erro" role="alert">
          {erroAcao}
        </div>
      )}

      {avisoSucesso && (
        <div className="admin-alerta-sucesso" role="status">
          <div>
            <strong>{avisoSucesso.mensagem}</strong>
            {avisoSucesso.auditoria && (
              <span>
                {' '}Motor recarregado ({avisoSucesso.auditoria.trechos_ativos_no_motor} trechos ativos).
              </span>
            )}
          </div>
          <button
            type="button"
            className="admin-btn-pequeno"
            onClick={() => navegar('#/admin/confirmacao')}
          >
            Ver comprovante (A06)
          </button>
        </div>
      )}

      <section className="admin-resumo-bar" aria-label="Resumo dos trechos">
        <span className="admin-resumo-pill">
          Total listado: <strong>{trechosExibidos.length}</strong>
        </span>
        <span className="admin-resumo-pill">
          Ativos: <strong>{totalAtivos}</strong>
        </span>
        <span className="admin-resumo-pill">
          Inativos: <strong>{totalInativos}</strong>
        </span>
        <span className={`admin-resumo-pill ${totalDesatualizados > 0 ? 'admin-resumo-pill--alerta' : ''}`}>
          Desatualizados (&gt; 30 dias): <strong>{totalDesatualizados}</strong>
        </span>
      </section>

      <section className="admin-card admin-filtros-bar" aria-label="Filtros de trechos">
        <div className="admin-filtros-grid">
          <label className="admin-campo">
            Filtrar por operador
            <select
              value={operadorFiltro}
              onChange={(e) => setOperadorFiltro(e.target.value)}
            >
              <option value="">Todos os operadores</option>
              {operadores.map((op) => (
                <option key={op.id} value={String(op.id)}>
                  {op.nome_fantasia || op.razao_social}
                </option>
              ))}
            </select>
          </label>

          <label className="admin-campo">
            Status
            <select
              value={statusFiltro}
              onChange={(e) => setStatusFiltro(e.target.value)}
            >
              <option value="">Todos</option>
              <option value="true">Somente ativos</option>
              <option value="false">Somente inativos</option>
            </select>
          </label>

          <label className="admin-campo">
            Buscar localidade ou modal
            <input
              type="search"
              value={buscaDigitada}
              onChange={(e) => setBuscaDigitada(e.target.value)}
              placeholder="Ex.: Belém, Santarém, Barco..."
            />
          </label>

          <button
            type="button"
            className="admin-btn-neutro"
            onClick={limparFiltros}
          >
            Limpar filtros
          </button>
        </div>

        <label className="admin-checkbox" style={{ marginTop: 12, minHeight: 32 }}>
          <input
            type="checkbox"
            checked={somenteDesatualizados}
            onChange={(e) => setSomenteDesatualizados(e.target.checked)}
          />
          <span>Mostrar apenas trechos desatualizados (&gt; 30 dias sem revisão)</span>
        </label>
      </section>

      {carregando ? (
        <EstadoSistema
          variante="carregando"
          titulo="Carregando trechos..."
          mensagem="Consultando a malha multimodal cadastrada."
        />
      ) : erroObj ? (
        <EstadoSistema
          variante={variantePorErro(erroObj)}
          mensagem={erroObj.mensagem}
          acaoPrincipal={{
            rotulo: 'Tentar novamente',
            onClick: () => carregarTrechos(),
          }}
        />
      ) : trechosExibidos.length === 0 ? (
        <EstadoSistema
          variante="vazio"
          titulo="Nenhum trecho encontrado"
          mensagem="Nenhum trecho corresponde aos filtros selecionados. Ajuste os filtros ou cadastre um novo trecho."
          acaoPrincipal={{
            rotulo: '+ Novo trecho',
            onClick: () => navegar('#/admin/trechos/novo'),
          }}
          acaoSecundaria={{
            rotulo: 'Limpar filtros',
            onClick: limparFiltros,
          }}
        />
      ) : (
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>ID / Sentido</th>
                <th>Origem → Destino</th>
                <th>Operador</th>
                <th>Modal</th>
                <th>Duração / Tarifa</th>
                <th>Horários e Acomodações</th>
                <th>Recência</th>
                <th>Status</th>
                <th>Ações</th>
              </tr>
            </thead>
            <tbody>
              {trechosExibidos.map((tr) => {
                const desat = ehDesatualizado(tr);
                const primeiroHorario = Array.isArray(tr.horarios) && tr.horarios.length > 0 ? tr.horarios[0] : null;
                const qtdHorarios = Array.isArray(tr.horarios) ? tr.horarios.length : 0;
                const qtdAcomodacoes = Array.isArray(tr.acomodacoes) ? tr.acomodacoes.length : 0;

                return (
                  <tr key={tr.id} className={!tr.ativo ? 'admin-linha-inativa' : undefined}>
                    <td>
                      <strong>#T{tr.id}</strong>
                      <span className="admin-sentido-tag">{formatarRotuloSentido(tr.sentido)}</span>
                    </td>

                    <td>
                      <strong>{tr.origem_nome} → {tr.destino_nome}</strong>
                      <span className="admin-cell-sub">
                        {tr.terminal_origem_nome || 'Terminal não informado'} → {tr.terminal_destino_nome || 'Terminal não informado'}
                      </span>
                    </td>

                    <td>{tr.operador_nome}</td>

                    <td>
                      <span className={`admin-modal-tag ${tr.modal_categoria || 'fluvial'}`}>
                        {tr.modal_nome}
                      </span>
                    </td>

                    <td>
                      <strong>{formatarDuracao(tr.duracao_estimada_minutos)}</strong>
                      <span className="admin-cell-sub">{formatarMoeda(tr.tarifa_base_reais)}</span>
                    </td>

                    <td>
                      {primeiroHorario ? (
                        <>
                          <span>
                            {formatarHora(primeiroHorario.hora_partida)}
                            {primeiroHorario.hora_chegada_estimada
                              ? ` → ${formatarHora(primeiroHorario.hora_chegada_estimada)}`
                              : ''}
                            {qtdHorarios > 1 ? ` (+${qtdHorarios - 1})` : ''}
                          </span>
                          <span className="admin-cell-sub">
                            {formatarDiasSemana(primeiroHorario.dias_semana_mask)}
                          </span>
                        </>
                      ) : (
                        <span className="admin-cell-sub">Sem horários</span>
                      )}
                      <span className="admin-cell-sub">
                        {qtdAcomodacoes} {qtdAcomodacoes === 1 ? 'acomodação' : 'acomodações'}
                      </span>
                    </td>

                    <td>
                      {desat ? (
                        <span
                          className="admin-badge admin-badge--desatualizado"
                          title="Trecho com mais de 30 dias sem atualização"
                        >
                          Desatualizado (&gt; 30 d)
                        </span>
                      ) : (
                        <span className="admin-badge admin-badge--atualizado">
                          Em dia
                        </span>
                      )}
                      <span className="admin-cell-sub">
                        {formatarRecencia(tr.dias_desde_atualizacao)}
                        {tr.data_ultima_atualizacao ? ` (${formatarData(tr.data_ultima_atualizacao)})` : ''}
                      </span>
                    </td>

                    <td>
                      <span className={`admin-badge ${tr.ativo ? 'admin-badge--ativo' : 'admin-badge--inativo'}`}>
                        {tr.ativo ? 'Ativo' : 'Inativo'}
                      </span>
                    </td>

                    <td>
                      <div className="admin-td-acoes">
                        <button
                          type="button"
                          className="admin-btn-pequeno"
                          onClick={() => navegar(`#/admin/trechos/${tr.id}`)}
                          disabled={processandoId === tr.id}
                        >
                          Editar
                        </button>
                        <button
                          type="button"
                          className={`admin-btn-pequeno ${tr.ativo ? 'admin-btn-pequeno--desativar' : 'admin-btn-pequeno--ativar'}`}
                          onClick={() => alternarAtivoTrecho(tr)}
                          disabled={processandoId === tr.id}
                        >
                          {processandoId === tr.id
                            ? 'Salvando...'
                            : tr.ativo
                              ? 'Desativar'
                              : 'Ativar'}
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </main>
  );
}
