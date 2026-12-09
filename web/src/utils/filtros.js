export const MODAL_NOME_PARA_CODIGO = {
  'Barco regional': 'barco_regional',
  'Voadeira': 'voadeira',
  'Balsa pequena': 'balsa_pequena',
  'Balsa grande': 'balsa_grande',
  'Carro': 'carro',
  'Ônibus': 'onibus',
  'Moto-táxi': 'moto_taxi',
  'Avião regional': 'aviao_regional',
  'Táxi aéreo': 'taxi_aereo',
  'Helicóptero': 'helicoptero',
};

export function codigosModaisParaQuery(modais = []) {
  if (!Array.isArray(modais) || modais.length === 0) return '';
  return modais
    .map((nome) => MODAL_NOME_PARA_CODIGO[nome] || nome)
    .filter(Boolean)
    .join(',');
}

function rotaPossuiAcomodacao(rota, acomodacao) {
  const alvo = String(acomodacao || '').trim().toLowerCase();
  if (!alvo) return true;
  if (!Array.isArray(rota?.trechos)) return false;

  return rota.trechos.some((trecho) => {
    if (!Array.isArray(trecho?.acomodacoes)) return false;
    return trecho.acomodacoes.some((ac) => {
      const tipo = String(ac?.tipo || '').toLowerCase();
      if (alvo === 'rede') return tipo === 'rede';
      if (alvo === 'camarote') return tipo.startsWith('camarote');
      return tipo.includes(alvo);
    });
  });
}

export function filtrarRotas(rotas = [], filtrosExternos = null) {
  if (!Array.isArray(rotas)) return [];
  if (!filtrosExternos) return rotas;

  return rotas.filter((rota) => {
    if (filtrosExternos.precoMaximo != null && filtrosExternos.precoMaximo !== '') {
      if (Number(rota.preco_total) > Number(filtrosExternos.precoMaximo)) {
        return false;
      }
    }
    if (Array.isArray(filtrosExternos.modais) && filtrosExternos.modais.length > 0) {
      const atendeModal = rota.modais?.some((m) => filtrosExternos.modais.includes(m));
      if (!atendeModal) return false;
    }
    if (filtrosExternos.acomodacao) {
      if (!rotaPossuiAcomodacao(rota, filtrosExternos.acomodacao)) {
        return false;
      }
    }
    return true;
  });
}
