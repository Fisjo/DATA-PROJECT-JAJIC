"""Fixtures de los tests.

Los tests de API van contra el Postgres local de db/ (bash db/cargar.sh) dentro de una transacción
que se deshace al terminar: no dejan nada en la BBDD. Solo usan datos inventados (códigos F9xx,
emails @example.com) y crean su propio programa, ruta y pasos, así que no dependen del seed.
Si Postgres no está levantado, esos tests se saltan (los tests puros se ejecutan igual), salvo en el CI:
allí se aborta, para que un PR nunca salga en verde sin haber probado la API.
"""

import os
import uuid
from collections.abc import Iterator
from datetime import UTC, datetime, timedelta

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import text
from sqlalchemy.exc import OperationalError
from sqlalchemy.orm import Session

from app.db import engine, get_db
from app.main import app
from app.modelos import (
    Paso,
    Profe,
    ProfeDatosPersonales,
    Programa,
    ProgresoPaso,
    Ruta,
    UsuarioEquipo,
)
from app.servicios.storage import StorageMemoria, get_storage


def _db_disponible() -> bool:
    try:
        with engine.connect() as c:
            c.execute(text("SELECT 1 FROM profe LIMIT 1"))
        return True
    except OperationalError:
        return False
    except Exception:
        return False


DB_OK = _db_disponible()
if os.environ.get("CI") and not DB_OK:
    pytest.exit("En el CI los tests de API son obligatorios y Postgres no responde o no tiene el esquema.", 1)
requiere_db = pytest.mark.skipif(not DB_OK, reason="Postgres local no disponible: ejecuta `bash db/cargar.sh`")


@pytest.fixture
def db() -> Iterator[Session]:
    if not DB_OK:
        pytest.skip("Postgres local no disponible")
    conexion = engine.connect()
    transaccion = conexion.begin()
    sesion = Session(bind=conexion, join_transaction_mode="create_savepoint", expire_on_commit=False)
    try:
        yield sesion
    finally:
        sesion.close()
        transaccion.rollback()
        conexion.close()


@pytest.fixture
def storage() -> StorageMemoria:
    return StorageMemoria()


@pytest.fixture
def client(db: Session, storage: StorageMemoria) -> Iterator[TestClient]:
    app.dependency_overrides[get_db] = lambda: db
    app.dependency_overrides[get_storage] = lambda: storage
    try:
        yield TestClient(app)
    finally:
        app.dependency_overrides.clear()


@pytest.fixture
def equipo(db: Session) -> dict[str, UsuarioEquipo]:
    sufijo = uuid.uuid4().hex[:8]
    admin = UsuarioEquipo(email=f"admin.test.{sufijo}@example.com", rol="admin")
    miembro = UsuarioEquipo(email=f"equipo.test.{sufijo}@example.com", rol="equipo")
    db.add_all([admin, miembro])
    db.flush()
    return {"admin": admin, "equipo": miembro}


@pytest.fixture
def cab(equipo: dict[str, UsuarioEquipo]) -> dict[str, str]:
    """Cabecera del login de demo con el admin de prueba."""
    return {"X-Demo-Usuario": str(equipo["admin"].id)}


@pytest.fixture
def ruta(db: Session) -> Ruta:
    """Programa + ruta + 3 pasos inventados (días esperados 10, 20 y 30)."""
    sufijo = uuid.uuid4().hex[:8]
    programa = Programa(nombre=f"test-{sufijo}")
    db.add(programa)
    db.flush()
    r = Ruta(programa_id=programa.id, pais="IE", nombre=f"Ruta test {sufijo}", activa=True)
    db.add(r)
    db.flush()
    for orden, dias in ((1, 10), (2, 20), (3, 30)):
        db.add(Paso(ruta_id=r.id, orden=orden, nombre=f"Paso {orden}", dias_esperados=dias, activo=True))
    db.flush()
    return r


def pasos_de(db: Session, ruta_id: int) -> list[Paso]:
    return list(db.query(Paso).filter(Paso.ruta_id == ruta_id).order_by(Paso.orden))


def crear_profe(
    db: Session,
    ruta: Ruta,
    codigo: str,
    *,
    paso_actual: int = 1,
    dias_en_paso: int = 1,
    ultimo_acceso_hace: int | None = 0,
    estado: str = "activa",
) -> Profe:
    """Profe ficticia con los pasos anteriores hechos y `paso_actual` (orden) en curso."""
    ahora = datetime.now(UTC)
    profe = Profe(
        codigo=codigo,
        ruta_id=ruta.id,
        estado=estado,
        fecha_alta=(ahora - timedelta(days=200)).date(),
        ultimo_acceso=None if ultimo_acceso_hace is None else ahora - timedelta(days=ultimo_acceso_hace),
    )
    db.add(profe)
    db.flush()
    db.add(
        ProfeDatosPersonales(
            profe_id=profe.id,
            nombre=f"Persona Inventada {codigo}",
            email=f"{codigo.lower()}.{uuid.uuid4().hex[:6]}@example.com",
        )
    )
    for p in pasos_de(db, ruta.id):
        if p.orden < paso_actual:
            g = ProgresoPaso(
                profe_id=profe.id,
                paso_id=p.id,
                estado="hecho",
                inicio=ahora - timedelta(days=150),
                fin=ahora - timedelta(days=dias_en_paso),
                completado_por="profe",
            )
        elif p.orden == paso_actual:
            g = ProgresoPaso(
                profe_id=profe.id, paso_id=p.id, estado="en_curso", inicio=ahora - timedelta(days=dias_en_paso)
            )
        else:
            g = ProgresoPaso(profe_id=profe.id, paso_id=p.id, estado="pendiente")
        db.add(g)
    db.flush()
    return profe
