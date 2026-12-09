# Embarque Amazônia — Hub Multimodal de Transportes para a Amazônia Legal

Plataforma digital para planejamento, roteamento e comparação de trajetos multimodais na Amazônia Legal, integrando transporte fluvial (barcos regionais, voadeiras, balsas), rodoviário e aéreo regional.

Desenvolvido no âmbito do **Projeto Integrado II** — Bacharelado em Ciência da Computação, **CESUPA** (Centro Universitário do Estado do Pará).

---

## 👥 Equipe do Projeto

* **César Augusto Borges Ribeiro** — Coordenação geral, contrato OpenAPI, motor de rotas, API REST e artigo
* **Fernando César Mourão Fonseca** — Modelagem relacional, banco SQL, área de cadastro e resumo
* **Herbert Aciolly Leão de Jesus** — Design system, interface mobile do passageiro (P01–P04) e plano de testes
* **Lucas Barros Mutran** — Interface de comparação/offline (P05–P10) e seções metodológicas do artigo

---

## 🏗️ Estrutura do Repositório (Mono-repo)

```text
.
├── api/                          # API REST em Python / FastAPI e Motor de Rotas
│   ├── engine/
│   │   └── route_engine.py       # Motor de cálculo em grafo multimodal (máx. 3 trechos e 5 opções)
│   ├── tests/
│   │   ├── test_route_engine.py  # Testes do motor (rotas, conexões, datas e recarga)
│   │   └── test_api.py           # Testes HTTP com TestClient e validação de contrato
│   ├── main.py                   # API de consulta e cadastro
│   └── requirements.txt          # Dependências com versões fixadas
├── database/                     # Modelagem de dados e scripts SQL
│   ├── schema.sql                # Esquema físico normalizado (SQLite local; PostgreSQL previsto)
│   ├── seed.sql                  # Seed ilustrativo (10 modais, 7 localidades, 11 trechos, datas relativas)
│   ├── init_db.py                # Apaga e recria embarque.db aplicando schema.sql e seed.sql
│   └── mostrar_dados.py          # Utilitário somente leitura para inspecionar localidades, trechos e acomodações
├── docs/                         # Documentação formal e especificações do projeto
│   ├── openapi.yaml              # Contrato OpenAPI 3.1 com exemplos canônicos
│   ├── artigo.md                 # Texto acadêmico (Seção 1, Referências e Declaração de IA)
│   ├── contrato_telas_19-11.md   # Especificação e alinhamento do contrato da tela P06 e endpoints
│   ├── decisoes.md               # Decisões de MVP, stack e roteiro de apresentação
│   ├── diagramas_database.md     # Diagramas Mermaid (ERD, topologia do seed e fluxo de dados)
│   ├── escopo_requisitos.md      # Escopo, glossário, dados de exemplo e kit de estilo
│   ├── inventario_telas.md       # Inventário das 16 telas (prototipadas no Figma) e estado atual
│   ├── telas_x_api.md            # Mapeamento de lacunas telas × API para a Semana 2
│   ├── verificacao_12-11.md      # Registro de execução verificada em clone limpo (12/11)
│   ├── verificacao_19-11.md      # Registro de verificação ponta a ponta e auditoria da entrega (19/11)
│   └── verificacao_03-12.md      # Registro de verificação dos entregáveis da devolutiva de 03/12
└── web/                          # React + Vite: busca, itinerários, mapa e rotas salvas
    ├── src/
    │   ├── components/
    │   │   ├── TelaFiltros.jsx     # Componente P03: critérios, chips de 10 modais, preço e acomodações
    │   │   ├── TelaFiltros.css     # Estilos da tela P03 (mobile first)
    │   │   ├── BarraComparacao.jsx # Barra fixa inferior com botão dinâmico "Comparar (n)"
    │   │   ├── SugestoesLocalidades.jsx # Tags e ícones por tipo de localidade (cidade, porto, aeroporto)
    │   │   ├── TelaComparar.jsx    # Componente P05: tabela comparativa de até 3 rotas com destaque
    │   │   ├── TelaComparar.css    # Estilos da tela P05 com rolagem horizontal em 360px
    │   │   ├── TelaDetalheRota.jsx # P06: itinerário, conexões e gravação local
    │   │   ├── TelaDetalheRota.css # Estilos compartilhados de P06, P08 e P09
    │   │   ├── TelaDetalheTrecho.jsx # P07: acomodações, avisos sazonais e contato
    │   │   ├── TelaMapaRota.jsx    # P08: mapa de localidades do itinerário
    │   │   ├── TelaRotasSalvas.jsx # P09: consulta de itinerários no IndexedDB
    │   │   └── admin/              # A01 (login), A02 (painel), A03 (trecho), A04 (operador), A05 (localidade), A06 (confirmação) e AdminLayout.css
    │   ├── fixtures/
    │   │   └── rota1_opcao_c.js    # Dados fixos do laboratório P06
    │   ├── hooks/
    │   │   └── useComparacao.js    # Hook desacoplado de seleção e limite de comparação (2 a 3 rotas)
    │   ├── utils/
    │   │   ├── format.js           # Formatação pt-BR, duração, conexões, recência, dias da semana e selos
    │   │   ├── timeline.js         # Montagem de eventos da linha do tempo e intervalos de conexão
    │   │   ├── mapaRota.js         # Paradas, segmentos e projeção geográfica
    │   │   └── offlineDb.js        # Gravação e leitura de itinerários em IndexedDB
    │   ├── App.jsx                 # Tela P04 (busca multimodal, filtros integrados, seleção e deep links)
    │   ├── Navegacao.jsx           # Navegação por hash, incluindo #/mapa e #/salvas
    │   ├── index.css               # Folha de estilos base com tokens do projeto
    │   └── main.jsx                # Ponto de entrada React (renderiza Navegacao)
    ├── index.html                  # HTML raiz e carregamento de fonte (Inter)
    ├── package.json                # Dependências, scripts Vite/React e runner de testes (node --test)
    ├── package-lock.json           # Lockfile reproduzível (npm registry)
    ├── vite.config.js              # Configuração do servidor local (localhost)
    └── README.md                   # Instruções e notas específicas do front-end
```

> [!NOTE]
> **Estratégia de Banco:** SQLite em desenvolvimento local; PostgreSQL 15+ previsto para homologação. O arquivo binário local (`database/embarque.db`) é gerado dinamicamente por `python database/init_db.py` e mantido fora do Git via `.gitignore`.
> **Natureza dos Dados:** Todos os horários, tarifas, operadores e rotas do `seed.sql` e dos exemplos são **dados ilustrativos** para validação do sistema.
> **Contrato:** `docs/openapi.yaml` contém exemplos para o Prism. O catálogo executado pelo FastAPI está em `/openapi.json` e no Swagger UI (`/docs`).

---

## ⚙️ Como o Sistema Funciona

O fluxo ponta a ponta conecta banco relacional local, motor de roteamento em memória, API REST e interface web sem dependência de caminhos absolutos de máquina:

1. **Banco (`database/`):** O seed SQLite inclui 7 localidades (todas com coordenadas geográficas `latitude`/`longitude`), 10 modais, 4 operadores e 11 trechos (IDs `1–7` e `9–12`). Os horários usam uma máscara por dia da semana, e a recência é relativa à data de criação da base.
2. **Motor (`api/engine/route_engine.py`):** Carrega o horário ativo de menor partida por trecho. A busca confere a máscara desse horário para a data consultada e aplica o filtro de modais. A DFS combina até 3 trechos sem revisitar localidades e soma o tempo de conexão no mesmo dia. O motor gera IDs pelos trechos (ex.: `rota-t3-t4`), ordena por tempo, custo ou recência e retorna até 5 opções. A recarga monta novas estruturas e as troca sob lock.
3. **API REST (`api/main.py`):** Inicializa o motor no evento `lifespan`, habilita CORS para o front-end local (`http://localhost:5173`, `http://127.0.0.1:5173`, `http://localhost:3000` ou `CORS_ORIGINS`), normaliza erros de validação no schema `ErroPadrao` (`HTTP 422` para parâmetros ausentes/inválidos, regex de identificador de rota ou origem igual ao destino; `404` para localidade ou rota inexistente; `503` se `embarque.db` não tiver sido gerado) e expõe:
   * **Públicas:** `GET /modais`, `GET /localidades`, `GET /rotas`, `GET /rotas/{id}` e `POST /auth/login`.
   * **Com Bearer:** `POST /localidades`, `GET /operadores`, `POST /operadores`, `GET /trechos`, `POST /trechos`, `GET /trechos/{id}` e `PATCH /trechos/{id}`.
   * São 12 operações sob o prefixo `/api/v1`.
4. **Cliente Web (`web/`):** Interface React + Vite em `http://localhost:5173` gerenciada por roteamento leve baseado em hash (`Navegacao.jsx`), permitindo navegação sem dependências externas complexas:
   * `#/`: Busca e listagem de rotas (`App.jsx`) com autocomplete de localidades, filtros de modais/critérios, cartões com expansão e botão "Ver detalhes da rota".
   * `#/rota/<id>`: P06 exibe o itinerário e oferece um mapa e a gravação de uma cópia local. `#/rota/<id>?salva=1` lê exclusivamente a cópia gravada.
   * `#/mapa?rota=<id>&data=<AAAA-MM-DD>`: P08 exibe o mapa e o roteiro textual do itinerário selecionado.
   * `#/salvas`: P09 lista os itinerários gravados no IndexedDB deste navegador.
   * `#/lab/p06`: Laboratório com dados fixos da opção C, sem API e sem gravação.
   * `#/admin/*`: Fluxo administrativo completo (**A01** login, **A02** painel de trechos, **A03** cadastro/edição de trecho, **A04** operadores, **A05** localidades e **A06** confirmação). `#/lab/a06` demonstra a confirmação com dados do laboratório.

---

## 🚀 Como Executar o Projeto do Zero

### Pré-requisitos
* **Git** para clonar o repositório
* **Python 3.10+** com `pip` e `venv` (testes executados com Python 3.15.2)
* **Node.js 18+ / npm** (testes executados com Node.js 22.23.1 e npm 10.9.8) para o front-end e Prism CLI

### 1. Clonar o Repositório
```bash
git clone https://github.com/CesarRibeiroab/Embarque-Amazonia.git
cd Embarque-Amazonia
```

### 2. Criar Ambiente Virtual Python e Instalar Dependências
Na raiz do repositório:

```bash
python -m venv .venv
```

Ative o ambiente virtual de acordo com seu sistema/terminal e instale as dependências da API:

* **Windows (PowerShell):**
  ```powershell
  .\.venv\Scripts\Activate.ps1
  pip install -r api/requirements.txt
  ```
* **Windows (Prompt de Comando / CMD):**
  ```cmd
  .\.venv\Scripts\activate.bat
  pip install -r api/requirements.txt
  ```
* **Linux / macOS:**
  ```bash
  source .venv/bin/activate
  pip install -r api/requirements.txt
  ```

*(Mantenha o `.venv` ativado nos passos Python seguintes.)*

### 3. Inicializar e Inspecionar a Base de Dados
Em uma instalação nova ou cópia descartável, crie `database/embarque.db` com `schema.sql` e `seed.sql`:

```bash
python database/init_db.py
```
*Saída esperada:* `BANCO DE DADOS RECRIADO E POPULADO COM SUCESSO!` (**7 localidades, 10 modais, 11 trechos** — IDs canônicos 1–7 e retornos 9–12).

> [!IMPORTANT]
> `init_db.py` apaga e recria o banco de destino. Não execute sobre uma base que queira preservar. Para alinhar a recência ao dia da demonstração, use um banco descartável.

Para visualizar todas as localidades, trechos (com dias da semana por extenso e recência) e acomodações no terminal em modo somente leitura:

```bash
python database/mostrar_dados.py
```

### 4. Executar a Suíte de Testes Automatizados
As execuções passaram com **93 testes automatizados**: **53 em Python** e **40 em Node.js**. A verificação em navegador não faz parte dessa contagem.

Na raiz, com o ambiente Python ativo e o banco ilustrativo inicializado:

```bash
python -m pytest api/tests -q
```

Os testes do motor usam o banco relativo ao repositório. Para preservar uma base existente, rode a suíte Python em uma cópia descartável com `api/`, `database/{init_db.py,schema.sql,seed.sql}` e `docs/openapi.yaml`.

Para executar a suíte web a partir da raiz:

```bash
cd web
npm ci
npm test
npm run build
```

### 5. Executar o Servidor FastAPI
Na raiz do repositório (com o `.venv` ativo e o banco `database/embarque.db` já inicializado):

```bash
uvicorn api.main:app --port 8000
```
*(Opcional: caso tenha copiado `.env.example` para `.env` na raiz para definir `DATA_REFERENCIA` ou `CORS_ORIGINS`, inicie com `uvicorn api.main:app --port 8000 --env-file .env` ou exporte as variáveis no shell.)*

Com o servidor ativo:
* **Swagger UI Interativa:** `http://localhost:8000/docs`
* **Esquema OpenAPI da API:** `http://localhost:8000/openapi.json`
* **Busca de Rotas (Belém → Manaus, sexta 20/11/2026):** `http://localhost:8000/api/v1/rotas?origem=Belém&destino=Manaus&data=2026-11-20`
* **Detalhe de Rota (Belém → Manaus via Santarém):** `http://localhost:8000/api/v1/rotas/rota-t3-t4?data=2026-11-20`
* **Catálogo / Autocomplete de Localidades:** `http://localhost:8000/api/v1/localidades?busca=bele`

### 6. Executar o Front-End Web (React + Vite)
Com o servidor FastAPI ativo em outro terminal (ou usando o Prism mock no passo 7), abra um terminal na raiz do projeto:

```bash
cd web
npm ci  # pule se as dependências já foram instaladas no passo 4
npm run dev
```
Acesse no navegador em host local: `http://localhost:5173`.

Rotas disponíveis via hash navigation:
* **Busca e Listagem de Rotas (P04):** `http://localhost:5173/#/`
* **Critérios e Filtros Avançados (P03):** `http://localhost:5173/#/filtros`
* **Comparação Lado a Lado (P05):** `http://localhost:5173/#/comparar`
* **Itinerário (P06):** `http://localhost:5173/#/rota/rota-t3-t4?data=2026-11-20`
* **Detalhe do trecho (P07):** abra um trecho em P06; `#/trecho/4` também tem demonstração isolada.
* **Mapa (P08):** `http://localhost:5173/#/mapa?rota=rota-t3-t4&data=2026-11-20`
* **Rotas salvas (P09):** `http://localhost:5173/#/salvas`
* **Laboratório P06:** `http://localhost:5173/#/lab/p06` usa uma fixture, não seus itinerários salvos.
* **Administração:** `#/admin/login` (A01), `#/admin/trechos` (A02), `#/admin/trechos/novo` e `#/admin/trechos/<id>` (A03), `#/admin/operadores` (A04), `#/admin/localidades` (A05) e `#/admin/confirmacao` (A06). Use `#/lab/a06` para a demonstração da confirmação. Na tela inicial (`#/`), há o atalho **Área Administrativa** para acesso direto ao login.

#### Roteiro de demonstração

1. Com o FastAPI ativo, busque **Belém para Manaus** em **20/11/2026**. A pesquisa retorna três opções. Para compará-las, marque **Comparar** e abra **Comparar (3)**.
2. Abra o itinerário da opção combinada (`rota-t3-t4`). Confira os dois trechos e a conexão de **4 h 40 min (280 min)** em Santarém. Abra o trecho fluvial para ver as acomodações e o aviso sazonal.
3. Em P06, abra **Ver no mapa**. Confira Belém, Santarém e Manaus e as ligações aérea e fluvial. Use **Voltar ao itinerário**.
4. Em P06, selecione **Salvar para consulta offline**. Após a confirmação, abra **Rotas salvas**.
5. Desligue apenas o FastAPI. Mantenha o Vite ativo e use o mesmo navegador e endereço do front-end. Recarregue `#/salvas` e escolha **Abrir itinerário**. P06 mostra a cópia local, com data, trechos e conexão. O mapa também pode ser aberto a partir da cópia.

Comandos adicionais no front-end:
* Executar testes unitários: `npm test`
* Validar bundle de produção (gera `web/dist/` ignorado no Git): `npm run build`
* Para apontar o front-end para outro endereço (como o Prism CLI na porta `4010`), crie `web/.env` com `VITE_API_BASE_URL=http://127.0.0.1:4010/api/v1` (padrão: `http://localhost:8000/api/v1`).

### 7. Opcional: Executar o Mock Server da API (Prism CLI)
Para testar respostas simuladas diretamente a partir do contrato `docs/openapi.yaml` (sem precisar de Python/SQLite):

```bash
npx @stoplight/prism-cli mock docs/openapi.yaml --port 4010
```
* **Localidades:** `http://127.0.0.1:4010/api/v1/localidades`
* **Rota 1 (Belém → Manaus):** enviar cabeçalho HTTP `Prefer: example=rota_1_belem_manaus` em `http://127.0.0.1:4010/api/v1/rotas?origem=Belém&destino=Manaus`
* **Rota 2 (Manaus → Tefé):** enviar cabeçalho HTTP `Prefer: example=rota_2_manaus_tefe` em `http://127.0.0.1:4010/api/v1/rotas?origem=Belém&destino=Manaus`
* **Detalhe Rota 1 Opção C (Belém → Manaus via Santarém):** `http://127.0.0.1:4010/api/v1/rotas/rota-t3-t4`

> [!WARNING]
> **Mock Estático:** O servidor Prism devolve **exemplos estáticos** pré-definidos no contrato OpenAPI. Alterar parâmetros na query string (`origem`, `destino`, `criterio`, `data`) **não altera** a resposta retornada pelo mock. O roteamento dinâmico e o detalhe com cálculo de datas são executados pelo servidor FastAPI + `route_engine.py`.

### Variáveis de Ambiente (Opcional)
Consulte `.env.example` na raiz do repositório:
* `DATA_REFERENCIA`: data `YYYY-MM-DD` usada como referência de recência pela API e por `mostrar_dados.py` (vazio = data do sistema).
* `CORS_ORIGINS`: lista separada por vírgulas de origens aceitas pelo FastAPI (padrão: `http://localhost:5173,http://127.0.0.1:5173,http://localhost:3000`).
* `VITE_API_BASE_URL` (em `web/.env`): URL base consumida pelo front-end Vite (padrão: `http://localhost:8000/api/v1`).

---

## 📜 Regras de Negócio e Limitações Conhecidas

### Regras implementadas
1. **Critérios de comparação:** `menor_tempo`, `menor_custo` e `mais_confiavel` (menor número de dias desde `data_ultima_atualizacao`), retornando **até 5 opções ordenadas**.
2. **Selos visuais:** `Menor custo`, `Menor tempo` e `Mais confiável` são atribuídos apenas quando existem **2 ou mais opções** na resposta. O selo `Desatualizado` é aplicado sempre que algum trecho superar **30 dias** sem atualização (mesmo em opção única). Na consulta detalhada de uma rota específica (`/rotas/{id}`), os selos são calculados considerando todo o conjunto de opções viáveis para o mesmo par origem-destino, garantindo consistência com a busca.
3. **Validação temporal e erros:** Conexões onde a partida subsequente é anterior à chegada são descartadas. Parâmetros ausentes ou inválidos retornam HTTP `422` no schema `ErroPadrao` (`PARAMETRO_INVALIDO`); localidades inexistentes e rotas não encontradas retornam `404` (`LOCALIDADE_NAO_ENCONTRADA` / `ROTA_NAO_ENCONTRADA`); ausência do banco retorna `503` (`BANCO_INDISPONIVEL`).
4. **Enriquecimento do Detalhe da Rota:** Para a tela P06, cada trecho inclui horários formatados, chegada estimada com offset de dias (`+1 dia`), ISO timestamps, intervalos de conexão (`intervalo_conexao_minutos`), acomodações disponíveis (com tarifa e taxa de leito) e telefone de contato do operador.

### Limitações conhecidas
* O dia da semana da `data` consultada é verificado em **todos os trechos** da rota usando a mesma data de partida de referência.
* A conexão entre trechos é calculada pela diferença de horário no **mesmo dia** (`hora_partida - hora_chegada >= 0`), sem modelagem de pernoite/virada de dia em escala.
* O motor carrega apenas o horário ativo de menor partida por trecho. Se a máscara dele não aceitar a data consultada, não tenta outro horário.
* Não há conversão ou ajuste entre **fusos horários** (ex.: Belém em UTC-3 e Manaus em UTC-4).
* O campo `chegada_estimada_iso` omite o sufixo de fuso horário.
* As linhas do mapa ligam referências geográficas de localidades, não terminais nem traçados reais. Se faltar coordenada em uma extremidade, o trecho continua no roteiro textual, mas não recebe linha no mapa.
* Uma gravação por ID de rota: salvar a mesma sequência de trechos em outra data substitui a cópia anterior. O IndexedDB pertence ao navegador e à origem do front-end. A consulta com a API desligada exige que os arquivos do front-end continuem acessíveis. Não há sincronização nem cache de instalação do aplicativo.
* Horários, preços, operadores e contatos do seed são ilustrativos. O sistema não vende passagens nem processa pagamentos. Todas as **16 telas** do protótipo (`P01–P10` e `A01–A06`) estão integradas na interface web.
