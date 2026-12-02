export function resolverRotaHash(hashBruto) {
  const hash = hashBruto && typeof hashBruto === 'string' ? hashBruto.trim() : '#/';
  const normalizado = hash.startsWith('#') ? hash : `#${hash}`;
  const [caminhoBruto, queryStr] = normalizado.split('?');
  const caminho = caminhoBruto || '#/';

  const query = {};
  if (queryStr) {
    const params = new URLSearchParams(queryStr);
    for (const [k, v] of params.entries()) {
      query[k] = v;
    }
  }

  if (caminho === '#' || caminho === '#/') {
    return { nome: 'busca', caminho, parametros: query, requerAdmin: false };
  }
  if (caminho === '#/filtros') {
    return { nome: 'filtros', caminho, parametros: query, requerAdmin: false };
  }
  if (caminho === '#/comparar') {
    return { nome: 'comparar', caminho, parametros: query, requerAdmin: false };
  }
  if (caminho === '#/lab/p06') {
    return { nome: 'lab_p06', caminho, parametros: query, requerAdmin: false };
  }
  if (caminho === '#/lab/estados') {
    return { nome: 'lab_estados', caminho, parametros: query, requerAdmin: false };
  }
  if (caminho === '#/lab/a06') {
    return { nome: 'lab_a06', caminho, parametros: query, requerAdmin: false };
  }
  if (caminho === '#/mapa') {
    return { nome: 'mapa', caminho, parametros: query, requerAdmin: false };
  }
  if (caminho === '#/salvas') {
    return { nome: 'salvas', caminho, parametros: query, requerAdmin: false };
  }

  if (caminho.startsWith('#/rota/')) {
    const id = decodeURIComponent(caminho.slice('#/rota/'.length));
    return { nome: 'detalhe_rota', caminho, parametros: { ...query, id }, requerAdmin: false };
  }
  if (caminho.startsWith('#/trecho/')) {
    const id = decodeURIComponent(caminho.slice('#/trecho/'.length));
    return { nome: 'detalhe_trecho', caminho, parametros: { ...query, id }, requerAdmin: false };
  }

  // Rotas administrativas (#/admin/*)
  if (caminho === '#/admin/login') {
    return { nome: 'admin_login', caminho, parametros: query, requerAdmin: false };
  }
  if (caminho === '#/admin/sair') {
    return { nome: 'admin_sair', caminho, parametros: query, requerAdmin: false };
  }
  if (caminho === '#/admin' || caminho === '#/admin/' || caminho === '#/admin/trechos') {
    return { nome: 'admin_trechos', caminho, parametros: query, requerAdmin: true };
  }
  if (caminho === '#/admin/trechos/novo') {
    return { nome: 'admin_trecho_form', caminho, parametros: { ...query, id: null }, requerAdmin: true };
  }
  if (caminho.startsWith('#/admin/trechos/')) {
    const id = decodeURIComponent(caminho.slice('#/admin/trechos/'.length));
    return { nome: 'admin_trecho_form', caminho, parametros: { ...query, id }, requerAdmin: true };
  }
  if (caminho === '#/admin/operadores') {
    return { nome: 'admin_operadores', caminho, parametros: query, requerAdmin: true };
  }
  if (caminho === '#/admin/localidades') {
    return { nome: 'admin_localidades', caminho, parametros: query, requerAdmin: true };
  }
  if (caminho === '#/admin/confirmacao') {
    return { nome: 'admin_confirmacao', caminho, parametros: query, requerAdmin: true };
  }

  return { nome: 'desconhecida', caminho, parametros: query, requerAdmin: false };
}
