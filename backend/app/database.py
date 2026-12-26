"""SQLAlchemy engine and session management.

Uses SQLite for zero-friction local development while keeping models
and connection configuration portable to PostgreSQL.
"""

from collections.abc import Generator

from sqlalchemy import create_engine, event
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker

from app.config import get_settings

settings = get_settings()

connect_args = {"check_same_thread": False} if settings.database_url.startswith("sqlite") else {}

engine = create_engine(
    settings.database_url,
    connect_args=connect_args,
    pool_pre_ping=True,
)

# Enforce SQLite foreign key constraints so behavior matches PostgreSQL
if settings.database_url.startswith("sqlite"):
    @event.listens_for(engine, "connect")
    def _set_sqlite_pragma(dbapi_connection, _connection_record):
        cursor = dbapi_connection.cursor()
        cursor.execute("PRAGMA foreign_keys=ON")
        cursor.close()


SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


class Base(DeclarativeBase):
    """Base declarative class for all ORM models."""


def get_db() -> Generator[Session, None, None]:
    """FastAPI dependency yielding a database session per request."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def init_db() -> None:
    """Create all database tables if they do not exist and apply safe SQLite column additions."""
    from sqlalchemy import text
    from app import models  # noqa: F401  Ensure models are registered before create_all

    Base.metadata.create_all(bind=engine)

    # Safe lightweight migrations for existing local SQLite DBs
    if settings.database_url.startswith("sqlite"):
        with engine.begin() as conn:
            room_cols = [row[1] for row in conn.execute(text("PRAGMA table_info(rooms)")).fetchall()]
            if "start_key" not in room_cols:
                conn.execute(text("ALTER TABLE rooms ADD COLUMN start_key VARCHAR(12) NOT NULL DEFAULT ''"))

            user_cols = [row[1] for row in conn.execute(text("PRAGMA table_info(users)")).fetchall()]
            if "avatar_url" not in user_cols:
                conn.execute(text("ALTER TABLE users ADD COLUMN avatar_url VARCHAR(255)"))
            if "bio" not in user_cols:
                conn.execute(text("ALTER TABLE users ADD COLUMN bio VARCHAR(280) NOT NULL DEFAULT ''"))
            if "college" not in user_cols:
                conn.execute(text("ALTER TABLE users ADD COLUMN college VARCHAR(120) NOT NULL DEFAULT ''"))
            if "github_url" not in user_cols:
                conn.execute(text("ALTER TABLE users ADD COLUMN github_url VARCHAR(200) NOT NULL DEFAULT ''"))
            if "is_verified" not in user_cols:
                # Default existing local accounts to verified so legacy users aren't locked out;
                # all new registrations default to False at the ORM level.
                conn.execute(text("ALTER TABLE users ADD COLUMN is_verified BOOLEAN NOT NULL DEFAULT 1"))
            if "verification_token" not in user_cols:
                conn.execute(text("ALTER TABLE users ADD COLUMN verification_token VARCHAR(128)"))
            if "verification_expires_at" not in user_cols:
                conn.execute(text("ALTER TABLE users ADD COLUMN verification_expires_at DATETIME"))
            if "google_sub" not in user_cols:
                conn.execute(text("ALTER TABLE users ADD COLUMN google_sub VARCHAR(128)"))
            conn.execute(
                text(
                    "CREATE UNIQUE INDEX IF NOT EXISTS ix_users_verification_token "
                    "ON users (verification_token)"
                )
            )
            conn.execute(
                text(
                    "CREATE UNIQUE INDEX IF NOT EXISTS ix_users_google_sub "
                    "ON users (google_sub)"
                )
            )
