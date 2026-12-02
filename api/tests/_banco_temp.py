"""Auxiliar para criar banco SQLite temporário isolado em testes de escrita."""
import os
import sqlite3
import tempfile
from pathlib import Path

DATABASE_DIR = Path(__file__).resolve().parents[2] / "database"
SCHEMA_SQL = DATABASE_DIR / "schema.sql"
SEED_SQL = DATABASE_DIR / "seed.sql"


def criar_banco_temporario(prefixo: str = "embarque_test_") -> str:
    """Cria um SQLite temporário a partir de schema.sql e seed.sql e retorna o caminho."""
    fd, temp_path = tempfile.mkstemp(prefix=prefixo, suffix=".db")
    os.close(fd)

    con = sqlite3.connect(temp_path)
    try:
        con.execute("PRAGMA foreign_keys = ON;")
        con.executescript(SCHEMA_SQL.read_text(encoding="utf-8"))
        con.executescript(SEED_SQL.read_text(encoding="utf-8"))
        con.commit()
    finally:
        con.close()

    return temp_path
