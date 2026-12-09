import test from 'node:test';
import assert from 'node:assert/strict';
import { codigosModaisParaQuery, filtrarRotas } from './filtros.js';

const ROTAS_EXEMPLO = [
  {
    id: 'rota-t1',
    modais: ['Barco regional'],
    preco_total: 350,
    trechos: [{ id: 1, acomodacoes: [{ tipo: 'rede' }, { tipo: 'camarote_duplo' }] }],
  },
  {
    id: 'rota-t2',
    modais: ['Avião regional'],
    preco_total: 780,
    trechos: [{ id: 2, acomodacoes: [] }],
  },
  {
    id: 'rota-t3-t4',
    modais: ['Avião regional', 'Barco regional'],
    preco_total: 750,
    trechos: [
      { id: 3, acomodacoes: [] },
      { id: 4, acomodacoes: [{ tipo: 'rede' }] },
    ],
  },
];

test('codigosModaisParaQuery converte nomes canônicos em códigos da API', () => {
  assert.equal(codigosModaisParaQuery(['Barco regional', 'Avião regional']), 'barco_regional,aviao_regional');
  assert.equal(codigosModaisParaQuery([]), '');
});

test('filtrarRotas aplica preço máximo, modais e acomodação corretamente', () => {
  assert.equal(filtrarRotas(ROTAS_EXEMPLO, { precoMaximo: 400 }).length, 1);
  assert.equal(filtrarRotas(ROTAS_EXEMPLO, { modais: ['Avião regional'] }).length, 2);
  assert.equal(filtrarRotas(ROTAS_EXEMPLO, { modais: ['Barco regional'], acomodacao: 'Camarote' }).length, 1);
  assert.equal(filtrarRotas(ROTAS_EXEMPLO, { modais: ['Barco regional'], acomodacao: 'Rede' }).length, 2);
});
