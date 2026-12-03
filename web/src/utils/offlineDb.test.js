import test, { afterEach, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { IDBFactory, IDBObjectStore } from 'fake-indexeddb';
import { listarRotasSalvas, obterRotaSalva, salvarRotaOffline } from './offlineDb.js';

let indexedDBOriginal;
beforeEach(() => {
  indexedDBOriginal = Object.getOwnPropertyDescriptor(globalThis, 'indexedDB');
  Object.defineProperty(globalThis, 'indexedDB', { configurable: true, value: new IDBFactory() });
});
afterEach(() => {
  if (indexedDBOriginal) Object.defineProperty(globalThis, 'indexedDB', indexedDBOriginal);
  else delete globalThis.indexedDB;
});

const rota = {
  id: 'rota-t3-t4',
  data_viagem: '2026-11-20',
  trechos: [{ id: 3, hora_partida: '08:00:00', intervalo_conexao_minutos: 280, destino_latitude: null }, { id: 4 }],
};

test('store vazia e ID ausente têm resultados distintos', async () => {
  assert.deepEqual(await listarRotasSalvas(), []);
  assert.equal(await obterRotaSalva(rota.id), undefined);
});

test('leitura em outra conexão preserva o itinerário completo', async () => {
  await salvarRotaOffline(rota);
  assert.deepEqual(await obterRotaSalva(rota.id), rota);
  assert.deepEqual(await listarRotasSalvas(), [rota]);
});

test('nova data substitui apenas o registro com mesmo ID', async () => {
  const outraRota = { id: 'rota-t2' };
  const atualizada = { ...rota, data_viagem: '2026-11-19' };
  await salvarRotaOffline(outraRota);
  await salvarRotaOffline(rota);
  await salvarRotaOffline(atualizada);
  assert.deepEqual(await listarRotasSalvas(), [outraRota, atualizada]);
});

test('IndexedDB indisponível não é confundido com lista vazia', async () => {
  delete globalThis.indexedDB;
  await assert.rejects(listarRotasSalvas());
});

test('aborto após sucesso do put rejeita e preserva registro anterior', async (t) => {
  await salvarRotaOffline(rota);
  const put = IDBObjectStore.prototype.put;
  let pedidoConcluido = false;
  t.mock.method(IDBObjectStore.prototype, 'put', function (valor) {
    const pedido = put.call(this, valor);
    pedido.addEventListener('success', () => {
      pedidoConcluido = true;
      this.transaction.abort();
    });
    return pedido;
  });
  await assert.rejects(salvarRotaOffline({ ...rota, data_viagem: '2026-11-19' }), { name: 'AbortError' });
  assert.equal(pedidoConcluido, true);
  assert.deepEqual(await obterRotaSalva(rota.id), rota);
});

test('abertura bloqueada por outra conexão rejeita a leitura', async (t) => {
  const abrir = indexedDB.open.bind(indexedDB);
  const banco = await new Promise((resolve, reject) => {
    const pedido = abrir('embarque-amazonia', 1);
    pedido.onsuccess = () => resolve(pedido.result);
    pedido.onerror = () => reject(pedido.error);
  });
  t.mock.method(indexedDB, 'open', (nome) => abrir(nome, 2));
  try {
    await assert.rejects(listarRotasSalvas(), { name: 'InvalidStateError' });
  } finally {
    banco.close();
  }
});
