"""Small local SQLite store containing only non-identifying scan summaries."""

from __future__ import annotations

import json
import sqlite3
from contextlib import contextmanager
from datetime import datetime, timezone
from typing import Iterator
from uuid import uuid4

from app.config import DATABASE_PATH
from app.schemas import ScanResponse


@contextmanager
def _connect() -> Iterator[sqlite3.Connection]:
    DATABASE_PATH.parent.mkdir(parents=True, exist_ok=True)
    connection = sqlite3.connect(DATABASE_PATH, timeout=3)
    connection.row_factory = sqlite3.Row
    connection.execute("PRAGMA busy_timeout = 3000")
    try:
        with connection:
            yield connection
    finally:
        connection.close()


def initialize_database() -> None:
    with _connect() as connection:
        connection.execute("PRAGMA journal_mode = WAL")
        connection.execute(
            """CREATE TABLE IF NOT EXISTS scan_history (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                scan_id TEXT NOT NULL UNIQUE,
                created_at TEXT NOT NULL,
                scan_type TEXT NOT NULL,
                risk_score INTEGER NOT NULL,
                verdict TEXT NOT NULL,
                summary TEXT NOT NULL,
                flag_codes TEXT NOT NULL
            )"""
        )
        columns = {row["name"] for row in connection.execute("PRAGMA table_info(scan_history)")}
        if "scan_id" not in columns:
            connection.execute("ALTER TABLE scan_history ADD COLUMN scan_id TEXT")
            for row in connection.execute("SELECT id FROM scan_history WHERE scan_id IS NULL"):
                connection.execute("UPDATE scan_history SET scan_id = ? WHERE id = ?", (str(uuid4()), row["id"]))
            connection.execute("CREATE UNIQUE INDEX IF NOT EXISTS idx_scan_history_scan_id ON scan_history(scan_id)")


def save_scan(response: ScanResponse) -> None:
    try:
        with _connect() as connection:
            connection.execute(
                """INSERT INTO scan_history
                (scan_id, created_at, scan_type, risk_score, verdict, summary, flag_codes)
                VALUES (?, ?, ?, ?, ?, ?, ?)""",
                (
                    response.scan_id,
                    datetime.now(timezone.utc).isoformat(),
                    response.scan_type,
                    response.risk_score,
                    response.verdict,
                    response.summary,
                    json.dumps([flag.code for flag in response.red_flags]),
                ),
            )
    except sqlite3.Error:
        pass


def get_history(limit: int = 50) -> list[dict[str, object]]:
    try:
        with _connect() as connection:
            rows = connection.execute(
                """SELECT id, scan_id, created_at, scan_type, risk_score, verdict, summary, flag_codes
                   FROM scan_history ORDER BY id DESC LIMIT ?""",
                (max(1, min(limit, 100)),),
            ).fetchall()
        return [
            {
                "id": row["id"],
                "scan_id": row["scan_id"],
                "created_at": row["created_at"],
                "scan_type": row["scan_type"],
                "risk_score": row["risk_score"],
                "verdict": row["verdict"],
                "summary": row["summary"],
                "flag_codes": json.loads(row["flag_codes"]),
            }
            for row in rows
        ]
    except (sqlite3.Error, json.JSONDecodeError):
        return []


def get_analytics() -> dict[str, object]:
    empty = {
        "total_scans": 0,
        "categories": [],
        "risk_distribution": [],
        "daily_trend": [],
    }
    try:
        with _connect() as connection:
            total = connection.execute("SELECT COUNT(*) FROM scan_history").fetchone()[0]
            categories = connection.execute(
                "SELECT scan_type AS name, COUNT(*) AS count FROM scan_history GROUP BY scan_type ORDER BY count DESC"
            ).fetchall()
            risks = connection.execute(
                "SELECT verdict AS name, COUNT(*) AS count FROM scan_history GROUP BY verdict ORDER BY name"
            ).fetchall()
            trend = connection.execute(
                """SELECT substr(created_at, 1, 10) AS date, COUNT(*) AS count
                   FROM scan_history WHERE created_at >= date('now', '-13 days')
                   GROUP BY date ORDER BY date"""
            ).fetchall()
        return {
            "total_scans": total,
            "categories": [dict(row) for row in categories],
            "risk_distribution": [dict(row) for row in risks],
            "daily_trend": [dict(row) for row in trend],
        }
    except sqlite3.Error:
        return empty