# Registro de Verificação — Entrega Administrativa e Telas (03/12/2026)

**Data da Verificação:** 01/12/2026  
**Responsável:** César Augusto Borges Ribeiro (`CesarRibeiroab`)  
**Branch:** `main`  
**Ambiente:** Python 3.14.3 | Node.js v24.19.0 | Vite 5.4.21 | Pytest 9.1.1

---

## 1. Inicialização do Banco de Dados

**Comando:** `python database/init_db.py`  
**Saída:**
```text
BANCO DE DADOS RECRIADO E POPULADO COM SUCESSO!
Registros carregados da base (datas relativas à execução de hoje):
  - Localidades: 7
  - Modais (Domínio Regional): 10 (todos os 10 modais cadastrados)
  - Trechos: 11 (IDs canônicos 1-7 e retornos 9-12)
```

---

## 2. Suíte de Testes Automatizados (T4.3)

### 2.1 Backend Python (`pytest`, contagem por arquivo)
* `api/tests/test_route_engine.py`: **22 passed in 7.38s** (`1` novo teste de recarga atômica concorrente além dos 21 existentes).
* `api/tests/test_api.py`: **24 passed in 1.06s** (`2` novos testes: login/JWT/401 e `/modais` + localidades estendidas + coordenadas em `/rotas/{id}`).
* `api/tests/test_admin_api.py`: **5 passed in 1.70s** (401 em rotas protegidas, validações 422/404/409 e corpo malformado, atomicidade em transação, fluxo E2E de escrita/desativação/reativação e aderência ao OpenAPI v1.2).
* `api/tests/test_banco_temp.py`: **1 passed in 0.23s** (prova por hash SHA-256 que `database/embarque.db` não é modificado durante escrita em banco temporário).
* **Total Backend Python:** **52 passed** (todos os testes antigos preservados e passando).

### 2.2 Frontend Node.js (`cd web && npm test`)
**Saída real:**
```text
ℹ tests 20
ℹ suites 0
ℹ pass 20
ℹ fail 0
ℹ duration_ms 136.7925
```
* 4 testes em `api/api.test.js` (`sessao`, `cliente`, `admin`)
* 2 testes em `api/confirmacaoResumo.test.js`
* 1 teste em `api/estados.test.js`
* 1 teste em `fixtures/admin/fixtures.test.js`
* 4 testes em `navegacao/rotas.test.js`
* 4 testes em `utils/imunidade.test.js`
* 4 testes em `utils/timeline.test.js`

**Total Geral da Suíte:** **72 testes automatizados passando** (`52` Python + `20` Node.js).

### 2.3 Build de Produção Frontend (`cd web && npm run build`)
**Saída real:**
```text
vite v5.4.21 building for production...
✓ 59 modules transformed.
dist/index.html                              0.76 kB │ gzip:  0.44 kB
dist/assets/TelaLoginAdmin-JJfJ_Z-v.css      1.81 kB │ gzip:  0.63 kB
dist/assets/TelaConfirmacao-DaggaFVj.css     2.18 kB │ gzip:  0.71 kB
dist/assets/TelaComparar-B1IBoHQO.css        2.86 kB │ gzip:  0.89 kB
dist/assets/TelaFiltros-CHq-t9u0.css         3.90 kB │ gzip:  1.17 kB
dist/assets/index-Cdyee05a.css              18.87 kB │ gzip:  3.96 kB
dist/assets/TelaLoginAdmin-9YmXXuNJ.js       4.00 kB │ gzip:  1.86 kB
dist/assets/TelaComparar-c-w-tM39.js         4.66 kB │ gzip:  1.79 kB
dist/assets/TelaFiltros-tKVEuXht.js          4.71 kB │ gzip:  1.79 kB
dist/assets/TelaConfirmacao-BNejZ4Gd.js      4.74 kB │ gzip:  1.86 kB
dist/assets/TelaDetalheTrecho-CKTtlEXu.js    9.72 kB │ gzip:  3.18 kB
dist/assets/index-FI8_EWH3.js              178.73 kB │ gzip: 56.43 kB
✓ built in 588ms
```

### 2.4 Higiene do Repositório e Preservação de Arquivos dos Colegas
* `git ls-files`: nenhum `.env`, `.db`, `dist/` ou `node_modules/` rastreado.
* `git diff --stat c679c6e..HEAD`: zero alterações em arquivos dos colegas (`database/*`, `TelaFiltros.jsx`, `TelaComparar.jsx`, `TelaDetalheTrecho.jsx`, `TelaDetalheRota.jsx`, `README.md`, `format.js`, `index.css`).

---

## 3. Execução do Roteiro Ponta a Ponta (T4.2 e Seção 8)

### 3.1 Cenários HTTP / API ao Vivo (`uvicorn` com `EMBARQUE_DB_PATH` temporário)
```text
C1 login errado: 401 CREDENCIAIS_INVALIDAS
Login OK: 200 bearer
C2 sem token: 401 NAO_AUTENTICADO
C3 modais: 200 10 ['aereo', 'fluvial', 'rodoviario']
C4 localidades: 200 7 True
C5 origem==destino: 422 PARAMETRO_INVALIDO Campo 'destino_id' deve ser diferente de 'origem_id'.
T4.2 P2 POST /localidades: 201 8 True
T4.2 P3 POST /operadores: 201 5 True
C6/T4.2 P4 POST /trechos: 201 13 {'acao': 'criado', 'atualizado_em': '2026-12-01T21:50:43', 'motor_recarregado': True, 'trechos_ativos_no_motor': 12}
T4.2 P6 GET /rotas nova: 200 1 rota-t13
T4.2 P5 desativar: 200 desativado 11
T4.2 P5 reativar: 200 ativado 12
```
*(Passos 2 a 5 de T4.2 executados via API equivalente ao Swagger porque as telas `A02–A05` dos colegas ainda não constam no repositório.)*

### 3.2 Cenários Interativos no Navegador (Google Chrome via CDP / `chrome-devtools-mcp`)
* **Cenário 7 / T4.2 Passo 1 (`#/admin/login`, A01):**
  * Senha errada (`errada`): exibiu `"E-mail ou senha incorretos."` (HTTP 401 esperado).
  * Senha certa (`admin123`): redirecionou para `#/admin/trechos`, exibindo `"Tela A02 (Painel Geral de Trechos) ainda não integrada"`.
* **Cenário 8 (`#/lab/a06`, A06):**
  * Exibiu badge `"Exemplo local (sem escrita no banco)"`, título `"Trecho criado"`, status `"Motor de rotas recarregado (12 trechos ativos em memória)"` e botões `"Voltar ao painel"` e `"Cadastrar outro trecho"`.
* **Cenário 9 / T4.2 Passo 8 (`#/lab/estados`, P10):**
  * Todas as 6 variantes renderizadas: `"Calculando rotas…"`, `"Nenhuma rota encontrada"`, `"Sem conexão com o servidor"`, `"Serviço indisponível"`, `"Sessão expirada"` e `"Item não encontrado"`.
* **Busca vazia em P01 (`Cametá` → `Alenquer`):** exibiu `"Cametá → Alenquer (0 opções)"` e `EstadoSistema` `"Nenhuma rota encontrada"`.
* **Cenário 10 (P01 com API desligada):** após clicar `"Buscar rotas"`, exibiu `EstadoSistema` `"Sem conexão com o servidor"`, mensagem `"Não foi possível conectar à API. Verifique se o servidor FastAPI está em execução em localhost:8000."` e botão `"Tentar novamente"`.
* **Console:** zero erros de JS não tratados em todo o fluxo.
