"""
Autenticação de demonstração para o painel administrativo (Tela A01).
Implementa JWT HS256 mínimo usando apenas a biblioteca padrão Python.
Nota: credenciais configuráveis via variáveis de ambiente; não destinado à produção.
"""

from __future__ import annotations

import base64
import hashlib
import hmac
import json
import logging
import os
import secrets
import time
from typing import Optional

from fastapi import Depends, HTTPException, Request
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

logger = logging.getLogger("embarque.auth")

TOKEN_TTL_SEGUNDOS = 28800  # 8 horas

_SEGREDO_DINAMICO: Optional[str] = None
_bearer_scheme = HTTPBearer(auto_error=False)


def _obter_segredo() -> str:
    global _SEGREDO_DINAMICO
    seg = os.getenv("JWT_SEGREDO", "").strip()
    if seg:
        return seg
    if _SEGREDO_DINAMICO is None:
        _SEGREDO_DINAMICO = secrets.token_hex(32)
        logger.warning(
            "JWT_SEGREDO não definido; segredo aleatório gerado para esta execução "
            "(sessões serão invalidadas ao reiniciar o servidor)."
        )
    return _SEGREDO_DINAMICO


def _obter_credenciais_demo() -> tuple[str, str]:
    email = os.getenv("ADMIN_EMAIL", "").strip() or "admin@embarque.local"
    senha = os.getenv("ADMIN_SENHA", "").strip() or "admin123"
    return email, senha


def _b64url_encode(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode("ascii")


def _b64url_decode(data: str) -> bytes:
    padding = "=" * ((4 - len(data) % 4) % 4)
    return base64.urlsafe_b64decode(data + padding)


def gerar_token_jwt(sub: str, ttl_segundos: int = TOKEN_TTL_SEGUNDOS, agora: Optional[int] = None) -> str:
    """Gera um token JWT HS256 assinado com HMAC-SHA256."""
    iat = int(agora if agora is not None else time.time())
    exp = iat + ttl_segundos
    header = {"alg": "HS256", "typ": "JWT"}
    payload = {"sub": sub, "iat": iat, "exp": exp}

    header_b64 = _b64url_encode(json.dumps(header, separators=(",", ":")).encode("utf-8"))
    payload_b64 = _b64url_encode(json.dumps(payload, separators=(",", ":")).encode("utf-8"))
    signing_input = f"{header_b64}.{payload_b64}".encode("ascii")

    sig = hmac.new(_obter_segredo().encode("utf-8"), signing_input, hashlib.sha256).digest()
    return f"{header_b64}.{payload_b64}.{_b64url_encode(sig)}"


def verificar_token_jwt(token: str, agora: Optional[int] = None) -> Optional[dict]:
    """Valida assinatura HMAC-SHA256 e expiração do token JWT. Retorna payload ou None."""
    if not token or not isinstance(token, str):
        return None
    partes = token.split(".")
    if len(partes) != 3:
        return None

    header_b64, payload_b64, sig_b64 = partes
    signing_input = f"{header_b64}.{payload_b64}".encode("ascii")
    expected_sig = hmac.new(_obter_segredo().encode("utf-8"), signing_input, hashlib.sha256).digest()

    try:
        actual_sig = _b64url_decode(sig_b64)
    except Exception:
        return None

    if not hmac.compare_digest(actual_sig, expected_sig):
        return None

    try:
        payload = json.loads(_b64url_decode(payload_b64).decode("utf-8"))
    except Exception:
        return None

    exp = payload.get("exp")
    now = int(agora if agora is not None else time.time())
    if not isinstance(exp, (int, float)) or exp <= now:
        return None

    return payload


def autenticar_credenciais(email: str, senha: str) -> Optional[str]:
    """Verifica email e senha em tempo constante e retorna token JWT se válidos."""
    email_esperado, senha_esperada = _obter_credenciais_demo()
    email_ok = hmac.compare_digest(email.strip().lower().encode("utf-8"), email_esperado.lower().encode("utf-8"))
    senha_ok = hmac.compare_digest(senha.encode("utf-8"), senha_esperada.encode("utf-8"))
    if not (email_ok and senha_ok):
        return None
    return gerar_token_jwt(sub=email_esperado)


def exigir_admin(
    request: Request,
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(_bearer_scheme),
) -> dict:
    """Dependência FastAPI que exige Bearer JWT válido nas rotas administrativas."""
    if credentials is None or credentials.scheme.lower() != "bearer" or not credentials.credentials:
        raise HTTPException(
            status_code=401,
            detail={
                "codigo": "NAO_AUTENTICADO",
                "mensagem": "Token de autenticação ausente, inválido ou expirado.",
            },
        )
    payload = verificar_token_jwt(credentials.credentials)
    if payload is None:
        raise HTTPException(
            status_code=401,
            detail={
                "codigo": "NAO_AUTENTICADO",
                "mensagem": "Token de autenticação ausente, inválido ou expirado.",
            },
        )
    return payload
