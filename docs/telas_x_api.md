# EMBARQUE AMAZÔNIA — MAPEAMENTO TELAS × API (LACUNAS PARA A SEMANA 2)

Este documento mapeia, campo a campo, os dados e operações exigidos pelas **16 telas do protótipo no Figma (`P01–P10` e `A01–A06`)** frente ao estado real verificado em `11/11/2026` no código (`api/main.py`, `api/engine/route_engine.py`), no banco (`database/schema.sql`, `database/seed.sql`) e no contrato (`docs/openapi.yaml`).

> **Resumo das lacunas (atualizado em 01/12/2026 após entrega de backend WP2):**
> 1. **Localidade e Modais:** `GET /api/v1/localidades` já expõe `tipo`, `codigo_ibge`, `codigo_iata`, `latitude`, `longitude` e `ativo`; `GET /api/v1/modais` implementado. (`latitude` e `longitude` aguardam preenchimento no `database/seed.sql` pelo Fernando).
> 2. **Trecho e Operador:** todos os campos de P06/P07 (`hora_partida`, `hora_chegada_estimada`, offsets, `acomodacoes`, `regime_hidrico_observacao`, `telefone_contato`) e as coordenadas aditivas de mapa (`origem_latitude`, `destino_latitude` etc.) estão implementados na API.
> 3. **Cadastro administrativo (A01–A06):** `POST /api/v1/auth/login` (JWT de demonstração), `GET/POST /api/v1/trechos`, `GET/PATCH /api/v1/trechos/{id}`, `GET/POST /api/v1/operadores` e `POST /api/v1/localidades` com recarga atômica do motor (`motor.recarregar()`) estão **implementados na API**. Faltam apenas `PUT /api/v1/localidades/{id}` e as telas UI `A02–A05` (Fernando/Herbert) e `P08–P09` (Lucas).
> 4. **Uso Offline (P09):** depende exclusivamente do front-end (IndexedDB indexado pelo `id` determinístico `rota-t{ids}`), pois a API é stateless por requisição.

---

## 1. Fluxo do Passageiro (`P01` a `P10`)

| Tela | Campo / Funcionalidade Necessária | Existe hoje na API? | Onde está hoje | Endpoint ou Campo Proposto | Semana Prevista |
|---|---|---|---|---|---|
| **P01 — Home / Busca** | Catálogo / autocomplete de origem e destino | **Sim** | API (`GET /api/v1/localidades?busca=`) | Já atendido por `GET /api/v1/localidades` | Semana 1 (concluído) |
| **P01 — Home / Busca** | Disparo da busca por data e critério | **Sim** | API (`GET /api/v1/rotas`) | Já atendido por `GET /api/v1/rotas?origem=&destino=&data=&criterio=` | Semana 1 (concluído) |
| **P01 — Home / Busca** | Aba "Avisos" / alerta dinâmico de rios | **Não** | Protótipo Figma | Fora do MVP (apenas texto informativo estático no trecho) | Fora do MVP |
| **P02 — Seletor de Localidade** | `id`, `nome`, `uf`, `e_polo_regional` | **Sim** | API (`LocalidadeResponse`) | Já atendido por `GET /api/v1/localidades` | Semana 1 (concluído) |
| **P02 — Seletor de Localidade** | `tipo` (porto, polo_regional, município etc.) e `codigo_iata` | **Não** | Banco (`localidade.tipo`, `codigo_iata`) | Expor `tipo` e `codigo_iata` em `GET /api/v1/localidades` (`LocalidadeResponse`) | Semana 2 |
| **P02 — Seletor de Localidade** | Buscas recentes persistidas | **Não** | Front-end (não implementado) | Persistência local no navegador (`localStorage` / IndexedDB) | Semana 2 |
| **P03 — Filtros e Preferências** | Lista oficial dos 10 modais (`codigo`, `nome`, `categoria`) | **Não** | Banco (`tabela modal`) | Criar endpoint `GET /api/v1/modais` e enumerar os 10 códigos em `openapi.yaml` | Semana 2 |
| **P03 — Filtros e Preferências** | Filtragem da rota por critério e por código de modal | **Sim** | API (`criterio`, `modais`) e Motor | Já atendido por `GET /api/v1/rotas`; adicionar `enum`/lista dos 10 modais no `openapi.yaml` | Semana 1 (filtro) / Semana 2 (enum) |
| **P03 — Filtros e Preferências** | Filtro por conforto mínimo (rede / camarote) | **Não** | Banco (`acomodacao_trecho.tipo`) | Parâmetro opcional `acomodacao` em `GET /api/v1/rotas` | Semana 2 (se priorizado) |
| **P04 — Lista de Resultados** | `id`, `modais`, `preco_total`, `duracao_total_minutos`, `duracao_total_formatada`, `numero_trechos`, `numero_conexoes`, `selo`, `data_atualizacao_iso`, `dias_desde_atualizacao` | **Sim** | API (`OpcaoRotaResponse`) | Já atendido por `GET /api/v1/rotas` | Semana 1 (concluído) |
| **P04 — Lista de Resultados** | Horário previsto de chegada da rota completa (`hora_partida`, `chegada_estimada`, `chegada_dia_offset`, `chegada_estimada_iso`) | **Sim (Entrega 19/11)** | Motor e API (`OpcaoRotaResponse`) | Atendido em `GET /api/v1/rotas` e `GET /api/v1/rotas/{id}` conforme contrato `docs/contrato_telas_19-11.md` | Semana 2 (19/11) |
| **P05 — Comparador de Rotas** | Atributos comparáveis lado a lado (`preco_total`, `duracao_total_minutos`, `numero_conexoes`, `modais`, `selo`, `dias_desde_atualizacao`) | **Sim** | API (`OpcaoRotaResponse`) | Já atendido pelo retorno de `GET /api/v1/rotas` no front-end | Semana 2 (UI em `web/`) |
| **P06 — Detalhe da Rota** | Consulta direta de uma rota pelo ID (`GET /api/v1/rotas/{id}`) | **Sim (Entrega 19/11)** | API (`main.py`) e Motor | Implementado `GET /api/v1/rotas/{id}` com busca de alternativas para cálculo consistente de selos | Semana 2 (19/11) |
| **P06 — Detalhe da Rota** | Tempo de espera/conexão entre trechos consecutivos | **Sim (Entrega 19/11)** | Trecho (`TrechoResponse.intervalo_conexao_minutos`) | Exposto como `intervalo_conexao_minutos` após cada trecho intermediário (`null` no último) | Semana 2 (19/11) |
| **P07 — Detalhe do Trecho** | `operador_nome`, `modal_nome`, `modal_codigo`, `modal_categoria`, `terminal_origem_nome`, `terminal_destino_nome`, `duracao_minutos`, `tarifa_reais`, `data_ultima_atualizacao` | **Sim** | API (`TrechoResponse`) | Já atendido dentro de `rotas[].trechos[]` e `rotas/{id}.trechos[]` | Semana 1 / Semana 2 |
| **P07 — Detalhe do Trecho** | Hora de saída (`hora_partida`), chegada (`hora_chegada_estimada`), offsets de dias (`partida_dia_offset`, `chegada_dia_offset`), frequência (`frequencia_descricao`) e máscara (`dias_semana_mask`) | **Sim (Entrega 19/11)** | Trecho (`TrechoResponse`) | Expostos no primeiro horário ativo do trecho conforme nomes do card do Trello | Semana 2 (19/11) |
| **P07 — Detalhe do Trecho** | Acomodações disponíveis com tipo, `regime` e valor (`acomodacoes`) | **Sim (Entrega 19/11)** | Trecho (`TrechoResponse.acomodacoes[]`) | Exposta lista `acomodacoes` com `tipo`, `regime`, `valor_total_reais` e `descricao` | Semana 2 (19/11) |
| **P07 — Detalhe do Trecho** | Observação de regime hídrico (`regime_hidrico_observacao`) | **Sim (Entrega 19/11)** | Trecho (`TrechoResponse.regime_hidrico_observacao`) | Exposto o campo `regime_hidrico_observacao` em `TrechoResponse` | Semana 2 (19/11) |
| **P07 — Detalhe do Trecho** | Telefone de contato do operador (`telefone_contato`) | **Sim (Entrega 19/11)** | Trecho (`TrechoResponse.telefone_contato`) | Exposto campo `telefone_contato` (lido de `operador.telefone_contato`) | Semana 2 (19/11) |
| **P08 — Mapa da Rota** | Coordenadas geográficas (`latitude`, `longitude`) das localidades | **Não** | Coluna no Banco (`localidade`, 0/7 preenchidas no seed) | Popular coordenadas via fonte oficial (IBGE/OSM) e expor em `LocalidadeResponse` | Semana 2 |
| **P08 — Mapa da Rota** | Traçado vetorial com hidrografia amazônica | **Não** | Protótipo Figma | Fora do MVP (ou marcador simples ligando coordenadas das localidades) | Fora do MVP |
| **P09 — Rotas Salvas / Offline** | Persistência local e consulta offline sem rede | **Não** | Front-end (não implementado; `id` determinístico já existe na API) | Armazenamento no navegador via **IndexedDB** indexado por `OpcaoRota.id` (`rota-t{ids}`) | Semana 2 (`web/`) |
| **P10 — Estados do Sistema** | Estado vazio (`200`, `rotas: []`), erros (`404`, `422` `ErroPadrao`, `503`) | **Sim** | API (`main.py`) e UI inicial (`App.jsx`) | Já atendido na API; estender estados visuais dedicados em `web/` | Semana 1 (parcial) / Semana 2 |

---

## 2. Fluxo Administrativo e Cadastro (`A01` a `A06`)

| Tela | Campo / Funcionalidade Necessária | Existe hoje na API? | Onde está hoje | Endpoint ou Campo Proposto | Semana Prevista |
|---|---|---|---|---|---|
| **A01 — Login Administrativo** | Autenticação de operador/moderador com token JWT | **Sim (Entrega 03/12)** | `api/auth.py` e `api/main.py` (`POST /api/v1/auth/login`) | Credencial de demonstração via env e `exigir_admin` nas rotas protegidas | Semana 2 (03/12) |
| **A02 — Painel de Trechos** | Listagem administrativa completa (`GET /api/v1/trechos` com filtros `operador_id`, `ativo`, `busca`) | **Sim (Entrega 03/12)** | `api/main.py` e `api/repositorio.py` | Implementado `GET /api/v1/trechos` com `dias_desde_atualizacao` e `desatualizado` | Semana 2 (03/12) |
| **A02 — Painel de Trechos** | Edição, desativação ou remoção lógica de trecho | **Sim (Entrega 03/12)** | `api/main.py` (`PATCH /api/v1/trechos/{id}`) | Suporte a atualização parcial, substituição de listas e `ativo: true/false` | Semana 2 (03/12) |
| **A03 — Cadastro de Trecho** | Inserção/leitura de trecho (`POST /api/v1/trechos` e `GET /api/v1/trechos/{id}`) + horários + acomodações | **Sim (Entrega 03/12)** | `api/main.py` e `api/repositorio.py` | Grava `trecho`, `horario_operacao` e `acomodacao_trecho` na mesma transação | Semana 2 (03/12) |
| **A04 — Cadastro de Operador** | Listagem e inserção de operador/cooperativa e vínculo N:N `operador_modal` | **Sim (Entrega 03/12)** | `api/main.py` (`GET / POST /api/v1/operadores`) | Lista e grava `operador` + `operador_modal` com validações | Semana 2 (03/12) |
| **A04 — Cadastro de Operador** | Upload de documento comprovante de outorga | **Não** | Protótipo Figma | Fora do MVP (registrar apenas número/órgão emissor em `operador_modal`) | Fora do MVP |
| **A05 — Cadastro de Localidade** | Inserção de localidade (`POST /api/v1/localidades`) | **Sim (Entrega 03/12)** | `api/main.py` e `api/repositorio.py` | Implementado `POST /api/v1/localidades` (falta apenas `PUT /localidades/{id}` se necessário) | Semana 2 (03/12) |
| **A05 — Cadastro de Localidade** | Vínculo / Ponto de Transbordo como entidade própria com distância | **Não** | Protótipo Figma | Fora do MVP (conexão representada pelo intervalo temporal entre trechos) | Fora do MVP |
| **A06 — Confirmação e Auditoria** | Recarga automática/atômica do grafo em memória após gravação no SQLite | **Sim (Entrega 03/12)** | Motor (`motor.recarregar()` com `threading.RLock`) | Chamado após cada commit em `/trechos`, `/localidades` e `/operadores`, devolvendo `auditoria` | Semana 2 (03/12) |
