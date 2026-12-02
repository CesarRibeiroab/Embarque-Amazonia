"""
Embarque Amazônia — Implementação da API REST (FastAPI)
Localizado em: api/main.py

Implementa os endpoints essenciais com suporte aos filtros de critérios, modais e data,
consulta direta de rotas por ID determinístico (/api/v1/rotas/{id}),
além de padronizar respostas de erro de acordo com ErroPadrao do openapi.yaml.
"""

from contextlib import asynccontextmanager
from datetime import datetime
import os
import re
import sys
import unicodedata
from typing import List, Optional, Dict, Any
from fastapi import FastAPI, Request, status, Query, Depends, HTTPException
from fastapi.exception_handlers import request_validation_exception_handler
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field

# Adiciona o diretório api ao path
sys.path.insert(0, os.path.dirname(__file__))

from auth import autenticar_credenciais, exigir_admin, TOKEN_TTL_SEGUNDOS
from engine.route_engine import MotorRoteamentoMultimodal, RotaNaoEncontradaException, OpcaoRota
from repositorio import (
    ErroDominio,
    criar_localidade,
    listar_operadores,
    criar_operador,
    listar_trechos,
    obter_trecho_por_id,
    criar_trecho,
    atualizar_trecho,
)


def normalizar_texto(texto: Optional[str]) -> str:
    """Normaliza texto removendo acentos e convertendo para minúsculas."""
    if not texto:
        return ""
    return unicodedata.normalize('NFKD', texto).encode('ascii', 'ignore').decode('utf-8').strip().lower()


# Caminho dinâmico para a base relacional (permite sobrescrita por EMBARQUE_DB_PATH)
_DEFAULT_DB_PATH = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "database", "embarque.db"))
DB_PATH = os.path.abspath(os.getenv("EMBARQUE_DB_PATH").strip()) if os.getenv("EMBARQUE_DB_PATH", "").strip() else _DEFAULT_DB_PATH


def obter_db_path() -> str:
    """Resolve dinamicamente o caminho do banco respeitando monkeypatch de DB_PATH ou EMBARQUE_DB_PATH."""
    if DB_PATH != _DEFAULT_DB_PATH:
        return DB_PATH
    env_path = os.getenv("EMBARQUE_DB_PATH", "").strip()
    if env_path:
        return os.path.abspath(env_path)
    return DB_PATH

# Inicializa o motor de rotas
motor = MotorRoteamentoMultimodal()


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Gerencia ciclo de vida da aplicação carregando a base se existente."""
    db_path = obter_db_path()
    if os.path.exists(db_path):
        motor.carregar_do_banco(db_path)
    yield


app = FastAPI(
    title="Embarque Amazônia — REST API",
    description="API de Roteamento Multimodal e Gestão de Malha de Transportes para a Amazônia Legal",
    version="1.0.0",
    lifespan=lifespan
)

# Configuração de CORS (libera porta padrão do Vite e origens configuradas)
cors_origins_env = os.getenv("CORS_ORIGINS", "")
allowed_origins = [o.strip() for o in cors_origins_env.split(",") if o.strip()]
if not allowed_origins:
    allowed_origins = ["http://localhost:5173", "http://127.0.0.1:5173", "http://localhost:3000"]

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins if "*" not in allowed_origins else ["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


class LocalidadeResponse(BaseModel):
    id: int
    nome: str
    uf: str
    e_polo_regional: bool
    tipo: Optional[str] = None
    codigo_ibge: Optional[str] = None
    codigo_iata: Optional[str] = None
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    ativo: bool = True


class ModalResponse(BaseModel):
    id: int
    codigo: str
    nome: str
    categoria: str


class TrechoResponse(BaseModel):
    id: int
    origem_nome: str
    destino_nome: str
    modal_nome: str
    modal_codigo: str = ""
    modal_categoria: str = ""
    operador_nome: str
    terminal_origem_nome: str = ""
    terminal_destino_nome: str = ""
    duracao_minutos: int
    tarifa_reais: float
    data_ultima_atualizacao: str
    hora_partida: Optional[str] = None
    hora_chegada_estimada: Optional[str] = None
    partida_dia_offset: Optional[int] = None
    chegada_dia_offset: Optional[int] = None
    frequencia_descricao: Optional[str] = None
    dias_semana_mask: int = 127
    acomodacoes: List[Dict[str, Any]] = Field(default_factory=list)
    regime_hidrico_observacao: Optional[str] = None
    telefone_contato: Optional[str] = None
    intervalo_conexao_minutos: Optional[int] = None
    origem_localidade_id: Optional[int] = None
    destino_localidade_id: Optional[int] = None
    origem_latitude: Optional[float] = None
    origem_longitude: Optional[float] = None
    destino_latitude: Optional[float] = None
    destino_longitude: Optional[float] = None


class OpcaoRotaResponse(BaseModel):
    id: str
    origem_nome: str
    destino_nome: str
    modais: List[str]
    preco_total: float
    duracao_total_minutos: int
    duracao_total_formatada: str
    numero_trechos: int
    numero_conexoes: int
    selo: List[str] = Field(default_factory=list)
    atualizado_em: str = ""
    data_atualizacao_iso: str = ""
    dias_desde_atualizacao: int = 0
    data_viagem: Optional[str] = None
    hora_partida: Optional[str] = None
    chegada_estimada: Optional[str] = None
    chegada_dia_offset: Optional[int] = None
    chegada_estimada_iso: Optional[str] = None
    trechos: List[TrechoResponse] = Field(default_factory=list)


class ConsultaRotasResponse(BaseModel):
    origem: str
    destino: str
    criterio_ordenacao: str
    total_opcoes: int
    rotas: List[OpcaoRotaResponse]


class ErroPadraoResponse(BaseModel):
    codigo: str
    mensagem: str


class LoginRequisicao(BaseModel):
    email: str = Field(..., min_length=1)
    senha: str = Field(..., min_length=1)


class LoginResposta(BaseModel):
    access_token: str
    token_type: str = "bearer"
    expires_in: int = TOKEN_TTL_SEGUNDOS


class BlocoAuditoria(BaseModel):
    acao: str
    atualizado_em: str
    motor_recarregado: bool = True
    trechos_ativos_no_motor: int


class NovaLocalidadeRequisicao(BaseModel):
    nome: str
    uf: str
    tipo: str
    codigo_ibge: Optional[str] = None
    codigo_iata: Optional[str] = None
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    e_polo_regional: bool = False


class ModalOperadorVinculoInput(BaseModel):
    modal_id: int
    numero_registro: Optional[str] = None
    orgao_emissor: Optional[str] = None


class NovoOperadorRequisicao(BaseModel):
    razao_social: str
    tipo_operador: str
    nome_fantasia: Optional[str] = None
    cnpj_cpf: Optional[str] = None
    telefone_contato: Optional[str] = None
    email_contato: Optional[str] = None
    cidade_base_id: Optional[int] = None
    modais: List[ModalOperadorVinculoInput] = Field(default_factory=list)


class HorarioEscritaInput(BaseModel):
    hora_partida: str
    hora_chegada_estimada: Optional[str] = None
    dias_semana_mask: int = 127
    frequencia_descricao: Optional[str] = None


class AcomodacaoEscritaInput(BaseModel):
    tipo: str
    regime: str = "fixo"
    valor_total_reais: float
    descricao: Optional[str] = None


class NovoTrechoRequisicao(BaseModel):
    origem_id: int
    destino_id: int
    operador_id: int
    modal_id: int
    duracao_estimada_minutos: int
    tarifa_base_reais: float
    sentido: str = "ida"
    terminal_origem_nome: Optional[str] = None
    terminal_destino_nome: Optional[str] = None
    distancia_km: Optional[float] = None
    tempo_conexao_espera_minutos: int = 45
    regime_hidrico_observacao: Optional[str] = None
    ativo: bool = True
    horarios: List[HorarioEscritaInput] = Field(default_factory=list)
    acomodacoes: List[AcomodacaoEscritaInput] = Field(default_factory=list)


class PatchTrechoRequisicao(BaseModel):
    origem_id: Optional[int] = None
    destino_id: Optional[int] = None
    operador_id: Optional[int] = None
    modal_id: Optional[int] = None
    duracao_estimada_minutos: Optional[int] = None
    tarifa_base_reais: Optional[float] = None
    sentido: Optional[str] = None
    terminal_origem_nome: Optional[str] = None
    terminal_destino_nome: Optional[str] = None
    distancia_km: Optional[float] = None
    tempo_conexao_espera_minutos: Optional[int] = None
    regime_hidrico_observacao: Optional[str] = None
    ativo: Optional[bool] = None
    horarios: Optional[List[HorarioEscritaInput]] = None
    acomodacoes: Optional[List[AcomodacaoEscritaInput]] = None


def serializar_opcao_rota(opcao: OpcaoRota, motor_inst: MotorRoteamentoMultimodal) -> OpcaoRotaResponse:
    """Função única de serialização de OpcaoRota para OpcaoRotaResponse."""
    trechos_resp: List[TrechoResponse] = []
    detalhes = opcao.detalhes_trechos if opcao.detalhes_trechos else [{"trecho": t} for t in opcao.trechos]

    for i, det in enumerate(detalhes):
        t = det.get("trecho") or opcao.trechos[i]
        orig_loc = motor_inst.localidades.get(t.origem_id)
        dest_loc = motor_inst.localidades.get(t.destino_id)
        orig_nome = orig_loc.nome if orig_loc else str(t.origem_id)
        dest_nome = dest_loc.nome if dest_loc else str(t.destino_id)

        trechos_resp.append(TrechoResponse(
            id=t.id,
            origem_nome=orig_nome,
            destino_nome=dest_nome,
            modal_nome=t.modal_nome,
            modal_codigo=t.modal_codigo,
            modal_categoria=t.modal_categoria,
            operador_nome=t.operador_nome,
            terminal_origem_nome=t.terminal_origem,
            terminal_destino_nome=t.terminal_destino,
            duracao_minutos=t.duracao_minutos,
            tarifa_reais=t.tarifa_reais,
            data_ultima_atualizacao=t.data_ultima_atualizacao,
            hora_partida=det.get("hora_partida"),
            hora_chegada_estimada=det.get("hora_chegada_estimada"),
            partida_dia_offset=det.get("partida_dia_offset"),
            chegada_dia_offset=det.get("chegada_dia_offset"),
            frequencia_descricao=t.frequencia_descricao,
            dias_semana_mask=t.dias_semana_mask,
            acomodacoes=t.acomodacoes or [],
            regime_hidrico_observacao=t.regime_hidrico_observacao,
            telefone_contato=t.telefone_contato,
            intervalo_conexao_minutos=det.get("intervalo_conexao_minutos"),
            origem_localidade_id=t.origem_id,
            destino_localidade_id=t.destino_id,
            origem_latitude=orig_loc.latitude if orig_loc else None,
            origem_longitude=orig_loc.longitude if orig_loc else None,
            destino_latitude=dest_loc.latitude if dest_loc else None,
            destino_longitude=dest_loc.longitude if dest_loc else None,
        ))

    modais_list = list(dict.fromkeys(t.modal_nome for t in opcao.trechos))

    return OpcaoRotaResponse(
        id=opcao.id,
        origem_nome=opcao.origem_nome,
        destino_nome=opcao.destino_nome,
        modais=modais_list,
        preco_total=opcao.custo_total_reais,
        duracao_total_minutos=opcao.duracao_total_minutos,
        duracao_total_formatada=opcao.duracao_formatada,
        numero_trechos=len(opcao.trechos),
        numero_conexoes=opcao.numero_transbordos,
        selo=opcao.selos,
        atualizado_em=opcao.texto_recencia,
        data_atualizacao_iso=opcao.data_atualizacao_iso,
        dias_desde_atualizacao=opcao.dias_max_desatualizacao,
        data_viagem=opcao.data_viagem,
        hora_partida=opcao.hora_partida,
        chegada_estimada=opcao.chegada_estimada,
        chegada_dia_offset=opcao.chegada_dia_offset,
        chegada_estimada_iso=opcao.chegada_estimada_iso,
        trechos=trechos_resp
    )


@app.exception_handler(RequestValidationError)
async def validation_exception_handler(request: Request, exc: RequestValidationError):
    """Padroniza erros 422 de parâmetros ausentes ou malformados nas rotas /api/v1/*."""
    if not request.url.path.startswith("/api/v1/"):
        return await request_validation_exception_handler(request, exc)

    erros = []
    for err in exc.errors():
        loc = ".".join(str(x) for x in err.get("loc", []) if x != "query")
        msg = err.get("msg", "Parâmetro inválido")
        erros.append(f"{loc}: {msg}" if loc else msg)
    detalhe = "; ".join(erros) if erros else "Parâmetros obrigatórios ausentes ou inválidos."
    return JSONResponse(
        status_code=422,
        content={
            "codigo": "PARAMETRO_INVALIDO",
            "mensagem": f"Parâmetro inválido ou ausente: {detalhe}"
        }
    )


@app.exception_handler(ErroDominio)
async def dominio_exception_handler(request: Request, exc: ErroDominio):
    return JSONResponse(
        status_code=exc.status_code,
        content={"codigo": exc.codigo, "mensagem": exc.mensagem},
    )


@app.exception_handler(HTTPException)
async def http_exception_handler(request: Request, exc: HTTPException):
    """Padroniza HTTPException em ErroPadrao nas rotas /api/v1/*."""
    if not request.url.path.startswith("/api/v1/"):
        return JSONResponse(status_code=exc.status_code, content={"detail": exc.detail})
    if isinstance(exc.detail, dict) and "codigo" in exc.detail and "mensagem" in exc.detail:
        return JSONResponse(status_code=exc.status_code, content=exc.detail)
    return JSONResponse(
        status_code=exc.status_code,
        content={"codigo": "ERRO_HTTP", "mensagem": str(exc.detail)},
    )


@app.post(
    "/api/v1/auth/login",
    response_model=LoginResposta,
    responses={401: {"model": ErroPadraoResponse}, 422: {"model": ErroPadraoResponse}},
    tags=["Administrador - Autenticação"],
)
def login_admin(cred: LoginRequisicao):
    token = autenticar_credenciais(cred.email, cred.senha)
    if not token:
        return JSONResponse(
            status_code=status.HTTP_401_UNAUTHORIZED,
            content={
                "codigo": "CREDENCIAIS_INVALIDAS",
                "mensagem": "E-mail ou senha incorretos.",
            },
        )
    return LoginResposta(access_token=token, token_type="bearer", expires_in=TOKEN_TTL_SEGUNDOS)


def _serializar_localidade(loc) -> LocalidadeResponse:
    return LocalidadeResponse(
        id=loc.id,
        nome=loc.nome,
        uf=loc.uf,
        e_polo_regional=loc.polo_regional,
        tipo=loc.tipo,
        codigo_ibge=loc.codigo_ibge,
        codigo_iata=loc.codigo_iata,
        latitude=loc.latitude,
        longitude=loc.longitude,
        ativo=loc.ativo,
    )


@app.get("/api/v1/modais", response_model=List[ModalResponse], responses={503: {"model": ErroPadraoResponse}}, tags=["Passageiro - Modais"])
def listar_modais():
    db_path = obter_db_path()
    if not os.path.exists(db_path):
        return JSONResponse(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            content={
                "codigo": "BANCO_INDISPONIVEL",
                "mensagem": "Base de dados relacional indisponível ou não inicializada. Execute python database/init_db.py."
            }
        )
    import sqlite3
    con = sqlite3.connect(db_path)
    try:
        rows = con.execute("SELECT id, codigo, nome, categoria FROM modal ORDER BY id ASC").fetchall()
    finally:
        con.close()
    return [ModalResponse(id=r[0], codigo=r[1], nome=r[2], categoria=r[3]) for r in rows]


@app.get("/api/v1/localidades", response_model=List[LocalidadeResponse], responses={503: {"model": ErroPadraoResponse}}, tags=["Passageiro - Localidades"])
def listar_localidades(busca: Optional[str] = Query(None, description="Termo para autocompletar nome da localidade")):
    db_path = obter_db_path()
    if not os.path.exists(db_path):
        return JSONResponse(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            content={
                "codigo": "BANCO_INDISPONIVEL",
                "mensagem": "Base de dados relacional indisponível ou não inicializada. Execute python database/init_db.py."
            }
        )

    if not motor.localidades:
        motor.carregar_do_banco(db_path)

    res = []
    termo_busca = normalizar_texto(busca) if busca else None
    for loc in motor.localidades.values():
        if termo_busca:
            if termo_busca in normalizar_texto(loc.nome):
                res.append(_serializar_localidade(loc))
        else:
            res.append(_serializar_localidade(loc))
    return res


@app.get("/api/v1/rotas", response_model=ConsultaRotasResponse, responses={404: {"model": ErroPadraoResponse}, 422: {"model": ErroPadraoResponse}, 503: {"model": ErroPadraoResponse}}, tags=["Passageiro - Roteamento"])
def buscar_rotas(
    origem: str = Query(..., min_length=1, description="Nome da localidade de origem (ex. Belém)"),
    destino: str = Query(..., min_length=1, description="Nome da localidade de destino (ex. Manaus)"),
    data: Optional[str] = Query(None, description="Data pretendida da viagem no formato ISO (YYYY-MM-DD)"),
    criterio: Optional[str] = Query("menor_tempo", description="menor_tempo | menor_custo | mais_confiavel"),
    modais: Optional[str] = Query(None, description="Modais permitidos separados por vírgula (ex: aviao_regional,barco_regional)")
):
    db_path = obter_db_path()
    if not os.path.exists(db_path):
        return JSONResponse(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            content={
                "codigo": "BANCO_INDISPONIVEL",
                "mensagem": "Base de dados relacional indisponível ou não inicializada. Execute python database/init_db.py."
            }
        )

    if not motor.localidades:
        motor.carregar_do_banco(db_path)

    # 1. Validação: Origem e Destino preenchidos e distintos
    origem_norm = normalizar_texto(origem)
    destino_norm = normalizar_texto(destino)
    if not origem_norm or not destino_norm:
        return JSONResponse(
            status_code=422,
            content={
                "codigo": "PARAMETRO_INVALIDO",
                "mensagem": "Origem e destino são obrigatórios."
            }
        )
    if origem_norm == destino_norm:
        return JSONResponse(
            status_code=422,
            content={
                "codigo": "PARAMETRO_INVALIDO",
                "mensagem": "Origem e destino não podem ser a mesma localidade."
            }
        )

    # 2. Validação: Critério válido
    criterios_validos = {"menor_tempo", "menor_custo", "mais_confiavel"}
    crit_escolhido = criterio.strip().lower() if criterio else "menor_tempo"
    if crit_escolhido not in criterios_validos:
        return JSONResponse(
            status_code=422,
            content={
                "codigo": "PARAMETRO_INVALIDO",
                "mensagem": f"Critério '{criterio}' inválido. Valores permitidos: {', '.join(sorted(criterios_validos))}."
            }
        )

    # 3. Validação: Formato de data ISO
    if data:
        try:
            datetime.strptime(data.strip(), "%Y-%m-%d")
        except ValueError:
            return JSONResponse(
                status_code=422,
                content={
                    "codigo": "PARAMETRO_INVALIDO",
                    "mensagem": f"Formato de data '{data}' inválido. Utilize o padrão ISO YYYY-MM-DD (ex: 2026-11-20)."
                }
            )

    # 4. Localizar IDs das localidades
    origem_id = None
    destino_id = None
    for loc_id, loc in motor.localidades.items():
        loc_norm = normalizar_texto(loc.nome)
        if loc_norm == origem_norm:
            origem_id = loc_id
        if loc_norm == destino_norm:
            destino_id = loc_id

    if not origem_id or not destino_id:
        return JSONResponse(
            status_code=status.HTTP_404_NOT_FOUND,
            content={"codigo": "LOCALIDADE_NAO_ENCONTRADA", "mensagem": "Origem ou destino não localizados na malha de transporte."}
        )

    # Processar filtro de modais se fornecido
    modais_lista = [m.strip().lower() for m in modais.split(",") if m.strip()] if modais else []
    modais_filtro = modais_lista or None

    rotas_calculadas = motor.calcular_rotas(
        origem_id=origem_id,
        destino_id=destino_id,
        criterio=crit_escolhido,
        modais_filtro=modais_filtro,
        data_viagem=data
    )

    # Se não houver rotas viáveis, retorna 200 OK com lista vazia (conforme tela P10a 'sem resultados')
    if not rotas_calculadas:
        return ConsultaRotasResponse(
            origem=origem,
            destino=destino,
            criterio_ordenacao=crit_escolhido,
            total_opcoes=0,
            rotas=[]
        )

    rotas_resp = [serializar_opcao_rota(r, motor) for r in rotas_calculadas]

    return ConsultaRotasResponse(
        origem=origem,
        destino=destino,
        criterio_ordenacao=crit_escolhido,
        total_opcoes=len(rotas_resp),
        rotas=rotas_resp
    )


PADRAO_ID_ROTA = re.compile(r"^rota-t\d+(-t\d+)*$")


@app.get(
    "/api/v1/rotas/{id}",
    response_model=OpcaoRotaResponse,
    responses={
        404: {"model": ErroPadraoResponse},
        422: {"model": ErroPadraoResponse},
        503: {"model": ErroPadraoResponse}
    },
    tags=["Passageiro - Roteamento"]
)
def obter_detalhe_rota(
    id: str,
    data: Optional[str] = Query(None, description="Data pretendida da viagem no formato ISO (YYYY-MM-DD)")
):
    """
    Recupera os detalhes completos de uma rota específica a partir de seu ID determinístico.
    Retorna a linha do tempo discriminando paradas, horários acumulados, tempos de conexão e dados cadastrais.
    """
    db_path = obter_db_path()
    if not os.path.exists(db_path):
        return JSONResponse(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            content={
                "codigo": "BANCO_INDISPONIVEL",
                "mensagem": "Base de dados relacional indisponível ou não inicializada. Execute python database/init_db.py."
            }
        )

    if not motor.localidades:
        motor.carregar_do_banco(db_path)

    # 1. Validação do formato do ID
    if not id or not PADRAO_ID_ROTA.match(id):
        return JSONResponse(
            status_code=422,
            content={
                "codigo": "PARAMETRO_INVALIDO",
                "mensagem": f"ID de rota '{id}' inválido. Formato esperado: rota-t{{id}} (ex: rota-t3-t4)."
            }
        )

    # 2. Validação da data ISO
    if data:
        try:
            datetime.strptime(data.strip(), "%Y-%m-%d")
        except ValueError:
            return JSONResponse(
                status_code=422,
                content={
                    "codigo": "PARAMETRO_INVALIDO",
                    "mensagem": f"Formato de data '{data}' inválido. Utilize o padrão ISO YYYY-MM-DD (ex: 2026-11-20)."
                }
            )

    # 3. Extração dos IDs numéricos dos trechos
    trecho_ids = [int(num) for num in re.findall(r"\d+", id)]

    try:
        rota_opcao = motor.obter_rota_por_ids(trecho_ids, data_viagem=data)
    except RotaNaoEncontradaException as e:
        return JSONResponse(
            status_code=status.HTTP_404_NOT_FOUND,
            content={
                "codigo": "ROTA_NAO_ENCONTRADA",
                "mensagem": str(e.mensagem)
            }
        )
    except ValueError as ve:
        return JSONResponse(
            status_code=422,
            content={
                "codigo": "PARAMETRO_INVALIDO",
                "mensagem": str(ve)
            }
        )

    return serializar_opcao_rota(rota_opcao, motor)


def _garantir_banco_ou_503() -> Optional[str]:
    db_path = obter_db_path()
    if not os.path.exists(db_path):
        return None
    return db_path


def _resposta_503() -> JSONResponse:
    return JSONResponse(
        status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
        content={
            "codigo": "BANCO_INDISPONIVEL",
            "mensagem": "Base de dados relacional indisponível ou não inicializada. Execute python database/init_db.py."
        }
    )


def _gerar_auditoria(acao: str, db_path: str) -> Dict[str, Any]:
    total_ativos = motor.recarregar(db_path)
    return {
        "acao": acao,
        "atualizado_em": datetime.now().strftime("%Y-%m-%dT%H:%M:%S"),
        "motor_recarregado": True,
        "trechos_ativos_no_motor": total_ativos,
    }


@app.post(
    "/api/v1/localidades",
    status_code=status.HTTP_201_CREATED,
    responses={
        401: {"model": ErroPadraoResponse},
        409: {"model": ErroPadraoResponse},
        422: {"model": ErroPadraoResponse},
        503: {"model": ErroPadraoResponse},
    },
    tags=["Administrador - Cadastro"],
)
def cadastrar_localidade_admin(
    body: NovaLocalidadeRequisicao,
    _admin: dict = Depends(exigir_admin),
):
    db_path = _garantir_banco_ou_503()
    if not db_path:
        return _resposta_503()

    item = criar_localidade(db_path, body.model_dump())
    item["auditoria"] = _gerar_auditoria("criado", db_path)
    return item


@app.get(
    "/api/v1/operadores",
    responses={401: {"model": ErroPadraoResponse}, 503: {"model": ErroPadraoResponse}},
    tags=["Administrador - Cadastro"],
)
def listar_operadores_admin(_admin: dict = Depends(exigir_admin)):
    db_path = _garantir_banco_ou_503()
    if not db_path:
        return _resposta_503()
    return listar_operadores(db_path)


@app.post(
    "/api/v1/operadores",
    status_code=status.HTTP_201_CREATED,
    responses={
        401: {"model": ErroPadraoResponse},
        404: {"model": ErroPadraoResponse},
        422: {"model": ErroPadraoResponse},
        503: {"model": ErroPadraoResponse},
    },
    tags=["Administrador - Cadastro"],
)
def cadastrar_operador_admin(
    body: NovoOperadorRequisicao,
    _admin: dict = Depends(exigir_admin),
):
    db_path = _garantir_banco_ou_503()
    if not db_path:
        return _resposta_503()

    item = criar_operador(db_path, body.model_dump())
    item["auditoria"] = _gerar_auditoria("criado", db_path)
    return item


@app.get(
    "/api/v1/trechos",
    responses={401: {"model": ErroPadraoResponse}, 503: {"model": ErroPadraoResponse}},
    tags=["Administrador - Cadastro"],
)
def listar_trechos_admin(
    operador_id: Optional[int] = Query(None),
    ativo: Optional[bool] = Query(None),
    busca: Optional[str] = Query(None),
    _admin: dict = Depends(exigir_admin),
):
    db_path = _garantir_banco_ou_503()
    if not db_path:
        return _resposta_503()
    return listar_trechos(db_path, operador_id=operador_id, ativo=ativo, busca=busca)


@app.get(
    "/api/v1/trechos/{id}",
    responses={
        401: {"model": ErroPadraoResponse},
        404: {"model": ErroPadraoResponse},
        503: {"model": ErroPadraoResponse},
    },
    tags=["Administrador - Cadastro"],
)
def obter_trecho_admin(id: int, _admin: dict = Depends(exigir_admin)):
    db_path = _garantir_banco_ou_503()
    if not db_path:
        return _resposta_503()
    return obter_trecho_por_id(db_path, id)


@app.post(
    "/api/v1/trechos",
    status_code=status.HTTP_201_CREATED,
    responses={
        401: {"model": ErroPadraoResponse},
        404: {"model": ErroPadraoResponse},
        422: {"model": ErroPadraoResponse},
        503: {"model": ErroPadraoResponse},
    },
    tags=["Administrador - Cadastro"],
)
def cadastrar_trecho_admin(
    body: NovoTrechoRequisicao,
    _admin: dict = Depends(exigir_admin),
):
    db_path = _garantir_banco_ou_503()
    if not db_path:
        return _resposta_503()

    item = criar_trecho(db_path, body.model_dump())
    item["auditoria"] = _gerar_auditoria("criado", db_path)
    return item


@app.patch(
    "/api/v1/trechos/{id}",
    responses={
        401: {"model": ErroPadraoResponse},
        404: {"model": ErroPadraoResponse},
        422: {"model": ErroPadraoResponse},
        503: {"model": ErroPadraoResponse},
    },
    tags=["Administrador - Cadastro"],
)
def atualizar_trecho_admin(
    id: int,
    body: PatchTrechoRequisicao,
    _admin: dict = Depends(exigir_admin),
):
    db_path = _garantir_banco_ou_503()
    if not db_path:
        return _resposta_503()

    payload = body.model_dump(exclude_unset=True)
    item, acao = atualizar_trecho(db_path, id, payload)
    item["auditoria"] = _gerar_auditoria(acao, db_path)
    return item
