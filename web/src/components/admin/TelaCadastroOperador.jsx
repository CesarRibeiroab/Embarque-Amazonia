
import React, { useState, useEffect } from 'react';
import { chamar } from '../../api/cliente.js';
import { registrarResultadoAdmin } from '../../api/admin.js';
import './AdminLayout.css';

const TIPOS_OPERADOR = [
  ['empresa_regular', 'Empresa regular'],
  ['cooperativa', 'Cooperativa'],
  ['autonomo_associado', 'Autônomo associado'],
  ['governamental', 'Governamental']
];

const ORGAOS_EMISSORES = [
  ['ANTAQ', 'ANTAQ'],
  ['ANTT', 'ANTT'],
  ['ANAC', 'ANAC'],
  ['CAPITANIA_MARINHA', 'Capitania dos Portos / Marinha'],
  ['MUNICIPAL', 'Municipal']
];

const FORMULARIO_INICIAL = {
  razao_social: '',
  nome_fantasia: '',
  cnpj_cpf: '',
  tipo_operador: 'empresa_regular',
  telefone_contato: '',
  email_contato: '',
  cidade_base_id: ''
};

export default function TelaCadastroOperador({ navegar = (destino) => { window.location.hash = destino; } }) {
  const [form, setForm] = useState(FORMULARIO_INICIAL);
  const [modais, setModais] = useState([]);
  const [localidades, setLocalidades] = useState([]);
  const [vinculos, setVinculos] = useState([]);
  const [carregando, setCarregando] = useState(true);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState('');

  useEffect(() => {
    carregarDados();
  }, []);

  async function carregarDados() {
    setCarregando(true);
    setErro('');

    try {
      const [dadosModais, dadosLocalidades] = await Promise.all([
        chamar('GET', '/modais'),
        chamar('GET', '/localidades')
      ]);

      setModais(dadosModais);
      setLocalidades(dadosLocalidades);
    } catch (err) {
      setErro(err.mensagem || 'Não foi possível carregar os dados.');
    } finally {
      setCarregando(false);
    }
  }

  function atualizarCampo(e) {
    const { name, value } = e.target;

    setForm(anterior => ({
      ...anterior,
      [name]: value
    }));
  }

  function alternarModal(modalId) {
    setVinculos(anteriores => {
      const existe = anteriores.some(
        vinculo => vinculo.modal_id === modalId
      );

      if (existe) {
        return anteriores.filter(
          vinculo => vinculo.modal_id !== modalId
        );
      }

      return [
        ...anteriores,
        {
          modal_id: modalId,
          numero_registro: '',
          orgao_emissor: ''
        }
      ];
    });
  }

  function atualizarVinculo(modalId, campo, valor) {
    setVinculos(anteriores =>
      anteriores.map(vinculo =>
        vinculo.modal_id === modalId
          ? { ...vinculo, [campo]: valor }
          : vinculo
      )
    );
  }

  function limparFormulario() {
    setForm({ ...FORMULARIO_INICIAL });
    setVinculos([]);
    setErro('');
  }

  async function salvarOperador(e) {
    e.preventDefault();
    setErro('');

    if (!form.razao_social.trim()) {
      setErro('Informe a razão social.');
      return;
    }

    if (vinculos.length === 0) {
      setErro('Selecione pelo menos um modal.');
      return;
    }

    const vinculoInvalido = vinculos.some(
      vinculo =>
        !vinculo.numero_registro.trim() ||
        !vinculo.orgao_emissor
    );

    if (vinculoInvalido) {
      setErro('Preencha o registro e o órgão emissor de cada modal.');
      return;
    }

    const corpo = {
      razao_social: form.razao_social.trim(),
      nome_fantasia: form.nome_fantasia.trim() || null,
      cnpj_cpf: form.cnpj_cpf.trim() || null,
      tipo_operador: form.tipo_operador,
      telefone_contato: form.telefone_contato.trim() || null,
      email_contato: form.email_contato.trim() || null,
      cidade_base_id: form.cidade_base_id
        ? Number(form.cidade_base_id)
        : null,
      modais: vinculos.map(vinculo => ({
        ...vinculo,
        numero_registro: vinculo.numero_registro.trim()
      }))
    };

    setEnviando(true);

    try {
      const resposta = await chamar('POST', '/operadores', {
        corpo,
        autenticado: true
      });

      registrarResultadoAdmin('operador', resposta);
      navegar('#/admin/confirmacao');

    } catch (err) {
      if (err.status === 401) {
        navegar('#/admin/login?retorno=' +
          encodeURIComponent('#/admin/operadores'));
        return;
      }

      setErro(err.mensagem || 'Erro ao cadastrar operador.');
    } finally {
      setEnviando(false);
    }
  }

  return (
    <main className="admin-layout">
      <header className="admin-header">
        <div>
          <span className="admin-identificacao">
            Embarque Amazônia | Administração
          </span>

          <h1>Cadastro de operador</h1>

          <p>
            Cadastre operadores de transporte e vincule
            os modais em que atuam.
          </p>
        </div>

        <button
          type="button"
          className="admin-btn-secundario"
          onClick={() => navegar('#/admin/trechos')}
        >
          ← Voltar ao painel
        </button>
      </header>

      {erro && (
        <div className="admin-alerta-erro" role="alert">
          {erro}
        </div>
      )}

      {carregando ? (
        <p role="status">Carregando dados...</p>
      ) : (
        <form
          className="admin-form"
          onSubmit={salvarOperador}
        >
          <fieldset disabled={enviando} className="admin-card">
            <legend>Dados do operador</legend>

            <div className="admin-grid">

              <label className="admin-campo">
                Razão social *
                <input
                  name="razao_social"
                  value={form.razao_social}
                  onChange={atualizarCampo}
                  placeholder="Razão social do operador"
                  required
                />
              </label>

              <label className="admin-campo">
                Nome fantasia
                <input
                  name="nome_fantasia"
                  value={form.nome_fantasia}
                  onChange={atualizarCampo}
                  placeholder="Nome comercial"
                />
              </label>

              <label className="admin-campo">
                CNPJ/CPF
                <input
                  name="cnpj_cpf"
                  value={form.cnpj_cpf}
                  onChange={atualizarCampo}
                  placeholder="Informe o documento"
                />
              </label>

              <label className="admin-campo">
                Tipo de operador *
                <select
                  name="tipo_operador"
                  value={form.tipo_operador}
                  onChange={atualizarCampo}
                  required
                >
                  {TIPOS_OPERADOR.map(([valor, rotulo]) => (
                    <option key={valor} value={valor}>
                      {rotulo}
                    </option>
                  ))}
                </select>
              </label>

              <label className="admin-campo">
                Telefone
                <input
                  type="tel"
                  name="telefone_contato"
                  value={form.telefone_contato}
                  onChange={atualizarCampo}
                  placeholder="(91) 99999-9999"
                />
              </label>

              <label className="admin-campo">
                E-mail
                <input
                  type="email"
                  name="email_contato"
                  value={form.email_contato}
                  onChange={atualizarCampo}
                  placeholder="contato@empresa.com"
                />
              </label>

              <label className="admin-campo">
                Cidade-base
                <select
                  name="cidade_base_id"
                  value={form.cidade_base_id}
                  onChange={atualizarCampo}
                >
                  <option value="">Selecione a localidade</option>

                  {localidades.map(localidade => (
                    <option
                      key={localidade.id}
                      value={localidade.id}
                    >
                      {localidade.nome} - {localidade.uf}
                    </option>
                  ))}
                </select>
              </label>

            </div>
          </fieldset>

          <fieldset disabled={enviando} className="admin-card">
            <legend>Vínculo de modais</legend>

            <p className="admin-texto-sec">
              Selecione os modais operados e informe os
              respectivos registros.
            </p>

            <div className="admin-lista-modais">
              {modais.map(modal => {
                const vinculo = vinculos.find(
                  item => item.modal_id === modal.id
                );

                return (
                  <div
                    key={modal.id}
                    className="admin-modal-item"
                  >
                    <label className="admin-checkbox">
                      <input
                        type="checkbox"
                        checked={Boolean(vinculo)}
                        onChange={() => alternarModal(modal.id)}
                      />

                      <span>{modal.nome}</span>

                      <span className={
                        `admin-modal-tag ${modal.categoria}`
                      }>
                        {modal.categoria}
                      </span>
                    </label>

                    {vinculo && (
                      <div className="admin-grid admin-vinculo">

                        <label className="admin-campo">
                          Número de registro *
                          <input
                            value={vinculo.numero_registro}
                            onChange={e =>
                              atualizarVinculo(
                                modal.id,
                                'numero_registro',
                                e.target.value
                              )
                            }
                            placeholder="Número do registro"
                            required
                          />
                        </label>

                        <label className="admin-campo">
                          Órgão emissor *
                          <select
                            value={vinculo.orgao_emissor}
                            onChange={e =>
                              atualizarVinculo(
                                modal.id,
                                'orgao_emissor',
                                e.target.value
                              )
                            }
                            required
                          >
                            <option value="">Selecione</option>

                            {ORGAOS_EMISSORES.map(
                              ([valor, rotulo]) => (
                                <option key={valor} value={valor}>
                                  {rotulo}
                                </option>
                              )
                            )}
                          </select>
                        </label>

                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </fieldset>

          <footer className="admin-acoes">
            <button
              type="button"
              className="admin-btn-secundario"
              onClick={limparFormulario}
              disabled={enviando}
            >
              Limpar formulário
            </button>

            <button
              type="submit"
              className="admin-btn-primario"
              disabled={enviando || modais.length === 0}
            >
              {enviando ? 'Salvando...' : 'Cadastrar operador'}
            </button>
          </footer>
        </form>
      )}

      {!carregando && modais.length === 0 && (
        <button
          type="button"
          className="admin-btn-secundario"
          onClick={carregarDados}
        >
          Tentar carregar dados novamente
        </button>
      )}
    </main>
  );
}
