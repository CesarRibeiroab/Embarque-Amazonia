import hashlib
import os
import sqlite3
import unittest
from pathlib import Path

from _banco_temp import criar_banco_temporario


class TesteBancoTemporario(unittest.TestCase):
    def test_escrita_em_banco_temporario_nao_altera_embarque_db_principal(self):
        db_principal = Path(__file__).resolve().parents[2] / "database" / "embarque.db"
        hash_antes = hashlib.sha256(db_principal.read_bytes()).hexdigest() if db_principal.exists() else None

        temp_path = criar_banco_temporario()
        try:
            con = sqlite3.connect(temp_path)
            with con:
                con.execute("PRAGMA foreign_keys = ON;")
                con.execute(
                    "INSERT INTO localidade (nome, uf, tipo, e_polo_regional) VALUES (?, ?, ?, ?)",
                    ("Óbidos", "PA", "municipio", 0),
                )
            con.close()

            if hash_antes is not None:
                hash_depois = hashlib.sha256(db_principal.read_bytes()).hexdigest()
                self.assertEqual(hash_antes, hash_depois)
        finally:
            if os.path.exists(temp_path):
                os.remove(temp_path)


if __name__ == "__main__":
    unittest.main()
