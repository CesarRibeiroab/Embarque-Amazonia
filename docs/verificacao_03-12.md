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


---

## 4. Verificação complementar — A04, A05 e Layout Administrativo

**Data da verificação:** 02/12/2026
**Responsável:** Herbert
**Branch:** `feat/admin-a04-a05`
**Ambiente:** macOS, Safari, React/Vite, FastAPI e SQLite.

### 4.1 Arquivos implementados

- `web/src/components/admin/TelaCadastroOperador.jsx`
- `web/src/components/admin/TelaCadastroLocalidade.jsx`
- `web/src/components/admin/AdminLayout.css`

### 4.2 Testes manuais realizados

| ID | Cenário | Resultado |
|---|---|---|
| TM01 | Acesso às rotas administrativas protegidas | Aprovado |
| TM02 | Login com credenciais válidas | Aprovado |
| TM03 | Carregamento dos modais na A04 | Aprovado |
| TM04 | Carregamento das localidades na A04 | Aprovado |
| TM05 | Cadastro de operador pela API | Aprovado |
| TM06 | Vínculo de dois modais ao mesmo operador | Aprovado |
| TM07 | Registro e órgão emissor por modal | Aprovado no fluxo de cadastro |
| TM08 | Cadastro da localidade Óbidos/PA | Aprovado |
| TM09 | Envio de latitude e longitude | Aprovado |
| TM10 | Cadastro de localidade duplicada | Aprovado |
| TM11 | Validação de campos obrigatórios na A05 | Aprovado |
| TM12 | Redirecionamento da A04 para A06 | Aprovado |
| TM13 | Redirecionamento da A05 para A06 | Aprovado |
| TM14 | Exibição da confirmação e auditoria na A06 | Aprovado |
| TM15 | Responsividade da A04 | Aprovado |
| TM16 | Responsividade da A05 | Aprovado |
| TM17 | Ausência de overflow horizontal na A04 e A05 | Aprovado no teste visual |
| TM18 | Navegação por teclado e foco visível na A05 | Aprovado |

### 4.3 Dados utilizados nos testes

**Localidade:**

- Nome: Óbidos
- UF: PA
- Tipo: municipio
- Código IBGE: 1505106
- Latitude: -1.901667
- Longitude: -55.518056

**Operador fictício:**

- Razão social: Amazônia Transporte Teste Ltda
- Nome fantasia: Amazônia Transporte
- Tipo: empresa_regular
- Cidade-base: Óbidos/PA
- Modal 1: Barco regional
- Registro: TESTE-001
- Órgão emissor: ANTAQ
- Modal 2: Ônibus
- Registro: TESTE-002
- Órgão emissor: ANTT

## 5. Roteiro Geral de Testes Manuais

### 5.1 Fluxo do Passageiro — P01 a P10

| Tela | Procedimento | Resultado esperado |
|---|---|---|
| P01 | Informar origem, destino, data e critério; buscar rotas | Apresentar resultados compatíveis com a consulta |
| P02 | Pesquisar uma localidade pelo nome | Exibir sugestões com nome, UF e identificação da localidade |
| P03 | Alterar critérios e selecionar modais | Aplicar os filtros selecionados à consulta |
| P04 | Consultar a lista de resultados | Exibir até cinco opções com preço, duração, modais, conexões e recência |
| P05 | Selecionar duas ou três rotas | Exibir comparação de preços, duração, conexões, modais e recência |
| P06 | Abrir uma rota | Exibir a sequência de trechos e informações operacionais |
| P07 | Selecionar um trecho | Exibir operador, terminais, horários, tarifa e informações disponíveis |
| P08 | Abrir o mapa da rota | Exibir as localidades com coordenadas disponíveis e tratar coordenadas ausentes |
| P09 | Salvar uma rota e consultar sem conexão | Recuperar os dados armazenados localmente em IndexedDB |
| P10 | Simular carregamento, ausência de rotas e erros | Exibir estados apropriados e mensagens compreensíveis |

### 5.2 Fluxo Administrativo — A01 a A06

| Tela | Procedimento | Resultado esperado |
|---|---|---|
| A01 | Testar credenciais válidas e inválidas | Autenticar ou apresentar mensagem de erro |
| A02 | Consultar o painel e acessar ações administrativas | Listar trechos e disponibilizar as ações previstas |
| A03 | Criar, editar, desativar e reativar um trecho | Persistir os dados e atualizar o motor de rotas |
| A04 | Cadastrar operador com múltiplos modais | Persistir operador e respectivos vínculos N:N |
| A05 | Cadastrar localidade com coordenadas | Persistir localidade e permitir sua utilização no sistema |
| A06 | Concluir uma operação administrativa | Exibir confirmação, resumo e informações de auditoria |

### 5.3 Testes de responsividade

Resoluções de referência:

- Mobile: 360 x 800 px.
- Tablet: 768 x 1024 px.
- Desktop: 1440 x 1024 px.

Checklist aplicável às telas:

- [ ] Ausência de overflow horizontal da página.
- [ ] Campos e botões completamente visíveis.
- [ ] Adaptação dos formulários ao tamanho da tela.
- [ ] Textos legíveis e sem sobreposição.
- [ ] Imagens e componentes dentro dos limites da interface.
- [ ] Preservação do fluxo mobile dos passageiros.
- [ ] Utilização adequada do espaço no fluxo administrativo.

### 5.4 Testes de acessibilidade

- [ ] Navegação por teclado utilizando Tab e Shift+Tab.
- [ ] Indicador de foco visível.
- [ ] Rótulos associados aos campos dos formulários.
- [ ] Contraste adequado entre texto e fundo.
- [ ] Mensagens de erro compreensíveis.
- [ ] Identificação dos campos obrigatórios.
- [ ] Botões com área de interação adequada.
- [ ] Ordem lógica dos elementos interativos.
- [ ] Compatibilidade básica com leitores de tela.

### 5.5 Testes complementares de integração

- [ ] Verificar requisições sem autenticação.
- [ ] Verificar tratamento de sessão expirada.
- [ ] Verificar comportamento com API indisponível.
- [ ] Verificar dados inválidos nos formulários.
- [ ] Verificar persistência dos vínculos operador-modal.
- [ ] Verificar limites de latitude e longitude.
- [ ] Verificar formatos dos códigos IBGE e IATA.
- [ ] Conferir validações dos formulários com o OpenAPI.
- [ ] Verificar recarga do motor após operações administrativas.
- [ ] Executar novamente os testes automatizados.
- [ ] Executar build de produção.

### 5.6 Padronização visual

A base AdminLayout.css utiliza os tokens definidos em index.css:

- Tipografia: Inter.
- Cor primária: #1B5E3F.
- Cor secundária: #1F6FB2.
- Cor de fundo: #F7F8F7.
- Cor de texto: #1A1A1A.
- Cor de borda: #D1D5DB.
- Cor de sucesso: #2E7D32.
- Cor de alerta: #F2A900.
- Cor de erro: #C62828.

O layout permite largura máxima de 1440px no fluxo
administrativo das telas que utilizam a classe admin-layout,
preservando a configuração original do fluxo de passageiros.

### 5.7 Pendências de validação

- Conferir fidelidade visual ao protótipo no Figma.
- Integrar os estilos compartilhados às demais telas administrativas.
- Executar os testes gerais P01–P10 e A01–A06.
- Revisar a Seção 4 dos artigos anônimo e identificado.
- Reexecutar a suíte automatizada após a integração.

Os resultados da seção 4 correspondem às verificações
manuais realizadas nesta branch. Os demais cenários
constituem o roteiro de validação geral e não representam
testes já executados nesta etapa.


## 6. Reexecução dos Testes Automatizados

**Data:** 02/12/2026
**Branch:** feat/admin-a04-a05

| Verificação | Resultado |
|---|---|
| Backend Python (pytest) | 52 aprovados |
| Frontend Node.js | 20 aprovados |
| Total | 72 aprovados, zero falhas |
| Build de produção | 62 módulos compilados em 400 ms |

A suíte de testes existente permaneceu integralmente
aprovada após a implementação das telas A04, A05
e da base compartilhada AdminLayout.css.

O build de produção confirmou a compilação das duas
novas telas administrativas e de seus estilos.

Foi registrado um aviso de depreciação relacionado
ao Starlette TestClient, sem impacto nos resultados.
