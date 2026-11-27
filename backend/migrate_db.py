"""Lightweight SQLite migration helper (dev only — use Alembic in prod).

Usage:
    python migrate_db.py [--db path/to/pokeprice.db]

Creates the legacy password_resets table (Clerk migration remnant) with
indexes, using DATABASE_URL when available. Safe to re-run (IF NOT EXISTS).
"""
import argparse
import os
import sqlite3
import sys
from pathlib import Path


def _resolve_db_path(cli_path: str | None) -> Path:
    if cli_path:
        return Path(cli_path)
    url = os.environ.get("DATABASE_URL", "")
    if not url:
        try:
            from config import get_settings

            url = get_settings().DATABASE_URL
        except Exception:
            url = ""
    if url.startswith("sqlite:///"):
        raw = url.replace("sqlite:///", "", 1)
        p = Path(raw)
        if not p.is_absolute():
            p = Path(__file__).resolve().parent / p
        return p
    return Path(__file__).resolve().parent / "pokeprice.db"


def main() -> None:
    parser = argparse.ArgumentParser(description="Create password_resets table.")
    parser.add_argument("--db", default=None, help="SQLite file path")
    args = parser.parse_args()

    db_path = _resolve_db_path(args.db)
    configured_url = os.environ.get("DATABASE_URL", "")
    if not configured_url:
        try:
            from config import get_settings

            configured_url = get_settings().DATABASE_URL
        except Exception:
            configured_url = ""
    if not args.db and configured_url and not configured_url.startswith("sqlite"):
        print("This helper only supports SQLite; use versioned migrations for production.", file=sys.stderr)
        raise SystemExit(2)
    if db_path.suffix not in (".db", ".sqlite", ".sqlite3"):
        print(f"Refusing to run sqlite migration against {db_path}", file=sys.stderr)
        raise SystemExit(2)

    conn = sqlite3.connect(str(db_path))
    try:
        conn.execute("PRAGMA foreign_keys=ON")
        conn.execute("""
        CREATE TABLE IF NOT EXISTS password_resets (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER NOT NULL,
            token_hash VARCHAR(255) NOT NULL,
            expires_at DATETIME NOT NULL,
            attempts INTEGER NOT NULL DEFAULT 0,
            max_attempts INTEGER NOT NULL DEFAULT 5,
            used_at DATETIME,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP NOT NULL,
            FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
        )
        """)
        conn.execute(
            "CREATE INDEX IF NOT EXISTS ix_password_resets_token ON password_resets(token_hash)"
        )
        conn.execute(
            "CREATE INDEX IF NOT EXISTS ix_password_resets_expires ON password_resets(expires_at)"
        )
        # Best-effort cleanup of expired/used tokens (no background job yet).
        conn.execute(
            "DELETE FROM password_resets WHERE used_at IS NOT NULL OR expires_at < CURRENT_TIMESTAMP"
        )
        conn.commit()
    finally:
        conn.close()
    print(f"Migration successful: password_resets table verified at {db_path}.")


if __name__ == "__main__":
    main()
