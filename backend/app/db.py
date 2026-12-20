"""Conexión a PostgreSQL con SQLAlchemy 2.x."""

from collections.abc import Iterator

from sqlalchemy import create_engine
from sqlalchemy.orm import Session, sessionmaker

from app.config import ajustes

engine = create_engine(ajustes().database_url, pool_pre_ping=True)
SesionLocal = sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)


def get_db() -> Iterator[Session]:
    with SesionLocal() as sesion:
        yield sesion
