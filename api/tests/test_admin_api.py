"""
Testes administrativos (T2.4 e T2.5):
- Escrita isolada em banco temporário (sem alterar database/embarque.db)
- Auth 401, 404, 409, 422 campo a campo, corpo vazio/não-JSON e atomicidade
- Fluxo ponta a ponta: login -> localidade -> operador -> trecho -> busca -> desativar -> reativar
- Aderência ao contrato OpenAPI v1.2
"""

import os
import sqlite3
import sys
import unittest
from pathlib import Path
import yaml

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from fastapi.testclient import TestClient
import main
from _banco_temp import criar_banco_temporario


class TesteAdminEscritaEContrato(unittest.TestCase):
    def setUp(self):
        self.temp_db = criar_banco_temporario()
        self.orig_db = main.DB_PATH
        main.DB_PATH = self.temp_db
        main.motor.carregar_do_banco(self.temp_db)
        self.client = TestClient(main.app)

    def tearDown(self):
        main.DB_PATH = self.orig_db
        if os.path.exists(self.orig_db):
            main.motor.carregar_do_banco(self.orig_db)
        if os.path.exists(self.temp_db):
            os.remove(self.temp_db)

    def _headers_admin(self) -> dict:
        resp = self.client.post("/api/v1/auth/login", json={"email": "admin@embarque.local", "senha": "admin123"})
        self.assertEqual(resp.status_code, 200)
        return {"Authorization": f"Bearer {resp.json()['access_token']}"}

    def test_01_rotas_protegidas_exigem_token_401(self):
        for metodo, url, body in [
            ("get", "/api/v1/operadores", None),
            ("get", "/api/v1/trechos", None),
            ("get", "/api/v1/trechos/1", None),
            ("post", "/api/v1/localidades", {"nome": "Teste", "uf": "PA", "tipo": "municipio"}),
            ("post", "/api/v1/operadores", {"razao_social": "Op", "tipo_operador": "cooperativa"}),
            ("post", "/api/v1/trechos", {"origem_id": 1, "destino_id": 2, "operador_id": 1, "modal_id": 1, "duracao_estimada_minutos": 60, "tarifa_base_reais": 50}),
            ("patch", "/api/v1/trechos/1", {"ativo": False}),
        ]:
            resp = getattr(self.client, metodo)(url, json=body) if body is not None else getattr(self.client, metodo)(url)
            self.assertEqual(resp.status_code, 401, f"{metodo.upper()} {url} deveria exigir auth")
            self.assertEqual(resp.json()["codigo"], "NAO_AUTENTICADO")

    def test_02_validacoes_422_404_409_e_corpo_malformado(self):
        hdrs = self._headers_admin()

        # Corpo vazio e não-JSON
        r_vazio = self.client.post("/api/v1/trechos", headers=hdrs, content="")
        self.assertEqual(r_vazio.status_code, 422)
        self.assertEqual(r_vazio.json()["codigo"], "PARAMETRO_INVALIDO")

        r_bad_json = self.client.post("/api/v1/trechos", headers={**hdrs, "Content-Type": "application/json"}, content="{invalido")
        self.assertEqual(r_bad_json.status_code, 422)
        self.assertEqual(r_bad_json.json()["codigo"], "PARAMETRO_INVALIDO")

        # Trecho: origem == destino
        r_ig = self.client.post("/api/v1/trechos", headers=hdrs, json={
            "origem_id": 1, "destino_id": 1, "operador_id": 1, "modal_id": 1,
            "duracao_estimada_minutos": 60, "tarifa_base_reais": 50
        })
        self.assertEqual(r_ig.status_code, 422)

        # Hora inválida e máscara 0 / 128
        for horario in [
            {"hora_partida": "25:00", "dias_semana_mask": 127},
            {"hora_partida": "08:00", "dias_semana_mask": 0},
            {"hora_partida": "08:00", "dias_semana_mask": 128},
        ]:
            r_h = self.client.post("/api/v1/trechos", headers=hdrs, json={
                "origem_id": 1, "destino_id": 2, "operador_id": 1, "modal_id": 1,
                "duracao_estimada_minutos": 60, "tarifa_base_reais": 50,
                "horarios": [horario],
            })
            self.assertEqual(r_h.status_code, 422)

        # Localidade: UF com 3 letras, latitude 91, enum inválido, duplicidade 409
        self.assertEqual(
            self.client.post("/api/v1/localidades", headers=hdrs, json={"nome": "Abaetetuba", "uf": "PAR", "tipo": "municipio"}).status_code,
            422,
        )
        self.assertEqual(
            self.client.post("/api/v1/localidades", headers=hdrs, json={"nome": "Abaetetuba", "uf": "PA", "tipo": "municipio", "latitude": 91.0}).status_code,
            422,
        )
        self.assertEqual(
            self.client.post("/api/v1/localidades", headers=hdrs, json={"nome": "Abaetetuba", "uf": "PA", "tipo": "invalido"}).status_code,
            422,
        )
        r_dup = self.client.post("/api/v1/localidades", headers=hdrs, json={"nome": "Belem", "uf": "PA", "tipo": "polo_regional"})
        self.assertEqual(r_dup.status_code, 409)
        self.assertEqual(r_dup.json()["codigo"], "CONFLITO")

        # 404 modal inexistente no operador e localidade inexistente no trecho
        self.assertEqual(
            self.client.post("/api/v1/operadores", headers=hdrs, json={
                "razao_social": "Op Teste", "tipo_operador": "cooperativa",
                "modais": [{"modal_id": 999}]
            }).status_code,
            404,
        )
        self.assertEqual(
            self.client.post("/api/v1/trechos", headers=hdrs, json={
                "origem_id": 999, "destino_id": 2, "operador_id": 1, "modal_id": 1,
                "duracao_estimada_minutos": 60, "tarifa_base_reais": 50
            }).status_code,
            404,
        )

    def test_03_atomicidade_falha_em_acomodacao_nao_grava_trecho(self):
        hdrs = self._headers_admin()
        con = sqlite3.connect(self.temp_db)
        qtd_antes = con.execute("SELECT COUNT(*) FROM trecho").fetchone()[0]
        con.close()

        resp = self.client.post("/api/v1/trechos", headers=hdrs, json={
            "origem_id": 6, "destino_id": 7, "operador_id": 1, "modal_id": 2,
            "duracao_estimada_minutos": 90, "tarifa_base_reais": 80.0,
            "horarios": [{"hora_partida": "07:00", "hora_chegada_estimada": "08:30", "dias_semana_mask": 127}],
            "acomodacoes": [{"tipo": "tipo_inexistente", "regime": "fixo", "valor_total_reais": 80.0}],
        })
        self.assertEqual(resp.status_code, 422)

        con = sqlite3.connect(self.temp_db)
        qtd_depois = con.execute("SELECT COUNT(*) FROM trecho").fetchone()[0]
        con.close()
        self.assertEqual(qtd_antes, qtd_depois)

    def test_04_ponta_a_ponta_admin_busca_desativar_reativar(self):
        hdrs = self._headers_admin()

        # 1. Cadastrar localidade
        r_loc = self.client.post("/api/v1/localidades", headers=hdrs, json={
            "nome": "Óbidos", "uf": "PA", "tipo": "municipio",
            "codigo_ibge": "1505106", "latitude": -1.9016, "longitude": -55.5181, "e_polo_regional": False
        })
        self.assertEqual(r_loc.status_code, 201)
        loc_data = r_loc.json()
        self.assertTrue(loc_data["auditoria"]["motor_recarregado"])
        loc_id = loc_data["id"]

        # 2. Cadastrar operador com vínculo N:N
        r_op = self.client.post("/api/v1/operadores", headers=hdrs, json={
            "razao_social": "Navegação Tapajós Ltda", "nome_fantasia": "Tapajós Express",
            "tipo_operador": "empresa_regular", "telefone_contato": "(93) 99999-0000",
            "cidade_base_id": 3,
            "modais": [{"modal_id": 2, "numero_registro": "ANTAQ-999", "orgao_emissor": "ANTAQ"}],
        })
        self.assertEqual(r_op.status_code, 201)
        op_data = r_op.json()
        self.assertTrue(op_data["auditoria"]["motor_recarregado"])
        op_id = op_data["id"]

        # 3. Cadastrar trecho ligando Santarém (3) -> Óbidos (loc_id)
        r_tr = self.client.post("/api/v1/trechos", headers=hdrs, json={
            "origem_id": 3, "destino_id": loc_id, "operador_id": op_id, "modal_id": 2,
            "sentido": "ida", "terminal_origem_nome": "Porto de Santarém", "terminal_destino_nome": "Porto de Óbidos",
            "duracao_estimada_minutos": 180, "tarifa_base_reais": 140.0,
            "horarios": [{"hora_partida": "07:00", "hora_chegada_estimada": "10:00", "dias_semana_mask": 127, "frequencia_descricao": "Diário"}],
            "acomodacoes": [{"tipo": "assento_padrao", "regime": "fixo", "valor_total_reais": 140.0}],
        })
        self.assertEqual(r_tr.status_code, 201)
        tr_data = r_tr.json()
        self.assertTrue(tr_data["auditoria"]["motor_recarregado"])
        self.assertEqual(tr_data["auditoria"]["trechos_ativos_no_motor"], 12)
        tr_id = tr_data["id"]

        # 4. Busca do passageiro encontra a nova rota
        r_busca1 = self.client.get("/api/v1/rotas?origem=Santarém&destino=Óbidos&data=2026-11-20")
        self.assertEqual(r_busca1.status_code, 200)
        self.assertEqual(r_busca1.json()["total_opcoes"], 1)

        # 5. Desativar trecho -> some da busca, mas aparece em GET /trechos
        r_off = self.client.patch(f"/api/v1/trechos/{tr_id}", headers=hdrs, json={"ativo": False})
        self.assertEqual(r_off.status_code, 200)
        self.assertEqual(r_off.json()["auditoria"]["acao"], "desativado")
        self.assertEqual(r_off.json()["auditoria"]["trechos_ativos_no_motor"], 11)

        r_busca2 = self.client.get("/api/v1/rotas?origem=Santarém&destino=Óbidos&data=2026-11-20")
        self.assertEqual(r_busca2.json()["total_opcoes"], 0)

        lista_all = self.client.get("/api/v1/trechos", headers=hdrs).json()
        self.assertTrue(any(t["id"] == tr_id and not t["ativo"] for t in lista_all))

        # 6. Reativar -> volta para a busca
        r_on = self.client.patch(f"/api/v1/trechos/{tr_id}", headers=hdrs, json={"ativo": True})
        self.assertEqual(r_on.status_code, 200)
        self.assertEqual(r_on.json()["auditoria"]["acao"], "ativado")
        self.assertEqual(self.client.get("/api/v1/rotas?origem=Santarém&destino=Óbidos&data=2026-11-20").json()["total_opcoes"], 1)

    def test_05_aderencia_contrato_openapi_novas_operacoes(self):
        openapi_path = Path(__file__).resolve().parents[2] / "docs" / "openapi.yaml"
        spec = yaml.safe_load(openapi_path.read_text(encoding="utf-8"))
        schemas = spec["components"]["schemas"]

        hdrs = self._headers_admin()

        # LoginResposta
        r_login = self.client.post("/api/v1/auth/login", json={"email": "admin@embarque.local", "senha": "admin123"}).json()
        self.assertTrue(set(r_login.keys()).issubset(set(schemas["LoginResposta"]["properties"].keys())))

        # Modal
        r_modais = self.client.get("/api/v1/modais").json()
        self.assertTrue(set(r_modais[0].keys()).issubset(set(schemas["Modal"]["properties"].keys())))

        # Operador
        r_ops = self.client.get("/api/v1/operadores", headers=hdrs).json()
        self.assertTrue(set(r_ops[0].keys()).issubset(set(schemas["Operador"]["properties"].keys())))

        # TrechoDetalhado
        r_trs = self.client.get("/api/v1/trechos", headers=hdrs).json()
        self.assertTrue(set(r_trs[0].keys()).issubset(set(schemas["TrechoDetalhado"]["properties"].keys())))

    def test_06_insercao_a03_grava_nas_tres_tabelas_sqlite_e_coordenadas_seed(self):
        hdrs = self._headers_admin()

        # 1. Confirma que todas as 7 localidades do seed têm latitude e longitude válidas
        locs = self.client.get("/api/v1/localidades").json()
        self.assertGreaterEqual(len(locs), 7)
        for loc in locs:
            self.assertIsNotNone(loc["latitude"], f"Localidade {loc['nome']} sem latitude")
            self.assertIsNotNone(loc["longitude"], f"Localidade {loc['nome']} sem longitude")
            self.assertGreaterEqual(loc["latitude"], -90.0)
            self.assertLessEqual(loc["latitude"], 90.0)
            self.assertGreaterEqual(loc["longitude"], -180.0)
            self.assertLessEqual(loc["longitude"], 180.0)

        # Rota Parintins -> Manaus (t7) agora traz coordenadas preenchidas para P08
        r_p08 = self.client.get("/api/v1/rotas/rota-t7").json()
        self.assertIsNotNone(r_p08["trechos"][0]["origem_latitude"])
        self.assertIsNotNone(r_p08["trechos"][0]["origem_longitude"])

        # 2. Inserção completa equivalente ao formulário A03
        payload_a03 = {
            "origem_id": 6,  # Cametá
            "destino_id": 1,  # Belém
            "operador_id": 1,
            "modal_id": 1,
            "sentido": "ida",
            "terminal_origem_nome": "Porto de Cametá",
            "terminal_destino_nome": "Porto de Belém",
            "distancia_km": 165.5,
            "duracao_estimada_minutos": 480,
            "tarifa_base_reais": 95.0,
            "tempo_conexao_espera_minutos": 45,
            "regime_hidrico_observacao": "Sujeito à maré na baía do Marajó.",
            "ativo": True,
            "horarios": [
                {
                    "hora_partida": "06:30",
                    "hora_chegada_estimada": "14:30",
                    "dias_semana_mask": 21,  # Seg (1) + Qua (4) + Sex (16)
                    "frequencia_descricao": "Seg, Qua e Sex",
                },
                {
                    "hora_partida": "18:00",
                    "hora_chegada_estimada": "02:00",
                    "dias_semana_mask": 32,  # Sáb (32)
                    "frequencia_descricao": "Sáb",
                },
            ],
            "acomodacoes": [
                {
                    "tipo": "rede",
                    "regime": "fixo",
                    "valor_total_reais": 95.0,
                    "descricao": "Convés superior coberto",
                },
                {
                    "tipo": "camarote_duplo",
                    "regime": "dinamico",
                    "valor_total_reais": 380.0,
                    "descricao": "Cabine climatizada para 2 pessoas",
                },
            ],
        }
        resp = self.client.post("/api/v1/trechos", headers=hdrs, json=payload_a03)
        self.assertEqual(resp.status_code, 201)
        trecho_id = resp.json()["id"]

        # 3. Inspeção direta no SQLite nas 3 tabelas: trecho, horario_operacao e acomodacao_trecho
        con = sqlite3.connect(self.temp_db)
        con.row_factory = sqlite3.Row
        try:
            row_tr = con.execute("SELECT * FROM trecho WHERE id = ?", (trecho_id,)).fetchone()
            self.assertIsNotNone(row_tr)
            self.assertEqual(row_tr["origem_id"], 6)
            self.assertEqual(row_tr["destino_id"], 1)
            self.assertEqual(row_tr["sentido"], "ida")
            self.assertEqual(row_tr["duracao_estimada_minutos"], 480)
            self.assertAlmostEqual(float(row_tr["tarifa_base_reais"]), 95.0)
            self.assertEqual(row_tr["regime_hidrico_observacao"], "Sujeito à maré na baía do Marajó.")

            rows_hor = con.execute(
                "SELECT * FROM horario_operacao WHERE trecho_id = ? ORDER BY id ASC",
                (trecho_id,),
            ).fetchall()
            self.assertEqual(len(rows_hor), 2)
            self.assertEqual(rows_hor[0]["hora_partida"], "06:30")
            self.assertEqual(rows_hor[0]["dias_semana_mask"], 21)
            self.assertEqual(rows_hor[1]["dias_semana_mask"], 32)

            rows_ac = con.execute(
                "SELECT * FROM acomodacao_trecho WHERE trecho_id = ? ORDER BY id ASC",
                (trecho_id,),
            ).fetchall()
            self.assertEqual(len(rows_ac), 2)
            self.assertEqual(rows_ac[0]["tipo"], "rede")
            self.assertEqual(rows_ac[0]["regime"], "fixo")
            self.assertAlmostEqual(float(rows_ac[0]["valor_total_reais"]), 95.0)
            self.assertEqual(rows_ac[1]["tipo"], "camarote_duplo")
            self.assertEqual(rows_ac[1]["regime"], "dinamico")
            self.assertAlmostEqual(float(rows_ac[1]["valor_total_reais"]), 380.0)
        finally:
            con.close()

        # 4. Edição via PATCH (modo edição A03) substitui listas em horario_operacao e acomodacao_trecho
        resp_patch = self.client.patch(
            f"/api/v1/trechos/{trecho_id}",
            headers=hdrs,
            json={
                "sentido": "circular",
                "horarios": [
                    {
                        "hora_partida": "07:00",
                        "hora_chegada_estimada": "15:00",
                        "dias_semana_mask": 127,
                        "frequencia_descricao": "Diário",
                    }
                ],
                "acomodacoes": [
                    {
                        "tipo": "suite",
                        "regime": "sob_consulta",
                        "valor_total_reais": 620.0,
                        "descricao": "Suíte com banheiro privativo",
                    }
                ],
            },
        )
        self.assertEqual(resp_patch.status_code, 200)

        con = sqlite3.connect(self.temp_db)
        con.row_factory = sqlite3.Row
        try:
            row_tr = con.execute("SELECT sentido FROM trecho WHERE id = ?", (trecho_id,)).fetchone()
            self.assertEqual(row_tr["sentido"], "circular")
            rows_hor = con.execute("SELECT * FROM horario_operacao WHERE trecho_id = ?", (trecho_id,)).fetchall()
            self.assertEqual(len(rows_hor), 1)
            self.assertEqual(rows_hor[0]["dias_semana_mask"], 127)
            rows_ac = con.execute("SELECT * FROM acomodacao_trecho WHERE trecho_id = ?", (trecho_id,)).fetchall()
            self.assertEqual(len(rows_ac), 1)
            self.assertEqual(rows_ac[0]["tipo"], "suite")
            self.assertEqual(rows_ac[0]["regime"], "sob_consulta")
        finally:
            con.close()


if __name__ == "__main__":
    unittest.main(verbosity=2)
