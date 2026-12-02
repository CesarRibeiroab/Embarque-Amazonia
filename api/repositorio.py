"""
Camada de repositório e regras de escrita administrativa (Telas A02–A05).
Todas as operações de escrita usam PRAGMA foreign_keys = ON, transação explícita
e retornam dados enriquecidos para serialização com bloco de auditoria.
"""

from __future__ import annotations

from datetime import date, datetime
import os
import re
import sqlite3
import unicodedata
from typing import Any, Dict, List, Optional


ENUM_LOCALIDADE_TIPO = {
    "municipio", "polo_regional", "porto", "aeroporto", "comunidade", "terminal_rodoviario"
}
ENUM_OPERADOR_TIPO = {
    "empresa_regular", "cooperativa", "autonomo_associado", "governamental"
}
ENUM_ORGAO_EMISSOR = {
    "ANTAQ", "ANTT", "ANAC", "CAPITANIA_MARINHA", "MUNICIPAL"
}
ENUM_TRECHO_SENTIDO = {"ida", "volta", "circular"}
ENUM_ACOMODACAO_TIPO = {
    "rede", "cadeira_inclinavel", "camarote_duplo", "camarote_quadruplo", "suite", "assento_padrao"
}
ENUM_ACOMODACAO_REGIME = {"fixo", "dinamico", "sob_consulta"}

PADRAO_HHMM = re.compile(r"^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$")
PADRAO_IATA = re.compile(r"^[A-Z]{3}$")


class ErroDominio(Exception):
    def __init__(self, status_code: int, codigo: str, mensagem: str):
        super().__init__(mensagem)
        self.status_code = status_code
        self.codigo = codigo
        self.mensagem = mensagem


def _normalizar(texto: Optional[str]) -> str:
    if not texto:
        return ""
    return unicodedata.normalize("NFKD", texto).encode("ascii", "ignore").decode("utf-8").strip().lower()


def _conectar(db_path: str) -> sqlite3.Connection:
    con = sqlite3.connect(db_path)
    con.row_factory = sqlite3.Row
    con.execute("PRAGMA foreign_keys = ON;")
    return con


def _data_referencia() -> date:
    env_ref = os.getenv("DATA_REFERENCIA", "").strip()
    if env_ref:
        try:
            return datetime.strptime(env_ref, "%Y-%m-%d").date()
        except ValueError:
            pass
    return date.today()


def _dias_desde(data_iso: Optional[str]) -> int:
    if not data_iso:
        return 0
    try:
        dt = datetime.strptime(data_iso, "%Y-%m-%d").date()
        return max(0, (_data_referencia() - dt).days)
    except ValueError:
        return 0


def _validar_hora_hhmm(hora: Optional[str], campo: str) -> Optional[str]:
    if hora is None or str(hora).strip() == "":
        return None
    s = str(hora).strip()
    if not PADRAO_HHMM.match(s):
        raise ErroDominio(422, "PARAMETRO_INVALIDO", f"Campo '{campo}' deve estar no formato HH:MM válido.")
    return s[:5]


def _validar_horarios(horarios: Optional[List[Dict[str, Any]]]) -> List[Dict[str, Any]]:
    if horarios is None:
        return []
    resultado = []
    for idx, h in enumerate(horarios):
        hp = _validar_hora_hhmm(h.get("hora_partida"), f"horarios[{idx}].hora_partida")
        if not hp:
            raise ErroDominio(422, "PARAMETRO_INVALIDO", f"Campo 'horarios[{idx}].hora_partida' é obrigatório (HH:MM).")
        hc = _validar_hora_hhmm(h.get("hora_chegada_estimada"), f"horarios[{idx}].hora_chegada_estimada")
        mask = h.get("dias_semana_mask", 127)
        if not isinstance(mask, int) or isinstance(mask, bool) or not (1 <= mask <= 127):
            raise ErroDominio(422, "PARAMETRO_INVALIDO", f"Campo 'horarios[{idx}].dias_semana_mask' deve estar entre 1 e 127.")
        freq = h.get("frequencia_descricao")
        resultado.append({
            "hora_partida": hp,
            "hora_chegada_estimada": hc,
            "dias_semana_mask": mask,
            "frequencia_descricao": freq.strip() if isinstance(freq, str) and freq.strip() else None,
        })
    return resultado


def _validar_acomodacoes(acomodacoes: Optional[List[Dict[str, Any]]]) -> List[Dict[str, Any]]:
    if acomodacoes is None:
        return []
    resultado = []
    for idx, ac in enumerate(acomodacoes):
        tipo = ac.get("tipo")
        if tipo not in ENUM_ACOMODACAO_TIPO:
            raise ErroDominio(
                422,
                "PARAMETRO_INVALIDO",
                f"Campo 'acomodacoes[{idx}].tipo' inválido. Valores permitidos: {', '.join(sorted(ENUM_ACOMODACAO_TIPO))}.",
            )
        regime = ac.get("regime", "fixo") or "fixo"
        if regime not in ENUM_ACOMODACAO_REGIME:
            raise ErroDominio(
                422,
                "PARAMETRO_INVALIDO",
                f"Campo 'acomodacoes[{idx}].regime' inválido. Valores permitidos: {', '.join(sorted(ENUM_ACOMODACAO_REGIME))}.",
            )
        valor = ac.get("valor_total_reais")
        if valor is None or not isinstance(valor, (int, float)) or isinstance(valor, bool) or float(valor) < 0:
            raise ErroDominio(422, "PARAMETRO_INVALIDO", f"Campo 'acomodacoes[{idx}].valor_total_reais' deve ser >= 0.")
        desc = ac.get("descricao")
        resultado.append({
            "tipo": tipo,
            "regime": regime,
            "valor_total_reais": float(valor),
            "descricao": desc.strip() if isinstance(desc, str) and desc.strip() else None,
        })
    return resultado


def _validar_coordenadas(lat: Optional[float], lon: Optional[float]):
    if lat is not None:
        if isinstance(lat, bool) or not (-90.0 <= float(lat) <= 90.0):
            raise ErroDominio(422, "PARAMETRO_INVALIDO", "Campo 'latitude' deve estar entre -90 e 90.")
    if lon is not None:
        if isinstance(lon, bool) or not (-180.0 <= float(lon) <= 180.0):
            raise ErroDominio(422, "PARAMETRO_INVALIDO", "Campo 'longitude' deve estar entre -180 e 180.")


# ==============================================================================
# LOCALIDADES
# ==============================================================================

def criar_localidade(db_path: str, payload: Dict[str, Any]) -> Dict[str, Any]:
    nome = (payload.get("nome") or "").strip()
    if not nome:
        raise ErroDominio(422, "PARAMETRO_INVALIDO", "Campo 'nome' é obrigatório.")

    uf = (payload.get("uf") or "").strip().upper()
    if len(uf) != 2 or not uf.isalpha():
        raise ErroDominio(422, "PARAMETRO_INVALIDO", "Campo 'uf' deve conter exatamente 2 letras (ex: PA, AM).")

    tipo = payload.get("tipo")
    if tipo not in ENUM_LOCALIDADE_TIPO:
        raise ErroDominio(
            422,
            "PARAMETRO_INVALIDO",
            f"Campo 'tipo' inválido. Valores permitidos: {', '.join(sorted(ENUM_LOCALIDADE_TIPO))}.",
        )

    codigo_iata = payload.get("codigo_iata")
    if codigo_iata is not None and str(codigo_iata).strip() != "":
        codigo_iata = str(codigo_iata).strip()
        if not PADRAO_IATA.match(codigo_iata):
            raise ErroDominio(422, "PARAMETRO_INVALIDO", "Campo 'codigo_iata' deve ter exatamente 3 letras maiúsculas (ex: BEL).")
    else:
        codigo_iata = None

    codigo_ibge = payload.get("codigo_ibge")
    codigo_ibge = str(codigo_ibge).strip() if codigo_ibge is not None and str(codigo_ibge).strip() else None

    lat = payload.get("latitude")
    lon = payload.get("longitude")
    _validar_coordenadas(lat, lon)
    lat_val = float(lat) if lat is not None else None
    lon_val = float(lon) if lon is not None else None

    e_polo = bool(payload.get("e_polo_regional", False))

    con = _conectar(db_path)
    try:
        existentes = con.execute("SELECT nome, uf FROM localidade").fetchall()
        nome_norm = _normalizar(nome)
        for ex in existentes:
            if _normalizar(ex["nome"]) == nome_norm and (ex["uf"] or "").upper() == uf:
                raise ErroDominio(409, "CONFLITO", f"Localidade '{nome}/{uf}' já está cadastrada.")

        with con:
            cur = con.execute(
                """
                INSERT INTO localidade (codigo_ibge, codigo_iata, nome, uf, tipo, latitude, longitude, e_polo_regional, ativo)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1)
                """,
                (codigo_ibge, codigo_iata, nome, uf, tipo, lat_val, lon_val, 1 if e_polo else 0),
            )
            loc_id = cur.lastrowid

        row = con.execute("SELECT * FROM localidade WHERE id = ?", (loc_id,)).fetchone()
        return {
            "id": row["id"],
            "nome": row["nome"],
            "uf": row["uf"],
            "tipo": row["tipo"],
            "codigo_ibge": row["codigo_ibge"],
            "codigo_iata": row["codigo_iata"],
            "latitude": float(row["latitude"]) if row["latitude"] is not None else None,
            "longitude": float(row["longitude"]) if row["longitude"] is not None else None,
            "e_polo_regional": bool(row["e_polo_regional"]),
            "ativo": bool(row["ativo"]),
        }
    finally:
        con.close()


# ==============================================================================
# OPERADORES
# ==============================================================================

def _montar_operadores(con: sqlite3.Connection, operador_id: Optional[int] = None) -> List[Dict[str, Any]]:
    sql_ops = "SELECT * FROM operador WHERE ativo = 1"
    params: List[Any] = []
    if operador_id is not None:
        sql_ops = "SELECT * FROM operador WHERE id = ?"
        params = [operador_id]
    else:
        sql_ops += " ORDER BY id ASC"

    ops = con.execute(sql_ops, params).fetchall()
    if not ops:
        return []

    vinculos_por_op: Dict[int, List[Dict[str, Any]]] = {}
    for v in con.execute(
        """
        SELECT om.operador_id, om.modal_id, m.codigo, m.nome, om.numero_registro, om.orgao_emissor
        FROM operador_modal om
        JOIN modal m ON om.modal_id = m.id
        ORDER BY om.id ASC
        """
    ):
        vinculos_por_op.setdefault(v["operador_id"], []).append({
            "modal_id": v["modal_id"],
            "codigo": v["codigo"],
            "nome": v["nome"],
            "numero_registro": v["numero_registro"],
            "orgao_emissor": v["orgao_emissor"],
        })

    resultado = []
    for op in ops:
        resultado.append({
            "id": op["id"],
            "razao_social": op["razao_social"],
            "nome_fantasia": op["nome_fantasia"],
            "cnpj_cpf": op["cnpj_cpf"],
            "tipo_operador": op["tipo_operador"],
            "telefone_contato": op["telefone_contato"],
            "email_contato": op["email_contato"],
            "cidade_base_id": op["cidade_base_id"],
            "ativo": bool(op["ativo"]),
            "modais": vinculos_por_op.get(op["id"], []),
        })
    return resultado


def listar_operadores(db_path: str) -> List[Dict[str, Any]]:
    con = _conectar(db_path)
    try:
        return _montar_operadores(con)
    finally:
        con.close()


def criar_operador(db_path: str, payload: Dict[str, Any]) -> Dict[str, Any]:
    razao_social = (payload.get("razao_social") or "").strip()
    if not razao_social:
        raise ErroDominio(422, "PARAMETRO_INVALIDO", "Campo 'razao_social' é obrigatório.")

    tipo_operador = payload.get("tipo_operador")
    if tipo_operador not in ENUM_OPERADOR_TIPO:
        raise ErroDominio(
            422,
            "PARAMETRO_INVALIDO",
            f"Campo 'tipo_operador' inválido. Valores permitidos: {', '.join(sorted(ENUM_OPERADOR_TIPO))}.",
        )

    nome_fantasia = (payload.get("nome_fantasia") or "").strip() or razao_social
    cnpj_cpf = (payload.get("cnpj_cpf") or "").strip() or None
    telefone = (payload.get("telefone_contato") or "").strip() or None
    email = (payload.get("email_contato") or "").strip() or None
    cidade_base_id = payload.get("cidade_base_id")
    modais_input = payload.get("modais") or []

    con = _conectar(db_path)
    try:
        if cidade_base_id is not None:
            loc = con.execute("SELECT id FROM localidade WHERE id = ?", (cidade_base_id,)).fetchone()
            if not loc:
                raise ErroDominio(404, "LOCALIDADE_NAO_ENCONTRADA", f"Localidade base ID {cidade_base_id} não encontrada.")

        modais_validados = []
        for idx, vm in enumerate(modais_input):
            m_id = vm.get("modal_id")
            if not isinstance(m_id, int):
                raise ErroDominio(422, "PARAMETRO_INVALIDO", f"Campo 'modais[{idx}].modal_id' deve ser um inteiro.")
            modal_row = con.execute("SELECT id FROM modal WHERE id = ?", (m_id,)).fetchone()
            if not modal_row:
                raise ErroDominio(404, "MODAL_NAO_ENCONTRADO", f"Modal ID {m_id} não encontrado.")
            orgao = vm.get("orgao_emissor")
            if orgao is not None and str(orgao).strip() != "":
                orgao = str(orgao).strip()
                if orgao not in ENUM_ORGAO_EMISSOR:
                    raise ErroDominio(
                        422,
                        "PARAMETRO_INVALIDO",
                        f"Campo 'modais[{idx}].orgao_emissor' inválido. Permitidos: {', '.join(sorted(ENUM_ORGAO_EMISSOR))}.",
                    )
            else:
                orgao = None
            num_reg = (vm.get("numero_registro") or "").strip() or None
            modais_validados.append({"modal_id": m_id, "numero_registro": num_reg, "orgao_emissor": orgao})

        with con:
            cur = con.execute(
                """
                INSERT INTO operador (razao_social, nome_fantasia, cnpj_cpf, tipo_operador, telefone_contato, email_contato, cidade_base_id, ativo)
                VALUES (?, ?, ?, ?, ?, ?, ?, 1)
                """,
                (razao_social, nome_fantasia, cnpj_cpf, tipo_operador, telefone, email, cidade_base_id),
            )
            op_id = cur.lastrowid
            for vm in modais_validados:
                con.execute(
                    """
                    INSERT INTO operador_modal (operador_id, modal_id, numero_registro, orgao_emissor, situacao_cadastral)
                    VALUES (?, ?, ?, ?, 'regular')
                    """,
                    (op_id, vm["modal_id"], vm["numero_registro"], vm["orgao_emissor"]),
                )

        return _montar_operadores(con, operador_id=op_id)[0]
    finally:
        con.close()


# ==============================================================================
# TRECHOS
# ==============================================================================

def _montar_trechos(
    con: sqlite3.Connection,
    trecho_id: Optional[int] = None,
    operador_id: Optional[int] = None,
    ativo: Optional[bool] = None,
    busca: Optional[str] = None,
) -> List[Dict[str, Any]]:
    sql = """
        SELECT t.*, lo.nome AS origem_nome, ld.nome AS destino_nome,
               o.nome_fantasia AS operador_nome, m.nome AS modal_nome, m.categoria AS modal_categoria
        FROM trecho t
        JOIN localidade lo ON t.origem_id = lo.id
        JOIN localidade ld ON t.destino_id = ld.id
        JOIN operador o ON t.operador_id = o.id
        JOIN modal m ON t.modal_id = m.id
    """
    filtros = []
    params: List[Any] = []
    if trecho_id is not None:
        filtros.append("t.id = ?")
        params.append(trecho_id)
    if operador_id is not None:
        filtros.append("t.operador_id = ?")
        params.append(operador_id)
    if ativo is not None:
        filtros.append("t.ativo = ?")
        params.append(1 if ativo else 0)

    if filtros:
        sql += " WHERE " + " AND ".join(filtros)
    sql += " ORDER BY t.id ASC"

    rows = con.execute(sql, params).fetchall()
    if not rows:
        return []

    horarios_por_trecho: Dict[int, List[Dict[str, Any]]] = {}
    for h in con.execute("SELECT * FROM horario_operacao WHERE ativo = 1 ORDER BY id ASC"):
        horarios_por_trecho.setdefault(h["trecho_id"], []).append({
            "hora_partida": str(h["hora_partida"])[:5] if h["hora_partida"] else "00:00",
            "hora_chegada_estimada": str(h["hora_chegada_estimada"])[:5] if h["hora_chegada_estimada"] else None,
            "dias_semana_mask": h["dias_semana_mask"] if h["dias_semana_mask"] is not None else 127,
            "frequencia_descricao": h["frequencia_descricao"],
        })

    acomodacoes_por_trecho: Dict[int, List[Dict[str, Any]]] = {}
    for a in con.execute("SELECT * FROM acomodacao_trecho ORDER BY id ASC"):
        acomodacoes_por_trecho.setdefault(a["trecho_id"], []).append({
            "tipo": a["tipo"],
            "regime": a["regime"] or "fixo",
            "valor_total_reais": float(a["valor_total_reais"]),
            "descricao": a["descricao"],
        })

    busca_norm = _normalizar(busca) if busca else None
    resultado = []
    for r in rows:
        if busca_norm:
            haystack = " ".join([
                _normalizar(r["origem_nome"]),
                _normalizar(r["destino_nome"]),
                _normalizar(r["operador_nome"]),
                _normalizar(r["modal_nome"]),
            ])
            if busca_norm not in haystack:
                continue

        dias = _dias_desde(r["data_ultima_atualizacao"])
        t_id = r["id"]
        resultado.append({
            "id": t_id,
            "origem_id": r["origem_id"],
            "destino_id": r["destino_id"],
            "origem_nome": r["origem_nome"],
            "destino_nome": r["destino_nome"],
            "operador_id": r["operador_id"],
            "operador_nome": r["operador_nome"] or "",
            "modal_id": r["modal_id"],
            "modal_nome": r["modal_nome"],
            "modal_categoria": r["modal_categoria"],
            "sentido": r["sentido"] or "ida",
            "terminal_origem_nome": r["terminal_origem_nome"],
            "terminal_destino_nome": r["terminal_destino_nome"],
            "distancia_km": float(r["distancia_km"]) if r["distancia_km"] is not None else None,
            "duracao_estimada_minutos": r["duracao_estimada_minutos"],
            "tarifa_base_reais": float(r["tarifa_base_reais"]),
            "tempo_conexao_espera_minutos": r["tempo_conexao_espera_minutos"] if r["tempo_conexao_espera_minutos"] is not None else 45,
            "regime_hidrico_observacao": r["regime_hidrico_observacao"],
            "ativo": bool(r["ativo"]),
            "data_ultima_atualizacao": r["data_ultima_atualizacao"],
            "dias_desde_atualizacao": dias,
            "desatualizado": dias > 30,
            "horarios": horarios_por_trecho.get(t_id, []),
            "acomodacoes": acomodacoes_por_trecho.get(t_id, []),
        })
    return resultado


def listar_trechos(
    db_path: str,
    operador_id: Optional[int] = None,
    ativo: Optional[bool] = None,
    busca: Optional[str] = None,
) -> List[Dict[str, Any]]:
    con = _conectar(db_path)
    try:
        return _montar_trechos(con, operador_id=operador_id, ativo=ativo, busca=busca)
    finally:
        con.close()


def obter_trecho_por_id(db_path: str, trecho_id: int) -> Dict[str, Any]:
    con = _conectar(db_path)
    try:
        itens = _montar_trechos(con, trecho_id=trecho_id)
        if not itens:
            raise ErroDominio(404, "TRECHO_NAO_ENCONTRADO", f"Trecho ID {trecho_id} não encontrado.")
        return itens[0]
    finally:
        con.close()


def _validar_referencias_trecho(con: sqlite3.Connection, origem_id: int, destino_id: int, operador_id: int, modal_id: int):
    if origem_id == destino_id:
        raise ErroDominio(422, "PARAMETRO_INVALIDO", "Campo 'destino_id' deve ser diferente de 'origem_id'.")
    if not con.execute("SELECT id FROM localidade WHERE id = ?", (origem_id,)).fetchone():
        raise ErroDominio(404, "LOCALIDADE_NAO_ENCONTRADA", f"Localidade de origem ID {origem_id} não encontrada.")
    if not con.execute("SELECT id FROM localidade WHERE id = ?", (destino_id,)).fetchone():
        raise ErroDominio(404, "LOCALIDADE_NAO_ENCONTRADA", f"Localidade de destino ID {destino_id} não encontrada.")
    if not con.execute("SELECT id FROM operador WHERE id = ?", (operador_id,)).fetchone():
        raise ErroDominio(404, "OPERADOR_NAO_ENCONTRADO", f"Operador ID {operador_id} não encontrado.")
    if not con.execute("SELECT id FROM modal WHERE id = ?", (modal_id,)).fetchone():
        raise ErroDominio(404, "MODAL_NAO_ENCONTRADO", f"Modal ID {modal_id} não encontrado.")


def criar_trecho(db_path: str, payload: Dict[str, Any]) -> Dict[str, Any]:
    origem_id = payload.get("origem_id")
    destino_id = payload.get("destino_id")
    operador_id = payload.get("operador_id")
    modal_id = payload.get("modal_id")
    duracao = payload.get("duracao_estimada_minutos")
    tarifa = payload.get("tarifa_base_reais")

    if duracao is None or isinstance(duracao, bool) or not isinstance(duracao, int) or duracao <= 0:
        raise ErroDominio(422, "PARAMETRO_INVALIDO", "Campo 'duracao_estimada_minutos' deve ser inteiro maior que zero.")
    if tarifa is None or isinstance(tarifa, bool) or not isinstance(tarifa, (int, float)) or float(tarifa) < 0:
        raise ErroDominio(422, "PARAMETRO_INVALIDO", "Campo 'tarifa_base_reais' deve ser numérico >= 0.")

    sentido = payload.get("sentido", "ida") or "ida"
    if sentido not in ENUM_TRECHO_SENTIDO:
        raise ErroDominio(422, "PARAMETRO_INVALIDO", f"Campo 'sentido' inválido. Permitidos: {', '.join(sorted(ENUM_TRECHO_SENTIDO))}.")

    horarios = _validar_horarios(payload.get("horarios"))
    acomodacoes = _validar_acomodacoes(payload.get("acomodacoes"))

    distancia = payload.get("distancia_km")
    if distancia is not None and (isinstance(distancia, bool) or float(distancia) < 0):
        raise ErroDominio(422, "PARAMETRO_INVALIDO", "Campo 'distancia_km' deve ser >= 0.")

    tempo_esp = payload.get("tempo_conexao_espera_minutos", 45)
    if tempo_esp is None:
        tempo_esp = 45
    if isinstance(tempo_esp, bool) or not isinstance(tempo_esp, int) or tempo_esp < 0:
        raise ErroDominio(422, "PARAMETRO_INVALIDO", "Campo 'tempo_conexao_espera_minutos' deve ser >= 0.")

    ativo = bool(payload.get("ativo", True))
    hoje_iso = date.today().isoformat()

    con = _conectar(db_path)
    try:
        _validar_referencias_trecho(con, origem_id, destino_id, operador_id, modal_id)
        with con:
            cur = con.execute(
                """
                INSERT INTO trecho (
                    origem_id, destino_id, terminal_origem_nome, terminal_destino_nome,
                    operador_id, modal_id, distancia_km, duracao_estimada_minutos,
                    tarifa_base_reais, tempo_conexao_espera_minutos, sentido,
                    regime_hidrico_observacao, data_ultima_atualizacao, ativo
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    origem_id,
                    destino_id,
                    (payload.get("terminal_origem_nome") or "").strip() or None,
                    (payload.get("terminal_destino_nome") or "").strip() or None,
                    operador_id,
                    modal_id,
                    float(distancia) if distancia is not None else None,
                    duracao,
                    float(tarifa),
                    tempo_esp,
                    sentido,
                    (payload.get("regime_hidrico_observacao") or "").strip() or None,
                    hoje_iso,
                    1 if ativo else 0,
                ),
            )
            trecho_id = cur.lastrowid

            for h in horarios:
                con.execute(
                    """
                    INSERT INTO horario_operacao (trecho_id, hora_partida, hora_chegada_estimada, dias_semana_mask, frequencia_descricao, ativo)
                    VALUES (?, ?, ?, ?, ?, 1)
                    """,
                    (trecho_id, h["hora_partida"], h["hora_chegada_estimada"], h["dias_semana_mask"], h["frequencia_descricao"]),
                )

            for ac in acomodacoes:
                con.execute(
                    """
                    INSERT INTO acomodacao_trecho (trecho_id, tipo, regime, valor_total_reais, descricao)
                    VALUES (?, ?, ?, ?, ?)
                    """,
                    (trecho_id, ac["tipo"], ac["regime"], ac["valor_total_reais"], ac["descricao"]),
                )

        return _montar_trechos(con, trecho_id=trecho_id)[0]
    finally:
        con.close()


def atualizar_trecho(db_path: str, trecho_id: int, payload: Dict[str, Any]) -> tuple[Dict[str, Any], str]:
    con = _conectar(db_path)
    try:
        atual = con.execute("SELECT * FROM trecho WHERE id = ?", (trecho_id,)).fetchone()
        if not atual:
            raise ErroDominio(404, "TRECHO_NAO_ENCONTRADO", f"Trecho ID {trecho_id} não encontrado.")

        origem_id = payload["origem_id"] if "origem_id" in payload and payload["origem_id"] is not None else atual["origem_id"]
        destino_id = payload["destino_id"] if "destino_id" in payload and payload["destino_id"] is not None else atual["destino_id"]
        operador_id = payload["operador_id"] if "operador_id" in payload and payload["operador_id"] is not None else atual["operador_id"]
        modal_id = payload["modal_id"] if "modal_id" in payload and payload["modal_id"] is not None else atual["modal_id"]
        _validar_referencias_trecho(con, origem_id, destino_id, operador_id, modal_id)

        duracao = payload["duracao_estimada_minutos"] if "duracao_estimada_minutos" in payload and payload["duracao_estimada_minutos"] is not None else atual["duracao_estimada_minutos"]
        if isinstance(duracao, bool) or not isinstance(duracao, int) or duracao <= 0:
            raise ErroDominio(422, "PARAMETRO_INVALIDO", "Campo 'duracao_estimada_minutos' deve ser inteiro maior que zero.")

        tarifa = payload["tarifa_base_reais"] if "tarifa_base_reais" in payload and payload["tarifa_base_reais"] is not None else atual["tarifa_base_reais"]
        if isinstance(tarifa, bool) or not isinstance(tarifa, (int, float)) or float(tarifa) < 0:
            raise ErroDominio(422, "PARAMETRO_INVALIDO", "Campo 'tarifa_base_reais' deve ser numérico >= 0.")

        sentido = payload["sentido"] if "sentido" in payload and payload["sentido"] is not None else atual["sentido"]
        if sentido not in ENUM_TRECHO_SENTIDO:
            raise ErroDominio(422, "PARAMETRO_INVALIDO", f"Campo 'sentido' inválido. Permitidos: {', '.join(sorted(ENUM_TRECHO_SENTIDO))}.")

        horarios_novos = _validar_horarios(payload["horarios"]) if "horarios" in payload and payload["horarios"] is not None else None
        acomodacoes_novas = _validar_acomodacoes(payload["acomodacoes"]) if "acomodacoes" in payload and payload["acomodacoes"] is not None else None

        term_orig = payload["terminal_origem_nome"] if "terminal_origem_nome" in payload else atual["terminal_origem_nome"]
        term_dest = payload["terminal_destino_nome"] if "terminal_destino_nome" in payload else atual["terminal_destino_nome"]
        dist = payload["distancia_km"] if "distancia_km" in payload else atual["distancia_km"]
        if dist is not None and (isinstance(dist, bool) or float(dist) < 0):
            raise ErroDominio(422, "PARAMETRO_INVALIDO", "Campo 'distancia_km' deve ser >= 0.")
        tempo_esp = payload["tempo_conexao_espera_minutos"] if "tempo_conexao_espera_minutos" in payload and payload["tempo_conexao_espera_minutos"] is not None else atual["tempo_conexao_espera_minutos"]
        regime_obs = payload["regime_hidrico_observacao"] if "regime_hidrico_observacao" in payload else atual["regime_hidrico_observacao"]
        ativo_novo = bool(payload["ativo"]) if "ativo" in payload and payload["ativo"] is not None else bool(atual["ativo"])

        acao = "atualizado"
        if set(payload.keys()) == {"ativo"} or ("ativo" in payload and bool(atual["ativo"]) != ativo_novo):
            acao = "ativado" if ativo_novo else "desativado"

        hoje_iso = date.today().isoformat()

        with con:
            con.execute(
                """
                UPDATE trecho
                SET origem_id = ?, destino_id = ?, operador_id = ?, modal_id = ?,
                    sentido = ?, terminal_origem_nome = ?, terminal_destino_nome = ?,
                    distancia_km = ?, duracao_estimada_minutos = ?, tarifa_base_reais = ?,
                    tempo_conexao_espera_minutos = ?, regime_hidrico_observacao = ?,
                    ativo = ?, data_ultima_atualizacao = ?
                WHERE id = ?
                """,
                (
                    origem_id,
                    destino_id,
                    operador_id,
                    modal_id,
                    sentido,
                    term_orig,
                    term_dest,
                    float(dist) if dist is not None else None,
                    duracao,
                    float(tarifa),
                    tempo_esp,
                    regime_obs,
                    1 if ativo_novo else 0,
                    hoje_iso,
                    trecho_id,
                ),
            )
            if horarios_novos is not None:
                con.execute("DELETE FROM horario_operacao WHERE trecho_id = ?", (trecho_id,))
                for h in horarios_novos:
                    con.execute(
                        """
                        INSERT INTO horario_operacao (trecho_id, hora_partida, hora_chegada_estimada, dias_semana_mask, frequencia_descricao, ativo)
                        VALUES (?, ?, ?, ?, ?, 1)
                        """,
                        (trecho_id, h["hora_partida"], h["hora_chegada_estimada"], h["dias_semana_mask"], h["frequencia_descricao"]),
                    )
            if acomodacoes_novas is not None:
                con.execute("DELETE FROM acomodacao_trecho WHERE trecho_id = ?", (trecho_id,))
                for ac in acomodacoes_novas:
                    con.execute(
                        """
                        INSERT INTO acomodacao_trecho (trecho_id, tipo, regime, valor_total_reais, descricao)
                        VALUES (?, ?, ?, ?, ?)
                        """,
                        (trecho_id, ac["tipo"], ac["regime"], ac["valor_total_reais"], ac["descricao"]),
                    )

        return _montar_trechos(con, trecho_id=trecho_id)[0], acao
    finally:
        con.close()
