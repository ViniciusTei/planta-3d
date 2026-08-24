import sqlite3 
from pathlib import Path
from typing import Iterator

DB_PATH = Path(__file__).parent.parent / "planta3d.db"
SCHEMA_PATH = Path(__file__).parent / "schema.sql"

def get_connection() -> sqlite3.Connection:
  conn = sqlite3.connect(DB_PATH, check_same_thread=False)
  conn.row_factory = sqlite3.Row
  conn.execute("PRAGMA foreign_keys = ON")
  conn.execute("PRAGMA journal_mode = WAL")
  conn.execute("PRAGMA busy_timeout = 5000")
  return conn

def init_db() -> None:
  conn = get_connection()
  try:
    conn.executescript(SCHEMA_PATH.read_text())
    conn.commit()
  finally:
    conn.close()

def get_db() -> Iterator[sqlite3.Connection]:
  conn = get_connection()
  try:
    yield conn
  finally:
    conn.close()
