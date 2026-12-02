import React, { useState, useEffect } from 'react';
import { chamar } from '../../api/cliente.js';
import { guardarToken, estaAutenticado } from '../../api/sessao.js';
import { variantePorErro } from '../../api/estados.js';
import EstadoSistema from '../EstadoSistema.jsx';
import './TelaLoginAdmin.css';

const PADRAO_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function TelaLoginAdmin({ navegar, parametros = {} }) {
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [mostrarSenha, setMostrarSenha] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [erroCredencial, setErroCredencial] = useState('');
  const [erroSistema, setErroSistema] = useState(null);

  const destinoPosLogin = parametros.retorno
    ? decodeURIComponent(parametros.retorno)
    : '#/admin/trechos';

  useEffect(() => {
    if (estaAutenticado()) {
      if (navegar) {
        navegar(destinoPosLogin.startsWith('#/') ? destinoPosLogin : '#/admin/trechos');
      } else {
        window.location.hash = '#/admin/trechos';
      }
    }
  }, [navegar, destinoPosLogin]);

  const irPara = (hash) => {
    if (navegar) {
      navegar(hash);
    } else {
      window.location.hash = hash;
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErroCredencial('');
    setErroSistema(null);

    const emailLimpo = email.trim();
    if (!emailLimpo || !PADRAO_EMAIL.test(emailLimpo)) {
      setErroCredencial('Informe um e-mail válido.');
      const el = document.getElementById('admin-login-email');
      if (el) el.focus();
      return;
    }

    if (!senha) {
      setErroCredencial('Informe sua senha.');
      const el = document.getElementById('admin-login-senha');
      if (el) el.focus();
      return;
    }

    setEnviando(true);
    try {
      const resp = await chamar('POST', '/auth/login', {
        corpo: { email: emailLimpo, senha },
      });
      guardarToken(resp.access_token);
      irPara(destinoPosLogin.startsWith('#/') ? destinoPosLogin : '#/admin/trechos');
    } catch (err) {
      if (err && err.status === 401) {
        setErroCredencial('E-mail ou senha incorretos.');
      } else if (err && err.status === 422) {
        setErroCredencial(err.mensagem || 'Dados de acesso inválidos.');
      } else {
        setErroSistema(err);
      }
    } finally {
      setEnviando(false);
    }
  };

  return (
    <main className="admin-login-page" aria-label="Login Administrativo (Tela A01)">
      <div className="admin-login-topbar">
        <button type="button" className="btn-voltar" onClick={() => irPara('#/')}>
          ← Voltar à busca
        </button>
      </div>

      <section className="admin-login-card">
        <header className="admin-login-header">
          <h1 className="admin-login-titulo">Painel Administrativo</h1>
          <p className="admin-login-subtitulo">
            Embarque Amazônia — Gestão de localidades, operadores e trechos (A01)
          </p>
        </header>

        <form className="admin-login-form" onSubmit={handleSubmit} noValidate>
          <div className="admin-campo">
            <label htmlFor="admin-login-email">E-mail</label>
            <input
              id="admin-login-email"
              type="email"
              autoComplete="username"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin@embarque.local"
              disabled={enviando}
              required
            />
          </div>

          <div className="admin-campo">
            <label htmlFor="admin-login-senha">Senha</label>
            <div className="admin-senha-wrapper">
              <input
                id="admin-login-senha"
                type={mostrarSenha ? 'text' : 'password'}
                autoComplete="current-password"
                value={senha}
                onChange={(e) => setSenha(e.target.value)}
                placeholder="Digite sua senha"
                disabled={enviando}
                required
              />
              <button
                type="button"
                className="admin-btn-toggle-senha"
                onClick={() => setMostrarSenha((prev) => !prev)}
                aria-label={mostrarSenha ? 'Ocultar senha' : 'Mostrar senha'}
              >
                {mostrarSenha ? 'Ocultar' : 'Mostrar'}
              </button>
            </div>
          </div>

          {erroCredencial && (
            <div className="admin-erro-msg" role="alert">
              {erroCredencial}
            </div>
          )}

          {erroSistema && (
            <EstadoSistema
              variante={variantePorErro(erroSistema)}
              mensagem={erroSistema.mensagem}
              acaoPrincipal={{
                rotulo: 'Tentar novamente',
                onClick: () => setErroSistema(null),
              }}
            />
          )}

          <button
            type="submit"
            className="admin-btn-entrar"
            disabled={enviando}
          >
            {enviando ? 'Entrando…' : 'Entrar no painel'}
          </button>
        </form>

        <footer className="admin-login-footer">
          <p>Solicitar acesso: fale com o administrador.</p>
        </footer>
      </section>
    </main>
  );
}
