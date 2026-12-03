import test from 'node:test';
import assert from 'node:assert/strict';
import { montarMapaRota } from './mapaRota.js';

const belem = [1, 'Belém', -1.455833, -48.503889];
const santarem = [3, 'Santarém', -2.443056, -54.708333];
const manaus = [2, 'Manaus', -3.119028, -60.021731];
const santaremSemPar = [3, 'Santarém', null, null];

function trecho([origem_localidade_id, origem_nome, origem_latitude, origem_longitude],
  [destino_localidade_id, destino_nome, destino_latitude, destino_longitude], modal_categoria, modal_nome) {
  return {
    origem_localidade_id, origem_nome, origem_latitude, origem_longitude,
    destino_localidade_id, destino_nome, destino_latitude, destino_longitude, modal_categoria, modal_nome,
  };
}

test('rota combinada mantém ordem, uma escala e cores dos trechos', () => {
  const { pontos, segmentos, semCoordenadas } = montarMapaRota([
    trecho(belem, santarem, 'aereo', 'Avião regional'),
    trecho(santarem, manaus, 'fluvial', 'Barco regional'),
  ]);
  assert.deepEqual(pontos.map(({ nome, papel }) => [nome, papel]), [
    ['Belém', 'Origem'], ['Santarém', 'Escala'], ['Manaus', 'Destino'],
  ]);
  assert.deepEqual(segmentos, [
    { origem: pontos[0].chave, destino: pontos[1].chave, cor: '#6A4C93', modalNome: 'Avião regional' },
    { origem: pontos[1].chave, destino: pontos[2].chave, cor: '#1F6FB2', modalNome: 'Barco regional' },
  ]);
  assert.equal(semCoordenadas, false);
});

test('zero é coordenada válida; projeção uniforme tem norte acima e leste à direita', () => {
  const { pontos: [a, b], segmentos } = montarMapaRota([
    trecho([null, 'A', 0, 0], [null, 'B', 2, 4], 'rodoviario', 'Carro'),
  ]);
  assert.equal(a.chave, 'A');
  assert.deepEqual([a.x, a.y, b.x, b.y], [24, 188, 336, 32]);
  assert.equal(segmentos[0].cor, '#D9822B');
});

test('não desenha atalho entre pontos separados por escala sem coordenadas', () => {
  const { pontos, segmentos, semCoordenadas } = montarMapaRota([
    trecho(belem, santaremSemPar), trecho(santaremSemPar, manaus),
  ]);
  assert.equal(pontos[1].papel, 'Escala');
  assert.deepEqual([pontos[1].x, pontos[1].y], [null, null]);
  assert.deepEqual(segmentos, []);
  assert.equal(semCoordenadas, true);
});

test('escala compartilhada usa o primeiro par válido de qualquer trecho', () => {
  const { pontos, segmentos, semCoordenadas } = montarMapaRota([
    trecho(belem, santaremSemPar), trecho(santarem, manaus),
  ]);
  assert.equal(pontos.length, 3);
  assert.deepEqual([pontos[1].latitude, pontos[1].longitude], [-2.443056, -54.708333]);
  assert.deepEqual(segmentos.map(({ cor, modalNome }) => [cor, modalNome]), [
    ['#4B5563', 'Modal não informado'], ['#4B5563', 'Modal não informado'],
  ]);
  assert.equal(semCoordenadas, false);
  const divergente = [3, 'Santarém', 0, 0];
  const mapa = montarMapaRota([trecho(belem, santarem), trecho(divergente, manaus)]);
  assert.equal(mapa.pontos[1].latitude, -2.443056);
});

test('rejeita pares ausentes, não numéricos e fora dos limites', () => {
  for (const [lat, lon] of [[null, null], [NaN, 0], [91, 0], [0, -181], [0, Infinity], ['0', 0]]) {
    const { pontos, segmentos, semCoordenadas } = montarMapaRota([
      trecho([1, 'A', lat, lon], [2, 'B', null, null]),
    ]);
    assert.deepEqual(pontos.map(({ latitude, longitude, x, y }) => [latitude, longitude, x, y]), [
      [null, null, null, null], [null, null, null, null],
    ]);
    assert.deepEqual(segmentos, []);
    assert.equal(semCoordenadas, true);
  }
});

test('único ponto georreferenciado fica no centro, inclusive no limite válido', () => {
  const { pontos: [ponto], segmentos } = montarMapaRota([
    trecho([1, 'A', -90, 180], santaremSemPar),
  ]);
  assert.deepEqual([ponto.x, ponto.y], [180, 110]);
  assert.deepEqual(segmentos, []);
});

test('itinerário vazio não tem pontos, segmentos ou pendências', () => {
  assert.deepEqual(montarMapaRota([]), { pontos: [], segmentos: [], semCoordenadas: false });
});
