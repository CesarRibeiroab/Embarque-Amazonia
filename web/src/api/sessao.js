const CHAVE_TOKEN = 'embarque:token';

function obterStorage() {
  if (typeof globalThis !== 'undefined' && globalThis.sessionStorage) {
    return globalThis.sessionStorage;
  }
  return null;
}

export function obterToken() {
  const st = obterStorage();
  return st ? st.getItem(CHAVE_TOKEN) : null;
}

export function guardarToken(token) {
  const st = obterStorage();
  if (st && token) {
    st.setItem(CHAVE_TOKEN, token);
  }
}

export function limparSessao() {
  const st = obterStorage();
  if (st) {
    st.removeItem(CHAVE_TOKEN);
  }
}

export function decodificarPayloadJwt(token) {
  if (!token || typeof token !== 'string') return null;
  const partes = token.split('.');
  if (partes.length < 2) return null;
  try {
    const base64 = partes[1].replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=');
    const json = typeof atob === 'function'
      ? atob(padded)
      : Buffer.from(padded, 'base64').toString('utf-8');
    return JSON.parse(json);
  } catch {
    return null;
  }
}

export function estaAutenticado(agoraSegundos = Math.floor(Date.now() / 1000)) {
  const token = obterToken();
  if (!token) return false;
  const payload = decodificarPayloadJwt(token);
  if (payload && typeof payload.exp === 'number') {
    return payload.exp > agoraSegundos;
  }
  // Para tokens mock (ex.: Prism) sem exp numérico válido, considera autenticado se houver string
  return true;
}
