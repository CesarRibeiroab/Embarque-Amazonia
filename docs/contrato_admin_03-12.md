# Contrato de Integração — Painel Administrativo e Mapa (Devolutiva 03/12/2026)

**Projeto:** Embarque Amazônia — Hub Multimodal (Projeto Integrado II, CESUPA)  
**Fonte Canônica:** [`docs/openapi.yaml`](openapi.yaml) (v1.2.0) e [`database/schema.sql`](../database/schema.sql)  
**Objetivo:** Permitir que todos os integrantes desenvolvam suas telas em paralelo, sem depender da conclusão prévia da API real.

---

## 1. Como Rodar Contra o Mock ou Fixtures (Sem Esperar o Backend)

1. **Opção A — Mock Server (Prism CLI):**
   ```bash
   npx @stoplight/prism-cli mock docs/openapi.yaml --port 4010
   ```
   Em `web/.env`, defina:
   ```env
   VITE_API_BASE_URL=http://127.0.0.1:4010/api/v1
   ```
   *(Para rotas protegidas no Prism, envie qualquer cabeçalho `Authorization: Bearer teste`.)*
2. **Opção B — Fixtures JSON locais (`web/src/fixtures/admin/`):**
   Importe diretamente os arquivos `modais.json`, `localidades.json`, `operadores.json`, `trechos.json`, `trecho_criado.json` e `resultado_escrita.json` para desenvolver a interface offline antes de ligar no `cliente.js`.

---

## 2. Mapa de Rotas, Arquivos e Donos

Basta criar o arquivo exatamente no caminho abaixo; o roteador [`web/src/Navegacao.jsx`](../web/src/Navegacao.jsx) descobre automaticamente via `import.meta.glob` sem você precisar editá-lo.

| Tela | Hash da Rota | Caminho do Arquivo | Dono |
|---|---|---|---|
| **A01** Login | `#/admin/login` | `web/src/components/admin/TelaLoginAdmin.jsx` | César |
| **A02** Painel de trechos | `#/admin/trechos` | `web/src/components/admin/TelaPainelTrechos.jsx` | Fernando |
| **A03** Cadastro/edição de trecho | `#/admin/trechos/novo` e `#/admin/trechos/<id>` | `web/src/components/admin/TelaCadastroTrecho.jsx` | Fernando |
| **A04** Cadastro de operador | `#/admin/operadores` | `web/src/components/admin/TelaCadastroOperador.jsx` | Herbert |
| **A05** Cadastro de localidade | `#/admin/localidades` | `web/src/components/admin/TelaCadastroLocalidade.jsx` | Herbert |
| **A06** Confirmação | `#/admin/confirmacao` | `web/src/components/admin/TelaConfirmacao.jsx` | César |
| **P08** Mapa da rota | `#/mapa?rota=<id>&data=AAAA-MM-DD` | `web/src/components/TelaMapaRota.jsx` | Lucas |
| **P09** Rotas salvas offline | `#/salvas` | `web/src/components/TelaRotasSalvas.jsx` | Lucas |

**Props passadas automaticamente pelo `Navegacao.jsx`:**
* `navegar(hash)` — função auxiliar para mudar de tela (ex.: `navegar('#/admin/trechos')`)
* `parametros` — objeto com parâmetros extraídos da URL (ex.: `{ id: "12" }` em `#/admin/trechos/12`, ou `{ rota: "rota-t3-t4", data: "2026-11-20" }` em `#/mapa`).

> **Nota sobre o guarda de administração:** toda rota `#/admin/*` (exceto `#/admin/login`) verifica `sessionStorage['embarque:token']` no frontend e redireciona para `#/admin/login?retorno=<hash>` se não houver token. Esse guarda protege apenas a interface; a proteção real dos dados ocorre no backend via `Authorization: Bearer <token>`.

---

## 3. Autenticação e Cliente HTTP (`web/src/api/`)

* **`POST /api/v1/auth/login`**: envia `{ "email": "...", "senha": "..." }` e recebe `{ "access_token": "...", "token_type": "bearer", "expires_in": 28800 }`.
* **Armazenamento:** `sessionStorage['embarque:token']` (use `obterToken()` / `guardarToken()` / `limparSessao()` de `web/src/api/sessao.js`).
* **Cliente recomendado:** `chamar(metodo, caminho, { corpo, autenticado })` em `web/src/api/cliente.js` (lê `VITE_API_BASE_URL`, anexa `Authorization: Bearer <token>`, converte `ErroPadrao` em `ApiErro` e limpa a sessão em `401`).
* **Login de demonstração (credenciais por variáveis de ambiente):** se `ADMIN_EMAIL` e `ADMIN_SENHA` não forem definidos no `.env`, o servidor usa o padrão de demonstração `admin@embarque.local` / `admin123` *(apenas para demonstração acadêmica, não para produção)*.

---

## 4. Endpoints, Exemplos JSON e Códigos de Erro

### 4.1 Públicos
* `GET /api/v1/modais` $\rightarrow$ `[{ "id": 1, "codigo": "barco_regional", "nome": "Barco regional", "categoria": "fluvial" }]`
* `GET /api/v1/localidades?busca=` $\rightarrow$ adiciona campos anuláveis: `tipo`, `codigo_ibge`, `codigo_iata`, `latitude`, `longitude`, `ativo`.
* `GET /api/v1/rotas` e `GET /api/v1/rotas/{id}` $\rightarrow$ cada item em `trechos[]` ganha 6 campos aditivos anuláveis para `P08`: `origem_localidade_id`, `destino_localidade_id`, `origem_latitude`, `origem_longitude`, `destino_latitude`, `destino_longitude`.

### 4.2 Protegidos (`Authorization: Bearer <token>`)
* `GET /api/v1/trechos?operador_id=&ativo=&busca=`: retorna todos os trechos (inclusive inativos) com `dias_desde_atualizacao` e `desatualizado` (`> 30` dias).
* `GET /api/v1/trechos/{id}`: retorna o mesmo objeto completo para `A03` em modo edição.
* `POST /api/v1/trechos` (`201`) e `PATCH /api/v1/trechos/{id}` (`200`):
  ```json
  {
    "origem_id": 1, "destino_id": 3, "operador_id": 2, "modal_id": 8,
    "sentido": "ida",
    "terminal_origem_nome": "Aeroporto de Belém", "terminal_destino_nome": "Aeroporto de Santarém",
    "distancia_km": null, "duracao_estimada_minutos": 80, "tarifa_base_reais": 540.00,
    "tempo_conexao_espera_minutos": 45, "regime_hidrico_observacao": "Voo regional.", "ativo": true,
    "horarios": [{ "hora_partida": "08:00", "hora_chegada_estimada": "09:20", "dias_semana_mask": 127, "frequencia_descricao": "Diário" }],
    "acomodacoes": [{ "tipo": "assento_padrao", "regime": "fixo", "valor_total_reais": 540.00, "descricao": null }]
  }
  ```
  *No `PATCH`, se `horarios` ou `acomodacoes` forem enviados, substituem a lista inteira do trecho. Toda alteração atualiza `data_ultima_atualizacao` para hoje e recarrega o motor.*
* `GET /api/v1/operadores` (`200`) e `POST /api/v1/operadores` (`201`):
  ```json
  {
    "razao_social": "Amazon Star Navegações Ltda",
    "nome_fantasia": "Amazon Star",
    "cnpj_cpf": null,
    "tipo_operador": "empresa_regular",
    "telefone_contato": "(91) 99100-0001",
    "email_contato": null,
    "cidade_base_id": 1,
    "modais": [{ "modal_id": 1, "numero_registro": "ANTAQ-001", "orgao_emissor": "ANTAQ" }]
  }
  ```
* `POST /api/v1/localidades` (`201`, ou `409 CONFLITO` se nome+UF já existirem sem acento):
  ```json
  {
    "nome": "Óbidos", "uf": "PA", "tipo": "municipio",
    "codigo_ibge": "1505106", "codigo_iata": null,
    "latitude": -1.901667, "longitude": -55.518056, "e_polo_regional": false
  }
  ```

### 4.3 Bloco `auditoria` e Entrega para `A06`
Toda resposta de escrita (`POST`/`PATCH`) inclui:
```json
"auditoria": { "acao": "criado", "atualizado_em": "2026-12-01T10:00:00", "motor_recarregado": true, "trechos_ativos_no_motor": 11 }
```
Após sucesso em `A03`, `A04` ou `A05`, grave em `sessionStorage['embarque:ultimoResultado']` (ou chame `registrarResultadoAdmin(recurso, respostaApi)` de `web/src/api/admin.js`):
```json
{ "recurso": "trecho|operador|localidade", "item": { "...": "objeto devolvido pela API" }, "auditoria": { "...": "bloco auditoria" } }
```
e navegue para `#/admin/confirmacao`.

### 4.4 Códigos de Erro (`ErroPadrao`)
* `401` `CREDENCIAIS_INVALIDAS` (login) / `NAO_AUTENTICADO` (token ausente/inválido)
* `404` `TRECHO_NAO_ENCONTRADO`, `OPERADOR_NAO_ENCONTRADO`, `LOCALIDADE_NAO_ENCONTRADA`, `MODAL_NAO_ENCONTRADO`
* `409` `CONFLITO` (localidade duplicada)
* `422` `PARAMETRO_INVALIDO` (validação ou corpo JSON malformado)
* `503` `BANCO_INDISPONIVEL`

---

## 5. Enums e Mapeamento Rótulo Amigável $\rightarrow$ Schema

* **Categoria (`modal.categoria`):** `fluvial` ("Fluvial"), `rodoviario` ("Rodoviário"), `aereo` ("Aéreo")
* **Tipo de Localidade (`localidade.tipo`):** `municipio` ("Município"), `polo_regional` ("Polo regional"), `porto` ("Porto"), `aeroporto` ("Aeroporto"), `comunidade` ("Comunidade"), `terminal_rodoviario` ("Terminal rodoviário")
* **Tipo de Operador (`operador.tipo_operador`):** `empresa_regular` ("Empresa regular"), `cooperativa` ("Cooperativa"), `autonomo_associado` ("Autônomo associado"), `governamental` ("Governamental")
* **Órgão Emissor (`operador_modal.orgao_emissor`):** `ANTAQ`, `ANTT`, `ANAC`, `CAPITANIA_MARINHA` ("Capitania dos Portos / Marinha"), `MUNICIPAL` ("Municipal")
* **Sentido (`trecho.sentido`):** `ida` ("Ida"), `volta` ("Volta"), `circular` ("Circular")
* **Acomodação (`acomodacao_trecho.tipo`):** `rede` ("Rede"), `cadeira_inclinavel` ("Cadeira inclinável"), `camarote_duplo` ("Camarote duplo"), `camarote_quadruplo` ("Camarote quádruplo"), `suite` ("Suíte"), `assento_padrao` ("Assento padrão")
* **Regime (`acomodacao_trecho.regime`):** `fixo` ("Fixo"), `dinamico` ("Dinâmico"), `sob_consulta` ("Sob consulta")
* **Máscara de Dias (`dias_semana_mask`, 1..127):** Segunda=`1`, Terça=`2`, Quarta=`4`, Quinta=`8`, Sexta=`16`, Sábado=`32`, Domingo=`64`

---

## 6. O que Cada Um Precisa Saber

### Fernando (`A02` Painel de Trechos e `A03` Cadastro/Edição de Trecho)
* **Arquivos:** `web/src/components/admin/TelaPainelTrechos.jsx` (`#/admin/trechos`) e `TelaCadastroTrecho.jsx` (`#/admin/trechos/novo` e `#/admin/trechos/<id>`).
* **Endpoints:** `GET /trechos`, `GET /trechos/{id}`, `POST /trechos`, `PATCH /trechos/{id}`, `GET /localidades`, `GET /operadores`, `GET /modais`.
* **Mock/Fixtures:** `web/src/fixtures/admin/trechos.json`, `trecho_criado.json`, `localidades.json`, `operadores.json`, `modais.json`.
* **Campos nulos / A06:** `distancia_km`, `regime_hidrico_observacao` e `descricao` da acomodação podem ser `null`. Ao salvar com sucesso, chame `registrarResultadoAdmin('trecho', resp)` e vá para `#/admin/confirmacao`.

### Herbert (`A04` Operador e `A05` Localidade)
* **Arquivos:** `web/src/components/admin/TelaCadastroOperador.jsx` (`#/admin/operadores`), `TelaCadastroLocalidade.jsx` (`#/admin/localidades`) e `AdminLayout.css`.
* **Endpoints:** `GET/POST /operadores`, `POST /localidades`, `GET /modais`, `GET /localidades`.
* **Mock/Fixtures:** `web/src/fixtures/admin/operadores.json`, `modais.json`, `localidades.json`, `resultado_escrita.json`.
* **Campos nulos / A06:** `nome_fantasia`, `cnpj_cpf`, `telefone_contato`, `email_contato`, `cidade_base_id`, `codigo_ibge`, `codigo_iata`, `latitude`, `longitude` são opcionais (envie `null` se vazios). Ao salvar, grave `embarque:ultimoResultado` e navegue para `#/admin/confirmacao`.

### Lucas (`P08` Mapa da Rota e `P09` Rotas Salvas Offline)
* **Arquivos:** `web/src/components/TelaMapaRota.jsx` (`#/mapa?rota=<id>&data=AAAA-MM-DD`), `TelaRotasSalvas.jsx` (`#/salvas`) e `web/src/utils/offlineDb.js`.
* **Endpoints:** `GET /rotas/{id}` (ou `GET /rotas`) e `GET /localidades`.
* **Campos do mapa (`trechos[]`):** `origem_localidade_id`, `destino_localidade_id`, `origem_latitude`, `origem_longitude`, `destino_latitude`, `destino_longitude`.
* **Campos nulos:** enquanto o `seed.sql` estiver sem coordenadas (ou para localidades novas sem `lat/lon`), os campos virão `null` — exiba `"Coordenadas não cadastradas"` sem quebrar a tela.

---

## 7. Decisões em Aberto (Para Confirmação do Grupo)

1. Este contrato assume que as telas de 03/12 funcionarão contra a API real (não apenas protótipo navegável).
2. `GET /trechos` e `GET /operadores` exigem token Bearer; `GET /modais` e `GET /localidades` são públicos.
3. `POST /trechos` não exige vínculo prévio `(operador, modal)` na tabela `operador_modal` (limitação do MVP).
4. Edição de trecho ocorre na mesma tela `A03` (`#/admin/trechos/<id>`).
5. Credencial padrão de demonstração (`admin@embarque.local` / `admin123`) só é usada se `ADMIN_EMAIL` e `ADMIN_SENHA` não estiverem definidos no ambiente.
6. Itens do inventário conceitual ("seletor de perfil" em A01 e "quantas novas rotas o trecho viabilizou" em A06) ficam fora desta entrega.
