const CHAVE_ULTIMO_RESULTADO = 'embarque:ultimoResultado';

function obterStorage() {
  if (typeof globalThis !== 'undefined' && globalThis.sessionStorage) {
    return globalThis.sessionStorage;
  }
  return null;
}

export function registrarResultadoAdmin(recurso, respostaApi) {
  const st = obterStorage();
  const payload = {
    recurso,
    item: respostaApi || null,
    auditoria: respostaApi && respostaApi.auditoria ? respostaApi.auditoria : null,
  };
  if (st) {
    st.setItem(CHAVE_ULTIMO_RESULTADO, JSON.stringify(payload));
  }
  return payload;
}

export function obterUltimoResultadoAdmin() {
  const st = obterStorage();
  if (!st) return null;
  const bruto = st.getItem(CHAVE_ULTIMO_RESULTADO);
  if (!bruto) return null;
  try {
    return JSON.parse(bruto);
  } catch {
    return null;
  }
}

export function limparUltimoResultadoAdmin() {
  const st = obterStorage();
  if (st) {
    st.removeItem(CHAVE_ULTIMO_RESULTADO);
  }
}
