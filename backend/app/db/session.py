"""SQLAlchemy engine, declarative base, and transactional session management."""

from __future__ import annotations

from collections.abc import Generator
from contextlib import contextmanager
from typing import Any, Optional

from sqlalchemy import Engine, create_engine, text
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker

from app.db.config import get_database_url, is_postgres_url


class Base(DeclarativeBase):
    """Base class for all DocuProof SQLAlchemy ORM models."""


_engine: Optional[Engine] = None
_session_factory: Optional[sessionmaker[Session]] = None
_configured_url: Optional[str] = None


def create_db_engine(database_url: Optional[str] = None) -> Engine:
    """Create a configured SQLAlchemy engine for Supabase PostgreSQL or SQLite."""
    url = database_url or get_database_url()
    kwargs: dict[str, Any] = {"future": True}

    if is_postgres_url(url):
        connect_args: dict[str, Any] = {}
        if "supabase." in url and "sslmode=" not in url:
            connect_args["sslmode"] = "require"
        kwargs.update(
            {
                "pool_pre_ping": True,
                "pool_size": 5,
                "max_overflow": 10,
                "connect_args": connect_args,
            }
        )
    elif url.startswith("sqlite"):
        kwargs["connect_args"] = {"check_same_thread": False}

    return create_engine(url, **kwargs)


def get_engine() -> Engine:
    """Return the singleton SQLAlchemy engine, reinitializing if DATABASE_URL changed."""
    global _engine, _session_factory, _configured_url
    url = get_database_url()
    if _engine is None or _configured_url != url:
        if _engine is not None:
            _engine.dispose()
        _engine = create_db_engine(url)
        _session_factory = sessionmaker(
            bind=_engine,
            autoflush=False,
            autocommit=False,
            expire_on_commit=False,
        )
        _configured_url = url
    return _engine


def get_session_factory() -> sessionmaker[Session]:
    """Return the configured sessionmaker bound to the active engine."""
    get_engine()
    assert _session_factory is not None
    return _session_factory


def reset_engine() -> None:
    """Dispose and clear cached engine/session factory (useful for tests)."""
    global _engine, _session_factory, _configured_url
    if _engine is not None:
        _engine.dispose()
    _engine = None
    _session_factory = None
    _configured_url = None


@contextmanager
def session_scope(
    session_factory: Optional[sessionmaker[Session]] = None,
) -> Generator[Session, None, None]:
    """Provide a transactional database session that commits or rolls back atomically."""
    factory = session_factory or get_session_factory()
    session = factory()
    try:
        yield session
        session.commit()
    except Exception:
        session.rollback()
        raise
    finally:
        session.close()


def get_db() -> Generator[Session, None, None]:
    """FastAPI dependency yielding a transactional database session."""
    with session_scope() as session:
        yield session


def check_database_connection(database_url: Optional[str] = None) -> bool:
    """Execute a lightweight SELECT 1 health check against the configured database."""
    engine = create_db_engine(database_url) if database_url else get_engine()
    try:
        with engine.connect() as conn:
            conn.execute(text("SELECT 1"))
        return True
    finally:
        if database_url:
            engine.dispose()
