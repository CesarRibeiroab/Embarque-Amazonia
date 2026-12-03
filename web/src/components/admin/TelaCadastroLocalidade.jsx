
import React, { useState } from 'react';
import { chamar } from '../../api/cliente.js';
import { registrarResultadoAdmin } from '../../api/admin.js';
import './AdminLayout.css';

const TIPOS_LOCALIDADE = [
  ['municipio', 'Município'],
  ['polo_regional', 'Polo regional'],
  ['porto', 'Porto'],
  ['aeroporto', 'Aeroporto'],
  ['comunidade', 'Comunidade'],
  ['terminal_rodoviario', 'Terminal rodoviário']
];

const ESTADOS = [
  'AC', 'AP', 'AM', 'MA', 'MT',
  'PA', 'RO', 'RR', 'TO'
];

const FORMULARIO_INICIAL = {
  nome: '',
  uf: '',
  tipo: 'municipio',
  codigo_ibge: '',
  codigo_iata: '',
  latitude: '',
  longitude: '',
  e_polo_regional: false
};

export default function TelaCadastroLocalidade({ navegar = (destino) => { window.location.hash = destino; } }) {
  const [form, setForm] = useState(FORMULARIO_INICIAL);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState('');

  function atualizarCampo(e) {
    const { name, value, type, checked } = e.target;

    setForm(anterior => ({
      ...anterior,
      [name]: type === 'checkbox' ? checked : value
    }));
  }

  function limparFormulario() {
    setForm({ ...FORMULARIO_INICIAL });
    setErro('');
  }

  async function salvarLocalidade(e) {
    e.preventDefault();
    setErro('');

    if (!form.nome.trim() || !form.uf) {
      setErro('Preencha o nome e a UF da localidade.');
      return;
    }

    if (
      form.codigo_ibge.trim() &&
      !/^\d{7}$/.test(form.codigo_ibge.trim())
    ) {
      setErro('O código IBGE deve possuir 7 dígitos.');
      return;
    }

    if (
      form.codigo_iata.trim() &&
      !/^[A-Za-z]{3}$/.test(form.codigo_iata.trim())
    ) {
      setErro('O código IATA deve possuir 3 letras.');
      return;
    }

    const latitude = form.latitude.trim() !== ''
      ? Number(form.latitude)
      : null;

    const longitude = form.longitude.trim() !== ''
      ? Number(form.longitude)
      : null;

    if (
      latitude !== null &&
      (!Number.isFinite(latitude) ||
        latitude < -90 || latitude > 90)
    ) {
      setErro('A latitude deve estar entre -90 e 90.');
      return;
    }

    if (
      longitude !== null &&
      (!Number.isFinite(longitude) ||
        longitude < -180 || longitude > 180)
    ) {
      setErro('A longitude deve estar entre -180 e 180.');
      return;
    }

    const corpo = {
      nome: form.nome.trim(),
      uf: form.uf,
      tipo: form.tipo,
      codigo_ibge: form.codigo_ibge.trim() || null,
      codigo_iata: form.codigo_iata.trim().toUpperCase() || null,
      latitude,
      longitude,
      e_polo_regional:
        form.tipo === 'polo_regional' || form.e_polo_regional
    };

    setEnviando(true);

    try {
      const resposta = await chamar('POST', '/localidades', {
        corpo,
        autenticado: true
      });

      registrarResultadoAdmin('localidade', resposta);
      navegar('#/admin/confirmacao');

    } catch (err) {
      if (err.status === 401) {
        navegar(
          '#/admin/login?retorno=' +
          encodeURIComponent('#/admin/localidades')
        );
        return;
      }

      if (err.status === 409) {
        setErro('Já existe uma localidade com esse nome e UF.');
      } else {
        setErro(err.mensagem || 'Erro ao cadastrar localidade.');
      }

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

          <h1>Cadastro de localidade</h1>

          <p>
            Cadastre localidades que poderão integrar
            as rotas de transporte da Amazônia Legal.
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

      <form
        className="admin-form"
        onSubmit={salvarLocalidade}
      >

        <fieldset
          className="admin-card"
          disabled={enviando}
        >
          <legend>Identificação da localidade</legend>

          <div className="admin-grid">

            <label className="admin-campo">
              Nome da localidade *
              <input
                name="nome"
                value={form.nome}
                onChange={atualizarCampo}
                placeholder="Ex.: Santarém"
                required
              />
            </label>

            <label className="admin-campo">
              Unidade Federativa (UF) *
              <select
                name="uf"
                value={form.uf}
                onChange={atualizarCampo}
                required
              >
                <option value="">Selecione o estado</option>

                {ESTADOS.map(uf => (
                  <option key={uf} value={uf}>
                    {uf}
                  </option>
                ))}
              </select>
            </label>

            <label className="admin-campo">
              Tipo de localidade *
              <select
                name="tipo"
                value={form.tipo}
                onChange={atualizarCampo}
                required
              >
                {TIPOS_LOCALIDADE.map(([valor, rotulo]) => (
                  <option key={valor} value={valor}>
                    {rotulo}
                  </option>
                ))}
              </select>
            </label>

          </div>

          <label className="admin-checkbox">
            <input
              type="checkbox"
              name="e_polo_regional"
              checked={
                form.tipo === 'polo_regional' ||
                form.e_polo_regional
              }
              disabled={form.tipo === 'polo_regional'}
              onChange={atualizarCampo}
            />

            Esta localidade é um polo regional
          </label>

        </fieldset>

        <fieldset
          className="admin-card"
          disabled={enviando}
        >
          <legend>Códigos de identificação</legend>

          <p className="admin-texto-sec">
            Preencha os códigos oficiais quando disponíveis.
          </p>

          <div className="admin-grid">

            <label className="admin-campo">
              Código IBGE
              <input
                name="codigo_ibge"
                value={form.codigo_ibge}
                onChange={atualizarCampo}
                placeholder="Ex.: 1506807"
                inputMode="numeric"
                maxLength={7}
              />
            </label>

            <label className="admin-campo">
              Código IATA
              <input
                name="codigo_iata"
                value={form.codigo_iata.toUpperCase()}
                onChange={atualizarCampo}
                placeholder="Ex.: STM"
                maxLength={3}
              />
            </label>

          </div>
        </fieldset>

        <fieldset
          className="admin-card"
          disabled={enviando}
        >
          <legend>Coordenadas geográficas</legend>

          <p className="admin-texto-sec">
            As coordenadas permitem localizar este ponto
            no mapa das rotas.
          </p>

          <div className="admin-grid">

            <label className="admin-campo">
              Latitude
              <input
                type="number"
                name="latitude"
                value={form.latitude}
                onChange={atualizarCampo}
                placeholder="Ex.: -2.4431"
                min={-90}
                max={90}
                step="any"
              />
            </label>

            <label className="admin-campo">
              Longitude
              <input
                type="number"
                name="longitude"
                value={form.longitude}
                onChange={atualizarCampo}
                placeholder="Ex.: -54.7083"
                min={-180}
                max={180}
                step="any"
              />
            </label>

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
            disabled={enviando}
          >
            {enviando ? 'Salvando...' : 'Cadastrar localidade'}
          </button>

        </footer>

      </form>
    </main>
  );
}
