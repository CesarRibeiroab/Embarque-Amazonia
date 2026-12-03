function abrirBanco() {
  return new Promise((resolve, reject) => {
    const indexedDB = globalThis.indexedDB;
    if (!indexedDB) throw new Error('IndexedDB indisponível.');

    const pedido = indexedDB.open('embarque-amazonia', 1);
    let bloqueado = false;
    pedido.onupgradeneeded = () => {
      pedido.result.createObjectStore('rotas', { keyPath: 'id' });
    };
    pedido.onerror = () => reject(pedido.error);
    pedido.onblocked = () => {
      bloqueado = true;
      reject(new DOMException('Abertura do IndexedDB bloqueada.', 'InvalidStateError'));
    };
    pedido.onsuccess = () => {
      if (bloqueado) pedido.result.close();
      else resolve(pedido.result);
    };
  });
}

async function executar(modo, operacao) {
  const banco = await abrirBanco();
  try {
    return await new Promise((resolve, reject) => {
      const transacao = banco.transaction('rotas', modo);
      const pedido = operacao(transacao.objectStore('rotas'));
      transacao.oncomplete = () => resolve(pedido.result);
      transacao.onabort = () => reject(transacao.error || new DOMException('Transação abortada.', 'AbortError'));
      transacao.onerror = () => reject(pedido.error || transacao.error);
    });
  } finally {
    banco.close();
  }
}

export async function salvarRotaOffline(rota) {
  await executar('readwrite', (store) => store.put(rota));
}

export function listarRotasSalvas() {
  return executar('readonly', (store) => store.getAll());
}

export function obterRotaSalva(id) {
  return executar('readonly', (store) => store.get(id));
}
