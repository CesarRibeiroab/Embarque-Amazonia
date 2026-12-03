import { chamar } from './cliente.js';

export async function carregarItinerario(id, data) {
  const query = data ? `?data=${encodeURIComponent(data)}` : '';
  const rota = await chamar('GET', `/rotas/${encodeURIComponent(id)}${query}`);
  if (!rota?.id) throw new Error('Não foi possível carregar a rota.');
  return rota;
}
