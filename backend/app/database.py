"""Database configuration supporting PostgreSQL (primary) and SQLite (local fallback).

Reads `DATABASE_URL` from environment variables (loaded from `.env` via python-dotenv):
- PostgreSQL: postgresql+psycopg://postgres:YOUR_PASSWORD@localhost:5432/smartfood_ai
- SQLite fallback (used only when DATABASE_URL is not set): database/smart_food_waste.db
"""

import os
from collections.abc import Generator
from pathlib import Path

from dotenv import load_dotenv
from sqlalchemy import create_engine, event, inspect, text
from sqlalchemy.engine import Engine
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker

BASE_DIR = Path(__file__).resolve().parent.parent
PROJECT_ROOT = BASE_DIR.parent

# Load .env from backend/.env first, then project root/.env if present
load_dotenv(BASE_DIR / ".env")
load_dotenv(PROJECT_ROOT / ".env", override=False)

DATABASE_DIR = BASE_DIR / "database"
DATABASE_DIR.mkdir(parents=True, exist_ok=True)
SQLITE_FALLBACK_PATH = DATABASE_DIR / "smart_food_waste.db"
DEFAULT_SQLITE_URL = f"sqlite:///{SQLITE_FALLBACK_PATH.as_posix()}"

RAW_DATABASE_URL = os.getenv("DATABASE_URL", "").strip()
DATABASE_URL = RAW_DATABASE_URL or DEFAULT_SQLITE_URL

IS_SQLITE = DATABASE_URL.startswith("sqlite")
IS_POSTGRES = DATABASE_URL.startswith("postgresql")

if IS_SQLITE:
    engine = create_engine(
        DATABASE_URL,
        connect_args={"check_same_thread": False},
        echo=False,
    )

    @event.listens_for(Engine, "connect")
    def set_sqlite_pragma(dbapi_connection, _connection_record) -> None:
        """Enforce foreign key constraints on every SQLite connection."""
        if dbapi_connection.__class__.__module__.startswith("sqlite3"):
            cursor = dbapi_connection.cursor()
            cursor.execute("PRAGMA foreign_keys=ON")
            cursor.close()
else:
    engine = create_engine(
        DATABASE_URL,
        pool_pre_ping=True,
        pool_size=5,
        max_overflow=10,
        echo=False,
    )

DB_DIALECT = engine.dialect.name

SessionLocal = sessionmaker(
    autocommit=False,
    autoflush=False,
    bind=engine,
)


class Base(DeclarativeBase):
    """Base class inherited by all SQLAlchemy ORM models."""


def get_db() -> Generator[Session, None, None]:
    """Provide a database session per request and always close it afterward."""
    db = SessionLocal()
    try:
        yield db
    except Exception:
        db.rollback()
        raise
    finally:
        db.close()


def check_db_connection() -> dict[str, object]:
    """Execute SELECT 1 against the configured engine and report actual health."""
    try:
        with engine.connect() as conn:
            conn.execute(text("SELECT 1"))
            db_name = None
            if IS_POSTGRES:
                db_name = conn.execute(text("SELECT current_database()")).scalar()
            elif IS_SQLITE:
                db_name = SQLITE_FALLBACK_PATH.name
        return {
            "connected": True,
            "dialect": DB_DIALECT,
            "database": db_name,
            "using_env_url": bool(RAW_DATABASE_URL),
        }
    except SQLAlchemyError as exc:
        return {
            "connected": False,
            "dialect": DB_DIALECT,
            "database": None,
            "using_env_url": bool(RAW_DATABASE_URL),
            "error": str(exc.orig) if getattr(exc, "orig", None) else str(exc),
        }


def _column_names(conn, table_name: str) -> set[str]:
    rows = conn.execute(text(f"PRAGMA table_info({table_name})")).fetchall()
    return {row[1] for row in rows}


def _run_multi_org_migrations() -> None:
    """Safely upgrade existing single-org SQLite tables to multi-organization schema."""
    if not IS_SQLITE:
        return

    from app.models.organization import normalize_organization_type

    with engine.begin() as conn:
        insp = inspect(conn)
        tables = set(insp.get_table_names())
        if "organizations" not in tables:
            return

        org_count = conn.execute(text("SELECT COUNT(*) FROM organizations")).scalar() or 0
        default_org_id = None

        if "users" in tables:
            user_cols = _column_names(conn, "users")
            if "organization_id" not in user_cols:
                conn.execute(text("ALTER TABLE users ADD COLUMN organization_id INTEGER"))

            legacy_users = conn.execute(
                text("SELECT id, organization_name, organization_type FROM users WHERE organization_id IS NULL")
            ).mappings().all()
            for u in legacy_users:
                org_name = (u["organization_name"] or "").strip() or "Primary Organization"
                try:
                    norm_type = normalize_organization_type(u["organization_type"])
                except ValueError:
                    norm_type = "canteen"
                res = conn.execute(
                    text(
                        "INSERT INTO organizations (name, organization_type, resident_count) "
                        "VALUES (:name, :otype, 0)"
                    ),
                    {"name": org_name, "otype": norm_type},
                )
                oid = res.lastrowid
                if default_org_id is None:
                    default_org_id = oid
                conn.execute(
                    text(
                        "UPDATE users SET organization_id = :oid, organization_type = :otype WHERE id = :uid"
                    ),
                    {"oid": oid, "otype": norm_type, "uid": u["id"]},
                )

            all_users = conn.execute(text("SELECT id, organization_type FROM users")).mappings().all()
            for u in all_users:
                raw = u["organization_type"]
                if raw not in {"canteen", "hostel", "restaurant", "retailer"}:
                    try:
                        norm = normalize_organization_type(raw)
                    except ValueError:
                        norm = "canteen"
                    conn.execute(
                        text("UPDATE users SET organization_type = :norm WHERE id = :uid"),
                        {"norm": norm, "uid": u["id"]},
                    )

        if default_org_id is None:
            existing_org = conn.execute(text("SELECT id FROM organizations ORDER BY id ASC LIMIT 1")).scalar()
            if existing_org is not None:
                default_org_id = existing_org
            elif org_count == 0:
                res = conn.execute(
                    text(
                        "INSERT INTO organizations (name, organization_type, resident_count) "
                        "VALUES ('Default Canteen', 'canteen', 0)"
                    )
                )
                default_org_id = res.lastrowid

        if "foods" in tables:
            food_cols = _column_names(conn, "foods")
            food_sql_row = conn.execute(
                text("SELECT sql FROM sqlite_master WHERE type='table' AND name='foods'")
            ).scalar() or ""
            needs_rebuild = "organization_id" not in food_cols or "uq_foods_org_name" not in food_sql_row
            if needs_rebuild:
                conn.execute(text("PRAGMA foreign_keys=OFF"))
                conn.execute(
                    text(
                        """
                        CREATE TABLE foods_new (
                            id INTEGER PRIMARY KEY,
                            organization_id INTEGER NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
                            name VARCHAR(120) NOT NULL,
                            category VARCHAR(80) NOT NULL,
                            price FLOAT NOT NULL,
                            description TEXT NOT NULL DEFAULT '',
                            status VARCHAR(40) NOT NULL DEFAULT 'Available',
                            CONSTRAINT ck_foods_price_non_negative CHECK (price >= 0),
                            CONSTRAINT uq_foods_org_name UNIQUE (organization_id, name)
                        )
                        """
                    )
                )
                if "organization_id" in food_cols:
                    conn.execute(
                        text(
                            """
                            INSERT INTO foods_new (id, organization_id, name, category, price, description, status)
                            SELECT id, COALESCE(organization_id, :oid), name, category, price, description, status
                            FROM foods
                            """
                        ),
                        {"oid": default_org_id},
                    )
                else:
                    conn.execute(
                        text(
                            """
                            INSERT INTO foods_new (id, organization_id, name, category, price, description, status)
                            SELECT id, :oid, name, category, price, description, status
                            FROM foods
                            """
                        ),
                        {"oid": default_org_id},
                    )
                conn.execute(text("DROP TABLE foods"))
                conn.execute(text("ALTER TABLE foods_new RENAME TO foods"))
                conn.execute(text("CREATE INDEX IF NOT EXISTS ix_foods_id ON foods (id)"))
                conn.execute(text("CREATE INDEX IF NOT EXISTS ix_foods_organization_id ON foods (organization_id)"))
                conn.execute(text("CREATE INDEX IF NOT EXISTS ix_foods_name ON foods (name)"))
                conn.execute(text("CREATE INDEX IF NOT EXISTS ix_foods_category ON foods (category)"))
                conn.execute(text("CREATE INDEX IF NOT EXISTS ix_foods_status ON foods (status)"))
                conn.execute(text("PRAGMA foreign_keys=ON"))

        for tbl in ("preparation", "sales", "waste", "inventory", "historical_data", "demand_predictions"):
            if tbl in tables:
                cols = _column_names(conn, tbl)
                if "organization_id" not in cols:
                    conn.execute(text(f"ALTER TABLE {tbl} ADD COLUMN organization_id INTEGER"))
                    conn.execute(
                        text(f"UPDATE {tbl} SET organization_id = :oid WHERE organization_id IS NULL"),
                        {"oid": default_org_id},
                    )
                    conn.execute(
                        text(f"CREATE INDEX IF NOT EXISTS ix_{tbl}_organization_id ON {tbl} (organization_id)")
                    )

        if "inventory" in tables:
            inv_cols = _column_names(conn, "inventory")
            if "supplier_name" not in inv_cols:
                conn.execute(text("ALTER TABLE inventory ADD COLUMN supplier_name VARCHAR(120)"))
            if "damaged_quantity" not in inv_cols:
                conn.execute(
                    text("ALTER TABLE inventory ADD COLUMN damaged_quantity FLOAT NOT NULL DEFAULT 0.0")
                )

        if "demand_predictions" in tables:
            dp_cols = _column_names(conn, "demand_predictions")
            if "model_version" not in dp_cols:
                conn.execute(text("ALTER TABLE demand_predictions ADD COLUMN model_version VARCHAR(40)"))


def init_db() -> None:
    """Import all ORM models, create missing tables when using SQLite fallback."""
    from app import models  # noqa: F401 - ensures models register on Base.metadata

    if IS_SQLITE:
        Base.metadata.create_all(bind=engine)
        _run_multi_org_migrations()
    # For PostgreSQL, schema changes should be managed via Alembic migrations.
