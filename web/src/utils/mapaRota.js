const cores = new Map([
  ['fluvial', '#1F6FB2'],
  ['rodoviario', '#D9822B'],
  ['aereo', '#6A4C93'],
]);

export function montarMapaRota(trechos) {
  const paradas = new Map();
  const ligacoes = [];

  function registrar(trecho, lado) {
    const nome = trecho[`${lado}_nome`];
    const chave = trecho[`${lado}_localidade_id`] ?? nome;
    let ponto = paradas.get(chave);
    if (!ponto) {
      ponto = { chave, nome, papel: 'Escala', latitude: null, longitude: null, x: null, y: null };
      paradas.set(chave, ponto);
    }
    const lat = trecho[`${lado}_latitude`];
    const lon = trecho[`${lado}_longitude`];
    if (ponto.latitude === null && Number.isFinite(lat) && Math.abs(lat) <= 90 &&
        Number.isFinite(lon) && Math.abs(lon) <= 180) {
      ponto.latitude = lat;
      ponto.longitude = lon;
    }
    return ponto;
  }

  for (const trecho of trechos) {
    ligacoes.push([registrar(trecho, 'origem'), registrar(trecho, 'destino'), trecho]);
  }
  if (ligacoes.length) {
    ligacoes.at(-1)[1].papel = 'Destino';
    ligacoes[0][0].papel = 'Origem';
  }

  const pontos = [...paradas.values()];
  const localizados = pontos.filter((ponto) => ponto.latitude !== null);
  if (localizados.length) {
    const latitudes = localizados.map((ponto) => ponto.latitude);
    const longitudes = localizados.map((ponto) => ponto.longitude);
    const minLat = Math.min(...latitudes);
    const minLon = Math.min(...longitudes);
    const deltaLat = Math.max(...latitudes) - minLat;
    const deltaLon = Math.max(...longitudes) - minLon;
    const limitaLongitude = deltaLon * 172 >= deltaLat * 312;
    const extensao = limitaLongitude ? deltaLon : deltaLat;
    const tamanho = limitaLongitude ? 312 : 172;
    for (const ponto of localizados) {
      ponto.x = extensao ? 180 + tamanho * ((ponto.longitude - minLon - deltaLon / 2) / extensao) : 180;
      ponto.y = extensao ? 110 - tamanho * ((ponto.latitude - minLat - deltaLat / 2) / extensao) : 110;
    }
  }

  const segmentos = [];
  for (const [origem, destino, trecho] of ligacoes) {
    if (origem.x !== null && destino.x !== null) {
      segmentos.push({
        origem: origem.chave,
        destino: destino.chave,
        cor: cores.get(trecho.modal_categoria) || '#4B5563',
        modalNome: trecho.modal_nome || 'Modal não informado',
      });
    }
  }
  return { pontos, segmentos, semCoordenadas: pontos.length !== localizados.length };
}
